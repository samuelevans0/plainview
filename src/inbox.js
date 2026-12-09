// MAIN world: Subscriptions inbox. Adds an X (hide) and a clock (Watch later, then hide) to each
// Subscriptions card, and a "Clear inbox (N)" pill. Hiding uses each card's own "Hide" command
// (its feedback token), so it happens on YouTube's side and syncs to other devices. Undo sends the
// undo tokens back, one request per original hide request, because an undo request only restores
// videos from the same hide request. Only active while <html> has ytdc-subs-inbox.
// Also the Watch later cleanup (ytdc-you-wl-clean): removes fully watched videos from Watch later.
(() => {
  if (window.top !== window || location.hostname !== 'www.youtube.com') return;
  const root = document.documentElement;
  const ATTR = 'ytdc-subs-inbox';
  const BATCH = 25;          // videos per hide request during Clear inbox
  const UNDO_CLEAR = 30000;  // how long "Undo clear" stays
  const UNDO_ONE = 10000;    // how long the X / clock undo toast stays
  const SAVE_KEY = 'ytdc-inbox-undo';
  const on = () => root.hasAttribute(ATTR);
  const isSubs = () => location.pathname === '/feed/subscriptions';
  const WL_ATTR = 'ytdc-you-wl-clean';
  const wlOn = () => root.hasAttribute(WL_ATTR);
  const isWL = () => location.pathname === '/playlist' && new URLSearchParams(location.search).get('list') === 'WL';
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ---------- Card data
  const dataOf = it => it.data || it.__data?.data || null;
  // Finds the card's "Hide" menu command (HIDE icon) with its undo token, and the Watch later add.
  const cache = new WeakMap(); // card data object -> commands, so each card's data is walked once
  function commandsOf(it) {
    const d = dataOf(it);
    if (!d || typeof d !== 'object') return null;
    if (cache.has(d)) return cache.get(d);
    const r = readCommands(d);
    cache.set(d, r);
    return r;
  }
  function readCommands(d) {
    let hide = null, wl = null, id = null;
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || depth > 40 || (hide && wl && id)) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
      const item = o.listItemViewModel || o.menuServiceItemRenderer;
      if (item) {
        const icon = item.leadingImage?.sources?.[0]?.clientResource?.imageName || item.icon?.iconType;
        const cmd = item.rendererContext?.commandContext?.onTap?.innertubeCommand || item.serviceEndpoint;
        const fb = cmd?.feedbackEndpoint;
        if (fb?.feedbackToken && icon === 'HIDE' && !hide) {
          const undo = JSON.stringify(fb).match(/"undoToken":"([^"]+)"/);
          if (undo) hide = { token: fb.feedbackToken, undo: undo[1] };
        }
        const pe = cmd?.playlistEditEndpoint;
        if (pe?.playlistId === 'WL' && pe.actions?.[0]?.action === 'ACTION_ADD_VIDEO' && !wl) wl = pe.actions[0].addedVideoId;
      }
      if (!id && typeof o.contentId === 'string' && o.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') id = o.contentId;
      if (!id && typeof o.videoId === 'string' && o.videoId.length === 11) id = o.videoId;
      for (const k in o) walk(o[k], depth + 1);
    };
    walk(d, 0);
    return hide ? { hide, wl, id: id || wl } : null;
  }

  // ---------- YouTube requests (same origin, using the page's own signed-in session)
  async function sha1(s) {
    const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const cookie = n => (document.cookie.match('(?:^|; )' + n.replace(/[.$]/g, '\\$&') + '=([^;]*)') || [])[1];
  async function auth() {
    const ts = Math.floor(Date.now() / 1000), o = location.origin, out = [];
    for (const [c, label] of [['SAPISID', 'SAPISIDHASH'], ['__Secure-1PAPISID', 'SAPISID1PHASH'], ['__Secure-3PAPISID', 'SAPISID3PHASH']]) {
      const v = cookie(c);
      if (v) out.push(`${label} ${ts}_${await sha1(`${ts} ${v} ${o}`)}`);
    }
    return out.join(' ');
  }
  async function api(path, body) {
    const cfg = n => window.ytcfg?.get?.(n);
    const headers = {
      'Content-Type': 'application/json',
      'X-Origin': location.origin,
      'X-Goog-AuthUser': String(cfg('SESSION_INDEX') ?? '0'),
      'X-Youtube-Client-Name': String(cfg('INNERTUBE_CONTEXT_CLIENT_NAME') ?? '1'),
      'X-Youtube-Client-Version': String(cfg('INNERTUBE_CLIENT_VERSION') ?? '')
    };
    const a = await auth();
    if (a) headers.Authorization = a;
    if (cfg('DELEGATED_SESSION_ID')) headers['X-Goog-PageId'] = cfg('DELEGATED_SESSION_ID');
    if (cfg('VISITOR_DATA')) headers['X-Goog-Visitor-Id'] = cfg('VISITOR_DATA');
    const r = await fetch(`/youtubei/v1/${path}?prettyPrint=false`, {
      method: 'POST', credentials: 'include', headers,
      body: JSON.stringify({ context: cfg('INNERTUBE_CONTEXT'), ...body })
    });
    if (!r.ok) throw new Error('YouTube said ' + r.status);
    return r.json();
  }
  // Sends hide or undo tokens in one request. Returns, per token, whether YouTube processed it.
  async function feedback(tokens) {
    const j = await api('feedback', { feedbackTokens: tokens, isFeedbackTokenUnencrypted: false, shouldMerge: false });
    const res = j.feedbackResponses || [];
    return tokens.map((_, i) => res[i]?.isProcessed === true);
  }
  async function watchLater(videoId) {
    const j = await api('browse/edit_playlist', { playlistId: 'WL', actions: [{ addedVideoId: videoId, action: 'ACTION_ADD_VIDEO' }] });
    if (j.status !== 'STATUS_SUCCEEDED') throw new Error('Watch later failed');
  }

  // ---------- Undo. Each group holds the undo tokens of one hide request.
  // Kept in sessionStorage so a refresh within the undo window can still undo.
  let undo = null; // { kind: 'one' | 'clear', groups: [{ tokens, ids }], count, until, open, restored }
  const cardsById = new Map(); // video id -> hidden cards (a video can show twice), to put back on undo
  function saveUndo() {
    try {
      if (undo) sessionStorage.setItem(SAVE_KEY, JSON.stringify(undo));
      else sessionStorage.removeItem(SAVE_KEY);
    } catch {}
  }
  function loadUndo() {
    try {
      const u = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null');
      if (u && u.until > Date.now() && u.groups?.length) undo = { ...u, open: false, restored: true };
      else sessionStorage.removeItem(SAVE_KEY);
    } catch {}
  }
  function addUndo(kind, group, ms) {
    const fresh = !undo || undo.kind !== kind || undo.until <= Date.now() || (kind === 'clear' && !undo.open);
    if (fresh) undo = { kind, groups: [], count: 0, open: kind === 'clear' };
    undo.groups.push(group);
    undo.count += group.ids.length;
    undo.until = Date.now() + ms;
    saveUndo();
  }
  async function runUndo() {
    const u = undo;
    if (!u || busy) return;
    busy = true; undo = null; saveUndo();
    showToast('Restoring...');
    updatePill();
    let back = 0;
    const left = []; // tokens YouTube did not take, kept so Undo can be tried again
    for (const g of u.groups) {
      let ok;
      try { ok = await feedback(g.tokens); } catch { ok = g.tokens.map(() => false); }
      const rest = { tokens: [], ids: [] };
      g.ids.forEach((id, i) => {
        if (!ok[i]) { rest.tokens.push(g.tokens[i]); rest.ids.push(id); return; }
        back++;
        for (const el of cardsById.get(id) || []) el.removeAttribute('ytdc-gone');
        cardsById.delete(id);
      });
      if (rest.ids.length) left.push(rest);
    }
    busy = false;
    const s = back === 1 ? '' : 's';
    if (left.length) {
      const n = left.reduce((a, g) => a + g.ids.length, 0);
      undo = { kind: 'one', groups: left, count: n, until: Date.now() + UNDO_CLEAR, open: false, restored: u.restored };
      saveUndo();
      showToast(`Restored ${back}. ${n} not restored yet.`, runUndo, UNDO_CLEAR);
    } else {
      showToast(`Restored ${back} video${s}.${u.restored ? ' Refresh to see them.' : ''}`, null, 4000);
    }
    updatePill();
  }

  // ---------- UI
  const PATH_X = 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6Z';
  const PATH_CLOCK = 'M12 2a10 10 0 100 20 10 10 0 000-20Zm0 18.2a8.2 8.2 0 110-16.4 8.2 8.2 0 010 16.4ZM12.9 7h-1.8v5.4l4.6 2.7.9-1.5-3.7-2.2V7Z';
  // Built with DOM calls: YouTube's Trusted Types policy blocks innerHTML in the page world.
  const NS = 'http://www.w3.org/2000/svg';
  function svg(d) {
    const el = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: '20', height: '20', 'aria-hidden': 'true', focusable: 'false' })) el.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', d);
    el.append(p);
    return el;
  }
  const CSS = `
html[${ATTR}] ytd-rich-item-renderer[ytdc-inbox]{position:relative}
html[${ATTR}] ytd-rich-item-renderer[ytdc-gone]{display:none!important}
html[${WL_ATTR}] ytd-playlist-video-renderer[ytdc-wl-gone]{display:none!important}
.ytdc-inbox-btns{position:absolute;top:8px;left:8px;z-index:5;display:flex;gap:6px;opacity:0;transition:opacity .15s ease}
ytd-rich-item-renderer:hover>.ytdc-inbox-btns,.ytdc-inbox-btns:focus-within,.ytdc-inbox-lift>.ytdc-inbox-btns{opacity:1}
.ytdc-inbox-lift{position:absolute;z-index:2000;width:0;height:0}
@media (hover:none){.ytdc-inbox-btns{opacity:1}}
.ytdc-inbox-btns button{all:unset;box-sizing:border-box;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;
  background:rgba(15,15,15,.8);color:#fff;cursor:pointer;transition:background-color .15s ease,transform .15s ease}
.ytdc-inbox-btns button:hover{background:rgba(15,15,15,.95);transform:translateY(-1px)}
.ytdc-inbox-btns button:focus-visible,.ytdc-inbox-ui button:focus-visible{outline:2px solid #3ea6ff;outline-offset:2px}
.ytdc-inbox-btns button[disabled]{opacity:.5;cursor:default}
.ytdc-inbox-ui{position:fixed;z-index:2100;bottom:24px;font:500 14px/20px Roboto,Arial,sans-serif}
.ytdc-inbox-ui[hidden]{display:none}
.ytdc-inbox-pill{right:24px}
.ytdc-inbox-toast{left:24px;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 48px);box-sizing:border-box;min-height:48px;padding:6px 8px 6px 16px;border-radius:8px;
  background:var(--yt-sys-color-baseline--text-primary,#0f0f0f);color:var(--yt-sys-color-baseline--text-primary-inverse,#fff);box-shadow:0 4px 16px rgba(0,0,0,.3)}
.ytdc-inbox-ui button{all:unset;box-sizing:border-box;cursor:pointer;border-radius:18px;height:36px;padding:0 16px;display:inline-flex;align-items:center;white-space:nowrap;transition:background-color .15s ease,transform .15s ease}
.ytdc-inbox-pill button{background:var(--yt-sys-color-baseline--text-primary,#0f0f0f);color:var(--yt-sys-color-baseline--text-primary-inverse,#fff);box-shadow:0 2px 10px rgba(0,0,0,.25)}
.ytdc-inbox-pill button:hover{transform:translateY(-2px)}
.ytdc-inbox-toast button{color:var(--yt-sys-color-baseline--call-to-action-inverse,#3ea6ff);padding:0 12px}
.ytdc-inbox-toast button:hover{background:var(--yt-sys-color-baseline--tonal-background-inverse,rgba(255,255,255,.15))}
@media (prefers-reduced-motion:reduce){.ytdc-inbox-btns,.ytdc-inbox-btns button,.ytdc-inbox-ui button{transition:none}.ytdc-inbox-btns button:hover,.ytdc-inbox-pill button:hover{transform:none}}
@media (max-width:600px){.ytdc-inbox-pill{right:12px;bottom:12px}.ytdc-inbox-toast{left:12px;bottom:64px}}`;

  let style, pill, pillBtn, toast, toastTimer, pillTimer, busy = false, clearing = null;
  // The pill changes meaning (Clear, Stop, Undo clear). Ignore clicks just after a change of
  // meaning, so a late Stop click does not become Undo, or an Undo click a new Clear.
  let pillMode = '', pillModeAt = 0;
  function setPill(mode, text, label) {
    if (mode !== pillMode) { pillMode = mode; pillModeAt = Date.now(); }
    pillBtn.textContent = text;
    pillBtn.setAttribute('aria-label', label);
  }
  function ensureUi() {
    if (!style) { style = document.createElement('style'); style.id = 'ytdc-inbox-style'; style.textContent = CSS; }
    if (!style.isConnected) (document.head || root).append(style);
    if (!pill && on()) {
      pill = document.createElement('div');
      pill.className = 'ytdc-inbox-ui ytdc-inbox-pill';
      pill.hidden = true;
      pillBtn = document.createElement('button');
      pillBtn.type = 'button';
      pillBtn.addEventListener('click', onPill);
      pill.append(pillBtn);
    }
    if (pill && !pill.isConnected && on() && document.body) document.body.append(pill);
  }
  function showToast(text, action, ms) {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'ytdc-inbox-ui ytdc-inbox-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
    }
    if (!toast.isConnected && document.body) document.body.append(toast);
    toast.textContent = '';
    const span = document.createElement('span');
    span.textContent = text;
    toast.append(span);
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Undo';
      b.addEventListener('click', action);
      toast.append(b);
    }
    toast.hidden = false;
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
  }
  function hideToast() { if (toast) toast.hidden = true; clearTimeout(toastTimer); }

  const subsCards = () => [...(document.querySelector('ytd-browse[page-subtype="subscriptions"]')?.querySelectorAll('ytd-rich-item-renderer:not([ytdc-gone])') || [])];
  // Loaded feed videos that are on screen (not hidden by other settings) and have a Hide command,
  // one entry per video: a video can appear twice (Latest and the main feed), and hiding it twice
  // in one request breaks its undo.
  function visibleVideos() {
    const byId = new Map();
    for (const el of subsCards()) {
      const c = el.getClientRects().length && commandsOf(el);
      if (!c) continue;
      if (byId.has(c.id)) byId.get(c.id).els.push(el);
      else byId.set(c.id, { id: c.id, c, els: [el] });
    }
    return [...byId.values()];
  }
  // Every card of one video, including copies hidden by other settings.
  const cardsOf = id => subsCards().filter(el => commandsOf(el)?.id === id);

  function updatePill() {
    if (!pill) return;
    clearTimeout(pillTimer);
    const show = on() && isSubs();
    pill.hidden = !show;
    if (!show) return;
    if (clearing) {
      setPill('stop', `Stop (${clearing.done}/${clearing.total})`, `Stop clearing. ${clearing.done} of ${clearing.total} done`);
      return;
    }
    if (undo?.kind === 'clear' && undo.until > Date.now()) {
      const s = Math.ceil((undo.until - Date.now()) / 1000);
      setPill('undo', `Undo clear (${s})`, `Undo clear: restore ${undo.count} videos. ${s} seconds left`);
      pillTimer = setTimeout(updatePill, 1000);
      return;
    }
    if (undo?.kind === 'clear') { undo = null; saveUndo(); }
    const n = busy ? 0 : visibleVideos().length;
    setPill('clear', `Clear inbox (${n})`, `Clear inbox: hide all ${n} loaded videos`);
    pill.hidden = n === 0;
  }

  function gone(els, id) {
    for (const el of els) el.setAttribute('ytdc-gone', '');
    cardsById.set(id, [...(cardsById.get(id) || []), ...els]);
  }

  async function onPill() {
    if (!clearing && Date.now() - pillModeAt < 800) return;
    if (clearing) { clearing.stop = true; pillBtn.textContent = 'Stopping...'; return; }
    if (undo?.kind === 'clear' && undo.until > Date.now()) return runUndo();
    if (busy) return;
    const cards = visibleVideos();
    if (!cards.length) return;
    hideToast();
    busy = true;
    undo = null;
    clearing = { done: 0, total: cards.length, stop: false };
    let failed = 0;
    updatePill();
    for (let i = 0; i < cards.length && !clearing.stop; i += BATCH) {
      const batch = cards.slice(i, i + BATCH);
      let ok;
      try { ok = batch.length ? await feedback(batch.map(x => x.c.hide.token)) : []; } catch { ok = batch.map(() => false); }
      const group = { tokens: [], ids: [] }, misses = [];
      batch.forEach((x, j) => {
        if (ok[j]) { group.tokens.push(x.c.hide.undo); group.ids.push(x.id); gone(x.els, x.id); }
        else misses.push(x);
      });
      if (group.ids.length) addUndo('clear', group, UNDO_CLEAR);
      // Retry misses one at a time; each is its own request, so its own undo group.
      for (const x of misses) {
        let r = [false];
        try { r = await feedback([x.c.hide.token]); } catch {}
        if (r[0]) { addUndo('clear', { tokens: [x.c.hide.undo], ids: [x.id] }, UNDO_CLEAR); gone(x.els, x.id); }
        else failed++;
      }
      clearing.done = Math.min(cards.length, i + BATCH);
      updatePill();
      if (i + BATCH < cards.length && !clearing.stop) await wait(300);
    }
    const stopped = clearing.stop;
    clearing = null; busy = false;
    if (undo) { undo.open = false; undo.until = Date.now() + UNDO_CLEAR; saveUndo(); }
    const n = undo?.count || 0;
    showToast(`${stopped ? 'Stopped. ' : ''}Hid ${n} video${n === 1 ? '' : 's'}${failed ? `. ${failed} could not be hidden` : ''}.`, null, 5000);
    updatePill();
  }

  async function hideOne(it, withWl, btn) {
    if (busy || clearing) return;
    const c = commandsOf(it);
    if (!c) return;
    const hadFocus = it.contains(document.activeElement); // read before disabling, which drops focus
    const buttons = it.querySelectorAll('.ytdc-inbox-btns button');
    buttons.forEach(b => (b.disabled = true));
    try {
      if (withWl) await watchLater(c.wl || c.id);
      const [ok] = await feedback([c.hide.token]);
      if (!ok) throw new Error('not hidden');
      const next = [...it.parentElement.children].slice([...it.parentElement.children].indexOf(it) + 1)
        .find(x => !x.hasAttribute('ytdc-gone') && x.querySelector('.ytdc-inbox-btns button'));
      gone(cardsOf(c.id).concat(it), c.id);
      addUndo('one', { tokens: [c.hide.undo], ids: [c.id] }, UNDO_ONE);
      const n = undo.count;
      showToast(withWl && n === 1 ? 'Saved to Watch later and hidden' : `${n} video${n === 1 ? '' : 's'} hidden`, runUndo, UNDO_ONE);
      if (hadFocus) next?.querySelector(`.ytdc-inbox-btns button:nth-child(${btn.matches(':first-child') ? 1 : 2})`)?.focus();
      updatePill();
    } catch {
      showToast(withWl ? 'Could not save and hide this video.' : 'Could not hide this video.', null, 4000);
    } finally {
      buttons.forEach(b => (b.disabled = false));
    }
  }

  function decorate() {
    const browse = document.querySelector('ytd-browse[page-subtype="subscriptions"]');
    if (!browse) return;
    for (const it of browse.querySelectorAll('ytd-rich-item-renderer:not([ytdc-inbox])')) {
      if (!commandsOf(it)) continue;
      it.setAttribute('ytdc-inbox', '');
      const box = document.createElement('div');
      box.className = 'ytdc-inbox-btns';
      const mk = (label, d, wl) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = label;
        b.setAttribute('aria-label', label);
        b.append(svg(d));
        b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (liftCard === it) drop(); hideOne(it, wl, b); });
        return b;
      };
      box.append(mk('Hide from feed', PATH_X, false), mk('Save to Watch later, then hide', PATH_CLOCK, true));
      it.append(box);
    }
  }

  function teardown() {
    document.querySelectorAll('.ytdc-inbox-btns').forEach(b => b.remove());
    document.querySelectorAll('[ytdc-inbox]').forEach(e => e.removeAttribute('ytdc-inbox'));
    document.querySelectorAll('[ytdc-gone]').forEach(e => e.removeAttribute('ytdc-gone'));
    pill?.remove();
    if (!wlOn()) { toast?.remove(); style?.remove(); }
    lift?.remove(); lift = liftCard = null;
  }

  // ---------- Watch later cleanup. On the Watch later page, every video whose red progress bar is full is
  // removed with its own "Remove from Watch later" command, and on a watch page opened from Watch later the
  // video is removed when it plays to the end. Undo adds the videos back (at the top of the list).
  const WL_KEPT = 'ytdc-wl-kept'; // videos put back with Undo; left alone for the rest of the tab session
  const kept = new Set((() => { try { return JSON.parse(sessionStorage.getItem(WL_KEPT) || '[]'); } catch { return []; } })());
  const keep = ids => { ids.forEach(id => kept.add(id)); try { sessionStorage.setItem(WL_KEPT, JSON.stringify([...kept])); } catch {} };
  const wlDone = new Set(); // removed (or being removed) in this page
  let wlBusy = false;
  // Watched percent and the card's own WL remove action, read from the card's data.
  const wlCache = new WeakMap(); // card data object -> wlInfo result
  function wlInfo(d) {
    if (!wlCache.has(d)) wlCache.set(d, readWl(d));
    return wlCache.get(d);
  }
  function readWl(d) {
    let pct = null, remove = null;
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || depth > 30) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
      if (typeof o.percentDurationWatched === 'number') pct = Math.max(pct ?? 0, o.percentDurationWatched);
      if (o.thumbnailOverlayProgressBarViewModel && typeof o.thumbnailOverlayProgressBarViewModel.startPercent === 'number') {
        pct = Math.max(pct ?? 0, o.thumbnailOverlayProgressBarViewModel.startPercent);
      }
      const pe = o.playlistEditEndpoint;
      if (!remove && pe?.playlistId === 'WL' && /^ACTION_REMOVE_VIDEO/.test(pe.actions?.[0]?.action || '')) remove = pe.actions[0];
      for (const k in o) walk(o[k], depth + 1);
    };
    walk(d, 0);
    return { pct, remove };
  }
  async function wlRemove(actions) {
    const j = await api('browse/edit_playlist', { playlistId: 'WL', actions });
    if (j.status !== 'STATUS_SUCCEEDED') throw new Error('Remove failed');
  }
  async function wlUndo(ids, els) {
    hideToast();
    showToast('Restoring...');
    let back = 0;
    for (const id of ids) {
      try { await watchLater(id); back++; } catch {}
    }
    keep(ids);
    for (const el of els) el.removeAttribute('ytdc-wl-gone');
    showToast(back === ids.length ? `Put back ${back} video${back === 1 ? '' : 's'}.` : `Put back ${back} of ${ids.length}. Try again later.`, null, 4000);
  }
  async function wlSweep() {
    if (wlBusy) return;
    const list = document.querySelector('ytd-browse[page-subtype="playlist"]');
    if (!list) return;
    const found = [];
    for (const el of list.querySelectorAll('ytd-playlist-video-renderer:not([ytdc-wl-gone])')) {
      const d = dataOf(el), id = d?.videoId;
      if (!id || wlDone.has(id) || kept.has(id)) continue;
      const { pct, remove } = wlInfo(d);
      if (pct >= 100) found.push({ el, id, action: remove || { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: id } });
    }
    if (!found.length) return;
    wlBusy = true;
    found.forEach(f => wlDone.add(f.id));
    const ok = [];
    for (let i = 0; i < found.length; i += BATCH) {
      const part = found.slice(i, i + BATCH);
      try { await wlRemove(part.map(f => f.action)); ok.push(...part); }
      catch { part.forEach(f => wlDone.delete(f.id)); }
    }
    wlBusy = false;
    if (!ok.length || !wlOn()) return;
    ok.forEach(f => f.el.setAttribute('ytdc-wl-gone', ''));
    const n = ok.length, ids = ok.map(f => f.id), els = ok.map(f => f.el);
    showToast(`Removed ${n} watched video${n === 1 ? '' : 's'} from Watch later`, () => wlUndo(ids, els), UNDO_CLEAR);
  }
  // Watch page from Watch later: remove the video when it plays to the end (not when an ad ends).
  document.addEventListener('ended', async e => {
    if (!wlOn() || location.pathname !== '/watch' || !(e.target instanceof HTMLVideoElement)) return;
    const q = new URLSearchParams(location.search), id = q.get('v');
    if (q.get('list') !== 'WL' || !id || wlDone.has(id) || kept.has(id)) return;
    if (e.target.closest('.ad-showing, .ad-interrupting')) return;
    wlDone.add(id);
    ensureUi();
    try {
      await wlRemove([{ action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: id }]);
      showToast('Removed from Watch later', () => wlUndo([id], []), UNDO_ONE);
    } catch { wlDone.delete(id); }
  }, true);

  let queued = false;
  function tick() {
    queued = false;
    if (wlOn()) {
      if (isWL()) { ensureUi(); wlSweep(); }
    } else {
      document.querySelectorAll('[ytdc-wl-gone]').forEach(e => e.removeAttribute('ytdc-wl-gone'));
      if (!on() && style?.isConnected) { toast?.remove(); style.remove(); }
    }
    if (!on()) { if (pill?.isConnected) teardown(); return; }
    if (!isSubs()) { if (pill) pill.hidden = true; return; }
    ensureUi();
    decorate();
    if (!clearing) updatePill();
    if (undo?.restored && undo.kind === 'one' && undo.until > Date.now() && (!toast || toast.hidden)) {
      showToast(`${undo.count} video${undo.count === 1 ? '' : 's'} hidden`, runUndo, undo.until - Date.now());
    }
  }
  const schedule = () => { if (!queued) { queued = true; setTimeout(tick, 250); } };

  // YouTube's hover preview (#video-preview, in ytd-app) paints over everything inside the card, so once it
  // starts it hides the buttons and takes their clicks. While the pointer is on the preview of a card that has
  // buttons, move that card's strip into a holder after the preview in ytd-app (above it, below the masthead),
  // at the card's corner. It goes back into the card as soon as the pointer leaves the preview and the strip.
  let lift = null, liftCard = null, moveQueued = false, lastMove = null;
  function drop() {
    if (!liftCard) return;
    const box = lift.firstElementChild;
    if (box && liftCard.isConnected) liftCard.append(box); else box?.remove();
    liftCard = null;
  }
  function raise(card) {
    if (liftCard === card) return;
    drop();
    const box = card.querySelector(':scope > .ytdc-inbox-btns'), app = document.querySelector('ytd-app');
    if (!box || !app) return;
    if (!lift) { lift = document.createElement('div'); lift.className = 'ytdc-inbox-lift'; }
    if (lift.parentElement !== app || lift.nextSibling) app.append(lift);
    const c = card.getBoundingClientRect(), a = app.getBoundingClientRect();
    lift.style.left = `${c.left - a.left}px`; lift.style.top = `${c.top - a.top}px`;
    lift.append(box);
    liftCard = card;
  }
  function onMove() {
    moveQueued = false;
    const t = lastMove.target;
    if (!(t instanceof Element) || lift?.contains(t)) return;
    if (!on() || !isSubs() || !t.closest('#video-preview')) return drop();
    const card = document.elementsFromPoint(lastMove.clientX, lastMove.clientY).find(el => el.matches('ytd-rich-item-renderer[ytdc-inbox]'));
    if (card) raise(card); else drop();
  }
  document.addEventListener('pointermove', e => { lastMove = e; if (!moveQueued) { moveQueued = true; requestAnimationFrame(onMove); } }, { passive: true, capture: true });

  loadUndo();
  new MutationObserver(schedule).observe(root, { attributes: true, attributeFilter: [ATTR, WL_ATTR] });
  document.addEventListener('yt-navigate-finish', schedule);
  // Ignore changes to our own buttons, pill and toast, or they would keep waking this up.
  const ours = n => { const e = n.nodeType === 1 ? n : n.parentElement; return !!e?.closest('.ytdc-inbox-ui, .ytdc-inbox-btns, .ytdc-inbox-lift'); };
  const onlyOurButtons = r => [...r.addedNodes, ...r.removedNodes].length > 0 && [...r.addedNodes, ...r.removedNodes].every(n => n.nodeType === 1 && n.matches('.ytdc-inbox-btns, .ytdc-inbox-lift'));
  const start = () => new MutationObserver(recs => {
    if (((on() && isSubs()) || (wlOn() && isWL())) && recs.some(r => !ours(r.target) && !onlyOurButtons(r))) schedule();
  }).observe(document.body, { childList: true, subtree: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  schedule();
})();
