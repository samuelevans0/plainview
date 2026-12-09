const { SITES, siteOf, GROUPS, ALL, BY_ID, defaults } = globalThis.YTDC;
const SITE_NAME = Object.fromEntries(SITES);
let site = 'youtube';
try { if (SITE_NAME[localStorage.getItem('site')]) site = localStorage.getItem('site'); } catch {}
let values = defaults();
const $ = s => document.querySelector(s);

const save = () => chrome.storage.local.set({ values });

function render() {
  const tabs = $('#tabs');
  tabs.textContent = '';
  for (const [id, name] of SITES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.site = id;
    b.textContent = name;
    b.addEventListener('click', () => { site = id; try { localStorage.setItem('site', id); } catch {} $('#q').value = ''; render(); });
    tabs.append(b);
  }
  const list = $('#list');
  list.textContent = '';
  for (const [g, title] of GROUPS) {
    const items = ALL.filter(e => e.group === g && !e.master);
    if (!items.length) continue;
    const sec = document.createElement('section');
    sec.className = 'group';
    sec.dataset.group = g;
    sec.dataset.site = siteOf(g);
    sec.innerHTML = `<h2></h2><div class="rows"></div>`;
    sec.querySelector('h2').textContent = title;
    sec.dataset.title = title;
    const rows = sec.querySelector('.rows');
    const searchTitle = `${SITE_NAME[siteOf(g)]} ${title}`;
    for (const e of items) rows.append(row(e, searchTitle));
    list.append(sec);
  }
  $('#enabled').checked = !!values['global.enabled'];
  filter();
}

function siteState() {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', String(b.dataset.site === site));
  const on = values['sites.' + site] !== false;
  $('#siteOn').checked = on;
  $('#siteOnLabel').textContent = `On for ${SITE_NAME[site]}`;
  document.body.classList.toggle('off', !values['global.enabled'] || !on);
  // Mark the preset the current values match, if any.
  const levelled = ALL.filter(e => e.site === site && e.level && e.type === 'bool');
  for (const b of document.querySelectorAll('.presets button'))
    b.setAttribute('aria-pressed', String(levelled.every(e => !!values[e.id] === (e.level <= +b.dataset.level))));
}

// A preset switches on every setting of this site at or below its level and off the ones above it.
// Settings without a level (layout, fonts, choices) are left as they are.
let undo = null;
function preset(level) {
  const before = { ...values };
  let changed = 0;
  for (const e of ALL) {
    if (e.site !== site || !e.level || e.type !== 'bool') continue;
    const v = e.level <= level;
    if (values[e.id] !== v) { values[e.id] = v; changed++; }
  }
  save();
  render();
  undo = changed ? before : null;
  const name = ['', 'Light', 'Recommended', 'Strict'][level];
  $('#presetNote').innerHTML = changed ? `${name} applied to ${esc(SITE_NAME[site])}: ${changed} setting${changed === 1 ? '' : 's'} changed. <button type="button" class="link" id="undo">Undo</button>` : `${name} was already in place.`;
  $('#undo')?.addEventListener('click', () => { values = undo; undo = null; save(); render(); $('#presetNote').textContent = 'Preset undone.'; });
}

