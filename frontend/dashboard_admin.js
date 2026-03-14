// dashboad(admin).js
// Creates a header-style dashboard nav with buttons and a right-aligned current-page label + profile photo.
// Drop this script into any HTML page (or import it) and it will build the header automatically.

(() => {
    const navItems = ['Dashboard', 'Operations', 'Stock', 'Move History', 'Settings'];

    // Inject styles
    const style = document.createElement('style');
    style.textContent = `
        .app-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 10px 16px;
            background: linear-gradient(180deg,#ffffff,#f7f9fc);
            border-bottom: 1px solid #e6e9ef;
            box-shadow: 0 1px 0 rgba(0,0,0,0.03);
            font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
        }
        .app-header .nav {
            display: flex;
            gap: 8px;
            align-items: center;
        }
        .nav .nav-btn {
            background: transparent;
            border: none;
            padding: 8px 12px;
            border-radius: 8px;
            font-size: 14px;
            color: #334155;
            cursor: pointer;
            transition: background .15s, color .15s;
        }
        .nav .nav-btn:hover {
            background: rgba(15,23,42,0.04);
        }
        .nav .nav-btn.active {
            background: #0ea5a1;
            color: white;
            box-shadow: 0 2px 6px rgba(14,165,161,0.15);
        }
        .right-panel {
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .current-page {
            font-size: 14px;
            color: #0f172a;
            font-weight: 600;
            min-width: 90px;
            text-align: right;
        }
        .avatar {
            width: 36px;
            height: 36px;
            border-radius: 50%;
            overflow: hidden;
            display: inline-block;
            border: 1px solid rgba(15,23,42,0.06);
            background: #e6eef3;
        }
        .avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
        /* Responsive collapse for small screens */
        @media (max-width: 520px) {
            .nav .nav-btn { padding: 8px 10px; font-size: 13px; }
            .current-page { display: none; }
        }
    `;
    document.head.appendChild(style);

    // Build header elements
    const header = document.createElement('header');
    header.className = 'app-header';

    const nav = document.createElement('nav');
    nav.className = 'nav';
    nav.setAttribute('aria-label', 'Main dashboard navigation');

    const buttons = [];
    navItems.forEach((label, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nav-btn';
        btn.textContent = label;
        btn.dataset.page = label.toLowerCase().replace(/\s+/g, '-');
        btn.addEventListener('click', () => setActive(i));
        buttons.push(btn);
        nav.appendChild(btn);
    });

    const right = document.createElement('div');
    right.className = 'right-panel';

    const currentPage = document.createElement('div');
    currentPage.className = 'current-page';
    currentPage.textContent = navItems[0];

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    // Placeholder SVG avatar as data URL. Replace src with actual image path if available.
    const img = document.createElement('img');
    img.alt = 'Profile';
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none">
            <rect width="24" height="24" rx="12" fill="#0ea5a1"/>
            <path d="M12 12c1.657 0 3-1.567 3-3.5S13.657 5 12 5s-3 1.567-3 3.5S10.343 12 12 12z" fill="#fff" />
            <path d="M6 19c0-2.761 2.686-5 6-5s6 2.239 6 5v0H6z" fill="#fff"/>
        </svg>`
    );
    avatar.appendChild(img);

    right.appendChild(currentPage);
    right.appendChild(avatar);

    header.appendChild(nav);
    header.appendChild(right);
    // Insert header as first child of body
    document.addEventListener('DOMContentLoaded', () => {
        if (!document.body) return;
        document.body.insertBefore(header, document.body.firstChild);
        setActive(0);
    });

    // Set an active nav button
    function setActive(index) {
        buttons.forEach((b, i) => {
            b.classList.toggle('active', i === index);
            b.setAttribute('aria-pressed', i === index ? 'true' : 'false');
        });
        const label = navItems[index];
        currentPage.textContent = label;
        // Expose current page on body data attribute for integration
        document.body.dataset.currentPage = label.toLowerCase().replace(/\s+/g, '-');
        // Example hook: dispatch a custom event to let the app handle navigation
        document.dispatchEvent(new CustomEvent('dashboard:navigate', { detail: { page: document.body.dataset.currentPage } }));
    }

    // Optional: expose programmatic API
    window.DashboardHeader = {
        setPage: (pageId) => {
            const idx = navItems.findIndex(l => l.toLowerCase().replace(/\s+/g, '-') === pageId);
            if (idx >= 0) setActive(idx);
        },
        getCurrent: () => document.body.dataset.currentPage || null
    };
})();