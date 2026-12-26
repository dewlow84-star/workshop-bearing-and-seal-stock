import {
  BEARING_TYPES,
  SEAL_TYPES,
  classifyBearingCode,
  classifySealCode,
  getBearingTypeMeta,
  getSealTypeMeta,
  getTypeMeta
} from './bearing-classifier.js';

/* =====================================================================
   OPSIONAL: HARDCODE KONFIGURASI CLOUD BERSAMA UNTUK NETLIFY DROP STATIS
   Jika Anda deploy folder lengkap via GitHub / Netlify CLI, biarkan kosong
   karena Netlify Blobs (/api/inventory) akan aktif OTOMATIS.
   ===================================================================== */
const CLOUD_CONFIG = {
  jsonbinId: '',   // Contoh: '67abc1234567890def123456'
  jsonbinKey: ''   // Contoh: '$2a$10$xxxxxxxxxxxxxxxxxxxxx'
};

// LocalStorage Keys
const LS_STATE_KEY = 'workshop_bos_state_v2';
const LS_SYNC_CFG_KEY = 'workshop_bos_sync_cfg_v2';

// Helper dates
function getTodayStr() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().split('T')[0];
}

const todayStr = getTodayStr();
const currentMonthStr = todayStr.slice(0, 7);

// Data Contoh Awal (SEMUA BISA DIEDIT & DIHAPUS PERMANEN!)
const DEFAULT_ITEMS = [
  {
    id: 'item-default-6310',
    category: 'bearing',
    subType: 'deep-groove-ball',
    brand: 'FAG',
    code: '6310',
    qty: 2,
    minQty: 2,
    location: 'Rak A1',
    note: 'Data contoh awal — dapat diedit atau dihapus'
  },
  {
    id: 'item-default-6207',
    category: 'bearing',
    subType: 'deep-groove-ball',
    brand: 'SKF',
    code: '6207-2RS',
    qty: 6,
    minQty: 2,
    location: 'Rak A1',
    note: 'Deep Groove Ball Bearing (bore 35 mm)'
  },
  {
    id: 'item-default-22212',
    category: 'bearing',
    subType: 'spherical-roller',
    brand: 'NSK',
    code: '22212 E',
    qty: 3,
    minQty: 1,
    location: 'Rak A2',
    note: 'Spherical Roller Bearing (bore 60 mm)'
  },
  {
    id: 'item-default-30205',
    category: 'bearing',
    subType: 'tapered-roller',
    brand: 'KOYO',
    code: '30205',
    qty: 4,
    minQty: 2,
    location: 'Rak A3',
    note: 'Tapered Roller Bearing (bore 25 mm)'
  },
  {
    id: 'item-default-seal-tc',
    category: 'seal',
    subType: 'tc-seal',
    brand: 'TC',
    code: '70-100-12',
    qty: 5,
    minQty: 2,
    location: 'Rak B1',
    note: 'Data contoh awal — dapat diedit atau dihapus'
  }
];

const DEFAULT_HISTORY = [
  {
    id: 'hist-init-1',
    date: todayStr,
    month: currentMonthStr,
    type: 'IN',
    category: 'bearing',
    subType: 'deep-groove-ball',
    brand: 'FAG',
    code: '6310',
    qty: 2,
    balanceAfter: 2,
    usedWhere: 'Stok Awal Gudang',
    position: '-',
    pic: 'Admin',
    note: 'Stok awal inventaris workshop',
    createdAt: Date.now() - 5000
  },
  {
    id: 'hist-init-2',
    date: todayStr,
    month: currentMonthStr,
    type: 'IN',
    category: 'bearing',
    subType: 'deep-groove-ball',
    brand: 'SKF',
    code: '6207-2RS',
    qty: 6,
    balanceAfter: 6,
    usedWhere: 'Stok Awal Gudang',
    position: '-',
    pic: 'Admin',
    note: 'Penerimaan awal motor spare part',
    createdAt: Date.now() - 4000
  },
  {
    id: 'hist-init-3',
    date: todayStr,
    month: currentMonthStr,
    type: 'IN',
    category: 'seal',
    subType: 'tc-seal',
    brand: 'TC',
    code: '70-100-12',
    qty: 5,
    balanceAfter: 5,
    usedWhere: 'Stok Awal Gudang',
    position: '-',
    pic: 'Admin',
    note: 'Stok awal oil seal workshop',
    createdAt: Date.now() - 3000
  }
];

// Application State
let items = [];
let historyLog = [];
let stateUpdatedAt = 0;

// UI Filter States
let selectedBearingType = 'all';
let selectedSealType = 'all';
let bearingViewMode = 'grouped'; // 'grouped' | 'flat'
let manualTypeOverride = false;

// Sync Engine State
let activeSyncBackend = 'local'; // 'netlify' | 'jsonbin' | 'local'
let pollTimer = null;

/* =====================================================================
   NORMALIZATION & AUTO-CLASSIFICATION HELPERS
   ===================================================================== */
function ensureItemClassified(item) {
  const normalized = {
    id: item.id || ('item-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
    category: item.category === 'seal' ? 'seal' : 'bearing',
    brand: String(item.brand || '').trim().toUpperCase(),
    code: String(item.code || '').trim(),
    qty: Math.max(0, parseInt(item.qty, 10) || 0),
    minQty: item.minQty !== undefined ? Math.max(0, parseInt(item.minQty, 10) || 0) : 2,
    location: String(item.location || '-').trim(),
    note: String(item.note || '').trim(),
    subType: item.subType || ''
  };

  if (!normalized.subType) {
    if (normalized.category === 'bearing') {
      normalized.subType = classifyBearingCode(normalized.code).typeId;
    } else {
      normalized.subType = classifySealCode(normalized.code, normalized.brand).typeId;
    }
  }
  return normalized;
}

function ensureHistoryNormalized(h) {
  const cat = h.category === 'seal' ? 'seal' : 'bearing';
  const subType = h.subType || (cat === 'bearing'
    ? classifyBearingCode(h.code).typeId
    : classifySealCode(h.code, h.brand).typeId);
  const dateVal = h.date || todayStr;
  return {
    id: h.id || ('hist-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
    date: dateVal,
    month: h.month || dateVal.slice(0, 7),
    type: h.type === 'OUT' ? 'OUT' : 'IN',
    category: cat,
    subType,
    brand: String(h.brand || '').trim().toUpperCase(),
    code: String(h.code || '').trim(),
    qty: Math.max(1, parseInt(h.qty, 10) || 1),
    balanceAfter: h.balanceAfter !== undefined ? Number(h.balanceAfter) : 0,
    usedWhere: String(h.usedWhere || h.note || '-').trim(),
    position: String(h.position || '').trim(),
    pic: String(h.pic || '').trim(),
    note: String(h.note || '').trim(),
    createdAt: h.createdAt || Date.now()
  };
}

function sortItemsList(arr) {
  return [...arr].sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    if (a.subType !== b.subType) return a.subType.localeCompare(b.subType);
    return (a.brand + ' ' + a.code).localeCompare(b.brand + ' ' + b.code);
  });
}

