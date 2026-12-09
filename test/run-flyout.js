// Collapsed-sidebar hover flyouts (Subscriptions channel list, You menu), signed in over CDP.
// For each switch: off -> hovering the icon opens YouTube's flyout; turned on live (no reload) -> no flyout;
// clicking the icon still opens its page; turned off live again -> the flyout opens again.
const { launch, Y } = require('./lib.js');
const CASES = [['sidebar.subsFlyout', '/feed/subscriptions', /^Subscriptions/], ['sidebar.youFlyout', '/feed/you', /^You/]];
(async () => {
  const { ctx, opt } = await launch({ width: 1200, height: 850 });
  const out = { checks: {} }; const ok = (k, v) => { out.checks[k] = !!v; };
  try {
    const stored = (await opt.evaluate(() => chrome.storage.local.get(null))).values || {};
    const set = v => opt.evaluate(x => chrome.storage.local.set({ values: x }), { ...stored, 'global.enabled': true, 'sidebar.collapse': false, 'sidebar.slim': false, ...v });
    await set({ 'sidebar.subsFlyout': false, 'sidebar.youFlyout': false });
    const p = await ctx.newPage();
    for (const [id, href, title] of CASES) {
      await p.goto('https://www.youtube.com/feed/trending', { waitUntil: 'domcontentloaded' }).catch(() => {});
      await p.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
      const entry = p.locator(`ytd-mini-guide-renderer ytd-mini-guide-entry-renderer:has(a[href="${href}"])`).first();
      const flyout = () => p.evaluate(re => [...document.querySelectorAll('ytd-popup-container > tp-yt-iron-dropdown')].some(d => getComputedStyle(d).display !== 'none' && d.querySelector('yt-sheet-view-model') && new RegExp(re).test(d.innerText.trim())), title.source);
      const hover = async () => { await p.mouse.move(700, 500); await p.waitForTimeout(900); const b = await entry.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + 12, { steps: 5 }); await p.waitForTimeout(600); await p.mouse.move(b.x + b.width / 2 + 2, b.y + 16, { steps: 3 }); await p.waitForTimeout(2500); return flyout(); };
      ok(id + '.offOpens', await hover());
      await set({ [id]: true }); await p.mouse.move(700, 500); await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
      ok(id + '.onNoFlyout', !(await hover()));
      // The other flyout is unaffected.
      const other = CASES.find(c => c[0] !== id);
      if (!stored[other[0]]) { const e2 = p.locator(`ytd-mini-guide-renderer ytd-mini-guide-entry-renderer:has(a[href="${other[1]}"])`).first(); await p.mouse.move(700, 500); await p.waitForTimeout(900); const b = await e2.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + 12, { steps: 5 }); await p.waitForTimeout(600); await p.mouse.move(b.x + b.width / 2 + 2, b.y + 16, { steps: 3 }); await p.waitForTimeout(2500); ok(id + '.otherStillOpens', await p.evaluate(re => [...document.querySelectorAll('ytd-popup-container > tp-yt-iron-dropdown')].some(d => getComputedStyle(d).display !== 'none' && new RegExp(re).test(d.innerText.trim())), other[2].source)); await p.mouse.move(700, 500); await p.keyboard.press('Escape'); await p.waitForTimeout(1000); }
      await entry.click(); await p.waitForTimeout(3000);
      ok(id + '.linkWorks', new URL(p.url()).pathname === href);
      await p.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
      await set({ [id]: false }); await p.waitForTimeout(800);
      ok(id + '.offAgainOpens', await hover());
      await p.mouse.move(700, 500); await p.keyboard.press('Escape');
    }
  } finally {
    out.pass = Object.values(out.checks).filter(Boolean).length; out.fail = Object.entries(out.checks).filter(([, v]) => !v).map(([k]) => k);
    console.log(JSON.stringify(out, null, 1)); await ctx.close();
  }
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
