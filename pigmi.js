/* =========================================================================
 * Sahakara ERP v7.0 — MENU 4: PIGMY (pigmi.js)
 * Auto-adapts UI for PIGMY_AGENT vs TALUK_CASHIER / ADMIN
 * ========================================================================= */

(function () {
  let activeTab = 'collect';
  let bundle = null;

  function markDirty() {
    if (window.kt7MarkDirty) {
      window.kt7MarkDirty('pigmi');
      window.kt7MarkDirty('dashboard');
    }
  }

  async function ensureBundle(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('pigmi') : true;
    if (!force && bundle && !dirty) return bundle;
    const res = await window.kt7Api('getPigmyBundleV7');
    if (res) {
      bundle = res;
      if (window.kt7ClearDirty) window.kt7ClearDirty('pigmi');
    }
    return bundle;
  }

  function inr(n) {
    return '₹ ' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  async function renderFrame(force, jumpTab) {
    if (jumpTab) activeTab = jumpTab;
    const root = document.getElementById('app-content');
    if (!bundle || force) {
      root.innerHTML = `<div class="dash-head"><h1>Pigmy</h1></div><div class="section-card">⏳ Loading Pigmy data...</div>`;
    }
    try {
      await ensureBundle(force);
    } catch (err) {
      root.innerHTML = `<div class="err-banner">❌ ${err.message}</div>`;
      return;
    }

    const pendAcc = (bundle.accounts || []).filter((a) => a.Status === 'PENDING').length;
    const cashHold = (bundle.txns || []).filter((t) => t.Cash_Status === 'AGENT_HOLD').reduce((s, t) => s + (Number(t.Amount) || 0), 0);

    root.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Pigmy ${bundle.isAgent ? '• My Route' : ''}</h1>
          <small>${bundle.isAgent ? 'Agent View (Own Accounts Only)' : 'Accounts • Daily Collection • Single Taluk Cashier Handover'}</small>
        </div>
        <button type="button" id="pg-refresh" class="btn-refresh">↻ Refresh</button>
      </div>
      <div class="c-tabs">
        <button type="button" class="c-tab ${activeTab === 'collect' ? 'active' : ''}" data-pt="collect">💰 Daily Collection</button>
        <button type="button" class="c-tab ${activeTab === 'accounts' ? 'active' : ''}" data-pt="accounts">🐷 Pigmy Accounts</button>
        ${!bundle.isAgent ? `<button type="button" class="c-tab ${activeTab === 'approve' ? 'active' : ''}" data-pt="approve">✅ Approve (${pendAcc})</button>` : ''}
        <button type="button" class="c-tab ${activeTab === 'handover' ? 'active' : ''}" data-pt="handover">🏦 Handover (${inr(cashHold)})</button>
      </div>
      <div id="pg-body"></div>
    `;
    document.getElementById('pg-refresh').onclick = () => renderFrame(true);
    root.querySelectorAll('.c-tab').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.pt; renderFrame(false); };
    });

    if (activeTab === 'accounts') renderAccountsTab();
    else if (activeTab === 'approve' && !bundle.isAgent) renderApproveTab();
    else if (activeTab === 'handover') renderHandoverTab();
    else renderCollectTab();
  }

  /* ---- TAB 1: DAILY COLLECTION ---- */
  function renderCollectTab() {
    const activeAcc = (bundle.accounts || []).filter((a) => a.Status === 'ACTIVE');
    const opts = activeAcc.map((a) => `<option value="${a.Account_No}">${a.Account_No} — ${a.Customer_Name} (${a.Village_Ward || ''}) • ₹${a.Daily_Amount}/day</option>`).join('');

    document.getElementById('pg-body').innerHTML = `
      <form id="pg-f-col" class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Fast Collection Entry</div>
        ${!activeAcc.length ? '<div class="c-msg c-msg-err">No ACTIVE Pigmy accounts yet. Open &amp; approve an account first.</div>' : `
        <div class="c-grid">
          <div><label class="c-lbl">Pigmy Account *</label><select class="c-sel" id="pc-acc" required>${opts}</select></div>
          <div><label class="c-lbl">Amount (₹) *</label><input class="c-inp" id="pc-amt" type="number" step="1" required placeholder="e.g. 100" /></div>
          <div><label class="c-lbl">Payment Mode *</label>
            <select class="c-sel" id="pc-mode"><option value="CASH">CASH (→ Taluk Cashier)</option><option value="UPI">UPI (Direct to Bank)</option></select>
          </div>
          <div><label class="c-lbl">UTR / Ref (for UPI)</label><input class="c-inp" id="pc-utr" placeholder="Optional" /></div>
        </div>
        <button type="submit" id="pc-btn" class="c-btn c-btn-ok" style="margin-top:12px;">Collect Payment</button>
        <div id="pc-msg"></div>`}
      </form>

      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Recent Collections (${(bundle.txns || []).length})</div>
        <div class="c-tbl-wrap">
          <table class="c-tbl">
            <thead><tr><th>Txn</th><th>Account / Member</th><th>Amount</th><th>Mode</th><th>Comm ₹</th><th>Status</th></tr></thead>
            <tbody>${(bundle.txns || []).slice(0, 30).map((t) => `
              <tr>
                <td><b>${t.Txn_ID}</b><br><small>${t.Txn_Date}</small></td>
                <td><b>${t.Customer_Name}</b><br><small>${t.Account_No}</small></td>
                <td><b>${inr(t.Amount)}</b></td>
                <td>${t.Mode}</td>
                <td>${inr(t.Commission_Amt)}</td>
                <td><span class="c-badge ${t.Cash_Status === 'DEPOSITED_IN_BANK' || t.Cash_Status === 'UPI_TO_BANK' ? 'cb-active' : 'cb-pending'}">${t.Cash_Status}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const form = document.getElementById('pg-f-col');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('pc-btn');
        btn.disabled = true; btn.textContent = 'Saving...';
        try {
          const res = await window.kt7Api('savePigmyCollectionV7', {
            accountNo: document.getElementById('pc-acc').value,
            amount: document.getElementById('pc-amt').value,
            mode: document.getElementById('pc-mode').value,
            utrRef: document.getElementById('pc-utr').value.trim()
          });
          markDirty();
          document.getElementById('pc-msg').innerHTML = `<div class="c-msg c-msg-ok">✅ Collected <b>${res.txnId}</b> • Comm: <b>${inr(res.commissionAmt)}</b> • Status: <b>${res.cashStatus}</b></div>`;
          await ensureBundle(true);
          renderFrame(false);
        } catch (err) {
          document.getElementById('pc-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
          btn.disabled = false; btn.textContent = 'Collect Payment';
        }
      };
    }
  }

 /* ---- TAB 2: PIGMY ACCOUNTS (OPEN + LIST) ---- */
  function renderAccountsTab() {
    const custOpts = (bundle.customers || []).map((c) =>
      `<option value="${c.Customer_ID}">${c.Customer_ID} — ${c.Full_Name} (${c.Village_Ward || ''}) ${c.Age_Category === 'SENIOR CITIZEN' ? '★Sr' : ''}</option>`
    ).join('');
    const schOpts = (bundle.schemes || []).map((s) =>
      `<option value="${s.Scheme_ID}">${s.Scheme_Name} (${s.Interest_Pct}% +${s.Senior_Extra_Pct}% Sr)</option>`
    ).join('') || '<option value="">General Pigmy</option>';

    document.getElementById('pg-body').innerHTML = `
      <form id="pg-f-acc" class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Open New Pigmy Account (Auto Area-Mapped Agent)</div>
        <div class="c-grid">
          <div><label class="c-lbl">Active Customer *</label><select class="c-sel" id="pa-cust" required>${custOpts}</select></div>
          <div><label class="c-lbl">Pigmy Scheme</label><select class="c-sel" id="pa-sch">${schOpts}</select></div>
          <div><label class="c-lbl">Daily Amount (₹) *</label><input class="c-inp" id="pa-amt" type="number" min="1" required placeholder="e.g. 100" /></div>
          <div><label class="c-lbl">Tenure (Months)</label><input class="c-inp" id="pa-ten" type="number" min="1" value="12" /></div>
        </div>
        <button type="submit" id="pa-btn" class="c-btn c-btn-pri" style="margin-top:12px;">Submit Pigmy Account (PENDING)</button>
        <div id="pa-msg"></div>
      </form>

      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Pigmy Accounts (${(bundle.accounts || []).length})</div>
        <div class="c-tbl-wrap">
          <table class="c-tbl">
            <thead><tr><th>A/C</th><th>Customer</th><th>Area &amp; Agent</th><th>Daily / Collected</th><th>Rate</th><th>Status</th></tr></thead>
            <tbody>${(bundle.accounts || []).map((a) => `
              <tr>
                <td><b>${a.Account_No || '-'}</b><br><small>Mat: ${a.Maturity_Date || '-'}</small></td>
                <td><b>${a.Customer_Name || a.Member_Name || '-'}</b><br><small>${a.Customer_ID || '-'} • ${a.Mobile || '-'}</small></td>
                <td><small>${a.Village_Ward || '-'}</small><br><b>${a.Agent_Name || 'Unassigned'}</b> <small>(${a.Matched_Level || '-'})</small></td>
                <td>₹${a.Daily_Amount || a.Daily_Amt || 0}/day<br><b>${inr(a.Total_Collected || 0)}</b></td>
                <td>${a.Final_Interest_Pct || 0}%</td>
                <td><span class="c-badge ${a.Status === 'ACTIVE' ? 'cb-active' : (a.Status === 'REJECTED' ? 'cb-rejected' : 'cb-pending')}">${a.Status || 'PENDING'}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('pg-f-acc').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('pa-btn');
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = 'Saving...';
      try {
        const res = await window.kt7Api('savePigmyAccountV7', {
          customerId: document.getElementById('pa-cust').value,
          schemeId: document.getElementById('pa-sch').value,
          dailyAmount: document.getElementById('pa-amt').value,
          tenureMonths: document.getElementById('pa-ten').value
        });
        markDirty();
        document.getElementById('pa-msg').innerHTML =
          `<div class="c-msg c-msg-ok">✅ Account <b>${res.accountNo}</b> created (PENDING) • Agent: <b>${res.agentName || 'Unassigned'}</b> (${res.matchedLevel}) • Rate: <b>${res.finalInterestPct}%</b></div>`;
        await ensureBundle(true);
        renderFrame(false);
      } catch (err) {
        document.getElementById('pa-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
        btn.disabled = false;
        btn.textContent = 'Submit Pigmy Account (PENDING)';
      }
    };
  }

  /* ---- TAB 3: APPROVE PENDING ACCOUNTS ---- */
  function renderApproveTab() {
    const pend = (bundle.accounts || []).filter((a) => a.Status === 'PENDING');
    document.getElementById('pg-body').innerHTML = pend.length ? pend.map((a) => `
      <div class="c-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div><b>${a.Account_No} — ${a.Customer_Name}</b> • ₹${a.Daily_Amount}/day • ${a.Tenure_Months}M • ${a.Final_Interest_Pct}%<br>
          <small>Area: ${a.Village_Ward}, ${a.Panchayath_City} • Agent: ${a.Agent_Name || 'Unassigned'}</small>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="c-btn c-btn-ok" data-p-ok="${a.Account_No}">✅ Approve</button>
          <button type="button" class="c-btn c-btn-bad" data-p-no="${a.Account_No}">Reject</button>
        </div>
      </div>`).join('') : `<div class="c-card" style="color:#15803d;font-weight:700;">✅ No pending Pigmy approvals!</div>`;

    const act = async (accNo, decision) => {
      await window.kt7Api('approvePigmyAccountV7', { accountNo: accNo, decision });
      markDirty();
      renderFrame(true);
    };
    document.querySelectorAll('[data-p-ok]').forEach((b) => (b.onclick = () => act(b.dataset.pOk, 'APPROVE')));
    document.querySelectorAll('[data-p-no]').forEach((b) => (b.onclick = () => act(b.dataset.pNo, 'REJECT')));
  }

  /* ---- TAB 4: SINGLE TALUK CASHIER HANDOVER ---- */
  function renderHandoverTab() {
    const holdTxns = (bundle.txns || []).filter((t) => t.Cash_Status === 'AGENT_HOLD');
    const holdSum = holdTxns.reduce((s, t) => s + (Number(t.Amount) || 0), 0);

    const submitted = {};
    (bundle.txns || []).filter((t) => t.Cash_Status === 'HANDOVER_SUBMITTED').forEach((t) => {
      const k = t.Handover_ID || 'BATCH';
      if (!submitted[k]) submitted[k] = { id: k, agent: t.Agent_Name, count: 0, total: 0 };
      submitted[k].count++;
      submitted[k].total += Number(t.Amount) || 0;
    });
    const bankOpts = (bundle.banks || []).map((b) => `<option value="${b.Bank_Name} (${b.Account_No})">${b.Bank_Name} (${b.Account_No})</option>`).join('') || '<option value="Primary Bank">Primary Bank</option>';

    document.getElementById('pg-body').innerHTML = `
      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">My Cash In Hand (Pending Handover)</div>
        <div style="font-size:22px;font-weight:800;color:#ea580c;">${inr(holdSum)} <small style="font-size:13px;color:#64748b;">(${holdTxns.length} cash receipts)</small></div>
        <button type="button" id="pg-btn-handover" class="c-btn c-btn-pri" style="margin-top:10px;" ${holdTxns.length ? '' : 'disabled'}>Submit Handover to Taluk Cashier</button>
        <div id="ho-msg"></div>
      </div>

      <div class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Submitted Handovers (Awaiting Taluk Cashier Deposit)</div>
        ${Object.keys(submitted).length ? Object.values(submitted).map((b) => `
          <div style="border:1px solid #e2e8f0;border-radius:9px;padding:11px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div><b>${b.id}</b> • ${b.agent} • <b>${inr(b.total)}</b> (${b.count} txns)</div>
            ${!bundle.isAgent ? `<div style="display:flex;gap:6px;align-items:center;">
              <select class="c-sel" id="bnk-${b.id}" style="width:190px;">${bankOpts}</select>
              <button type="button" class="c-btn c-btn-ok" data-ho-cf="${b.id}">Confirm &amp; Deposit</button>
            </div>` : `<span class="c-badge cb-pending">Waiting for Taluk Cashier</span>`}
          </div>`).join('') : '<small style="color:#64748b;">No pending submitted handovers.</small>'}
      </div>
    `;

    document.getElementById('pg-btn-handover').onclick = async () => {
      try {
        const res = await window.kt7Api('submitCashHandoverV7');
        markDirty();
        document.getElementById('ho-msg').innerHTML = `<div class="c-msg c-msg-ok">✅ Handover <b>${res.handoverId}</b> submitted (${inr(res.total)})!</div>`;
        renderFrame(true);
      } catch (err) {
        document.getElementById('ho-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
      }
    };
    document.querySelectorAll('[data-ho-cf]').forEach((btn) => {
      btn.onclick = async () => {
        const hid = btn.dataset.hoCf;
        await window.kt7Api('confirmHandoverReceivedV7', { handoverId: hid, bankName: document.getElementById('bnk-' + hid).value });
        markDirty();
        renderFrame(true);
      };
    });
  }

  window.renderPigmyMenu = function (subTab) {
    renderFrame(false, subTab);
  };
})();