function sortHistoryList(arr) {
  return [...arr].sort((a, b) => {
    const dDiff = (b.date || '').localeCompare(a.date || '');
    if (dDiff !== 0) return dDiff;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

/* =====================================================================
   3-TIER SHARED SYNC ENGINE (NETLIFY BLOBS -> JSONBIN -> LOCAL + SNAPSHOT)
   ===================================================================== */
function getSyncCfg() {
  try {
    const raw = localStorage.getItem(LS_SYNC_CFG_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    mode: 'auto',
    jsonbinId: CLOUD_CONFIG.jsonbinId || '',
    jsonbinKey: CLOUD_CONFIG.jsonbinKey || ''
  };
}

function setSyncIndicator(status, label, detail = '') {
  const dot = document.getElementById('sync-dot');
  const txt = document.getElementById('sync-text');
  const footer = document.getElementById('footer-sync-info');
  const settingsDetail = document.getElementById('settings-sync-detail');
  const settingsBanner = document.getElementById('settings-status-banner');

  if (dot) dot.className = `sync-dot ${status}`;
  if (txt) txt.textContent = label;
  if (footer) footer.textContent = detail || `Status: ${label} • Standar ISO 15 / DIN 625 / JIS B 1513`;
  if (settingsDetail) settingsDetail.textContent = detail || label;
  if (settingsBanner) {
    settingsBanner.className = status === 'live'
      ? 'callout-success'
      : status === 'error'
        ? 'callout-warn'
        : 'callout-info';
  }
}

function saveLocalState() {
  try {
    stateUpdatedAt = Date.now();
    localStorage.setItem(LS_STATE_KEY, JSON.stringify({
      seeded: true,
      items,
      history: historyLog,
      updatedAt: stateUpdatedAt
    }));
  } catch (e) {
    console.error('Gagal simpan localStorage:', e);
  }
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(LS_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.seeded) {
      return {
        items: Array.isArray(parsed.items) ? parsed.items.map(ensureItemClassified) : [],
        history: Array.isArray(parsed.history) ? parsed.history.map(ensureHistoryNormalized) : [],
        updatedAt: parsed.updatedAt || 0
      };
    }
  } catch (e) {}
  return null;
}

async function fetchDefaultStockJson() {
  try {
    const res = await fetch('./default-stock.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && Array.isArray(data.items)) {
      return {
        items: data.items.map(ensureItemClassified),
        history: Array.isArray(data.history) ? data.history.map(ensureHistoryNormalized) : []
      };
    }
  } catch (e) {}
  return null;
}

async function initSyncEngine() {
  const cfg = getSyncCfg();
  setSyncIndicator('', 'Menghubungkan...', 'Memeriksa server sinkronisasi bersama...');

  // 1. Try Netlify Blobs serverless API first (if auto)
  if (cfg.mode === 'auto') {
    try {
      const res = await fetch('/api/inventory', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        activeSyncBackend = 'netlify';

        if (data.exists) {
          items = sortItemsList((data.items || []).map(ensureItemClassified));
          historyLog = sortHistoryList((data.history || []).map(ensureHistoryNormalized));
          stateUpdatedAt = data.updatedAt || Date.now();
          saveLocalState();
        } else {
          // First time ever on Netlify Blobs — seed from default-stock.json or DEFAULT_ITEMS
          const snapshot = await fetchDefaultStockJson();
          const localExisting = loadLocalState();
          const initial = snapshot || localExisting || {
            items: DEFAULT_ITEMS,
            history: DEFAULT_HISTORY
          };
          items = sortItemsList(initial.items.map(ensureItemClassified));
          historyLog = sortHistoryList(initial.history.map(ensureHistoryNormalized));
          await persistState(true);
        }

        setSyncIndicator(
          'live',
          'Live Sync (Netlify)',
          'Terhubung ke Netlify Blobs — semua orang melihat & berbagi kondisi stok yang sama persis.'
        );
        startPolling();
        refreshAll();
        return;
      }
    } catch (e) {
      // Static hosting without Netlify Functions — fall through
    }
  }

  // 2. Try JSONBin.io if configured
  const jbId = (cfg.jsonbinId || CLOUD_CONFIG.jsonbinId || '').trim();
  const jbKey = (cfg.jsonbinKey || CLOUD_CONFIG.jsonbinKey || '').trim();
  if ((cfg.mode === 'jsonbin' || cfg.mode === 'auto') && jbId && jbKey) {
    const ok = await pullFromJsonBin(jbId, jbKey, true);
    if (ok) {
      activeSyncBackend = 'jsonbin';
      setSyncIndicator(
        'live',
        'Live Sync (Cloud)',
        `Terhubung ke JSONBin (${jbId.slice(0, 8)}...) — stok tersinkron ke semua pengunjung.`
      );
      startPolling();
      refreshAll();
      return;
    }
  }

  // 3. Local Fallback (+ optional ./default-stock.json baseline on first open)
  activeSyncBackend = 'local';
  stopPolling();
  const local = loadLocalState();
  if (local) {
    items = sortItemsList(local.items);
    historyLog = sortHistoryList(local.history);
    stateUpdatedAt = local.updatedAt;
  } else {
    const snapshot = await fetchDefaultStockJson();
    if (snapshot) {
      items = sortItemsList(snapshot.items);
      historyLog = sortHistoryList(snapshot.history);
      saveLocalState();
      setSyncIndicator(
        'local',
        'Snapshot Default',
        'Memuat data dari default-stock.json. Untuk sinkronisasi perubahan real-time lintas HP/PC, aktifkan Netlify Blobs atau JSONBin di Pengaturan.'
      );
      refreshAll();
      return;
    }
    items = sortItemsList(DEFAULT_ITEMS.map(ensureItemClassified));
    historyLog = sortHistoryList(DEFAULT_HISTORY.map(ensureHistoryNormalized));
    saveLocalState();
  }

  setSyncIndicator(
    'local',
    'Mode Lokal',
    'Data tersimpan di browser ini. Agar semua orang melihat stok sama persis secara real-time, deploy folder lengkap (Netlify Blobs) atau isi JSONBin di menu Sync.'
  );
  refreshAll();
}

async function pullFromJsonBin(binId, apiKey, seedIfEmpty = false) {
  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${encodeURIComponent(binId)}/latest`, {
      headers: { 'X-Master-Key': apiKey, 'X-Access-Key': apiKey },
      cache: 'no-store'
    });
    if (!res.ok) return false;
    const json = await res.json();
    const rec = json.record || {};
    if (Array.isArray(rec.items) && Array.isArray(rec.history) && rec.seeded) {
      items = sortItemsList(rec.items.map(ensureItemClassified));
      historyLog = sortHistoryList(rec.history.map(ensureHistoryNormalized));
      stateUpdatedAt = rec.updatedAt || Date.now();
      saveLocalState();
      return true;
    } else if (seedIfEmpty) {
      const local = loadLocalState();
      items = sortItemsList((local?.items || DEFAULT_ITEMS).map(ensureItemClassified));
      historyLog = sortHistoryList((local?.history || DEFAULT_HISTORY).map(ensureHistoryNormalized));
      await pushToJsonBin(binId, apiKey);
      return true;
    }
    return false;
  } catch (e) {
    console.warn('JSONBin pull error:', e);
    return false;
  }
}

async function pushToJsonBin(binId, apiKey) {
  const payload = {
    seeded: true,
    items,
    history: historyLog,
    updatedAt: Date.now()
  };
  const res = await fetch(`https://api.jsonbin.io/v3/b/${encodeURIComponent(binId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': apiKey,
      'X-Access-Key': apiKey
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  stateUpdatedAt = payload.updatedAt;
}

async function persistState(silent = false) {
  items = sortItemsList(items);
  historyLog = sortHistoryList(historyLog);
  saveLocalState();

  const cfg = getSyncCfg();
  if (activeSyncBackend === 'netlify') {
    try {
      const res = await fetch('/api/inventory', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, history: historyLog })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      stateUpdatedAt = data.updatedAt || Date.now();
      setSyncIndicator('live', 'Live Sync (Netlify)', 'Tersinkron ke Netlify Blobs — semua orang melihat kondisi stok terbaru.');
    } catch (err) {
      console.error(err);
      setSyncIndicator('error', 'Gagal Sync', 'Perubahan tersimpan lokal, namun gagal mengirim ke server Netlify.');
      if (!silent) showToast('Tersimpan lokal, tapi gagal sync ke Netlify.', true);
    }
  } else if (activeSyncBackend === 'jsonbin') {
    const jbId = (cfg.jsonbinId || CLOUD_CONFIG.jsonbinId || '').trim();
    const jbKey = (cfg.jsonbinKey || CLOUD_CONFIG.jsonbinKey || '').trim();
    try {
      await pushToJsonBin(jbId, jbKey);
      setSyncIndicator('live', 'Live Sync (Cloud)', 'Tersinkron ke JSONBin — semua orang melihat kondisi stok terbaru.');
    } catch (err) {
      console.error(err);
      setSyncIndicator('error', 'Gagal Sync', 'Perubahan tersimpan lokal, namun gagal mengirim ke JSONBin.');
      if (!silent) showToast('Tersimpan lokal, tapi gagal sync ke JSONBin.', true);
    }
  }
}

async function pollServerForUpdates() {
  if (document.hidden || activeSyncBackend === 'local') return;
  try {
    if (activeSyncBackend === 'netlify') {
      const res = await fetch('/api/inventory', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.exists && (data.updatedAt || 0) > stateUpdatedAt) {
        items = sortItemsList((data.items || []).map(ensureItemClassified));
        historyLog = sortHistoryList((data.history || []).map(ensureHistoryNormalized));
        stateUpdatedAt = data.updatedAt;
        saveLocalState();
        refreshAll();
      }
    } else if (activeSyncBackend === 'jsonbin') {
      const cfg = getSyncCfg();
      const jbId = (cfg.jsonbinId || CLOUD_CONFIG.jsonbinId || '').trim();
      const jbKey = (cfg.jsonbinKey || CLOUD_CONFIG.jsonbinKey || '').trim();
      if (!jbId || !jbKey) return;
      const prevTs = stateUpdatedAt;
      const res = await fetch(`https://api.jsonbin.io/v3/b/${encodeURIComponent(jbId)}/latest`, {
        headers: { 'X-Master-Key': jbKey, 'X-Access-Key': jbKey },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const json = await res.json();
      const rec = json.record || {};
      if (rec.seeded && (rec.updatedAt || 0) > prevTs) {
        items = sortItemsList((rec.items || []).map(ensureItemClassified));
        historyLog = sortHistoryList((rec.history || []).map(ensureHistoryNormalized));
        stateUpdatedAt = rec.updatedAt;
        saveLocalState();
        refreshAll();
      }
    }
  } catch (e) {}
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(pollServerForUpdates, 25000);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

/* =====================================================================
   UI HELPERS: TOAST, NAVIGATION, BADGES
   ===================================================================== */
let toastTimeout = null;
function showToast(msg, isError = false) {
  const box = document.getElementById('toast-box');
  const icon = document.getElementById('toast-icon');
  const text = document.getElementById('toast-message');
  if (!box || !icon || !text) return;

  text.textContent = msg;
  icon.textContent = isError ? '!' : '✓';
  box.className = isError ? 'toast-box error' : 'toast-box';
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => box.classList.add('hidden'), 3400);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function switchTab(tabName) {
  const views = ['home', 'dashboard', 'bearing', 'seal', 'types', 'history'];
  views.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.classList.toggle('hidden', v !== tabName);
  });

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-nav') === tabName);
  });
  document.querySelectorAll('.mob-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-mob-nav') === tabName);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getQtyBadgeHTML(item) {
  const n = Number(item.qty);
  const min = item.minQty !== undefined ? Number(item.minQty) : 2;
  if (n === 0) {
    return `<span class="badge badge-qty-empty">0 ea (Habis)</span>`;
  }
  if (n <= min) {
    return `<span class="badge badge-qty-low">${n} ea (Min ${min})</span>`;
  }
  return `<span class="badge badge-qty-ok">${n} ea</span>`;
}

function getTypeBadgeHTML(category, subType) {
  const meta = getTypeMeta(category, subType);
  return `<span class="badge-type" style="background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border};">${escapeHtml(meta.shortName)}</span>`;
}

function getCategoryBadgeHTML(cat) {
  if (cat === 'bearing') {
    return `<span class="badge badge-bearing">Bearing</span>`;
  }
  return `<span class="badge badge-seal">Oil Seal</span>`;
}

function formatMonthIndo(yyyyMm) {
  if (!yyyyMm || !yyyyMm.includes('-')) return yyyyMm || '-';
  const [y, m] = yyyyMm.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${names[parseInt(m, 10) - 1] || m} ${y}`;
}

/* =====================================================================
   REFRESH & RENDER ALL VIEWS
   ===================================================================== */
function refreshAll() {
  populateDashboardTypeFilter();
  updateDatalists();
  updateSummaryStats();
  renderDashboard();
  renderBearingView();
  renderSealView();
  renderTypesCatalog();
  renderHistory();
}

function updateDatalists() {
  const machines = new Set([
    'Motor Conveyor #1',
    'Motor Conveyor #2',
    'Pompa Air P-101',
    'Pompa Oli P-202',
    'Gearbox Crusher',
    'Blower / Exhaust Fan #1',
    'Compressor C-01',
    'Forklift Unit 01',
    'Mesin Produksi Line A',
    'Mesin Produksi Line B'
  ]);
  const pics = new Set();
  const racks = new Set(['Rak A1', 'Rak A2', 'Rak A3', 'Rak B1', 'Rak B2', 'Rak C1', 'Rak C2']);

  items.forEach(i => {
    if (i.location && i.location !== '-') racks.add(i.location);
  });
  historyLog.forEach(h => {
    if (h.type === 'OUT' && h.usedWhere && h.usedWhere !== '-' && h.usedWhere !== 'Stok Awal Gudang') {
      machines.add(h.usedWhere);
    }
    if (h.pic && h.pic !== '-') pics.add(h.pic);
  });

  const mEl = document.getElementById('machine-suggestions');
  if (mEl) mEl.innerHTML = [...machines].map(m => `<option value="${escapeHtml(m)}"></option>`).join('');
  const pEl = document.getElementById('pic-suggestions');
  if (pEl) pEl.innerHTML = [...pics].map(p => `<option value="${escapeHtml(p)}"></option>`).join('');
  const rEl = document.getElementById('rack-suggestions');
  if (rEl) rEl.innerHTML = [...racks].map(r => `<option value="${escapeHtml(r)}"></option>`).join('');
}

function updateSummaryStats() {
  const bearings = items.filter(i => i.category === 'bearing');
  const seals = items.filter(i => i.category === 'seal');

  const totalBearingQty = bearings.reduce((s, i) => s + Number(i.qty), 0);
  const totalSealQty = seals.reduce((s, i) => s + Number(i.qty), 0);
  const activeBearingTypes = new Set(bearings.map(i => i.subType)).size;
  const lowStockCount = items.filter(i => Number(i.qty) <= Number(i.minQty ?? 2)).length;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('home-bearing-qty', `${totalBearingQty} ea`);
  setText('home-bearing-types', `${activeBearingTypes} tipe aktif`);
  setText('home-seal-qty', `${totalSealQty} ea`);
  setText('home-seal-sku', `${seals.length} SKU tersedia`);
  setText('home-total-sku', `${items.length}`);
  setText('home-history-count', `${historyLog.length}`);
  setText('home-low-stock', `${lowStockCount}`);

  setText('stat-total-sku', `${items.length}`);
  setText('stat-bearing-qty', `${totalBearingQty} ea`);
  setText('stat-bearing-sku', `${bearings.length} SKU (${activeBearingTypes} tipe)`);
  setText('stat-seal-qty', `${totalSealQty} ea`);
  setText('stat-seal-sku', `${seals.length} SKU oil seal`);
  setText('stat-low-stock', `${lowStockCount}`);
}

function populateDashboardTypeFilter() {
  const sel = document.getElementById('dash-filter-type');
  if (!sel) return;
  const currentVal = sel.value;
  const options = ['<option value="">Semua Tipe (ISO / Seal)</option>'];
  options.push('<optgroup label="Tipe Bearing (ISO/DIN/JIS)">');
  BEARING_TYPES.forEach(t => {
    options.push(`<option value="${t.id}">${escapeHtml(t.name)}</option>`);
  });
  options.push('</optgroup>');
  options.push('<optgroup label="Tipe Oil Seal">');
  SEAL_TYPES.forEach(t => {
    options.push(`<option value="${t.id}">${escapeHtml(t.name)}</option>`);
  });
  options.push('</optgroup>');
  sel.innerHTML = options.join('');
  sel.value = currentVal;
}

/* =====================================================================
   RENDER ROW / CARD TEMPLATES (WITH EDIT & DELETE!)
   ===================================================================== */
function buildItemRowHTML(item, showCategory = true) {
  const catCell = showCategory ? `<td>${getCategoryBadgeHTML(item.category)}</td>` : '';
  return `
    <tr>
      ${catCell}
      <td>${getTypeBadgeHTML(item.category, item.subType)}</td>
      <td style="font-weight:800;">${escapeHtml(item.brand)}</td>
      <td>
        <span class="mono" style="font-weight:700; color:#0f172a;">${escapeHtml(item.code)}</span>
        ${item.note ? `<div style="font-size:0.72rem; color:var(--text-muted); max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(item.note)}</div>` : ''}
      </td>
      <td>${getQtyBadgeHTML(item)}</td>
      <td><span class="rack-tag">${escapeHtml(item.location)}</span></td>
      <td class="actions-cell">
        <div class="row-actions">
          <button type="button" class="btn btn-in btn-sm" onclick="openTransactionModal('${escapeHtml(item.id)}','IN')" title="Barang Masuk">+ Masuk</button>
          <button type="button" class="btn btn-out btn-sm" onclick="openTransactionModal('${escapeHtml(item.id)}','OUT')" title="Barang Keluar / Dipakai">- Keluar</button>
          <button type="button" class="btn btn-edit-outline btn-sm" onclick="openEditItemModal('${escapeHtml(item.id)}')" title="Edit Item">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteItemModal('${escapeHtml(item.id)}')" title="Hapus Item">Hapus</button>
        </div>
      </td>
    </tr>
  `;
}

function buildItemCardHTML(item, showCategory = true) {
  return `
    <div class="item-card">
      <div class="item-card-top">
        <div style="min-width:0;">
          <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center;">
            ${showCategory ? getCategoryBadgeHTML(item.category) : ''}
            ${getTypeBadgeHTML(item.category, item.subType)}
          </div>
          <h4 class="item-card-title">${escapeHtml(item.brand)} <span class="mono">${escapeHtml(item.code)}</span></h4>
          <div class="item-card-meta">Rak: <strong>${escapeHtml(item.location)}</strong>${item.note ? ` • ${escapeHtml(item.note)}` : ''}</div>
        </div>
        <div>${getQtyBadgeHTML(item)}</div>
      </div>
      <div class="item-card-actions">
        <button type="button" class="btn btn-in btn-sm" onclick="openTransactionModal('${escapeHtml(item.id)}','IN')">+ Masuk</button>
        <button type="button" class="btn btn-out btn-sm" onclick="openTransactionModal('${escapeHtml(item.id)}','OUT')">- Keluar / Pakai</button>
      </div>
      <div class="item-card-secondary">
        <button type="button" class="btn btn-edit-outline btn-sm" onclick="openEditItemModal('${escapeHtml(item.id)}')">Edit Data</button>
        <button type="button" class="btn btn-danger-outline btn-sm" onclick="openDeleteItemModal('${escapeHtml(item.id)}')">Hapus</button>
      </div>
    </div>
  `;
}

/* =====================================================================
   VIEW 2: DASHBOARD
   ===================================================================== */
function renderDashboard() {
  const catF = (document.getElementById('dash-filter-category')?.value || '').trim();
  const typeF = (document.getElementById('dash-filter-type')?.value || '').trim();
  const qF = (document.getElementById('dash-filter-query')?.value || '').trim().toLowerCase();
  const locF = (document.getElementById('dash-filter-location')?.value || '').trim().toLowerCase();
  const statusF = (document.getElementById('dash-filter-status')?.value || '').trim();

  const filtered = items.filter(i => {
    const matchCat = !catF || i.category === catF;
    const matchType = !typeF || i.subType === typeF;
    const matchQ = !qF || i.brand.toLowerCase().includes(qF) || i.code.toLowerCase().includes(qF) || (i.note || '').toLowerCase().includes(qF);
    const matchLoc = !locF || i.location.toLowerCase().includes(locF);
    const min = Number(i.minQty ?? 2);
    const matchStatus = !statusF
      || (statusF === 'empty' && i.qty === 0)
      || (statusF === 'low' && i.qty <= min)
      || (statusF === 'ok' && i.qty > min);
    return matchCat && matchType && matchQ && matchLoc && matchStatus;
  });

  const tbody = document.getElementById('dash-table-body');
  const mobList = document.getElementById('dash-mobile-list');

  if (filtered.length === 0) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Tidak ada stok yang cocok dengan filter (atau stok masih kosong).</td></tr>`;
    if (mobList) mobList.innerHTML = `<div class="panel empty-state">Tidak ada stok yang cocok dengan filter.</div>`;
    return;
  }

  if (tbody) tbody.innerHTML = filtered.map(i => buildItemRowHTML(i, true)).join('');
  if (mobList) mobList.innerHTML = filtered.map(i => buildItemCardHTML(i, true)).join('');
}

