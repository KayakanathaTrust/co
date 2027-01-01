/* =========================================================================
 * Sahakara ERP v7.0 — Official Karnataka 31 Districts Seed (locations-ka.js)
 * Zero free-text spelling errors ("Ballari" stays "Ballari" everywhere!)
 * ========================================================================= */
window.KT7_KA_DISTRICTS = [
  'Bagalkote', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban',
  'Bidar', 'Chamarajanagara', 'Chikkaballapura', 'Chikkamagaluru', 'Chitradurga',
  'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri',
  'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur',
  'Ramanagara', 'Shivamogga', 'Tumakuru', 'Udupi', 'Uttara Kannada',
  'Vijayanagara', 'Vijayapura', 'Yadgir'
];

window.KT7_KA_TALUKS_SEED = {
  'Ballari': ['Ballari', 'Kampli', 'Kurugodu', 'Sandur', 'Siruguppa'],
  'Vijayanagara': ['Hagaribommanahalli', 'Harapanahalli', 'Hoovina Hadagali', 'Hosapete', 'Kotturu', 'Kudligi'],
  'Koppal': ['Gangavathi', 'Kanakagiri', 'Karatagi', 'Koppal', 'Kukanoor', 'Kushtagi', 'Yelburga'],
  'Davanagere': ['Channagiri', 'Davanagere', 'Harihara', 'Honnali', 'Jagalur', 'Nyamathi'],
  'Raichur': ['Devadurga', 'Lingasugur', 'Manvi', 'Maski', 'Raichur', 'Sindhanur', 'Sirwar'],
  'Gadag': ['Gadag', 'Gajendragad', 'Laxmeshwar', 'Mundargi', 'Nargund', 'Ron', 'Shirhatti']
};

/* Smart merged helper: Official seed + Society's Location_Masters Sheet */
window.kt7LocOptions = function (level, customList, state, district, taluk, panch) {
  const seen = new Set();
  const out = [];
  const add = (v) => {
    const clean = String(v || '').trim();
    if (!clean) return;
    const k = clean.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(clean);
  };

  if (level === 'DISTRICT') {
    window.KT7_KA_DISTRICTS.forEach(add);
  } else if (level === 'TALUK' && district && window.KT7_KA_TALUKS_SEED[district]) {
    window.KT7_KA_TALUKS_SEED[district].forEach(add);
  }

  (customList || []).forEach((r) => {
    if (String(r.Status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return;
    if (String(r.Level || '').toUpperCase() !== level) return;
    if (level === 'TALUK' && district && String(r.District || '').toLowerCase() !== district.toLowerCase()) return;
    if (level === 'PANCHAYATH' && (String(r.District || '').toLowerCase() !== String(district || '').toLowerCase() || String(r.Taluk || '').toLowerCase() !== String(taluk || '').toLowerCase())) return;
    if (level === 'VILLAGE' && (String(r.Taluk || '').toLowerCase() !== String(taluk || '').toLowerCase() || String(r.Panchayath_City || '').toLowerCase() !== String(panch || '').toLowerCase())) return;
    add(r.Name);
  });

  return out.sort((a, b) => a.localeCompare(b));
};
