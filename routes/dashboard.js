const express = require("express");
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

// Dashboard KPIs
const dashboardRouter = express.Router();
dashboardRouter.use(authenticate);

dashboardRouter.get("/kpis", async (req, res) => {
    try {
        const [total, lowStock, outOfStock, pendingReceipts, pendingDeliveries, scheduledTransfers] = await Promise.all([
            pool.query("SELECT COUNT(DISTINCT product_id) FROM stock WHERE quantity>0"),
            pool.query(`SELECT COUNT(*) FROM (SELECT p.id FROM products p JOIN stock s ON s.product_id=p.id GROUP BY p.id,p.reorder_level HAVING SUM(s.quantity)>0 AND SUM(s.quantity)<=p.reorder_level) t`),
            pool.query(`SELECT COUNT(*) FROM products p WHERE NOT EXISTS(SELECT 1 FROM stock s WHERE s.product_id=p.id AND s.quantity>0)`),
            pool.query("SELECT COUNT(*) FROM receipts WHERE status IN ('draft','waiting','ready')"),
            pool.query("SELECT COUNT(*) FROM deliveries WHERE status IN ('draft','waiting','ready')"),
            pool.query("SELECT COUNT(*) FROM transfers WHERE status IN ('draft','waiting','ready')"),
        ]);
        res.json({
            success: true, data: {
                total_products: Number(total.rows[0].count),
                low_stock: Number(lowStock.rows[0].count),
                out_of_stock: Number(outOfStock.rows[0].count),
                pending_receipts: Number(pendingReceipts.rows[0].count),
                pending_deliveries: Number(pendingDeliveries.rows[0].count),
                scheduled_transfers: Number(scheduledTransfers.rows[0].count),
            }
        });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

dashboardRouter.get("/move-history", async (req, res) => {
    try {
        const { product_id, ref_type, limit = 100, offset = 0 } = req.query;
        let q = `SELECT sl.*,p.name AS product_name,p.sku,l.name AS location_name,w.name AS warehouse,u.fullname AS created_by_name FROM stock_ledger sl JOIN products p ON sl.product_id=p.id LEFT JOIN locations l ON sl.location_id=l.id LEFT JOIN warehouses w ON l.warehouse_id=w.id LEFT JOIN users u ON sl.created_by=u.id WHERE 1=1`;
        const params = [];
        let i = 1;
        if (product_id) { q += ` AND sl.product_id=$${i++}`; params.push(product_id); }
        if (ref_type) { q += ` AND sl.ref_type=$${i++}`; params.push(ref_type); }
        q += ` ORDER BY sl.created_at DESC LIMIT $${i++} OFFSET $${i++}`;
        params.push(limit, offset);
        const result = await pool.query(q, params);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Warehouses
const warehouseRouter = express.Router();
warehouseRouter.use(authenticate);
warehouseRouter.get("/", async (req, res) => {
    const r = await pool.query("SELECT * FROM warehouses ORDER BY name");
    res.json({ success: true, data: r.rows });
});
warehouseRouter.post("/", async (req, res) => {
    try {
        const { name, address } = req.body;
        const r = await pool.query("INSERT INTO warehouses(name,address) VALUES($1,$2) RETURNING *", [name, address]);
        res.json({ success: true, data: r.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});
warehouseRouter.get("/:id/locations", async (req, res) => {
    const r = await pool.query("SELECT * FROM locations WHERE warehouse_id=$1 ORDER BY name", [req.params.id]);
    res.json({ success: true, data: r.rows });
});
warehouseRouter.post("/:id/locations", async (req, res) => {
    try {
        const r = await pool.query("INSERT INTO locations(warehouse_id,name) VALUES($1,$2) RETURNING *", [req.params.id, req.body.name]);
        res.json({ success: true, data: r.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Categories
const categoryRouter = express.Router();
categoryRouter.use(authenticate);
categoryRouter.get("/", async (req, res) => {
    const r = await pool.query("SELECT * FROM categories ORDER BY name");
    res.json({ success: true, data: r.rows });
});
categoryRouter.post("/", async (req, res) => {
    try {
        const r = await pool.query("INSERT INTO categories(name) VALUES($1) ON CONFLICT(name) DO NOTHING RETURNING *", [req.body.name]);
        res.json({ success: true, data: r.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Locations (all, for dropdowns)
const locationRouter = express.Router();
locationRouter.use(authenticate);
locationRouter.get("/", async (req, res) => {
    const r = await pool.query("SELECT l.*,w.name AS warehouse_name FROM locations l JOIN warehouses w ON l.warehouse_id=w.id ORDER BY w.name,l.name");
    res.json({ success: true, data: r.rows });
});

module.exports = { dashboardRouter, warehouseRouter, categoryRouter, locationRouter };
