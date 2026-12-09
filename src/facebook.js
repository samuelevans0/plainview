// Facebook (www.facebook.com). Uses the shared runtime in src/run.js. Facebook's class names are generated,
// so parts are found by roles, aria labels and link targets and tagged with pv-tag; feed posts get pv-post
// (a space-separated list of kinds) and numbers inside the post buttons get pv-count.
// The Home feed is replaced by a search box that opens Facebook search.
(() => {
  const { PV } = globalThis;
  const MAIN = '[role="main"]';
  const MENU = '[role="navigation"][aria-label="Shortcuts"]';
  const BANNER = '[role="banner"]';
  const REEL_FEED = /^\/(reel|reels|watch)\/?$/;

  // A login wall (signed-out Home, or a password prompt) is its own page type: nothing is hidden or
  // replaced there, so the login fields stay usable.
  function page(path = location.pathname) {
    if (PV.loginWall()) return 'login';
    if (path === '/' || path === '/home.php') return 'home';
    if (REEL_FEED.test(path)) return 'reels';
    if (/^\/reel\/\d+/.test(path)) return 'reel';
    if (/^\/search\//.test(path)) return 'search';
    return 'other';
  }

  // The top bar's middle links and the left menu, by link target. Each item is hidden with its list entry.
  // Links are relative in the top bar and absolute in the menu, so both forms are matched. The path is
  // exact apart from a query, so /groups/ does not also catch a group under Your shortcuts; a path ending
  // in * is a prefix.
  const to = path => {
    const forms = [path, 'https://www.facebook.com' + path];
    return `:is(${forms.map(f => f.endsWith('*') ? `[href^="${f.slice(0, -1)}"]` : `[href="${f}"], [href^="${f}?"]`).join(', ')})`;
  };
  const top = (path, t) => [`${BANNER} li:has(> span > div > a[role="link"]${to(path)})`, t];
  const menu = (path, t) => [`${MENU} li:has(a[role="link"]${to(path)})`, t];
  const LINKS = [
    top('/friends/', 'fb-top-friends'),
    top('/reel/', 'fb-top-reels'),
    top('/watch*', 'fb-top-reels'),
    top('/groups/', 'fb-top-groups'),
    top('/gaming/*', 'fb-top-gaming'),
    [`${BANNER} [role="navigation"] [role="button"][aria-label="Messenger"]`, 'fb-top-messenger'],
    [`${BANNER} [role="navigation"] [role="button"][aria-label="Notifications"]`, 'fb-top-notifications'],
    menu('/friends/', 'fb-nav-friends'),
    menu('/onthisday/', 'fb-nav-memories'),
    menu('/saved/', 'fb-nav-saved'),
    menu('/groups/', 'fb-nav-groups'),
    menu('/reel/', 'fb-nav-reels'),
    menu('/watch*', 'fb-nav-reels'),
    menu('/marketplace/*', 'fb-nav-marketplace'),
    [`${MAIN} [role="region"][aria-label="Stories"]`, 'fb-stories'],
    [`${MAIN} [role="region"][aria-label="Create a post"]`, 'fb-compose']
  ];

  // Meta AI goes out through Facebook's link redirect, so it is found by its text.
  function metaAi() {
    for (const s of document.querySelectorAll(`${MENU} li:not([pv-tag]) a[role="link"] span`))
      if (s.textContent.trim() === 'Meta AI') PV.tag(s.closest('li'), 'fb-nav-metaai');
  }

  // Feed posts. Kinds: reels (the Reels row), pymk (People you may know), ad (Sponsored), suggested (a
  // Follow or Join button in the header, so from someone you do not follow), video. The tag goes on the
  // largest wrapper holding only that post, measured again each tick because the feed list grows.
  const wrappers = new WeakMap();
  const header = u => u.querySelector('h4, h3, h2');
  function kinds(u) {
    const k = [];
    if (u.querySelector('[role="grid"][aria-label="Reels"]')) k.push('reels');
    if (u.querySelector('[aria-label="People you may know"]')) k.push('pymk');
    if (u.querySelector('a[href*="/ads/about"], a[aria-label="Sponsored"]') ||
      [...u.querySelectorAll('span:not(:has(*))')].some(s => s.textContent.trim() === 'Sponsored')) k.push('ad');
    const h = header(u);
    if (h && [...h.querySelectorAll('[role="button"]')].some(b => /^(Follow|Join)$/.test(b.textContent.trim()))) k.push('suggested');
    if (u.querySelector('video')) k.push('video');
    return k.join(' ');
  }
  function posts() {
    for (const u of document.querySelectorAll(`${MAIN} [aria-posinset]`)) {
      if (!header(u)) continue;
      const w = PV.lift(u), old = wrappers.get(u), k = kinds(u);
      if (old && old !== w) old.removeAttribute('pv-post');
      wrappers.set(u, w);
      if (w.getAttribute('pv-post') !== k) w.setAttribute('pv-post', k);
    }
  }

  // Who posted: the header link's text and its address (a page name like NASA, or a profile slug).
  function names(u) {
    const a = header(u)?.querySelector('a[href]');
    if (!a) return [];
    const out = [a.textContent.trim()];
    try {
      const url = new URL(a.href);
      const id = url.pathname === '/profile.php' ? url.searchParams.get('id') : url.pathname.split('/').filter(Boolean).pop();
      if (id) out.push(id);
    } catch {}
    return out;
  }

  // Numbers inside the React, Comment and Share buttons and the reaction summary.
  function counts() {
    for (const s of document.querySelectorAll(`${MAIN} [aria-posinset] [role="button"][aria-label] span:not([pv-count]):not(:has(*))`)) {
      if (!/^[\d.,]+\s*[KMB]?$/i.test(s.textContent.trim())) continue;
      const l = s.closest('[role="button"][aria-label]').getAttribute('aria-label');
      const k = /^React /.test(l) || /reactions?; see who reacted/i.test(l) ? 'reactions' : /^Comment on /.test(l) ? 'comments' : /^Share /.test(l) ? 'shares' : '';
      if (k) s.setAttribute('pv-count', k);
    }
  }

  // Block the Reels feed: opening it goes Home, and clicks on links to it do nothing. A reel someone sends
  // you (/reel/<number>) still opens.
  addEventListener('click', ev => {
    if (!PV.on?.('fbreels.block')) return;
    const a = ev.target.closest?.('a[href]');
    if (!a) return;
    let path;
    try { const u = new URL(a.href); if (u.host !== location.host) return; path = u.pathname; } catch { return; }
    if (REEL_FEED.test(path)) { ev.preventDefault(); ev.stopPropagation(); }
  }, true);

  PV.noAutoplay('fbmedia.autoplay');
  PV.start('facebook', { page, tick(p) {
    if (p === 'reels' && PV.on('fbreels.block')) { PV.pauseIn(document); location.replace('/'); return; }
    const main = document.querySelector(MAIN);
    const feedOff = PV.on('fbhome.feed') && p === 'home' && !PV.loginWall();
    PV.homeSearch(feedOff, {
      before: main && [...main.children].find(c => !c.matches('.pv-home')), native: null, input: null,
      toUrl: q => '/search/top/?q=' + encodeURIComponent(q), placeholder: 'Search Facebook', height: 48
    });
    if (feedOff) PV.pauseIn(main);
    PV.tagLinks(LINKS);
    metaAi();
    // "Your shortcuts" (groups and pages you visit) below the main menu list.
    PV.tagSections(`${MENU} h3`, [[/^Your shortcuts$/, 'fb-nav-shortcuts']], `${MENU} ul:has(a${to('/friends/')}), footer`, `${MENU}`);
    posts();
    PV.hideNamed('fbposts.fromNames', `${MAIN} [aria-posinset]`, names);
    counts();
  }});
})();