/* =====================================================================
   VIEW 3: STOCK BEARING (SEPARATED BY INTERNATIONAL ISO TYPE)
   ===================================================================== */
function setBearingViewMode(mode) {
  bearingViewMode = mode;
  document.getElementById('bearing-view-grouped')?.classList.toggle('active', mode === 'grouped');
  document.getElementById('bearing-view-flat')?.classList.toggle('active', mode === 'flat');
  renderBearingView();
}

function selectBearingTypeChip(typeId) {
  selectedBearingType = typeId;
  renderBearingView();
}

function renderBearingView() {
  const allBearings = items.filter(i => i.category === 'bearing');
  const chipsEl = document.getElementById('bearing-type-chips');

  if (chipsEl) {
    const counts = {};
    allBearings.forEach(b => { counts[b.subType] = (counts[b.subType] || 0) + 1; });

    const chipItems = [
      `<button type="button" class="type-chip ${selectedBearingType === 'all' ? 'active' : ''}" onclick="selectBearingTypeChip('all')">
        Semua Tipe <span class="chip-count">${allBearings.length}</span>
      </button>`
    ];
    BEARING_TYPES.forEach(t => {
      if (counts[t.id]) {
        chipItems.push(`
          <button type="button" class="type-chip ${selectedBearingType === t.id ? 'active' : ''}" onclick="selectBearingTypeChip('${t.id}')">
            ${escapeHtml(t.shortName)} <span class="chip-count">${counts[t.id]}</span>
          </button>
        `);
      }
    });
    chipsEl.innerHTML = chipItems.join('');
  }

  const brandF = (document.getElementById('bearing-filter-brand')?.value || '').trim().toLowerCase();
  const codeF = (document.getElementById('bearing-filter-code')?.value || '').trim().toLowerCase();
  const locF = (document.getElementById('bearing-filter-location')?.value || '').trim().toLowerCase();

  const filtered = allBearings.filter(b => {
    const matchType = selectedBearingType === 'all' || b.subType === selectedBearingType;
    const matchBrand = !brandF || b.brand.toLowerCase().includes(brandF);
    const matchCode = !codeF || b.code.toLowerCase().includes(codeF);
    const matchLoc = !locF || b.location.toLowerCase().includes(locF);
    return matchType && matchBrand && matchCode && matchLoc;
  });

  const container = document.getElementById('bearing-content');
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="panel empty-state">Belum ada data bearing pada filter ini. Klik <strong>+ Tambah Bearing</strong> untuk menambah stok baru.</div>`;
    return;
  }

  if (bearingViewMode === 'flat') {
    container.innerHTML = `
      <div class="table-wrap">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tipe Bearing (ISO)</th>
                <th>Merk</th>
                <th>Kode Bearing</th>
                <th>Qty / Min</th>
                <th>Lokasi Rak</th>
                <th class="actions-cell">Aksi Gudang</th>
              </tr>
            </thead>
            <tbody>${filtered.map(i => buildItemRowHTML(i, false)).join('')}</tbody>
          </table>
        </div>
      </div>
      <div class="mobile-card-list">${filtered.map(i => buildItemCardHTML(i, false)).join('')}</div>
    `;
    return;
  }

  // Grouped by ISO Bearing Type!
  const groups = new Map();
  filtered.forEach(item => {
    if (!groups.has(item.subType)) groups.set(item.subType, []);
    groups.get(item.subType).push(item);
  });

  const html = [];
  BEARING_TYPES.forEach(typeMeta => {
    const list = groups.get(typeMeta.id);
    if (!list || list.length === 0) return;
    const totalQty = list.reduce((s, i) => s + Number(i.qty), 0);

    html.push(`
      <div class="group-block" style="border-top: 4px solid ${typeMeta.color};">
        <div class="group-header" style="background:${typeMeta.bg};">
          <div class="group-header-left">
            <span class="group-dot" style="background:${typeMeta.color};"></span>
            <div>
              <h3 class="group-title">${escapeHtml(typeMeta.name)}</h3>
              <div class="group-subtitle">${escapeHtml(typeMeta.idName)} • ${escapeHtml(typeMeta.standard)}</div>
            </div>
          </div>
          <div class="group-stats">
            <span class="badge" style="background:#fff; color:${typeMeta.color}; border-color:${typeMeta.border};">${list.length} SKU</span>
            <span class="badge mono" style="background:${typeMeta.color}; color:#fff;">${totalQty} ea</span>
          </div>
        </div>
        <div class="table-wrap">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tipe</th>
                  <th>Merk</th>
                  <th>Kode Bearing</th>
                  <th>Qty / Min</th>
                  <th>Lokasi Rak</th>
                  <th class="actions-cell">Aksi Gudang</th>
                </tr>
              </thead>
              <tbody>${list.map(i => buildItemRowHTML(i, false)).join('')}</tbody>
            </table>
          </div>
        </div>
        <div class="mobile-card-list">${list.map(i => buildItemCardHTML(i, false)).join('')}</div>
      </div>
    `);
  });

  container.innerHTML = html.join('');
}

/* =====================================================================
   VIEW 4: STOCK OIL SEAL (SEPARATED BY TYPE)
   ===================================================================== */
function selectSealTypeChip(typeId) {
  selectedSealType = typeId;
  renderSealView();
}

function renderSealView() {
  const allSeals = items.filter(i => i.category === 'seal');
  const chipsEl = document.getElementById('seal-type-chips');

  if (chipsEl) {
    const counts = {};
    allSeals.forEach(s => { counts[s.subType] = (counts[s.subType] || 0) + 1; });

    const chipItems = [
      `<button type="button" class="type-chip ${selectedSealType === 'all' ? 'active' : ''}" onclick="selectSealTypeChip('all')">
        Semua Oil Seal <span class="chip-count">${allSeals.length}</span>
      </button>`
    ];
    SEAL_TYPES.forEach(t => {
      if (counts[t.id]) {
        chipItems.push(`
          <button type="button" class="type-chip ${selectedSealType === t.id ? 'active' : ''}" onclick="selectSealTypeChip('${t.id}')">
            ${escapeHtml(t.shortName)} <span class="chip-count">${counts[t.id]}</span>
          </button>
        `);
      }
    });
    chipsEl.innerHTML = chipItems.join('');
  }

  const brandF = (document.getElementById('seal-filter-brand')?.value || '').trim().toLowerCase();
  const codeF = (document.getElementById('seal-filter-code')?.value || '').trim().toLowerCase();
  const locF = (document.getElementById('seal-filter-location')?.value || '').trim().toLowerCase();

  const filtered = allSeals.filter(s => {
    const matchType = selectedSealType === 'all' || s.subType === selectedSealType;
    const matchBrand = !brandF || s.brand.toLowerCase().includes(brandF);
    const matchCode = !codeF || s.code.toLowerCase().includes(codeF);
    const matchLoc = !locF || s.location.toLowerCase().includes(locF);
    return matchType && matchBrand && matchCode && matchLoc;
  });

  const container = document.getElementById('seal-content');
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="panel empty-state">Belum ada data oil seal pada filter ini. Klik <strong>+ Tambah Oil Seal</strong> untuk menambah stok baru.</div>`;
    return;
  }

  const groups = new Map();
  filtered.forEach(item => {
    if (!groups.has(item.subType)) groups.set(item.subType, []);
    groups.get(item.subType).push(item);
  });

  const html = [];
  SEAL_TYPES.forEach(typeMeta => {
    const list = groups.get(typeMeta.id);
    if (!list || list.length === 0) return;
    const totalQty = list.reduce((s, i) => s + Number(i.qty), 0);

    html.push(`
      <div class="group-block" style="border-top: 4px solid ${typeMeta.color};">
        <div class="group-header" style="background:${typeMeta.bg};">
          <div class="group-header-left">
            <span class="group-dot" style="background:${typeMeta.color};"></span>
            <div>
              <h3 class="group-title">${escapeHtml(typeMeta.name)}</h3>
              <div class="group-subtitle">${escapeHtml(typeMeta.desc)}</div>
            </div>
          </div>
          <div class="group-stats">
            <span class="badge" style="background:#fff; color:${typeMeta.color}; border-color:${typeMeta.border};">${list.length} SKU</span>
            <span class="badge mono" style="background:${typeMeta.color}; color:#fff;">${totalQty} ea</span>
          </div>
        </div>
        <div class="table-wrap">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tipe Oil Seal</th>
                  <th>Merk</th>
                  <th>Kode / Ukuran</th>
                  <th>Qty / Min</th>
                  <th>Lokasi Rak</th>
                  <th class="actions-cell">Aksi Gudang</th>
                </tr>
              </thead>
              <tbody>${list.map(i => buildItemRowHTML(i, false)).join('')}</tbody>
            </table>
          </div>
        </div>
        <div class="mobile-card-list">${list.map(i => buildItemCardHTML(i, false)).join('')}</div>
      </div>
    `);
  });

  container.innerHTML = html.join('');
}

