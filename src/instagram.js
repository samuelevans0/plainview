// Instagram (www.instagram.com). Uses the shared runtime in src/run.js. Instagram has no stable class names
// or test ids, so parts are found by link targets, icon labels and heading text and tagged with pv-tag.
// Home's feed is replaced by a search box that opens Instagram's keyword search.
(() => {
  const { PV } = globalThis;

  function page(path = location.pathname) {
    if (PV.loginWall()) return 'login';
    if (path === '/') return 'home';
    if (/^\/reels\//.test(path)) return 'reels';
    if (path === '/explore/') return 'explore';
    if (/^\/(explore|direct|accounts)\//.test(path)) return 'other';
    if (/^\/([^/]+\/)?(p|reel)\/[^/]+\/?$/.test(path)) return 'post';
    if (/^\/[^/]+\/((reels|reposts|tagged)\/)?$/.test(path)) return 'profile';
    return 'other';
  }

  // Left menu items by link target or icon label; each lifted to its wrapper.
  const icon = l => `a[role="link"]:has(svg[aria-label="${l}"]):not(main a)`;
  const NAV = [
    [`a[href="/reels/"]:not(main a)`, 'ig-nav-reels'],
    [`a[href="/explore/"]:not(main a)`, 'ig-nav-search'],
    [`a[href^="/direct/"]:not(main a)`, 'ig-nav-messages'],
    [icon('Notifications'), 'ig-nav-notifications'],
    [icon('New post'), 'ig-nav-create'],
    [`a[href="/accounts/insights/"]:not(main a), ${icon('Dashboard')}, ${icon('Professional dashboard')}`, 'ig-nav-dashboard'],
    [icon('Also from Meta'), 'ig-nav-meta']
  ];
  const SECTIONS = [[/^Suggested for you$/, 'ig-suggested'], [/^Similar accounts$/, 'ig-similar']];

  // Feed posts: sponsored, suggested and video posts, by their own small labels.
  function posts() {
    for (const a of document.querySelectorAll('main article:not([pv-post]), main article[pv-post=""]')) {
      const leaves = [...a.querySelectorAll('span, div')].filter(e => !e.children.length).map(e => e.textContent.trim());
      if (!leaves.length) continue;
      a.setAttribute('pv-post', leaves.includes('Sponsored') ? 'ad' : leaves.includes('Suggested for you') ? 'suggested' : a.querySelector('video') ? 'video' : '');
    }
  }

  // Profile header numbers and the "Followed by" line.
  function profile() {
    for (const e of document.querySelectorAll('main header :is(a, span, div):not([pv-tag])')) {
      if (e.children.length > 2) continue;
      const t = e.textContent.trim();
      if (/^[\d.,]+[KMB]? (posts?|followers?|following)$/i.test(t) && !e.parentElement.closest('[pv-tag="ig-stat"]')) PV.tag(e, 'ig-stat');
    }
    for (const a of document.querySelectorAll('main header a[href$="/followers/mutualOnly"]')) PV.tag(a, 'ig-mutual');
  }

  // "Liked by x and N others" and "N likes" lines under posts.
  function likedBy() {
    for (const e of document.querySelectorAll('main section span:not([pv-tag]), main section div[role="button"]:not([pv-tag])')) {
      const t = e.textContent.trim();
      if (t.length < 80 && /^(Liked by .+ and [\d.,]+[KMB]? others?|[\d.,]+[KMB]? likes?)$/.test(t) && !e.parentElement.closest('[pv-tag="ig-likedby"]')) PV.tag(e, 'ig-likedby');
    }
  }

  // The Explore grid: everything beside the search bar on /explore/.
  function explore() {
    const input = document.querySelector('main input[aria-label="Search input"]');
    if (!input) return;
    let el = input;
    while (el.parentElement && !el.parentElement.matches('main') && el.parentElement.children.length === 1) el = el.parentElement;
    for (const sib of el.parentElement?.children || []) if (sib !== el) PV.tag(sib, 'ig-explore-grid');
  }

  // The "Turn on Notifications" dialog: its whole overlay, the highest block around it without the page itself.
  function prompts() {
    for (const d of document.querySelectorAll('[role="dialog"]:not([pv-seen])')) {
      if (![...d.querySelectorAll('span, h2')].some(e => e.textContent.trim() === 'Turn on Notifications')) continue;
      d.setAttribute('pv-seen', '');
      let el = d;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.querySelector('main')) el = el.parentElement;
      PV.tag(el, 'ig-notifprompt');
    }
  }

  let tried = 0;

  PV.noAutoplay('igmedia.autoplay');
  PV.start('instagram', { page, tick(p) {
    const main = document.querySelector('main[role="main"]');
    const feedOff = PV.on('ighome.feed') && p === 'home' && !PV.loginWall();
    PV.homeSearch(feedOff, {
      before: main && [...main.children].find(c => !c.matches('.pv-home')), native: null, input: null,
      toUrl: q => '/explore/search/keyword/?q=' + encodeURIComponent(q), placeholder: 'Search Instagram', height: 48
    });
    if (feedOff) PV.pauseIn(main);
    // The Reels feed opens Home; a single Reel someone sends (/reel/...) still opens.
    if (p === 'reels' && PV.on('igreels.block')) { PV.pauseIn(document); location.replace('/'); return; }
    // The Following feed in place of For you, if the feed is shown. Retried: Instagram's own start-up routing
    // can cancel the first attempt.
    if (p === 'home' && !feedOff && PV.on('ighome.following') && !/variant=following/.test(location.search) && Date.now() - tried > 2000) {
      tried = Date.now(); location.replace('/?variant=following'); return;
    }
    PV.tagLinks(NAV);
    PV.tagLinks([
      ['main [role="tablist"] a[href$="/reels/"]', 'ig-tab-reels'],
      ['main [role="tablist"] a[href$="/reposts/"]', 'ig-tab-reposts'],
      ['main [role="tablist"] a[href$="/tagged/"]', 'ig-tab-tagged'],
      ['main a[href^="/reels/audio/"]', 'ig-audio']
    ]);
    // The story tray is measured like a section (it ends where the posts begin).
    for (const ul of document.querySelectorAll('main ul:not([pv-head]):has(> li [aria-label^="Story by"])')) ul.setAttribute('pv-head', 'ig-stories');
    PV.tagSections('main span:not(:has(*))', SECTIONS, 'footer, article, input', 'main, body');
    PV.tagCounts('main', { Like: 'likes', Unlike: 'likes', Comment: 'comments', Repost: 'reposts', Share: 'shares' });
    posts(); likedBy(); prompts();
    if (p === 'profile') profile();
    if (p === 'explore') explore();
  }});
})();
