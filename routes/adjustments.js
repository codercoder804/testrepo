const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

async function genRef() {
    const y = new Date().getFullYear();
    const r = await pool.query("SELECT COUNT(*) FROM adjustments WHERE ref_number LIKE $1", [`ADJ-${y}%`]);
    return `ADJ-${y}${String(Number(r.rows[0].count)+1).padStart(4,"0")}`;
}

router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`SELECT a.*,l.name AS location_name,w.name AS warehouse,u.fullname AS created_by_name FROM adjustments a LEFT JOIN locations l ON a.location_id=l.id LEFT JOIN warehouses w ON l.warehouse_id=w.id LEFT JOIN users u ON a.created_by=u.id ORDER BY a.created_at DESC`);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { location_id, notes, product_ids } = req.body;
        if (!location_id || !product_ids?.length) return res.status(400).json({ success: false, message: "Location and products required" });
        const ref = await genRef();
        const adj = await client.query(
            "INSERT INTO adjustments(ref_number,location_id,status,notes,created_by) VALUES($1,$2,'draft',$3,$4) RETURNING *",
            [ref, location_id, notes, req.user.id]
        );
        for (const pid of product_ids) {
            const s = await client.query("SELECT COALESCE(quantity,0) AS qty FROM stock WHERE product_id=$1 AND location_id=$2", [pid, location_id]);
            const sysQty = s.rows.length ? Number(s.rows[0].qty) : 0;
            await client.query("INSERT INTO adjustment_lines(adjustment_id,product_id,qty_system,qty_counted) VALUES($1,$2,$3,$3)", [adj.rows[0].id, pid, sysQty]);
        }
        await client.query("COMMIT");
        res.json({ success: true, data: adj.rows[0] });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

router.patch("/:id/lines", async (req, res) => {
    try {
        const { lines } = req.body;
        for (const l of lines) {
            await pool.query("UPDATE adjustment_lines SET qty_counted=$1 WHERE id=$2 AND adjustment_id=$3", [l.qty_counted, l.line_id, req.params.id]);
        }
        res.json({ success: true, message: "Counts updated" });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/:id/validate", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const adj = await client.query("SELECT * FROM adjustments WHERE id=$1 AND status NOT IN ('done','cancelled')", [req.params.id]);
        if (!adj.rows.length) return res.status(400).json({ success: false, message: "Not found or already done" });
        const a = adj.rows[0];
        const lines = await client.query("SELECT * FROM adjustment_lines WHERE adjustment_id=$1", [a.id]);
        for (const line of lines.rows) {
            const diff = Number(line.qty_counted) - Number(line.qty_system);
            if (diff === 0) continue;
            await client.query(
                `INSERT INTO stock(product_id,location_id,quantity) VALUES($1,$2,$3) ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=$3,updated_at=NOW()`,
                [line.product_id, a.location_id, line.qty_counted]
            );
            await client.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_id,ref_number,qty_change,qty_after,note,created_by) VALUES($1,$2,'adjustment',$3,$4,$5,$6,$7,$8)`,
                [line.product_id, a.location_id, a.id, a.ref_number, diff, Number(line.qty_counted), `Adjustment: system=${line.qty_system} counted=${line.qty_counted}`, req.user.id]
            );
        }
        await client.query("UPDATE adjustments SET status='done',validated_by=$1,validated_at=NOW() WHERE id=$2", [req.user.id, a.id]);
        await client.query("COMMIT");
        res.json({ success: true, message: "Adjustment applied. Stock corrected." });
    } catch (err) { await client.query("ROLLBACK"); res.status(500).json({ success: false, message: err.message }); }
    finally { client.release(); }
});

module.exports = router;