/* =====================================================================
   VIEW 5: INTERNATIONAL BEARING TYPES CATALOG & CODE CHECKER
   ===================================================================== */
function renderTypesCatalog() {
  const grid = document.getElementById('types-catalog-grid');
  if (!grid) return;

  const counts = {};
  const qtySums = {};
  items.filter(i => i.category === 'bearing').forEach(b => {
    counts[b.subType] = (counts[b.subType] || 0) + 1;
    qtySums[b.subType] = (qtySums[b.subType] || 0) + Number(b.qty);
  });

  grid.innerHTML = BEARING_TYPES.map(t => {
    const skuCount = counts[t.id] || 0;
    const qtySum = qtySums[t.id] || 0;
    return `
      <div class="type-catalog-card" style="border-top-color:${t.color};">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <span class="badge-type" style="background:${t.bg}; color:${t.color}; border:1px solid ${t.border};">${escapeHtml(t.standard)}</span>
          <span class="mono" style="font-size:0.75rem; font-weight:800; color:${skuCount > 0 ? t.color : 'var(--text-muted)'};">${skuCount} SKU / ${qtySum} ea</span>
        </div>
        <div>
          <h3>${escapeHtml(t.name)}</h3>
          <div class="indonesian-name">${escapeHtml(t.idName)}</div>
        </div>
        <div class="series-code-list">
          ${t.series.map(s => `<span class="series-pill">${escapeHtml(s)}</span>`).join('')}
        </div>
        <p style="margin:0; font-size:0.78rem; color:var(--text-secondary); line-height:1.45;">${escapeHtml(t.usage)}</p>
        <div class="type-catalog-foot">
          <button type="button" class="btn btn-subtle btn-sm" onclick="jumpToBearingType('${t.id}')">Lihat Stok Tipe Ini</button>
          <button type="button" class="btn btn-sm" style="background:${t.bg}; color:${t.color}; border:1px solid ${t.border};" onclick="openNewItemModalWithType('${t.id}')">+ Tambah</button>
        </div>
      </div>
    `;
  }).join('');
}

