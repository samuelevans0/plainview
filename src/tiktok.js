// TikTok (www.tiktok.com). Uses the shared runtime in src/run.js. Feeds are replaced by a search box of ours
// (TikTok's header search is hidden at most widths) and videos in a hidden feed are kept paused.
(() => {
  const { PV } = globalThis;
  const MAIN = ':is(main, div)[id^="main-content-"]';

  function page(path = location.pathname) {
    if (path === '/' || /^\/foryou\/?$/.test(path)) return 'foryou';
    if (/^\/following\/?$/.test(path)) return 'following';
    if (/^\/explore\/?$/.test(path)) return 'explore';
    return 'other';
  }
  const hidden = (p = page()) => ['foryou', 'following', 'explore'].includes(p) && PV.on?.('ttfeed.' + p);

  // The feed starts the next video as it scrolls into place; stop that while the feed is hidden.
  addEventListener('play', ev => {
    if (hidden() && ev.target instanceof HTMLVideoElement && ev.target.closest(MAIN)) ev.target.pause();
  }, true);

  const checked = new WeakSet();
  PV.start('tiktok', { page, tick(p) {
    const main = document.querySelector(MAIN);
    const off = hidden(p);
    PV.homeSearch(off, { before: main, toUrl: q => '/search?q=' + encodeURIComponent(q), placeholder: 'Search TikTok', height: 52 });
    if (off) PV.pauseIn(main);
    // Promo tooltips and pop-ups have no stable attributes; find them by their text and tag the floating box.
    // Each element is read once (promos mount as new nodes), so a tick only reads what is new.
    if (PV.on('ttnav.promos')) for (const el of document.querySelectorAll('body :is(div, p, span)')) {
      if (checked.has(el)) continue;
      checked.add(el);
      if (el.children.length > 3) continue;
      const t = el.textContent.trim();
      if (!/^(.{0,30}deals? end soon|Post video|TikTok Shop is now available on web!.*)$/i.test(t) || t.length > 90) continue;
      let box = el;
      while (box.parentElement && box.parentElement !== document.body && !['fixed', 'absolute'].includes(getComputedStyle(box).position)) box = box.parentElement;
      if (box.parentElement && !box.querySelector('[data-e2e^="nav-"]')) box.setAttribute('pv-tag', 'ttpromo');
    }
    if (PV.on('ttpages.suggested')) PV.tagText('p, h2, h3, span', /^Suggested accounts$/, 'ttsuggested-h');
    for (const h of document.querySelectorAll('[pv-tag="ttsuggested-h"]')) {
      let box = h.parentElement;
      while (box && box.parentElement && box.parentElement.children.length === 1) box = box.parentElement;
      box?.setAttribute('pv-tag', 'ttsuggested');
    }
  }});
})();
