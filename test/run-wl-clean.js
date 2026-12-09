// Watch later cleanup (you.wlClean), CDP to the open window. Uses one public test video only (TEST, 19 s).
// Signed out: the switch sets its attribute and leaves no UI. Signed in:
// 1. Watch later is read before. The run stops if another video there is already fully watched, so the
//    sweep can never touch the account owner's own videos.
// 2. TEST is added to Watch later and played through to the end from Watch later (seeking to the end does
//    not count as watched on YouTube's side): it is removed, Undo puts it back.
// 3. On the Watch later page TEST (now fully watched) is removed with its own command, Undo puts it back.
// 4. TEST is taken out again if it was not there before, and Watch later is compared with step 1.
const { launch, Y } = require('./lib.js');
const TEST = 'jNQXAC9IVRw';
const EDIT = async ({ id, action }) => {
  const sha1 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const ck = n => (document.cookie.match('(?:^|; )' + n.replace(/[.$]/g, '\\$&') + '=([^;]*)') || [])[1];
  const ts = Math.floor(Date.now() / 1000), auth = [];
  for (const [c, l] of [['SAPISID', 'SAPISIDHASH'], ['__Secure-1PAPISID', 'SAPISID1PHASH'], ['__Secure-3PAPISID', 'SAPISID3PHASH']]) if (ck(c)) auth.push(`${l} ${ts}_${await sha1(`${ts} ${ck(c)} ${location.origin}`)}`);
  const a = action === 'add' ? { action: 'ACTION_ADD_VIDEO', addedVideoId: id } : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: id };
  const r = await fetch('/youtubei/v1/browse/edit_playlist?prettyPrint=false', { method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', Authorization: auth.join(' '), 'X-Origin': location.origin, 'X-Goog-AuthUser': String(ytcfg.get('SESSION_INDEX') ?? 0) },
    body: JSON.stringify({ context: ytcfg.get('INNERTUBE_CONTEXT'), playlistId: 'WL', actions: [a] }) });
  return (await r.json()).status;
};
// Every Watch later item on the page: id and the highest watched percent in its data.
const READ = () => [...document.querySelectorAll('ytd-browse[page-subtype="playlist"] ytd-playlist-video-renderer')].map(el => {
  const d = el.data || el.__data?.data || {}; let pct = 0;
  const walk = (o, n) => { if (!o || typeof o !== 'object' || n > 30) return;
    if (typeof o.percentDurationWatched === 'number') pct = Math.max(pct, o.percentDurationWatched);
    if (typeof o.thumbnailOverlayProgressBarViewModel?.startPercent === 'number') pct = Math.max(pct, o.thumbnailOverlayProgressBarViewModel.startPercent);
    for (const k in o) walk(o[k], n + 1); };
  walk(d, 0);
  return { id: d.videoId, pct, gone: el.hasAttribute('ytdc-wl-gone') };
});
(async () => {
  const { ctx, opt } = await launch({});
  const out = { checks: {} };
  const ok = (k, v) => { out.checks[k] = !!v; };
  let p, added = false;
  const stored = (await opt.evaluate(() => chrome.storage.local.get(null))).values || {};
  const defs = {}; for (const e of Y.ALL) if (!e.skipped && !e.siteSwitch) defs[e.id] = e.default ?? (e.type === 'bool' ? false : e.type === 'text' ? '' : e.options[0][0]);
  const set = v => opt.evaluate(x => chrome.storage.local.set({ values: x }), { ...defs, ...stored, 'global.enabled': true, 'sites.youtube': true, 'you.wlClean': v });
  try {
    ok('offByDefault', defs['you.wlClean'] === false);
    await set(false);
    p = await ctx.newPage();
    const wl = async () => { await p.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(6000); return p.evaluate(READ); };
    await p.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4000);
    const signedIn = await p.evaluate(() => !!window.ytcfg?.get?.('LOGGED_IN'));
    out.signedIn = signedIn;
    await set(true); await p.waitForTimeout(800);
    ok('attrOn', await p.evaluate(() => document.documentElement.hasAttribute('ytdc-you-wl-clean')));
    await set(false); await p.waitForTimeout(800);
    ok('attrOff', await p.evaluate(() => !document.documentElement.hasAttribute('ytdc-you-wl-clean')));
    ok('noUiWhenOff', await p.evaluate(() => !document.querySelector('.ytdc-inbox-ui, #ytdc-inbox-style')));
    if (!signedIn) return;

    const before = await wl();
    out.wlBefore = before.map(x => x.id);
    const others = before.filter(x => x.id !== TEST && x.pct >= 100).map(x => x.id);
    if (others.length) { out.stopped = 'other fully watched videos in Watch later: ' + others.join(','); ok('safeToRun', false); return; }
    if (!out.wlBefore.includes(TEST)) { out.add = await p.evaluate(EDIT, { id: TEST, action: 'add' }); added = out.add === 'STATUS_SUCCEEDED'; ok('testAdded', added); }

    // 2. Played to the end from Watch later.
    await set(true);
    const edits = [];
    p.on('response', async r => { if (r.url().includes('/browse/edit_playlist')) edits.push((await r.json().catch(() => ({}))).status); });
    await p.goto(`https://www.youtube.com/watch?v=${TEST}&list=WL`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => { const v = document.querySelector('#movie_player video'); return v && v.duration > 0 && !document.querySelector('#movie_player.ad-showing'); }, null, { timeout: 90000 });
    await p.evaluate(() => { const v = document.querySelector('#movie_player video'); v.muted = true; v.currentTime = 0; return v.play(); }).catch(() => {});
    await p.waitForFunction(() => /Removed from Watch later/.test(document.querySelector('.ytdc-inbox-toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(3000); // let YouTube record the finished watch
    await p.evaluate(() => document.querySelectorAll('video').forEach(v => v.pause()));
    ok('end.toast', await p.evaluate(() => /Removed from Watch later/.test(document.querySelector('.ytdc-inbox-toast')?.textContent || '')));
    ok('end.removed', edits.includes('STATUS_SUCCEEDED'));
    edits.length = 0;
    await p.locator('.ytdc-inbox-toast button', { hasText: 'Undo' }).click({ timeout: 5000 }).catch(e => { out.endUndoErr = e.message.split('\n')[0]; });
    await p.waitForTimeout(3000);
    ok('end.undo', edits.includes('STATUS_SUCCEEDED'));

    // 3. Watch later page sweep, in a fresh tab (Undo marks a video as kept for that tab only).
    await p.close();
    p = await ctx.newPage();
    p.on('response', async r => { if (r.url().includes('/browse/edit_playlist')) edits.push((await r.json().catch(() => ({}))).status); });
    edits.length = 0;
    const page = await wl();
    out.testOnPage = page.find(x => x.id === TEST) || null;
    ok('sweep.testWatched', out.testOnPage?.pct >= 100);
    ok('sweep.testHidden', out.testOnPage?.gone);
    ok('sweep.othersKept', page.filter(x => x.id !== TEST).every(x => !x.gone));
    ok('sweep.removed', edits.includes('STATUS_SUCCEEDED'));
    out.sweepToast = await p.evaluate(() => document.querySelector('.ytdc-inbox-toast')?.textContent.trim());
    ok('sweep.toast', /Removed 1 watched video from Watch later/.test(out.sweepToast || ''));
    // A fresh load lists what YouTube has; TEST must not be in it.
    const q = await ctx.newPage();
    await q.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded', timeout: 90000 }); await q.waitForTimeout(6000);
    ok('sweep.goneOnYouTube', !(await q.evaluate(READ)).some(x => x.id === TEST));
    await q.close();
    edits.length = 0;
    await p.locator('.ytdc-inbox-toast button', { hasText: 'Undo' }).click({ timeout: 5000 }).catch(e => { out.sweepUndoErr = e.message.split('\n')[0]; });
    await p.waitForTimeout(3000);
    ok('sweep.undo', edits.includes('STATUS_SUCCEEDED'));
    ok('sweep.cardBack', (await p.evaluate(READ)).some(x => x.id === TEST && !x.gone));
  } finally {
    try {
      if (p && !p.isClosed()) {
        await set(false);
        if (out.signedIn && out.wlBefore) {
          if (!out.wlBefore.includes(TEST)) out.cleanup = await p.evaluate(EDIT, { id: TEST, action: 'remove' });
          await p.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(6000);
          out.wlAfter = (await p.evaluate(READ)).map(x => x.id);
          const sameSet = a => [...a].sort().join();
          ok('wlUnchangedSet', sameSet(out.wlAfter) === sameSet(out.wlBefore));
          out.wlOrderSame = JSON.stringify(out.wlAfter) === JSON.stringify(out.wlBefore);
        }
      }
    } catch (e) { out.cleanupErr = e.message; }
    out.pass = Object.values(out.checks).filter(Boolean).length; out.fail = Object.entries(out.checks).filter(([, v]) => !v).map(([k]) => k);
    console.log(JSON.stringify(out, null, 1));
    await ctx.close();
  }
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
