// Threads (www.threads.com). Uses the shared runtime in src/run.js. Threads has no stable class names or
// test ids, so parts are found by link targets, icon titles and heading text and tagged with pv-tag.
// The For you feed is replaced by a search box that opens Threads search.
(() => {
  const { PV } = globalThis;
  const COL = '[role="region"][aria-label="Column body"]';

  function page(path = location.pathname) {
    if (PV.loginWall()) return 'login';
    if (path === '/' || path === '/for_you') return 'home';
    if (/^\/following\/?$/.test(path)) return 'following';
    if (path === '/search' && !new URLSearchParams(location.search).has('q')) return 'search';
    if (/^\/@[^/]+\/post\//.test(path)) return 'post';
    if (/^\/@[^/]+(\/(replies|media|reposts))?\/?$/.test(path)) return 'profile';
    return 'other';
  }

  // Menu links outside the feed column.
  const out = sel => `${sel}:not(${COL} *)`;
  const NAV = [
    [out('a[href="/search"]'), 'th-nav-search'],
    [out('a[href="/activity"]'), 'th-nav-activity'],
    [out('a[href="/insights/"]'), 'th-nav-insights'],
    [out('a[href^="/search?q="][href*="serp_type"]'), 'th-nav-topics'],
    [out('a[href="/communities/"]'), 'th-nav-topics'],
    [out('[role="button"][aria-label="Edit feeds"]'), 'th-nav-editfeeds'],
    [out('a[href="/following/"]'), 'th-nav-following'],
    [out('a[href="/saved/"]'), 'th-nav-saved'],
    [out('a[href="/liked/"]'), 'th-nav-liked'],
    [out('[role="button"][aria-label="Add a column"]'), 'th-addcolumn']
  ];
  const SECTIONS = [
    [/^Follow suggestions$/, 'th-follow'],
    [/^What people are saying/, 'th-trending'],
    [/^Topics picked for you$/, 'th-topics'],
    [/^Suggested communities$/, 'th-communities']
  ];

  // Profile header: follower and view counts.
  function profile() {
    for (const e of document.querySelectorAll(`${COL} span:not([pv-tag]):not(:has(*))`)) {
      const t = e.textContent.trim();
      if (/^[\d.,]+[KMB]? (followers?|recent views)$/.test(t)) PV.tag(e.closest('[role="button"]') || e, 'th-stat');
    }
  }

  // Post buttons by their icon titles.
  const BUTTONS = { Repost: 'th-repost', Share: 'th-share' };
  function buttons() {
    for (const t of document.querySelectorAll(`${COL} [role="button"] svg title`)) {
      const k = BUTTONS[t.textContent.trim()];
      if (k) PV.tag(t.closest('[role="button"]'), k);
    }
  }

  let tried = 0;
  PV.noAutoplay('thposts.autoplay');
  PV.start('threads', { page, tick(p) {
    const col = document.querySelector(COL);
    const feedOff = PV.on('thhome.feed') && p === 'home' && !PV.loginWall();
    PV.homeSearch(feedOff, {
      before: col, native: null, input: null,
      toUrl: q => '/search?q=' + encodeURIComponent(q) + '&serp_type=default', placeholder: 'Search Threads', height: 48
    });
    if (feedOff) PV.pauseIn(col);
    // The Following feed in place of For you, if the feed is shown (retried in case start-up routing cancels it).
    if (p === 'home' && !feedOff && PV.on('thhome.following') && Date.now() - tried > 2000) { tried = Date.now(); location.replace('/following'); return; }
    PV.tagLinks(NAV);
    PV.tagLinks([
      [`${COL} [role="button"]:has(> svg[aria-label="Create ghost post"])`, 'th-ghost'],
      [`${COL} a[href^="/search?q="][href*="serp_type"]`, 'th-topictag'],
      [`${COL} [role="button"][aria-label="Click to learn more about the fediverse"]`, 'th-fediverse'],
      [`${COL} a[href^="https://www.instagram.com/"]`, 'th-instagram'],
      ['a[href^="/search?from_author="]', 'th-searchfrom'],
      [`${COL} a[role="link"][href$="/replies"]`, 'th-tab-replies'],
      [`${COL} a[role="link"][href$="/media"]`, 'th-tab-media'],
      [`${COL} a[role="link"][href$="/reposts"]`, 'th-tab-reposts']
    ]);
    // The post box at the top of the feed: the block around its text field, up to the first post.
    for (const f of document.querySelectorAll(`${COL} [aria-label^="Empty text field"]:not([pv-head])`)) f.setAttribute('pv-head', 'th-compose');
    PV.tagSections(':is(h2, span):not(:has(*))', SECTIONS, 'input, footer, time, [role="region"], [role="navigation"]', `${COL}, body`);
    PV.tagCounts(COL, { Like: 'likes', Unlike: 'likes', Reply: 'replies', Repost: 'reposts', Share: 'shares' });
    buttons();
    // New thread: an icon button with a label in the narrow menu, a text button in the wide one.
    PV.tagLinks([[out('[role="button"][aria-label="New thread"]'), 'th-nav-new']]);
    PV.tagText(out('[role="button"]'), /^New thread$/, 'th-nav-new');
    if (p === 'profile') profile();
  }});
})();
