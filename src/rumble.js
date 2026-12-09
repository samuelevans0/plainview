// Rumble (rumble.com). Uses the shared runtime in src/run.js. Home is replaced by Rumble's own header search
// pinned in the middle (or our box opening /search/all where the header bar is hidden).
(() => {
  const { PV } = globalThis;

  function page(path = location.pathname) {
    if (path === '/') return 'home';
    if (/^\/v[^/]*\.html$/.test(path)) return 'video';
    return 'other';
  }

  const CSS = `html[pv-search="pin"] [pv-pin]{height:48px}`;

  PV.noAutoplay('rbvideo.autoplay');
  PV.start('rumble', { page, css: CSS, tick(p) {
    const form = document.querySelector('form.header-search');
    PV.homeSearch(PV.on('rbhome.feed') && p === 'home', {
      before: document.querySelector('rum-home-page-provider'), native: form, input: form?.querySelector('input[name="query"]'),
      toUrl: q => '/search/all?q=' + encodeURIComponent(q), placeholder: 'Search Rumble', height: 48
    });
    PV.hideNamed('rbfeed.channels', ':is(rum-card-video, rum-card-short)', c => c.getAttribute('creator-name'));
  }});
})();
