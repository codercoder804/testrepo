const express = require("express");
const router = express.Router();
const pool = require("../db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// SIGNUP
router.post("/signup", async (req, res) => {
    try {
        const { fullname, email, password, role } = req.body;
        if (!fullname || !email || !password || !role)
            return res.status(400).json({ success: false, message: "All fields required" });

        const exists = await pool.query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
        if (exists.rows.length > 0)
            return res.status(400).json({ success: false, message: "Email already registered" });

        const hash = await bcrypt.hash(password, 10);
        const result = await pool.query(
            "INSERT INTO users(fullname,email,password,role) VALUES($1,$2,$3,$4) RETURNING id,fullname,email,role",
            [fullname, email.toLowerCase(), hash, role]
        );
        res.json({ success: true, message: "Account created successfully", user: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Signup failed" });
    }
});

// LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.query("SELECT * FROM users WHERE email=$1", [email.toLowerCase()]);
        if (result.rows.length === 0)
            return res.status(401).json({ success: false, message: "Invalid credentials" });

        const user = result.rows[0];
        const valid = await bcrypt.compare(password, user.password);
        if (!valid)
            return res.status(401).json({ success: false, message: "Invalid credentials" });

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET || "wms_secret",
            { expiresIn: "8h" }
        );

        res.json({
            success: true, token,
            role: user.role,
            name: user.fullname,
            user: { id: user.id, email: user.email, fullname: user.fullname, role: user.role }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Login failed" });
    }
});

// FORGOT PASSWORD (OTP - demo mode, prints to console)
router.post("/forgot-password", async (req, res) => {
    try {
        const { email } = req.body;
        const result = await pool.query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
        if (result.rows.length === 0)
            return res.json({ success: true, message: "If email exists, OTP sent." });

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 10 * 60 * 1000);
        await pool.query("UPDATE users SET otp=$1, otp_expires=$2 WHERE email=$3", [otp, expires, email.toLowerCase()]);

        console.log(`\n🔑 OTP for ${email}: ${otp}\n`); // In production, send via email
        res.json({ success: true, message: "OTP sent (check server console for demo)", otp_demo: otp });
    } catch (err) {
        res.status(500).json({ success: false, message: "Failed" });
    }
});

// RESET PASSWORD
router.post("/reset-password", async (req, res) => {
    try {
        const { email, otp, new_password } = req.body;
        const result = await pool.query("SELECT * FROM users WHERE email=$1", [email.toLowerCase()]);
        if (!result.rows.length) return res.status(400).json({ success: false, message: "Invalid" });

        const user = result.rows[0];
        if (user.otp !== otp) return res.status(400).json({ success: false, message: "Wrong OTP" });
        if (new Date() > new Date(user.otp_expires)) return res.status(400).json({ success: false, message: "OTP expired" });

        const hash = await bcrypt.hash(new_password, 10);
        await pool.query("UPDATE users SET password=$1, otp=NULL, otp_expires=NULL WHERE id=$2", [hash, user.id]);
        res.json({ success: true, message: "Password reset successfully" });
    } catch (err) {
        res.status(500).json({ success: false, message: "Failed" });
    }
});

module.exports = router;