function jumpToBearingType(typeId) {
  selectedBearingType = typeId;
  switchTab('bearing');
  renderBearingView();
}

function testSampleCode(code) {
  const input = document.getElementById('checker-input');
  if (input) {
    input.value = code;
    runCodeChecker();
  }
}

function runCodeChecker() {
  const input = document.getElementById('checker-input');
  const box = document.getElementById('checker-result');
  if (!input || !box) return;

  const val = input.value.trim();
  if (!val) {
    box.className = 'detect-box';
    box.innerHTML = `
      <div class="detect-box-head"><span>Hasil Deteksi Standar Internasional</span></div>
      <div class="detect-box-main">Ketik kode bearing di sebelah kiri</div>
      <div class="detect-meta-row"><span class="detect-meta-pill">Mis. 6207 → Ball Bearing (Bore 35 mm)</span></div>
    `;
    return;
  }

  const res = classifyBearingCode(val);
  box.className = res.confidence === 'auto' ? 'detect-box' : 'detect-box unknown-mode';
  const pills = [];
  if (res.seriesLabel !== '-') pills.push(`Seri: ${res.seriesLabel}`);
  if (res.boreMm) pills.push(`Est. Bore (d): ${res.boreMm} mm`);
  pills.push(res.meta.standard);
  res.suffixNotes.forEach(n => pills.push(n));

  box.innerHTML = `
    <div class="detect-box-head">
      <span>${res.confidence === 'auto' ? '✓ Tipe Terdeteksi Otomatis' : 'Perlu Konfirmasi Manual'}</span>
      <span class="mono">${escapeHtml(val.toUpperCase())}</span>
    </div>
    <div class="detect-box-main" style="color:${res.meta.color};">${escapeHtml(res.typeName)}</div>
    <div style="font-size:0.78rem; color:var(--text-secondary);">${escapeHtml(res.reason)}</div>
    <div class="detect-meta-row">
      ${pills.map(p => `<span class="detect-meta-pill">${escapeHtml(p)}</span>`).join('')}
    </div>
  `;
}

/* =====================================================================
   VIEW 6: HISTORY / WAREHOUSE LOG (IN / OUT + USED WHERE)
   ===================================================================== */
function renderHistory() {
  const monthF = (document.getElementById('history-filter-month')?.value || '').trim();
  const typeF = (document.getElementById('history-filter-type')?.value || '').trim();
  const catF = (document.getElementById('history-filter-cat')?.value || '').trim();
  const qF = (document.getElementById('history-filter-query')?.value || '').trim().toLowerCase();
  const usedF = (document.getElementById('history-filter-used')?.value || '').trim().toLowerCase();

  const filtered = historyLog.filter(h => {
    const matchMonth = !monthF || h.month === monthF;
    const matchType = !typeF || h.type === typeF;
    const matchCat = !catF || h.category === catF;
    const matchQ = !qF
      || h.brand.toLowerCase().includes(qF)
      || h.code.toLowerCase().includes(qF)
      || (h.pic || '').toLowerCase().includes(qF)
      || (h.note || '').toLowerCase().includes(qF);
    const matchUsed = !usedF
      || (h.usedWhere || '').toLowerCase().includes(usedF)
      || (h.position || '').toLowerCase().includes(usedF);
    return matchMonth && matchType && matchCat && matchQ && matchUsed;
  });

  const totalIn = filtered.filter(h => h.type === 'IN').reduce((s, h) => s + Number(h.qty), 0);
  const totalOut = filtered.filter(h => h.type === 'OUT').reduce((s, h) => s + Number(h.qty), 0);

  const setEl = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setEl('hist-stat-count', `${filtered.length}`);
  setEl('hist-stat-in', `+${totalIn} ea`);
  setEl('hist-stat-out', `-${totalOut} ea`);

  // Usage breakdown by destination (OUT transactions only)
  const usageMap = {};
  filtered.filter(h => h.type === 'OUT').forEach(h => {
    const key = (h.usedWhere || 'Tidak dicatat').trim();
    usageMap[key] = (usageMap[key] || 0) + Number(h.qty);
  });
  const rankSorted = Object.entries(usageMap).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const rankEl = document.getElementById('usage-rank-list');
  const rankPanel = document.getElementById('usage-rank-panel');
  if (rankEl && rankPanel) {
    if (rankSorted.length === 0) {
      rankPanel.classList.add('hidden');
    } else {
      rankPanel.classList.remove('hidden');
      rankEl.innerHTML = rankSorted.map(([where, qty]) => `
        <button type="button" class="usage-rank-pill" onclick="filterHistoryByMachine('${escapeHtml(where)}')">
          <span>${escapeHtml(where)}</span>
          <strong>-${qty} ea</strong>
        </button>
      `).join('');
    }
  }

  const tbody = document.getElementById('history-table-body');
  const mobList = document.getElementById('history-mobile-list');

  if (filtered.length === 0) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="10" class="empty-state">Tidak ada riwayat mutasi pada filter ini.</td></tr>`;
    if (mobList) mobList.innerHTML = `<div class="panel empty-state">Tidak ada riwayat mutasi pada filter ini.</div>`;
    return;
  }

  if (tbody) {
    tbody.innerHTML = filtered.map(h => {
      const isIn = h.type === 'IN';
      return `
        <tr>
          <td class="mono" style="white-space:nowrap; font-size:0.78rem;">
            ${escapeHtml(h.date)}
            <div style="font-size:0.68rem; color:var(--text-muted);">${formatMonthIndo(h.month)}</div>
          </td>
          <td>${isIn ? '<span class="badge badge-in">+ Masuk</span>' : '<span class="badge badge-out">- Keluar</span>'}</td>
          <td>
            <div style="display:flex; flex-direction:column; gap:4px; align-items:flex-start;">
              ${getCategoryBadgeHTML(h.category)}
              ${getTypeBadgeHTML(h.category, h.subType)}
            </div>
          </td>
          <td style="white-space:nowrap;">
            <strong>${escapeHtml(h.brand)}</strong>
            <div class="mono" style="font-size:0.78rem; color:var(--text-secondary);">${escapeHtml(h.code)}</div>
          </td>
          <td class="mono" style="font-weight:800; color:${isIn ? 'var(--in-green)' : 'var(--out-red)'}; white-space:nowrap;">
            ${isIn ? '+' : '-'}${h.qty} ea
          </td>
          <td class="mono" style="font-weight:700; white-space:nowrap;">${h.balanceAfter} ea</td>
          <td>
            ${isIn
              ? `<span class="rack-tag">${escapeHtml(h.usedWhere || '-')}</span>`
              : `<span class="usage-tag">${escapeHtml(h.usedWhere || '-')}</span>`}
          </td>
          <td style="font-size:0.77rem;">
            ${h.position && h.position !== '-' ? `<div><strong>Pos:</strong> ${escapeHtml(h.position)}</div>` : ''}
            ${h.pic ? `<div style="color:var(--text-muted);">PIC: ${escapeHtml(h.pic)}</div>` : '<span style="color:var(--text-muted);">-</span>'}
          </td>
          <td style="font-size:0.77rem; color:var(--text-secondary); max-width:190px;">${escapeHtml(h.note || '-')}</td>
          <td class="actions-cell">
            <button type="button" class="btn btn-edit-outline btn-sm" onclick="openEditHistoryModal('${escapeHtml(h.id)}')">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  if (mobList) {
    mobList.innerHTML = filtered.map(h => {
      const isIn = h.type === 'IN';
      return `
        <div class="item-card">
          <div class="item-card-top">
            <div>
              <div style="font-size:0.72rem; color:var(--text-muted);" class="mono">${escapeHtml(h.date)} • ${formatMonthIndo(h.month)}</div>
              <h4 class="item-card-title">${escapeHtml(h.brand)} <span class="mono">${escapeHtml(h.code)}</span></h4>
              <div style="margin-top:3px;">${getTypeBadgeHTML(h.category, h.subType)}</div>
            </div>
            <div style="text-align:right;">
              <span class="badge ${isIn ? 'badge-in' : 'badge-out'} mono">${isIn ? '+' : '-'}${h.qty} ea</span>
              <div class="mono" style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Sisa: ${h.balanceAfter} ea</div>
            </div>
          </div>
          <div style="font-size:0.79rem; background:var(--bg-surface-soft); padding:9px 11px; border-radius:10px; border:1px solid var(--border-color);">
            <div><strong>${isIn ? 'Sumber / PO:' : 'Digunakan di:'}</strong> ${escapeHtml(h.usedWhere || '-')}</div>
            ${h.position && h.position !== '-' ? `<div><strong>Posisi:</strong> ${escapeHtml(h.position)}</div>` : ''}
            ${h.pic ? `<div><strong>PIC:</strong> ${escapeHtml(h.pic)}</div>` : ''}
            ${h.note ? `<div style="color:var(--text-secondary);">Catatan: ${escapeHtml(h.note)}</div>` : ''}
          </div>
          <div style="display:flex; justify-content:flex-end;">
            <button type="button" class="btn btn-edit-outline btn-sm" onclick="openEditHistoryModal('${escapeHtml(h.id)}')">Edit / Hapus Log</button>
          </div>
        </div>
      `;
    }).join('');
  }
}

