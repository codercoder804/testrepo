// operations.js — Full featured operations panel
// Features: Add products, Total Stock view, Receipt download, Product Status, Stock Adjustment

(function () {
    const WAREHOUSES = ["Warehouse 1", "Warehouse 2"];
    const STATUSES = ["In Stock", "Low Stock", "Out of Stock", "Pending", "Damaged"];

    // In-memory store (persists in localStorage)
    const STORE_KEY = "wms_operations_v1";

    function loadStore() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch { return []; }
    }
    function saveStore(data) {
        localStorage.setItem(STORE_KEY, JSON.stringify(data));
    }

    // ── Helpers ──────────────────────────────────────────────
    function el(tag, attrs = {}, children = []) {
        const e = document.createElement(tag);
        Object.entries(attrs).forEach(([k, v]) => {
            if (k === "class") e.className = v;
            else if (k === "text") e.textContent = v;
            else if (k === "html") e.innerHTML = v;
            else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
            else e.setAttribute(k, v);
        });
        (Array.isArray(children) ? children : [children]).forEach(c => {
            if (!c) return;
            e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
        });
        return e;
    }

    function statusColor(status) {
        return {
            "In Stock":     { bg: "rgba(52,211,153,0.1)",  color: "#34d399", border: "rgba(52,211,153,0.2)" },
            "Low Stock":    { bg: "rgba(251,191,36,0.1)",  color: "#fbbf24", border: "rgba(251,191,36,0.2)" },
            "Out of Stock": { bg: "rgba(248,113,113,0.1)", color: "#f87171", border: "rgba(248,113,113,0.2)" },
            "Pending":      { bg: "rgba(99,102,241,0.1)",  color: "#a5b4fc", border: "rgba(99,102,241,0.2)" },
            "Damaged":      { bg: "rgba(255,255,255,0.05)", color: "#8b949e", border: "rgba(255,255,255,0.08)" },
        }[status] || { bg: "rgba(255,255,255,0.05)", color: "#8b949e", border: "rgba(255,255,255,0.08)" };
    }

    function autoStatus(qty) {
        if (qty <= 0)  return "Out of Stock";
        if (qty <= 10) return "Low Stock";
        return "In Stock";
    }

    // ── Receipt (print popup) ──────────────────────────────
    function downloadReceipt(row) {
        const now = new Date().toLocaleString();
        const receiptNo = "RCP-" + Date.now().toString(36).toUpperCase();
        const html = `
        <html><head><title>Receipt ${receiptNo}</title>
        <style>
            body { font-family: 'Courier New', monospace; max-width: 400px; margin: 40px auto; color: #111; }
            h2 { text-align:center; letter-spacing:.1em; margin-bottom:4px; }
            .sub { text-align:center; color:#555; font-size:13px; margin-bottom:20px; }
            hr { border:none; border-top:1px dashed #999; margin:16px 0; }
            .row { display:flex; justify-content:space-between; margin:8px 0; font-size:14px; }
            .label { color:#555; }
            .total { font-size:16px; font-weight:bold; }
            .footer { text-align:center; font-size:12px; color:#888; margin-top:20px; }
        </style></head>
        <body>
            <h2>WMS RECEIPT</h2>
            <div class="sub">Warehouse Management System</div>
            <hr>
            <div class="row"><span class="label">Receipt No:</span><span>${receiptNo}</span></div>
            <div class="row"><span class="label">Date:</span><span>${now}</span></div>
            <hr>
            <div class="row"><span class="label">Product:</span><span>${row.product}</span></div>
            <div class="row"><span class="label">Quantity:</span><span>${row.qty}</span></div>
            <div class="row"><span class="label">Unit Price:</span><span>Rs.${Number(row.price).toFixed(2)}</span></div>
            <div class="row"><span class="label">Location:</span><span>${row.location}</span></div>
            <div class="row"><span class="label">Status:</span><span>${row.status}</span></div>
            <hr>
            <div class="row total"><span>Total Value:</span><span>Rs.${(row.qty * row.price).toFixed(2)}</span></div>
            <hr>
            <div class="footer">Thank you -- WMS Portal</div>
        </body></html>`;

        const w = window.open("", "_blank", "width=480,height=600");
        if (!w) { alert("Allow popups for this page to download receipts."); return; }
        w.document.write(html);
        w.document.close();
        w.focus();
        setTimeout(() => { w.print(); }, 400);
    }

    // ── Total Stock Modal ──────────────────────────────────
    function showTotalStock() {
        const data = loadStore();
        const existing = document.getElementById("wms-stock-modal");
        if (existing) existing.remove();

        const byWarehouse = {};
        let grandQty = 0, grandValue = 0;
        data.forEach(r => {
            if (!byWarehouse[r.location]) byWarehouse[r.location] = { qty: 0, value: 0, items: [] };
            byWarehouse[r.location].qty   += r.qty;
            byWarehouse[r.location].value += r.qty * r.price;
            byWarehouse[r.location].items.push(r);
            grandQty   += r.qty;
            grandValue += r.qty * r.price;
        });

        const overlay = el("div", { id: "wms-stock-modal", style: {
            position:"fixed", inset:"0", background:"rgba(0,0,0,0.75)",
            display:"flex", alignItems:"center", justifyContent:"center",
            zIndex:"9999", backdropFilter:"blur(4px)"
        }});

        const modal = el("div", { style: {
            background:"#161b22", border:"1px solid rgba(255,255,255,0.08)",
            borderRadius:"14px", width:"660px", maxWidth:"95vw",
            maxHeight:"82vh", overflowY:"auto", padding:"28px",
            fontFamily:"'DM Sans',sans-serif", color:"#e6edf3"
        }});

        // Header
        const hdr = el("div", { style:{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"20px" }});
        hdr.appendChild(el("div", { html:`<div style="font-size:18px;font-weight:700">Total Stock Overview</div><div style="font-size:13px;color:#8b949e;margin-top:3px">${data.length} product(s) · ${Object.keys(byWarehouse).length} warehouse(s)</div>` }));
        const closeBtn = el("button", { text:"✕", style:{ background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.08)", color:"#8b949e", borderRadius:"8px", padding:"6px 12px", cursor:"pointer", fontSize:"14px" }});
        closeBtn.onclick = () => overlay.remove();
        hdr.appendChild(closeBtn);
        modal.appendChild(hdr);

        // Summary cards
        const grid = el("div", { style:{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:"12px", marginBottom:"22px" }});
        [
            { label:"Total Units",  value: grandQty.toLocaleString(),                                               icon:"📦" },
            { label:"Total Value",  value: "Rs." + grandValue.toLocaleString(undefined,{minimumFractionDigits:2}),  icon:"💰" },
            { label:"Products",     value: data.length,                                                              icon:"🏷" },
        ].forEach(s => {
            grid.appendChild(el("div", { html:`<div style="background:rgba(14,165,161,0.08);border:1px solid rgba(14,165,161,0.15);border-radius:10px;padding:16px;text-align:center"><div style="font-size:22px">${s.icon}</div><div style="font-size:22px;font-weight:700;margin:4px 0">${s.value}</div><div style="font-size:11px;color:#8b949e;text-transform:uppercase;letter-spacing:.06em">${s.label}</div></div>` }));
        });
        modal.appendChild(grid);

        if (data.length === 0) {
            modal.appendChild(el("div", { html:`<div style="text-align:center;padding:40px;color:#8b949e">No products saved yet. Add products and click Save All.</div>` }));
        }

        // Per-warehouse table
        Object.entries(byWarehouse).forEach(([wh, info]) => {
            modal.appendChild(el("div", { html:`<div style="font-size:12px;font-weight:700;color:#0ea5a1;margin-bottom:8px;text-transform:uppercase;letter-spacing:.06em">🏭 ${wh}</div>` }));
            const tbl = el("table", { style:{ width:"100%", borderCollapse:"collapse", fontSize:"13px", marginBottom:"16px" }});
            tbl.innerHTML = `<thead><tr style="border-bottom:1px solid rgba(255,255,255,0.07)">
                <th style="padding:8px;text-align:left;color:#8b949e;font-size:11px;font-weight:700;text-transform:uppercase">Product</th>
                <th style="padding:8px;text-align:right;color:#8b949e;font-size:11px;font-weight:700;text-transform:uppercase">Qty</th>
                <th style="padding:8px;text-align:right;color:#8b949e;font-size:11px;font-weight:700;text-transform:uppercase">Price</th>
                <th style="padding:8px;text-align:right;color:#8b949e;font-size:11px;font-weight:700;text-transform:uppercase">Value</th>
                <th style="padding:8px;text-align:center;color:#8b949e;font-size:11px;font-weight:700;text-transform:uppercase">Status</th>
            </tr></thead>`;
            const tb = document.createElement("tbody");
            info.items.forEach(r => {
                const sc = statusColor(r.status);
                const tr = document.createElement("tr");
                tr.style.borderBottom = "1px solid rgba(255,255,255,0.04)";
                tr.innerHTML = `
                    <td style="padding:9px 8px;font-weight:600">${r.product}</td>
                    <td style="padding:9px 8px;text-align:right">${r.qty}</td>
                    <td style="padding:9px 8px;text-align:right">Rs.${Number(r.price).toFixed(2)}</td>
                    <td style="padding:9px 8px;text-align:right">Rs.${(r.qty*r.price).toFixed(2)}</td>
                    <td style="padding:9px 8px;text-align:center"><span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;background:${sc.bg};color:${sc.color};border:1px solid ${sc.border}">${r.status}</span></td>`;
                tb.appendChild(tr);
            });
            // Subtotal
            const sub = document.createElement("tr");
            sub.style.borderTop = "1px solid rgba(255,255,255,0.08)";
            sub.innerHTML = `<td style="padding:9px 8px;font-weight:700;color:#8b949e">Subtotal</td>
                <td style="padding:9px 8px;text-align:right;font-weight:700">${info.qty}</td><td></td>
                <td style="padding:9px 8px;text-align:right;font-weight:700">Rs.${info.value.toFixed(2)}</td><td></td>`;
            tb.appendChild(sub);
            tbl.appendChild(tb);
            modal.appendChild(tbl);
        });

        overlay.appendChild(modal);
        overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
        document.body.appendChild(overlay);
    }

    // ── Stock Adjustment Modal ─────────────────────────────
    function showAdjustModal(rowIndex, onDone) {
        const data = loadStore();
        const row = data[rowIndex];
        if (!row) return;

        const existing = document.getElementById("wms-adjust-modal");
        if (existing) existing.remove();

        const overlay = el("div", { id:"wms-adjust-modal", style:{
            position:"fixed", inset:"0", background:"rgba(0,0,0,0.75)",
            display:"flex", alignItems:"center", justifyContent:"center",
            zIndex:"9999", backdropFilter:"blur(4px)"
        }});

        const modal = el("div", { style:{
            background:"#161b22", border:"1px solid rgba(255,255,255,0.08)",
            borderRadius:"14px", width:"420px", maxWidth:"95vw",
            padding:"28px", fontFamily:"'DM Sans',sans-serif", color:"#e6edf3"
        }});

        modal.innerHTML = `
            <div style="font-size:17px;font-weight:700;margin-bottom:4px">Stock Adjustment</div>
            <div style="font-size:13px;color:#8b949e;margin-bottom:20px">Product: <strong style="color:#e6edf3">${row.product}</strong> &nbsp;|&nbsp; Current qty: <strong style="color:#0ea5a1">${row.qty}</strong></div>

            <label style="font-size:11px;font-weight:700;color:#8b949e;text-transform:uppercase;letter-spacing:.06em;display:block;margin-bottom:8px">Adjustment Type</label>
            <select id="adj-type" style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#e6edf3;font-size:14px;font-family:inherit;margin-bottom:14px">
                <option value="add">+ Add Stock (Receipt / Restock)</option>
                <option value="remove">- Remove Stock (Dispatch / Loss)</option>
                <option value="set">= Set Exact Quantity (Recount)</option>
            </select>

            <label style="font-size:11px;font-weight:700;color:#8b949e;text-transform:uppercase;letter-spacing:.06em;display:block;margin-bottom:8px">Quantity</label>
            <input id="adj-qty" type="number" min="0" value="1" style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#e6edf3;font-size:14px;font-family:inherit;margin-bottom:14px">

            <label style="font-size:11px;font-weight:700;color:#8b949e;text-transform:uppercase;letter-spacing:.06em;display:block;margin-bottom:8px">Reason (optional)</label>
            <input id="adj-reason" type="text" placeholder="e.g. Damaged goods, recount, supplier delivery..." style="width:100%;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#e6edf3;font-size:14px;font-family:inherit;margin-bottom:6px">

            <div id="adj-preview" style="font-size:13px;color:#fbbf24;margin:12px 0 18px;min-height:20px"></div>

            <div style="display:flex;gap:10px">
                <button id="adj-confirm" style="flex:1;padding:11px;background:linear-gradient(135deg,#0ea5a1,#0891b2);color:#fff;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit">Apply</button>
                <button id="adj-cancel" style="padding:11px 18px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);color:#8b949e;border-radius:8px;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit">Cancel</button>
            </div>
        `;

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        function updatePreview() {
            const type = document.getElementById("adj-type").value;
            const qty  = Number(document.getElementById("adj-qty").value || 0);
            let newQty = row.qty;
            if (type === "add")    newQty = row.qty + qty;
            if (type === "remove") newQty = Math.max(0, row.qty - qty);
            if (type === "set")    newQty = qty;
            document.getElementById("adj-preview").innerHTML =
                `New quantity: <strong style="color:#0ea5a1">${newQty}</strong> &nbsp;→&nbsp; Status: <strong style="color:#fbbf24">${autoStatus(newQty)}</strong>`;
        }
        document.getElementById("adj-type").addEventListener("change", updatePreview);
        document.getElementById("adj-qty").addEventListener("input", updatePreview);
        updatePreview();

        document.getElementById("adj-cancel").onclick = () => overlay.remove();
        overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });

        document.getElementById("adj-confirm").onclick = () => {
            const type   = document.getElementById("adj-type").value;
            const qty    = Number(document.getElementById("adj-qty").value || 0);
            const reason = document.getElementById("adj-reason").value.trim();

            if (type === "add")    data[rowIndex].qty = row.qty + qty;
            if (type === "remove") data[rowIndex].qty = Math.max(0, row.qty - qty);
            if (type === "set")    data[rowIndex].qty = qty;

            data[rowIndex].status = autoStatus(data[rowIndex].qty);
            if (reason) data[rowIndex].lastAdjustment = reason;

            saveStore(data);
            overlay.remove();
            onDone && onDone();
        };
    }

    // ── Main UI ────────────────────────────────────────────
    function buildUI(root) {
        root.innerHTML = "";

        const style = document.createElement("style");
        style.textContent = `
            #operations-app { font-family:'DM Sans',system-ui,sans-serif; }
            .ops-toolbar { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:16px; align-items:center; }
            .ops-btn { padding:9px 16px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; border:none; font-family:inherit; transition:opacity .15s; }
            .ops-btn-primary  { background:linear-gradient(135deg,#0ea5a1,#0891b2); color:#fff; }
            .ops-btn-secondary{ background:rgba(255,255,255,0.06); color:#e6edf3; border:1px solid rgba(255,255,255,0.08); }
            .ops-btn-success  { background:rgba(52,211,153,0.12); color:#34d399; border:1px solid rgba(52,211,153,0.2); }
            .ops-btn:hover { opacity:.82; }
            .ops-table { width:100%; border-collapse:collapse; font-size:13px; }
            .ops-table th { padding:10px 12px; text-align:left; font-size:11px; font-weight:700; color:#8b949e; text-transform:uppercase; letter-spacing:.06em; background:rgba(255,255,255,0.02); border-bottom:1px solid rgba(255,255,255,0.06); white-space:nowrap; }
            .ops-table td { padding:10px 12px; border-bottom:1px solid rgba(255,255,255,0.04); color:#e6edf3; vertical-align:middle; }
            .ops-table tr:hover td { background:rgba(255,255,255,0.015); }
            .ops-input { background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); color:#e6edf3; padding:7px 10px; border-radius:6px; font-size:13px; font-family:inherit; }
            .ops-input:focus { outline:none; border-color:#0ea5a1; box-shadow:0 0 0 3px rgba(14,165,161,0.1); }
            .ops-select { background:#1c2128; border:1px solid rgba(255,255,255,0.08); color:#e6edf3; padding:7px 10px; border-radius:6px; font-size:13px; font-family:inherit; }
            .status-badge { padding:3px 10px; border-radius:20px; font-size:11px; font-weight:700; display:inline-block; margin-left:6px; vertical-align:middle; }
            .action-btn { padding:5px 10px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer; border:none; font-family:inherit; margin:2px; }
            .action-btn:hover { opacity:.8; }
            .btn-receipt { background:rgba(99,102,241,0.12); color:#a5b4fc; border:1px solid rgba(99,102,241,0.2); }
            .btn-adjust  { background:rgba(251,191,36,0.1);  color:#fbbf24;  border:1px solid rgba(251,191,36,0.2); }
            .btn-remove  { background:rgba(248,113,113,0.08);color:#f87171;  border:1px solid rgba(248,113,113,0.2); }
        `;
        root.appendChild(style);

        // Toolbar
        const toolbar = el("div", { class:"ops-toolbar" });
        const addBtn   = el("button", { type:"button", class:"ops-btn ops-btn-primary",   text:"+ Add Product" });
        const saveBtn  = el("button", { type:"button", class:"ops-btn ops-btn-secondary",  text:"Save All" });
        const stockBtn = el("button", { type:"button", class:"ops-btn ops-btn-success",    text:"Total Stock" });
        toolbar.appendChild(addBtn);
        toolbar.appendChild(saveBtn);
        toolbar.appendChild(stockBtn);
        root.appendChild(toolbar);

        // Table
        const table = document.createElement("table");
        table.className = "ops-table";
        table.innerHTML = `<thead><tr>
            <th>Product</th><th>Qty</th><th>Price (Rs.)</th>
            <th>Location</th><th>Status</th><th>Actions</th>
        </tr></thead>`;
        const tbody = document.createElement("tbody");
        table.appendChild(tbody);
        root.appendChild(table);

        // Load stored rows
        const stored = loadStore();
        if (stored.length > 0) {
            stored.forEach((row) => addRow(tbody, row));
        } else {
            addRow(tbody, {});
        }

        addBtn.addEventListener("click", () => addRow(tbody, {}));

        saveBtn.addEventListener("click", () => {
            const data = collectData(tbody);
            saveStore(data);
            tbody.innerHTML = "";
            data.forEach(row => addRow(tbody, row));
            showToast("Saved " + data.length + " product(s)");
        });

        stockBtn.addEventListener("click", () => {
            // Auto-save current state before showing stock
            saveStore(collectData(tbody));
            showTotalStock();
        });
    }

    function addRow(tbody, initial = {}) {
        const tr = document.createElement("tr");

        // Product
        const td1 = document.createElement("td");
        const prodInput = document.createElement("input");
        prodInput.type = "text"; prodInput.className = "ops-input";
        prodInput.style.width = "150px"; prodInput.placeholder = "Product name";
        prodInput.value = initial.product || "";
        td1.appendChild(prodInput);

        // Qty
        const td2 = document.createElement("td");
        const qtyInput = document.createElement("input");
        qtyInput.type = "number"; qtyInput.className = "ops-input";
        qtyInput.style.width = "70px"; qtyInput.min = "0";
        qtyInput.value = initial.qty != null ? initial.qty : 1;
        td2.appendChild(qtyInput);

        // Price
        const td3 = document.createElement("td");
        const priceInput = document.createElement("input");
        priceInput.type = "number"; priceInput.className = "ops-input";
        priceInput.style.width = "90px"; priceInput.min = "0"; priceInput.step = "0.01";
        priceInput.value = initial.price != null ? initial.price : 0;
        td3.appendChild(priceInput);

        // Location
        const td4 = document.createElement("td");
        const locSelect = document.createElement("select");
        locSelect.className = "ops-select";
        WAREHOUSES.forEach(w => {
            const opt = document.createElement("option");
            opt.value = w; opt.textContent = w;
            if (initial.location === w) opt.selected = true;
            locSelect.appendChild(opt);
        });
        td4.appendChild(locSelect);

        // Status
        const td5 = document.createElement("td");
        const statusSel = document.createElement("select");
        statusSel.className = "ops-select";
        const derivedStatus = initial.status || autoStatus(Number(qtyInput.value));
        STATUSES.forEach(s => {
            const opt = document.createElement("option");
            opt.value = s; opt.textContent = s;
            if (s === derivedStatus) opt.selected = true;
            statusSel.appendChild(opt);
        });
        const badgeSpan = document.createElement("span");
        badgeSpan.className = "status-badge";
        function updateBadge() {
            const sc = statusColor(statusSel.value);
            badgeSpan.textContent = statusSel.value;
            Object.assign(badgeSpan.style, { background: sc.bg, color: sc.color, border: "1px solid " + sc.border });
        }
        statusSel.addEventListener("change", updateBadge);
        qtyInput.addEventListener("input", () => {
            statusSel.value = autoStatus(Number(qtyInput.value));
            updateBadge();
        });
        updateBadge();
        td5.appendChild(statusSel);
        td5.appendChild(badgeSpan);

        // Actions
        const td6 = document.createElement("td");
        td6.style.whiteSpace = "nowrap";

        const receiptBtn = document.createElement("button");
        receiptBtn.textContent = "Receipt";
        receiptBtn.className = "action-btn btn-receipt";
        receiptBtn.onclick = () => downloadReceipt({
            product: prodInput.value || "—",
            qty:     Number(qtyInput.value),
            price:   Number(priceInput.value),
            location: locSelect.value,
            status:  statusSel.value
        });

        const adjustBtn = document.createElement("button");
        adjustBtn.textContent = "Adjust";
        adjustBtn.className = "action-btn btn-adjust";
        adjustBtn.onclick = () => {
            const allData = collectData(tr.closest("tbody"));
            saveStore(allData);
            const rowIdx = Array.from(tr.closest("tbody").querySelectorAll("tr")).indexOf(tr);
            showAdjustModal(rowIdx, () => {
                const root = document.getElementById("operations-app");
                if (root) buildUI(root);
            });
        };

        const removeBtn = document.createElement("button");
        removeBtn.textContent = "Remove";
        removeBtn.className = "action-btn btn-remove";
        removeBtn.onclick = () => tr.remove();

        td6.appendChild(receiptBtn);
        td6.appendChild(adjustBtn);
        td6.appendChild(removeBtn);

        tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
        tr.appendChild(td4); tr.appendChild(td5); tr.appendChild(td6);
        tbody.appendChild(tr);
        if (!initial.product) prodInput.focus();
    }

    function collectData(tbody) {
        return Array.from(tbody.querySelectorAll("tr")).map(tr => {
            const inputs  = tr.querySelectorAll("input");
            const selects = tr.querySelectorAll("select");
            return {
                product:  inputs[0]?.value || "",
                qty:      Number(inputs[1]?.value || 0),
                price:    Number(inputs[2]?.value || 0),
                location: selects[0]?.value || WAREHOUSES[0],
                status:   selects[1]?.value || "In Stock"
            };
        }).filter(r => r.product);
    }

    function showToast(msg) {
        const existing = document.getElementById("wms-toast");
        if (existing) existing.remove();
        const t = document.createElement("div");
        t.id = "wms-toast";
        t.textContent = msg;
        Object.assign(t.style, {
            position:"fixed", bottom:"24px", right:"24px",
            background:"#161b22", border:"1px solid rgba(14,165,161,0.3)",
            color:"#34d399", padding:"12px 20px", borderRadius:"10px",
            fontSize:"14px", fontWeight:"600", zIndex:"99999",
            fontFamily:"'DM Sans',sans-serif", boxShadow:"0 8px 24px rgba(0,0,0,0.3)",
            transition:"opacity .3s"
        });
        document.body.appendChild(t);
        setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 2200);
    }

    // ── Init ───────────────────────────────────────────────
    function init() {
        let root = document.getElementById("operations-app");
        if (!root) {
            root = document.createElement("div");
            root.id = "operations-app";
            document.body.appendChild(root);
        }
        buildUI(root);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
