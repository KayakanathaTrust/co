/* =========================================================================
 * Sahakara ERP v7.0 — MENU 2: CUSTOMERS & KYC (customers.js)
 * Features:
 *   - Smart Cache: Zero reload on tab switch; reloads ONLY on change / Refresh
 *   - Accepts initialTab ('list' | 'add' | 'approve') from Dashboard box clicks
 *   - Address Hierarchy + Auto Age Category + Profile Modal w/ Photo + Admin Edit
 * ========================================================================= */

(function () {
  let activeTab = 'list';
  let allCustomers = null; // In-memory cache

  const CSS_ID = 'kt7-cust-styles';
  function injectStyles() {
    if (document.getElementById(CSS_ID)) return;
    const s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = `
      .c-tabs { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; align-items:center; }
      .c-tab { border:1px solid #cbd5e1; background:#fff; color:#334155; padding:8px 14px; border-radius:9px; font-size:13px; font-weight:700; cursor:pointer; }
      .c-tab.active { background:#0f766e; color:#fff; border-color:#0f766e; }
      .c-card { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-bottom:14px; box-shadow:0 1px 3px rgba(15,23,42,.04); }
      .c-sec-title { font-size:13px; font-weight:800; color:#0f766e; margin:14px 0 8px; padding-bottom:4px; border-bottom:1px solid #e2e8f0; text-transform:uppercase; letter-spacing:.03em; }
      .c-grid { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px; }
      .c-grid-2 { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; }
      @media(max-width:768px){ .c-grid, .c-grid-2 { grid-template-columns:1fr; } }
      .c-lbl { display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:3px; }
      .c-inp, .c-sel { width:100%; padding:9px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13.5px; outline:none; background:#fff; }
      .c-inp:focus, .c-sel:focus { border-color:#0f766e; box-shadow:0 0 0 3px rgba(15,118,110,.12); }
      .c-btn { border:0; border-radius:8px; padding:10px 16px; font-size:13.5px; font-weight:700; cursor:pointer; }
      .c-btn-pri { background:#0f766e; color:#fff; }
      .c-btn-ok { background:#15803d; color:#fff; }
      .c-btn-bad { background:#b91c1c; color:#fff; }
      .c-btn-out { background:#fff; border:1px solid #cbd5e1; color:#334155; }
      .c-badge { display:inline-block; font-size:11px; font-weight:800; padding:3px 9px; border-radius:999px; }
      .cb-active { background:#dcfce7; color:#166534; }
      .cb-pending { background:#fef3c7; color:#92400e; }
      .cb-rejected { background:#fee2e2; color:#991b1b; }
      .cb-senior { background:#fef3c7; color:#b45309; border:1px solid #f59e0b; }
      .cb-young { background:#dbeafe; color:#1e40af; }
      .cb-adult { background:#f1f5f9; color:#334155; }
      .cb-minor { background:#f3e8ff; color:#6b21a8; }
      .c-tbl-wrap { overflow-x:auto; }
      .c-tbl { width:100%; border-collapse:collapse; font-size:13px; }
      .c-tbl th { background:#f8fafc; text-align:left; padding:10px 9px; border-bottom:1.5px solid #e2e8f0; font-size:11.5px; color:#475569; white-space:nowrap; }
      .c-tbl td { padding:9px; border-bottom:1px solid #f1f5f9; vertical-align:middle; }
      .c-tbl tr.c-row { cursor:pointer; transition:.1s; }
      .c-tbl tr.c-row:hover { background:#f0fdfa; }
      .c-ava { width:36px; height:36px; border-radius:50%; object-fit:cover; background:#0f766e; color:#fff; display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:13px; flex-shrink:0; }
      .c-msg { padding:10px 12px; border-radius:8px; font-size:13px; margin-top:10px; }
      .c-msg-ok { background:#ecfdf5; color:#065f46; border:1px solid #6ee7b7; }
      .c-msg-err { background:#fef2f2; color:#991b1b; border:1px solid #fecaca; }
      .c-modal-bg { position:fixed; inset:0; background:rgba(15,23,42,.55); z-index:100; display:flex; align-items:center; justify-content:center; padding:14px; }
      .c-modal { width:100%; max-width:680px; max-height:90vh; overflow-y:auto; background:#fff; border-radius:16px; box-shadow:0 24px 60px rgba(0,0,0,.35); padding:20px; }
      .c-prof-head { display:flex; gap:16px; align-items:center; flex-wrap:wrap; background:linear-gradient(135deg,#0f766e,#115e59); color:#fff; border-radius:12px; padding:16px; margin-bottom:14px; }
      .c-prof-photo { width:92px; height:92px; border-radius:12px; object-fit:cover; border:3px solid #fff; background:#134e4a; color:#fff; display:flex; align-items:center; justify-content:center; font-size:30px; font-weight:800; flex-shrink:0; }
      .c-kv { display:grid; grid-template-columns:1fr 1fr; gap:8px 14px; font-size:13px; }
      @media(max-width:520px){ .c-kv { grid-template-columns:1fr; } }
      .c-kv div b { color:#64748b; display:block; font-size:11px; text-transform:uppercase; }
    `;
    document.head.appendChild(s);
  }

  function markChanged() {
    if (window.kt7MarkDirty) {
      window.kt7MarkDirty('customers');
      window.kt7MarkDirty('dashboard');
    }
  }

  async function ensureCache(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('customers') : true;
    if (!force && allCustomers && !dirty) return allCustomers;
    const res = await window.kt7Api('listCustomersV7', { status: 'ALL', query: '' });
    if (!res) return allCustomers || [];
    allCustomers = res.customers || [];
    if (window.kt7ClearDirty) window.kt7ClearDirty('customers');
    return allCustomers;
  }

  function driveImgUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    const m = s.match(/\/d\/([a-zA-Z0-9-_]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9-_]{20,})/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400';
    return s;
  }

  function initials(name) {
    const parts = String(name || 'C').trim().split(/\s+/);
    return ((parts[0] || 'C')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function calcAgeFromDob(dobStr) {
    const m = String(dobStr || '').trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (!m) return { age: '', category: '' };
    const d = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1, y = parseInt(m[3], 10);
    const dob = new Date(y, mo, d);
    if (isNaN(dob.getTime())) return { age: '', category: '' };
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const mm = now.getMonth() - dob.getMonth();
    if (mm < 0 || (mm === 0 && now.getDate() < dob.getDate())) age--;
    if (age < 0 || age > 130) return { age: '', category: '' };
    let category = 'ADULT';
    if (age < 18) category = 'MINOR';
    else if (age <= 35) category = 'YOUNG';
    else if (age >= 60) category = 'SENIOR CITIZEN';
    return { age, category };
  }

  function ageBadge(age, cat) {
    if (!cat && age === '') return '-';
    const cls = cat === 'SENIOR CITIZEN' ? 'cb-senior' : (cat === 'YOUNG' ? 'cb-young' : (cat === 'MINOR' ? 'cb-minor' : 'cb-adult'));
    const txt = (age !== '' && age !== undefined ? age + ' yrs • ' : '') + (cat || '');
    return `<span class="c-badge ${cls}">${txt}</span>`;
  }

  function statusBadge(st) {
    const u = String(st || 'PENDING').toUpperCase();
    const cls = u === 'ACTIVE' ? 'cb-active' : (u === 'REJECTED' ? 'cb-rejected' : 'cb-pending');
    return `<span class="c-badge ${cls}">${u}</span>`;
  }

  function maskAadhaar(a) {
    const s = String(a || '').replace(/\D/g, '');
    return s.length === 12 ? ('XXXX-XXXX-' + s.slice(8)) : (s || '-');
  }

  function isAdminUser() {
    const s = window.kt7GetSession && window.kt7GetSession();
    const r = String((s && s.user && s.user.role) || '').toUpperCase();
    return r.indexOf('ADMIN') >= 0 || r.indexOf('MANAGER') >= 0 || r.indexOf('PRESIDENT') >= 0;
  }

  function renderFrame() {
    const pendingCount = allCustomers ? allCustomers.filter((c) => c.status === 'PENDING').length : 0;
    const root = document.getElementById('app-content');
    root.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Customers &amp; KYC</h1>
          <small>District → Taluk → Panchayath/City → Village/Ward • Auto Age Category</small>
        </div>
        <button type="button" id="cu-btn-refresh" class="btn-refresh">↻ Refresh</button>
      </div>
      <div class="c-tabs">
        <button type="button" class="c-tab ${activeTab === 'list' ? 'active' : ''}" data-ct="list">📋 Customers List</button>
        <button type="button" class="c-tab ${activeTab === 'add' ? 'active' : ''}" data-ct="add">➕ Add Customer</button>
        <button type="button" class="c-tab ${activeTab === 'approve' ? 'active' : ''}" data-ct="approve">✅ Approve Pending${pendingCount ? ' (' + pendingCount + ')' : ''}</button>
      </div>
      <div id="cust-tab-body"></div>
    `;
    document.getElementById('cu-btn-refresh').onclick = async () => {
      try {
        await ensureCache(true);
        renderFrame();
      } catch (err) {
        document.getElementById('cust-tab-body').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
      }
    };
    root.querySelectorAll('.c-tab').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.ct; renderFrame(); };
    });
    if (activeTab === 'add') renderAddTab();
    else if (activeTab === 'approve') renderApproveTab();
    else renderListTab();
  }

  /* ---- TAB 1: ADD CUSTOMER ---- */
  function renderAddTab() {
    const body = document.getElementById('cust-tab-body');
    body.innerHTML = `
      <form id="form-add-cust" class="c-card">
        <div class="c-sec-title" style="margin-top:0;">Basic Details</div>
        <div class="c-grid">
          <div><label class="c-lbl">Full Name *</label><input class="c-inp" id="cu-name" required placeholder="Full Name" /></div>
          <div><label class="c-lbl">Father / Spouse Name</label><input class="c-inp" id="cu-guard" placeholder="Father / Husband Name" /></div>
          <div><label class="c-lbl">Mobile Number *</label><input class="c-inp" id="cu-mob" required maxlength="10" inputmode="numeric" placeholder="10-digit mobile" /></div>
          <div><label class="c-lbl">Email</label><input class="c-inp" id="cu-email" type="email" placeholder="Optional" /></div>
          <div>
            <label class="c-lbl">DOB (DD/MM/YYYY) *</label>
            <input class="c-inp" id="cu-dob" required placeholder="e.g. 15/08/1962" />
            <div id="cu-age-preview" style="margin-top:4px;font-size:12px;color:#64748b;">Auto Age &amp; Category</div>
          </div>
          <div><label class="c-lbl">Gender</label>
            <select class="c-sel" id="cu-gen"><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select>
          </div>
        </div>

        <div class="c-sec-title">Address Hierarchy (Important)</div>
        <div class="c-grid">
          <div><label class="c-lbl">District *</label><input class="c-inp" id="cu-dist" required value="Vijayanagara" /></div>
          <div><label class="c-lbl">Taluk *</label><input class="c-inp" id="cu-taluk" required value="Hagaribommanahalli" /></div>
          <div><label class="c-lbl">Panchayath / City *</label><input class="c-inp" id="cu-panch" required placeholder="Gram Panchayath / Town / City" /></div>
          <div><label class="c-lbl">Village / Ward *</label><input class="c-inp" id="cu-vill" required placeholder="Village Name / Ward No." /></div>
          <div><label class="c-lbl">House / Street</label><input class="c-inp" id="cu-addr" placeholder="Optional" /></div>
          <div><label class="c-lbl">PIN Code</label><input class="c-inp" id="cu-pin" maxlength="6" inputmode="numeric" placeholder="e.g. 583212" /></div>
        </div>

        <div class="c-sec-title">KYC &amp; Society Drive Photos (0 Trust Storage)</div>
        <div class="c-grid-2">
          <div><label class="c-lbl">Aadhaar (12 digits)</label><input class="c-inp" id="cu-aadh" maxlength="12" inputmode="numeric" placeholder="12-digit Aadhaar" /></div>
          <div><label class="c-lbl">PAN</label><input class="c-inp" id="cu-pan" maxlength="10" placeholder="ABCDE1234F" /></div>
          <div><label class="c-lbl">Photo URL (Society Drive Link)</label><input class="c-inp" id="cu-photo" placeholder="https://drive.google.com/file/d/..." /></div>
          <div><label class="c-lbl">Signature URL (Society Drive Link)</label><input class="c-inp" id="cu-sign" placeholder="https://drive.google.com/file/d/..." /></div>
        </div>

        <div class="c-sec-title">Nominee Details</div>
        <div class="c-grid">
          <div><label class="c-lbl">Nominee Name</label><input class="c-inp" id="cu-nname" placeholder="Full Name" /></div>
          <div><label class="c-lbl">Relation</label><input class="c-inp" id="cu-nrel" placeholder="Wife / Son / Daughter" /></div>
          <div><label class="c-lbl">Nominee Phone</label><input class="c-inp" id="cu-nph" maxlength="10" inputmode="numeric" placeholder="10-digit phone" /></div>
        </div>

        <div style="margin-top:14px;">
          <button type="submit" id="btn-save-cust" class="c-btn c-btn-pri">Submit for Approval (PENDING)</button>
        </div>
        <div id="cu-msg"></div>
      </form>
    `;

    const dobInp = document.getElementById('cu-dob');
    dobInp.addEventListener('input', () => {
      const info = calcAgeFromDob(dobInp.value);
      document.getElementById('cu-age-preview').innerHTML = info.category ? ageBadge(info.age, info.category) : 'Format: DD/MM/YYYY';
    });

    document.getElementById('form-add-cust').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btn-save-cust');
      btn.disabled = true; btn.textContent = 'Saving...';
      const msgBox = document.getElementById('cu-msg');
      msgBox.innerHTML = '';
      try {
        const res = await window.kt7Api('saveCustomerV7', {
          fullName: document.getElementById('cu-name').value.trim(),
          guardianName: document.getElementById('cu-guard').value.trim(),
          mobile: document.getElementById('cu-mob').value.trim(),
          email: document.getElementById('cu-email').value.trim(),
          dob: document.getElementById('cu-dob').value.trim(),
          gender: document.getElementById('cu-gen').value,
          district: document.getElementById('cu-dist').value.trim(),
          taluk: document.getElementById('cu-taluk').value.trim(),
          panchayathCity: document.getElementById('cu-panch').value.trim(),
          villageWard: document.getElementById('cu-vill').value.trim(),
          addressLine: document.getElementById('cu-addr').value.trim(),
          pin: document.getElementById('cu-pin').value.trim(),
          aadhaar: document.getElementById('cu-aadh').value.trim(),
          pan: document.getElementById('cu-pan').value.trim(),
          photoUrl: document.getElementById('cu-photo').value.trim(),
          signatureUrl: document.getElementById('cu-sign').value.trim(),
          nomineeName: document.getElementById('cu-nname').value.trim(),
          nomineeRelation: document.getElementById('cu-nrel').value.trim(),
          nomineePhone: document.getElementById('cu-nph').value.trim()
        });
        if (res) {
          markChanged();
          msgBox.innerHTML = `<div class="c-msg c-msg-ok">✅ Customer <b>${res.customerId}</b> saved as <b>PENDING</b>! Now go to <b>Approve Pending</b> tab.</div>`;
          e.target.reset();
          document.getElementById('cu-age-preview').textContent = 'Auto Age & Category';
        }
      } catch (err) {
        msgBox.innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
      } finally {
        btn.disabled = false; btn.textContent = 'Submit for Approval (PENDING)';
      }
    };
  }

  /* ---- TAB 2: CUSTOMERS LIST (INSTANT LOCAL FILTER) ---- */
  async function renderListTab() {
    const body = document.getElementById('cust-tab-body');
    body.innerHTML = `
      <div class="c-card">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <input class="c-inp" id="cl-q" style="flex:1;min-width:190px;" placeholder="Instant search ID / Name / Mobile / Village / Ward..." />
          <select class="c-sel" id="cl-st" style="width:150px;">
            <option value="ALL">ALL Status</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING">PENDING</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
        <div id="cl-wrap">⏳ Loading customers...</div>
      </div>
    `;

    const drawTable = (list) => {
      const wrap = document.getElementById('cl-wrap');
      const q = document.getElementById('cl-q').value.trim().toLowerCase();
      const st = document.getElementById('cl-st').value;
      const filtered = list.filter((c) => {
        if (st !== 'ALL' && c.status !== st) return false;
        if (!q) return true;
        return [c.customerId, c.fullName, c.mobile, c.villageWard, c.panchayathCity, c.taluk, c.district].join(' ').toLowerCase().indexOf(q) >= 0;
      });
      if (!filtered.length) {
        wrap.innerHTML = '<div style="padding:14px;color:#64748b;">No matching customers found.</div>';
        return;
      }
      wrap.innerHTML = `
        <div class="c-tbl-wrap">
          <table class="c-tbl">
            <thead><tr><th>Member</th><th>Mobile</th><th>Panchayath / City • Village / Ward</th><th>Age / Category</th><th>Status</th></tr></thead>
            <tbody>
              ${filtered.map((c, idx) => {
                const p = driveImgUrl(c.photoUrl);
                const av = p ? `<img class="c-ava" src="${p}" onerror="this.style.display='none'" />` : `<span class="c-ava">${initials(c.fullName)}</span>`;
                return `<tr class="c-row" data-idx="${idx}">
                  <td><div style="display:flex;align-items:center;gap:9px;">${av}<div><b>${c.fullName}</b><br><small style="color:#64748b;">${c.customerId}</small></div></div></td>
                  <td>${c.mobile}</td>
                  <td><b>${c.villageWard || '-'}</b><br><small style="color:#64748b;">${c.panchayathCity || '-'}, ${c.taluk || ''}</small></td>
                  <td>${ageBadge(c.age, c.ageCategory)}</td>
                  <td>${statusBadge(c.status)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      wrap.querySelectorAll('tr.c-row').forEach((tr) => {
        tr.onclick = () => openProfileModal(filtered[Number(tr.dataset.idx)], false);
      });
    };

    try {
      const list = await ensureCache(false);
      drawTable(list);
      document.getElementById('cl-q').addEventListener('input', () => drawTable(allCustomers || []));
      document.getElementById('cl-st').addEventListener('change', () => drawTable(allCustomers || []));
    } catch (err) {
      document.getElementById('cl-wrap').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
    }
  }

  /* ---- TAB 3: APPROVE PENDING (FROM CACHE) ---- */
  async function renderApproveTab() {
    const body = document.getElementById('cust-tab-body');
    body.innerHTML = `<div class="c-card" id="ap-wrap">⏳ Loading pending approvals...</div>`;
    try {
      const list = await ensureCache(false);
      const pending = list.filter((c) => c.status === 'PENDING');
      const wrap = document.getElementById('ap-wrap');
      if (!pending.length) {
        wrap.innerHTML = '<div style="padding:10px;color:#15803d;font-weight:700;">✅ No pending customer approvals!</div>';
        return;
      }
      wrap.innerHTML = pending.map((c, i) => `
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <b>${c.fullName}</b> <small style="color:#64748b;">(${c.customerId})</small> ${ageBadge(c.age, c.ageCategory)}<br>
            <small>📞 ${c.mobile} • 📍 ${c.villageWard}, ${c.panchayathCity}, ${c.taluk}</small>
          </div>
          <button type="button" class="c-btn c-btn-pri" data-ap="${i}">View &amp; Approve</button>
        </div>
      `).join('');
      wrap.querySelectorAll('[data-ap]').forEach((b) => {
        b.onclick = () => openProfileModal(pending[Number(b.dataset.ap)], true);
      });
    } catch (err) {
      document.getElementById('ap-wrap').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
    }
  }

  /* ---- FULL PROFILE VIEW + ADMIN EDIT + APPROVE MODAL ---- */
  function openProfileModal(c, showApproveControls) {
    const old = document.getElementById('kt7-prof-modal');
    if (old) old.remove();

    const bg = document.createElement('div');
    bg.id = 'kt7-prof-modal';
    bg.className = 'c-modal-bg';
    const photoSrc = driveImgUrl(c.photoUrl);
    const signSrc = driveImgUrl(c.signatureUrl);
    const canEdit = isAdminUser();

    bg.innerHTML = `
      <div class="c-modal">
        <div class="c-prof-head">
          ${photoSrc
            ? `<img class="c-prof-photo" src="${photoSrc}" onerror="this.outerHTML='<div class=c-prof-photo>${initials(c.fullName)}</div>'" />`
            : `<div class="c-prof-photo">${initials(c.fullName)}</div>`}
          <div style="flex:1;min-width:180px;">
            <div style="font-size:19px;font-weight:800;">${c.fullName}</div>
            <div style="font-size:12.5px;opacity:.9;margin:3px 0 6px;">${c.customerId} • 📞 ${c.mobile}</div>
            ${statusBadge(c.status)} ${ageBadge(c.age, c.ageCategory)}
          </div>
          <button type="button" id="pm-close" class="c-btn c-btn-out" style="padding:6px 11px;">✕</button>
        </div>

        <div id="pm-view-body">
          <div class="c-kv">
            <div><b>Guardian / Father / Spouse</b>${c.guardianName || '-'}</div>
            <div><b>DOB &amp; Gender</b>${c.dob || '-'} • ${c.gender || '-'}</div>
            <div><b>Panchayath / City</b>${c.panchayathCity || '-'}</div>
            <div><b>Village / Ward</b>${c.villageWard || '-'}</div>
            <div><b>Taluk / District</b>${c.taluk || '-'}, ${c.district || '-'}</div>
            <div><b>Address / PIN</b>${c.addressLine || '-'} ${c.pin ? '(' + c.pin + ')' : ''}</div>
            <div><b>Aadhaar</b>${maskAadhaar(c.aadhaar)}</div>
            <div><b>PAN</b>${c.pan || '-'}</div>
            <div><b>Nominee</b>${c.nomineeName || '-'} (${c.nomineeRelation || '-'}) ${c.nomineePhone || ''}</div>
            <div><b>Maker / Checker</b>By: ${c.createdBy || '-'} • Appr: ${c.approvedBy || '-'}</div>
          </div>
          ${signSrc ? `<div style="margin-top:12px;"><b style="font-size:11px;color:#64748b;">SIGNATURE</b><br><img src="${signSrc}" style="max-height:56px;border:1px solid #e2e8f0;border-radius:6px;padding:3px;background:#fff;" onerror="this.style.display='none'" /></div>` : ''}
          <div id="pm-msg"></div>

          ${showApproveControls ? `
            <div style="margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0;">
              <label class="c-lbl">Approval Remarks</label>
              <input class="c-inp" id="pm-remarks" placeholder="Optional remarks..." />
              <div style="display:flex;gap:8px;margin-top:10px;">
                <button type="button" id="pm-btn-ok" class="c-btn c-btn-ok" style="flex:1;">✅ APPROVE</button>
                <button type="button" id="pm-btn-bad" class="c-btn c-btn-bad" style="flex:1;">✕ REJECT</button>
              </div>
            </div>
          ` : ''}

          ${canEdit ? `<div style="margin-top:14px;text-align:right;"><button type="button" id="pm-btn-edit" class="c-btn c-btn-pri">✏️ Edit Profile (Admin)</button></div>` : ''}
        </div>

        <div id="pm-edit-body" style="display:none;">
          <div class="c-grid-2">
            <div><label class="c-lbl">Full Name</label><input class="c-inp" id="pe-name" value="${c.fullName}" /></div>
            <div><label class="c-lbl">Mobile</label><input class="c-inp" id="pe-mob" maxlength="10" value="${c.mobile}" /></div>
            <div><label class="c-lbl">DOB (DD/MM/YYYY)</label><input class="c-inp" id="pe-dob" value="${c.dob}" /></div>
            <div><label class="c-lbl">District</label><input class="c-inp" id="pe-dist" value="${c.district}" /></div>
            <div><label class="c-lbl">Taluk</label><input class="c-inp" id="pe-taluk" value="${c.taluk}" /></div>
            <div><label class="c-lbl">Panchayath / City</label><input class="c-inp" id="pe-panch" value="${c.panchayathCity}" /></div>
            <div><label class="c-lbl">Village / Ward</label><input class="c-inp" id="pe-vill" value="${c.villageWard}" /></div>
            <div><label class="c-lbl">PIN</label><input class="c-inp" id="pe-pin" value="${c.pin}" /></div>
            <div><label class="c-lbl">Photo URL (Drive)</label><input class="c-inp" id="pe-photo" value="${c.photoUrl}" /></div>
            <div><label class="c-lbl">Signature URL (Drive)</label><input class="c-inp" id="pe-sign" value="${c.signatureUrl}" /></div>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button type="button" id="pe-save" class="c-btn c-btn-ok" style="flex:1;">Save Changes</button>
            <button type="button" id="pe-cancel" class="c-btn c-btn-out">Cancel</button>
          </div>
          <div id="pe-msg"></div>
        </div>
      </div>
    `;
    document.body.appendChild(bg);
    bg.querySelector('#pm-close').onclick = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) bg.remove(); };

    if (showApproveControls) {
      const act = async (decision) => {
        try {
          await window.kt7Api('approveCustomerV7', {
            customerId: c.customerId,
            decision,
            remarks: bg.querySelector('#pm-remarks').value.trim()
          });
          markChanged();
          await ensureCache(true);
          bg.remove();
          renderFrame();
        } catch (err) {
          bg.querySelector('#pm-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
        }
      };
      bg.querySelector('#pm-btn-ok').onclick = () => act('APPROVED');
      bg.querySelector('#pm-btn-bad').onclick = () => act('REJECTED');
    }

    if (canEdit) {
      bg.querySelector('#pm-btn-edit').onclick = () => {
        bg.querySelector('#pm-view-body').style.display = 'none';
        bg.querySelector('#pm-edit-body').style.display = 'block';
      };
      bg.querySelector('#pe-cancel').onclick = () => {
        bg.querySelector('#pm-edit-body').style.display = 'none';
        bg.querySelector('#pm-view-body').style.display = 'block';
      };
      bg.querySelector('#pe-save').onclick = async () => {
        try {
          await window.kt7Api('updateCustomerV7', {
            customerId: c.customerId,
            fullName: bg.querySelector('#pe-name').value.trim(),
            mobile: bg.querySelector('#pe-mob').value.trim(),
            dob: bg.querySelector('#pe-dob').value.trim(),
            district: bg.querySelector('#pe-dist').value.trim(),
            taluk: bg.querySelector('#pe-taluk').value.trim(),
            panchayathCity: bg.querySelector('#pe-panch').value.trim(),
            villageWard: bg.querySelector('#pe-vill').value.trim(),
            pin: bg.querySelector('#pe-pin').value.trim(),
            photoUrl: bg.querySelector('#pe-photo').value.trim(),
            signatureUrl: bg.querySelector('#pe-sign').value.trim()
          });
          markChanged();
          await ensureCache(true);
          bg.remove();
          renderFrame();
        } catch (err) {
          bg.querySelector('#pe-msg').innerHTML = `<div class="c-msg c-msg-err">❌ ${err.message}</div>`;
        }
      };
    }
  }

  window.renderCustomersMenu = function (initialTab) {
    injectStyles();
    if (initialTab === 'list' || initialTab === 'add' || initialTab === 'approve') {
      activeTab = initialTab;
    }
    renderFrame();
  };
})();
