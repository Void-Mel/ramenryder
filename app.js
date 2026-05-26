'use strict';


const TOPPINGS = [
  { id: 'chashu',   label: 'Chashu Pork',     icon: '🥩' },
  { id: 'egg',      label: 'Soft Boiled Egg',  icon: '🥚' },
  { id: 'nori',     label: 'Nori',             icon: '🌿' },
  { id: 'bamboo',   label: 'Bamboo Shoots',    icon: '🎋' },
  { id: 'corn',     label: 'Corn',             icon: '🌽' },
  { id: 'butter',   label: 'Butter',           icon: '🧈' },
  { id: 'mushroom', label: 'Mushrooms',        icon: '🍄' },
  { id: 'scallion', label: 'Scallions',        icon: '🧅' },
  { id: 'bean',     label: 'Bean Sprouts',     icon: '🌱' },
  { id: 'tofu',     label: 'Tofu',             icon: '⬜' },
  { id: 'shrimp',   label: 'Shrimp',           icon: '🦐' },
  { id: 'spinach',  label: 'Spinach',          icon: '🥬' },
  { id: 'sesame',   label: 'Sesame',           icon: '🫙' },
  { id: 'menma',    label: 'Menma',            icon: '🥢' },
  { id: 'fishcake', label: 'Fish Cake',        icon: '🎑' },
  { id: 'garlic',   label: 'Roasted Garlic',   icon: '🧄' },
];

const BROTH_EMOJI = {
  Tonkotsu: '🐷', Shoyu: '🥢', Miso: '🌾',
  Shio: '🌊', Spicy: '🌶️', Black: '⚫',
};
const BROTH_CLASS = {
  Tonkotsu: 'broth-tonkotsu', Shoyu: 'broth-shoyu', Miso: 'broth-miso',
  Shio: 'broth-shio', Spicy: 'broth-spicy', Black: 'broth-black',
};
const SPICE_LABELS = [
  'No Spice', '🌶 Mild', '🌶🌶 Medium',
  '🌶🌶🌶 Hot', '🌶🌶🌶🌶 Very Hot', '💀 Death Level',
];

const SIZE_ADDON = { Regular: 0, Large: 50, XL: 100 };

const VOUCHERS = {
  'STUDENT10': 0.10,
  'SENIOR20':  0.20,
  'PWD50':     0.50,
  'WELCOME20': 0.20,
};

let bowls           = [];
let basePrice       = 295;
let appliedDiscount = 0;
let activeTops  = [];
let editingId   = null;
let viewingId   = null;
let deletingId  = null;
let dbReady     = false;

async function dbLoad() {
  setDbStatus('loading', 'Connecting to database…');
  try {
    const res = await fetch('/api/bowls');
    if (!res.ok) throw new Error();
    bowls = await res.json();
    dbReady = true;
    setDbStatus('ok', `Database connected · ${bowls.length} record${bowls.length !== 1 ? 's' : ''}`);
  } catch (_) {
    bowls = [];
    dbReady = true;
    setDbStatus('error', 'Could not connect — is the server running?');
  }
}

function syncStatus() {
  setDbStatus('ok', `Database synced · ${bowls.length} record${bowls.length !== 1 ? 's' : ''}`);
}

async function apiCreate(bowl) {
  setDbStatus('loading', 'Saving…');
  const res = await fetch('/api/bowls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bowl),
  });
  if (!res.ok) throw new Error('Create failed');
  return res.json();
}

