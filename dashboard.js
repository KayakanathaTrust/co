/* =========================================================================
 * Sahakara ERP v7.0 — MENU 1: DASHBOARD (dashboard.js)
 * Renders Active Counters, Pending Approvals, Cash Summary (Privacy Eye),
 * Matured Accounts, Loan Dues & Pending Interest Payouts.
 * ========================================================================= */

(function () {
  let cashHidden = true;
  let lastData = null;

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
        <!-- LEFT: COUNTERS + PENDING APPROVALS -->
        <div>
          <div class="kpi-grid">
            <div class="kpi-card"><div><div class="kpi-val">${c.totalCustomers || 0}</div><div class="kpi-lbl">Total Customers</div></div><div class="kpi-ico">👥</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeShare || 0}</div><div class="kpi-lbl">Active Share Accounts</div></div><div class="kpi-ico">📜</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeLoans || 0}</div><div class="kpi-lbl">Active Loan Accounts</div></div><div class="kpi-ico">💳</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeFD || 0}</div><div class="kpi-lbl">Active FD Accounts</div></div><div class="kpi-ico">🚩</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeRD || 0}</div><div class="kpi-lbl">Active RD Accounts</div></div><div class="kpi-ico">🪙</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activePigmy || 0}</div><div class="kpi-lbl">Active Pigmy Accounts</div></div><div class="kpi-ico">🐷</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeCASA || 0}</div><div class="kpi-lbl">Active CASA / SB</div></div><div class="kpi-ico">📒</div></div>
            <div class="kpi-card"><div><div class="kpi-val">${c.activeSuspense || 0}</div><div class="kpi-lbl">Active Suspense Acc.</div></div><div class="kpi-ico">🗂️</div></div>
          </div>

          <div class="section-card">
            <h2>Pending Approvals (Maker-Checker)</h2>
            <div class="pending-grid">
              <div class="pend-item"><span>👥</span><div><div class="pend-num">${p.customer || 0}</div><div class="pend-txt">Customer Approval</div></div></div>
              <div class="pend-item"><span>📒</span><div><div class="pend-num">${p.casa || 0}</div><div class="pend-txt">CASA / SB Approval</div></div></div>
              <div class="pend-item"><span>📜</span><div><div class="pend-num">${p.share || 0}</div><div class="pend-txt">Share Approval</div></div></div>
              <div class="pend-item"><span>🪙</span><div><div class="pend-num">${p.rd || 0}</div><div class="pend-txt">RD Approval</div></div></div>
              <div class="pend-item"><span>🐷</span><div><div class="pend-num">${p.pigmy || 0}</div><div class="pend-txt">Pigmy Approval</div></div></div>
              <div class="pend-item"><span>💳</span><div><div class="pend-num">${p.loan || 0}</div><div class="pend-txt">Loan Approval</div></div></div>
              <div class="pend-item urgent"><span>🏦</span><div><div class="pend-num">${p.outgoingCheque || 0}</div><div class="pend-txt">Cheque Dual-Approval</div></div></div>
            </div>
          </div>
        </div>

        <!-- RIGHT SIDEBAR: CASH SUMMARY & ALERTS -->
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
            <div class="side-row"><span>🚩 FD Accounts</span><span class="side-val">${m.fd || 0}</span></div>
            <div class="side-row"><span>🪙 RD Accounts</span><span class="side-val">${m.rd || 0}</span></div>
            <div class="side-row"><span>🐷 Pigmy Accounts</span><span class="side-val">${m.pigmy || 0}</span></div>
          </div>

          <div class="section-card">
            <h2>Loan Due Accounts</h2>
            <div class="side-row"><span>⚠️ Active Dues</span><span class="side-val" style="color:#dc2626;">${l.activeDues || 0}</span></div>
            <div class="side-row"><span>🚨 NPA Accounts</span><span class="side-val" style="color:#b91c1c;">${l.npaCount || 0}</span></div>
          </div>

          <div class="section-card">
            <h2>Pending Interest Payouts</h2>
            <div class="side-row"><span>FD / RD Interest</span><span class="side-val">${d.pendingInterestPayouts || 0}</span></div>
          </div>

          <div class="gov-note">
            <b>Governance Rule:</b> ಎಲ್ಲಾ ಆದಾಯವು ಒಂದೇ <b>Taluk Cashier</b> → Bank ಮೂಲಕ.
            ಹೊರ ಹೋಗುವ ಪಾವತಿಗಳು ಕಟ್ಟುನಿಟ್ಟಾಗಿ <b>Zero Cash (Cheque / Bank Transfer ONLY)</b>.
          </div>
        </aside>
      </div>
    `;

    document.getElementById('btn-dash-refresh').onclick = () => window.renderDashboardMenu();
    document.getElementById('btn-toggle-eye').onclick = () => {
      cashHidden = !cashHidden;
      if (lastData) paintDashboard(lastData);
    };
  }

  window.renderDashboardMenu = async function () {
    renderLoading();
    try {
      const res = await window.kt7Api('getDashboardSummaryV7');
      if (res) paintDashboard(res);
    } catch (err) {
      document.getElementById('app-content').innerHTML =
        `<div class="err-banner">❌ ${err.message}</div>` +
        `<button type="button" class="btn-refresh" onclick="window.renderDashboardMenu()">↻ Retry</button>`;
    }
  };

  // Auto-load on first open
  window.renderDashboardMenu();
})();
