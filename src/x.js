// X (x.com). Uses the shared runtime in src/run.js. Home's timeline is hidden (X's search bar stays in the
// sidebar); sidebar cards are tagged by heading text; promoted posts by their "Ad" label.
(() => {
  const { PV } = globalThis;
  const COL = '[data-testid="primaryColumn"]', SIDE = '[data-testid="sidebarColumn"]';

  function page(path = location.pathname) {
    if (/^\/home\/?$/.test(path)) return 'home';
    if (/^\/explore(\/|$)/.test(path)) return 'explore';
    if (/^\/search\/?$/.test(path)) return 'search';
    return 'other';
  }

  const TAGS = [
    [/^(What['’]s happening|Trends for you|Trending)/i, 'trending'],
    [/^Today['’]s News/i, 'news'],
    [/^(Who to follow|You might like)/i, 'follow'],
    [/^(Subscribe to Premium|Get (Grok|X Premium|Premium)|Upgrade to Premium)|X Premium$/i, 'premium']
  ];

  // Sidebar cards: by heading (tagHeadings), by a short line of text (Today's News, Premium and Grok offers),
  // and the Trending and Who to follow sections. The tag then moves out through wrappers that hold nothing
  // else, so a hidden card leaves no empty bordered box behind.
  const OFFER = /^Get \d+ months? for /i;
  function lift(el, tag) {
    while (el.parentElement && !el.parentElement.matches(SIDE) && el.parentElement.children.length === 1) el = el.parentElement;
    if (!el.querySelector('[data-testid="SearchBox_Search_Input"]')) el.setAttribute('pv-tag', tag);
  }
  // The bordered card around a part of the sidebar: climb while the parent holds little else.
  function cardOf(el) {
    while (el.parentElement && !el.parentElement.matches(SIDE) && el.parentElement.children.length < 3) el = el.parentElement;
    return el;
  }

  function cards() {
    for (const el of document.querySelectorAll(`${SIDE} :is(span, div[role="heading"]):not([pv-seen])`)) {
      if (el.children.length && !el.matches('[role="heading"]')) continue;
      el.setAttribute('pv-seen', '');
      const text = el.textContent.trim();
      const hit = text.length < 80 && (OFFER.test(text) ? [, 'premium'] : TAGS.find(([re]) => re.test(text)));
      if (!hit) continue;
      const card = cardOf(el);
      if (card.getBoundingClientRect().height > 40) lift(card, hit[1]);
    }
    for (const el of document.querySelectorAll(`${SIDE} section:has([aria-label^="Timeline: Trending"]):not([pv-tag])`)) lift(el, 'trending');
    for (const el of document.querySelectorAll(`${SIDE} aside[aria-label="Who to follow"]:not([pv-tag])`)) lift(el, 'follow');
    for (const el of document.querySelectorAll(`${SIDE} [data-testid="news_sidebar"]:not([pv-tag])`)) lift(cardOf(el), 'news');
    for (const el of document.querySelectorAll(`${SIDE} [data-testid$="_scores_sidebar"]:not([pv-tag])`)) lift(cardOf(el), 'scores');
    for (const el of document.querySelectorAll(`${SIDE} [pv-tag]`)) if (el.parentElement.children.length === 1 && !el.parentElement.matches(SIDE)) {
      const tag = el.getAttribute('pv-tag'); el.removeAttribute('pv-tag'); lift(el, tag);
    }
  }

  // The floating "posted" pill (new posts) over a hidden timeline.
  function pill() {
    for (const el of document.querySelectorAll(`${COL} [role="button"]:not([pv-tag])`))
      if (/posted$/.test(el.textContent.trim()) && el.textContent.length < 40) el.setAttribute('pv-tag', 'pill');
  }

  // Promoted posts carry a small "Ad" (or older "Promoted") label; tag the whole timeline cell.
  function promoted() {
    for (const cell of document.querySelectorAll(`${COL} [data-testid="cellInnerDiv"]:not([pv-tag]):has([data-testid="tweet"])`)) {
      const ad = [...cell.querySelectorAll('[data-testid="tweet"] span')].some(s => /^(Ad|Promoted)$/.test(s.textContent.trim()) && !s.children.length);
      if (ad) cell.setAttribute('pv-tag', 'ad');
    }
  }

  // Home tabs: For you, Following, then pinned lists and communities. Tagged so each can be hidden.
  function tabs() {
    for (const tab of document.querySelectorAll(`${COL} [role="tablist"] [role="tab"]:not([href])`)) {
      const text = tab.textContent.trim(), wrap = tab.parentElement;
      const tag = text === 'For you' ? 'foryou' : text === 'Following' ? null : 'listtab';
      if (tag && wrap?.getAttribute('role') === 'presentation' && wrap.getAttribute('pv-tag') !== tag) wrap.setAttribute('pv-tag', tag);
    }
  }

  // Open the Following tab once per visit to Home, if the timeline is shown.
  let followed = false;
  function following() {
    const tab = [...document.querySelectorAll(`${COL} [role="tablist"] [role="tab"]`)].find(t => t.textContent.trim() === 'Following');
    if (!tab) return;
    followed = true;
    if (tab.getAttribute('aria-selected') !== 'true') tab.click();
  }

  PV.noAutoplay('xposts.autoplay');
  PV.start('x', { page, tick(p) {
    const feed = PV.on('xhome.feed') && p === 'home';
    if (feed) pill();
    if (p !== 'home') followed = false;
    else if (!feed) {
      tabs();
      if (!followed && (PV.on('xhome.following') || PV.on('xhome.forYouTab'))) following();
    }
    if (['trending', 'news', 'whoToFollow', 'scores', 'premium'].some(k => PV.on('xside.' + k))) { PV.tagHeadings(`${SIDE} :is(h2, h3)`, TAGS, 'section, aside'); cards(); }
    PV.hideTitled('xhome.titled', `${SIDE} :is(h2, h3)`, h => { const c = cardOf(h); return c.querySelector('[data-testid="SearchBox_Search_Input"]') ? null : c; });
    if (PV.on('xposts.promoted')) promoted();
  }});
})();
