// Reddit (www.reddit.com). Uses the shared runtime in src/run.js. Feeds on Home, Popular, All and Explore are
// replaced by a search box of ours (Reddit's header search lives in a shadow root and cannot be moved).
(() => {
  const { PV, YTDC } = globalThis;

  function page(path = location.pathname) {
    if (/^\/((best|hot|new|top|rising)\/?)?$/.test(path)) return 'home';
    if (/^\/(r\/(popular|all)|explore)(\/|$)/.test(path)) return 'popular';
    if (/^\/search\/?$/.test(path)) return 'search';
    return 'other';
  }

  // Reddit draws parts of its menus and sidebar inside shadow roots, where page CSS cannot reach, so these
  // are hidden with an inline style that tick sets and clears, found by link or heading text.
  const LINKS = [
    [/^\/(r\/(popular|all)|explore|news)\/?$/, 'rdnav.popular'],
    [/^\/answers/, 'rdnav.answers'],
    [/ads\.reddit\.com|^\/advertise/, 'rdnav.getApp']
  ];
  const HEADS = [
    [/^Recent Posts$/i, 'rdnav.recent'],
    [/^Popular Communities$/i, 'rdnav.communities'],
    [/^(Related Answers|More posts you may like)$/i, 'rdposts.related']
  ];
  const NAV = '#left-sidebar, reddit-sidebar-nav, header, reddit-header-large';
  const SIDE = '#right-sidebar-container, #right-sidebar-contents, aside';

  function* deep(node, sel) {
    for (const el of node.querySelectorAll('*')) {
      if (el.matches(sel)) yield el;
      if (el.shadowRoot) yield* deep(el.shadowRoot, sel);
    }
  }
  const scopes = sel => [...document.querySelectorAll(sel)].filter((e, i, a) => !a.some(o => o !== e && o.contains(e)));
  // The closest part that can be hidden: a container in the same tree, else the shadow host holding it.
  const part = (el, container) => el.closest(container) || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : el.parentElement);
  function show(el, id) {
    const hide = PV.on(id);
    if (hide) { el.style.setProperty('display', 'none', 'important'); el.setAttribute('pv-hid', ''); }
    else if (el.hasAttribute('pv-hid')) { el.style.removeProperty('display'); el.removeAttribute('pv-hid'); }
  }

  function tagParts() {
    for (const scope of scopes(NAV)) for (const a of deep(scope, 'a[href]')) {
      const hit = LINKS.find(([re]) => re.test(a.getAttribute('href')));
      if (hit) show(a.closest('li, faceplate-tracker, faceplate-tooltip') || a, hit[1]);
    }
    for (const scope of scopes(SIDE)) for (const h of deep(scope, 'h2, h3, summary, [role="heading"]')) {
      const hit = HEADS.find(([re]) => re.test(h.textContent.trim()));
      if (hit) show(part(h, 'aside, section, reddit-recent-pages, faceplate-partial'), hit[1]);
    }
    for (const scope of scopes(NAV)) for (const b of deep(scope, 'a, button'))
      if (/^(Get App|Get the app|Advertise( on Reddit)?)$/i.test((b.getAttribute('aria-label') || b.textContent).trim())) show(b.closest('faceplate-tooltip, faceplate-tracker') || b, 'rdnav.getApp');
  }

  // Each post's action row lives in its shadow root, out of reach of page CSS, so one shared sheet is adopted
  // there; :host-context keys each rule off the setting's attribute on <html>, so changes still apply live.
  const SHADOW = [
    ['rdposts.counts', '[data-testid="action-row"] faceplate-number'],
    ['rdposts.share', 'slot[name="share-button"], shreddit-post-share-button']
  ];
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(SHADOW.map(([id, sel]) => `:host-context(html[${YTDC.BY_ID[id].attr}]) :is(${sel}){display:none!important}`).join('\n'));
  function adopt() {
    for (const post of document.querySelectorAll('shreddit-post:not([pv-sheet])')) {
      if (!post.shadowRoot) continue;
      post.shadowRoot.adoptedStyleSheets = [...post.shadowRoot.adoptedStyleSheets, sheet];
      post.setAttribute('pv-sheet', '');
    }
  }

  PV.noAutoplay('rdposts.autoplay');
  PV.start('reddit', { page, tick(p) {
    const on = (p === 'home' && PV.on('rdfeed.home')) || (p === 'popular' && PV.on('rdfeed.popular'));
    PV.homeSearch(on, {
      before: document.querySelector('#main-content shreddit-feed') || document.querySelector('#main-content > :not(.pv-home)'),
      toUrl: q => '/search/?q=' + encodeURIComponent(q), placeholder: 'Search Reddit', height: 48
    });
    tagParts();
    adopt();
    PV.hideNamed('rdposts.fromCommunities', 'shreddit-post', p => p.getAttribute('subreddit-name'));
  }});
})();
