/* =========================================================================
 * Sahakara ERP v7.0 — MENU 3: MANAGEMENT (management.js)
 * Upgraded with Locked Cascading Location Picker (locations-ui.js)
 * 5 Smart-Cached Tabs:
 *   1. Staff List & Career Timeline   4. Area Mapping (Cascade)
 *   2. Add Staff / Agent (PENDING)    5. Branches / Banks / Schemes
 *   3. Approve Staff (Dual Approval)
 * ========================================================================= */

(function () {
  let activeTab = 'staff';
  let bundle = null; // Smart in-memory cache
  let presPicker = null;
  let permPicker = null;
  let mapPicker = null;

  const ROLES = ['SUPER_ADMIN', 'PRESIDENT', 'MANAGER', 'TALUK_MANAGER', 'TALUK_CASHIER', 'CLERK', 'PIGMY_AGENT', 'BOARD_MEMBER'];

  function injectStyles() {
    if (document.getElementById('kt7-mgmt-css')) return;
    const s = document.createElement('style');
    s.id = 'kt7-mgmt-css';
    s.textContent = `
      .m-tabs { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:14px; }
      .m-tab { border:1px solid #cbd5e1; background:#fff; color:#334155; padding:8px 13px; border-radius:9px; font-size:12.5px; font-weight:700; cursor:pointer; }
      .m-tab.active { background:#0f766e; color:#fff; border-color:#0f766e; }
      .m-card { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:15px; margin-bottom:14px; box-shadow:0 1px 3px rgba(15,23,42,.04); }
      .m-h { font-size:12.5px; font-weight:800; color:#0f766e; text-transform:uppercase; letter-spacing:.03em; border-bottom:1px solid #e2e8f0; padding-bottom:4px; margin:12px 0 8px; }
      .m-g3 { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px; }
      .m-g2 { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; }
      @media(max-width:768px){ .m-g3, .m-g2 { grid-template-columns:1fr; } }
      .m-lbl { display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:3px; }
      .m-inp, .m-sel { width:100%; padding:8.5px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; background:#fff; }
      .m-btn { border:0; border-radius:8px; padding:9px 15px; font-size:13px; font-weight:700; cursor:pointer; }
      .m-btn:disabled { opacity:.6; cursor:not-allowed; }
      .m-pri { background:#0f766e; color:#fff; }
      .m-ok { background:#15803d; color:#fff; }
      .m-bad { background:#b91c1c; color:#fff; }
      .m-out { background:#fff; border:1px solid #cbd5e1; color:#334155; }
      .m-badge { display:inline-block; font-size:10.5px; font-weight:800; padding:2.5px 8px; border-radius:999px; }
      .mb-ok { background:#dcfce7; color:#166534; }
      .mb-pend { background:#fef3c7; color:#92400e; }
      .mb-s1 { background:#dbeafe; color:#1e40af; }
      .mb-bad { background:#fee2e2; color:#991b1b; }
      .m-tl { border-left:2.5px solid #0f766e; padding-left:14px; margin:8px 0 0 6px; }
      .m-tl-item { position:relative; margin-bottom:10px; font-size:12.5px; }
      .m-tl-item::before { content:''; position:absolute; left:-20px; top:4px; width:10px; height:10px; border-radius:50%; background:#0f766e; border:2px solid #fff; }
      .m-msg { padding:9px 12px; border-radius:8px; font-size:12.5px; margin-top:10px; }
      .m-msg-ok { background:#ecfdf5; color:#065f46; border:1px solid #6ee7b7; }
      .m-msg-err { background:#fef2f2; color:#991b1b; border:1px solid #fecaca; }
      .m-loc-box { background:#f0fdfa; border:1px solid #99f6e4; border-radius:10px; padding:12px; margin-bottom:10px; }
    `;
    document.head.appendChild(s);
  }

  function markDirty() {
    if (window.kt7MarkDirty) {
      window.kt7MarkDirty('management');
      window.kt7MarkDirty('dashboard');
    }
  }

  async function ensureBundle(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('management') : true;
    if (!force && bundle && !dirty) return bundle;
    const res = await window.kt7Api('getManagementBundleV7');
    if (!res) return bundle;
    bundle = res;
    if (window.kt7ClearDirty) window.kt7ClearDirty('management');
    return bundle;
  }

  function driveImg(url) {
    const s = String(url || '').trim();
    const m = s.match(/\/d\/([a-zA-Z0-9-_]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9-_]{20,})/);
    return m ? ('https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400') : s;
  }

  function stBadge(st) {
    const u = String(st || '').toUpperCase();
    const cls = u === 'ACTIVE' ? 'mb-ok' : (u === 'OFFICER_APPROVED' ? 'mb-s1' : (u === 'REJECTED' ? 'mb-bad' : 'mb-pend'));
    return `<span class="m-badge ${cls}">${u}</span>`;
  }

  async function renderFrame(force) {
    injectStyles();
    const root = document.getElementById('app-content');
    if (!bundle || force) {
      root.innerHTML = `<div class="dash-head"><h1>Management</h1></div><div class="m-card">⏳ Loading Management data...</div>`;
    }
    try {
      await ensureBundle(force);
    } catch (err) {
      root.innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
      return;
    }

    const pendCnt = (bundle.staff || []).filter((r) => r.Status === 'PENDING' || r.Status === 'OFFICER_APPROVED').length;
    root.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Management</h1>
          <small>Staff, Dual Approval, Career History, Dynamic Area Mapping &amp; Masters</small>
        </div>
        <button type="button" id="mg-refresh" class="btn-refresh">↻ Refresh</button>
      </div>
      <div class="m-tabs">
        <button type="button" class="m-tab ${activeTab === 'staff' ? 'active' : ''}" data-mt="staff">👥 Staff &amp; History</button>
        <button type="button" class="m-tab ${activeTab === 'add' ? 'active' : ''}" data-mt="add">➕ Add Staff / Agent</button>
        <button type="button" class="m-tab ${activeTab === 'approve' ? 'active' : ''}" data-mt="approve">✅ Approve (${pendCnt})</button>
        <button type="button" class="m-tab ${activeTab === 'map' ? 'active' : ''}" data-mt="map">🗺️ Area Mapping</button>
        <button type="button" class="m-tab ${activeTab === 'masters' ? 'active' : ''}" data-mt="masters">🏦 Branches / Banks / Schemes</button>
      </div>
      <div id="mg-body"></div>
    `;
    document.getElementById('mg-refresh').onclick = async () => {
      if (window.kt7LocPicker) await window.kt7LocPicker.loadLocations(true);
      renderFrame(true);
    };
    root.querySelectorAll('.m-tab').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.mt; renderFrame(false); };
    });

    if (activeTab === 'add') renderAddStaff();
    else if (activeTab === 'approve') renderApproveStaff();
    else if (activeTab === 'map') renderAreaMap();
    else if (activeTab === 'masters') renderMasters();
    else renderStaffList();
  }

  /* ---- TAB 1: STAFF LIST & CAREER TIMELINE ---- */
  function renderStaffList() {
    const body = document.getElementById('mg-body');
    const staff = bundle.staff || [];
    const cashiers = staff.filter((r) => String(r.Role).toUpperCase() === 'TALUK_CASHIER' && r.Status === 'ACTIVE');

    body.innerHTML = `
      <div class="m-card" style="background:#f0fdfa;border-color:#99f6e4;font-size:12.5px;">
        <b>Governance Check:</b> Active <b>Taluk Cashiers: ${cashiers.length}</b> •
        Total Active Staff: <b>${staff.filter((r) => r.Status === 'ACTIVE').length}</b> •
        Active Pigmy Agents: <b>${staff.filter((r) => r.Role === 'PIGMY_AGENT' && r.Status === 'ACTIVE').length}</b>
      </div>
      <div class="m-card">
        <input class="m-inp" id="ms-q" placeholder="Search Name / ID / Mobile / Branch / Role..." style="margin-bottom:10px;" />
        <div style="overflow-x:auto;" id="ms-tbl"></div>
      </div>
    `;
    const draw = () => {
      const q = document.getElementById('ms-q').value.trim().toLowerCase();
      const rows = staff.filter((r) => !q || [r.Staff_ID, r.Full_Name, r.Mobile, r.Branch, r.Role].join(' ').toLowerCase().indexOf(q) >= 0);
      document.getElementById('ms-tbl').innerHTML = rows.length ? `
        <table class="c-tbl">
          <thead><tr><th>Staff</th><th>Role / Branch</th><th>Comm %</th><th>Present Address</th><th>Status</th></tr></thead>
          <tbody>${rows.map((r, i) => `
            <tr class="c-row" data-si="${i}">
              <td><b>${r.Full_Name}</b><br><small style="color:#64748b;">${r.Staff_ID} • ${r.Mobile}</small></td>
              <td><b>${r.Role}</b><br><small style="color:#64748b;">${r.Branch || '-'}</small></td>
              <td>${r.Commission_Pct || 0}%</td>
              <td><small>${r.Present_Village_Ward || r.Village || '-'}, ${r.Present_Panchayath_City || r.Panchayath || ''}</small></td>
              <td>${stBadge(r.Status)}</td>
            </tr>`).join('')}
          </tbody>
        </table>` : '<div style="color:#64748b;padding:10px;">No staff records found.</div>';
      document.querySelectorAll('#ms-tbl tr.c-row').forEach((tr) => {
        tr.onclick = () => openStaffModal(rows[Number(tr.dataset.si)]);
      });
    };
    document.getElementById('ms-q').oninput = draw;
    draw();
  }

  /* ---- TAB 2: ADD STAFF / AGENT (LOCKED LOCATION DROPDOWNS) ---- */
  async function renderAddStaff() {
    const branches = (bundle.branches || []).filter((b) => b.Status !== 'INACTIVE');
    const brOpts = branches.length ? branches.map((b) => `<option value="${b.Branch_Name}">${b.Branch_Name}</option>`).join('') : '<option value="Head Office">Head Office</option>';

    document.getElementById('mg-body').innerHTML = `
      <form id="form-add-staff" class="m-card">
        <div class="m-h" style="margin-top:0;">1. Personal &amp; Login</div>
        <div class="m-g3">
          <div><label class="m-lbl">Full Name *</label><input class="m-inp" id="sf-name" required /></div>
          <div><label class="m-lbl">Mobile (Login ID) *</label><input class="m-inp" id="sf-mob" required maxlength="10" inputmode="numeric" /></div>
          <div><label class="m-lbl">Email (OTP Reset)</label><input class="m-inp" id="sf-email" type="email" /></div>
          <div><label class="m-lbl">DOB (DD/MM/YYYY)</label><input class="m-inp" id="sf-dob" placeholder="DD/MM/YYYY" /></div>
          <div><label class="m-lbl">Photo URL (Society Drive)</label><input class="m-inp" id="sf-photo" placeholder="https://drive.google.com/..." /></div>
          <div><label class="m-lbl">Initial Password *</label><input class="m-inp" id="sf-pass" type="password" required minlength="4" /></div>
        </div>

        <div class="m-h">2. Present Address (Locked Dropdowns)</div>
        <div class="m-loc-box"><div id="sf-pres-loc"></div></div>
        <div class="m-g2">
          <div><label class="m-lbl">Street / Door No</label><input class="m-inp" id="sf-ps" /></div>
          <div><label class="m-lbl">PIN</label><input class="m-inp" id="sf-ppin" maxlength="6" /></div>
        </div>

        <div class="m-h">3. Permanent Address &nbsp;<label style="font-weight:600;text-transform:none;color:#0f172a;cursor:pointer;"><input type="checkbox" id="sf-same" /> Same as Present Address</label></div>
        <div class="m-loc-box"><div id="sf-perm-loc"></div></div>
        <div class="m-g2">
          <div><label class="m-lbl">Street / Door No</label><input class="m-inp" id="sf-ms" /></div>
          <div><label class="m-lbl">PIN</label><input class="m-inp" id="sf-mpin" maxlength="6" /></div>
        </div>

        <div class="m-h">4. Initial Posting &amp; Role</div>
        <div class="m-g3">
          <div><label class="m-lbl">Branch</label><select class="m-sel" id="sf-br">${brOpts}</select></div>
          <div><label class="m-lbl">Role</label><select class="m-sel" id="sf-role">${ROLES.map((r) => `<option value="${r}">${r}</option>`).join('')}</select></div>
          <div><label class="m-lbl">Commission % (Admin Set)</label><input class="m-inp" id="sf-comm" type="number" step="0.1" value="0" /></div>
        </div>

        <div style="margin-top:14px;"><button type="submit" id="sf-save" class="m-btn m-pri">Submit Staff for Approval (PENDING)</button></div>
        <div id="sf-msg"></div>
      </form>
    `;

    // Mount locked cascading pickers
    if (window.kt7LocPicker) {
      presPicker = await window.kt7LocPicker.mount('#sf-pres-loc', {
        prefix: 'st_pres',
        required: false,
        allowQuickAdd: true,
        values: { district: 'Vijayanagara', taluk: 'Hagaribommanahalli' }
      });
      permPicker = await window.kt7LocPicker.mount('#sf-perm-loc', {
        prefix: 'st_perm',
        required: false,
        allowQuickAdd: true
      });
    } else {
      document.getElementById('sf-pres-loc').innerHTML = '<div class="m-msg m-msg-err">locations-ui.js is not loaded in app.html.</div>';
      document.getElementById('sf-perm-loc').innerHTML = '<div class="m-msg m-msg-err">locations-ui.js is not loaded in app.html.</div>';
    }

    document.getElementById('sf-same').onchange = (e) => {
      if (!e.target.checked) return;
      if (presPicker && permPicker) permPicker.setValues(presPicker.getValues());
      document.getElementById('sf-ms').value = document.getElementById('sf-ps').value;
      document.getElementById('sf-mpin').value = document.getElementById('sf-ppin').value;
    };

    document.getElementById('form-add-staff').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('sf-save');
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const pl = presPicker ? presPicker.getValues() : {};
        const ml = permPicker ? permPicker.getValues() : {};
        const res = await window.kt7Api('saveStaffV7', {
          fullName: document.getElementById('sf-name').value.trim(),
          mobile: document.getElementById('sf-mob').value.trim(),
          email: document.getElementById('sf-email').value.trim(),
          dob: document.getElementById('sf-dob').value.trim(),
          photoUrl: document.getElementById('sf-photo').value.trim(),
          password: document.getElementById('sf-pass').value,
          presDistrict: pl.district || '',
          presTaluk: pl.taluk || '',
          presPanchayath: pl.panchayath_city || '',
          presVillage: pl.village_ward || '',
          presStreet: document.getElementById('sf-ps').value.trim(),
          presPin: document.getElementById('sf-ppin').value.trim(),
          permDistrict: ml.district || '',
          permTaluk: ml.taluk || '',
          permPanchayath: ml.panchayath_city || '',
          permVillage: ml.village_ward || '',
          permStreet: document.getElementById('sf-ms').value.trim(),
          permPin: document.getElementById('sf-mpin').value.trim(),
          branch: document.getElementById('sf-br').value,
          role: document.getElementById('sf-role').value,
          commissionPct: document.getElementById('sf-comm').value
        });
        markDirty();
        document.getElementById('sf-msg').innerHTML = `<div class="m-msg m-msg-ok">✅ Staff <b>${res.staffId}</b> saved as <b>PENDING</b>${res.needsDualApproval === 'YES' ? ' (Dual Approval: 1 Officer + 1 Member required)' : ''}!</div>`;
        e.target.reset();
        if (presPicker) presPicker.reset();
        if (permPicker) permPicker.reset();
        await ensureBundle(true);
      } catch (err) {
        document.getElementById('sf-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
      } finally {
        btn.disabled = false; btn.textContent = 'Submit Staff for Approval (PENDING)';
      }
    };
  }

  /* ---- TAB 3: APPROVE STAFF (DUAL APPROVAL QUEUE) ---- */
  function renderApproveStaff() {
    const pend = (bundle.staff || []).filter((r) => r.Status === 'PENDING' || r.Status === 'OFFICER_APPROVED');
    const body = document.getElementById('mg-body');
    if (!pend.length) {
      body.innerHTML = `<div class="m-card" style="color:#15803d;font-weight:700;">✅ No pending staff approvals!</div>`;
      return;
    }
    body.innerHTML = pend.map((r) => `
      <div class="m-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <b>${r.Full_Name}</b> (${r.Staff_ID}) • <b>${r.Role}</b> @ ${r.Branch}<br>
          <small>📞 ${r.Mobile} • Added by: ${r.Created_By || '-'} (${r.Created_By_Role || '-'})</small><br>
          ${stBadge(r.Status)} ${r.Needs_Dual_Approval === 'YES' ? '<span class="m-badge mb-s1">2-Stage Dual Approval</span>' : ''}
          ${r.Approved_By_1 ? `<small style="margin-left:6px;">Stage 1: <b>${r.Approved_By_1}</b></small>` : ''}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="m-btn m-ok" data-ap-ok="${r.Staff_ID}">${r.Status === 'OFFICER_APPROVED' ? '✅ Stage 2 Final Approve' : '✅ Approve'}</button>
          <button type="button" class="m-btn m-bad" data-ap-no="${r.Staff_ID}">Reject</button>
        </div>
      </div>
    `).join('') + `<div id="ap-msg"></div>`;

    const act = async (staffId, decision, btn) => {
      btn.disabled = true;
      try {
        await window.kt7Api('approveStaffV7', { staffId, decision });
        markDirty();
        renderFrame(true);
      } catch (err) {
        btn.disabled = false;
        document.getElementById('ap-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
      }
    };
    body.querySelectorAll('[data-ap-ok]').forEach((b) => (b.onclick = () => act(b.dataset.apOk, 'APPROVE', b)));
    body.querySelectorAll('[data-ap-no]').forEach((b) => (b.onclick = () => act(b.dataset.apNo, 'REJECT', b)));
  }

  /* ---- TAB 4: DYNAMIC AREA MAPPING (LOCKED LOCATION DROPDOWNS) ---- */
  async function renderAreaMap() {
    const activeStaff = (bundle.staff || []).filter((r) => r.Status === 'ACTIVE');
    const stOpts = activeStaff.map((s) => `<option value="${s.Staff_ID}">${s.Full_Name} (${s.Role})</option>`).join('');
    const maps = bundle.mappings || [];

    document.getElementById('mg-body').innerHTML = `
      <form id="form-map" class="m-card">
        <div class="m-h" style="margin-top:0;">Assign Area (Village → Panchayath → Taluk Fallback)</div>
        <p style="font-size:12px;color:#64748b;margin-bottom:10px;">
          ಹಳ್ಳಿಗೆ ಪ್ರತ್ಯೇಕ ಏಜೆಂಟ್ ಇಲ್ಲದಿದ್ದರೆ <b>Panchayath Agent</b>, ಅದೂ ಇಲ್ಲದಿದ್ದರೆ <b>Taluk Agent</b> ತಾನಾಗಿಯೇ ಕವರ್ ಮಾಡುತ್ತಾರೆ!
        </p>
        <div class="m-g2" style="margin-bottom:10px;">
          <div><label class="m-lbl">Mapping Level *</label>
            <select class="m-sel" id="mp-lvl">
              <option value="VILLAGE">VILLAGE / WARD (Priority 1)</option>
              <option value="PANCHAYATH">PANCHAYATH / CITY (Priority 2)</option>
              <option value="TALUK">TALUK (Priority 3)</option>
            </select>
          </div>
          <div><label class="m-lbl">Assign Staff / Agent *</label><select class="m-sel" id="mp-staff" required>${stOpts}</select></div>
        </div>
        <div class="m-loc-box"><div id="mp-loc"></div></div>
        <button type="submit" id="mp-save" class="m-btn m-pri" style="margin-top:8px;">Save Area Mapping</button>
        <div id="mp-msg"></div>
      </form>

      <div class="m-card">
        <div class="m-h" style="margin-top:0;">Active &amp; Historical Mappings</div>
        <div style="overflow-x:auto;">
          <table class="c-tbl">
            <thead><tr><th>Level</th><th>Area</th><th>Assigned Agent</th><th>From → To</th><th>Status</th></tr></thead>
            <tbody>${maps.map((m) => `
              <tr>
                <td><b>${m.Scope_Level}</b></td>
                <td>${[m.Village_Ward, m.Panchayath_City, m.Taluk].filter(Boolean).join(', ')}</td>
                <td><b>${m.Staff_Name}</b><br><small>${m.Staff_Role}</small></td>
                <td><small>${m.From_Date || '-'} → ${m.To_Date || 'Present'}</small></td>
                <td>${stBadge(m.Status === 'ACTIVE' ? 'ACTIVE' : 'PENDING')}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (window.kt7LocPicker) {
      mapPicker = await window.kt7LocPicker.mount('#mp-loc', {
        prefix: 'mp_area',
        required: false,
        allowQuickAdd: true,
        values: { district: 'Vijayanagara', taluk: 'Hagaribommanahalli' }
      });
    } else {
      document.getElementById('mp-loc').innerHTML = '<div class="m-msg m-msg-err">locations-ui.js is not loaded in app.html.</div>';
    }

    document.getElementById('form-map').onsubmit = async (e) => {
      e.preventDefault();
      const lvl = document.getElementById('mp-lvl').value;
      const loc = mapPicker ? mapPicker.getValues() : {};
      const msgEl = document.getElementById('mp-msg');

      if (!loc.district || !loc.taluk) {
        msgEl.innerHTML = `<div class="m-msg m-msg-err">Please select District and Taluk from dropdown.</div>`;
        return;
      }
      if ((lvl === 'PANCHAYATH' || lvl === 'VILLAGE') && !loc.panchayath_city) {
        msgEl.innerHTML = `<div class="m-msg m-msg-err">Please select Panchayath / City for ${lvl} mapping.</div>`;
        return;
      }
      if (lvl === 'VILLAGE' && !loc.village_ward) {
        msgEl.innerHTML = `<div class="m-msg m-msg-err">Please select Village / Ward for VILLAGE mapping.</div>`;
        return;
      }

      const btn = document.getElementById('mp-save');
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        await window.kt7Api('saveAreaMappingV7', {
          scopeLevel: lvl,
          district: loc.district,
          taluk: loc.taluk,
          panchayathCity: lvl === 'TALUK' ? '' : loc.panchayath_city,
          villageWard: lvl === 'VILLAGE' ? loc.village_ward : '',
          staffId: document.getElementById('mp-staff').value
        });
        markDirty();
        renderFrame(true);
      } catch (err) {
        msgEl.innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
        btn.disabled = false; btn.textContent = 'Save Area Mapping';
      }
    };
  }

  /* ---- TAB 5: BRANCHES, BANKS & SCHEME MASTERS (NEAT SUB-TABS + SUPER ADMIN EDIT) ---- */
  let masterSubTab = 'branches'; // 'branches' | 'banks' | 'schemes'
  let editBranch = null;
  let editBank = null;
  let editScheme = null;

  function isSuperAdminRole() {
    const r = String((window.kt7User || {}).role || '').toUpperCase().replace(/\s+/g, '_');
    return r === 'SUPER_ADMIN' || r === 'PLATFORM_OWNER';
  }

  function renderMasters() {
    const body = document.getElementById('mg-body');
    const branches = bundle.branches || [];
    const banks = bundle.banks || [];
    const schemes = bundle.schemes || [];
    const canEdit = isSuperAdminRole();

    body.innerHTML = `
      <div class="m-tabs" style="margin-bottom:12px;">
        <button type="button" class="m-tab ${masterSubTab === 'branches' ? 'active' : ''}" data-mst="branches">🏢 Branches (${branches.length})</button>
        <button type="button" class="m-tab ${masterSubTab === 'banks' ? 'active' : ''}" data-mst="banks">🏛️ Designated Banks (${banks.length})</button>
        <button type="button" class="m-tab ${masterSubTab === 'schemes' ? 'active' : ''}" data-mst="schemes">📊 Scheme Masters (${schemes.length})</button>
      </div>
      <div id="mst-sub-body"></div>
      <div id="mst-msg"></div>
    `;

    body.querySelectorAll('[data-mst]').forEach((b) => {
      b.onclick = () => {
        masterSubTab = b.dataset.mst;
        renderMasters();
      };
    });

    const sub = document.getElementById('mst-sub-body');

    /* --- 5.1: BRANCHES SUB-TAB --- */
    if (masterSubTab === 'branches') {
      const eb = editBranch || {};
      sub.innerHTML = `
        <form id="f-br" class="m-card">
          <div class="m-h" style="margin-top:0;">${editBranch ? '✏️ Edit Branch: ' + (eb.Branch_Name || '') : '➕ Add New Branch'}</div>
          <div class="m-g3">
            <div><label class="m-lbl">Branch Name *</label><input class="m-inp" id="br-name" required value="${eb.Branch_Name || ''}" placeholder="e.g. H.B.Halli" /></div>
            <div><label class="m-lbl">Taluk *</label><input class="m-inp" id="br-taluk" required value="${eb.Taluk || 'Hagaribommanahalli'}" placeholder="Taluk" /></div>
            <div><label class="m-lbl">Status</label>
              <select class="m-sel" id="br-status">
                <option value="ACTIVE" ${eb.Status !== 'INACTIVE' ? 'selected' : ''}>ACTIVE</option>
                <option value="INACTIVE" ${eb.Status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option>
              </select>
            </div>
          </div>
          <div style="margin-top:12px;display:flex;gap:8px;">
            <button type="submit" id="br-save" class="m-btn m-pri">${editBranch ? '💾 Update Branch' : '+ Add Branch'}</button>
            ${editBranch ? '<button type="button" id="br-cancel" class="m-btn m-out">Cancel</button>' : ''}
          </div>
        </form>

        <div class="m-card">
          <div class="m-h" style="margin-top:0;">Branches List (${branches.length})</div>
          <div style="overflow-x:auto;">
            <table class="c-tbl">
              <thead><tr><th>Branch Name</th><th>Taluk</th><th>Status</th>${canEdit ? '<th>Action</th>' : ''}</tr></thead>
              <tbody>
                ${branches.length ? branches.map((b, i) => `
                  <tr>
                    <td><b>${b.Branch_Name || '-'}</b>${b.Branch_ID ? '<br><small style="color:#64748b;">' + b.Branch_ID + '</small>' : ''}</td>
                    <td>${b.Taluk || '-'}</td>
                    <td>${stBadge(b.Status || 'ACTIVE')}</td>
                    ${canEdit ? `<td><button type="button" class="m-btn m-out" style="padding:5px 10px;font-size:12px;" data-ebr="${i}">✏️ Edit</button></td>` : ''}
                  </tr>`).join('') : '<tr><td colspan="4" style="color:#64748b;padding:12px;">No branches added yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      if (editBranch) {
        document.getElementById('br-cancel').onclick = () => { editBranch = null; renderMasters(); };
      }
      sub.querySelectorAll('[data-ebr]').forEach((btn) => {
        btn.onclick = () => { editBranch = branches[Number(btn.dataset.ebr)]; renderMasters(); };
      });
      document.getElementById('f-br').onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('br-save');
        btn.disabled = true; btn.textContent = 'Saving...';
        try {
          await window.kt7Api('saveBranchV7', {
            branchId: eb.Branch_ID || '',
            branchName: document.getElementById('br-name').value.trim(),
            taluk: document.getElementById('br-taluk').value.trim(),
            status: document.getElementById('br-status').value
          });
          editBranch = null;
          markDirty();
          renderFrame(true);
        } catch (err) {
          document.getElementById('mst-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
          btn.disabled = false; btn.textContent = editBranch ? '💾 Update Branch' : '+ Add Branch';
        }
      };
      return;
    }

    /* --- 5.2: DESIGNATED BANKS SUB-TAB --- */
    if (masterSubTab === 'banks') {
      const ek = editBank || {};
      sub.innerHTML = `
        <form id="f-bnk" class="m-card">
          <div class="m-h" style="margin-top:0;">${editBank ? '✏️ Edit Bank: ' + (ek.Bank_Name || '') : '➕ Add Designated Bank'}</div>
          <div class="m-g3">
            <div><label class="m-lbl">Bank Name *</label><input class="m-inp" id="bk-name" required value="${ek.Bank_Name || ''}" placeholder="e.g. DCC Bank" /></div>
            <div><label class="m-lbl">Account No *</label><input class="m-inp" id="bk-acc" required value="${ek.Account_No || ''}" placeholder="Account Number" /></div>
            <div><label class="m-lbl">IFSC Code</label><input class="m-inp" id="bk-ifsc" value="${ek.IFSC || ''}" placeholder="e.g. SBIN0001234" /></div>
            <div><label class="m-lbl">Opening Balance (₹)</label><input class="m-inp" id="bk-bal" type="number" step="0.01" value="${ek.Opening_Balance || ek.Opening_Bal || 0}" /></div>
            <div><label class="m-lbl">Status</label>
              <select class="m-sel" id="bk-status">
                <option value="ACTIVE" ${ek.Status !== 'INACTIVE' ? 'selected' : ''}>ACTIVE</option>
                <option value="INACTIVE" ${ek.Status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option>
              </select>
            </div>
          </div>
          <div style="margin-top:12px;display:flex;gap:8px;">
            <button type="submit" id="bk-save" class="m-btn m-ok">${editBank ? '💾 Update Bank' : '+ Add Bank'}</button>
            ${editBank ? '<button type="button" id="bk-cancel" class="m-btn m-out">Cancel</button>' : ''}
          </div>
        </form>

        <div class="m-card">
          <div class="m-h" style="margin-top:0;">Designated Banks List (${banks.length})</div>
          <div style="overflow-x:auto;">
            <table class="c-tbl">
              <thead><tr><th>Bank</th><th>Account No</th><th>IFSC</th><th>Opening Bal</th><th>Status</th>${canEdit ? '<th>Action</th>' : ''}</tr></thead>
              <tbody>
                ${banks.length ? banks.map((b, i) => `
                  <tr>
                    <td><b>${b.Bank_Name || '-'}</b>${b.Bank_ID ? '<br><small style="color:#64748b;">' + b.Bank_ID + '</small>' : ''}</td>
                    <td>${b.Account_No || '-'}</td>
                    <td>${b.IFSC || '-'}</td>
                    <td>₹ ${Number(b.Opening_Balance || b.Opening_Bal || 0).toLocaleString('en-IN')}</td>
                    <td>${stBadge(b.Status || 'ACTIVE')}</td>
                    ${canEdit ? `<td><button type="button" class="m-btn m-out" style="padding:5px 10px;font-size:12px;" data-ebk="${i}">✏️ Edit</button></td>` : ''}
                  </tr>`).join('') : '<tr><td colspan="6" style="color:#64748b;padding:12px;">No designated banks added yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      if (editBank) {
        document.getElementById('bk-cancel').onclick = () => { editBank = null; renderMasters(); };
      }
      sub.querySelectorAll('[data-ebk]').forEach((btn) => {
        btn.onclick = () => { editBank = banks[Number(btn.dataset.ebk)]; renderMasters(); };
      });
      document.getElementById('f-bnk').onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('bk-save');
        btn.disabled = true; btn.textContent = 'Saving...';
        try {
          await window.kt7Api('saveBankV7', {
            bankId: ek.Bank_ID || '',
            bankName: document.getElementById('bk-name').value.trim(),
            accountNo: document.getElementById('bk-acc').value.trim(),
            ifsc: document.getElementById('bk-ifsc').value.trim().toUpperCase(),
            openingBal: document.getElementById('bk-bal').value,
            status: document.getElementById('bk-status').value
          });
          editBank = null;
          markDirty();
          renderFrame(true);
        } catch (err) {
          document.getElementById('mst-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
          btn.disabled = false; btn.textContent = editBank ? '💾 Update Bank' : '+ Add Bank';
        }
      };
      return;
    }

    /* --- 5.3: SCHEME MASTERS SUB-TAB (EFFECTIVE DATES + CLONE NEW RATE + INACTIVE) --- */
    const es = editScheme || {};
    const todayStr = (() => {
      const d = new Date();
      return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    })();
    sub.innerHTML = `
      <form id="f-sch" class="m-card">
        <div class="m-h" style="margin-top:0;">${editScheme ? '✏️ Edit Scheme: ' + (es.Scheme_ID || '') + ' — ' + (es.Scheme_Name || '') : '➕ Add Scheme Master (Auto Rates • Never Delete Old Schemes)'}</div>
        <div style="font-size:11.5px;color:#475569;margin-bottom:10px;background:#f0fdfa;padding:7px 10px;border-radius:8px;border:1px solid #99f6e4;">
          <b>Banking Rule:</b> ಹಳೆಯ Scheme ಅನ್ನು <b>Delete</b> ಮಾಡಬೇಡಿ. ದರ ಬದಲಾದಾಗ <b>📋 Clone</b> ಒತ್ತಿ ಹೊಸ Rate ಹಾಕಿ, ಹಳೆಯದನ್ನು <b>INACTIVE</b> ಮಾಡಿ (ಹಳೆಯ Customer rate ಸುರಕ್ಷಿತವಾಗಿ lock ಆಗಿರುತ್ತದೆ!).
        </div>
        <div class="m-g3">
          <div><label class="m-lbl">Scheme Type *</label>
            <select class="m-sel" id="sc-type">
              ${['PIGMY', 'SB', 'RD', 'FD', 'LOAN'].map((t) => `<option ${es.Scheme_Type === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div><label class="m-lbl">Scheme Name *</label><input class="m-inp" id="sc-name" required value="${es.Scheme_Name || ''}" placeholder="e.g. General FD 12M" /></div>
          <div><label class="m-lbl">Interest / Comm % p.a. *</label><input class="m-inp" id="sc-rate" type="number" step="0.1" required value="${es.Interest_Pct !== undefined ? es.Interest_Pct : ''}" placeholder="e.g. 7.5" /></div>
          <div><label class="m-lbl">Senior Extra %</label><input class="m-inp" id="sc-sr" type="number" step="0.1" value="${es.Senior_Extra_Pct !== undefined ? es.Senior_Extra_Pct : '0.5'}" /></div>
          <div><label class="m-lbl">Tenure (Months)</label><input class="m-inp" id="sc-ten" type="number" value="${es.Tenure_Months !== undefined ? es.Tenure_Months : '12'}" /></div>
          <div><label class="m-lbl">Interest Type</label>
            <select class="m-sel" id="sc-it">
              ${['REDUCING', 'FLAT', 'SIMPLE', 'COMPOUND'].map((t) => `<option ${es.Interest_Type === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div><label class="m-lbl">Effective From (DD/MM/YYYY)</label><input class="m-inp" id="sc-from" value="${es.Effective_From || todayStr}" placeholder="DD/MM/YYYY" /></div>
          <div><label class="m-lbl">Effective To (Blank = Open)</label><input class="m-inp" id="sc-to" value="${es.Effective_To || ''}" placeholder="DD/MM/YYYY" /></div>
          <div><label class="m-lbl">Status</label>
            <select class="m-sel" id="sc-status">
              <option value="ACTIVE" ${es.Status !== 'INACTIVE' ? 'selected' : ''}>ACTIVE</option>
              <option value="INACTIVE" ${es.Status === 'INACTIVE' ? 'selected' : ''}>INACTIVE</option>
            </select>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
          <button type="submit" id="sc-save" class="m-btn m-pri">${editScheme ? '💾 Update Scheme' : '+ Add New Scheme'}</button>
          ${editScheme ? '<button type="button" id="sc-cancel" class="m-btn m-out">Cancel</button>' : ''}
        </div>
      </form>

      <div class="m-card">
        <div class="m-h" style="margin-top:0;">Schemes List (${schemes.length})</div>
        <div style="overflow-x:auto;">
          <table class="c-tbl">
            <thead><tr><th>Type / ID</th><th>Scheme Name</th><th>Rate %</th><th>Tenure</th><th>Effective Dates</th><th>Status</th>${canEdit ? '<th>Actions</th>' : ''}</tr></thead>
            <tbody>
              ${schemes.length ? schemes.map((sc, i) => `
                <tr style="${sc.Status === 'INACTIVE' ? 'opacity:.65;' : ''}">
                  <td><span class="m-badge mb-s1">${sc.Scheme_Type || '-'}</span><br><small style="color:#64748b;">${sc.Scheme_ID || ''}</small></td>
                  <td><b>${sc.Scheme_Name || '-'}</b><br><small>${sc.Interest_Type || '-'}</small></td>
                  <td><b>${sc.Interest_Pct || 0}%</b><br><small>+${sc.Senior_Extra_Pct || 0}% Sr.</small></td>
                  <td>${sc.Tenure_Months || 0} M</td>
                  <td><small>${sc.Effective_From || '-'} → ${sc.Effective_To || 'Open'}</small></td>
                  <td>${stBadge(sc.Status || 'ACTIVE')}</td>
                  ${canEdit ? `<td style="white-space:nowrap;">
                    <button type="button" class="m-btn m-out" style="padding:4px 8px;font-size:11.5px;" data-esc="${i}" title="Edit spelling/dates">✏️ Edit</button>
                    <button type="button" class="m-btn m-out" style="padding:4px 8px;font-size:11.5px;" data-csc="${i}" title="Clone for new rate">📋 Clone</button>
                    <button type="button" class="m-btn ${sc.Status === 'INACTIVE' ? 'm-ok' : 'm-bad'}" style="padding:4px 8px;font-size:11.5px;" data-tsc="${i}">${sc.Status === 'INACTIVE' ? 'Activate' : 'Inactive'}</button>
                  </td>` : ''}
                </tr>`).join('') : '<tr><td colspan="7" style="color:#64748b;padding:12px;">No schemes added yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (editScheme) {
      document.getElementById('sc-cancel').onclick = () => { editScheme = null; renderMasters(); };
    }
    sub.querySelectorAll('[data-esc]').forEach((btn) => {
      btn.onclick = () => { editScheme = schemes[Number(btn.dataset.esc)]; renderMasters(); };
    });
    // Clone: pre-fill form as a brand-new scheme (no Scheme_ID!)
    sub.querySelectorAll('[data-csc]').forEach((btn) => {
      btn.onclick = () => {
        const src = schemes[Number(btn.dataset.csc)];
        editScheme = null;
        renderMasters();
        document.getElementById('sc-type').value = src.Scheme_Type || 'PIGMY';
        document.getElementById('sc-name').value = src.Scheme_Name || '';
        document.getElementById('sc-rate').value = src.Interest_Pct || '';
        document.getElementById('sc-sr').value = src.Senior_Extra_Pct !== undefined ? src.Senior_Extra_Pct : '0.5';
        document.getElementById('sc-ten').value = src.Tenure_Months || '12';
        document.getElementById('sc-it').value = src.Interest_Type || 'REDUCING';
        document.getElementById('sc-from').value = todayStr;
        document.getElementById('sc-to').value = '';
        document.getElementById('sc-status').value = 'ACTIVE';
        document.getElementById('sc-rate').focus();
      };
    });
    // Quick Activate / Inactivate toggle (audit-safe, never deletes!)
    sub.querySelectorAll('[data-tsc]').forEach((btn) => {
      btn.onclick = async () => {
        const sc = schemes[Number(btn.dataset.tsc)];
        const nextStatus = sc.Status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
        btn.disabled = true;
        try {
          await window.kt7Api('saveSchemeV7', {
            schemeId: sc.Scheme_ID,
            schemeType: sc.Scheme_Type,
            schemeName: sc.Scheme_Name,
            interestPct: sc.Interest_Pct,
            seniorExtraPct: sc.Senior_Extra_Pct,
            tenureMonths: sc.Tenure_Months,
            interestType: sc.Interest_Type,
            effectiveFrom: sc.Effective_From || '',
            effectiveTo: nextStatus === 'INACTIVE' ? (sc.Effective_To || todayStr) : '',
            status: nextStatus
          });
          markDirty();
          renderFrame(true);
        } catch (err) {
          btn.disabled = false;
          document.getElementById('mst-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
        }
      };
    });
    document.getElementById('f-sch').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('sc-save');
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        await window.kt7Api('saveSchemeV7', {
          schemeId: es.Scheme_ID || '',
          schemeType: document.getElementById('sc-type').value,
          schemeName: document.getElementById('sc-name').value.trim(),
          interestPct: document.getElementById('sc-rate').value,
          seniorExtraPct: document.getElementById('sc-sr').value,
          tenureMonths: document.getElementById('sc-ten').value,
          interestType: document.getElementById('sc-it').value,
          effectiveFrom: document.getElementById('sc-from').value.trim(),
          effectiveTo: document.getElementById('sc-to').value.trim(),
          status: document.getElementById('sc-status').value
        });
        editScheme = null;
        markDirty();
        renderFrame(true);
      } catch (err) {
        document.getElementById('mst-msg').innerHTML = `<div class="m-msg m-msg-err">❌ ${err.message}</div>`;
        btn.disabled = false; btn.textContent = editScheme ? '💾 Update Scheme' : '+ Add New Scheme';
      }
    };
  }


  
/* ---- STAFF PROFILE + CAREER TIMELINE + TRANSFER/PROMOTE MODAL ---- */
  function openStaffModal(r) {
    const old = document.getElementById('kt7-st-modal');
    if (old) old.remove();
    const hist = (bundle.history || []).filter((h) => String(h.Staff_ID) === String(r.Staff_ID));
    const pSrc = driveImg(r.Photo_URL);

    const bg = document.createElement('div');
    bg.id = 'kt7-st-modal';
    bg.className = 'c-modal-bg';
    bg.innerHTML = `
      <div class="c-modal">
        <div class="c-prof-head">
          ${pSrc ? `<img class="c-prof-photo" src="${pSrc}" onerror="this.style.display='none'" />` : `<div class="c-prof-photo">${(r.Full_Name || 'S')[0]}</div>`}
          <div style="flex:1;">
            <div style="font-size:18px;font-weight:800;">${r.Full_Name}</div>
            <div style="font-size:12.5px;opacity:.9;">${r.Staff_ID} • ${r.Role} @ ${r.Branch} • 📞 ${r.Mobile}</div>
            <div style="margin-top:5px;">${stBadge(r.Status)} <span class="m-badge mb-ok">Comm: ${r.Commission_Pct || 0}%</span></div>
          </div>
          <button type="button" id="sm-x" class="m-btn m-out" style="padding:6px 10px;">✕</button>
        </div>

        <div class="c-kv" style="margin-bottom:12px;">
          <div><b>Present Address</b>${[r.Present_Village_Ward, r.Present_Panchayath_City, r.Present_Taluk, r.Present_District].filter(Boolean).join(', ') || '-'}</div>
          <div><b>Permanent Address</b>${[r.Perm_Village_Ward, r.Perm_Panchayath_City, r.Perm_Taluk, r.Perm_District].filter(Boolean).join(', ') || '-'}</div>
        </div>

        <div class="m-h">Work &amp; Transfer History Timeline</div>
        <div class="m-tl">
          ${hist.length ? hist.map((h) => `
            <div class="m-tl-item">
              <b>${h.Action_Type}</b> — ${h.Role} @ ${h.Branch} (${h.Commission_Pct || 0}%)<br>
              <small style="color:#64748b;">${h.From_Date || '-'} → ${h.To_Date || 'Present'} ${h.Scope_Area ? ' • Area: ' + h.Scope_Area : ''}</small>
              ${h.Remarks ? `<br><small>${h.Remarks}</small>` : ''}
            </div>`).join('') : '<small>No history entries yet.</small>'}
        </div>

        <div class="m-h">Transfer / Promote / Commission Update</div>
        <div class="m-g3">
          <select class="m-sel" id="tp-act"><option>TRANSFER</option><option>PROMOTION</option><option>COMMISSION_CHANGE</option><option>INACTIVE</option><option>REJOINED</option></select>
          <input class="m-inp" id="tp-br" value="${r.Branch || ''}" placeholder="Branch" />
          <select class="m-sel" id="tp-role">${ROLES.map((x) => `<option ${x === r.Role ? 'selected' : ''}>${x}</option>`).join('')}</select>
          <input class="m-inp" id="tp-comm" type="number" step="0.1" value="${r.Commission_Pct || 0}" placeholder="Comm %" />
          <input class="m-inp" id="tp-rem" placeholder="Remarks" style="grid-column:span 2;" />
        </div>
        <button type="button" id="tp-save" class="m-btn m-pri" style="margin-top:10px;">Save &amp; Log to History</button>
      </div>
    `;
    document.body.appendChild(bg);
    bg.querySelector('#sm-x').onclick = () => bg.remove();
    bg.querySelector('#tp-save').onclick = async () => {
      const btn = bg.querySelector('#tp-save'); btn.disabled = true; btn.textContent = 'Saving...';
      try {
        await window.kt7Api('transferPromoteStaffV7', {
          staffId: r.Staff_ID,
          actionType: bg.querySelector('#tp-act').value,
          branch: bg.querySelector('#tp-br').value.trim(),
          role: bg.querySelector('#tp-role').value,
          commissionPct: bg.querySelector('#tp-comm').value,
          status: bg.querySelector('#tp-act').value === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
          remarks: bg.querySelector('#tp-rem').value.trim()
        });
        markDirty();
        bg.remove();
        renderFrame(true);
      } catch (err) {
        alert(err.message);
        btn.disabled = false; btn.textContent = 'Save & Log to History';
      }
    };
  }

  window.renderManagementMenu = function () {
    renderFrame(false);
  };
})();
