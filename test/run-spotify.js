// Spotify checks, signed out against live open.spotify.com: each setting on its own hides its target and
// leaves it alone when off; the Home search box searches; podcast results stay; no sideways scroll.
// Usage: node run-spotify.js
const fs = require('fs');
const path = require('path');
const { Y, baseline, launch } = require('./lib');

const OUT = path.join(__dirname, 'out');
const results = [];
const check = (name, ok, evidence) => { results.push({ name, status: ok ? 'verified' : 'failed', evidence }); console.log(ok ? 'PASS' : 'FAIL', name, '-', evidence); };
const SP = 'https://open.spotify.com';
const QUERY = '/search/joe%20rogan';
// Results shelves for Playlists/Podcasts/Episodes come from the same query.

// Setting -> page and the element it should hide there.
const TARGETS = {
  'sphome.search': ['/', '[data-testid="home-page"]'],
  'sphome.podcasts': ['/', 'nav section:has(a[href^="/genre/podcasts"])'],
  'spother.install': ['/', '[data-testid="global-nav-bar"] a[href="/download"]'],
  'spother.browse': ['/search', '[data-testid="global-nav-bar"] [data-testid="browse-button"]'],
  'spsearch.browse': ['/search', 'section:has([data-testid="grid-container"])'],
  'spsearch.featuring': ['/search/coldplay', 'section[data-testid="component-shelf"]:has(a[href^="/playlist/"]):not(:has([data-testid="top-result-card"]))'],
  'spsearch.profiles': [QUERY, '[data-testid="users-search-entity-shelf"]'],
  'spsearch.genres': [QUERY, '[data-testid="genres-search-entity-shelf"]'],
  'spsearch.audiobooks': [QUERY, '[data-testid="audiobooks-search-entity-shelf"]'],
  'spsearch.playlists': [QUERY, '[data-testid="playlists-search-entity-shelf"]'],
  'spsearch.podcasts': [QUERY, '[data-testid="podcasts-search-entity-shelf"]'],
  'spsearch.episodes': [QUERY, '[data-testid="episodes-search-entity-shelf"]']
};
// Home shelves exist only for some signed-out sessions; checked when present, reported as skipped otherwise.
const OPTIONAL = {
  'sphome.audiobooks': '[data-testid="home-page"] section[data-testid="component-shelf"]:has(a[href^="/audiobook/"])',
  'sphome.popular': '[data-testid="home-page"] section[data-testid="component-shelf"]:is([aria-label^="Popular" i], [aria-label^="Trending" i], [aria-label*="charts" i])',
  'sphome.madeFor': '[data-testid="home-page"] section[data-testid="component-shelf"]:is([aria-label^="Made for" i], [aria-label*="mixes" i])'
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { ctx, setValues } = await launch({ profile: 'profile-sp' });
  const page = await ctx.newPage();
  const go = async p => {
    await page.goto(SP + p, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="footer-div"]', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
  };
  const shown = sel => page.evaluate(s => [...document.querySelectorAll(s)].some(e => e.getBoundingClientRect().height > 0), sel);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // Each setting alone, off then on.
  for (const [id, [p, sel]] of Object.entries(TARGETS)) {
    const v = baseline();
    await setValues(v); await go(p);
    const before = await shown(sel);
    if (!before && id === 'spsearch.featuring') { results.push({ name: Y.BY_ID[id].label, status: 'skipped', evidence: `no Featuring shelf in live ${p} results today` }); console.log('SKIP', id); continue; }
    await setValues({ ...v, [id]: true }); await page.waitForTimeout(800);
    const after = await shown(sel);
    check(`${Y.BY_ID[id].label}`, before && !after, `${p}: target visible off=${before}, on=${after}, overflow ${await overflow()}px`);
  }

  for (const [id, sel] of Object.entries(OPTIONAL)) {
    const v = baseline();
    await setValues(v); await go('/');
    if (!(await shown(sel))) { results.push({ name: Y.BY_ID[id].label, status: 'skipped', evidence: 'shelf not on signed-out Home' }); console.log('SKIP', id); continue; }
    await setValues({ ...v, [id]: true }); await page.waitForTimeout(800);
    check(Y.BY_ID[id].label, !(await shown(sel)), 'Home shelf hidden when on');
  }

  // Heading tags: insert a fake Now Playing panel and check each tag hides only its card.
  await setValues({ ...baseline(), 'spnpv.about': true, 'spnpv.merch': true, 'spvideo.shelves': true }); await go('/');
  await page.evaluate(() => { const a = document.createElement('aside'); a.id = 't-npv';
    a.innerHTML = ['About the artist', 'Credits', 'Merch', 'Music videos'].map(t => `<section style="height:40px"><h2>${t}</h2></section>`).join(''); document.body.append(a); });
  await page.waitForTimeout(800);
  const cards = await page.evaluate(() => [...document.querySelectorAll('#t-npv section')].map(s => s.getBoundingClientRect().height));
  check('Now Playing cards hidden by heading', cards.join() === '0,40,0,0', `heights About/Credits/Merch/Music videos: ${cards.join(', ')}`);

  // Video hiding cannot be played signed out; check the rule exists and applies to a test video.
  await setValues({ ...baseline(), 'spvideo.hideVideo': true }); await go('/');
  const vid = await page.evaluate(() => { const v = document.createElement('video'); v.style.cssText = 'width:200px;height:100px'; document.body.append(v); const h = v.getBoundingClientRect().height; v.remove(); return h; });
  check('Hide all video hides video elements', vid === 0, `test <video> height ${vid}px (real video podcasts need a signed-in check)`);

  // Defaults: Home box, then a search through it.
  await setValues(Y.defaults()); await go('/');
  await page.screenshot({ path: path.join(OUT, 'sp-home.png') });
  const NATIVE = '[data-testid="search-input"]';
  const bar = () => page.evaluate(() => { const f = document.querySelector('[data-testid="search-input"]').closest('form'); const r = f.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), focused: document.activeElement?.matches('[data-testid="search-input"]'), vw: innerWidth, vh: innerHeight }; });
  const box = await bar();
  check('Home moves Spotify\'s own search bar to the middle', box.y > 250 && box.w >= 500 && Math.abs(box.x - box.vw / 2) < 250 && !(await shown('[data-testid="home-page"]')), JSON.stringify(box));
  check('Home search bar has focus', box.focused, `focused=${box.focused}`);
  // Chips row and suggestions dropdown do not exist signed out; insert stand-ins with the same shape.
  await page.evaluate(() => { const m = document.querySelector('main'); const r = document.createElement('div'); r.id = 't-chips';
    r.innerHTML = '<button>All</button><button>Music</button><button>Podcasts</button>'; m.prepend(r);
    const d = document.createElement('div'); d.id = 'search-dropdown'; d.style.height = '200px'; d.textContent = 'Recent searches'; document.body.append(d); });
  await page.waitForTimeout(800);
  check('Home filter chips hidden in search-bar mode', !(await shown('#t-chips')), 'stand-in chip row hidden');
  check('Search suggestions and recents hidden (default)', !(await shown('#search-dropdown')), 'stand-in #search-dropdown hidden');
  await setValues({ ...Y.defaults(), 'spsearch.suggestions': false }); await page.waitForTimeout(800);
  check('Suggestions show when that toggle is off', await shown('#search-dropdown'), 'stand-in #search-dropdown visible');
  await setValues(Y.defaults()); await page.evaluate(() => { document.getElementById('t-chips').remove(); document.getElementById('search-dropdown').remove(); });
  await page.click(NATIVE);
  await page.keyboard.type('coldplay', { delay: 40 });
  await page.waitForTimeout(1500);
  const typing = await bar();
  check('Typing alone stays on Home with the bar in the middle (no results or loading list)', new URL(page.url()).pathname === '/' && typing.y > 250 && !(await shown('main [role="row"], [data-testid="grid-search-results"]')), `${page.url()} ${JSON.stringify(typing)}`);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/search\/coldplay/, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2500);
  check('Typing in the middle bar and Enter opens results', /\/search\/coldplay/.test(page.url()) && await shown('[data-testid="top-result-card"]'), page.url());
  check('Podcasts stay in results', await shown('[data-testid="podcasts-search-entity-shelf"]') && await shown('main a[href$="/podcastAndEpisodes"]'), 'Podcasts shelf and chip visible');
  const top = await bar();
  check('Search bar back in the top bar on results', top.y < 100, JSON.stringify(top));
  await page.screenshot({ path: path.join(OUT, 'sp-results.png') });
  await page.goBack(); await page.waitForTimeout(2000);
  check('Back to Home moves the bar to the middle again', (await bar()).y > 250, page.url());
  // Results, then Spotify's Home button: the feed must not flash while the page changes.
  await page.goForward(); await page.waitForTimeout(2500);
  const flashed = await page.evaluate(() => new Promise(res => {
    let seen = false, n = 0;
    const look = () => { const h = document.querySelector('[data-testid="home-page"]'); if (h && h.getBoundingClientRect().height > 0) seen = true; if (++n < 90) requestAnimationFrame(look); else res(seen); };
    document.querySelector('[data-testid="home-button"]').click(); requestAnimationFrame(look);
  }));
  check('Results to Home does not flash the feed', !flashed && new URL(page.url()).pathname === '/', `feed seen in any frame over 1.5s: ${flashed}`);

  // Master switch off restores the feed.
  await setValues({ ...Y.defaults(), 'global.enabled': false }); await page.waitForTimeout(800);
  check('Master off restores the Home feed', await shown('[data-testid="home-page"]') && (await bar()).y < 100, 'feed visible, bar in top bar');

  // Narrow window.
  await setValues(Y.defaults());
  await page.setViewportSize({ width: 420, height: 800 }); await go('/');
  await page.screenshot({ path: path.join(OUT, 'sp-home-narrow.png') });
  const ours = await overflow();
  await setValues({ ...Y.defaults(), 'global.enabled': false }); await page.waitForTimeout(800);
  const theirs = await overflow();
  await setValues(Y.defaults()); await page.waitForTimeout(800);
  check('No extra sideways scroll at 420px', ours <= theirs && (await bar()).y > 150, `overflow ${ours}px on, ${theirs}px with Plainview off (Spotify's own minimum width)`);

  fs.writeFileSync(path.join(OUT, 'spotify.json'), JSON.stringify(results, null, 2));
  console.log(`${results.filter(r => r.status === 'verified').length} verified, ${results.filter(r => r.status === 'failed').length} failed`);
  await ctx.close();
})();
