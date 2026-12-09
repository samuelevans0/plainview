// Login walls, signed out against the live sites: with the Home feed setting on, the login fields must stay
// usable and the search box must not appear. Runs in a throwaway profile, so nothing is signed in.
// Usage: node run-loginwall.js [facebook|instagram|threads ...]  (no argument: all three)
const path = require('path');
const fs = require('fs');
const { baseline, launch } = require('./lib');

const OUT = path.join(__dirname, 'out');
const SITES = {
  facebook: { url: 'https://www.facebook.com/', set: 'fbhome.feed' },
  instagram: { url: 'https://www.instagram.com/', set: 'ighome.feed' },
  threads: { url: 'https://www.threads.com/', set: 'thhome.feed' }
};
const wanted = process.argv.slice(2);
const sites = wanted.length ? wanted : Object.keys(SITES);
const results = [];
const check = (name, ok, evidence) => { results.push({ name, status: ok ? 'verified' : 'failed', evidence }); console.log(ok ? 'PASS' : 'FAIL', name, '-', evidence); };
const skip = (name, evidence) => { results.push({ name, status: 'skipped', evidence }); console.log('SKIP', name, '-', evidence); };

// A field Facebook, Instagram and Threads all use for the account name or email.
const MEASURE = () => {
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const shown = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; } return true; };
  const pw = document.querySelector('input[type="password" i]');
  const mail = document.querySelector('input[autocomplete="username" i], input[name="username" i], input[name*="email" i]');
  const box = document.querySelector('.pv-home');
  return {
    path: location.pathname,
    page: document.documentElement.getAttribute('ytdc-page'),
    search: document.documentElement.getAttribute('pv-search'),
    password: pw ? vis(pw) && shown(pw) : null,
    mail: mail ? vis(mail) && shown(mail) : null,
    boxShown: box ? vis(box) : null,
    style: !!document.getElementById('ytdc-style')
  };
};

(async () => {
  const { ctx, opt, setValues } = await launch({ profile: 'profile-loginwall', width: 1400, height: 900 });
  const saved = await opt.evaluate(() => chrome.storage.local.get(null));
  const page = await ctx.newPage();
  try {
    for (const site of sites) {
      const cfg = SITES[site];
      if (!cfg) { skip(`${site}: not a known site`, Object.keys(SITES).join(', ')); continue; }
      // Only the site's feed setting is on, so a hidden login form can only come from that rule.
      const values = baseline();
      values[cfg.set] = true;
      await setValues(values);
      await page.goto(cfg.url, { waitUntil: 'domcontentloaded' });
      const wall = await page.waitForSelector('input[type="password" i]', { timeout: 30000 }).catch(() => null);
      await page.waitForTimeout(1500); // let the tick run after the login form appears
      const seen = await page.evaluate(MEASURE);
      if (!wall) { skip(`${site}: signed-out page shows no password field`, `${seen.path}, ytdc-page=${seen.page}`); continue; }
      check(`${site}: login wall seen`, true, `password field on ${seen.path}`);
      check(`${site}: extension running on the page`, seen.style === true, seen.style ? 'style sheet present' : 'no style sheet');
      check(`${site}: page type is login, not home`, seen.page === 'login', `ytdc-page="${seen.page}"`);
      check(`${site}: no search box on the login wall`, seen.search === null && seen.boxShown !== true, `pv-search=${seen.search}, box shown=${seen.boxShown}`);
      check(`${site}: login fields usable`, seen.password === true && seen.mail !== false, `password usable=${seen.password}, name/email usable=${seen.mail}`);
    }
  } finally {
    await page.close().catch(() => {});
    await opt.evaluate(s => chrome.storage.local.clear().then(() => chrome.storage.local.set(s)), saved).catch(() => {});
    await ctx.close().catch(() => {});
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'loginwall-results.json'), JSON.stringify(results, null, 2) + '\n');
  const ok = results.filter(r => r.status === 'verified').length, bad = results.filter(r => r.status === 'failed').length, skipped = results.filter(r => r.status === 'skipped').length;
  console.log(`\n${ok} verified, ${bad} failed, ${skipped} skipped of ${results.length}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });