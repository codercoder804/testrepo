require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());

// Serve frontend HTML files
app.use(express.static(path.join(__dirname, "../frontend")));

// Health check
app.get("/api", (req, res) => {
    res.json({ status: "ok", message: "WMS Server is running!" });
});

// Routes
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const receiptRoutes = require("./routes/receipts");
const deliveryRoutes = require("./routes/deliveries");
const transferRoutes = require("./routes/transfers");
const adjustmentRoutes = require("./routes/adjustments");
const { dashboardRouter, warehouseRouter, categoryRouter, locationRouter: locationRoutes } = require("./routes/dashboard");

app.use("/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/deliveries", deliveryRoutes);
app.use("/api/transfers", transferRoutes);
app.use("/api/adjustments", adjustmentRoutes);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/warehouses", warehouseRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/locations", locationRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`\n🚀 WMS Server running!`);
    console.log(`👉 Open your app: http://localhost:${PORT}`);
    console.log(`👉 API health:    http://localhost:${PORT}/api\n`);
});
