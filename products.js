const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

// GET all products
router.get("/", async (req, res) => {
    try {
        const { search, category_id, low_stock } = req.query;
        let q = `
            SELECT p.id, p.name, p.sku, p.unit_of_measure, p.reorder_level,
                   c.name AS category,
                   COALESCE(SUM(s.quantity),0) AS total_stock,
                   CASE WHEN COALESCE(SUM(s.quantity),0)=0 THEN 'Out of Stock'
                        WHEN COALESCE(SUM(s.quantity),0)<=p.reorder_level THEN 'Low Stock'
                        ELSE 'In Stock' END AS stock_status
            FROM products p
            LEFT JOIN categories c ON p.category_id=c.id
            LEFT JOIN stock s ON s.product_id=p.id
            WHERE 1=1`;
        const params = [];
        let i = 1;
        if (search) { q += ` AND (p.name ILIKE $${i} OR p.sku ILIKE $${i})`; params.push(`%${search}%`); i++; }
        if (category_id) { q += ` AND p.category_id=$${i++}`; params.push(category_id); }
        q += " GROUP BY p.id,p.name,p.sku,p.unit_of_measure,p.reorder_level,c.name";
        if (low_stock === "true") q += " HAVING COALESCE(SUM(s.quantity),0)<=p.reorder_level";
        q += " ORDER BY p.name";
        const result = await pool.query(q, params);
        res.json({ success: true, data: result.rows });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// GET single product
router.get("/:id", async (req, res) => {
    try {
        const p = await pool.query("SELECT p.*,c.name AS category FROM products p LEFT JOIN categories c ON p.category_id=c.id WHERE p.id=$1", [req.params.id]);
        if (!p.rows.length) return res.status(404).json({ success: false, message: "Not found" });
        const stock = await pool.query(`SELECT s.quantity,l.name AS location,w.name AS warehouse FROM stock s JOIN locations l ON s.location_id=l.id JOIN warehouses w ON l.warehouse_id=w.id WHERE s.product_id=$1`, [req.params.id]);
        res.json({ success: true, data: { ...p.rows[0], stock: stock.rows } });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// CREATE product
router.post("/", async (req, res) => {
    try {
        const { name, sku, category_id, unit_of_measure, reorder_level, initial_stock, location_id } = req.body;
        if (!name || !sku) return res.status(400).json({ success: false, message: "Name and SKU required" });
        const exists = await pool.query("SELECT id FROM products WHERE sku=$1", [sku]);
        if (exists.rows.length) return res.status(400).json({ success: false, message: "SKU already exists" });

        const result = await pool.query(
            "INSERT INTO products(name,sku,category_id,unit_of_measure,reorder_level) VALUES($1,$2,$3,$4,$5) RETURNING *",
            [name, sku, category_id || null, unit_of_measure || "pcs", reorder_level || 10]
        );
        const product = result.rows[0];

        if (initial_stock && location_id && Number(initial_stock) > 0) {
            await pool.query(
                `INSERT INTO stock(product_id,location_id,quantity) VALUES($1,$2,$3)
                 ON CONFLICT(product_id,location_id) DO UPDATE SET quantity=stock.quantity+$3,updated_at=NOW()`,
                [product.id, location_id, initial_stock]
            );
            await pool.query(
                `INSERT INTO stock_ledger(product_id,location_id,ref_type,ref_number,qty_change,qty_after,note,created_by)
                 VALUES($1,$2,'initial','INIT',$3,$3,'Initial stock',$4)`,
                [product.id, location_id, initial_stock, req.user.id]
            );
        }
        res.json({ success: true, message: "Product created", data: product });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// UPDATE product
router.put("/:id", async (req, res) => {
    try {
        const { name, sku, category_id, unit_of_measure, reorder_level } = req.body;
        const result = await pool.query(
            `UPDATE products SET name=COALESCE($1,name),sku=COALESCE($2,sku),category_id=COALESCE($3,category_id),
             unit_of_measure=COALESCE($4,unit_of_measure),reorder_level=COALESCE($5,reorder_level)
             WHERE id=$6 RETURNING *`,
            [name, sku, category_id, unit_of_measure, reorder_level, req.params.id]
        );
        if (!result.rows.length) return res.status(404).json({ success: false, message: "Not found" });
        res.json({ success: true, data: result.rows[0] });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// DELETE product
router.delete("/:id", async (req, res) => {
    try {
        await pool.query("DELETE FROM products WHERE id=$1", [req.params.id]);
        res.json({ success: true, message: "Deleted" });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
