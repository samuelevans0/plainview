// Shared Playwright helpers for the toggle tests. Uses playwright-core from test/node_modules, or a shared
// install in ~/coding-tools/browser when there is none.
const path = require('path');
const crypto = require('crypto');
const { chromium } = (() => {
  try { return require('playwright-core'); } catch { return require(path.join(require('os').homedir(), 'coding-tools/browser/node_modules/playwright-core')); }
})();
const EXT = path.resolve(__dirname, '..');
require(path.join(EXT, 'src/settings.js'));
const Y = globalThis.YTDC;

// Chromium derives an unpacked extension's ID from its absolute path.
const extId = () => [...crypto.createHash('sha256').update(process.platform === 'win32' ? Buffer.from(EXT, 'utf16le') : EXT).digest('hex').slice(0, 32)].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');

// Everything off except the master switch, so each toggle is tested on its own.
function baseline() {
  const v = {};
  for (const e of Y.ALL) if (!e.skipped && !e.siteSwitch) v[e.id] = e.type === 'bool' ? false : e.type === 'text' ? '' : e.options[0][0];
  v['global.enabled'] = true;
  return v;
}

// profile: a folder name under test/, or an absolute path such as the signed-in PC profile.
// CDP=http://127.0.0.1:9334 attaches to an already open browser (the signed-in PC window, which must stay open)
// instead of launching one. Only the test's own tabs are opened and closed, the extension settings are put back
// afterwards, and anything that would touch the person's session (clearing cookies) is refused.
async function attach(cdp, { width, height }) {
  const browser = await chromium.connectOverCDP(cdp);
  const real = browser.contexts()[0];
  const mine = [];
  const newPage = async () => { const p = await real.newPage(); mine.push(p); await p.setViewportSize({ width, height }); return p; };
  const opt = await newPage();
  try { await opt.goto(`chrome-extension://${extId()}/options/options.html`); }
  catch (e) { await opt.close(); await browser.close(); throw new Error('Plainview is not loaded in the open browser (run reload-ext.js): ' + e.message); }
  const saved = await opt.evaluate(() => chrome.storage.local.get(null));
  const ctx = {
    newPage,
    pages: () => mine.filter(p => !p.isClosed()),
    clearCookies: async () => { throw new Error('clearCookies refused: attached to the signed-in window'); },
    close: async () => {
      await opt.evaluate(s => chrome.storage.local.clear().then(() => chrome.storage.local.set(s)), saved).catch(() => {});
      for (const p of mine) await p.close().catch(() => {});
      await browser.close(); // for a CDP connection this only disconnects
    }
  };
  return { ctx, opt, setValues: v => opt.evaluate(x => chrome.storage.local.set({ values: x }), v) };
}

async function launch({ width = 1400, height = 900, profile = 'profile' } = {}) {
  if (process.env.CDP) return attach(process.env.CDP, { width, height });
  const ctx = await chromium.launchPersistentContext(path.resolve(__dirname, profile), {
    channel: 'chromium', headless: !process.env.HEADED, viewport: { width, height }, locale: 'en-US',
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--autoplay-policy=no-user-gesture-required', '--mute-audio']
  });
  const opt = await ctx.newPage();
  await opt.goto(`chrome-extension://${extId()}/options/options.html`);
  const setValues = v => opt.evaluate(x => chrome.storage.local.set({ values: x }), v);
  return { ctx, opt, setValues };
}

module.exports = { Y, EXT, extId, baseline, launch };