async function apiUpdate(bowl) {
  setDbStatus('loading', 'Saving…');
  const res = await fetch(`/api/bowls/${bowl.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bowl),
  });
  if (!res.ok) throw new Error('Update failed');
  return res.json();
}

async function apiDelete(id) {
  setDbStatus('loading', 'Deleting…');
  const res = await fetch(`/api/bowls/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Delete failed');
}

function setDbStatus(state, text) {
  const dot  = document.getElementById('db-dot');
  const label = document.getElementById('db-text');
  dot.className  = `db-dot ${state}`;
  label.textContent = text;
}


async function submitForm() {
  const name  = q('#f-name').value.trim();
  const price = parseInt(q('#f-price').value);
  const broth  = q('#f-broth').value;
  const noodle = q('#f-noodle').value;
  const spice  = parseInt(q('#f-spice').value);
  const size   = q('#f-size').value;
  const notes  = q('#f-notes').value.trim();

  if (!name)        { toast('Give your bowl a name!', 'err'); q('#f-name').focus(); return; }
  if (!price || price < 1) { toast('Set a valid price!', 'err'); q('#f-price').focus(); return; }

  try {
    if (editingId) {
      const idx = bowls.findIndex(b => b.id === editingId);
      if (idx === -1) return;
      const updated = { ...bowls[idx], name, broth, noodle, spice, size, price, notes, toppings: [...activeTops], updatedAt: now() };
      bowls[idx] = await apiUpdate(updated);
      toast('Bowl updated! ✅');
    } else {
      const bowl = {
        id: uid(),
        name, broth, noodle, spice, size, price,
        status: 'pending',
        notes,
        toppings:  [...activeTops],
        createdAt: now(),
        updatedAt: now(),
      };
      const saved = await apiCreate(bowl);
      bowls.unshift(saved);
      toast('New bowl created! 🍜', 'ok');
    }
  } catch (_) {
    setDbStatus('error', 'Save failed — data may not persist');
    toast('Could not save to database.', 'err');
    return;
  }

  syncStatus();
  closeModal('form-modal');
  renderGrid();
  updateStats();
}

function renderGrid() {
  const grid = q('#ramen-grid');
  grid.innerHTML = '';

  if (!bowls.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🫙</span>
        <h3>Your bowl is empty</h3>
        <p>Start crafting your first custom ramen.</p>
        <button class="btn btn-primary btn-large empty-cta" onclick="openCreate()">Build Your First Ramen</button>
      </div>`;
    return;
  }

  bowls.forEach((bowl, i) => {
    const emoji   = BROTH_EMOJI[bowl.broth] || '🍜';
    const bClass  = BROTH_CLASS[bowl.broth] || 'broth-tonkotsu';
    const status  = bowl.status || 'pending';
    const statusText = { pending: '⏳ Pending', cooking: '🔥 Cooking', done: '✅ Ready to Serve', delivery: '🚗 Out for Delivery' }[status];
    const topLabels = (bowl.toppings || []).slice(0, 3).map(id => {
      const t = TOPPINGS.find(x => x.id === id);
      return t ? `${t.icon} ${t.label}` : '';
    }).filter(Boolean);
    const extra    = bowl.toppings.length > 3 ? ` +${bowl.toppings.length - 3} more` : '';
    const topStr   = topLabels.length ? topLabels.join(', ') + extra : 'No extra toppings';

    const card = document.createElement('div');
    card.className = 'ramen-card';
    card.style.animationDelay = `${i * 0.05}s`;
    card.innerHTML = `
      <div class="card-art">
        ${esc(emoji)}
        <span class="card-broth-badge ${bClass}">${esc(bowl.broth)}</span>
      </div>
      <div class="card-body">
        <div class="card-name">${esc(bowl.name)}</div>
        <span class="card-status status-${status}">${statusText}</span>
        <div class="card-detail">${esc(topStr)}</div>
        <div class="card-spice">${SPICE_LABELS[bowl.spice] || ''} · ${esc(bowl.noodle)} noodles</div>
        <div class="card-footer">
          <div class="card-price">₱${bowl.price}</div>
          <div class="card-actions">
            <button class="icon-btn view-icon" title="View" data-id="${bowl.id}" onclick="openView(event)">
              ${svgEye()}
            </button>
            <button class="icon-btn edit-icon" title="Edit" data-id="${bowl.id}" onclick="openEdit(event)">
              ${svgEdit()}
            </button>
            <button class="icon-btn del del-icon" title="Delete" data-id="${bowl.id}" onclick="openConfirm(event)">
              ${svgTrash()}
            </button>
          </div>
        </div>
      </div>`;
    card.addEventListener('click', e => {
      if (!e.target.closest('.icon-btn')) openViewById(bowl.id);
    });
    grid.appendChild(card);
  });
}

async function confirmDelete() {
  if (!deletingId) return;
  const bowl = bowls.find(b => b.id === deletingId);
  try {
    await apiDelete(deletingId);
    bowls = bowls.filter(b => b.id !== deletingId);
    syncStatus();
    closeModal('confirm-modal');
    renderGrid();
    updateStats();
    toast(`"${bowl?.name}" removed.`, 'err');
  } catch (_) {
    setDbStatus('error', 'Delete failed');
    toast('Could not delete — try again.', 'err');
  }
  deletingId = null;
}

function openCreate() {
  editingId = null;
  q('#modal-form-title').innerHTML = 'Build Your <em>Ramen</em>';
  q('#submit-btn').textContent = '🍜  Add to My Bowls';
  q('#f-name').value   = '';
  q('#f-broth').value  = 'Tonkotsu';
  q('#f-noodle').value = 'Thick Wavy';
  q('#f-spice').value  = 2;
  q('#f-size').value    = 'Regular';
  q('#f-notes').value   = '';
  q('#f-voucher').value = '';
  q('#voucher-msg').textContent = '';
  basePrice = 295;
  appliedDiscount = 0;
  clearToppings();
  syncSpiceLabel();
  syncPriceToSize();
  openModal('form-modal');
}

function openEdit(e) {
  e.stopPropagation();
  const id = e.currentTarget.dataset.id;
  openEditById(id);
}

function openEditById(id) {
  const bowl = bowls.find(b => b.id === id);
  if (!bowl) return;
  editingId = id;
  q('#modal-form-title').innerHTML = 'Edit Your <em>Bowl</em>';
  q('#submit-btn').textContent = '✅  Save Changes';
  q('#f-name').value   = bowl.name;
  q('#f-broth').value  = bowl.broth;
  q('#f-noodle').value = bowl.noodle;
  q('#f-spice').value  = bowl.spice;
  q('#f-size').value    = bowl.size;
  q('#f-notes').value   = bowl.notes || '';
  q('#f-voucher').value = '';
  q('#voucher-msg').textContent = '';
  appliedDiscount = 0;
  basePrice = bowl.price - (SIZE_ADDON[bowl.size] ?? 0);
  setToppings(bowl.toppings || []);
  syncSpiceLabel();
  syncPriceToSize();
  openModal('form-modal');
}

function openView(e) {
  e.stopPropagation();
  openViewById(e.currentTarget.dataset.id);
}

function openViewById(id) {
  const bowl = bowls.find(b => b.id === id);
  if (!bowl) return;
  viewingId = id;

  const emoji = BROTH_EMOJI[bowl.broth] || '🍜';
  const status = bowl.status || 'pending';
  const statusText = { pending: '⏳ Pending', cooking: '🔥 Cooking', done: '✅ Ready to Serve', delivery: '🚗 Out for Delivery' }[status];
  
  q('#view-art-emoji').textContent  = emoji;
  q('#view-name').textContent       = bowl.name;
  q('#view-price').textContent      = `₱${bowl.price}`;
  q('#view-meta').innerHTML = `
    <div class="meta-item"><div class="meta-label">Broth</div><div class="meta-val">${esc(bowl.broth)}</div></div>
    <div class="meta-item"><div class="meta-label">Noodles</div><div class="meta-val">${esc(bowl.noodle)}</div></div>
    <div class="meta-item"><div class="meta-label">Size</div><div class="meta-val">${esc(bowl.size)}</div></div>
    <div class="meta-item"><div class="meta-label">Spice</div><div class="meta-val">${SPICE_LABELS[bowl.spice] || 'N/A'}</div></div>
  `;

  const pills = (bowl.toppings || []).map(tid => {
    const t = TOPPINGS.find(x => x.id === tid);
    return t ? `<span class="topping-pill">${t.icon} ${t.label}</span>` : '';
  }).join('') || '<span style="color:var(--ink-soft);font-size:0.85rem">No extra toppings</span>';
  q('#view-toppings').innerHTML = pills;

  const statusEl = q('#view-status');
  statusEl.className = `view-status ${status}`;
  statusEl.innerHTML = `<div class="view-status-label">Order Status</div><div style="font-size:1.1rem;font-weight:600;">${statusText}</div>`;
  statusEl.style.display = 'block';

  const noteEl = q('#view-note');
  if (bowl.notes) {
    noteEl.style.display = 'block';
    noteEl.textContent   = '📝  ' + bowl.notes;
  } else {
    noteEl.style.display = 'none';
  }

  openModal('view-modal');
}

function openConfirm(e) {
  e.stopPropagation();
  const id = e.currentTarget.dataset.id;
  openConfirmById(id);
}

function openConfirmById(id) {
  const bowl = bowls.find(b => b.id === id);
  deletingId = id;
  q('#confirm-bowl-name').textContent = `"${bowl?.name}" will be gone forever.`;
  openModal('confirm-modal');
}

function openModal(id)  { q(`#${id}`).classList.add('open'); }
function closeModal(id) { q(`#${id}`).classList.remove('open'); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('overlay')) {
    e.target.classList.remove('open');
  }
});

function buildToppingsPicker() {
  const wrap = q('#toppings-picker');
  wrap.innerHTML = TOPPINGS.map(t => `
    <div class="chip" id="chip-${t.id}" data-id="${t.id}" onclick="toggleTopping('${t.id}')">
      <span class="chip-icon">${t.icon}</span>
      <span>${t.label}</span>
    </div>
  `).join('');
}

function toggleTopping(id) {
  const chip = q(`#chip-${id}`);
  const idx  = activeTops.indexOf(id);
  if (idx === -1) {
    activeTops.push(id);
    chip?.classList.add('active');
  } else {
    activeTops.splice(idx, 1);
    chip?.classList.remove('active');
  }
}

function clearToppings() {
  activeTops = [];
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
}

function setToppings(ids) {
  clearToppings();
  ids.forEach(id => {
    activeTops.push(id);
    q(`#chip-${id}`)?.classList.add('active');
  });
}

function syncSpiceLabel() {
  const val = parseInt(q('#f-spice').value);
  q('#spice-readout').textContent = SPICE_LABELS[val] || '';
}

function syncPriceToSize() {
  const size  = q('#f-size').value;
  const full  = basePrice + (SIZE_ADDON[size] ?? 0);
  const final = Math.round(full * (1 - appliedDiscount));
  q('#f-price').value = final;
  updatePriceDisplay(full, final);
}

function updatePriceDisplay(original, final) {
  const origEl  = q('#price-original');
  const finalEl = q('#price-final');
  if (appliedDiscount > 0 && original !== final) {
    origEl.textContent   = `₱${original}`;
    origEl.style.display = 'inline';
    finalEl.textContent  = `₱${final}`;
    finalEl.classList.add('discounted');
  } else {
    origEl.style.display = 'none';
    finalEl.textContent  = `₱${original}`;
    finalEl.classList.remove('discounted');
  }
}

function applyVoucher() {
  const code  = q('#f-voucher').value.trim().toUpperCase();
  const msgEl = q('#voucher-msg');
  if (!code) { appliedDiscount = 0; msgEl.textContent = ''; syncPriceToSize(); return; }
  if (VOUCHERS[code] !== undefined) {
    appliedDiscount       = VOUCHERS[code];
    msgEl.textContent     = `✅ ${Math.round(appliedDiscount * 100)}% discount applied!`;
    msgEl.className       = 'voucher-msg ok';
  } else {
    appliedDiscount       = 0;
    msgEl.textContent     = '❌ Invalid voucher code.';
    msgEl.className       = 'voucher-msg err';
  }
  syncPriceToSize();
}

function updateStats() {
  const n = bowls.length;
  q('#stat-count').textContent  = n;
  q('#count-pill').textContent  = `${n} Bowl${n !== 1 ? 's' : ''}`;
}

function copyCode() {
  navigator.clipboard.writeText('WELCOME20').then(() => {
    toast('Code copied! 📋', 'ok');
  }).catch(() => {
    toast('Failed to copy code', 'err');
  });
}

let toastTimer;
function toast(msg, type = '') {
  const el = q('#toast');
  el.textContent = msg;
  el.className   = `visible ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 3200);
}

const q   = sel => document.querySelector(sel);
const esc = s   => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const uid = ()  => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const now = ()  => new Date().toISOString();

function svgEye()  { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`; }
function svgEdit() { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`; }
function svgTrash(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`; }

async function boot() {
  buildToppingsPicker();
  await dbLoad();
  renderGrid();
  updateStats();
  q('#f-spice').addEventListener('input', syncSpiceLabel);
  q('#f-size').addEventListener('change', syncPriceToSize);
  q('#f-size').addEventListener('input', syncPriceToSize);
  q('#f-price').addEventListener('input', () => {
    const size = q('#f-size').value;
    const raw  = parseInt(q('#f-price').value) || 295;
    basePrice  = Math.max(1, raw - (SIZE_ADDON[size] ?? 0));
  });
}

document.addEventListener('DOMContentLoaded', boot);