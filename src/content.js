// Runs in every YouTube frame from document_start. Hiding is pure CSS keyed off attributes on <html>;
// the few things CSS cannot do (redirects, clicks, pausing) run from navigation events and one
// throttled MutationObserver.
(() => {
  const { ALL, BY_ID, defaults, effective, buildCss } = globalThis.YTDC;
  const root = document.documentElement;
  let values = defaults();
  const on = id => values['global.enabled'] && !!values[id] && values[id] !== 'default';
  const val = id => (values['global.enabled'] ? values[id] : BY_ID[id].default);

  // ---------- Page type, used by CSS scopes and behaviours
  function pageType(path = location.pathname) {
    if (location.hostname.includes('youtube-nocookie') || path.startsWith('/embed/')) return 'embed';
    if (path === '/') return 'home';
    if (path === '/watch') return 'watch';
    if (path.startsWith('/shorts/')) return 'shorts';
    if (path === '/results') return 'search';
    if (path === '/feed/subscriptions') return 'subs';
    if (path === '/feed/you') return 'you';
    if (/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/.test(path)) return 'channel';
    return 'other';
  }

  // ---------- Styles
  function ensureStyle() {
    if (document.getElementById('ytdc-style')) return;
    const st = document.createElement('style');
    st.id = 'ytdc-style';
    st.textContent = buildCss();
    (document.head || root).appendChild(st);
  }

  function applyAttributes() {
    const enabled = values['global.enabled'];
    for (const e of ALL) {
      if (e.master || e.skipped || e.site !== 'youtube' || e.siteSwitch) continue;
      const v = values[e.id];
      if (!enabled || v === false || v === undefined || v === '' || (e.type === 'select' && v === e.options[0][0])) root.removeAttribute(e.attr);
      else root.setAttribute(e.attr, e.type === 'select' ? v : '');
    }
    root.setAttribute('ytdc-page', pageType());
    // MAIN-world script reads quality from here
    if (enabled && values['global.quality'] !== 'auto') root.setAttribute('ytdc-quality', values['global.quality']);
    else root.removeAttribute('ytdc-quality');
  }

  // ---------- Redirects
  const HOME_TARGETS = { subscriptions: '/feed/subscriptions', you: '/feed/you', history: '/feed/history', watch_later: '/playlist?list=WL', liked: '/playlist?list=LL' };
  // Popularity still works as a URL parameter (the same one YouTube's filter menu uses). Upload date no longer
  // does; it is applied by clicking YouTube's "Recently uploaded" chip in searchSort() instead.
  const SORT = { view_count: 'CAM%253D', rating: 'CAE%253D' };
  const CHANNEL_ROOT = /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)\/?$/;

  function redirectFor(url) {
    if (!values['global.enabled']) return null;
    const u = new URL(url, location.href);
    if (!/(^|\.)youtube\.com$/.test(u.hostname) || u.hostname.startsWith('music.')) return null;
    const p = u.pathname;
    if (on('shorts.redirect')) {
      const m = p.match(/^\/shorts\/([\w-]{6,})/);
      if (m) return `/watch?v=${m[1]}`;
    }
    if (p === '/' && HOME_TARGETS[val('home.start')]) return HOME_TARGETS[val('home.start')];
    const ch = val('channel.start');
    if (ch && ch !== 'home' && CHANNEL_ROOT.test(p)) return p.replace(/\/$/, '') + '/' + ch + u.search;
    if (p === '/results' && SORT[val('search.sort')] && !u.searchParams.has('sp')) return `${p}${u.search}&sp=${SORT[val('search.sort')]}`;
    return null;
  }

  function checkRedirect() {
    if (pageType() === 'embed' || window.top !== window) return false;
    const to = redirectFor(location.href);
    if (to) { location.replace(to); return true; }
    return false;
  }

  // Catch link clicks before YouTube's router renders the page we are about to leave.
  document.addEventListener('click', ev => {
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    const a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    const to = redirectFor(a.href);
    if (!to) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    location.assign(to);
  }, true);

  // ---------- Shorts scroll lock
  const SHORTS_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']);
  const shortsLock = ev => {
    if (pageType() !== 'shorts' || !on('shorts.noScroll')) return;
    if (ev.type === 'keydown' && !SHORTS_KEYS.has(ev.key)) return;
    if (ev.type === 'keydown' && ev.target.closest && ev.target.closest('input, textarea, [contenteditable]')) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  };
  for (const t of ['wheel', 'keydown', 'touchmove']) window.addEventListener(t, shortsLock, { capture: true, passive: false });

  // ---------- Autoplay block: pause until the person interacts with the page
  let userActed = false;
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, ev => { if (ev.isTrusted) userActed = true; }, true);
  document.addEventListener('play', ev => {
    const v = ev.target;
    if (!on('global.noAutoplay') || userActed || !(v instanceof HTMLVideoElement)) return;
    if (v.closest('#movie_player.ad-showing')) return;
    v.pause();
  }, true);

  // ---------- One-shot actions per page view
  let done = new Set();
  let viewKey = '';
  let theaterTry = 0, theaterTries = 0;
  const once = (key, fn) => { if (done.has(key)) return; if (fn() !== false) done.add(key); };

  function onWatch() {
    const flexy = document.querySelector('ytd-watch-flexy');
    if (!flexy) return;
    // The size button exists before the player wires it up, and ads can delay it, so retry until
    // theater mode sticks. The wide cookie makes full page loads start in theater mode too.
    if (on('video.theater')) once('theater', () => {
      if (!/(^|; )wide=1/.test(document.cookie)) document.cookie = 'wide=1; path=/; max-age=31536000; secure';
      if (flexy.hasAttribute('theater')) return true;
      const b = document.querySelector('#movie_player :is(.ytp-size-button, button[aria-keyshortcuts="t"])');
      if (theaterTries >= 20) return true;
      if (!b || Date.now() - theaterTry < 1500) return false;
      theaterTry = Date.now();
      theaterTries++;
      b.click();
      return false;
    });
    if (on('video.noAutonext')) once('autonext', () => {
      const b = document.querySelector('#movie_player .ytp-autonav-toggle-button');
      if (!b) return false;
      if (b.getAttribute('aria-checked') === 'true') b.click();
    });
    if (on('video.expand')) once('expand', () => {
      const b = document.querySelector('ytd-watch-metadata ytd-text-inline-expander #expand');
      if (!b || !b.offsetParent) return false;
      b.click();
    });
    if (on('video.chapters')) once('chapters', () => {
      // YouTube keeps a second, hidden copy of this panel. Any expanded copy means it is already open.
      const panels = [...document.querySelectorAll('ytd-engagement-panel-section-list-renderer[target-id*="macro-markers"]')];
      const title = document.querySelector('#movie_player .ytp-chapter-container:not([style*="none"]) .ytp-chapter-title');
      if (!panels.length && !title) return false;
      if (panels.some(p => p.getAttribute('visibility') === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED')) return true;
      if (title && title.offsetParent) { keepScroll(); title.click(); return true; }
      return false;
    });
  }

  // Collapsed sidebar: YouTube opens a flyout (Subscriptions channel list, You menu) when the pointer rests on
  // those icons. Stopping the hover events on the icon before YouTube sees them keeps the flyout from opening at
  // all; the icon stays a normal link, and its hover highlight is CSS so it still shows.
  const FLYOUT = { '/feed/subscriptions': 'sidebar.subsFlyout', '/feed/you': 'sidebar.youFlyout' };
  const noFlyout = ev => {
    const e = ev.target instanceof Element && ev.target.closest('ytd-mini-guide-entry-renderer');
    const id = e && FLYOUT[e.querySelector('a[href]')?.getAttribute('href')];
    if (id && on(id)) ev.stopImmediatePropagation();
  };
  for (const t of ['pointerover', 'pointerenter', 'pointermove', 'mouseover', 'mouseenter', 'mousemove']) window.addEventListener(t, noFlyout, { capture: true, passive: true });

  // Opening the chapters panel makes YouTube scroll the page down to it. Hold the
  // position every frame for two seconds, and let go if the person scrolls.
  function keepScroll() {
    const x = scrollX, y = scrollY;
    let mine = false;
    const stop = () => { mine = true; };
    const evs = ['wheel', 'touchmove', 'keydown'];
    for (const t of evs) addEventListener(t, stop, { capture: true, passive: true });
    const until = performance.now() + 2000;
    const pin = () => {
      if (!mine && (scrollX !== x || scrollY !== y)) scrollTo(x, y);
      if (mine || performance.now() >= until) {
        for (const t of evs) removeEventListener(t, stop, { capture: true });
        return;
      }
      requestAnimationFrame(pin);
    };
    requestAnimationFrame(pin);
  }

  function searchSort() {
    if (val('search.sort') !== 'upload_date') return;
    once('sort', () => {
      const chip = [...document.querySelectorAll('ytd-search-header-renderer yt-chip-cloud-chip-renderer, ytd-search-header-renderer chip-view-model, ytd-search-header-renderer button')]
        .find(c => /^\s*recently uploaded\s*$/i.test(c.textContent));
      if (!chip) return false;
      if (chip.matches('[selected], [aria-selected="true"]') || chip.querySelector('[aria-selected="true"]')) return true;
      (chip.querySelector('button') || chip).click();
    });
  }

  function skipAd() {
    const player = document.querySelector('#movie_player.ad-showing');
    if (!player) return;
    const btn = player.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern');
    if (btn) { btn.click(); return; }
    const v = player.querySelector('video');
    if (v && Number.isFinite(v.duration) && v.duration > 0) v.currentTime = v.duration;
  }

  function nativePlayer() {
    const v = document.querySelector('#movie_player video.html5-main-video');
    if (!v) return;
    const want = on('global.plainControls') && pageType() !== 'embed';
    if (want && !v.controls) v.controls = true;
    if (!want && v.controls && v.dataset.ytdcControls) v.controls = false;
    if (want) v.dataset.ytdcControls = '1';
  }

  function sidebar() {
    if (on('sidebar.collapse')) once('collapse', () => {
      const app = document.querySelector('ytd-app');
      if (!app) return false;
      if (app.hasAttribute('guide-persistent-and-visible')) document.querySelector('#guide-button button, #guide-button')?.click();
    });
    const expand = (key, sel) => once(key, () => {
      const sec = [...document.querySelectorAll('ytd-guide-section-renderer')].find(s => s.matches(sel));
      const exp = sec && sec.querySelector('ytd-guide-collapsible-entry-renderer:not([expanded]) #expander-item');
      if (!sec) return false;
      if (exp) exp.click();
    });
    if (on('sidebar.slim')) {
      slimGuide();
      watchLater();
    } else document.querySelector('.ytdc-wl')?.remove();
    if (on('sidebar.expandYou')) expand('expandYou', ':has(a[href="/feed/playlists"], a[href="/playlist?list=WL"])');
    if (on('sidebar.expandSubs')) expand('expandSubs', ':has(a[href="/feed/channels"])');
  }

  // YouTube can open the full sidebar after load, so keep closing it (at most once a second).
  let slimTry = 0;
  function slimGuide() {
    if (!document.querySelector('ytd-app[guide-persistent-and-visible]') || Date.now() - slimTry < 1000) return;
    slimTry = Date.now();
    document.querySelector('#guide-button button, #guide-button')?.click();
  }

  // Adds a Watch later icon after Subscriptions in the collapsed sidebar.
  function wlIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '24'); svg.setAttribute('height', '24'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', 'M12 2a10 10 0 100 20 10 10 0 000-20Zm0 18.2a8.2 8.2 0 110-16.4 8.2 8.2 0 010 16.4ZM12.9 7h-1.8v5.4l4.6 2.7.9-1.5-3.7-2.2V7Z');
    svg.append(path);
    return svg;
  }
  function watchLater() {
    const subs = document.querySelector('ytd-mini-guide-renderer ytd-mini-guide-entry-renderer:has(a[href="/feed/subscriptions"])');
    if (!subs) return;
    let wl = document.querySelector('.ytdc-wl');
    if (!wl) {
      wl = document.createElement('a');
      wl.className = 'ytdc-wl';
      wl.href = '/playlist?list=WL';
      wl.title = 'Watch later';
      const label = document.createElement('span');
      label.textContent = 'Watch later';
      wl.append(wlIcon(), label);
    }
    if (subs.nextElementSibling !== wl) subs.after(wl);
    wl.classList.toggle('ytdc-wl-on', new URLSearchParams(location.search).get('list') === 'WL' && location.pathname === '/playlist');
  }

  // ---------- Thumbnail frame swap
  const THUMB_RE = /^(https:\/\/i\d?\.ytimg\.com\/vi(?:_webp)?\/[\w-]+\/)(?:hq|mq|sd|maxres)?(?:default|720|[123])\.(jpg|webp)/;
  function thumbs() {
    const want = val('cards.thumbFrame');
    if (want === 'hqdefault' && !document.querySelector('img[data-ytdc-src]')) return;
    for (const img of document.querySelectorAll('img[src*="ytimg.com/vi"]')) {
      if (want === 'hqdefault' || !values['global.enabled']) {
        if (img.dataset.ytdcSrc) { img.src = img.dataset.ytdcSrc; delete img.dataset.ytdcSrc; }
        continue;
      }
      const m = img.src.match(THUMB_RE);
      if (!m) continue;
      const next = `${m[1].replace('/vi_webp/', '/vi/')}${want}.jpg`;
      if (img.src === next) continue;
      if (!img.dataset.ytdcSrc) img.dataset.ytdcSrc = img.src;
      img.src = next;
    }
  }

  // ---------- Home grid row limit
  function rows() {
    if (pageType() !== 'home' && !document.querySelector('[ytdc-over]')) return;
    const grid = pageType() === 'home' && document.querySelector('ytd-browse[page-subtype="home"] ytd-rich-grid-renderer');
    const items = grid ? grid.querySelectorAll('#contents > ytd-rich-item-renderer') : [];
    const n = parseInt(val('home.rows'), 10);
    let per = parseInt(getComputedStyle(grid || root).getPropertyValue('--ytd-rich-grid-items-per-row'), 10) || 0;
    if (!per && items[0]) per = Math.max(1, Math.round(grid.querySelector('#contents').clientWidth / items[0].offsetWidth));
    items.forEach((it, i) => {
      const hide = values['global.enabled'] && n > 0 && per > 0 && i >= n * per;
      if (hide) it.setAttribute('ytdc-over', ''); else it.removeAttribute('ytdc-over');
    });
  }

  // ---------- Text-based tags that CSS cannot match on its own
  const SHELF_KINDS = [
    ['foryou', /^for you$/i], ['popular', /^popular/i], ['videos', /^videos$/i], ['shorts', /^shorts$/i],
    ['live', /live/i], ['releases', /^releases$/i], ['members', /members/i], ['channels', /channels|featured/i], ['playlist', /playlist/i]
  ];
  function tags() {
    const type = pageType();
    // Signed-in top bar: find the Create button by its text in case its markup differs from the CSS selector.
    for (const b of document.querySelectorAll('ytd-masthead #end :is(button, a)')) {
      const t = (b.getAttribute('aria-label') || b.title || b.textContent || '').trim();
      if (/^create$/i.test(t)) (b.closest('ytd-button-renderer, yt-button-view-model, ytd-topbar-menu-button-renderer') || b).setAttribute('ytdc-mh', 'create');
    }
    if (type === 'channel') {
      for (const sec of document.querySelectorAll('ytd-browse[page-subtype="channels"] ytd-item-section-renderer:not([ytdc-shelf])')) {
        const t = (sec.querySelector('#title, #title-text, .ytShelfHeaderLayoutTitle, yt-section-header-view-model h2')?.textContent || '').trim();
        let kind = 'other';
        if (sec.querySelector('ytd-reel-shelf-renderer, ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model')) kind = 'shorts';
        else if (sec.querySelector('ytd-grid-channel-renderer, ytd-channel-renderer')) kind = 'channels';
        else if (sec.querySelector('ytd-recognition-shelf-renderer')) kind = 'members';
        else if (sec.querySelector('ytd-channel-video-player-renderer, ytd-channel-featured-content-renderer')) kind = 'featured';
        else for (const [k, re] of SHELF_KINDS) if (re.test(t)) { kind = k; break; }
        if (!t && kind === 'other' && !sec.querySelector('ytd-shelf-renderer, yt-section-header-view-model')) continue; // still loading
        sec.setAttribute('ytdc-shelf', kind);
      }
      for (const span of document.querySelectorAll('ytd-browse[page-subtype="channels"] yt-page-header-view-model yt-content-metadata-view-model span.ytContentMetadataViewModelMetadataText:not([ytdc-meta]), ytd-browse[page-subtype="channels"] yt-page-header-view-model yt-content-metadata-view-model span[role="text"]:not([ytdc-meta])')) {
        const t = span.textContent.trim();
        span.setAttribute('ytdc-meta', t.startsWith('@') ? 'handle' : /subscriber/i.test(t) ? 'subs' : /video/i.test(t) ? 'videos' : 'other');
      }
    }
    for (const item of document.querySelectorAll('ytd-menu-service-item-renderer:not([ytdc-item]), ytd-compact-link-renderer:not([ytdc-item]), yt-list-item-view-model:not([ytdc-item])')) {
      const t = item.textContent.trim().toLowerCase();
      item.setAttribute('ytdc-item', t === 'report' ? 'report' : t === 'help' ? 'help' : t === 'send feedback' ? 'feedback' : 'other');
    }
  }

  // ---------- Shelves whose heading matches the "Hide shelves with these titles" list
  const SHELF = 'ytd-rich-section-renderer, ytd-item-section-renderer, ytd-shelf-renderer, ytd-reel-shelf-renderer, ytd-horizontal-card-list-renderer';
  const norm = s => s.replace(/\s+/g, ' ').trim().toLowerCase().replace(/\u2019/g, "'");
  function titled() {
    const want = String(values['home.titled'] || '').split(/[,\n]/).map(norm).filter(Boolean);
    const hit = new Set();
    if (want.length) for (const h of document.querySelectorAll(':is(ytd-rich-shelf-renderer, ytd-shelf-renderer, ytd-reel-shelf-renderer, ytd-horizontal-card-list-renderer) #title'))
      if (want.includes(norm(h.textContent))) { const c = h.closest(SHELF); if (c) hit.add(c.parentElement?.closest('ytd-rich-section-renderer, ytd-item-section-renderer') || c); }
    for (const el of document.querySelectorAll('[pv-titled]')) if (!hit.has(el)) el.removeAttribute('pv-titled');
    for (const el of hit) el.setAttribute('pv-titled', '');
  }

  // ---------- Tick: throttled, driven by the observer and navigation
  let pending = false;
  function tick() {
    pending = false;
    if (!values['global.enabled']) { thumbs(); rows(); return; }
    const key = location.pathname + location.search;
    if (key !== viewKey) { viewKey = key; done = new Set(); theaterTries = 0; userActed = false; }
    const type = pageType();
    if (type === 'watch') onWatch();
    if (type === 'search') searchSort();
    if (on('global.adSkip')) skipAd();
    nativePlayer();
    sidebar();
    thumbs();
    rows();
    tags();
    titled();
  }
  const schedule = () => { if (!pending) { pending = true; setTimeout(tick, 250); } };

  function onNavigate() {
    root.setAttribute('ytdc-page', pageType());
    if (checkRedirect()) return;
    schedule();
  }

  // ---------- Start
  function apply() {
    ensureStyle();
    applyAttributes();
    schedule();
  }

  YTDC.load().then(saved => {
    values = effective(saved, 'youtube');
    if (checkRedirect()) return;
    apply();
  });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !ch.values) return;
    values = effective(ch.values.newValue, 'youtube');
    done = new Set();
    applyAttributes();
    schedule();
  });

  document.addEventListener('yt-navigate-finish', onNavigate);
  window.addEventListener('popstate', onNavigate);
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
  setInterval(() => {
    if (on('sidebar.slim')) slimGuide();
    if (on('global.adSkip') && document.querySelector('#movie_player.ad-showing')) skipAd();
    // The main video can start while the ad class is still being removed, so catch it here too.
    if (on('global.noAutoplay') && !userActed) {
      const v = document.querySelector('#movie_player:not(.ad-showing) video.html5-main-video');
      if (v && !v.paused) v.pause();
    }
  }, 500);
  // The <style> can be lost if YouTube rewrites <head>; restore it.
  document.addEventListener('DOMContentLoaded', () => { ensureStyle(); schedule(); });
})();
