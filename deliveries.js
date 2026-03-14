const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

async function genRef() {
    const y = new Date().getFullYear();
    const r = await pool.query("SELECT COUNT(*) FROM deliveries WHERE ref_number LIKE $1", [`DEL-${y}%`]);
    return `DEL-${y}${String(Number(r.rows[0].count)+1).padStart(4,"0")}`;
}

router.get("/", async (req, res) => {
    try {
        const { status } = req.query;
        let q = `SELECT d.*,w.name AS warehouse,u.fullname AS created_by_name FROM deliveries d LEFT JOIN warehouses w ON d.warehouse_id=w.id LEFT JOIN users u ON d.created_by=u.id WHERE 1=1`;
        const params = [];
        if (status) { q += " AND d.status=$1"; params.push(status); }
        q += " ORDER BY d.created_at DESC";
        const result = await pool.query(q, params);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.get("/:id", async (req, res) => {
    try {
        const d = await pool.query(`SELECT d.*,w.name AS warehouse FROM deliveries d LEFT JOIN warehouses w ON d.warehouse_id=w.id WHERE d.id=$1`, [req.params.id]);
        if (!d.rows.length) return res.status(404).json({ success: false, message: "Not found" });
        const lines = await pool.query(`SELECT dl.*,p.name AS product_name,p.sku,l.name AS location_name,COALESCE(s.quantity,0) AS available_stock FROM delivery_lines dl JOIN products p ON dl.product_id=p.id LEFT JOIN locations l ON dl.location_id=l.id LEFT JOIN stock s ON s.product_id=dl.product_id AND s.location_id=dl.location_id WHERE dl.delivery_id=$1`, [req.params.id]);
        res.json({ success: true, data: { ...d.rows[0], lines: lines.rows } });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { customer_name, warehouse_id, notes, lines } = req.body;
        if (!lines?.length) return res.status(400).json({ success: false, message: "Need at least one line" });
        const ref = await genRef();
        const delivery = await client.query(
            `INSERT INTO deliveries(ref_number,customer_name,warehouse_id,status,notes,created_by) VALUES($1,$2,$3,'draft',$4,$5) RETURNING *`,
            [ref, customer_name, warehouse_id, notes, req.user.id]
        );
        for (const l of lines) {
            await client.query(
                `INSERT INTO delivery_lines(delivery_id,product_id,location_id,qty_ordered,qty_done) VALUES($1,$2,$3,$4,0)`,
                [delivery.rows[0].id, l.product_id, l.location_id, l.qty_ordered||0]
            );
        }
        await client.query("COMMIT");
        res.json({ success: true, data: delivery.rows[0] });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

// Validate delivery → stock decreases
router.post("/:id/validate", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { lines } = req.body;
        const delivery = await client.query("SELECT * FROM deliveries WHERE id=$1 AND status NOT IN ('done','cancelled')", [req.params.id]);
        if (!delivery.rows.length) return res.status(400).json({ success: false, message: "Not found or already done" });
        const del = delivery.rows[0];

        if (lines?.length) {
            for (const l of lines) {
                await client.query("UPDATE delivery_lines SET qty_done=$1 WHERE id=$2 AND delivery_id=$3", [l.qty_done, l.line_id, del.id]);
            }
        }

        const allLines = await client.query("SELECT * FROM delivery_lines WHERE delivery_id=$1", [del.id]);
        for (const line of allLines.rows) {
            const qty = Number(line.qty_done);
            if (qty <= 0) continue;
            const s = await client.query("SELECT quantity FROM stock WHERE product_id=$1 AND location_id=$2", [line.product_id, line.location_id]);
            const available = s.rows.length ? Number(s.rows[0].quantity) : 0;
            if (available < qty) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: `Not enough stock for product ID ${line.product_id}. Available: ${available}` });
            }
            await client.query("UPDATE stock SET quantity=quantity-$1,updated_at=NOW() WHERE product_id=$2 AND location_id=$3", [qty, line.product_id, line.location_id]);
            await client.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_id,ref_number,qty_change,qty_after,note,created_by) VALUES($1,$2,'delivery',$3,$4,$5,$6,'Goods delivered',$7)`,
                [line.product_id, line.location_id, del.id, del.ref_number, -qty, available-qty, req.user.id]
            );
        }
        await client.query("UPDATE deliveries SET status='done',validated_by=$1,validated_at=NOW() WHERE id=$2", [req.user.id, del.id]);
        await client.query("COMMIT");
        res.json({ success: true, message: "Delivery validated. Stock updated." });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

router.patch("/:id/status", async (req, res) => {
    try {
        const { status } = req.body;
        const result = await pool.query("UPDATE deliveries SET status=$1 WHERE id=$2 AND status!='done' RETURNING *", [status, req.params.id]);
        res.json({ success: true, data: result.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
