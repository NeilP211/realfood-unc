/* Real Food UNC :: front-end. Loads scraped inventory + verified claims, renders everything. */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const state = { dishes: [], meta: null, claims: null, cat: 'all', search: '', halalOnly: false, wholeOnly: true, sortKey: 'days_served', sortDir: -1, flaggedNames: new Set() };

async function loadJSON(path) {
  try { const r = await fetch(path, { cache: 'no-store' }); if (!r.ok) return null; return await r.json(); }
  catch (e) { return null; }
}

function dishByName(name) {
  if (!name) return null;
  const n = name.toLowerCase();
  return state.dishes.find((d) => d.food_name.toLowerCase() === n)
    || state.dishes.find((d) => d.food_name.toLowerCase().includes(n) || n.includes(d.food_name.toLowerCase()));
}

/* ---------- hero ---------- */
function renderStats() {
  const m = state.meta; if (!m) return;
  const cells = [
    [m.dates_with_data, 'menu days analyzed'],
    [m.total_distinct_dishes.toLocaleString(), 'distinct dishes'],
    [m.whole_food_dishes.toLocaleString(), 'whole foods catalogued'],
    [m.halls.length, 'dining halls'],
  ];
  const band = $('#statband'); band.innerHTML = '';
  for (const [big, lbl] of cells) {
    const s = el('div', 'stat'); s.appendChild(el('div', 'big', esc(big))); s.appendChild(el('div', 'lbl', esc(lbl))); band.appendChild(s);
  }
  $('#scopeNote').textContent = `Scope: Spring 2026, ${m.first_date} to ${m.last_date}. Source: public Carolina Dining menu feed.`;
  $('#footDates').textContent = `${m.first_date} to ${m.last_date}, ${m.dates_with_data} days`;
}

function renderAsks() {
  const box = $('#asks');
  const asks = state.claims?.hero_asks;
  if (!asks?.length) { box.innerHTML = '<p class="loading">Loading the asks...</p>'; return; }
  box.innerHTML = '';
  asks.forEach((a, i) => {
    const c = el('div', 'ask-card');
    c.appendChild(el('div', 'ask-n', `ASK ${String(i + 1).padStart(2, '0')}`));
    c.appendChild(el('p', null, esc(a)));
    box.appendChild(c);
  });
}

/* ---------- receipts ---------- */
function renderStrongFlags() {
  const box = $('#strongFlags');
  const flags = state.claims?.strong_flags;
  if (!flags?.length) { box.innerHTML = '<p class="loading">Verifying claims against the labels...</p>'; return; }
  box.innerHTML = '';
  for (const f of flags) {
    const dish = dishByName(f.dish);
    if (dish) state.flaggedNames.add(dish.food_name.toLowerCase());
    const card = el('div', 'receipt');
    card.appendChild(el('div', 'stamp', 'FLAG'));
    const top = el('div', 'r-top');
    top.appendChild(el('div', 'r-dish', esc(f.dish)));
    const freq = dish ? `${dish.days_served} days<br>this term${dish.halal ? '<br>HALAL' : ''}` : '';
    top.appendChild(el('div', 'r-freq', freq));
    card.appendChild(top);
    if (f.label_string) card.appendChild(el('div', 'r-label', esc(f.label_string)));
    card.appendChild(el('div', 'r-problem', esc(f.problem)));
    card.appendChild(el('div', 'r-fix', 'Real kitchen: ' + esc(f.real_kitchen_fix)));
    if (f.citation) card.appendChild(el('div', 'r-cite', esc(f.citation)));
    box.appendChild(card);
  }
}

function renderChips(sel, items, mapper, loadingMsg) {
  const box = $(sel);
  if (!items?.length) { box.innerHTML = `<p class="loading">${loadingMsg}</p>`; return; }
  box.innerHTML = '';
  for (const it of items) {
    const { title, body } = mapper(it);
    const c = el('div', 'chip');
    c.appendChild(el('b', null, esc(title)));
    c.appendChild(el('span', null, esc(body)));
    box.appendChild(c);
  }
}

/* ---------- oil ---------- */
function renderOil() {
  const oil = state.claims?.oil_section;
  const blend = $('#oilBlend');
  if (!oil) { blend.innerHTML = '<p class="loading">Breaking down the oil...</p>'; return; }
  blend.innerHTML = '';
  const bar = el('div', 'oil-bar');
  bar.appendChild(el('div', 'seg-seed', '90% refined seed oils')); bar.firstChild.style.flex = '9';
  bar.appendChild(el('div', 'seg-olive', '10% olive')); bar.lastChild.style.flex = '1';
  blend.appendChild(bar);
  blend.appendChild(el('div', 'oil-caption', esc(oil.blend_breakdown)));

  const lead = $('#oilLead'); lead.innerHTML = '';
  (oil.lead_arguments || []).forEach((a) => {
    const d = el('div', 'arg');
    d.appendChild(el('b', null, esc(a.point)));
    d.appendChild(el('p', null, esc(a.detail)));
    if (a.citation) d.appendChild(el('div', 'cite', esc(a.citation)));
    lead.appendChild(d);
  });
  const theory = $('#oilTheory'); theory.innerHTML = '';
  (oil.deeper_theory || []).forEach((a) => {
    const d = el('div', 'arg');
    d.appendChild(el('b', null, esc(a.point)));
    d.appendChild(el('p', null, esc(a.detail)));
    theory.appendChild(d);
  });
}

