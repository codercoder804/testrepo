/*
    File: signup.js
    WMS Signup — roles: employee and admin.
    After success, redirects to login.html.
*/

(() => {
    'use strict';

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const MIN_PASSWORD_LENGTH = 8;

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        document.title = 'WMS — Sign Up';
        renderForm();
        attachHandlers();
    }

    function renderForm() {
        const root = document.body;
        root.innerHTML = '';
        root.style.cssText = 'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1117;font-family:"DM Sans",system-ui,sans-serif';

        const style = document.createElement('style');
        style.textContent = `
            @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
            *{box-sizing:border-box}
            .su-card{width:440px;background:#161b22;padding:36px;border-radius:16px;border:1px solid rgba(255,255,255,0.06);box-shadow:0 24px 60px rgba(0,0,0,0.4);animation:up .4s cubic-bezier(.16,1,.3,1)}
            @keyframes up{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
            .su-logo{display:flex;align-items:center;gap:10px;margin-bottom:24px}
            .su-logo-icon{width:32px;height:32px;background:linear-gradient(135deg,#0ea5a1,#6366f1);border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:15px}
            .su-logo-text{font-size:13px;font-weight:700;color:#8b949e;letter-spacing:.05em;text-transform:uppercase}
            .su-title{font-size:22px;font-weight:700;color:#e6edf3;margin-bottom:4px}
            .su-sub{font-size:13px;color:#8b949e;margin-bottom:24px}
            .su-field{margin-bottom:16px}
            .su-field label{display:block;font-size:11px;font-weight:700;color:#8b949e;text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px}
            .su-field input,.su-field select{width:100%;padding:10px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;font-size:14px;color:#e6edf3;outline:none;font-family:inherit;transition:border-color .2s,box-shadow .2s;-webkit-appearance:none}
            .su-field input:focus,.su-field select:focus{border-color:#0ea5a1;box-shadow:0 0 0 3px rgba(14,165,161,0.12)}
            .su-field input::placeholder{color:#4d5566}
            .su-field select option{background:#1c2128}
            .pwd-row{display:flex;gap:8px}
            .pwd-row input{flex:1}
            .su-toggle{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);color:#8b949e;border-radius:8px;padding:0 14px;cursor:pointer;font-size:12px;font-family:inherit;font-weight:600;white-space:nowrap}
            .su-toggle:hover{color:#e6edf3;background:rgba(255,255,255,0.08)}
            .su-note{font-size:12px;color:#8b949e;margin-top:6px;padding:8px 12px;background:rgba(14,165,161,0.05);border-radius:6px;border:1px solid rgba(14,165,161,0.1);display:none}
            .su-btn{width:100%;padding:12px;border-radius:8px;background:linear-gradient(135deg,#0ea5a1,#0891b2);color:#fff;border:none;cursor:pointer;font-weight:700;font-size:14px;font-family:inherit;transition:opacity .15s}
            .su-btn:hover{opacity:.9}
            .su-btn:disabled{opacity:.5;cursor:default}
            .su-err{display:none;margin-top:12px;padding:10px 14px;border-radius:8px;background:rgba(248,113,113,0.08);border:1px solid rgba(248,113,113,0.15);color:#f87171;font-size:13px}
            .su-ok{display:none;margin-top:12px;padding:10px 14px;border-radius:8px;background:rgba(52,211,153,0.08);border:1px solid rgba(52,211,153,0.15);color:#34d399;font-size:13px}
            .su-footer{margin-top:20px;text-align:center;font-size:13px;color:#8b949e}
            .su-footer a{color:#0ea5a1;text-decoration:none;font-weight:500}
        `;
        document.head.appendChild(style);

        const card = document.createElement('div');
        card.className = 'su-card';
        card.innerHTML = `
            <div class="su-logo">
                <div class="su-logo-icon">📦</div>
                <div class="su-logo-text">WMS Portal</div>
            </div>
            <div class="su-title">Create an account</div>
            <div class="su-sub">Join as an employee or admin.</div>
            <form id="signupForm" novalidate>
                <div class="su-field">
                    <label for="fullName">Full Name</label>
                    <input id="fullName" name="fullName" type="text" autocomplete="name" required placeholder="Ashis Kumar">
                </div>
                <div class="su-field">
                    <label for="email">Email</label>
                    <input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
                </div>
                <div class="su-field">
                    <label for="password">Password</label>
                    <div class="pwd-row">
                        <input id="password" name="password" type="password" required placeholder="Min. 8 characters">
                        <button id="togglePwd" type="button" class="su-toggle">Show</button>
                    </div>
                </div>
                <div class="su-field">
                    <label for="confirmPassword">Confirm Password</label>
                    <input id="confirmPassword" name="confirmPassword" type="password" required placeholder="Repeat password">
                </div>
                <div class="su-field">
                    <label for="role">Role</label>
                    <select id="role" name="role" required>
                        <option value="">Select a role</option>
                        <option value="employee">Employee</option>
                        <option value="admin">Admin</option>
                    </select>
                    <div id="roleNote" class="su-note"></div>
                </div>
                <div id="error" class="su-err"></div>
                <button id="submitBtn" type="submit" class="su-btn">Create account</button>
                <div id="success" class="su-ok"></div>
            </form>
            <div class="su-footer">Already have an account? <a href="login.html">Sign in</a></div>
        `;
        root.appendChild(card);
    }

    function attachHandlers() {
        document.getElementById('togglePwd').addEventListener('click', togglePassword);
        document.getElementById('role').addEventListener('change', updateRoleNote);
        document.getElementById('signupForm').addEventListener('submit', onSubmit);
    }

    function togglePassword() {
        const pwd = document.getElementById('password');
        const btn = document.getElementById('togglePwd');
        const isPass = pwd.type === 'password';
        pwd.type = isPass ? 'text' : 'password';
        btn.textContent = isPass ? 'Hide' : 'Show';
    }

    function updateRoleNote() {
        const role = document.getElementById('role').value;
        const note = document.getElementById('roleNote');
        if (role === 'admin') {
            note.textContent = 'Admin accounts have elevated privileges. Admin registration may require approval.';
            note.style.display = 'block';
        } else if (role === 'employee') {
            note.textContent = 'Employee accounts can manage assigned warehouse tasks.';
            note.style.display = 'block';
        } else {
            note.style.display = 'none';
        }
    }

    async function onSubmit(e) {
        e.preventDefault();
        hideError(); hideSuccess();

        const data = collectFormData();
        const v = validate(data);
        if (!v.ok) { showError(v.message); return; }

        const btn = document.getElementById('submitBtn');
        btn.disabled = true; btn.textContent = 'Creating…';

        try {
            const result = await registerUser(data);
            showSuccess(result.message || 'Account created! Redirecting to login…');
            setTimeout(() => { window.location.href = 'login.html'; }, 1400);
        } catch (err) {
            showError(err.message || 'Failed to create account');
        } finally {
            btn.disabled = false; btn.textContent = 'Create account';
        }
    }

    function collectFormData() {
        return {
            fullName: (document.getElementById('fullName').value || '').trim(),
            email: (document.getElementById('email').value || '').trim().toLowerCase(),
            password: document.getElementById('password').value || '',
            confirmPassword: document.getElementById('confirmPassword').value || '',
            role: document.getElementById('role').value || ''
        };
    }

    function validate({ fullName, email, password, confirmPassword, role }) {
        if (!fullName) return { ok: false, message: 'Full name is required.' };
        if (!email || !EMAIL_RE.test(email)) return { ok: false, message: 'A valid email is required.' };
        if (!password || password.length < MIN_PASSWORD_LENGTH)
            return { ok: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
        if (password !== confirmPassword) return { ok: false, message: 'Passwords do not match.' };
        if (!role || !['employee', 'admin'].includes(role)) return { ok: false, message: 'Please choose a role.' };
        return { ok: true };
    }

    async function registerUser(payload) {
        const body = { fullname: payload.fullName, email: payload.email, password: payload.password, role: payload.role };
        try {
            const resp = await fetch('http://localhost:5000/auth/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (resp.ok) {
                const json = await resp.json().catch(() => ({}));
                return { success: true, message: json.message || 'Account created! Redirecting to login…' };
            }
            const errText = await resp.text().catch(() => '');
            throw new Error(errText || `Server returned ${resp.status}`);
        } catch (err) {
            // Demo fallback
            simulateLocalStorageRegister(body);
            return { success: true, message: 'Account created (demo mode). Redirecting to login…' };
        }
    }

    function simulateLocalStorageRegister(user) {
        const key = 'wms_demo_users_v1';
        let users = [];
        try { users = JSON.parse(localStorage.getItem(key) || '[]'); } catch { users = []; }
        if (users.some(u => u.email === user.email)) throw new Error('An account with that email already exists.');
        users.push({ id: Date.now().toString(36), ...user, createdAt: new Date().toISOString(), status: user.role === 'admin' ? 'pending' : 'active' });
        localStorage.setItem(key, JSON.stringify(users));
    }

    function showError(msg) { const el = document.getElementById('error'); el.textContent = msg; el.style.display = 'block'; }
    function hideError() { const el = document.getElementById('error'); el.style.display = 'none'; el.textContent = ''; }
    function showSuccess(msg) { const el = document.getElementById('success'); el.textContent = msg; el.style.display = 'block'; }
    function hideSuccess() { const el = document.getElementById('success'); el.style.display = 'none'; el.textContent = ''; }
})();