function filterHistoryByMachine(machineName) {
  const el = document.getElementById('history-filter-used');
  if (el) {
    el.value = el.value === machineName ? '' : machineName;
    renderHistory();
  }
}

/* =====================================================================
   FILTERS & SHORTCUTS
   ===================================================================== */
function resetFilter(scope) {
  if (scope === 'dash') {
    document.getElementById('dash-filter-category').value = '';
    document.getElementById('dash-filter-type').value = '';
    document.getElementById('dash-filter-query').value = '';
    document.getElementById('dash-filter-location').value = '';
    document.getElementById('dash-filter-status').value = '';
    renderDashboard();
  } else if (scope === 'seal') {
    selectedSealType = 'all';
    document.getElementById('seal-filter-brand').value = '';
    document.getElementById('seal-filter-code').value = '';
    document.getElementById('seal-filter-location').value = '';
    renderSealView();
  } else if (scope === 'history') {
    document.getElementById('history-filter-month').value = '';
    document.getElementById('history-filter-type').value = '';
    document.getElementById('history-filter-cat').value = '';
    document.getElementById('history-filter-query').value = '';
    document.getElementById('history-filter-used').value = '';
    renderHistory();
  }
}

function setLowStockFilter() {
  const sel = document.getElementById('dash-filter-status');
  if (sel) sel.value = 'low';
  renderDashboard();
}

/* =====================================================================
   MODAL: TAMBAH & EDIT ITEM (WITH LIVE ISO AUTO-CLASSIFICATION)
   ===================================================================== */
function populateItemTypeOptions(category, selectedValue = '') {
  const sel = document.getElementById('item-type');
  if (!sel) return;
  const list = category === 'seal' ? SEAL_TYPES : BEARING_TYPES;
  sel.innerHTML = list.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
  if (selectedValue && list.some(t => t.id === selectedValue)) {
    sel.value = selectedValue;
  }
}

function openNewItemModal(defaultCategory = 'bearing') {
  manualTypeOverride = false;
  document.getElementById('form-item')?.reset();
  document.getElementById('item-edit-id').value = '';
  document.getElementById('item-category').value = defaultCategory;
  document.getElementById('item-qty').value = 1;
  document.getElementById('item-min-qty').value = 2;
  document.getElementById('item-modal-title').textContent = defaultCategory === 'seal' ? 'Tambah Oil Seal Baru' : 'Tambah Bearing Baru';
  document.getElementById('item-qty-label').textContent = 'Qty Awal (ea)';
  document.getElementById('item-submit-btn').textContent = 'Simpan ke Stok';
  document.getElementById('item-submit-btn').className = defaultCategory === 'seal' ? 'btn btn-seal' : 'btn btn-bearing';

  populateItemTypeOptions(defaultCategory);
  updateLiveDetection();
  document.getElementById('modal-item')?.classList.remove('hidden');
}

function openNewItemModalWithType(typeId) {
  openNewItemModal('bearing');
  manualTypeOverride = true;
  document.getElementById('item-type').value = typeId;
}

function openEditItemModal(itemId) {
  const item = items.find(i => i.id === itemId);
  if (!item) return;

  manualTypeOverride = true;
  document.getElementById('item-edit-id').value = item.id;
  document.getElementById('item-category').value = item.category;
  document.getElementById('item-brand').value = item.brand;
  document.getElementById('item-code').value = item.code;
  document.getElementById('item-qty').value = item.qty;
  document.getElementById('item-min-qty').value = item.minQty ?? 2;
  document.getElementById('item-location').value = item.location;
  document.getElementById('item-note').value = item.note || '';

  document.getElementById('item-modal-title').textContent = 'Edit Data Spare Part';
  document.getElementById('item-qty-label').textContent = 'Qty Saat Ini (ea)';
  document.getElementById('item-submit-btn').textContent = 'Simpan Perubahan';
  document.getElementById('item-submit-btn').className = 'btn btn-primary';

  populateItemTypeOptions(item.category, item.subType);
  updateLiveDetection(true);
  document.getElementById('modal-item')?.classList.remove('hidden');
}

function onItemCategoryChange() {
  manualTypeOverride = false;
  const cat = document.getElementById('item-category').value;
  populateItemTypeOptions(cat);
  if (!document.getElementById('item-edit-id').value) {
    document.getElementById('item-submit-btn').className = cat === 'seal' ? 'btn btn-seal' : 'btn btn-bearing';
  }
  updateLiveDetection();
}

function markManualTypeOverride() {
  manualTypeOverride = true;
}

function updateLiveDetection(keepCurrentType = false) {
  const cat = document.getElementById('item-category').value;
  const code = document.getElementById('item-code').value.trim();
  const brand = document.getElementById('item-brand').value.trim();
  const box = document.getElementById('item-detect-box');
  const statusEl = document.getElementById('item-detect-status');
  const seriesEl = document.getElementById('item-detect-series');
  const mainEl = document.getElementById('item-detect-main');
  const metaEl = document.getElementById('item-detect-meta');
  const typeSel = document.getElementById('item-type');

  if (!code) {
    box.className = cat === 'seal' ? 'detect-box seal-mode' : 'detect-box';
    statusEl.textContent = cat === 'seal' ? 'Deteksi Oil Seal' : 'Deteksi Otomatis ISO';
    seriesEl.textContent = '';
    mainEl.textContent = cat === 'seal'
      ? 'Ketik kode / ukuran (mis. 70-100-12 atau TC 35x52x8)'
      : 'Ketik kode bearing (mis. 6207, 22212, 30205, NU206)';
    metaEl.innerHTML = '';
    return;
  }

  if (cat === 'bearing') {
    const res = classifyBearingCode(code);
    if (!manualTypeOverride && !keepCurrentType) {
      typeSel.value = res.typeId;
    }
    box.className = res.confidence === 'auto' ? 'detect-box' : 'detect-box unknown-mode';
    statusEl.textContent = res.confidence === 'auto' ? '✓ Tipe Terdeteksi Otomatis' : 'Kode Khusus / Pilih Manual';
    seriesEl.textContent = res.seriesLabel !== '-' ? `Seri ${res.seriesLabel}` : '';
    mainEl.innerHTML = `<span style="color:${res.meta.color};">${escapeHtml(res.typeName)}</span>`;
    const pills = [];
    if (res.boreMm) pills.push(`Bore (d): ${res.boreMm} mm`);
    pills.push(res.meta.standard);
    res.suffixNotes.forEach(s => pills.push(s));
    metaEl.innerHTML = pills.map(p => `<span class="detect-meta-pill">${escapeHtml(p)}</span>`).join('');
  } else {
    const res = classifySealCode(code, brand);
    if (!manualTypeOverride && !keepCurrentType) {
      typeSel.value = res.typeId;
    }
    box.className = 'detect-box seal-mode';
    statusEl.textContent = res.confidence === 'auto' ? '✓ Tipe Seal Terdeteksi' : 'Pilih Tipe Seal';
    seriesEl.textContent = res.dimensions || '';
    mainEl.innerHTML = `<span style="color:${res.meta.color};">${escapeHtml(res.typeName)}</span>`;
    const pills = [res.reason];
    metaEl.innerHTML = pills.map(p => `<span class="detect-meta-pill">${escapeHtml(p)}</span>`).join('');
  }
}

