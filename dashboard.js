/* =========================================================================
 * Sahakara ERP v7.0 — MENU 1: DASHBOARD (dashboard.js)
 * Features:
 *   - Smart Cache: Zero reload on tab switch; reloads ONLY on change / Refresh
 *   - Clickable KPI, Pending & Sidebar boxes -> jump straight to target menu/tab
 *   - Cash Summary Privacy Eye toggle
 * ========================================================================= */

(function () {
  let cashHidden = true;
  let lastData = null;
  const dirtyFlags = { dashboard: true, customers: true };

  /* Shared dirty-flag & menu navigation helpers for all menus */
  window.kt7MarkDirty = function (key) {
    if (!key) {
      Object.keys(dirtyFlags).forEach((k) => (dirtyFlags[k] = true));
      return;
    }
    dirtyFlags[key] = true;
  };
  window.kt7IsDirty = function (key) {
    return dirtyFlags[key] !== false;
  };
  window.kt7ClearDirty = function (key) {
    dirtyFlags[key] = false;
  };

  window.kt7GoMenu = function (menu, subTab) {
    document.querySelectorAll('.nav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.menu === menu);
    });
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');

    if (menu === 'dashboard') {
      window.renderDashboardMenu(false);
    } else if (menu === 'customers' && typeof window.renderCustomersMenu === 'function') {
      window.renderCustomersMenu(subTab || 'list');
    } else {
      const btn = document.querySelector(`.nav-item[data-menu="${menu}"]`);
      if (btn) btn.click();
    }
  };

  function injectHoverStyle() {
    if (document.getElementById('kt7-dash-hover')) return;
    const s = document.createElement('style');
    s.id = 'kt7-dash-hover';
    s.textContent = `
      .kpi-click, .pend-click, .side-click { cursor: pointer; transition: transform .12s, box-shadow .12s, border-color .12s; }
      .kpi-click:hover, .pend-click:hover { transform: translateY(-2px); border-color: #0f766e !important; box-shadow: 0 6px 16px rgba(15,118,110,.12) !important; }
      .side-click:hover { background: #f0fdfa; border-radius: 6px; padding-left: 6px; padding-right: 6px; }
    `;
    document.head.appendChild(s);
  }

  function fmtINR(n) {
    const num = Number(n) || 0;
    return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function renderLoading() {
    const root = document.getElementById('app-content');
    root.innerHTML =
      `<div class="dash-head"><div><h1>Dashboard</h1><small>Loading live counts from Society Sheet...</small></div></div>` +
      `<div class="section-card">⏳ ದಯವಿಟ್ಟು ಕಾಯಿರಿ, ಲೈವ್ ಡೇಟಾ ಲೋಡ್ ಆಗುತ್ತಿದೆ...</div>`;
  }

  function paintDashboard(d) {
    injectHoverStyle();
    lastData = d;
    const c = d.counters || {};
    const p = d.pending || {};
    const m = d.matured || {};
    const l = d.loanDues || {};
    const cs = d.cashSummary || {};

    const openTxt = cashHidden ? '•••••' : fmtINR(cs.openingBalance);
    const closeTxt = cashHidden ? '•••••' : fmtINR(cs.closingBalance);
    const inTxt = cashHidden ? '•••••' : fmtINR(cs.todayIncome);
    const eyeIcon = cashHidden ? '👁' : '🙈';

    const root = document.getElementById('app-content');
    root.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Dashboard</h1>
          <small>${d.societyName || ''} • App #${d.appId || ''} • Updated: ${d.updatedAt || '-'}</small>
        </div>
        <button type="button" id="btn-dash-refresh" class="btn-refresh">↻ Refresh</button>
      </div>

      <div class="dash-grid">
        <!-- LEFT: CLICKABLE COUNTERS + PENDING APPROVALS -->
        <div>
          <div class="kpi-grid">
            <div class="kpi-card kpi-click" data-go="customers" data-sub="list"><div><div class="kpi-val">${c.totalCustomers || 0}</div><div class="kpi-lbl">Total Customers</div></div><div class="kpi-ico">👥</div></div>
            <div class="kpi-card kpi-click" data-go="deposits" data-sub="share"><div><div class="kpi-val">${c.activeShare || 0}</div><div class="kpi-lbl">Active Share Accounts</div></div><div class="kpi-ico">📜</div></div>
            <div class="kpi-card kpi-click" data-go="loans" data-sub="list"><div><div class="kpi-val">${c.activeLoans || 0}</div><div class="kpi-lbl">Active Loan Accounts</div></div><div class="kpi-ico">💳</div></div>
            <div class="kpi-card kpi-click" data-go="deposits" data-sub="fd"><div><div class="kpi-val">${c.activeFD || 0}</div><div class="kpi-lbl">Active FD Accounts</div></div><div class="kpi-ico">🚩</div></div>
            <div class="kpi-card kpi-click" data-go="deposits" data-sub="rd"><div><div class="kpi-val">${c.activeRD || 0}</div><div class="kpi-lbl">Active RD Accounts</div></div><div class="kpi-ico">💰</div></div>
            <div class="kpi-card kpi-click" data-go="pigmi" data-sub="accounts"><div><div class="kpi-val">${c.activePigmy || 0}</div><div class="kpi-lbl">Active Pigmy Accounts</div></div><div class="kpi-ico">🐷</div></div>
            <div class="kpi-card kpi-click" data-go="deposits" data-sub="sb"><div><div class="kpi-val">${c.activeCASA || 0}</div><div class="kpi-lbl">Active CASA / SB</div></div><div class="kpi-ico">📒</div></div>
            <div class="kpi-card kpi-click" data-go="deposits" data-sub="suspense"><div><div class="kpi-val">${c.activeSuspense || 0}</div><div class="kpi-lbl">Active Suspense Acc.</div></div><div class="kpi-ico">🗂️</div></div>
          </div>

          <div class="section-card">
            <h2>Pending Approvals (Maker-Checker)</h2>
            <div class="pending-grid">
              <div class="pend-item pend-click" data-go="customers" data-sub="approve"><span>👥</span><div><div class="pend-num">${p.customer || 0}</div><div class="pend-txt">Customer Approval</div></div></div>
              <div class="pend-item pend-click" data-go="deposits" data-sub="sb"><span>📒</span><div><div class="pend-num">${p.casa || 0}</div><div class="pend-txt">CASA / SB Approval</div></div></div>
              <div class="pend-item pend-click" data-go="deposits" data-sub="share"><span>📜</span><div><div class="pend-num">${p.share || 0}</div><div class="pend-txt">Share Approval</div></div></div>
              <div class="pend-item pend-click" data-go="deposits" data-sub="rd"><span>💰</span><div><div class="pend-num">${p.rd || 0}</div><div class="pend-txt">RD Approval</div></div></div>
              <div class="pend-item pend-click" data-go="pigmi" data-sub="approve"><span>🐷</span><div><div class="pend-num">${p.pigmy || 0}</div><div class="pend-txt">Pigmy Approval</div></div></div>
              <div class="pend-item pend-click" data-go="loans" data-sub="approve"><span>💳</span><div><div class="pend-num">${p.loan || 0}</div><div class="pend-txt">Loan Approval</div></div></div>
              <div class="pend-item urgent pend-click" data-go="vouchers" data-sub="approve"><span>🏦</span><div><div class="pend-num">${p.outgoingCheque || 0}</div><div class="pend-txt">Cheque Dual-Approval</div></div></div>
            </div>
          </div>
        </div>

        <!-- RIGHT SIDEBAR: CASH SUMMARY & CLICKABLE ALERTS -->
        <aside>
          <div class="section-card">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
              <h2 style="margin:0;">Cash Summary</h2>
              <button type="button" id="btn-toggle-eye" class="eye-btn" title="Show/Hide Cash">${eyeIcon}</button>
            </div>
            <div class="side-row"><span>Opening Bal.</span><span class="side-val">${openTxt}</span></div>
            <div class="side-row"><span>Today's Income</span><span class="side-val" style="color:#15803d;">${inTxt}</span></div>
            <div class="side-row"><span>Closing Bal.</span><span class="side-val">${closeTxt}</span></div>
          </div>

          <div class="section-card">
            <h2>Matured Accounts</h2>
            <div class="side-row side-click" data-go="deposits" data-sub="fd"><span>🚩 FD Accounts</span><span class="side-val">${m.fd || 0}</span></div>
            <div class="side-row side-click" data-go="deposits" data-sub="rd"><span>💰 RD Accounts</span><span class="side-val">${m.rd || 0}</span></div>
            <div class="side-row side-click" data-go="pigmi" data-sub="accounts"><span>🐷 Pigmy Accounts</span><span class="side-val">${m.pigmy || 0}</span></div>
          </div>

          <div class="section-card">
            <h2>Loan Due Accounts</h2>
            <div class="side-row side-click" data-go="loans" data-sub="due"><span>⚠️ Active Dues</span><span class="side-val" style="color:#dc2626;">${l.activeDues || 0}</span></div>
            <div class="side-row side-click" data-go="loans" data-sub="npa"><span>🚨 NPA Accounts</span><span class="side-val" style="color:#b91c1c;">${l.npaCount || 0}</span></div>
          </div>

          <div class="section-card">
            <h2>Pending Interest Payouts</h2>
            <div class="side-row side-click" data-go="deposits" data-sub="interest"><span>FD / RD Interest</span><span class="side-val">${d.pendingInterestPayouts || 0}</span></div>
          </div>

          <div class="gov-note">
            <b>Governance Rule:</b> ಎಲ್ಲಾ ಆದಾಯವು ಒಂದೇ <b>Taluk Cashier</b> → Bank ಮೂಲಕ.
            ಹೊರ ಹೋಗುವ ಪಾವತಿಗಳು ಕಟ್ಟುನಿಟ್ಟಾಗಿ <b>Zero Cash (Cheque / Bank Transfer ONLY)</b>.
          </div>
        </aside>
      </div>
    `;

    root.querySelectorAll('[data-go]').forEach((el) => {
      el.onclick = () => window.kt7GoMenu(el.dataset.go, el.dataset.sub);
    });
    document.getElementById('btn-dash-refresh').onclick = () => window.renderDashboardMenu(true);
    document.getElementById('btn-toggle-eye').onclick = () => {
      cashHidden = !cashHidden;
      if (lastData) paintDashboard(lastData);
    };
  }

  window.renderDashboardMenu = async function (forceReload) {
    if (!forceReload && lastData && !window.kt7IsDirty('dashboard')) {
      paintDashboard(lastData); // Instant 0ms from cache!
      return;
    }
    renderLoading();
    try {
      const res = await window.kt7Api('getDashboardSummaryV7');
      if (res) {
        window.kt7ClearDirty('dashboard');
        paintDashboard(res);
      }
    } catch (err) {
      document.getElementById('app-content').innerHTML =
        `<div class="err-banner">❌ ${err.message}</div>` +
        `<button type="button" class="btn-refresh" onclick="window.renderDashboardMenu(true)">↻ Retry</button>`;
    }
  };

  // Auto-load once on first open
  window.renderDashboardMenu(true);
})();