/* ---------- closing asks ---------- */
function renderAskList() {
  const box = $('#askList');
  const asks = state.claims?.hero_asks;
  if (!asks?.length) { box.innerHTML = '<li class="loading">Loading...</li>'; return; }
  box.innerHTML = '';
  asks.forEach((a) => box.appendChild(el('li', null, esc(a))));
  $('#signoff').textContent = state.claims?.signoff || 'Real food. Real labels. That is the whole ask.';
}

/* ---------- inventory ---------- */
const CATS = ['all', 'protein', 'dairy', 'starch', 'fruit', 'vegetable'];
function renderCatFilters() {
  const box = $('#catFilters'); box.innerHTML = '';
  for (const c of CATS) {
    const b = el('button', 'cat-btn' + (c === state.cat ? ' active' : ''), c === 'all' ? 'all whole foods' : c);
    b.onclick = () => { state.cat = c; renderCatFilters(); renderTable(); };
    box.appendChild(b);
  }
}
function filteredDishes() {
  let rows = state.dishes.slice();
  if (state.wholeOnly) rows = rows.filter((d) => d.is_whole_food);
  if (state.cat !== 'all') rows = rows.filter((d) => d.category === state.cat);
  if (state.halalOnly) rows = rows.filter((d) => d.halal);
  if (state.search) { const q = state.search.toLowerCase(); rows = rows.filter((d) => d.food_name.toLowerCase().includes(q)); }
  const k = state.sortKey, dir = state.sortDir;
  rows.sort((a, b) => {
    let va = a[k], vb = b[k];
    if (typeof va === 'string') return va.localeCompare(vb) * dir;
    va = va ?? -1; vb = vb ?? -1; return (va - vb) * dir;
  });
  return rows;
}
function renderTable() {
  const rows = filteredDishes();
  const body = $('#invBody'); body.innerHTML = '';
  $('#invCount').textContent = `${rows.length.toLocaleString()} dishes shown`;
  const frag = document.createDocumentFragment();
  for (const d of rows.slice(0, 600)) {
    const tr = el('tr');
    if (state.flaggedNames.has(d.food_name.toLowerCase())) tr.className = 'flagged-row';
    tr.appendChild(el('td', null, esc(d.food_name)));
    tr.appendChild(el('td', null, `<span class="cat-pill cat-${d.category}">${esc(d.category)}</span>`));
    tr.appendChild(el('td', null, String(d.days_served)));
    tr.appendChild(el('td', null, d.calories_kcal != null ? String(d.calories_kcal) : '-'));
    tr.appendChild(el('td', null, d.halal ? '<span class="halal-yes">yes</span>' : ''));
    const tags = [];
    if (d.dietary_preferences) tags.push(`<span class="tags">${esc(d.dietary_preferences)}</span>`);
    if (d.allergens) tags.push(`<span class="tags allergen">contains: ${esc(d.allergens)}</span>`);
    tr.appendChild(el('td', null, tags.join('<br>')));
    frag.appendChild(tr);
  }
  body.appendChild(frag);
  if (rows.length > 600) { const tr = el('tr'); tr.appendChild(el('td', 'loading', `+ ${(rows.length - 600).toLocaleString()} more (narrow your filters)`)); tr.firstChild.colSpan = 6; body.appendChild(tr); }
}
function wireTableControls() {
  $('#search').addEventListener('input', (e) => { state.search = e.target.value; renderTable(); });
  $('#halalOnly').addEventListener('change', (e) => { state.halalOnly = e.target.checked; renderTable(); });
  $('#wholeOnly').addEventListener('change', (e) => { state.wholeOnly = e.target.checked; renderTable(); });
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (state.sortKey === k) state.sortDir *= -1; else { state.sortKey = k; state.sortDir = (k === 'food_name' || k === 'category') ? 1 : -1; }
      document.querySelectorAll('th[data-sort]').forEach((x) => x.classList.remove('sorted-asc', 'sorted-desc'));
      th.classList.add(state.sortDir === 1 ? 'sorted-asc' : 'sorted-desc');
      renderTable();
    });
  });
}

/* ---------- boot ---------- */
async function boot() {
  renderCatFilters(); wireTableControls();
  const [dishes, meta] = await Promise.all([loadJSON('data/dishes.json'), loadJSON('data/meta.json')]);
  state.dishes = dishes || []; state.meta = meta;
  renderStats(); renderTable();

  state.claims = await loadJSON('data/claims.json');
  renderStrongFlags();
  renderChips('#mentions', state.claims?.mentions, (m) => ({ title: m.item, body: m.note }), 'Reviewing the minor flags...');
  renderChips('#doNotAttack', state.claims?.do_not_attack, (m) => ({ title: m.additive, body: m.why_benign }), 'Confirming what to leave alone...');
  renderChips('#cleanPraise', state.claims?.clean_praise, (m) => ({ title: m.dish, body: m.why }), 'Loading...');
  renderChips('#doNotClaim', state.claims?.do_not_claim, (m) => ({ title: m.claim, body: m.reason }), 'Loading our self-corrections...');
  renderOil();
  renderAsks(); renderAskList();
  renderTable(); // re-run so flagged rows get marked after claims load
}
boot();
