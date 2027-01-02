/* =========================================================
 * Sahakara ERP v7.0 — Menu 2: Customers & KYC
 * File: customers.js (v3 — Locked Cascading Location Picker)
 * Features:
 *   - 3 Smart-Cached tabs: List, Add Customer, Approve Pending
 *   - Locked District -> Taluk -> Panchayath/City -> Village/Ward
 *   - DD/MM/YYYY -> Auto Age & Category (MINOR/YOUNG/ADULT/SENIOR)
 *   - Google Drive Photo & Signature preview modal + Admin Edit
 *   - Anti-double-click submit lock
 * ========================================================= */
(function () {
  const cState = {
    tab: 'list',
    rows: [],
    search: '',
    loading: false,
    pickerAdd: null,
    pickerEdit: null
  };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toDriveThumb(url) {
    if (!url) return '';
    const s = String(url).trim();
    const m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400` : s;
  }

  function calcAgeCategory(dobStr) {
    const m = String(dobStr || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return { age: '', category: '' };
    const d = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1, y = parseInt(m[3], 10);
    const dob = new Date(y, mo, d);
    if (isNaN(dob.getTime())) return { age: '', category: '' };
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const md = now.getMonth() - dob.getMonth();
    if (md < 0 || (md === 0 && now.getDate() < dob.getDate())) age--;
    let category = 'ADULT';
    if (age < 18) category = 'MINOR';
    else if (age <= 35) category = 'YOUNG';
    else if (age >= 60) category = 'SENIOR CITIZEN';
    return { age, category };
  }

  function badgeColor(cat) {
    const c = String(cat || '').toUpperCase();
    if (c.includes('SENIOR')) return 'background:#fef3c7;color:#92400e;border:1px solid #fcd34d;';
    if (c === 'MINOR') return 'background:#fce7f3;color:#9d174d;border:1px solid #f9a8d4;';
    if (c === 'YOUNG') return 'background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;';
    return 'background:#dcfce7;color:#166534;border:1px solid #86efac;';
  }

  function isAdminRole() {
    const r = String((window.kt7User || {}).role || '').toUpperCase();
    return ['SUPER_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ADMIN', 'MANAGER', 'TALUK_MANAGER', 'PRESIDENT'].includes(r);
  }

  async function fetchCustomers(force) {
    const dirty = window.kt7IsDirty ? window.kt7IsDirty('customers') : true;
    if (!force && cState.rows.length && !dirty) return;
    cState.loading = true;
    try {
      const res = await window.kt7Api('listCustomersV7', {});
      cState.rows = res.customers || res.rows || res.data || [];
      if (window.kt7ClearDirty) window.kt7ClearDirty('customers');
    } finally {
      cState.loading = false;
    }
  }

  function renderHeader(root) {
    const pendingCount = cState.rows.filter(r => String(r.Status || r.status || '').toUpperCase() === 'PENDING').length;
    const btn = (id, label) => {
      const active = cState.tab === id;
      return `<button type="button" data-ctab="${id}"
        style="padding:8px 14px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;
        border:1px solid ${active ? '#0f766e' : '#cbd5e1'};
        background:${active ? '#0f766e' : '#fff'};color:${active ? '#fff' : '#334155'};">${label}</button>`;
    };

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <h2 style="margin:0;font-size:20px;color:#0f172a;">Customers & KYC</h2>
          <div style="font-size:12px;color:#64748b;">Locked Location Hierarchy • Drive Photo/Signature • Auto Age Category</div>
        </div>
        <button type="button" id="cust-refresh-btn"
          style="padding:7px 12px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;font-size:12px;cursor:pointer;">↻ Refresh</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
        ${btn('list', `📋 Customers List (${cState.rows.length})`)}
        ${btn('add', '➕ Add Customer')}
        ${isAdminRole() ? btn('approve', `✅ Approve Pending (${pendingCount})`) : ''}
      </div>
      <div id="cust-tab-body"></div>`;

    root.querySelectorAll('[data-ctab]').forEach(b => {
      b.onclick = () => { cState.tab = b.dataset.ctab; renderBody(root); };
    });
    root.querySelector('#cust-refresh-btn').onclick = async () => {
      await fetchCustomers(true);
      if (window.kt7LocPicker) await window.kt7LocPicker.loadLocations(true);
      renderHeader(root);
      renderBody(root);
    };
  }

  function renderList(body) {
    const q = cState.search.trim().toLowerCase();
    const filtered = cState.rows.filter(r => {
      if (!q) return true;
      return [
        r.Customer_ID || r.customer_id,
        r.Full_Name || r.full_name || r.Name,
        r.Mobile || r.mobile,
        r.District || r.district,
        r.Taluk || r.taluk,
        r.Panchayath_City || r.panchayath_city,
        r.Village_Ward || r.village_ward
      ].some(x => String(x || '').toLowerCase().includes(q));
    });

    body.innerHTML = `
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;">
        <input id="cust-search" type="text" value="${esc(cState.search)}"
          placeholder="Search ID, Name, Mobile, Village, Panchayath, Taluk..."
          style="width:100%;max-width:440px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:12px;box-sizing:border-box;">
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:#f8fafc;text-align:left;color:#475569;">
                <th style="padding:9px;border-bottom:1px solid #e2e8f0;">ID / Name</th>
                <th style="padding:9px;border-bottom:1px solid #e2e8f0;">Mobile</th>
                <th style="padding:9px;border-bottom:1px solid #e2e8f0;">Location</th>
                <th style="padding:9px;border-bottom:1px solid #e2e8f0;">Age / Category</th>
                <th style="padding:9px;border-bottom:1px solid #e2e8f0;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(r => {
                const cid = r.Customer_ID || r.customer_id || '';
                const name = r.Full_Name || r.full_name || r.Name || '';
                const mob = r.Mobile || r.mobile || '';
                const loc = [r.Village_Ward || r.village_ward, r.Panchayath_City || r.panchayath_city, r.Taluk || r.taluk, r.District || r.district].filter(Boolean).join(', ');
                const dob = r.DOB || r.dob || '';
                const calc = calcAgeCategory(dob);
                const age = r.Age || r.age || calc.age;
                const cat = r.Category || r.category || calc.category;
                const st = String(r.Status || r.status || 'PENDING').toUpperCase();
                return `<tr data-cid="${esc(cid)}" style="cursor:pointer;border-bottom:1px solid #f1f5f9;">
                  <td style="padding:9px;"><strong>${esc(name)}</strong><div style="font-size:11px;color:#64748b;">${esc(cid)}</div></td>
                  <td style="padding:9px;">${esc(mob)}</td>
                  <td style="padding:9px;">${esc(loc || '-')}</td>
                  <td style="padding:9px;">${age ? esc(age) + ' yrs ' : ''}<span style="padding:2px 7px;border-radius:99px;font-size:11px;font-weight:700;${badgeColor(cat)}">${esc(cat || '-')}</span></td>
                  <td style="padding:9px;"><span style="padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;background:${st==='ACTIVE'?'#dcfce7':'#fef3c7'};color:${st==='ACTIVE'?'#166534':'#92400e'};">${esc(st)}</span></td>
                </tr>`;
              }).join('') : `<tr><td colspan="5" style="padding:20px;text-align:center;color:#64748b;">No customers found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    const si = body.querySelector('#cust-search');
    si.oninput = (e) => {
      cState.search = e.target.value;
      renderList(body);
      const again = body.querySelector('#cust-search');
      if (again) { again.focus(); again.setSelectionRange(cState.search.length, cState.search.length); }
    };

    body.querySelectorAll('tr[data-cid]').forEach(tr => {
      tr.onclick = () => {
        const rec = cState.rows.find(x => (x.Customer_ID || x.customer_id) === tr.dataset.cid);
        if (rec) openProfileModal(rec);
      };
    });
  }

  async function renderAddForm(body, root) {
    const inpStyle = 'width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box;font-size:13px;';
    const lblStyle = 'display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;';

    body.innerHTML = `
      <form id="cust-add-form" style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;">
        <div style="font-size:14px;font-weight:700;color:#0f766e;margin-bottom:12px;">NEW CUSTOMER REGISTRATION (SUBMITS AS PENDING)</div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px;">
          <div><label style="${lblStyle}">Full Name *</label><input name="full_name" required style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Mobile *</label><input name="mobile" required maxlength="10" pattern="\\d{10}" style="${inpStyle}"></div>
          <div>
            <label style="${lblStyle}">DOB (DD/MM/YYYY) *</label>
            <input name="dob" id="c-dob" required placeholder="DD/MM/YYYY" style="${inpStyle}">
            <div id="c-age-preview" style="font-size:11px;margin-top:4px;color:#475569;"></div>
          </div>
          <div>
            <label style="${lblStyle}">Gender</label>
            <select name="gender" style="${inpStyle}">
              <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:12px;margin-bottom:14px;">
          <div style="font-size:12px;font-weight:700;color:#0f766e;margin-bottom:8px;">📍 LOCKED LOCATION (NO MANUAL SPELLING ERRORS)</div>
          <div id="cust-loc-mount"></div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px;">
          <div><label style="${lblStyle}">Address Line / House No.</label><input name="address_line" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">PIN Code</label><input name="pin_code" maxlength="6" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Aadhaar No.</label><input name="aadhaar" maxlength="12" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">PAN No.</label><input name="pan" maxlength="10" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Nominee Name</label><input name="nominee_name" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Nominee Relation</label><input name="nominee_relation" style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Photo (Drive Share URL)</label><input name="photo_url" placeholder="https://drive.google.com/..." style="${inpStyle}"></div>
          <div><label style="${lblStyle}">Signature (Drive Share URL)</label><input name="signature_url" placeholder="https://drive.google.com/..." style="${inpStyle}"></div>
        </div>

        <div id="cust-add-msg" style="font-size:13px;margin-bottom:10px;"></div>
        <button type="submit" id="cust-save-btn"
          style="padding:10px 20px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer;">Submit Customer (PENDING)</button>
      </form>`;

    // Mount locked cascading dropdowns
    if (window.kt7LocPicker) {
      cState.pickerAdd = await window.kt7LocPicker.mount('#cust-loc-mount', {
        prefix: 'c_add_loc',
        required: true,
        allowQuickAdd: true
      });
    } else {
      body.querySelector('#cust-loc-mount').innerHTML =
        `<div style="color:#b91c1c;font-size:12px;">locations-ui.js is not loaded in app.html yet.</div>`;
    }

    const dobEl = body.querySelector('#c-dob');
    const agePrev = body.querySelector('#c-age-preview');
    dobEl.oninput = () => {
      const c = calcAgeCategory(dobEl.value);
      agePrev.innerHTML = c.age !== ''
        ? `Age: <b>${c.age} yrs</b> • <span style="padding:1px 6px;border-radius:99px;font-weight:700;${badgeColor(c.category)}">${esc(c.category)}</span>`
        : '';
    };

    const form = body.querySelector('#cust-add-form');
    const btn = body.querySelector('#cust-save-btn');
    const msg = body.querySelector('#cust-add-msg');

    form.onsubmit = async (e) => {
      e.preventDefault();
      const loc = cState.pickerAdd ? cState.pickerAdd.getValues() : {};
      if (!loc.district || !loc.taluk || !loc.panchayath_city || !loc.village_ward) {
        msg.style.color = '#b91c1c';
        msg.textContent = 'Please select District, Taluk, Panchayath/City & Village/Ward from dropdown.';
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Saving...';
      msg.textContent = '';

      try {
        const fd = new FormData(form);
        const calc = calcAgeCategory(fd.get('dob'));
        const payload = {
          full_name: String(fd.get('full_name') || '').trim(),
          mobile: String(fd.get('mobile') || '').trim(),
          dob: String(fd.get('dob') || '').trim(),
          age: calc.age,
          category: calc.category,
          gender: fd.get('gender') || '',
          district: loc.district,
          taluk: loc.taluk,
          panchayath_city: loc.panchayath_city,
          village_ward: loc.village_ward,
          address_line: String(fd.get('address_line') || '').trim(),
          pin_code: String(fd.get('pin_code') || '').trim(),
          aadhaar: String(fd.get('aadhaar') || '').trim(),
          pan: String(fd.get('pan') || '').trim().toUpperCase(),
          nominee_name: String(fd.get('nominee_name') || '').trim(),
          nominee_relation: String(fd.get('nominee_relation') || '').trim(),
          photo_url: String(fd.get('photo_url') || '').trim(),
          signature_url: String(fd.get('signature_url') || '').trim()
        };

        const res = await window.kt7Api('saveCustomerV7', payload);
        if (res && res.ok === false) throw new Error(res.message || res.error || 'Save failed');

        if (window.kt7MarkDirty) {
          window.kt7MarkDirty('customers');
          window.kt7MarkDirty('dashboard');
        }
        await fetchCustomers(true);
        cState.tab = 'list';
        renderHeader(root);
        renderBody(root);
      } catch (err) {
        msg.style.color = '#b91c1c';
        msg.textContent = err.message || String(err);
        btn.disabled = false;
        btn.textContent = 'Submit Customer (PENDING)';
      }
    };
  }

  function renderApprove(body, root) {
    const pending = cState.rows.filter(r => String(r.Status || r.status || '').toUpperCase() === 'PENDING');
    if (!pending.length) {
      body.innerHTML = `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;color:#64748b;">No pending customers.</div>`;
      return;
    }

    body.innerHTML = pending.map(r => {
      const cid = r.Customer_ID || r.customer_id;
      const loc = [r.Village_Ward || r.village_ward, r.Panchayath_City || r.panchayath_city, r.Taluk || r.taluk, r.District || r.district].filter(Boolean).join(', ');
      return `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <strong>${esc(r.Full_Name || r.full_name)} (${esc(cid)})</strong> • ${esc(r.Mobile || r.mobile)}
          <div style="font-size:12px;color:#64748b;">${esc(loc)} • ${esc(r.Category || r.category || '')}</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" data-act="ACTIVE" data-cid="${esc(cid)}" style="padding:7px 14px;border:none;border-radius:8px;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">Approve</button>
          <button type="button" data-act="REJECTED" data-cid="${esc(cid)}" style="padding:7px 14px;border:none;border-radius:8px;background:#dc2626;color:#fff;font-weight:700;cursor:pointer;">Reject</button>
        </div>
      </div>`;
    }).join('');

    body.querySelectorAll('button[data-cid]').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          await window.kt7Api('approveCustomerV7', {
            customer_id: btn.dataset.cid,
            status: btn.dataset.act
          });
          if (window.kt7MarkDirty) {
            window.kt7MarkDirty('customers');
            window.kt7MarkDirty('dashboard');
          }
          await fetchCustomers(true);
          renderHeader(root);
          renderBody(root);
        } catch (err) {
          alert(err.message || String(err));
          btn.disabled = false;
        }
      };
    });
  }

  async function openProfileModal(r) {
    const old = document.getElementById('kt7-cust-modal');
    if (old) old.remove();

    const cid = r.Customer_ID || r.customer_id || '';
    const photo = toDriveThumb(r.Photo_URL || r.photo_url || '');
    const sig = toDriveThumb(r.Signature_URL || r.signature_url || '');
    const locStr = [r.Village_Ward || r.village_ward, r.Panchayath_City || r.panchayath_city, r.Taluk || r.taluk, r.District || r.district].filter(Boolean).join(', ');

    const modal = document.createElement('div');
    modal.id = 'kt7-cust-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9998;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:14px;max-width:660px;width:100%;max-height:90vh;overflow:auto;padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${photo ? `<img src="${esc(photo)}" style="width:58px;height:58px;border-radius:50%;object-fit:cover;border:2px solid #0f766e;">` : ''}
            <div>
              <h3 style="margin:0;">${esc(r.Full_Name || r.full_name)} <span style="font-size:12px;color:#64748b;">(${esc(cid)})</span></h3>
              <div style="font-size:12px;color:#64748b;">${esc(r.Mobile || r.mobile)} • ${esc(locStr)}</div>
            </div>
          </div>
          <button type="button" id="cm-close" style="border:none;background:#f1f5f9;border-radius:8px;padding:6px 10px;cursor:pointer;">✕</button>
        </div>
        ${sig ? `<div style="margin-bottom:12px;"><div style="font-size:11px;color:#64748b;">Signature</div><img src="${esc(sig)}" style="max-height:56px;border:1px solid #e2e8f0;border-radius:6px;padding:2px;"></div>` : ''}
        ${isAdminRole() ? `
          <div style="border-top:1px solid #e2e8f0;padding-top:12px;">
            <div style="font-size:12px;font-weight:700;color:#0f766e;margin-bottom:8px;">UPDATE LOCATION / CONTACT (ADMIN)</div>
            <div id="cm-loc-mount" style="margin-bottom:10px;"></div>
            <div style="display:flex;gap:8px;justify-content:flex-end;">
              <button type="button" id="cm-save-loc" style="padding:8px 16px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer;">Save Updated Location</button>
            </div>
          </div>` : ''}
      </div>`;
    document.body.appendChild(modal);

    modal.querySelector('#cm-close').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    if (isAdminRole() && window.kt7LocPicker) {
      cState.pickerEdit = await window.kt7LocPicker.mount(modal.querySelector('#cm-loc-mount'), {
        prefix: 'c_edit_loc',
        required: true,
        allowQuickAdd: true,
        values: {
          district: r.District || r.district || '',
          taluk: r.Taluk || r.taluk || '',
          panchayath_city: r.Panchayath_City || r.panchayath_city || '',
          village_ward: r.Village_Ward || r.village_ward || ''
        }
      });

      const sBtn = modal.querySelector('#cm-save-loc');
      sBtn.onclick = async () => {
        const loc = cState.pickerEdit.getValues();
        sBtn.disabled = true;
        sBtn.textContent = 'Saving...';
        try {
          await window.kt7Api('updateCustomerV7', {
            customer_id: cid,
            district: loc.district,
            taluk: loc.taluk,
            panchayath_city: loc.panchayath_city,
            village_ward: loc.village_ward
          });
          if (window.kt7MarkDirty) window.kt7MarkDirty('customers');
          await fetchCustomers(true);
          modal.remove();
          const root = document.getElementById('view-container') || document.querySelector('#main-content');
          if (root) { renderHeader(root); renderBody(root); }
        } catch (err) {
          alert(err.message || String(err));
          sBtn.disabled = false;
          sBtn.textContent = 'Save Updated Location';
        }
      };
    }
  }

  function renderBody(root) {
    const body = root.querySelector('#cust-tab-body');
    if (!body) return;
    if (cState.tab === 'add') renderAddForm(body, root);
    else if (cState.tab === 'approve') renderApprove(body, root);
    else renderList(body);
  }

  window.kt7RenderCustomers = async function (container, subTab) {
    const root = typeof container === 'string' ? document.querySelector(container) : container;
    if (!root) return;
    if (subTab) cState.tab = subTab;
    root.innerHTML = `<div style="padding:20px;color:#64748b;">Loading Customers...</div>`;
    await fetchCustomers(false);
    renderHeader(root);
    renderBody(root);
  };
})();
