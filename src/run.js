// Shared runtime for the sites other than YouTube. Each site script calls PV.start with its page types and
// a tick function. Hiding is CSS keyed off attributes on <html>, as on YouTube; tick handles what CSS
// cannot (search boxes, text tagging, pausing). Sites route with pushState, so tick reruns on DOM changes.
(() => {
  const { ALL, defaults, effective, buildCss } = globalThis.YTDC;
  const root = document.documentElement;
  const PV = globalThis.PV = {};

  PV.start = (site, { page = () => 'other', css = '', tick = () => {} }) => {
    let values = defaults();
    const on = PV.on = id => values['global.enabled'] && !!values[id];
    PV.value = id => values['global.enabled'] ? values[id] : undefined;

    function ensureStyle() {
      if (document.getElementById('ytdc-style')) return;
      const st = document.createElement('style');
      st.id = 'ytdc-style';
      st.textContent = buildCss(site) + BASE_CSS + css;
      (document.head || root).appendChild(st);
    }

    function applyAttributes() {
      for (const e of ALL) {
        if (e.site !== site || e.siteSwitch) continue;
        if (on(e.id)) root.setAttribute(e.attr, '');
        else root.removeAttribute(e.attr);
      }
      root.setAttribute('ytdc-page', page());
    }

    function run() {
      const p = page();
      if (root.getAttribute('ytdc-page') !== p) root.setAttribute('ytdc-page', p);
      tick(p); // PV.on is false for everything while Plainview is off, so tick undoes its own changes
    }

    let pending = false;
    function schedule() {
      if (pending) return;
      pending = true;
      setTimeout(() => { pending = false; run(); }, 150);
    }

    function apply() { ensureStyle(); applyAttributes(); schedule(); }

    YTDC.load().then(saved => { values = effective(saved, site); apply(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && ch.values) { values = effective(ch.values.newValue, site); apply(); }
    });
    // The page type changes before the new page paints, so page-scoped hiding never flashes; tick waits.
    function changed() {
      const p = page();
      if (root.getAttribute('ytdc-page') !== p) root.setAttribute('ytdc-page', p);
      schedule();
    }
    window.addEventListener('popstate', changed);
    new MutationObserver(changed).observe(root, { childList: true, subtree: true });
    applyAttributes();
    document.addEventListener('DOMContentLoaded', () => { ensureStyle(); schedule(); });
  };

  // ---------- Home search. With the site's own search bar visible, it is pinned over an empty slot in the
  // middle, so typing, Enter, suggestions and recents all stay the site's own. Where the site hides its bar
  // (narrow windows, some layouts), a plain box of ours opens the site's search results page instead.
  const BASE_CSS = `
.pv-home{flex:1 1 auto;align-self:stretch;min-height:calc(100vh - 220px);display:grid;place-items:center;padding:24px 16px;box-sizing:border-box}
.pv-slot{width:min(640px,100%);height:var(--pv-h,48px)}
html:not([pv-search]) .pv-home{display:none}
[pv-titled]{display:none!important}
html[pv-search="pin"] [pv-pin]{position:fixed!important;left:var(--pv-x)!important;top:var(--pv-y)!important;width:var(--pv-w)!important;
  max-width:none!important;margin:0!important;transform:none!important;z-index:2147483000}
html[pv-search="pin"] .pv-own,html[pv-search="own"] .pv-slot{display:none}
.pv-own{width:min(640px,100%);display:flex;align-items:center;gap:8px;height:52px;padding:0 6px 0 20px;box-sizing:border-box;color:inherit;
  border-radius:26px;background:color-mix(in srgb,currentColor 7%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 22%,transparent);
  transition:box-shadow .15s cubic-bezier(.3,0,.4,1)}
.pv-own:hover{box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 45%,transparent)}
.pv-own:focus-within{box-shadow:inset 0 0 0 2px currentColor}
.pv-own input{all:unset;flex:1;min-width:0;font:inherit;font-size:16px;line-height:24px;color:inherit}
.pv-own input::placeholder{color:inherit;opacity:.6}
.pv-own button{all:unset;cursor:pointer;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;color:inherit;opacity:.75}
.pv-own button:hover{opacity:1;background:color-mix(in srgb,currentColor 10%,transparent)}
.pv-own button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.pv-own{transition:none}}`;

  let box, pinned, url;
  const slot = () => box.firstChild;
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  // Pin to the slot. The bar may sit inside a transformed ancestor, where fixed is not relative to the
  // window, so measure where it landed and correct by the difference.
  function place() {
    if (root.getAttribute('pv-search') !== 'pin' || !box?.isConnected || !pinned) return;
    const t = slot().getBoundingClientRect();
    const cur = n => parseFloat(root.style.getPropertyValue(n)) || 0;
    let x = cur('--pv-x'), y = cur('--pv-y');
    if (!root.style.getPropertyValue('--pv-x')) { x = t.left; y = t.top; }
    else { const r = pinned.getBoundingClientRect(); x += t.left - r.left; y += t.top - r.top; }
    root.style.setProperty('--pv-x', Math.round(x) + 'px');
    root.style.setProperty('--pv-y', Math.round(y) + 'px');
    root.style.setProperty('--pv-w', Math.round(t.width) + 'px');
  }
  const sizes = new ResizeObserver(place);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, { passive: true, capture: true });

  function searchOff() { root.removeAttribute('pv-search'); }

  // A login wall (the signed-out Home, or a password prompt) has a password field. Pages that replace the
  // whole feed must not treat it as Home, or the login fields are hidden.
  PV.loginWall = () => !!document.querySelector('input[type="password" i]');

  // before: element the slot goes in front of (the hidden feed). native: the site's search bar container.
  // toUrl: query -> results URL, used by our own box. Returns true when the box was just placed.
  PV.homeSearch = (active, { before, native, input, toUrl, placeholder = 'Search', height = 48 }) => {
    if (!active || !before) { searchOff(); return false; }
    url = toUrl;
    if (!box) {
      box = document.createElement('div');
      box.className = 'pv-home';
      box.innerHTML = `<div class="pv-slot"></div><form class="pv-own" role="search"><input type="search" autocomplete="off" spellcheck="false">
<button type="submit" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></form>`;
      box.querySelector('form').addEventListener('submit', ev => {
        ev.preventDefault();
        const q = box.querySelector('input').value.trim();
        if (q) location.assign(url(q));
      });
      sizes.observe(box);
    }
    const own = box.querySelector('input');
    own.placeholder = placeholder;
    own.setAttribute('aria-label', placeholder);
    box.style.setProperty('--pv-h', height + 'px');
    const pin = native && visible(native);
    if (native !== pinned) { pinned?.removeAttribute('pv-pin'); pinned = native; native?.setAttribute('pv-pin', ''); }
    root.setAttribute('pv-search', pin ? 'pin' : 'own');
    let placed = false;
    if (box.nextElementSibling !== before) { before.before(box); placed = true; }
    place();
    if (placed && !document.activeElement?.matches('input, textarea, [contenteditable="true"]')) (pin ? input : own)?.focus({ preventScroll: true });
    return placed;
  };

  // ---------- Tag parts that have no stable attributes by their heading text. rules: [[regex, tag]].
  // The tag goes on the closest `container` (or the heading's parent); CSS decides what each tag hides.
  PV.tagHeadings = (headings, rules, container) => {
    for (const h of document.querySelectorAll(`${headings}:not([pv-seen])`)) {
      h.setAttribute('pv-seen', '');
      const text = h.textContent.trim();
      const hit = rules.find(([re]) => re.test(text));
      if (hit) ((container && h.closest(container)) || h.parentElement).setAttribute('pv-tag', hit[1]);
    }
  };

  // Hide parts whose heading matches a title the person typed into a text setting (comma or line separated,
  // case-insensitive, whole title). container: heading -> element to hide. Rechecked every tick, so editing or
  // clearing the list brings parts back at once.
  const titles = id => String(PV.value(id) || '').split(/[,\n]/).map(t => t.trim().toLowerCase()).filter(Boolean);
  const norm = t => t.replace(/\s+/g, ' ').trim().toLowerCase().replace(/[’]/g, "'");
  PV.hideTitled = (id, headings, container = h => h.parentElement) => {
    const want = titles(id).map(norm);
    const hit = new Set();
    if (want.length) for (const h of document.querySelectorAll(headings)) if (want.includes(norm(h.textContent))) { const c = container(h); if (c) hit.add(c); }
    for (const el of document.querySelectorAll('[pv-titled]')) if (!hit.has(el)) el.removeAttribute('pv-titled');
    for (const el of hit) el.setAttribute('pv-titled', '');
  };

  // Hide items whose name (a community, channel or account read by `name`, which may return several, such as
  // a display name and an address) is in a text setting's list. A leading r/, u/ or @ is ignored on both sides.
  const bare = t => norm(t).replace(/^(r\/|u\/|@)/, '');
  PV.hideNamed = (id, selector, name) => {
    const want = new Set(titles(id).map(bare));
    for (const el of document.querySelectorAll(selector)) {
      const hit = want.size > 0 && [].concat(name(el) || []).some(n => n && want.has(bare(n)));
      if (hit !== el.hasAttribute('pv-named')) el.toggleAttribute('pv-named', hit);
    }
  };

  // Tag elements whose own text matches, e.g. upsell buttons.
  PV.tagText = (selector, re, tag) => {
    for (const el of document.querySelectorAll(`${selector}:not([pv-tag])`))
      if (re.test(el.textContent.trim())) el.setAttribute('pv-tag', tag);
  };

  // Pause videos inside a hidden part of the page (CSS hiding does not stop their sound).
  PV.pauseIn = el => { for (const v of el?.querySelectorAll('video') || []) if (!v.paused) v.pause(); };

  // Stop videos that start on their own; a play within a second of the user's click or key press is allowed.
  let lastInput = 0;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { lastInput = Date.now(); }, true);
  PV.noAutoplay = id => addEventListener('play', ev => {
    if (PV.on?.(id) && ev.target instanceof HTMLVideoElement && Date.now() - lastInput > 1000) ev.target.pause();
  }, true);
  // ---------- Tagging for sites with no stable names (Instagram, Threads, Facebook). Tags are
  // always applied; CSS keyed on each setting decides what a tag hides.
  // The largest wrapper around el that holds nothing else, so hiding it leaves no empty box.
  PV.lift = el => {
    while (el.parentElement && el.parentElement !== document.body && el.parentElement.children.length === 1) el = el.parentElement;
    return el;
  };
  const tag = PV.tag = (el, t) => { if (el && el.getAttribute('pv-tag') !== t) el.setAttribute('pv-tag', t); };

  // rules: [[selector, tag]]. Tags the wrapper of each match (menu links, buttons).
  PV.tagLinks = rules => { for (const [sel, t] of rules) for (const el of document.querySelectorAll(sel)) tag(PV.lift(el), t); };

  // Sections found by heading text. A section is the largest block around its heading holding no other
  // heading or `marks` element, so neighbouring sections stay; it is measured again each tick because
  // neighbours can render later. rules: [[regex, tag]]. The climb never passes `stop`.
  const blocks = new WeakMap();
  PV.tagSections = (heads, rules, marks, stop = 'body') => {
    for (const h of document.querySelectorAll(`${heads}:not([pv-seen])`)) {
      h.setAttribute('pv-seen', '');
      const text = h.textContent.trim();
      const hit = text.length < 90 && rules.find(([re]) => re.test(text));
      if (hit) h.setAttribute('pv-head', hit[1]);
    }
    const all = `${marks}, [pv-head]`;
    const count = el => el.querySelectorAll(all).length + (el.matches(all) ? 1 : 0);
    for (const h of document.querySelectorAll('[pv-head]')) {
      let el = h;
      while (el.parentElement && !el.parentElement.matches(stop) && count(el.parentElement) === count(el)) el = el.parentElement;
      const old = blocks.get(h);
      if (old && old !== el && old.getAttribute('pv-tag') === h.getAttribute('pv-head')) old.removeAttribute('pv-tag');
      blocks.set(h, el);
      tag(el, h.getAttribute('pv-head'));
    }
  };

  // Numbers beside an icon (like and reply counts), tagged pv-count by the icon's label (aria-label or
  // <title>) in the nearest ancestor that holds an icon, if it holds exactly one. kinds: {Like: 'likes'}.
  const NUM = /^[\d.,]+\s*[KMB]?$/i;
  PV.tagCounts = (scope, kinds, up = 6) => {
    for (const s of document.querySelectorAll(`${scope} span:not([pv-count])`)) {
      if (s.children.length || !NUM.test(s.textContent.trim())) continue;
      let a = s.parentElement;
      for (let i = 0; a && i < up; i++, a = a.parentElement) {
        const icons = a.querySelectorAll('svg');
        if (!icons.length) continue;
        const label = icons.length === 1 && (icons[0].getAttribute('aria-label') || icons[0].querySelector('title')?.textContent || '').trim();
        if (kinds[label]) s.setAttribute('pv-count', kinds[label]);
        break;
      }
    }
  };
})();
