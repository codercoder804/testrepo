const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

async function genRef() {
    const y = new Date().getFullYear();
    const r = await pool.query("SELECT COUNT(*) FROM transfers WHERE ref_number LIKE $1", [`TRF-${y}%`]);
    return `TRF-${y}${String(Number(r.rows[0].count)+1).padStart(4,"0")}`;
}

router.get("/", async (req, res) => {
    try {
        const { status } = req.query;
        let q = `SELECT t.*,fl.name AS from_location,fw.name AS from_warehouse,tl.name AS to_location,tw.name AS to_warehouse,u.fullname AS created_by_name FROM transfers t LEFT JOIN locations fl ON t.from_location_id=fl.id LEFT JOIN warehouses fw ON fl.warehouse_id=fw.id LEFT JOIN locations tl ON t.to_location_id=tl.id LEFT JOIN warehouses tw ON tl.warehouse_id=tw.id LEFT JOIN users u ON t.created_by=u.id WHERE 1=1`;
        const params = [];
        if (status) { q += " AND t.status=$1"; params.push(status); }
        q += " ORDER BY t.created_at DESC";
        const result = await pool.query(q, params);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { from_location_id, to_location_id, notes, lines } = req.body;
        if (!from_location_id || !to_location_id) return res.status(400).json({ success: false, message: "Source and destination required" });
        if (from_location_id == to_location_id) return res.status(400).json({ success: false, message: "Source and destination must differ" });
        if (!lines?.length) return res.status(400).json({ success: false, message: "Need at least one line" });
        const ref = await genRef();
        const transfer = await client.query(
            `INSERT INTO transfers(ref_number,from_location_id,to_location_id,status,notes,created_by) VALUES($1,$2,$3,'draft',$4,$5) RETURNING *`,
            [ref, from_location_id, to_location_id, notes, req.user.id]
        );
        for (const l of lines) {
            await client.query("INSERT INTO transfer_lines(transfer_id,product_id,qty) VALUES($1,$2,$3)", [transfer.rows[0].id, l.product_id, l.qty||0]);
        }
        await client.query("COMMIT");
        res.json({ success: true, data: transfer.rows[0] });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

// Validate transfer → moves stock
router.post("/:id/validate", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const transfer = await client.query("SELECT * FROM transfers WHERE id=$1 AND status NOT IN ('done','cancelled')", [req.params.id]);
        if (!transfer.rows.length) return res.status(400).json({ success: false, message: "Not found or already done" });
        const trx = transfer.rows[0];
        const lines = await client.query("SELECT * FROM transfer_lines WHERE transfer_id=$1", [trx.id]);

        for (const line of lines.rows) {
            const qty = Number(line.qty);
            if (qty <= 0) continue;
            const src = await client.query("SELECT quantity FROM stock WHERE product_id=$1 AND location_id=$2", [line.product_id, trx.from_location_id]);
            const available = src.rows.length ? Number(src.rows[0].quantity) : 0;
            if (available < qty) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: `Not enough stock for product ID ${line.product_id}. Available: ${available}` });
            }
            await client.query("UPDATE stock SET quantity=quantity-$1,updated_at=NOW() WHERE product_id=$2 AND location_id=$3", [qty, line.product_id, trx.from_location_id]);
            await client.query(
                `INSERT INTO stock(product_id,location_id,quantity) VALUES($1,$2,$3) ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=stock.quantity+$3,updated_at=NOW()`,
                [line.product_id, trx.to_location_id, qty]
            );
            await client.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_id,ref_number,qty_change,qty_after,note,created_by) VALUES($1,$2,'transfer_out',$3,$4,$5,$6,'Transfer out',$7)`,
                [line.product_id, trx.from_location_id, trx.id, trx.ref_number, -qty, available-qty, req.user.id]
            );
            const dest = await client.query("SELECT quantity FROM stock WHERE product_id=$1 AND location_id=$2", [line.product_id, trx.to_location_id]);
            await client.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_id,ref_number,qty_change,qty_after,note,created_by) VALUES($1,$2,'transfer_in',$3,$4,$5,$6,'Transfer in',$7)`,
                [line.product_id, trx.to_location_id, trx.id, trx.ref_number, qty, dest.rows[0].quantity, req.user.id]
            );
            await client.query("UPDATE transfer_lines SET qty_done=$1 WHERE id=$2", [qty, line.id]);
        }
        await client.query("UPDATE transfers SET status='done',validated_by=$1,validated_at=NOW() WHERE id=$2", [req.user.id, trx.id]);
        await client.query("COMMIT");
        res.json({ success: true, message: "Transfer complete. Stock moved." });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

router.patch("/:id/status", async (req, res) => {
    try {
        const { status } = req.body;
        const result = await pool.query("UPDATE transfers SET status=$1 WHERE id=$2 AND status!='done' RETURNING *", [status, req.params.id]);
        res.json({ success: true, data: result.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
