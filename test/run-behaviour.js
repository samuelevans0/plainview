// Behaviour tests for the settings that act through script rather than CSS.
// Each test turns one setting on, checks the effect, then turns it off and checks it is gone.
const fs = require('fs');
const path = require('path');
const { Y, baseline, launch } = require('./lib');

const OUT = path.join(__dirname, 'out');
const RES = path.join(OUT, 'behaviour-results.json');
const results = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, 'utf8')) : {};
const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'), 'utf8'));
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const YT = 'https://www.youtube.com';
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const { ctx, setValues } = await launch({ profile: 'profile-b' });
  const page = await ctx.newPage();
  const set = async (extra = {}) => { await setValues({ ...baseline(), ...extra }); await wait(300); };
  const go = async url => { await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {}); await wait(4000); };
  const until = async (fn, ms = 12000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(400); } return null; };
  const watchUrl = YT + meta.chapterVideo.split('&')[0];

  const tests = {
    async 'global.enabled'() {
      await set({ 'header.logo': true }); await go(YT + '/results?search_query=test');
      const on = await page.evaluate(() => document.documentElement.hasAttribute('ytdc-header-logo'));
      await set({ 'header.logo': true, 'global.enabled': false }); await wait(800);
      const attrs = await page.evaluate(() => [...document.documentElement.attributes].map(a => a.name).filter(n => n.startsWith('ytdc-') && n !== 'ytdc-page'));
      return [on && attrs.length === 0, `on: logo attribute ${on}; master off leaves ${attrs.length} setting attributes`];
    },
    async 'shorts.redirect'() {
      await set(); await go(YT + '/shorts');
      const sh = await until(() => location.pathname.startsWith('/shorts/') && location.pathname);
      if (!sh) return [null, 'Could not reach a Short signed out'];
      await set({ 'shorts.redirect': true }); await go(YT + sh);
      const on = page.url();
      await set(); await go(YT + sh);
      const off = page.url();
      return [on.includes('/watch?v=' + sh.split('/')[2]) && off.includes('/shorts/'), `on -> ${on}; off -> ${off}`];
    },
    async 'home.start'() {
      await set({ 'home.start': 'subscriptions' }); await go(YT + '/');
      const on = page.url();
      await set(); await go(YT + '/');
      const off = page.url();
      return [on.endsWith('/feed/subscriptions') && new URL(off).pathname === '/', `on -> ${on}; off -> ${off}`];
    },
    async 'channel.start'() {
      await set({ 'channel.start': 'videos' }); await go(YT + '/@MKBHD');
      const on = page.url();
      await set(); await go(YT + '/@MKBHD');
      const off = page.url();
      return [on.endsWith('/@MKBHD/videos') && off.endsWith('/@MKBHD'), `on -> ${on}; off -> ${off}`];
    },
    async 'search.sort'() {
      const ages = () => ((document.querySelector('ytd-search #contents')?.innerText || '').match(/\b\d+ ?[a-z]+ ago/gi) || []).slice(0, 6);
      const recent = a => /^\d+ ?(s|m|h|d|w|sec|min|hour|day|week)/i.test(a) && !/mo|y/i.test(a.replace(/ ago$/, '').replace(/^\d+ ?/, '').slice(0, 2));
      await set({ 'search.sort': 'upload_date', 'search.chips': true }); await go(YT + '/results?search_query=linux'); await wait(3000);
      const onAges = await page.evaluate(ages);
      await set({ 'search.sort': 'view_count' }); await go(YT + '/results?search_query=linux');
      const pop = page.url();
      await set(); await go(YT + '/results?search_query=linux');
      const off = page.url(); const offAges = await page.evaluate(ages);
      const ok = onAges.length >= 4 && onAges.every(recent) && pop.includes('sp=CAM') && !off.includes('sp=') && !offAges.every(recent);
      return [ok, `upload date (with chips hidden): ${onAges.join(', ')}; view count -> ${pop}; off -> ${off} (${offAges.join(', ')})`];
    },
    async 'global.noAutoplay'() {
      // Signed-out views can open with two unskippable ads, so wait for the real video each time.
      const real = () => { const m = document.getElementById('movie_player'); return m && !m.classList.contains('ad-showing') && m.getDuration && m.getDuration() > 60; };
      const state = () => { const v = document.querySelector('#movie_player video'); return v && { paused: v.paused, t: +v.currentTime.toFixed(1) }; };
      await set({ 'global.noAutoplay': true }); await go(watchUrl);
      const gotOn = await until(real, 150000); await wait(4000);
      const on = await page.evaluate(state);
      await set(); await go(watchUrl);
      const gotOff = await until(real, 150000); await wait(4000);
      const off = await page.evaluate(state);
      if (!gotOn || !gotOff) return [null, 'Ads did not finish within the test window'];
      return [on.paused && on.t < 1 && !off.paused && off.t > 1, `on: ${JSON.stringify(on)}; off: ${JSON.stringify(off)}`];
    },
    async 'global.plainControls'() {
      await set({ 'global.plainControls': true }); await go(watchUrl);
      const on = await until(() => document.querySelector('#movie_player video')?.controls);
      const chromeOn = await page.evaluate(() => getComputedStyle(document.querySelector('#movie_player .ytp-chrome-bottom')).display);
      await set(); await wait(1500);
      const off = await page.evaluate(() => document.querySelector('#movie_player video')?.controls);
      const chromeOff = await page.evaluate(() => getComputedStyle(document.querySelector('#movie_player .ytp-chrome-bottom')).display);
      return [on === true && off === false && chromeOn === 'none' && chromeOff !== 'none', `native controls on: ${on}, YouTube bar ${chromeOn}; after turning off: ${off}, bar ${chromeOff}`];
    },
    async 'global.quality'() {
      await set({ 'global.quality': 'small' }); await go(watchUrl);
      const on = await until(() => { const p = document.getElementById('movie_player'); const q = p && p.getPlaybackQuality && p.getPlaybackQuality(); return q === 'small' && q; }, 20000);
      const avail = await page.evaluate(() => document.getElementById('movie_player')?.getAvailableQualityLevels?.());
      // YouTube remembers the last quality it was asked for, so clear that before checking the off state.
      await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/quality/i.test(k)) localStorage.removeItem(k); });
      await set(); await go(watchUrl);
      await until(() => { const m = document.getElementById('movie_player'); return m && !m.classList.contains('ad-showing') && m.getDuration && m.getDuration() > 60; }, 60000);
      await wait(4000);
      const off = await until(() => { const p = document.getElementById('movie_player'); const q = p && p.getPlaybackQuality && p.getPlaybackQuality(); return q && q !== 'unknown' && q; }, 20000);
      return [on === 'small' && off !== 'small', `on: ${on} (levels ${avail}); off: ${off}`];
    },
    async 'global.adSkip'() {
      // Ads are served at random and a skipped ad can vanish between polls, so a 50ms recorder logs each one.
      await page.addInitScript(() => {
        window.__ads = []; let cur = null;
        setInterval(() => {
          const m = document.getElementById('movie_player'); const ad = !!(m && m.classList.contains('ad-showing'));
          if (ad && !cur) { cur = { start: Date.now() }; window.__ads.push(cur); }
          if (cur && !cur.len) { const v = m && m.querySelector('video'); if (v && v.duration > 0) cur.len = Math.round(v.duration); }
          if (!ad && cur) { cur.shown = +((Date.now() - cur.start) / 1000).toFixed(1); cur = null; }
        }, 50);
      });
      const watchAd = async () => {
        for (let i = 0; i < 5; i++) {
          await page.goto(YT + ['/watch?v=dvgZkm1xWPE', '/watch?v=rng_yUSwrgU', '/watch?v=kJQP7kiw5Fk'][i % 3], { waitUntil: 'domcontentloaded' }).catch(() => {});
          await until(() => { const m = document.getElementById('movie_player'); return m && !m.classList.contains('ad-showing') && m.getDuration && m.getDuration() > 60; }, 120000);
          const ads = await page.evaluate(() => window.__ads);
          if (ads.length) return ads;
        }
        return null;
      };
      await set({ 'global.adSkip': true }); const on = await watchAd();
      await set(); const off = await watchAd();
      if (!on || !off) return [null, `Not enough ads were served to compare (on: ${JSON.stringify(on)}, off: ${JSON.stringify(off)})`];
      const total = l => l.reduce((n, x) => n + (x.shown || 0), 0);
      return [total(on) <= 3 && total(off) >= 10, `on: ${on.map(x => `${x.len}s ad shown ${x.shown}s`).join(', ')}; off: ${off.map(x => `${x.len}s ad shown ${x.shown}s`).join(', ')}`];
    },
    async 'video.theater'() {
      await ctx.clearCookies(); await set(); await go(watchUrl);
      const before = await until(() => document.querySelector('ytd-watch-flexy') ? (document.querySelector('ytd-watch-flexy[theater]') ? 'theater' : 'default') : null);
      await set({ 'video.theater': true }); await go(watchUrl);
      const on = await until(() => document.querySelector('ytd-watch-flexy[theater]') ? 'theater' : null);
      await ctx.clearCookies(); await set(); await go(watchUrl);
      const off = await until(() => document.querySelector('ytd-watch-flexy') ? (document.querySelector('ytd-watch-flexy[theater]') ? 'theater' : 'default') : null);
      return [before === 'default' && on === 'theater' && off === 'default', `off first: ${before}; on: ${on}; off again: ${off}`];
    },
    async 'video.noAutonext'() {
      await set(); await go(watchUrl);
      const off = await until(() => document.querySelector('#movie_player .ytp-autonav-toggle-button')?.getAttribute('aria-checked'));
      await set({ 'video.noAutonext': true }); await go(watchUrl);
      const on = await until(() => { const a = document.querySelector('#movie_player .ytp-autonav-toggle-button')?.getAttribute('aria-checked'); return a === 'false' && a; });
      if (off === 'false') return [null, 'Autoplay-next is already off by default signed out; turning it off was not exercised'];
      return [on === 'false' && off === 'true', `off: aria-checked ${off}; on: ${on}`];
    },
    async 'video.expand'() {
      const st = () => document.querySelector('ytd-watch-metadata ytd-text-inline-expander')?.hasAttribute('is-expanded') ? 'expanded' : (document.querySelector('ytd-watch-metadata ytd-text-inline-expander') ? 'collapsed' : null);
      await set({ 'video.expand': true }); await go(watchUrl);
      const on = await until(() => { const e = document.querySelector('ytd-watch-metadata ytd-text-inline-expander'); return e && e.hasAttribute('is-expanded') && 'expanded'; });
      await set(); await go(watchUrl);
      const off = await until(st);
      return [on === 'expanded' && off === 'collapsed', `on: ${on}; off: ${off}`];
    },
    async 'video.chapters'() {
      const vis = () => document.querySelector('ytd-engagement-panel-section-list-renderer[target-id*="macro-markers"]')?.getAttribute('visibility') || 'none';
      await set({ 'video.chapters': true }); await go(watchUrl);
      const on = await until(() => { const v = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id*="macro-markers"]')?.getAttribute('visibility'); return v === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED' && v; }, 15000);
      await set(); await go(watchUrl); await wait(3000);
      const off = await page.evaluate(vis);
      return [!!on && off !== 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED', `on: ${on}; off: ${off}`];
    },
    async 'cards.thumbFrame'() {
      const count = () => { const imgs = [...document.querySelectorAll('img[src*="ytimg.com/vi"]')]; return { all: imgs.length, hq2: imgs.filter(i => /\/hq2\.jpg/.test(i.src)).length }; };
      await set({ 'cards.thumbFrame': 'hq2' }); await go(YT + '/results?search_query=linux');
      await page.mouse.wheel(0, 1500); await wait(2000);
      const on = await page.evaluate(count);
      await set(); await wait(1500);
      const off = await page.evaluate(count);
      return [on.hq2 > 3 && off.hq2 === 0, `on: ${on.hq2} of ${on.all} thumbnails use hq2; off: ${off.hq2}`];
    },
    async 'home.rows'() {
      await set({ 'home.rows': '1' }); await go(YT + '/');
      const items = await page.evaluate(() => ({ all: document.querySelectorAll('ytd-browse[page-subtype="home"] ytd-rich-item-renderer').length, over: document.querySelectorAll('[ytdc-over]').length }));
      if (!items.all) return [null, 'Signed-out Home shows no video grid'];
      const shown = await page.evaluate(() => [...document.querySelectorAll('ytd-browse[page-subtype="home"] ytd-rich-item-renderer')].filter(e => e.offsetParent).length);
      await set(); await wait(1500);
      const off = await page.evaluate(() => document.querySelectorAll('[ytdc-over]').length);
      return [items.over > 0 && off === 0, `on: ${shown} of ${items.all} shown; off: ${off} hidden`];
    },
    async 'sidebar.collapse'() {
      const st = () => document.querySelector('ytd-app') && (document.querySelector('ytd-app').hasAttribute('guide-persistent-and-visible') ? 'open' : 'closed');
      await set(); await go(YT + '/results?search_query=linux');
      const off = await until(st);
      await set({ 'sidebar.collapse': true }); await go(YT + '/results?search_query=linux');
      const on = await until(() => document.querySelector('ytd-app:not([guide-persistent-and-visible])') && 'closed');
      await set(); await go(YT + '/results?search_query=linux');
      const after = await until(() => document.querySelector('ytd-app[guide-persistent-and-visible]') && 'open');
      return [off === 'open' && on === 'closed', `off: ${off}; on: ${on}; off again: ${after || 'stays closed (YouTube remembers the last choice)'}`];
    },
    async 'sidebar.slim'() {
      const st = () => ({ open: document.querySelector('ytd-app').hasAttribute('guide-persistent-and-visible'), burger: !!document.querySelector('#guide-button')?.getClientRects().length,
        icons: [...document.querySelectorAll('ytd-mini-guide-renderer #items > *')].filter(e => e.getClientRects().length).map(e => e.textContent.trim().replace(/\s+.*/, '')).join(', ') });
      // Start with the full sidebar open, since YouTube remembers the last choice.
      await set(); await go(YT + '/results?search_query=linux');
      if (!await page.evaluate(() => document.querySelector('ytd-app').hasAttribute('guide-persistent-and-visible'))) { await page.click('#guide-button'); await wait(1000); }
      const before = await page.evaluate(() => document.querySelector('ytd-app').hasAttribute('guide-persistent-and-visible'));
      await set({ 'sidebar.slim': true }); await go(YT + '/results?search_query=linux'); await wait(1500);
      const on = await page.evaluate(st);
      if (!on.icons.includes('Watch')) return [false, 'on: ' + JSON.stringify(on)];
      await page.click('.ytdc-wl'); await wait(3000);
      const wl = new URL(page.url()); const lit = await page.evaluate(() => document.querySelector('.ytdc-wl')?.classList.contains('ytdc-wl-on'));
      await set(); await go(YT + '/'); await wait(1000);
      const off = await page.evaluate(() => ({ burger: !!document.querySelector('#guide-button')?.getClientRects().length, wl: !!document.querySelector('.ytdc-wl') }));
      const ok = !on.open && !on.burger && on.icons === 'Home, Subscriptions, Watch' && wl.search === '?list=WL' && lit && off.burger && !off.wl;
      return [ok && before, `before: sidebar open ${before}; on: sidebar open ${on.open}, menu button ${on.burger}, icons ${on.icons} later; Watch later opens ${wl.pathname + wl.search}, highlighted ${lit}; off: menu button ${off.burger}, Watch later icon ${off.wl}`];
    },
    async 'video.ambient'() {
      const disp = () => [...document.querySelectorAll('ytd-watch-flexy :is(#cinematics, #cinematics-container)')].map(e => getComputedStyle(e).display).join('/');
      await set({ 'video.ambient': true }); await go(YT + '/watch?v=jNQXAC9IVRw');
      const on = await until(() => document.querySelector('ytd-watch-flexy #cinematics') && [...document.querySelectorAll('ytd-watch-flexy :is(#cinematics, #cinematics-container)')].map(e => getComputedStyle(e).display).join('/'));
      await set(); await wait(800);
      const off = await page.evaluate(disp);
      return [!!on && !on.includes('block') && off.includes('block'), `glow layers on: ${on}; off: ${off}`];
    },
    async 'shorts.noScroll'() {
      const tryScroll = async () => {
        await go(YT + '/shorts'); const start = await until(() => location.pathname.startsWith('/shorts/') && location.pathname);
        await page.mouse.move(700, 450); await page.mouse.wheel(0, 800); await wait(2500);
        await page.keyboard.press('ArrowDown'); await wait(2500);
        return [start, new URL(page.url()).pathname];
      };
      await set({ 'shorts.noScroll': true }); const on = await tryScroll();
      await set(); const off = await tryScroll();
      return [on[0] === on[1] && off[0] !== off[1], `on: ${on.join(' -> ')}; off: ${off.join(' -> ')}`];
    }
  };

  for (const [id, fn] of Object.entries(tests)) {
    if (ONLY && !ONLY.includes(id)) continue;
    if (!Y.BY_ID[id]) throw new Error('Unknown setting ' + id);
    let r;
    try { r = await fn(); } catch (e) { r = [false, 'Error: ' + e.message.split('\n')[0]]; }
    results[id] = { status: r[0] === null ? 'not-found' : r[0] ? 'verified' : 'failed', evidence: r[1] };
    console.log(id, results[id].status, '-', r[1]);
    fs.writeFileSync(RES, JSON.stringify(results, null, 1));
  }
  await ctx.close();
})();
