const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

async function genRef() {
    const y = new Date().getFullYear();
    const r = await pool.query("SELECT COUNT(*) FROM receipts WHERE ref_number LIKE $1", [`RCP-${y}%`]);
    return `RCP-${y}${String(Number(r.rows[0].count)+1).padStart(4,"0")}`;
}

router.get("/", async (req, res) => {
    try {
        const { status } = req.query;
        let q = `SELECT r.*,w.name AS warehouse,u.fullname AS created_by_name FROM receipts r LEFT JOIN warehouses w ON r.warehouse_id=w.id LEFT JOIN users u ON r.created_by=u.id WHERE 1=1`;
        const params = [];
        if (status) { q += " AND r.status=$1"; params.push(status); }
        q += " ORDER BY r.created_at DESC";
        const result = await pool.query(q, params);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.get("/:id", async (req, res) => {
    try {
        const r = await pool.query(`SELECT r.*,w.name AS warehouse FROM receipts r LEFT JOIN warehouses w ON r.warehouse_id=w.id WHERE r.id=$1`, [req.params.id]);
        if (!r.rows.length) return res.status(404).json({ success: false, message: "Not found" });
        const lines = await pool.query(`SELECT rl.*,p.name AS product_name,p.sku,l.name AS location_name FROM receipt_lines rl JOIN products p ON rl.product_id=p.id LEFT JOIN locations l ON rl.location_id=l.id WHERE rl.receipt_id=$1`, [req.params.id]);
        res.json({ success: true, data: { ...r.rows[0], lines: lines.rows } });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { supplier_name, warehouse_id, notes, lines } = req.body;
        if (!lines?.length) return res.status(400).json({ success: false, message: "Need at least one line" });
        const ref = await genRef();
        const receipt = await client.query(
            `INSERT INTO receipts(ref_number,supplier_name,warehouse_id,status,notes,created_by) VALUES($1,$2,$3,'draft',$4,$5) RETURNING *`,
            [ref, supplier_name, warehouse_id, notes, req.user.id]
        );
        for (const l of lines) {
            await client.query(
                `INSERT INTO receipt_lines(receipt_id,product_id,location_id,qty_expected,unit_price) VALUES($1,$2,$3,$4,$5)`,
                [receipt.rows[0].id, l.product_id, l.location_id, l.qty_expected||0, l.unit_price||0]
            );
        }
        await client.query("COMMIT");
        res.json({ success: true, data: receipt.rows[0] });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

// Validate receipt → stock increases
router.post("/:id/validate", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { lines } = req.body; // [{line_id, qty_received}]
        const receipt = await client.query("SELECT * FROM receipts WHERE id=$1 AND status NOT IN ('done','cancelled')", [req.params.id]);
        if (!receipt.rows.length) return res.status(400).json({ success: false, message: "Not found or already done" });
        const rec = receipt.rows[0];

        if (lines?.length) {
            for (const l of lines) {
                await client.query("UPDATE receipt_lines SET qty_received=$1 WHERE id=$2 AND receipt_id=$3", [l.qty_received, l.line_id, rec.id]);
            }
        }

        const allLines = await client.query("SELECT * FROM receipt_lines WHERE receipt_id=$1", [rec.id]);
        for (const line of allLines.rows) {
            const qty = Number(line.qty_received);
            if (qty <= 0) continue;
            await client.query(
                `INSERT INTO stock(product_id,location_id,quantity) VALUES($1,$2,$3) ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=stock.quantity+$3,updated_at=NOW()`,
                [line.product_id, line.location_id, qty]
            );
            const s = await client.query("SELECT quantity FROM stock WHERE product_id=$1 AND location_id=$2", [line.product_id, line.location_id]);
            await client.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_id,ref_number,qty_change,qty_after,note,created_by) VALUES($1,$2,'receipt',$3,$4,$5,$6,'Goods received',$7)`,
                [line.product_id, line.location_id, rec.id, rec.ref_number, qty, s.rows[0].quantity, req.user.id]
            );
        }
        await client.query("UPDATE receipts SET status='done',validated_by=$1,validated_at=NOW() WHERE id=$2", [req.user.id, rec.id]);
        await client.query("COMMIT");
        res.json({ success: true, message: "Receipt validated. Stock updated." });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

router.patch("/:id/status", async (req, res) => {
    try {
        const { status } = req.body;
        const result = await pool.query("UPDATE receipts SET status=$1 WHERE id=$2 AND status!='done' RETURNING *", [status, req.params.id]);
        res.json({ success: true, data: result.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
