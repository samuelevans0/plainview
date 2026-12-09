// Live migration check: store an old-id (pre-1.6.0) snapshot with the inbox on, load Subscriptions, and check
// the inbox buttons appear and the stored values were rewritten to the new ids with the inbox kept.
const { launch } = require('./lib.js');
(async () => {
  const { ctx, opt } = await launch({});
  const out = {};
  try {
    await opt.evaluate(() => chrome.storage.local.clear().then(() => chrome.storage.local.set({ values: { 'global.enabled': true, 'subs.inbox': true, 'sidebar.watchLater': false, 'cards.fullTitle': true, 'video.likeDislike': false } })));
    const p = await ctx.newPage();
    await p.goto('https://www.youtube.com/feed/subscriptions', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
    out.inboxAttr = await p.evaluate(() => document.documentElement.hasAttribute('ytdc-subs-inbox'));
    out.buttons = await p.evaluate(() => document.querySelectorAll('.ytdc-inbox-btns').length);
    out.stored = (await opt.evaluate(() => chrome.storage.local.get('values'))).values;
    out.pass = out.inboxAttr && out.buttons > 0 && out.stored['subs.inbox'] === true && out.stored['cards.untruncated'] === true && !('cards.fullTitle' in out.stored);
  } finally { console.log(JSON.stringify(out)); await ctx.close(); }
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
