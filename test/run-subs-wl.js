// Subscriptions -> Watch later check on the signed-in account (CDP to the open window, or PROFILE).
// For the first video card: YouTube's own menu "Save to Watch later", the hover clock if shown, and (mode inbox)
// Plainview's inbox clock. Each add is confirmed by YouTube's edit_playlist response, then removed again so
// the account's Watch later list ends unchanged. Usage: node run-subs-wl.js [stored|off|inbox|defaults]
const { launch, Y } = require('./lib.js');
const mode = process.argv[2] || 'stored';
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
  const { ctx, opt } = await launch({ profile: process.env.PROFILE });
  const out = { mode };
  try {
    const stored = await opt.evaluate(() => chrome.storage.local.get(null));
    const values = { ...(stored.values || {}) };
    if (mode === 'defaults') for (const e of Y.ALL) if (!e.skipped && !e.siteSwitch) values[e.id] = e.default ?? (e.type === 'bool' ? false : e.type === 'text' ? '' : e.options[0][0]);
    if (mode === 'off') values['global.enabled'] = false;
    if (mode === 'inbox') values['subs.inbox'] = true;
    await opt.evaluate(v => chrome.storage.local.set({ values: v }), values);
    if (process.env.LIST) out.nonDefault = Object.keys(values).filter(k => { const e = Y.ALL.find(x => x.id === k); return e && values[k] !== (e.default ?? (e.type === 'bool' ? false : e.type === 'text' ? '' : e.options?.[0]?.[0])); });
    const p = await ctx.newPage();
    const wlCount = async () => { await p.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000); return p.evaluate(() => [...document.querySelectorAll('ytd-playlist-video-renderer a#video-title, ytd-browse[page-subtype="playlist"] yt-lockup-view-model a[href*="/watch"]')].map(a => a.href.match(/v=([\w-]+)/)?.[1])); };
    out.wlBefore = await wlCount();
    const edits = [];
    p.on('response', async r => { if (r.url().includes('/browse/edit_playlist')) edits.push({ status: r.status(), body: (await r.json().catch(() => ({}))).status }); });
    await p.goto('https://www.youtube.com/feed/subscriptions', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(8000);
    if (mode === 'remove') { out.removed = await p.evaluate(REMOVE, process.argv[3]); return; }
    const card = p.locator('ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer:has(a[href^="/watch"])').first();
    const vid = (await card.locator('a[href^="/watch"]').first().getAttribute('href')).match(/v=([\w-]+)/)[1];
    out.video = vid;
    out.inboxAttr = await p.evaluate(() => document.documentElement.hasAttribute('ytdc-subs-inbox'));
    const cleanup = async () => { const q = await p.context().newPage(); await q.goto('https://www.youtube.com/playlist?list=WL', { waitUntil: 'domcontentloaded' }); await q.waitForTimeout(5000); out.inWl = [...(out.inWl || []), await q.evaluate(v => !!document.querySelector(`a[href*="v=${v}"]`), vid)]; await q.close(); if (edits.some(e => e.body === 'STATUS_SUCCEEDED')) { const s = await p.evaluate(REMOVE, vid); edits.length = 0; return s; } return 'nothing added'; };
    // 1. YouTube's card menu
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    const menuBtn = card.locator('button[aria-label="More actions"], button[aria-label="Action menu"], yt-icon-button#button, .ytLockupMetadataViewModelMenuButton button').first();
    out.menuButtonVisible = await menuBtn.isVisible().catch(() => false);
    await menuBtn.click({ timeout: 8000 }).catch(e => { out.menuClickError = e.message.split('\n')[0]; });
    await p.waitForTimeout(1500);
    out.menuItems = await p.evaluate(() => [...document.querySelectorAll('tp-yt-iron-dropdown:not([aria-hidden="true"]) :is(ytd-menu-service-item-renderer, yt-list-item-view-model, tp-yt-paper-item)')].filter(e => e.offsetParent).map(e => e.textContent.trim().replace(/\s+/g, ' ')).slice(0, 15));
    const item = p.locator('tp-yt-iron-dropdown:not([aria-hidden="true"]) :is(ytd-menu-service-item-renderer, yt-list-item-view-model, tp-yt-paper-item)', { hasText: 'Save to Watch later' }).first();
    if (await item.isVisible().catch(() => false)) {
      await item.click(); await p.waitForTimeout(2500);
      out.menuToast = await p.evaluate(() => [...document.querySelectorAll('tp-yt-paper-toast, yt-notification-action-renderer, .ytdc-toast')].filter(e => e.offsetParent).map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 80)));
      out.menuEdits = edits.slice(); out.menuCleanup = await cleanup();
    } else { out.menuEdits = 'no Save to Watch later item'; await p.keyboard.press('Escape'); }
    await p.waitForTimeout(1000);
    // 2. Hover clock on the thumbnail
    await card.locator('a[href^="/watch"]').first().hover(); await p.waitForTimeout(2000);
    const hov = card.locator('[aria-label="Watch later"], [aria-label*="Watch later" i] button, button[aria-label*="Watch later" i]').first();
    out.hoverClockVisible = await hov.isVisible().catch(() => false);
    if (out.hoverClockVisible) { await hov.click().catch(e => { out.hoverClickError = e.message.split('\n')[0]; }); await p.waitForTimeout(2500); out.hoverEdits = edits.slice(); out.hoverCleanup = await cleanup(); }
    // 3. Plainview inbox clock
    if (out.inboxAttr) {
      const clock = card.locator('[class*="ytdc"] [title*="Watch later" i], [class*="ytdc"][title*="Watch later" i], [class*="ytdc"][aria-label*="Watch later" i]').first();
      out.inboxClockVisible = await clock.isVisible().catch(() => false);
      if (out.inboxClockVisible) {
        await clock.click(); await p.waitForTimeout(3000);
        out.inboxEdits = edits.slice();
        out.inboxToast = await p.evaluate(() => [...document.querySelectorAll('[class*="ytdc"]')].filter(e => /Watch later|hidden/i.test(e.textContent) && e.offsetParent).map(e => e.textContent.trim().slice(0, 80)).slice(0, 2));
        // Undo the hide (Plainview's own toast Undo), then remove from Watch later.
        const undo = p.locator('[class*="ytdc"] :text-is("Undo"), [class*="ytdc"] button:has-text("Undo")').first();
        out.undoClicked = await undo.click({ timeout: 4000 }).then(() => true).catch(() => false);
        await p.waitForTimeout(2500);
        out.inboxCleanup = await cleanup();
      }
    }
    out.wlAfter = await wlCount();
    out.wlUnchanged = JSON.stringify(out.wlAfter) === JSON.stringify(out.wlBefore);
  } finally {
    console.log(JSON.stringify(out, null, 1));
    await ctx.close();
  }
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