async function handleSaveItem(e) {
  e.preventDefault();
  const editId = document.getElementById('item-edit-id').value;
  const category = document.getElementById('item-category').value;
  const brand = document.getElementById('item-brand').value.trim().toUpperCase();
  const code = document.getElementById('item-code').value.trim();
  const subType = document.getElementById('item-type').value;
  const qty = parseInt(document.getElementById('item-qty').value, 10);
  const minQty = parseInt(document.getElementById('item-min-qty').value, 10);
  const location = document.getElementById('item-location').value.trim();
  const note = document.getElementById('item-note').value.trim();

  if (!brand || !code || Number.isNaN(qty) || qty < 0 || !location) {
    showToast('Mohon lengkapi merk, kode, qty, dan lokasi rak.', true);
    return;
  }

  if (editId) {
    const target = items.find(i => i.id === editId);
    if (!target) return;
    target.category = category;
    target.brand = brand;
    target.code = code;
    target.subType = subType;
    target.qty = qty;
    target.minQty = Number.isNaN(minQty) ? 2 : Math.max(0, minQty);
    target.location = location;
    target.note = note;
    await persistState();
    refreshAll();
    closeModal('modal-item');
    showToast(`Data ${brand} ${code} berhasil diperbarui.`);
    return;
  }

  // New item (merge if exact same category+brand+code exists)
  const existing = items.find(i =>
    i.category === category &&
    i.brand.toLowerCase() === brand.toLowerCase() &&
    i.code.toLowerCase() === code.toLowerCase()
  );

  let finalBalance = qty;
  if (existing) {
    finalBalance = Number(existing.qty) + qty;
    existing.qty = finalBalance;
    existing.subType = subType;
    existing.minQty = Number.isNaN(minQty) ? existing.minQty : Math.max(0, minQty);
    existing.location = location;
    if (note) existing.note = note;
  } else {
    items.unshift({
      id: 'item-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      category,
      subType,
      brand,
      code,
      qty,
      minQty: Number.isNaN(minQty) ? 2 : Math.max(0, minQty),
      location,
      note
    });
  }

  if (qty > 0) {
    historyLog.unshift({
      id: 'hist-' + Date.now(),
      date: getTodayStr(),
      month: getTodayStr().slice(0, 7),
      type: 'IN',
      category,
      subType,
      brand,
      code,
      qty,
      balanceAfter: finalBalance,
      usedWhere: existing ? 'Restock Item Existing' : 'Stok Awal Item Baru',
      position: '-',
      pic: '',
      note: note || 'Penambahan stok baru ke gudang',
      createdAt: Date.now()
    });
  }

  await persistState();
  refreshAll();
  closeModal('modal-item');
  const meta = getTypeMeta(category, subType);
  showToast(`Ditambahkan: ${brand} ${code} → ${meta.shortName}`);
}

/* =====================================================================
   MODAL: DELETE ITEM (INCLUDING DEFAULT ITEMS!)
   ===================================================================== */
function openDeleteItemModal(itemId) {
  const item = items.find(i => i.id === itemId);
  if (!item) return;

  document.getElementById('delete-item-id').value = item.id;
  document.getElementById('delete-item-name').textContent = `${item.brand} ${item.code}`;
  const meta = getTypeMeta(item.category, item.subType);
  document.getElementById('delete-item-info').textContent = `${item.category === 'bearing' ? 'Bearing' : 'Oil Seal'} • ${meta.shortName} • Stok: ${item.qty} ea • Rak: ${item.location}`;
  document.getElementById('delete-item-with-history').checked = false;
  document.getElementById('modal-delete-item')?.classList.remove('hidden');
}

async function confirmDeleteItem() {
  const id = document.getElementById('delete-item-id').value;
  const withHistory = document.getElementById('delete-item-with-history').checked;
  const target = items.find(i => i.id === id);
  if (!target) return;

  items = items.filter(i => i.id !== id);
  if (withHistory) {
    historyLog = historyLog.filter(h => !(
      h.category === target.category &&
      h.brand.toLowerCase() === target.brand.toLowerCase() &&
      h.code.toLowerCase() === target.code.toLowerCase()
    ));
  }

  await persistState();
  refreshAll();
  closeModal('modal-delete-item');
  showToast(`Item ${target.brand} ${target.code} berhasil dihapus permanen.`);
}

/* =====================================================================
   MODAL: TRANSACTION IN / OUT (WITH "DIGUNAKAN DI MANA" & QTY DIPAKAI)
   ===================================================================== */
function openTransactionModal(itemId, type) {
  const item = items.find(i => i.id === itemId);
  if (!item) return;

  const isOut = type === 'OUT';
  const meta = getTypeMeta(item.category, item.subType);

  document.getElementById('tx-item-id').value = item.id;
  document.getElementById('tx-type').value = type;
  document.getElementById('tx-item-badge').className = item.category === 'bearing' ? 'badge badge-bearing' : 'badge badge-seal';
  document.getElementById('tx-item-badge').textContent = item.category === 'bearing' ? 'Bearing' : 'Oil Seal';
  document.getElementById('tx-item-name').textContent = `${item.brand} ${item.code}`;
  document.getElementById('tx-item-typename').textContent = `${meta.name} • Rak: ${item.location}`;
  document.getElementById('tx-current-qty').textContent = `${item.qty} ea`;

  document.getElementById('tx-date').value = getTodayStr();
  document.getElementById('tx-qty').value = 1;
  document.getElementById('tx-qty').max = isOut ? String(Math.max(1, item.qty)) : '';
  document.getElementById('tx-used-where').value = '';
  document.getElementById('tx-position').value = '';
  document.getElementById('tx-pic').value = '';
  document.getElementById('tx-note').value = '';

  const titleEl = document.getElementById('tx-modal-title');
  const subEl = document.getElementById('tx-modal-sub');
  const qtyLbl = document.getElementById('tx-qty-label');
  const whereLbl = document.getElementById('tx-used-where-label');
  const whereInput = document.getElementById('tx-used-where');
  const posGroup = document.getElementById('tx-position-group');
  const submitBtn = document.getElementById('tx-submit-btn');

  if (isOut) {
    titleEl.textContent = 'Catat Barang Keluar / Pemakaian (-)';
    subEl.textContent = 'Wajib isi jumlah yang dipakai dan digunakan di mesin/area mana';
    qtyLbl.textContent = 'Berapa yang Dipakai (ea) *';
    whereLbl.textContent = 'Digunakan Di Mana (Mesin / Unit / Area) *';
    whereInput.placeholder = 'Contoh: Motor Conveyor #1, Pompa Air P-101, Gearbox Crusher';
    posGroup.classList.remove('hidden');
    submitBtn.textContent = 'Simpan Barang Keluar (-)';
    submitBtn.className = 'btn btn-out';
  } else {
    titleEl.textContent = 'Catat Barang Masuk / Restock (+)';
    subEl.textContent = 'Tambahkan stok baru dari supplier, pembelian, atau retur';
    qtyLbl.textContent = 'Jumlah Masuk (ea) *';
    whereLbl.textContent = 'Sumber / Supplier / No. PO *';
    whereInput.placeholder = 'Contoh: PT. Bearing Jaya / PO-2026-088';
    posGroup.classList.add('hidden');
    submitBtn.textContent = 'Simpan Barang Masuk (+)';
    submitBtn.className = 'btn btn-in';
  }

  document.getElementById('modal-transaction')?.classList.remove('hidden');
}

async function handleTransactionSubmit(e) {
  e.preventDefault();
  const itemId = document.getElementById('tx-item-id').value;
  const type = document.getElementById('tx-type').value;
  const dateVal = document.getElementById('tx-date').value || getTodayStr();
  const qtyVal = parseInt(document.getElementById('tx-qty').value, 10);
  const usedWhere = document.getElementById('tx-used-where').value.trim();
  const position = document.getElementById('tx-position').value.trim();
  const pic = document.getElementById('tx-pic').value.trim();
  const note = document.getElementById('tx-note').value.trim();

  const item = items.find(i => i.id === itemId);
  if (!item) return;

  if (Number.isNaN(qtyVal) || qtyVal < 1) {
    showToast('Jumlah minimal 1 ea.', true);
    return;
  }
  if (!usedWhere) {
    showToast(type === 'OUT' ? 'Wajib isi digunakan di mana (mesin/area).' : 'Wajib isi sumber / supplier.', true);
    return;
  }
  if (type === 'OUT' && qtyVal > Number(item.qty)) {
    showToast(`Stok tidak cukup! Sisa stok hanya ${item.qty} ea.`, true);
    return;
  }

  const newQty = type === 'IN' ? Number(item.qty) + qtyVal : Number(item.qty) - qtyVal;
  item.qty = newQty;

  historyLog.unshift({
    id: 'hist-' + Date.now(),
    date: dateVal,
    month: dateVal.slice(0, 7),
    type,
    category: item.category,
    subType: item.subType,
    brand: item.brand,
    code: item.code,
    qty: qtyVal,
    balanceAfter: newQty,
    usedWhere,
    position: type === 'OUT' ? (position || '-') : '-',
    pic,
    note: note || (type === 'OUT' ? `Pemakaian pada ${usedWhere}` : `Barang masuk dari ${usedWhere}`),
    createdAt: Date.now()
  });

  await persistState();
  refreshAll();
  closeModal('modal-transaction');

  if (type === 'OUT') {
    showToast(`Keluar -${qtyVal} ea ${item.brand} ${item.code} → ${usedWhere} (Sisa: ${newQty} ea)`);
  } else {
    showToast(`Masuk +${qtyVal} ea ${item.brand} ${item.code} (Total: ${newQty} ea)`);
  }
}

/* =====================================================================
   MODAL: EDIT / DELETE HISTORY LOG
   ===================================================================== */
function openEditHistoryModal(histId) {
  const h = historyLog.find(x => x.id === histId);
  if (!h) return;

  document.getElementById('edit-hist-id').value = h.id;
  const badge = document.getElementById('edit-hist-type');
  badge.className = h.type === 'IN' ? 'badge badge-in' : 'badge badge-out';
  badge.textContent = h.type === 'IN' ? '+ Barang Masuk' : '- Barang Keluar';
  document.getElementById('edit-hist-title').textContent = `${h.brand} ${h.code}`;
  document.getElementById('edit-hist-date').value = h.date;
  document.getElementById('edit-hist-qty').value = h.qty;
  document.getElementById('edit-hist-used-where').value = h.usedWhere || '';
  document.getElementById('edit-hist-position').value = h.position === '-' ? '' : (h.position || '');
  document.getElementById('edit-hist-pic').value = h.pic || '';
  document.getElementById('edit-hist-note').value = h.note || '';

  document.getElementById('modal-edit-history')?.classList.remove('hidden');
}

