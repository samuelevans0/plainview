// Options page checks: search, a toggle, renamed-id migration, own export/import round trip, reset, and narrow layout.
// Usage: node run-options.js [saved settings file to migrate] (or PV_SETTINGS; default: the test baseline).
const fs = require('fs');
const path = require('path');
const { Y, baseline, launch, extId } = require('./lib');

const OUT = path.join(__dirname, 'out');
const SOURCE = process.argv[2] || process.env.PV_SETTINGS;
const start = SOURCE ? JSON.parse(fs.readFileSync(SOURCE, 'utf8')).values : baseline();
// Stored values as an older version saved them: renamed settings under their old ids, set away from the default.
const old = { ...start }, expected = { ...start };
for (const [from, to] of Object.entries(Y.RENAMED)) {
  const e = Y.BY_ID[to];
  const v = e.type === 'bool' ? !e.default : to in start ? start[to] : start[from];
  delete old[to]; old[from] = v; delete expected[from]; expected[to] = v;
}
const results = [];
const check = (name, ok, evidence) => { results.push({ name, status: ok ? 'verified' : 'failed', evidence }); console.log(ok ? 'PASS' : 'FAIL', name, '-', evidence); };
const same = (a, b) => Object.keys(b).every(k => a[k] === b[k]);

(async () => {
  const { ctx, opt, setValues } = await launch({ profile: 'profile-b', width: 1000, height: 900 });
  const get = () => opt.evaluate(() => chrome.storage.local.get('values').then(r => r.values || {}));
  const fresh = async v => { await setValues(v); await opt.reload(); await opt.waitForSelector('#list .row', { timeout: 5000 }).catch(() => {}); };
  const defaults = Y.defaults();

  // Registry: every setting has its own id and a label, and each site has its on/off switch.
  const ids = Y.ALL.map(e => e.id), bad = Y.ALL.filter(e => !/^[a-z]+\.[A-Za-z0-9]+$/.test(e.id) || typeof e.label !== 'string' || !e.label.trim());
  const switches = Y.SITES.filter(([site]) => Y.ALL.some(e => e.id === 'sites.' + site && e.siteSwitch === site));
  check('Every setting has its own id and a label', bad.length === 0 && new Set(ids).size === ids.length && switches.length === Y.SITES.length,
    `${ids.length} settings, ${ids.length - new Set(ids).size} repeated ids, ${bad.length} malformed${bad[0] ? ' (' + bad[0].id + ')' : ''}, ${switches.length}/${Y.SITES.length} site switches`);

  // Search
  await fresh(baseline());
  const all = await opt.textContent('#count');
  await opt.fill('#q', 'shorts');
  await opt.waitForTimeout(300);
  const some = await opt.textContent('#count');
  const visible = await opt.evaluate(() => [...document.querySelectorAll('#list .row')].filter(r => r.offsetParent).map(r => r.dataset.search));
  check('Search filters the list', visible.length > 0 && visible.length < Y.ALL.length && visible.every(t => t.includes('short')), `"${all}" -> "${some}", ${visible.length} rows shown, all mention shorts`);
  await opt.fill('#q', 'zzzznothing'); await opt.waitForTimeout(300);
  const none = await opt.textContent('#count');
  check('Search with no match', /^0 /.test(none.trim()), `"${none}"`);
  await opt.fill('#q', '');

  // Toggle one switch and see storage change, then a select.
  const id = 'header.logo';
  await opt.click(`label[for="opt-header-logo"]`);
  await opt.waitForTimeout(300);
  const afterToggle = (await get())[id];
  check('Switch saves to storage', afterToggle === true, `${id} = ${afterToggle}`);
  // Click the switch itself (the drawn track), not its label text.
  const box = await opt.locator('#opt-header-logo + .track').boundingBox();
  await opt.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await opt.waitForTimeout(300);
  const afterTrack = (await get())[id];
  check('Clicking the switch itself toggles it', afterTrack === false && !(await opt.isChecked('#opt-header-logo')), `${id} = ${afterTrack}`);
  await opt.click(`label[for="opt-header-logo"]`);
  await opt.waitForTimeout(300);
  await opt.selectOption('#opt-global-quality', 'hd720');
  await opt.waitForTimeout(300);
  check('Select saves to storage', (await get())['global.quality'] === 'hd720', `global.quality = ${(await get())['global.quality']}`);
  await opt.click('#tabs button[data-site="x"]');
  await opt.fill('#opt-xhome-titled', "Today's News, Live on X");
  await opt.waitForTimeout(700);
  check('Text list saves to storage', (await get())['xhome.titled'] === "Today's News, Live on X", `xhome.titled = ${(await get())['xhome.titled']}`);
  await opt.fill('#opt-xhome-titled', '');
  await opt.waitForTimeout(700);
  await opt.click('#tabs button[data-site="youtube"]');

  // Renamed ids: values saved under old ids move to the new ids once, nothing else changes.
  await setValues(old); await opt.reload(); await opt.waitForSelector('#list .row', { timeout: 5000 }).catch(() => {});
  await opt.waitForTimeout(300);
  const moved = await get();
  const lost = Object.keys(expected).filter(k => moved[k] !== expected[k]);
  const left = Object.keys(Y.RENAMED).filter(k => k in moved);
  check('Old setting ids migrate to the new ids', lost.length === 0 && left.length === 0 && Object.keys(moved).length === Object.keys(expected).length,
    `${Object.keys(Y.RENAMED).length} renamed ids; ${Object.keys(moved).length} values stored (expected ${Object.keys(expected).length}); differing ${lost.length}; old ids left ${left.length}`);
  const shown = await opt.evaluate(id => document.getElementById(id)?.checked, 'opt-' + Y.BY_ID['home.shortsShelf'].id.replace('.', '-'));
  check('Migrated value shows on the switch', shown === expected['home.shortsShelf'], `home.shortsShelf switch ${shown}, stored ${moved['home.shortsShelf']}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'old-export.json'), JSON.stringify({ format: 'yt-declutter', version: 1, values: old }));
  await fresh(baseline());
  await opt.setInputFiles('#importFile', path.join(OUT, 'old-export.json'));
  await opt.waitForTimeout(600);
  const fromFile = await get();
  const fileLost = Object.keys(expected).filter(k => fromFile[k] !== expected[k]);
  check('Importing an older export file uses the new ids', fileLost.length === 0 && !Object.keys(Y.RENAMED).some(k => k in fromFile), `differing ${fileLost.length}; ${(await opt.textContent('#report')).trim()}`);

  // Own export, change things, import the file back
  const custom = { ...defaults, 'header.logo': true, 'global.quality': 'hd1080' };
  await fresh(custom);
  const [dl] = await Promise.all([opt.waitForEvent('download'), opt.click('#export')]);
  const file = path.join(OUT, 'export-test.json');
  await dl.saveAs(file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  check('Export file format', exported.format === 'yt-declutter' && exported.values['global.quality'] === 'hd1080', `${dl.suggestedFilename()}, ${Object.keys(exported.values).length} values`);
  await fresh(baseline());
  await opt.setInputFiles('#importFile', file);
  await opt.waitForTimeout(600);
  check('Own import restores the exported settings', same(await get(), custom), (await opt.textContent('#report')).trim());
  fs.writeFileSync(path.join(OUT, 'bad.json'), '{"hello":1}');
  await opt.setInputFiles('#importFile', path.join(OUT, 'bad.json'));
  await opt.waitForTimeout(400);
  check('Wrong file is rejected', /not a Plainview settings export/i.test(await opt.textContent('#report')) && same(await get(), custom), (await opt.textContent('#report')).trim());

  // Reset, with the confirm dialog cancelled then accepted
  opt.once('dialog', d => d.dismiss());
  await opt.click('#reset'); await opt.waitForTimeout(300);
  const kept = same(await get(), custom);
  opt.once('dialog', d => d.accept());
  await opt.click('#reset'); await opt.waitForTimeout(400);
  check('Reset asks first, then restores defaults', kept && same(await get(), defaults), `cancel kept settings: ${kept}`);

  // Master switch reflects and saves
  await opt.click('label:has(#enabled)');
  await opt.waitForTimeout(300);
  check('Master switch saves', (await get())['global.enabled'] === false, `global.enabled = ${(await get())['global.enabled']}`);
  await opt.click('label:has(#enabled)');

  // Narrow widths: the popup is at least 380px wide by design (body min-width), so check from there.
  for (const w of [380, 420]) {
    await opt.setViewportSize({ width: w, height: 700 });
    await opt.waitForTimeout(200);
    const over = await opt.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`No sideways scroll at ${w}px`, over <= 0, `overflow ${over}px`);
  }
  await opt.screenshot({ path: path.join(OUT, 'options-400.png') });
  await opt.setViewportSize({ width: 1000, height: 900 });
  await opt.emulateMedia({ colorScheme: 'dark' });
  await opt.screenshot({ path: path.join(OUT, 'options-dark.png') });

  fs.writeFileSync(path.join(OUT, 'options-results.json'), JSON.stringify(results, null, 1));
  await ctx.close();
})();
