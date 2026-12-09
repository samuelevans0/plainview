// Toggle test for every CSS-driven setting: on each page, a setting is tested where its targets are
// visible. Off -> on must change the targeted elements; on -> off must restore them.
// usage: node run-css.js [page ...]   (ONLY=id,id to limit settings)
const fs = require('fs');
const path = require('path');
const { Y, baseline, launch } = require('./lib');
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const RES = path.join(OUT, 'css-results.json');
const results = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, 'utf8')) : {};
const PROBE = fs.readFileSync(path.join(__dirname, 'probe-in-page.js'), 'utf8');
const VIDEO = '4D3aOeyx6gw';
const META = path.join(OUT, 'meta.json');
const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : {};

const scroll = async (p, y) => { await p.mouse.wheel(0, y); await p.waitForTimeout(2500); };
// With watch history off (the signed-in test account), /shorts/ shows "Recommendations are off" and no player,
// so open the nth Short from a search instead.
const openShort = n => async p => {
  const playing = await p.waitForSelector('ytd-shorts #shorts-player', { timeout: 15000 }).then(() => true, () => false);
  if (!playing) {
    await p.goto('https://www.youtube.com/results?search_query=mkbhd+shorts');
    const href = await p.waitForFunction(i => [...new Set([...document.querySelectorAll('ytd-search a[href^="/shorts/"]:not([href="/shorts/"])')].map(a => a.getAttribute('href')))][i], n, { timeout: 30000 });
    await p.goto('https://www.youtube.com' + await href.jsonValue());
  }
  await p.hover('ytd-shorts #shorts-player');
};
const PAGES = [
  { name: 'search', url: 'https://www.youtube.com/results?search_query=marques+brownlee+review',
    setup: async p => {
      await scroll(p, 2500); await p.evaluate(() => scrollTo(0, 0));
      meta.chapterVideo = await p.evaluate(() => document.querySelector('ytd-video-renderer:has(ytd-expandable-metadata-renderer) a#thumbnail')?.getAttribute('href'));
    } },
  { name: 'search-mix', url: 'https://www.youtube.com/results?search_query=lofi+hip+hop+mix+playlist',
    setup: async p => {
      await scroll(p, 2000); await p.evaluate(() => scrollTo(0, 0));
      meta.listUrl = await p.evaluate(() => [...document.querySelectorAll('ytd-search a[href*="/watch"][href*="list="]')].map(a => a.getAttribute('href')).find(h => !h.includes('start_radio')));
    } },
  { name: 'search-typing', url: 'https://www.youtube.com/', groups: ['search'],
    setup: async p => { await p.click('ytd-masthead input[name="search_query"], ytd-masthead input.ytSearchboxComponentInput'); await p.keyboard.type('mkbhd', { delay: 80 }); await p.waitForTimeout(2000); } },
  { name: 'home', url: 'https://www.youtube.com/',
    setup: async p => {
      // open the sidebar if this browser remembers it closed (the open signed-in window), then the collapsed
      // part of the Explore section so its entries are visible
      if (!await p.evaluate(() => document.querySelector('ytd-app')?.hasAttribute('guide-persistent-and-visible'))) {
        await p.click('ytd-masthead #guide-button').catch(() => {});
        await p.waitForTimeout(1500);
      }
      await p.evaluate(() => document.querySelectorAll('ytd-guide-collapsible-entry-renderer #expander-item').forEach(e => e.click()));
      await p.waitForTimeout(800);
    } },
  { name: 'watch', url: () => 'https://www.youtube.com' + (meta.chapterVideo || `/watch?v=${VIDEO}`),
    setup: async p => {
      await p.waitForTimeout(3000);
      await p.evaluate(() => document.querySelector('ytd-watch-metadata #expand')?.click());
      await scroll(p, 1200); await scroll(p, 800);
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(800);
      await p.hover('#movie_player'); await p.mouse.move(700, 300);
    } },
  // A 19-second video plays to its end quickly; seeking a long video to its end stalls in headless Chromium.
  { name: 'watch-ended', url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw', groups: ['player'],
    setup: async p => {
      await p.waitForFunction(() => { const m = document.getElementById('movie_player'); return m && !m.classList.contains('ad-showing') && m.getDuration && m.getDuration() > 5; }, null, { timeout: 60000 }).catch(() => {});
      await p.hover('#movie_player');
      await p.evaluate(() => { const b = document.querySelector('#movie_player .ytp-autonav-toggle-button'); if (b && b.getAttribute('aria-checked') === 'true') b.click(); document.getElementById('movie_player').playVideo(); });
      await p.waitForSelector('#movie_player.ended-mode', { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(2000); await p.mouse.move(600, 350);
    } },
  { name: 'playlist', url: () => meta.listUrl && 'https://www.youtube.com' + meta.listUrl, groups: ['video', 'player'], setup: async p => { await p.hover('#movie_player'); await p.mouse.move(700, 300); } },
  { name: 'shorts', url: 'https://www.youtube.com/shorts/', setup: openShort(0) },
  { name: 'channel', url: 'https://www.youtube.com/@MKBHD', setup: async p => { await scroll(p, 2500); await scroll(p, 2500); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'channel-videos', url: 'https://www.youtube.com/@MKBHD/videos' },
  // The signed-out home feed is empty, so home-grid rules are checked on a channel grid relabelled as home.
  { name: 'home-proxy', url: 'https://www.youtube.com/@MKBHD/videos', groups: ['home', 'cards', 'metrics'],
    setup: async p => { await p.evaluate(() => document.querySelector('ytd-browse').setAttribute('page-subtype', 'home')); } },
  // At 1400px YouTube already shows 3 per row, so a wider window shows the 3-column setting changing something.
  { name: 'home-wide', url: 'https://www.youtube.com/', groups: ['home', 'cards', 'metrics', 'sidebar', 'header'], width: 2200 },
  // Extra pages for content that only some videos, searches and channels have.
  { name: 'search-hover', url: 'https://www.youtube.com/results?search_query=linux', groups: ['cards'],
    setup: async p => { await p.hover('ytd-search ytd-video-renderer ytd-thumbnail, ytd-search yt-thumbnail-view-model'); await p.waitForTimeout(2500); } },
  { name: 'search-entity', url: 'https://www.youtube.com/results?search_query=minecraft', groups: ['search', 'cards'], setup: async p => { await scroll(p, 3000); await scroll(p, 3000); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'search-topic', url: 'https://www.youtube.com/results?search_query=how+to+cook+rice', groups: ['search'], setup: async p => { await scroll(p, 3000); await scroll(p, 3000); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'shorts-2', url: 'https://www.youtube.com/shorts/', groups: ['shorts'], setup: openShort(1) },
  { name: 'channel-ltt', url: 'https://www.youtube.com/@LinusTechTips', groups: ['channel'], setup: async p => { await scroll(p, 2500); await scroll(p, 2500); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'channel-music', url: 'https://www.youtube.com/@coldplay', groups: ['channel'], setup: async p => { await scroll(p, 2500); await scroll(p, 2500); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'channel-podcast', url: 'https://www.youtube.com/@lexfridman', groups: ['channel'], setup: async p => { await scroll(p, 2500); await scroll(p, 2500); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'watch-music', url: 'https://www.youtube.com/watch?v=dvgZkm1xWPE', groups: ['video'], setup: async p => { await p.evaluate(() => document.querySelector('ytd-watch-metadata #expand')?.click()); await scroll(p, 1500); await p.evaluate(() => scrollTo(0, 0)); } },
  { name: 'subs', url: 'https://www.youtube.com/feed/subscriptions' },
  { name: 'you', url: 'https://www.youtube.com/feed/you' },
  { name: 'history', url: 'https://www.youtube.com/feed/history' },
  { name: 'narrow', url: 'https://www.youtube.com/', groups: ['header'], width: 640 },
  { name: 'embed', embed: true, groups: ['embed', 'global'] }
];

const want = (process.argv.slice(2).length ? process.argv.slice(2) : PAGES.map(p => p.name));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;

// Settings with CSS (hide lists, css, or select css). Behaviour-only settings are in run-behaviour.js.
const targets = [];
for (const e of Y.ALL) {
  if (e.skipped || e.master) continue;
  if (only && !only.includes(e.id)) continue;
  if (e.type === 'bool' && (e.hide || e.css)) targets.push({ e, value: undefined, key: e.id });
  if (e.type === 'select' && e.css) for (const v of Object.keys(e.css)) targets.push({ e, value: v, key: `${e.id}=${v}` });
}

(async () => {
  for (const pg of PAGES.filter(p => want.includes(p.name))) {
    const { ctx, opt, setValues } = await launch({ width: pg.width || 1400, profile: process.env.PROFILE });
    const base = baseline();
    await setValues(base);
    const page = await ctx.newPage();
    let frame = page;
    try {
      if (pg.embed) {
        const vid = (meta.chapterVideo || '').match(/v=([\w-]+)/)?.[1] || VIDEO;
        await page.route('https://ytdc.test/**', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0"><iframe width="960" height="540" src="https://www.youtube-nocookie.com/embed/${vid}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>` }));
        await page.goto('https://ytdc.test/');
        await page.waitForTimeout(6000);
        frame = page.frames().find(f => f.url().includes('/embed/'));
        await page.mouse.move(480, 270);
        await page.click('iframe', { position: { x: 480, y: 270 } }).catch(() => {});
        await page.waitForTimeout(3000);
        await page.mouse.move(480, 300);
      } else {
        const url = typeof pg.url === 'function' ? pg.url() : pg.url;
        if (!url) { console.log(`skip ${pg.name}: no url`); await ctx.close(); continue; }
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(7000);
        if (pg.setup) await pg.setup(page);
      }
      await frame.evaluate(PROBE);
      const pending = targets.filter(t => !(results[t.key] && results[t.key].status === 'verified') && (!pg.groups || pg.groups.includes(t.e.group)));
      let tested = 0;
      // The embed player hides its controls after a few idle seconds, so keep the pointer moving.
      let wiggle = 0;
      const nudge = () => pg.embed ? page.mouse.move(420 + (wiggle++ % 2) * 40, 300) : null;
      for (const t of pending) {
        const { e, value } = t;
        await nudge();
        const off = await frame.evaluate(([a, v]) => window.__ytdc.snap(a, v, false), [e.attr, value]);
        const visible = off.out.filter(o => o.vis);
        if (!visible.length) {
          if (!results[t.key]) results[t.key] = { status: 'not-found', pages: [] };
          if (results[t.key].status !== 'verified') { results[t.key].pages = [...new Set([...(results[t.key].pages || []), pg.name])]; }
          continue;
        }
        tested++;
        await setValues({ ...base, [e.id]: value === undefined ? true : value });
        await frame.waitForFunction(([a]) => document.documentElement.hasAttribute(a), [e.attr], { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(350);
        await nudge();
        const onSnap = await frame.evaluate(([a, v]) => window.__ytdc.snap(a, v, true), [e.attr, value]);
        const overflow = await frame.evaluate(() => window.__ytdc.overflow());
        await setValues(base);
        await frame.waitForFunction(([a]) => !document.documentElement.hasAttribute(a), [e.attr], { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(350);
        await nudge();
        const back = await frame.evaluate(([a, v]) => window.__ytdc.snap(a, v, true), [e.attr, value]);
        const key = o => o.i + ':' + o.j;
        const onBy = new Map(onSnap.out.map(o => [key(o), o]));
        const backBy = new Map(back.out.map(o => [key(o), o]));
        const changed = visible.filter(o => onBy.has(key(o)) && JSON.stringify(onBy.get(key(o)).vals) !== JSON.stringify(o.vals));
        const restored = changed.filter(o => backBy.has(key(o)) && JSON.stringify(backBy.get(key(o)).vals) === JSON.stringify(o.vals));
        const ok = changed.length > 0 && restored.length === changed.length && overflow <= 2;
        results[t.key] = {
          status: ok ? 'verified' : 'failed', page: pg.name,
          evidence: changed.slice(0, 3).map(o => `${o.label}: ${o.vals.join('|')} -> ${onBy.get(key(o)).vals.join('|')}`),
          targets: visible.length, changed: changed.length, restored: restored.length, overflow,
          reason: ok ? undefined : (!changed.length ? `targets found (${visible.slice(0, 2).map(o => o.label).join('; ')}) but nothing changed` : restored.length !== changed.length ? 'did not restore when turned off' : `page overflowed by ${overflow}px`)
        };
      }
      console.log(`${pg.name}: tested ${tested} of ${pending.length} pending`);
    } catch (err) {
      console.log(`${pg.name}: error ${err.message.split('\n')[0]}`);
    }
    fs.writeFileSync(RES, JSON.stringify(results, null, 1));
    fs.writeFileSync(META, JSON.stringify(meta));
    await ctx.close();
  }
  const c = {};
  for (const t of targets) { const s = results[t.key]?.status || 'untested'; c[s] = (c[s] || 0) + 1; }
  console.log(c);
})();
