/* =========================================================================
 * Sahakara ERP v7.0 — MENU 5: DEPOSITS (deposits.js)
 * Tabs: SHARE | SB / CASA | RD | FD (Smart Cache + Anti-Double-Click)
 * ========================================================================= */

(function () {
  let activeType = 'FD';
  let bundle = null;

  function markDirty() {
    if (window.kt7MarkDirty) {
      window.kt7MarkDirty('deposits');
      window.kt7MarkDirty('dashboard');
    }
  }
  async function ensureBundle(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('deposits') : true;
    if (!force && bundle && !dirty) return bundle;
    const res = await window.kt7Api('getDepositsBundleV7');
    if (res) {
      bundle = res;
      if (window.kt7ClearDirty) window.kt7ClearDirty('deposits');
    }
    return bundle;
  }
  function inr(n) {
    return '₹ ' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  async function renderFrame(force, jumpType) {
    if (jumpType && ['SHARE', 'SB', 'RD', 'FD'].indexOf(jumpType.toUpperCase()) >= 0) {
      activeType = jumpType.toUpperCase();
    }
    const root = document.getElementById('app-content');
    if (!bundle || force) {
      root.innerHTML = `<div class="dash-head"><h1>Deposits</h1></div><div class="c-card">⏳ Loading Deposits...</div>`;
    }
    try { await ensureBundle(force); } catch (err) {
      root.innerHTML = `<div class="err-banner">❌ ${err.message}</div>`; return;
    }

    const list = bundle[activeType] || [];
    const custOpts = (bundle.customers || []).map((c) => `<option value="${c.Customer_ID}">${c.Customer_ID} — ${c.Full_Name} ${c.Age_Category === 'SENIOR CITIZEN' ? '★Sr' : ''}</option>`).join('');
    const schOpts = (bundle.schemes || []).filter((s) => String(s.Scheme_Type || '').toUpperCase() === activeType)
      .map((s) => `<option value="${s.Scheme_ID}">${s.Scheme_Name} (${s.Interest_Pct}% +${s.Senior_Extra_Pct || 0}% Sr • ${s.Tenure_Months}M)</option>`).join('') || `<option value="">General ${activeType}</option>`;
    const pend = list.filter((a) => a.Status === 'PENDING');
    const actAcc = list.filter((a) => a.Status === 'ACTIVE');

    root.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Deposits (Share / SB / RD / FD)</h1>
          <small>Maker-Checker • Auto Senior Citizen Extra % • Withdrawals ONLY via Zero-Cash Vouchers</small>
        </div>
        <button type="button" id="dp-refresh" class="btn-refresh">↻ Refresh</button>
      </div>
      <div class="c-tabs">
        ${['SHARE', 'SB', 'RD', 'FD'].map((t) => `<button type="button" class="c-tab ${activeType === t ? 'active' : ''}" data-dt="${t}">${t === 'SB' ? 'SB / CASA' : t} (${(bundle[t] || []).length})</button>`).join('')}
      </div>

      <form id="dp-f-open" class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Open New ${activeType} Account (PENDING)</div>
        <div class="c-grid">
          <div><label class="c-lbl">Active Customer *</label><select class="c-sel" id="dp-cust" required>${custOpts}</select></div>
          <div><label class="c-lbl">Scheme</label><select class="c-sel" id="dp-sch">${schOpts}</select></div>
          <div><label class="c-lbl">${activeType === 'RD' ? 'Monthly Installment (₹) *' : 'Amount (₹) *'}</label><input class="c-inp" id="dp-amt" type="number" min="1" required placeholder="e.g. 10000" /></div>
          ${(activeType === 'FD' || activeType === 'RD') ? `<div><label class="c-lbl">Tenure (Months)</label><input class="c-inp" id="dp-ten" type="number" min="1" value="12" /></div>` : ''}
          <div><label class="c-lbl">Payment Mode</label><select class="c-sel" id="dp-mode"><option value="CASH">CASH (Taluk Cashier)</option><option value="UPI">UPI</option><option value="CHEQUE">CHEQUE</option></select></div>
          <div><label class="c-lbl">Ref / UTR (Optional)</label><input class="c-inp" id="dp-utr" placeholder="UTR / Cheque No" /></div>
        </div>
        <button type="submit" id="dp-btn" class="c-btn c-btn-pri" style="margin-top:12px;">Submit ${activeType} Account (PENDING)</button>
        <div id="dp-msg"></div>
      </form>

      ${(activeType === 'SB' || activeType === 'RD') && actAcc.length ? `
      <form id="dp-f-cr" class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Add ${activeType} Deposit / Installment (Income)</div>
        <div class="c-grid">
          <select class="c-sel" id="dcr-acc" required>${actAcc.map((a) => `<option value="${a.Account_No}">${a.Account_No} — ${a.Customer_Name} (Bal: ${inr(a.Current_Balance)})</option>`).join('')}</select>
          <input class="c-inp" id="dcr-amt" type="number" min="1" required placeholder="Amount (₹)" />
          <select class="c-sel" id="dcr-mode"><option value="CASH">CASH</option><option value="UPI">UPI</option></select>
        </div>
        <button type="submit" id="dcr-btn" class="c-btn c-btn-ok" style="margin-top:10px;">+ Credit Deposit</button>
      </form>` : ''}

      ${(!bundle.isAgent && pend.length) ? `
      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Pending ${activeType} Approvals (${pend.length})</div>
        ${pend.map((a) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 0;border-bottom:1px solid #f1f5f9;">
            <div><b>${a.Account_No} — ${a.Customer_Name}</b> • <b>${inr(a.Amount)}</b> ${a.Final_Interest_Pct ? '• ' + a.Final_Interest_Pct + '%' : ''}</div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="c-btn c-btn-ok" data-d-ok="${a.Account_No}">✅ Approve</button>
              <button type="button" class="c-btn c-btn-bad" data-d-no="${a.Account_No}">Reject</button>
            </div>
          </div>`).join('')}
      </div>` : ''}

      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">${activeType} Accounts (${list.length})</div>
        <div class="c-tbl-wrap">
          <table class="c-tbl">
            <thead><tr><th>A/C</th><th>Customer</th><th>Balance / Amount</th><th>Rate / Maturity</th><th>Status</th></tr></thead>
            <tbody>${list.map((a) => `
              <tr>
                <td><b>${a.Account_No || '-'}</b><br><small>${a.Start_Date || '-'}</small></td>
                <td><b>${a.Customer_Name || '-'}</b><br><small>${a.Customer_ID || '-'}</small></td>
                <td><b>${inr(a.Current_Balance || a.Amount)}</b></td>
                <td>${a.Final_Interest_Pct || 0}%<br><small>${a.Maturity_Date ? 'Mat: ' + a.Maturity_Date + ' (' + inr(a.Maturity_Amount) + ')' : '-'}</small></td>
                <td><span class="c-badge ${a.Status === 'ACTIVE' ? 'cb-active' : (a.Status === 'REJECTED' ? 'cb-rejected' : 'cb-pending')}">${a.Status || 'PENDING'}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('dp-refresh').onclick = () => renderFrame(true);
    root.querySelectorAll('.c-tab').forEach((b) => { b.onclick = () => renderFrame(false, b.dataset.dt); });

    document.getElementById('dp-f-open').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('dp-btn');
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const res = await window.kt7Api('saveDepositAccountV7', {
          depositType: activeType,
          customerId: document.getElementById('dp-cust').value,
          schemeId: document.getElementById('dp-sch').value,
          amount: document.getElementById('dp-amt').value,
          tenureMonths: document.getElementById('dp-ten') ? document.getElementById('dp-ten').value : 0,
          mode: document.getElementById('dp-mode').value,
          utrRef: document.getElementById('dp-utr').value.trim()
        });
        markDirty();
        document.getElementById('dp-msg').innerHTML = `<div class="c-msg c-msg-ok">✅ <b>${res.accountNo}</b> created (PENDING) • Rate: <b>${res.finalInterestPct}%</b></div>`;
        await ensureBundle(true);
        renderFrame(false);
      } catch (err) {
        document.getElementById('dp-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
        btn.disabled = false; btn.textContent = 'Submit ' + activeType + ' Account (PENDING)';
      }
    };

    const crForm = document.getElementById('dp-f-cr');
    if (crForm) {
      crForm.onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('dcr-btn');
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await window.kt7Api('saveDepositCreditV7', {
            depositType: activeType, accountNo: document.getElementById('dcr-acc').value,
            amount: document.getElementById('dcr-amt').value, mode: document.getElementById('dcr-mode').value
          });
          markDirty();
          renderFrame(true);
        } catch (err) {
          btn.disabled = false;
        }
      };
    }

    const act = async (accNo, decision) => {
      await window.kt7Api('approveDepositAccountV7', { depositType: activeType, accountNo: accNo, decision });
      markDirty();
      renderFrame(true);
    };
    root.querySelectorAll('[data-d-ok]').forEach((b) => (b.onclick = () => act(b.dataset.dOk, 'APPROVE')));
    root.querySelectorAll('[data-d-no]').forEach((b) => (b.onclick = () => act(b.dataset.dNo, 'REJECT')));
  }

  window.renderDepositsMenu = function (subTab) {
    renderFrame(false, subTab);
  };
})();