function row(e, groupTitle) {
  const r = document.createElement('div');
  r.className = 'row';
  r.dataset.search = `${e.label} ${groupTitle}`.toLowerCase();
  const id = 'opt-' + e.id.replace('.', '-');
  const label = document.createElement('label');
  label.className = 'label';
  label.htmlFor = id;
  label.textContent = e.label;
  r.append(label);
  if (e.skipped) {
    r.classList.add('skipped');
    const n = document.createElement('span');
    n.className = 'note';
    n.textContent = e.skipped;
    label.append(n);
    return r;
  }
  let control;
  if (e.type === 'text') {
    r.classList.add('text-row');
    control = document.createElement('input');
    control.type = 'text';
    control.id = id;
    control.spellcheck = false;
    control.autocomplete = 'off';
    control.placeholder = e.placeholder ? 'e.g. ' + e.placeholder : 'Titles, separated by commas';
    control.value = values[e.id] || '';
    let t;
    control.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => set(e, control.value, r), 400); });
    control.addEventListener('change', () => { clearTimeout(t); set(e, control.value, r); });
    r.append(control);
  } else if (e.type === 'select') {
    control = document.createElement('select');
    control.id = id;
    for (const [v, t] of e.options) control.add(new Option(t, v));
    control.value = values[e.id];
    control.addEventListener('change', () => set(e, control.value, r));
    r.append(control);
  } else {
    const sw = document.createElement('span');
    sw.className = 'switch';
    sw.innerHTML = '<input type="checkbox"><span class="track"></span>';
    control = sw.querySelector('input');
    control.id = id;
    control.checked = !!values[e.id];
    control.addEventListener('change', () => set(e, control.checked, r));
    r.append(sw);
  }
  r.classList.toggle('changed', values[e.id] !== e.default);
  return r;
}

function set(e, v, r) {
  values[e.id] = v;
  r.classList.toggle('changed', v !== e.default);
  siteState();
  save();
}

function filter() {
  const q = $('#q').value.trim().toLowerCase();
  document.body.classList.toggle('searching', !!q);
  siteState();
  let shown = 0;
  for (const sec of document.querySelectorAll('section.group')) {
    if (!q && sec.dataset.site !== site) { sec.hidden = true; continue; }
    sec.querySelector('h2').textContent = q ? `${SITE_NAME[sec.dataset.site]}: ${sec.dataset.title}` : sec.dataset.title;
    let any = false;
    for (const r of sec.querySelectorAll('.row')) {
      const hit = !q || q.split(/\s+/).every(w => r.dataset.search.includes(w));
      r.hidden = !hit;
      if (hit) { any = true; shown++; }
    }
    sec.hidden = !any;
  }
  $('#count').textContent = q ? `${shown} matching setting${shown === 1 ? '' : 's'} across all sites` : `${shown} ${SITE_NAME[site]} settings`;
}

function report(html) { $('#report').innerHTML = html; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Own export / import
function exportOwn() {
  const blob = new Blob([JSON.stringify({ format: 'yt-declutter', version: 1, values }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `plainview-settings-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importOwn(text) {
  let d;
  try { d = JSON.parse(text); } catch { d = null; }
  if (!d || d.format !== 'yt-declutter' || typeof d.values !== 'object') { report('<p>That file is not a Plainview settings export.</p>'); return; }
  const unknown = [];
  for (const [k, v] of Object.entries(YTDC.migrate(d.values).values)) {
    const e = BY_ID[k];
    if (!e || e.skipped) { unknown.push(k); continue; }
    if (e.type === 'bool' ? typeof v === 'boolean' : e.type === 'text' ? typeof v === 'string' : e.options.some(o => o[0] === v)) values[k] = v;
    else unknown.push(k);
  }
  save();
  render();
  report(`<p>Settings imported.${unknown.length ? ` Ignored ${unknown.length}: ${unknown.map(esc).join(', ')}` : ''}</p>`);
}

const readFile = (input, fn) => input.addEventListener('change', async () => {
  const f = input.files[0];
  if (f) fn(await f.text());
  input.value = '';
});

$('#q').addEventListener('input', filter);
$('#enabled').addEventListener('change', ev => { values['global.enabled'] = ev.target.checked; siteState(); save(); });
$('#siteOn').addEventListener('change', ev => { values['sites.' + site] = ev.target.checked; siteState(); save(); });
for (const b of document.querySelectorAll('.presets button')) b.addEventListener('click', () => preset(+b.dataset.level));
$('#export').addEventListener('click', exportOwn);
readFile($('#importFile'), importOwn);
$('#reset').addEventListener('click', () => {
  if (!confirm('Reset every setting to the defaults?')) return;
  values = defaults();
  save();
  render();
  report('<p>Reset to defaults.</p>');
});

YTDC.load().then(saved => {
  values = { ...defaults(), ...(saved || {}) };
  render();
  $('#q').focus();
});