async function handleEditHistorySubmit(e) {
  e.preventDefault();
  const id = document.getElementById('edit-hist-id').value;
  const h = historyLog.find(x => x.id === id);
  if (!h) return;

  const newDate = document.getElementById('edit-hist-date').value || h.date;
  const newQty = parseInt(document.getElementById('edit-hist-qty').value, 10);
  const newWhere = document.getElementById('edit-hist-used-where').value.trim();
  const newPos = document.getElementById('edit-hist-position').value.trim();
  const newPic = document.getElementById('edit-hist-pic').value.trim();
  const newNote = document.getElementById('edit-hist-note').value.trim();

  if (Number.isNaN(newQty) || newQty < 1) {
    showToast('Jumlah minimal 1 ea.', true);
    return;
  }

  const delta = newQty - Number(h.qty);
  const linked = items.find(i =>
    i.category === h.category &&
    i.brand.toLowerCase() === h.brand.toLowerCase() &&
    i.code.toLowerCase() === h.code.toLowerCase()
  );

  if (linked && delta !== 0) {
    const nextBalance = h.type === 'IN' ? Number(linked.qty) + delta : Number(linked.qty) - delta;
    if (nextBalance < 0) {
      showToast(`Tidak bisa disimpan, stok akan menjadi minus (${nextBalance} ea).`, true);
      return;
    }
    linked.qty = nextBalance;
    h.balanceAfter = nextBalance;
  }

  h.date = newDate;
  h.month = newDate.slice(0, 7);
  h.qty = newQty;
  h.usedWhere = newWhere || '-';
  h.position = newPos || '-';
  h.pic = newPic;
  h.note = newNote;

  await persistState();
  refreshAll();
  closeModal('modal-edit-history');
  showToast('Log riwayat berhasil diperbarui.');
}

async function handleDeleteHistory() {
  const id = document.getElementById('edit-hist-id').value;
  const h = historyLog.find(x => x.id === id);
  if (!h) return;

  const linked = items.find(i =>
    i.category === h.category &&
    i.brand.toLowerCase() === h.brand.toLowerCase() &&
    i.code.toLowerCase() === h.code.toLowerCase()
  );

  if (linked) {
    const reverted = h.type === 'IN' ? Number(linked.qty) - Number(h.qty) : Number(linked.qty) + Number(h.qty);
    if (reverted < 0) {
      showToast('Tidak dapat menghapus log masuk karena sisa stok saat ini kurang dari jumlah log.', true);
      return;
    }
    linked.qty = reverted;
  }

  historyLog = historyLog.filter(x => x.id !== id);
  await persistState();
  refreshAll();
  closeModal('modal-edit-history');
  showToast('Log riwayat dihapus & stok otomatis disesuaikan.');
}

/* =====================================================================
   SETTINGS: SYNC, BACKUP, DEFAULT SNAPSHOT, RESET
   ===================================================================== */
function openSettingsModal() {
  const cfg = getSyncCfg();
  document.getElementById('sync-mode-select').value = cfg.mode || 'auto';
  document.getElementById('cfg-jsonbin-id').value = cfg.jsonbinId || CLOUD_CONFIG.jsonbinId || '';
  document.getElementById('cfg-jsonbin-key').value = cfg.jsonbinKey || CLOUD_CONFIG.jsonbinKey || '';
  toggleSyncConfigFields();
  document.getElementById('modal-settings')?.classList.remove('hidden');
}

function toggleSyncConfigFields() {
  const mode = document.getElementById('sync-mode-select').value;
  document.getElementById('jsonbin-config-fields')?.classList.toggle('hidden', mode !== 'jsonbin');
}

async function saveSyncSettings() {
  const mode = document.getElementById('sync-mode-select').value;
  const jsonbinId = document.getElementById('cfg-jsonbin-id').value.trim();
  const jsonbinKey = document.getElementById('cfg-jsonbin-key').value.trim();
  localStorage.setItem(LS_SYNC_CFG_KEY, JSON.stringify({ mode, jsonbinId, jsonbinKey }));
  await initSyncEngine();
  showToast('Pengaturan sinkronisasi diterapkan.');
}

async function forceRefreshFromServer() {
  await initSyncEngine();
  showToast('Data dimuat ulang.');
}

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadDefaultStockJson() {
  const payload = { items, history: historyLog, exportedAt: new Date().toISOString() };
  downloadBlob('default-stock.json', JSON.stringify(payload, null, 2), 'application/json');
  showToast('default-stock.json diunduh! Letakkan di sebelah index.html saat deploy Netlify.');
}

function exportBackupJson() {
  const payload = { items, history: historyLog, exportedAt: new Date().toISOString() };
  downloadBlob(`backup_workshop_bearing_${getTodayStr()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  showToast('File backup JSON berhasil diunduh.');
}

async function handleImportBackupJson(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data.items)) {
      showToast('Format JSON tidak valid (tidak ditemukan array items).', true);
      return;
    }
    items = sortItemsList(data.items.map(ensureItemClassified));
    historyLog = sortHistoryList((Array.isArray(data.history) ? data.history : []).map(ensureHistoryNormalized));
    await persistState();
    refreshAll();
    showToast(`Berhasil mengimpor ${items.length} item & ${historyLog.length} log.`);
  } catch (err) {
    showToast('Gagal membaca file backup JSON.', true);
  }
}

async function confirmClearAllData() {
  if (!window.confirm('Yakin ingin mengosongkan SEMUA stok bearing, oil seal, dan seluruh log mutasi?')) return;
  items = [];
  historyLog = [];
  await persistState();
  refreshAll();
  closeModal('modal-settings');
  showToast('Seluruh stok dan log telah dikosongkan.');
}

async function confirmResetDemoData() {
  if (!window.confirm('Reset ke data contoh awal (FAG 6310, SKF 6207-2RS, NSK 22212 E, KOYO 30205, TC 70-100-12)? Data saat ini akan diganti.')) return;
  items = sortItemsList(DEFAULT_ITEMS.map(ensureItemClassified));
  historyLog = sortHistoryList(DEFAULT_HISTORY.map(ensureHistoryNormalized));
  await persistState();
  refreshAll();
  closeModal('modal-settings');
  showToast('Data berhasil dikembalikan ke contoh awal.');
}

/* =====================================================================
   EXPORT CSV
   ===================================================================== */
function downloadCSV(filename, headers, rows) {
  const csv = [
    headers.join(','),
    ...rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  downloadBlob(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}

function exportStockCSV() {
  const headers = ['Kategori', 'Tipe Standar', 'Merk', 'Kode', 'Qty (ea)', 'Min Stok', 'Lokasi Rak', 'Catatan'];
  const rows = items.map(i => [
    i.category === 'bearing' ? 'Bearing' : 'Oil Seal',
    getTypeMeta(i.category, i.subType).name,
    i.brand,
    i.code,
    i.qty,
    i.minQty ?? 2,
    i.location,
    i.note || ''
  ]);
  downloadCSV(`stok_bearing_oil_seal_${getTodayStr()}.csv`, headers, rows);
  showToast('CSV stok berhasil diunduh.');
}

function exportHistoryCSV() {
  const headers = ['Tanggal', 'Bulan', 'Status', 'Kategori', 'Tipe Standar', 'Merk', 'Kode', 'Jumlah (ea)', 'Sisa Stok (ea)', 'Digunakan Di Mana / Sumber', 'Posisi', 'PIC', 'Catatan / WO'];
  const rows = historyLog.map(h => [
    h.date,
    h.month,
    h.type === 'IN' ? 'Masuk (+)' : 'Keluar (-)',
    h.category === 'bearing' ? 'Bearing' : 'Oil Seal',
    getTypeMeta(h.category, h.subType).name,
    h.brand,
    h.code,
    h.qty,
    h.balanceAfter,
    h.usedWhere || '-',
    h.position || '-',
    h.pic || '-',
    h.note || '-'
  ]);
  downloadCSV(`log_warehouse_bearing_seal_${getTodayStr()}.csv`, headers, rows);
  showToast('CSV log warehouse berhasil diunduh.');
}

/* =====================================================================
   MODAL CLOSE & GLOBAL BINDINGS
   ===================================================================== */
function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
}

// Close modal on backdrop click or Escape
document.addEventListener('click', e => {
  if (e.target.classList?.contains('modal-backdrop')) {
    e.target.classList.add('hidden');
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(m => m.classList.add('hidden'));
  }
});

// Expose handlers for inline HTML event attributes
Object.assign(window, {
  switchTab,
  setLowStockFilter,
  resetFilter,
  renderDashboard,
  renderBearingView,
  renderSealView,
  renderHistory,
  setBearingViewMode,
  selectBearingTypeChip,
  selectSealTypeChip,
  jumpToBearingType,
  testSampleCode,
  runCodeChecker,
  filterHistoryByMachine,
  openNewItemModal,
  openNewItemModalWithType,
  openEditItemModal,
  onItemCategoryChange,
  markManualTypeOverride,
  updateLiveDetection,
  handleSaveItem,
  openDeleteItemModal,
  confirmDeleteItem,
  openTransactionModal,
  handleTransactionSubmit,
  openEditHistoryModal,
  handleEditHistorySubmit,
  handleDeleteHistory,
  openSettingsModal,
  toggleSyncConfigFields,
  saveSyncSettings,
  forceRefreshFromServer,
  downloadDefaultStockJson,
  exportBackupJson,
  handleImportBackupJson,
  confirmClearAllData,
  confirmResetDemoData,
  exportStockCSV,
  exportHistoryCSV,
  closeModal
});

// Initialize
function boot() {
  const txDate = document.getElementById('tx-date');
  if (txDate) txDate.value = todayStr;
  switchTab('home');
  initSyncEngine();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
