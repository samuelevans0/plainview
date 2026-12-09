// Spotify (open.spotify.com). Uses the shared runtime in src/run.js. Behaviour: Spotify's own search bar
// pinned in the middle of Home, tagging parts found only by their text, and Spotify's "Switch to audio".
(() => {
  const { PV } = globalThis;

  function page(path = location.pathname) {
    if (path === '/') return 'home';
    if (/^\/search\/?$/.test(path)) return 'search';
    if (path.startsWith('/search/')) return 'results';
    return 'other';
  }

  const CSS = `
html[pv-search="pin"] [pv-pin] form{height:56px}
html[pv-search="pin"] [pv-pin] input{font-size:16px}
html[ytdc-sphome-search][ytdc-page="home"] [pv-tag="chips"]{display:none!important}`;

  // Home filter chips (All, Music, Podcasts...) sit above the feed; tag their row by its labels.
  function chips() {
    const all = [...document.querySelectorAll('main :is(button, [role="option"], [role="checkbox"]):not([pv-seen])')]
      .find(e => e.textContent.trim() === 'All');
    if (!all) return;
    all.setAttribute('pv-seen', '');
    let row = all.parentElement;
    while (row && row !== document.body && !/Podcasts|Music|Audiobooks/.test(row.textContent.replace(/^All/, ''))) row = row.parentElement;
    if (row && row !== document.body && row.textContent.length < 200) row.setAttribute('pv-tag', 'chips');
  }

  // Shelves and Now Playing panel cards have no stable attributes; CSS hides them by these tags.
  const TAGS = [[/music videos?|video podcasts?|^watch more from /i, 'video'], [/^about the artist$/i, 'about'], [/^credits$/i, 'credits'],
    [/^(on tour|concerts?|tour dates)/i, 'tour'], [/^merch/i, 'merch'], [/^next in queue$/i, 'queue'],
    [/^artist pick$/i, 'pick'], [/^featuring /i, 'featuring'], [/^discovered on$/i, 'discovered'], [/^fans also like$/i, 'fanslike'],
    [/^appears on$/i, 'appearson'], [/^artist playlists$/i, 'artistplaylists'], [/^more by /i, 'moreby'], [/^more podcasts like this$/i, 'similar']];
  const UPSELL = /^(Premium|Explore Premium|Upgrade|Upgrade to Premium)$/;
  const SHELF = 'section[data-testid="component-shelf"], section[aria-label]';

  // Typing in Spotify's bar opens results (or a loading list) at once. On Home the pinned bar keeps the
  // typing to itself and searches on Enter, by navigating the way Spotify's own links do.
  const held = ev => PV.on('sphome.search') && page() === 'home' && ev.target.matches?.('[pv-pin] [data-testid="search-input"]');
  for (const t of ['input', 'change']) addEventListener(t, ev => { if (held(ev)) ev.stopImmediatePropagation(); }, true);
  addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || !held(ev)) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const q = ev.target.value.trim();
    if (!q) return;
    history.pushState(null, '', '/search/' + encodeURIComponent(q));
    dispatchEvent(new PopStateEvent('popstate'));
  }, true);

  PV.start('spotify', {
    page, css: CSS,
    tick(p) {
      const input = document.querySelector('[data-testid="search-input"]');
      PV.homeSearch(PV.on('sphome.search') && p === 'home', {
        before: document.querySelector('[data-testid="home-page"]'), native: input?.closest('form')?.parentElement, input,
        toUrl: q => '/search/' + encodeURIComponent(q), placeholder: 'What do you want to play?', height: 56
      });
      if (p === 'home') chips();
      if (PV.on('spother.upsell')) PV.tagText('[data-testid="global-nav-bar"] :is(button, a)', UPSELL, 'upsell');
      // The container is the nearest shelf, never a whole page section; Artist pick sits in a grid cell.
      PV.tagHeadings(':is(section, aside) :is(h2, h3)', TAGS, 'section:not([data-testid$="-page"]), [data-testid="grid-container"] > *');
      if (PV.on('spother.install')) PV.tagText('[data-testid="global-nav-bar"] :is(button, a)', /^Install App$/, 'install');
      if (PV.on('spother.onboarding')) PV.tagText('[data-testid="global-nav-bar"] :is(button, a), nav :is(button, a)', /^Onboarding Checklist$/, 'onboarding');
      if (PV.on('spother.libraryPromos')) for (const h of document.querySelectorAll('nav :is(section, div)[aria-label] :is(span, h3, p):not([pv-seen])')) {
        h.setAttribute('pv-seen', '');
        const t = h.textContent.trim();
        if (/^(Create your first playlist|Let['’]s find some podcasts to follow)$/.test(t)) h.closest('section, li, [role="listitem"]')?.setAttribute('pv-tag', 'libpromo');
      }
      PV.hideTitled('spother.titled', `:is(${SHELF}) h2, [data-testid="rich-title-row-shelf-header"] h2`, h => h.closest(SHELF) || h.closest('section:not([data-testid$="-page"])'));
      // Take Spotify's own "Switch to audio" when it offers one (once per button).
      if (PV.on('spvideo.toAudio')) for (const b of document.querySelectorAll('button:not([pv-clicked])')) {
        const t = (b.getAttribute('aria-label') || b.textContent || '').trim();
        if (/^switch to audio/i.test(t)) { b.setAttribute('pv-clicked', ''); b.click(); }
      }
    }
  });
})();
