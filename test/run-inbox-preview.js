// Inbox buttons while YouTube's hover preview plays (signed in, CDP to the open window).
// For X and then the clock on the first Subscriptions card: hover the thumbnail until the preview covers it,
// move to the button's corner, check our button is the top element and visible, click it with the mouse,
// check the card goes and the toast shows, press Undo, check the card is back. The clock's Watch later add is
// then removed again, and Watch later is compared before and after so nothing is left behind.
const { launch, Y } = require('./lib.js');
const REMOVE = async videoId => {
  const sha1 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const ck = n => (document.cookie.match('(?:^|; )' + n.replace(/[.$]/g, '\\$&') + '=([^;]*)') || [])[1];
  const ts = Math.floor(Date.now() / 1000), auth = [];
  for (const [c, l] of [['SAPISID', 'SAPISIDHASH'], ['__Secure-1PAPISID', 'SAPISID1PHASH'], ['__Secure-3PAPISID', 'SAPISID3PHASH']]) if (ck(c)) auth.push(`${l} ${ts}_${await sha1(`${ts} ${ck(c)} ${location.origin}`)}`);
  const r = await fetch('/youtubei/v1/browse/edit_playlist?prettyPrint=false', { method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', Authorization: auth.join(' '), 'X-Origin': location.origin, 'X-Goog-AuthUser': String(ytcfg.get('SESSION_INDEX') ?? 0) },
    body: JSON.stringify({ context: ytcfg.get('INNERTUBE_CONTEXT'), playlistId: 'WL', actions: [{ action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: videoId }] }) });
  return (await r.json()).status;
};
(async () => {
  const { ctx, opt } = await launch({});
  const out = { checks: {} };
  const ok = (k, v) => { out.checks[k] = !!v; };
  try {
    const stored = (await opt.evaluate(() => chrome.storage.local.get(null))).values || {};
    const defs = {}; for (const e of Y.ALL) if (!e.skipped && !e.siteSwitch) defs[e.id] = e.default ?? (e.type === 'bool' ? false : e.type === 'text' ? '' : e.options[0][0]);
    await opt.evaluate(x => chrome.storage.local.set({ values: x }), { ...defs, ...stored, 'global.enabled': true, 'sites.youtube': true, 'subs.inbox': true, 'cards.noPreview': false });
    const p = await ctx.newPage();
    const wlIds = async () => { await p.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000); return p.evaluate(() => [...new Set([...document.querySelectorAll('ytd-playlist-video-renderer a#video-title, ytd-browse[page-subtype="playlist"] a[href*="/watch"]')].map(a => a.href.match(/v=([\w-]+)/)?.[1]).filter(Boolean))].sort()); };
    out.wlBefore = await wlIds();
    const edits = [];
    p.on('response', async r => { if (r.url().includes('/browse/edit_playlist')) edits.push((await r.json().catch(() => ({}))).status); });
    await p.goto('https://www.youtube.com/feed/subscriptions', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(8000);
    for (const [kind, idx] of [['x', 0], ['clock', 1]]) {
      const card = p.locator('ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer[ytdc-inbox]:not([ytdc-gone])').first();
      await card.scrollIntoViewIfNeeded();
      const vid = (await card.locator('a[href^="/watch"]').first().getAttribute('href')).match(/v=([\w-]+)/)[1];
      out[kind + 'Video'] = vid;
      const tb = await card.locator('a[href^="/watch"]').first().boundingBox();
      await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 4 });
      await p.waitForTimeout(3500);
      const cover = await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('#video-preview'), { x: tb.x + 30, y: tb.y + 26 });
      ok(kind + '.previewCovers', cover);
      // Small moves inside the preview toward the corner, as a person would.
      await p.mouse.move(tb.x + 60, tb.y + 60, { steps: 6 }); await p.waitForTimeout(300);
      const st = await p.evaluate(({ x, y, i }) => {
        const lift = document.querySelector('.ytdc-inbox-lift > .ytdc-inbox-btns');
        const b = lift?.children[i]; if (!b) return { lifted: false };
        const r = b.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        return { lifted: true, cx, cy, top: document.elementFromPoint(cx, cy)?.closest('button') === b, opacity: getComputedStyle(lift).opacity, previewStill: !!document.querySelector('#video-preview video')?.getBoundingClientRect().width };
      }, { x: tb.x, y: tb.y, i: idx });
      out[kind + 'State'] = st;
      ok(kind + '.liftedOverPreview', st.lifted && st.top && st.opacity === '1');
      if (!st.lifted) continue;
      await p.mouse.move(st.cx, st.cy, { steps: 4 }); await p.waitForTimeout(300);
      ok(kind + '.stillTopUnderPointer', await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.ytdc-inbox-lift button'), { x: st.cx, y: st.cy }));
      const urlBefore = p.url();
      edits.length = 0;
      await p.mouse.click(st.cx, st.cy); await p.waitForTimeout(3500);
      ok(kind + '.stayedOnPage', p.url() === urlBefore);
      ok(kind + '.cardGone', await p.evaluate(v => [...document.querySelectorAll('ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer')].filter(c => c.querySelector(`a[href*="v=${v}"]`)).every(c => c.hasAttribute('ytdc-gone')), vid));
      out[kind + 'Toast'] = await p.evaluate(() => document.querySelector('.ytdc-inbox-toast')?.textContent.trim());
      if (kind === 'clock') ok('clock.savedToWl', edits.includes('STATUS_SUCCEEDED'));
      ok(kind + '.stripBackInCard', await p.evaluate(() => !document.querySelector('.ytdc-inbox-lift > *')));
      const undo = p.locator('.ytdc-inbox-toast button', { hasText: 'Undo' }).first();
      await undo.click({ timeout: 5000 }).catch(e => { out[kind + 'UndoErr'] = e.message.split('\n')[0]; });
      await p.waitForTimeout(3500);
      ok(kind + '.undoRestored', await p.evaluate(v => [...document.querySelectorAll('ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer')].some(c => c.querySelector(`a[href*="v=${v}"]`) && !c.hasAttribute('ytdc-gone')), vid));
      if (kind === 'clock') out.wlRemove = await p.evaluate(REMOVE, vid);
      await p.mouse.move(5, 300); await p.waitForTimeout(800);
    }
    // Server side: after reload, both test videos are back in the feed.
    await p.goto('https://www.youtube.com/feed/subscriptions', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
    for (const k of ['x', 'clock']) if (out[k + 'Video']) ok(k + '.inFeedAfterReload', await p.evaluate(v => !!document.querySelector(`ytd-browse[page-subtype="subscriptions"] a[href*="v=${v}"]`), out[k + 'Video']));
    out.wlAfter = await wlIds();
    ok('wlUnchanged', JSON.stringify(out.wlAfter) === JSON.stringify(out.wlBefore));
    // Off: no holder or buttons left.
    await opt.evaluate(x => chrome.storage.local.set({ values: x }), { ...defs, ...stored, 'subs.inbox': false });
    await p.goto('https://www.youtube.com/feed/subscriptions', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
    ok('offClean', await p.evaluate(() => !document.querySelector('.ytdc-inbox-btns, .ytdc-inbox-lift')));
  } finally {
    out.pass = Object.values(out.checks).filter(Boolean).length; out.fail = Object.entries(out.checks).filter(([, v]) => !v).map(([k]) => k);
    console.log(JSON.stringify(out, null, 1));
    await ctx.close();
  }
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
