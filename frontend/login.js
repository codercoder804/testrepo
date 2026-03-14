// login.js
// Self-contained login UI. After login, redirects admin → admin_dashboard.html, others → dashboard.html

(function () {
    const API_LOGIN = 'http://localhost:5000/auth/login';

    function createEl(tag, attrs = {}, children = []) {
        const el = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k === 'style') Object.assign(el.style, v);
            else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
            else if (k === 'text') el.textContent = v;
            else el.setAttribute(k, v);
        }
        children.forEach(c => el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
        return el;
    }

    function showMessage(container, msg, text, type = 'error') {
        msg.textContent = text;
        msg.style.color = type === 'error' ? '#c62828' : '#1b5e20';
        container.style.display = text ? 'block' : 'none';
    }

    function buildLoginUI() {
        const css = document.createElement('style');
        css.textContent = `
            @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Mono&display=swap');
            *{box-sizing:border-box;margin:0;padding:0}
            body{font-family:'DM Sans',sans-serif;height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1117;overflow:hidden}
            body::before{content:'';position:fixed;inset:0;background:radial-gradient(ellipse 80% 80% at 20% 50%,rgba(14,165,161,0.12),transparent),radial-gradient(ellipse 60% 60% at 80% 20%,rgba(99,102,241,0.08),transparent);pointer-events:none}
            .inv-card{width:400px;background:rgba(22,27,34,0.95);padding:36px;border-radius:16px;border:1px solid rgba(255,255,255,0.06);box-shadow:0 24px 60px rgba(0,0,0,0.4),0 0 0 1px rgba(14,165,161,0.05);backdrop-filter:blur(20px);animation:slideUp .4s cubic-bezier(.16,1,.3,1)}
            @keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
            .inv-logo{display:flex;align-items:center;gap:10px;margin-bottom:28px}
            .inv-logo-icon{width:36px;height:36px;background:linear-gradient(135deg,#0ea5a1,#6366f1);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:18px}
            .inv-logo-text{font-size:13px;font-weight:600;color:#8b949e;letter-spacing:.05em;text-transform:uppercase}
            .inv-title{font-size:22px;font-weight:700;color:#e6edf3;margin-bottom:6px}
            .inv-sub{font-size:13px;color:#8b949e;margin-bottom:24px}
            .inv-field{display:flex;flex-direction:column;margin-bottom:16px}
            .inv-field label{font-size:12px;font-weight:600;margin-bottom:8px;color:#8b949e;text-transform:uppercase;letter-spacing:.06em}
            .inv-field input{padding:11px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;font-size:14px;color:#e6edf3;outline:none;font-family:inherit;transition:border-color .2s,box-shadow .2s}
            .inv-field input:focus{border-color:#0ea5a1;box-shadow:0 0 0 3px rgba(14,165,161,0.12)}
            .inv-field input::placeholder{color:#4d5566}
            .pwd-wrap{display:flex;gap:8px;align-items:stretch}
            .pwd-wrap input{flex:1}
            .inv-toggle{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);color:#8b949e;border-radius:8px;padding:0 12px;cursor:pointer;font-size:12px;font-family:inherit;font-weight:600;transition:background .2s}
            .inv-toggle:hover{background:rgba(255,255,255,0.08);color:#e6edf3}
            .inv-actions{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}
            .inv-row{display:flex;align-items:center;gap:8px}
            .inv-row input[type=checkbox]{accent-color:#0ea5a1}
            .inv-small{font-size:12px;color:#8b949e}
            .inv-link{font-size:13px;color:#0ea5a1;text-decoration:none;font-weight:500}
            .inv-link:hover{color:#38b2ac}
            .inv-btn{width:100%;padding:12px;border-radius:8px;background:linear-gradient(135deg,#0ea5a1,#0891b2);color:#fff;border:none;cursor:pointer;font-weight:700;font-size:14px;font-family:inherit;transition:opacity .2s,transform .1s;letter-spacing:.02em}
            .inv-btn:hover{opacity:.9}
            .inv-btn:active{transform:scale(.98)}
            .inv-btn:disabled{opacity:.5;cursor:default}
            .inv-msg{margin-top:14px;display:none;font-size:13px;padding:10px 14px;border-radius:8px;background:rgba(200,40,40,0.08);border:1px solid rgba(200,40,40,0.15);color:#f87171}
            .inv-msg.success{background:rgba(16,185,129,0.08);border-color:rgba(16,185,129,0.2);color:#34d399}
            .inv-footer{margin-top:20px;text-align:center;font-size:13px;color:#8b949e}
            .inv-footer a{color:#0ea5a1;text-decoration:none;font-weight:500}
        `;
        document.head.appendChild(css);

        const card = document.createElement('div');
        card.className = 'inv-card';
        card.innerHTML = `
            <div class="inv-logo">
                <div class="inv-logo-icon">📦</div>
                <div class="inv-logo-text">WMS Portal</div>
            </div>
            <div class="inv-title">Welcome back</div>
            <div class="inv-sub">Sign in to access your workspace</div>
            <form id="inv-form">
                <div class="inv-field">
                    <label>Email</label>
                    <input id="inv-user" type="text" autocomplete="username" placeholder="you@example.com">
                </div>
                <div class="inv-field">
                    <label>Password</label>
                    <div class="pwd-wrap">
                        <input id="inv-pass" type="password" autocomplete="current-password" placeholder="••••••••">
                        <button type="button" class="inv-toggle" id="inv-toggle">Show</button>
                    </div>
                </div>
                <div class="inv-actions">
                    <div class="inv-row">
                        <input type="checkbox" id="inv-remember">
                        <label for="inv-remember" class="inv-small">Remember me</label>
                    </div>
                    <a href="#" class="inv-link" id="inv-forgot">Forgot password?</a>
                </div>
                <button type="submit" class="inv-btn" id="inv-submit">Sign in</button>
                <div class="inv-msg" id="inv-msg"></div>
            </form>
            <div class="inv-footer">Don't have an account? <a href="signup.html">Sign up</a></div>
        `;

        document.body.innerHTML = '';
        document.body.appendChild(card);

        return {
            form: card.querySelector('#inv-form'),
            submit: card.querySelector('#inv-submit'),
            msgEl: card.querySelector('#inv-msg'),
            pwdInput: card.querySelector('#inv-pass'),
            userInput: card.querySelector('#inv-user'),
            toggle: card.querySelector('#inv-toggle'),
            remember: card.querySelector('#inv-remember'),
            forgot: card.querySelector('#inv-forgot'),
        };
    }

    function init(options = {}) {
        const { onSuccess } = options;
        const { form, submit, msgEl, pwdInput, userInput, toggle, remember, forgot } = buildLoginUI();

        // Password toggle
        toggle.addEventListener('click', () => {
            const isPass = pwdInput.type === 'password';
            pwdInput.type = isPass ? 'text' : 'password';
            toggle.textContent = isPass ? 'Hide' : 'Show';
        });

        forgot.addEventListener('click', e => { e.preventDefault(); alert('Contact your administrator to reset your password.'); });

        function showMsg(text, type = 'error') {
            msgEl.textContent = text;
            msgEl.className = 'inv-msg' + (type === 'success' ? ' success' : '');
            msgEl.style.display = text ? 'block' : 'none';
        }

        function setBusy(b) {
            submit.disabled = b;
            submit.textContent = b ? 'Signing in…' : 'Sign in';
        }

        async function handleSubmit() {
            showMsg('');
            const username = (userInput.value || '').trim();
            const password = (pwdInput.value || '').trim();

            if (!username) return showMsg('Enter username or email.');
            if (!password || password.length < 6) return showMsg('Password must be at least 6 characters.');

            setBusy(true);

            try {
                const resp = await fetch(API_LOGIN, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ email: username, password })
                });

                if (!resp.ok) {
                    const text = await resp.text().catch(() => null);
                    let error = 'Invalid credentials.';
                    try { const j = JSON.parse(text); error = j?.message || error; } catch {}
                    throw new Error(error);
                }

                const data = await resp.json();
                if (!data.success) throw new Error('Invalid credentials');

                // --- ROLE-BASED STORAGE & REDIRECT ---
                const userInfo = {
                    email: username,
                    role: data.role || data.user?.role || 'user',
                    name: data.name || data.user?.name || data.user?.fullname || username,
                    token: data.token || ''
                };

                const storage = remember.checked ? localStorage : sessionStorage;
                storage.setItem('logged_in', 'true');
                storage.setItem('wms_user', JSON.stringify(userInfo));

                showMsg('Signed in successfully!', 'success');

                setTimeout(() => {
                    if (typeof onSuccess === 'function') return onSuccess(data);
                    // Redirect based on role
                    if (userInfo.role === 'admin' || userInfo.role === 'Admin') {
                        window.location.href = 'admin_dashboard.html';
                    } else {
                        window.location.href = 'dashboard.html';
                    }
                }, 300);

            } catch (err) {
                showMsg(err.message || 'Sign in failed.');
                pwdInput.value = '';
            } finally {
                setBusy(false);
            }
        }

        form.addEventListener('submit', async (e) => { e.preventDefault(); await handleSubmit(); });
        pwdInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleSubmit(); });
    }

    window.InventoryLogin = { init };

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', () => init());
    } else {
        init();
    }
})();
