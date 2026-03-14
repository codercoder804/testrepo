// /c:/Users/ashis/Desktop/2026odoo/admin.js
// Simple self-contained login page renderer with header and user display.
// Usage: include this script in a browser page. It will auto-render into document.body.
// You can also call AdminUI.render(container, user) or AdminUI.setUser(name, role).

(function (global) {
    const css = `
        :root { font-family: Arial, Helvetica, sans-serif; --brand:#0b5; --muted:#666; }
        .admin-app { min-height:100vh; display:flex; flex-direction:column; background:#f5f7fa; }
        .admin-header { display:flex; align-items:center; justify-content:space-between; padding:14px 20px; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,0.06); }
        .nav { display:flex; gap:12px; align-items:center; }
        .nav a { color:#333; text-decoration:none; padding:8px 10px; border-radius:6px; font-weight:600; }
        .nav a:hover { background:#f0f0f0; }
        .user-badge { display:flex; align-items:center; gap:8px; color:var(--muted); font-weight:600; }
        .user-avatar { width:34px; height:34px; border-radius:50%; background:linear-gradient(135deg,#7cc8ff,#6fbf8f); display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; }
        .content { flex:1; display:flex; align-items:center; justify-content:center; padding:40px; }
        .login-card { width:100%; max-width:420px; background:#fff; padding:28px; border-radius:10px; box-shadow: 0 6px 30px rgba(20,30,50,0.06); }
        .login-card h2 { margin:0 0 12px 0; font-size:20px; color:#111; }
        .field { display:flex; flex-direction:column; margin:10px 0; }
        .field label { margin-bottom:6px; font-size:13px; color:var(--muted); }
        .field input { padding:10px 12px; border:1px solid #e1e5ea; border-radius:8px; font-size:14px; }
        .actions { display:flex; align-items:center; justify-content:space-between; margin-top:14px; }
        .btn { background:var(--brand); color:#053; padding:10px 14px; border:none; border-radius:8px; font-weight:700; cursor:pointer; }
        .muted { color:var(--muted); font-size:13px; }
        .small { font-size:13px; color:#1976d2; cursor:pointer; text-decoration:underline; }
        .hidden { display:none !important; }
    `;

    // Inject CSS once
    function ensureStyle() {
        if (document.getElementById('admin-ui-styles')) return;
        const s = document.createElement('style');
        s.id = 'admin-ui-styles';
        s.textContent = css;
        document.head.appendChild(s);
    }

    // Create header element
    function createHeader(user) {
        const header = document.createElement('header');
        header.className = 'admin-header';

        const nav = document.createElement('nav');
        nav.className = 'nav';
        const items = ['Dashboard', 'Operations', 'Stock', 'Move History', 'Settings'];
        items.forEach((it) => {
            const a = document.createElement('a');
            a.href = '#';
            a.textContent = it;
            a.dataset.nav = it.toLowerCase().replace(/\s+/g, '-');
            nav.appendChild(a);
        });

        const userDiv = document.createElement('div');
        userDiv.className = 'user-badge';
        const avatar = document.createElement('div');
        avatar.className = 'user-avatar';
        avatar.textContent = user && user.name ? initials(user.name) : 'U';
        const meta = document.createElement('div');
        meta.innerHTML = `<div style="font-weight:700">${user && user.name ? escapeHtml(user.name) : 'Guest'}</div>
                                            <div style="font-size:12px;color:var(--muted)">${user && user.role ? escapeHtml(user.role) : 'visitor'}</div>`;
        userDiv.appendChild(avatar);
        userDiv.appendChild(meta);

        header.appendChild(nav);
        header.appendChild(userDiv);

        return header;
    }

    function initials(name = '') {
        return name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(s => s[0].toUpperCase())
            .join('');
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    // Create login card
    function createLoginCard(onSubmit) {
        const card = document.createElement('div');
        card.className = 'login-card';

        const title = document.createElement('h2');
        title.textContent = 'Sign in to Admin';

        const form = document.createElement('form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = form.querySelector('[name="username"]').value.trim();
            const password = form.querySelector('[name="password"]').value;
            const role = form.querySelector('[name="role"]').value || 'user';
            onSubmit && onSubmit({ name, password, role, remember: form.querySelector('[name="remember"]').checked });
        });

        const f1 = field('Username or Email', 'text', 'username', 'e.g. ashis');
        const f2 = field('Password', 'password', 'password', '');
        const f3 = document.createElement('div');
        f3.className = 'field';
        f3.innerHTML = `
            <label>Role</label>
            <select name="role" style="padding:10px 12px;border:1px solid #e1e5ea;border-radius:8px">
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Operator">Operator</option>
                <option value="User">User</option>
            </select>
        `;
        const actions = document.createElement('div');
        actions.className = 'actions';
        const left = document.createElement('div');
        left.innerHTML = `<label style="font-size:13px;color:var(--muted);"><input type="checkbox" name="remember"> Remember</label>`;
        const right = document.createElement('div');
        right.innerHTML = `<button class="btn" type="submit">Login</button>`;
        actions.appendChild(left);
        actions.appendChild(right);

        const help = document.createElement('div');
        help.style.marginTop = '12px';
        help.className = 'muted';
        help.innerHTML = 'Need an account? <span class="small" onclick="alert(\'Contact your administrator.\')">Contact admin</span>';

        form.appendChild(f1);
        form.appendChild(f2);
        form.appendChild(f3);
        form.appendChild(actions);
        form.appendChild(help);

        card.appendChild(title);
        card.appendChild(form);
        return card;
    }

    function field(labelText, type, name, placeholder) {
        const d = document.createElement('div');
        d.className = 'field';
        const label = document.createElement('label');
        label.textContent = labelText;
        const input = document.createElement('input');
        input.type = type;
        input.name = name;
        input.placeholder = placeholder || '';
        d.appendChild(label);
        d.appendChild(input);
        return d;
    }

    // Main render function
    function render(container = document.body, initialUser = null) {
        ensureStyle();
        container.innerHTML = '';
        const app = document.createElement('div');
        app.className = 'admin-app';
        const user = initialUser || getStoredUser();
        const header = createHeader(user);
        const content = document.createElement('main');
        content.className = 'content';

        const loginCard = createLoginCard(({ name, password, role, remember }) => {
            // Simple demo auth: require non-empty name and password length >= 3
            if (!name || password.length < 3) {
                alert('Please enter valid credentials (password >= 3 chars).');
                return;
            }
            const userObj = { name, role };
            if (remember) storeUser(userObj);
            setUserInHeader(header, userObj);
            alert('Logged in as ' + name + ' (' + role + ')');
        });

        content.appendChild(loginCard);
        app.appendChild(header);
        app.appendChild(content);
        container.appendChild(app);
    }

    function setUserInHeader(headerEl, user) {
        const badge = headerEl.querySelector('.user-badge');
        if (!badge) return;
        const avatar = badge.querySelector('.user-avatar');
        const meta = badge.querySelector('div:last-child');
        avatar.textContent = initials(user.name);
        meta.children[0].textContent = user.name;
        meta.children[1].textContent = user.role;
    }

    function storeUser(user) {
        try { localStorage.setItem('admin_ui_user', JSON.stringify(user)); } catch (e) {}
    }
    function getStoredUser() {
        try { const v = localStorage.getItem('admin_ui_user'); return v ? JSON.parse(v) : null; } catch (e) { return null; }
    }

    // Expose API
    const AdminUI = {
        render,
        setUser: function (name, role) {
            const rootHeader = document.querySelector('.admin-header');
            if (rootHeader) setUserInHeader(rootHeader, { name, role });
            storeUser({ name, role });
        },
        clearUser: function () {
            try { localStorage.removeItem('admin_ui_user'); } catch (e) {}
            const rootHeader = document.querySelector('.admin-header');
            if (rootHeader) setUserInHeader(rootHeader, { name: 'Guest', role: 'visitor' });
        }
    };

    // Auto-render when run in browser environment
    if (typeof window !== 'undefined') {
        // render into body after DOM ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => render(document.body));
        } else {
            render(document.body);
        }
        global.AdminUI = AdminUI;
    }

    // Export for module systems
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = AdminUI;
    }
})(typeof window !== 'undefined' ? window : this);