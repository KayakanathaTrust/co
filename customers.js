/* =========================================================================
 * Sahakara ERP v7.0 — MENU 2: CUSTOMERS & KYC (customers.js)
 * Verified against customers.gs (100% exact camelCase keys)
 *
 * SECTIONS INDEX (Ctrl+F to jump directly):
 *   - HEAD 1 : State & Helpers (1.1 State, 1.2 Drive/Age/Badge, 1.3 API Cache)
 *   - HEAD 2 : Main Frame & Tabs (2.1 Frame, 2.2 List Tab, 2.3 Add Form, 2.4 Approve Tab)
 *   - HEAD 3 : Profile & Admin Edit Modal (3.1 Modal + Location Update)
 * ========================================================================= */

(function () {
  /* === HEAD 1: STATE & HELPERS === */

  /* --- 1.1: STATE --- */
  const cState = {
    tab: 'list',
    rows: [],
    search: '',
    pickerAdd: null,
    pickerEdit: null
  };

  /* --- 1.2: FORMAT, DRIVE THUMBNAIL & AGE HELPERS --- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toDriveThumb(url) {
    const s = String(url || '').trim();
    const m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    return m ? ('https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400') : s;
  }

  function calcAgeCategory(dobStr) {
    const m = String(dobStr || '').trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (!m) return { age: '', category: '' };
    const dob = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
    if (isNaN(dob.getTime())) return { age: '', category: '' };
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const mm = today.getMonth() - dob.getMonth();
    if (mm < 0 || (mm === 0 && today.getDate() < dob.getDate())) age--;
    if (age < 0 || age > 130) return { age: '', category: '' };
    let category = 'ADULT';
    if (age < 18) category = 'MINOR';
    else if (age <= 35) category = 'YOUNG';
    else if (age >= 60) category = 'SENIOR CITIZEN';
    return { age: age, category: category };
  }

  function ageBadge(cat) {
    const c = String(cat || '').toUpperCase();
    if (c.indexOf('SENIOR') >= 0) return '<span class="m-badge mb-pend">★ ' + esc(c) + '</span>';
    if (c === 'MINOR') return '<span class="m-badge mb-bad">MINOR</span>';
    if (c === 'YOUNG') return '<span class="m-badge mb-s1">YOUNG</span>';
    if (c === 'ADULT') return '<span class="m-badge mb-ok">ADULT</span>';
    return '';
  }

  function statusBadge(st) {
    const s = String(st || 'PENDING').toUpperCase();
    const cls = s === 'ACTIVE' ? 'mb-ok' : (s === 'REJECTED' ? 'mb-bad' : 'mb-pend');
    return '<span class="m-badge ' + cls + '">' + esc(s) + '</span>';
  }

  function isAdminRole() {
    const r = String((window.kt7User || {}).role || '').toUpperCase();
    return r.indexOf('ADMIN') >= 0 || r.indexOf('MANAGER') >= 0 || r.indexOf('PRESIDENT') >= 0;
  }

  function markDirty() {
    if (window.kt7MarkDirty) {
      window.kt7MarkDirty('customers');
      window.kt7MarkDirty('dashboard');
    }
  }

  /* --- 1.3: SMART CACHE FETCH (listCustomersV7) --- */
  async function ensureCustomers(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('customers') : true;
    if (!force && cState.rows.length && !dirty) return cState.rows;
    const res = await window.kt7Api('listCustomersV7', { status: 'ALL' });
    cState.rows = (res && res.customers) ? res.customers : [];
    if (window.kt7ClearDirty) window.kt7ClearDirty('customers');
    return cState.rows;
  }

  /* === HEAD 2: MAIN FRAME & TABS === */

  /* --- 2.1: RENDER FRAME --- */
  async function renderFrame(force) {
    const root = document.getElementById('app-content');
    if (!root) return;
    if (!cState.rows.length || force) {
      root.innerHTML = '<div class="dash-head"><h1>Customers &amp; KYC</h1></div><div class="m-card">⏳ Loading Customers...</div>';
    }
    try {
      await ensureCustomers(force);
    } catch (err) {
      root.innerHTML = '<div class="m-msg m-msg-err">❌ ' + esc(err.message) + '</div>';
      return;
    }

    const pendCnt = cState.rows.filter(function (r) { return String(r.status).toUpperCase() === 'PENDING'; }).length;
    root.innerHTML =
      '<div class="dash-head">' +
        '<div><h1>Customers &amp; KYC</h1><small>Locked Locations • Drive Photo/Signature • Auto Age Category</small></div>' +
        '<button type="button" id="cust-refresh" class="btn-refresh">↻ Refresh</button>' +
      '</div>' +
      '<div class="m-tabs">' +
        '<button type="button" class="m-tab ' + (cState.tab === 'list' ? 'active' : '') + '" data-ct="list">👥 Customers List (' + cState.rows.length + ')</button>' +
        '<button type="button" class="m-tab ' + (cState.tab === 'add' ? 'active' : '') + '" data-ct="add">➕ Add Customer</button>' +
        (isAdminRole() ? '<button type="button" class="m-tab ' + (cState.tab === 'approve' ? 'active' : '') + '" data-ct="approve">✅ Approve Pending (' + pendCnt + ')</button>' : '') +
      '</div>' +
      '<div id="cust-body"></div>';

    document.getElementById('cust-refresh').onclick = async function () {
      if (window.kt7LocPicker) await window.kt7LocPicker.loadLocations(true);
      renderFrame(true);
    };
    root.querySelectorAll('.m-tab').forEach(function (b) {
      b.onclick = function () { cState.tab = b.dataset.ct; renderFrame(false); };
    });

    if (cState.tab === 'add') renderAddTab();
    else if (cState.tab === 'approve') renderApproveTab();
    else renderListTab();
  }

  /* --- 2.2: CUSTOMERS LIST TAB --- */
  function renderListTab() {
    const body = document.getElementById('cust-body');
    body.innerHTML =
      '<div class="m-card">' +
        '<input class="m-inp" id="cust-q" value="' + esc(cState.search) + '" placeholder="Search ID, Name, Mobile, Village, Panchayath, Taluk..." style="max-width:420px;margin-bottom:10px;" />' +
        '<div style="overflow-x:auto;" id="cust-tbl-wrap"></div>' +
      '</div>';

    const draw = function () {
      const q = cState.search.trim().toLowerCase();
      const rows = cState.rows.filter(function (r) {
        if (!q) return true;
        return [r.customerId, r.fullName, r.mobile, r.villageWard, r.panchayathCity, r.taluk, r.district]
          .join(' ').toLowerCase().indexOf(q) >= 0;
      });
      document.getElementById('cust-tbl-wrap').innerHTML = rows.length ? (
        '<table class="c-tbl"><thead><tr><th>Customer</th><th>Mobile</th><th>Location</th><th>Age / Category</th><th>Status</th></tr></thead><tbody>' +
        rows.map(function (r, idx) {
          const loc = [r.villageWard, r.panchayathCity, r.taluk].filter(Boolean).join(', ');
          return '<tr class="c-row" data-ci="' + idx + '">' +
            '<td><b>' + esc(r.fullName) + '</b><br><small style="color:#64748b;">' + esc(r.customerId) + '</small></td>' +
            '<td>' + esc(r.mobile) + '</td>' +
            '<td><small>' + esc(loc || '-') + '</small></td>' +
            '<td>' + (r.age !== '' && r.age != null ? esc(r.age) + ' yrs ' : '') + ageBadge(r.ageCategory) + '</td>' +
            '<td>' + statusBadge(r.status) + '</td>' +
          '</tr>';
        }).join('') + '</tbody></table>'
      ) : '<div style="padding:16px;color:#64748b;">No customers found.</div>';

      document.querySelectorAll('#cust-tbl-wrap tr.c-row').forEach(function (tr) {
        tr.onclick = function () { openProfileModal(rows[Number(tr.dataset.ci)]); };
      });
    };

    document.getElementById('cust-q').oninput = function (e) { cState.search = e.target.value; draw(); };
    draw();
  }

  /* --- 2.3: ADD CUSTOMER TAB (LOCKED LOCATION DROPDOWNS) --- */
  async function renderAddTab() {
    const body = document.getElementById('cust-body');
    body.innerHTML =
      '<form id="form-add-cust" class="m-card">' +
        '<div class="m-h" style="margin-top:0;">1. Personal Details (Submits as PENDING)</div>' +
        '<div class="m-g3">' +
          '<div><label class="m-lbl">Full Name *</label><input class="m-inp" id="cu-name" required /></div>' +
          '<div><label class="m-lbl">Guardian Name</label><input class="m-inp" id="cu-guard" /></div>' +
          '<div><label class="m-lbl">Mobile (10 digits) *</label><input class="m-inp" id="cu-mob" required maxlength="10" inputmode="numeric" /></div>' +
          '<div><label class="m-lbl">Email</label><input class="m-inp" id="cu-email" type="email" /></div>' +
          '<div><label class="m-lbl">DOB (DD/MM/YYYY)</label><input class="m-inp" id="cu-dob" placeholder="DD/MM/YYYY" /><div id="cu-age-prev" style="font-size:11px;margin-top:3px;"></div></div>' +
          '<div><label class="m-lbl">Gender</label><select class="m-sel" id="cu-gen"><option>Male</option><option>Female</option><option>Other</option></select></div>' +
        '</div>' +

        '<div class="m-h">2. Locked Location (No Spelling Errors)</div>' +
        '<div class="m-loc-box"><div id="cust-loc-mount"></div></div>' +
        '<div class="m-g2">' +
          '<div><label class="m-lbl">Address Line / Door No</label><input class="m-inp" id="cu-addr" /></div>' +
          '<div><label class="m-lbl">PIN Code</label><input class="m-inp" id="cu-pin" maxlength="6" inputmode="numeric" /></div>' +
        '</div>' +

        '<div class="m-h">3. KYC, Nominee &amp; Drive Photo Links</div>' +
        '<div class="m-g3">' +
          '<div><label class="m-lbl">Aadhaar No</label><input class="m-inp" id="cu-aad" maxlength="12" inputmode="numeric" /></div>' +
          '<div><label class="m-lbl">PAN No</label><input class="m-inp" id="cu-pan" maxlength="10" /></div>' +
          '<div><label class="m-lbl">Nominee Name</label><input class="m-inp" id="cu-nom" /></div>' +
          '<div><label class="m-lbl">Nominee Relation</label><input class="m-inp" id="cu-nrel" /></div>' +
          '<div><label class="m-lbl">Nominee Phone</label><input class="m-inp" id="cu-nph" maxlength="10" /></div>' +
          '<div><label class="m-lbl">Nominee Age</label><input class="m-inp" id="cu-nage" maxlength="3" /></div>' +
          '<div><label class="m-lbl">Photo URL (Society Drive)</label><input class="m-inp" id="cu-photo" placeholder="https://drive.google.com/..." /></div>' +
          '<div><label class="m-lbl">Signature URL (Society Drive)</label><input class="m-inp" id="cu-sig" placeholder="https://drive.google.com/..." /></div>' +
        '</div>' +

        '<div style="margin-top:14px;"><button type="submit" id="cu-save" class="m-btn m-pri">Submit Customer (PENDING)</button></div>' +
        '<div id="cu-msg"></div>' +
      '</form>';

    if (window.kt7LocPicker) {
      cState.pickerAdd = await window.kt7LocPicker.mount('#cust-loc-mount', {
        prefix: 'cu_add',
        required: true,
        allowQuickAdd: true,
        values: { district: 'Vijayanagara', taluk: 'Hagaribommanahalli' }
      });
    } else {
      document.getElementById('cust-loc-mount').innerHTML = '<div class="m-msg m-msg-err">locations-ui.js is not loaded in app.html.</div>';
    }

    document.getElementById('cu-dob').oninput = function (e) {
      const c = calcAgeCategory(e.target.value);
      document.getElementById('cu-age-prev').innerHTML = c.age !== '' ? ('Age: <b>' + c.age + ' yrs</b> ' + ageBadge(c.category)) : '';
    };

    document.getElementById('form-add-cust').onsubmit = async function (e) {
      e.preventDefault();
      const msg = document.getElementById('cu-msg');
      const loc = cState.pickerAdd ? cState.pickerAdd.getValues() : {};
      if (!loc.panchayath_city || !loc.village_ward) {
        msg.innerHTML = '<div class="m-msg m-msg-err">Please select District, Taluk, Panchayath/City &amp; Village/Ward from dropdown.</div>';
        return;
      }
      const btn = document.getElementById('cu-save');
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const res = await window.kt7Api('saveCustomerV7', {
          fullName: document.getElementById('cu-name').value.trim(),
          guardianName: document.getElementById('cu-guard').value.trim(),
          mobile: document.getElementById('cu-mob').value.trim(),
          email: document.getElementById('cu-email').value.trim(),
          dob: document.getElementById('cu-dob').value.trim(),
          gender: document.getElementById('cu-gen').value,
          district: loc.district,
          taluk: loc.taluk,
          panchayathCity: loc.panchayath_city,
          villageWard: loc.village_ward,
          addressLine: document.getElementById('cu-addr').value.trim(),
          pin: document.getElementById('cu-pin').value.trim(),
          aadhaar: document.getElementById('cu-aad').value.trim(),
          pan: document.getElementById('cu-pan').value.trim().toUpperCase(),
          nomineeName: document.getElementById('cu-nom').value.trim(),
          nomineeRelation: document.getElementById('cu-nrel').value.trim(),
          nomineePhone: document.getElementById('cu-nph').value.trim(),
          nomineeAge: document.getElementById('cu-nage').value.trim(),
          photoUrl: document.getElementById('cu-photo').value.trim(),
          signatureUrl: document.getElementById('cu-sig').value.trim()
        });
        markDirty();
        await ensureCustomers(true);
        cState.tab = 'list';
        renderFrame(false);
      } catch (err) {
        msg.innerHTML = '<div class="m-msg m-msg-err">❌ ' + esc(err.message) + '</div>';
        btn.disabled = false; btn.textContent = 'Submit Customer (PENDING)';
      }
    };
  }

  /* --- 2.4: APPROVE PENDING TAB --- */
  function renderApproveTab() {
    const pend = cState.rows.filter(function (r) { return String(r.status).toUpperCase() === 'PENDING'; });
    const body = document.getElementById('cust-body');
    if (!pend.length) {
      body.innerHTML = '<div class="m-card" style="color:#15803d;font-weight:700;">✅ No pending customer approvals!</div>';
      return;
    }
    body.innerHTML = pend.map(function (r) {
      const loc = [r.villageWard, r.panchayathCity, r.taluk, r.district].filter(Boolean).join(', ');
      return '<div class="m-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
        '<div><b>' + esc(r.fullName) + '</b> (' + esc(r.customerId) + ') • 📞 ' + esc(r.mobile) + '<br>' +
        '<small style="color:#64748b;">' + esc(loc) + '</small> ' + ageBadge(r.ageCategory) + '</div>' +
        '<div style="display:flex;gap:8px;">' +
          '<button type="button" class="m-btn m-ok" data-cap="APPROVED" data-cid="' + esc(r.customerId) + '">✅ Approve</button>' +
          '<button type="button" class="m-btn m-bad" data-cap="REJECTED" data-cid="' + esc(r.customerId) + '">Reject</button>' +
        '</div></div>';
    }).join('') + '<div id="cap-msg"></div>';

    body.querySelectorAll('button[data-cid]').forEach(function (btn) {
      btn.onclick = async function () {
        btn.disabled = true;
        try {
          await window.kt7Api('approveCustomerV7', { customerId: btn.dataset.cid, decision: btn.dataset.cap });
          markDirty();
          renderFrame(true);
        } catch (err) {
          btn.disabled = false;
          document.getElementById('cap-msg').innerHTML = '<div class="m-msg m-msg-err">❌ ' + esc(err.message) + '</div>';
        }
      };
    });
  }

  /* === HEAD 3: PROFILE & ADMIN EDIT MODAL === */

  /* --- 3.1: MODAL + LOCKED LOCATION UPDATE --- */
  async function openProfileModal(r) {
    const old = document.getElementById('kt7-cust-modal');
    if (old) old.remove();
    const photo = toDriveThumb(r.photoUrl);
    const sig = toDriveThumb(r.signatureUrl);
    const locStr = [r.villageWard, r.panchayathCity, r.taluk, r.district].filter(Boolean).join(', ');

    const bg = document.createElement('div');
    bg.id = 'kt7-cust-modal';
    bg.className = 'c-modal-bg';
    bg.innerHTML =
      '<div class="c-modal">' +
        '<div class="c-prof-head">' +
          (photo ? '<img class="c-prof-photo" src="' + esc(photo) + '" onerror="this.style.display=\'none\'" />' : '<div class="c-prof-photo">' + esc((r.fullName || 'C')[0]) + '</div>') +
          '<div style="flex:1;">' +
            '<div style="font-size:18px;font-weight:800;">' + esc(r.fullName) + '</div>' +
            '<div style="font-size:12.5px;opacity:.9;">' + esc(r.customerId) + ' • 📞 ' + esc(r.mobile) + '</div>' +
            '<div style="margin-top:5px;">' + statusBadge(r.status) + ' ' + ageBadge(r.ageCategory) + '</div>' +
          '</div>' +
          '<button type="button" id="cm-x" class="m-btn m-out" style="padding:6px 10px;">✕</button>' +
        '</div>' +
        '<div class="c-kv" style="margin-bottom:12px;">' +
          '<div><b>Location</b>' + esc(locStr || '-') + '</div>' +
          '<div><b>DOB / Age</b>' + esc(r.dob || '-') + (r.age !== '' && r.age != null ? ' (' + esc(r.age) + ' yrs)' : '') + '</div>' +
          '<div><b>Nominee</b>' + esc(r.nomineeName || '-') + (r.nomineeRelation ? ' (' + esc(r.nomineeRelation) + ')' : '') + '</div>' +
          '<div><b>Aadhaar / PAN</b>' + esc(r.aadhaar || '-') + ' / ' + esc(r.pan || '-') + '</div>' +
        '</div>' +
        (sig ? '<div style="margin-bottom:12px;"><div class="m-lbl">Signature</div><img src="' + esc(sig) + '" style="max-height:54px;border:1px solid #e2e8f0;border-radius:6px;padding:2px;" onerror="this.style.display=\'none\'" /></div>' : '') +
        (isAdminRole()
          ? '<div class="m-h">Admin Edit Location</div><div class="m-loc-box"><div id="cm-loc-mount"></div></div>' +
            '<button type="button" id="cm-save" class="m-btn m-pri">Save Updated Location</button>'
          : '') +
      '</div>';

    document.body.appendChild(bg);
    bg.querySelector('#cm-x').onclick = function () { bg.remove(); };
    bg.onclick = function (e) { if (e.target === bg) bg.remove(); };

    if (isAdminRole() && window.kt7LocPicker) {
      cState.pickerEdit = await window.kt7LocPicker.mount(bg.querySelector('#cm-loc-mount'), {
        prefix: 'cu_edit',
        required: true,
        allowQuickAdd: true,
        values: {
          district: r.district || '',
          taluk: r.taluk || '',
          panchayath_city: r.panchayathCity || '',
          village_ward: r.villageWard || ''
        }
      });
      bg.querySelector('#cm-save').onclick = async function () {
        const btn = bg.querySelector('#cm-save');
        const loc = cState.pickerEdit.getValues();
        btn.disabled = true; btn.textContent = 'Saving...';
        try {
          await window.kt7Api('updateCustomerV7', {
            customerId: r.customerId,
            district: loc.district,
            taluk: loc.taluk,
            panchayathCity: loc.panchayath_city,
            villageWard: loc.village_ward
          });
          markDirty();
          bg.remove();
          renderFrame(true);
        } catch (err) {
          alert(err.message);
          btn.disabled = false; btn.textContent = 'Save Updated Location';
        }
      };
    }
  }

  window.renderCustomersMenu = function () { renderFrame(false); };
  window.kt7RenderCustomers = function () { renderFrame(false); };
})();
