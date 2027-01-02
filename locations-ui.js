/* =========================================================
 * Sahakara ERP v7.0 — Shared Location Picker & Master UI
 * File: locations-ui.js
 * Zero free-text spelling errors:
 *   District -> Taluk -> Panchayath / City -> Village / Ward
 * Role-based quick add:
 *   DISTRICT   : Super / State Admin
 *   TALUK      : District Admin+
 *   PANCHAYATH : Taluk Manager+
 *   VILLAGE    : Pigmy Agent+
 * ========================================================= */
(function () {
  const KA_31_DISTRICTS = [
    'Bagalkot','Ballari','Belagavi','Bengaluru Rural','Bengaluru Urban',
    'Bidar','Chamarajanagar','Chikkaballapur','Chikkamagaluru','Chitradurga',
    'Dakshina Kannada','Davanagere','Dharwad','Gadag','Hassan','Haveri',
    'Kalaburagi','Kodagu','Kolar','Koppal','Mandya','Mysuru','Raichur',
    'Ramanagara','Shivamogga','Tumakuru','Udupi','Uttara Kannada',
    'Vijayanagara','Vijayapura','Yadgir'
  ];

  const state = {
    loaded: false,
    loading: null,
    rows: [],        // Normalized Location_Masters rows
    role: ''
  };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function norm(v) {
    return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function uniqSorted(arr) {
    const map = new Map();
    arr.forEach(item => {
      const clean = String(item || '').trim().replace(/\s+/g, ' ');
      if (!clean) return;
      const k = norm(clean);
      if (!map.has(k)) map.set(k, clean);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }

  function getUserRole() {
    const u = window.kt7User || window.KT7_USER || window.currentUser || {};
    return String(u.role || u.Role || state.role || '').toUpperCase().trim();
  }

  function canAddLevel(level) {
    const r = getUserRole();
    const superSet = ['SUPER_ADMIN', 'STATE_ADMIN', 'ADMIN'];
    const distSet = [...superSet, 'DISTRICT_ADMIN'];
    const talukSet = [...distSet, 'TALUK_MANAGER', 'MANAGER', 'PRESIDENT', 'SECRETARY'];
    const villageSet = [...talukSet, 'PIGMY_AGENT', 'AGENT', 'COLLECTOR', 'STAFF'];

    if (!r) return true; // backend still strictly enforces RBAC
    if (level === 'DISTRICT') return superSet.includes(r);
    if (level === 'TALUK') return distSet.includes(r);
    if (level === 'PANCHAYATH') return talukSet.includes(r);
    if (level === 'VILLAGE') return villageSet.includes(r);
    return false;
  }

  function readSeedObject() {
    return window.KT7_KA_LOCATIONS ||
           window.KT_LOCATIONS_KA ||
           window.KARNATAKA_LOCATIONS ||
           window.KT_KA_LOCATIONS ||
           null;
  }

  function getSeedDistricts() {
    const seed = readSeedObject();
    if (seed && typeof seed === 'object') {
      if (Array.isArray(seed.districts)) return seed.districts;
      const keys = Object.keys(seed);
      if (keys.length >= 20) return keys;
    }
    return KA_31_DISTRICTS;
  }

  function getSeedTaluks(district) {
    const seed = readSeedObject();
    if (!seed || !district) return [];
    const dKey = norm(district);
    const map = (seed.taluks && typeof seed.taluks === 'object') ? seed.taluks : seed;
    for (const k of Object.keys(map)) {
      if (norm(k) === dKey && Array.isArray(map[k])) return map[k];
    }
    return [];
  }

  function normalizeRow(r) {
    return {
      district: String(r.district || r.District || '').trim(),
      taluk: String(r.taluk || r.Taluk || '').trim(),
      panchayath: String(r.panchayath || r.panchayath_city || r.Panchayath_City || r.Panchayath || '').trim(),
      village: String(r.village || r.village_ward || r.Village_Ward || r.Village || '').trim(),
      level: String(r.level || r.Level || '').toUpperCase().trim(),
      status: String(r.status || r.Status || 'ACTIVE').toUpperCase().trim()
    };
  }

  async function loadLocations(force) {
    if (state.loaded && !force) return state.rows;
    if (state.loading && !force) return state.loading;

    state.loading = (async () => {
      try {
        const res = await window.kt7Api('getLocationsBundleV7', {});
        const list = res.locations || res.rows || res.data || [];
        state.rows = Array.isArray(list) ? list.map(normalizeRow).filter(r => r.status !== 'INACTIVE') : [];
        if (res.role) state.role = res.role;
        state.loaded = true;
      } catch (err) {
        console.warn('Locations fetch fallback to Karnataka seed:', err);
        state.loaded = true;
      } finally {
        state.loading = null;
      }
      return state.rows;
    })();

    return state.loading;
  }

  function getDistricts() {
    return uniqSorted([
      ...getSeedDistricts(),
      ...state.rows.map(r => r.district)
    ]);
  }

  function getTaluks(district) {
    if (!district) return [];
    const dk = norm(district);
    return uniqSorted([
      ...getSeedTaluks(district),
      ...state.rows.filter(r => norm(r.district) === dk).map(r => r.taluk)
    ]);
  }

  function getPanchayaths(district, taluk) {
    if (!district || !taluk) return [];
    const dk = norm(district), tk = norm(taluk);
    return uniqSorted(
      state.rows
        .filter(r => norm(r.district) === dk && norm(r.taluk) === tk)
        .map(r => r.panchayath)
    );
  }

  function getVillages(district, taluk, panchayath) {
    if (!district || !taluk || !panchayath) return [];
    const dk = norm(district), tk = norm(taluk), pk = norm(panchayath);
    return uniqSorted(
      state.rows
        .filter(r => norm(r.district) === dk && norm(r.taluk) === tk && norm(r.panchayath) === pk)
        .map(r => r.village)
    );
  }

  function fillSelect(sel, items, selected, placeholder) {
    const sk = norm(selected);
    const opts = [`<option value="">${esc(placeholder)}</option>`];
    items.forEach(item => {
      const hit = sk && norm(item) === sk ? ' selected' : '';
      opts.push(`<option value="${esc(item)}"${hit}>${esc(item)}</option>`);
    });
    sel.innerHTML = opts.join('');
    if (selected && !items.some(i => norm(i) === sk)) {
      // Preserve historical record value visibly without turning into free-text
      const opt = document.createElement('option');
      opt.value = selected;
      opt.textContent = selected + ' (existing)';
      opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function showQuickAddModal(level, parent, onSaved) {
    const old = document.getElementById('kt7-loc-modal');
    if (old) old.remove();

    const labels = {
      DISTRICT: 'New District',
      TALUK: `New Taluk under ${parent.district}`,
      PANCHAYATH: `New Panchayath / City under ${parent.taluk}`,
      VILLAGE: `New Village / Ward under ${parent.panchayath}`
    };

    const modal = document.createElement('div');
    modal.id = 'kt7-loc-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:420px;width:100%;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.25);">
        <h3 style="margin:0 0 6px;font-size:16px;color:#0f172a;">+ Add ${esc(labels[level] || level)}</h3>
        <div style="font-size:12px;color:#64748b;margin-bottom:12px;">
          Spelling lock enabled — duplicates (e.g., Bellari/Ballari) are blocked by backend.
        </div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Standard Name *</label>
        <input id="kt7-loc-new-name" type="text" placeholder="Enter exact standard name"
          style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">
        <div id="kt7-loc-err" style="color:#b91c1c;font-size:12px;margin-top:8px;min-height:16px;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
          <button type="button" id="kt7-loc-cancel"
            style="padding:8px 14px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer;">Cancel</button>
          <button type="button" id="kt7-loc-save"
            style="padding:8px 16px;border:none;background:#0f766e;color:#fff;font-weight:600;border-radius:8px;cursor:pointer;">Save Location</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const inp = modal.querySelector('#kt7-loc-new-name');
    const errEl = modal.querySelector('#kt7-loc-err');
    const saveBtn = modal.querySelector('#kt7-loc-save');
    inp.focus();

    modal.querySelector('#kt7-loc-cancel').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    saveBtn.onclick = async () => {
      const name = inp.value.trim().replace(/\s+/g, ' ');
      if (!name) { errEl.textContent = 'Please enter a valid name.'; return; }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
      errEl.textContent = '';

      try {
        const payload = {
          level,
          name,
          district: level === 'DISTRICT' ? name : parent.district,
          taluk: level === 'TALUK' ? name : (parent.taluk || ''),
          panchayath_city: level === 'PANCHAYATH' ? name : (parent.panchayath || ''),
          village_ward: level === 'VILLAGE' ? name : ''
        };
        const res = await window.kt7Api('saveLocationV7', payload);
        if (res && res.ok === false) throw new Error(res.message || res.error || 'Could not save location');

        // Optimistic update + refresh cache
        state.rows.push(normalizeRow(payload));
        if (window.kt7MarkDirty) window.kt7MarkDirty('locations');
        modal.remove();
        onSaved(name);
      } catch (err) {
        errEl.textContent = err.message || String(err);
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Location';
      }
    };
  }

  /**
   * Mount 4 locked cascading dropdowns into any container element.
   * Returns controller { getValues(), setValues(v), reset(), refresh() }
   */
  async function mount(container, opts = {}) {
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;

    const p = opts.prefix || ('loc_' + Math.random().toString(36).slice(2, 7));
    const req = opts.required !== false;
    const allowAdd = opts.allowQuickAdd !== false;
    const vals = opts.values || {};
    const star = req ? ' *' : '';

    const addBtnStyle = 'border:1px solid #0f766e;background:#f0fdfa;color:#0f766e;border-radius:6px;padding:0 9px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;';
    const selectStyle = 'width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font-size:13px;';
    const labelStyle = 'display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:4px;';

    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
        <div>
          <label style="${labelStyle}">District${star}</label>
          <div style="display:flex;gap:6px;">
            <select id="${p}_dist" ${req ? 'required' : ''} style="${selectStyle}"></select>
            ${allowAdd && canAddLevel('DISTRICT') ? `<button type="button" id="${p}_add_dist" title="Add District" style="${addBtnStyle}">+</button>` : ''}
          </div>
        </div>
        <div>
          <label style="${labelStyle}">Taluk${star}</label>
          <div style="display:flex;gap:6px;">
            <select id="${p}_taluk" ${req ? 'required' : ''} style="${selectStyle}" disabled></select>
            ${allowAdd && canAddLevel('TALUK') ? `<button type="button" id="${p}_add_taluk" title="Add Taluk" style="${addBtnStyle}">+</button>` : ''}
          </div>
        </div>
        <div>
          <label style="${labelStyle}">Panchayath / City${star}</label>
          <div style="display:flex;gap:6px;">
            <select id="${p}_panch" ${req ? 'required' : ''} style="${selectStyle}" disabled></select>
            ${allowAdd && canAddLevel('PANCHAYATH') ? `<button type="button" id="${p}_add_panch" title="Add Panchayath/City" style="${addBtnStyle}">+</button>` : ''}
          </div>
        </div>
        <div>
          <label style="${labelStyle}">Village / Ward${star}</label>
          <div style="display:flex;gap:6px;">
            <select id="${p}_vill" ${req ? 'required' : ''} style="${selectStyle}" disabled></select>
            ${allowAdd && canAddLevel('VILLAGE') ? `<button type="button" id="${p}_add_vill" title="Add Village/Ward" style="${addBtnStyle}">+</button>` : ''}
          </div>
        </div>
      </div>`;

    const selD = el.querySelector(`#${p}_dist`);
    const selT = el.querySelector(`#${p}_taluk`);
    const selP = el.querySelector(`#${p}_panch`);
    const selV = el.querySelector(`#${p}_vill`);

    const notify = () => {
      if (typeof opts.onChange === 'function') opts.onChange(getValues());
    };

    const getValues = () => ({
      district: selD.value.trim(),
      taluk: selT.value.trim(),
      panchayath_city: selP.value.trim(),
      village_ward: selV.value.trim()
    });

    function syncDistricts(targetD, targetT, targetP, targetV) {
      fillSelect(selD, getDistricts(), targetD || '', '-- Select District --');
      syncTaluks(targetT, targetP, targetV);
    }

    function syncTaluks(targetT, targetP, targetV) {
      const d = selD.value;
      selT.disabled = !d;
      fillSelect(selT, getTaluks(d), targetT || '', d ? '-- Select Taluk --' : 'Select District first');
      syncPanchayaths(targetP, targetV);
    }

    function syncPanchayaths(targetP, targetV) {
      const d = selD.value, t = selT.value;
      selP.disabled = !(d && t);
      fillSelect(selP, getPanchayaths(d, t), targetP || '', t ? '-- Select Panchayath/City --' : 'Select Taluk first');
      syncVillages(targetV);
    }

    function syncVillages(targetV) {
      const d = selD.value, t = selT.value, pa = selP.value;
      selV.disabled = !(d && t && pa);
      fillSelect(selV, getVillages(d, t, pa), targetV || '', pa ? '-- Select Village/Ward --' : 'Select Panchayath first');
    }

    selD.onchange = () => { syncTaluks('', '', ''); notify(); };
    selT.onchange = () => { syncPanchayaths('', ''); notify(); };
    selP.onchange = () => { syncVillages(''); notify(); };
    selV.onchange = () => notify();

    const bindAdd = (id, level) => {
      const btn = el.querySelector(`#${p}_add_${id}`);
      if (!btn) return;
      btn.onclick = () => {
        const cur = getValues();
        if (level === 'TALUK' && !cur.district) return alert('Select District first.');
        if (level === 'PANCHAYATH' && (!cur.district || !cur.taluk)) return alert('Select District & Taluk first.');
        if (level === 'VILLAGE' && (!cur.district || !cur.taluk || !cur.panchayath_city)) return alert('Select District, Taluk & Panchayath first.');
        showQuickAddModal(level, {
          district: cur.district,
          taluk: cur.taluk,
          panchayath: cur.panchayath_city
        }, (addedName) => {
          if (level === 'DISTRICT') syncDistricts(addedName, '', '', '');
          if (level === 'TALUK') syncTaluks(addedName, '', '');
          if (level === 'PANCHAYATH') syncPanchayaths(addedName, '');
          if (level === 'VILLAGE') syncVillages(addedName);
          notify();
        });
      };
    };

    bindAdd('dist', 'DISTRICT');
    bindAdd('taluk', 'TALUK');
    bindAdd('panch', 'PANCHAYATH');
    bindAdd('vill', 'VILLAGE');

    // Immediate seed render (0ms), then merge live Location_Masters
    syncDistricts(vals.district, vals.taluk, vals.panchayath_city, vals.village_ward);
    await loadLocations(false);
    const cur = getValues();
    syncDistricts(
      cur.district || vals.district,
      cur.taluk || vals.taluk,
      cur.panchayath_city || vals.panchayath_city,
      cur.village_ward || vals.village_ward
    );

    return {
      getValues,
      setValues(v = {}) {
        syncDistricts(v.district || '', v.taluk || '', v.panchayath_city || v.panchayath || '', v.village_ward || v.village || '');
      },
      reset() {
        syncDistricts('', '', '', '');
      },
      async refresh() {
        await loadLocations(true);
        const c = getValues();
        syncDistricts(c.district, c.taluk, c.panchayath_city, c.village_ward);
      }
    };
  }

  window.kt7LocPicker = {
    loadLocations,
    getDistricts,
    getTaluks,
    getPanchayaths,
    getVillages,
    mount,
    canAddLevel
  };
})();
