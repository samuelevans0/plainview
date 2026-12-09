// Settings registry shared by the content script and the options page.
// Each setting: id, group, label, and how it works: `hide` (selector list to hide), `css` (rules, & = the html prefix),
// `run` (handled by content.js), and for selects `options` + per-value `css`.
// Defaults come from presets: each setting has a level (1 light, 2 recommended, 3 strict, none = never
// switched by a preset). Recommended is the default. YouTube levels are set in the lists below.

(() => {
  const GROUPS = [
    ['global', 'Everywhere'], ['header', 'Top bar'], ['home', 'Home page'], ['sidebar', 'Left sidebar'],
    ['cards', 'Video cards'], ['video', 'Watch page'], ['player', 'Video player'], ['embed', 'Embedded player'],
    ['search', 'Search'], ['shorts', 'Shorts'], ['subs', 'Subscriptions'], ['channel', 'Channel pages'],
    ['you', 'You page'], ['appearance', 'Appearance'], ['metrics', 'Numbers'],
    ['sphome', 'Home'], ['spsearch', 'Search'], ['spvideo', 'Video'], ['spnpv', 'Now Playing panel'], ['spartist', 'Artist, album and show pages'], ['spplayer', 'Player bar'], ['spother', 'Everywhere'],
    ['xhome', 'Home'], ['xcompose', 'Post box'], ['xside', 'Right sidebar'], ['xnav', 'Menu'], ['xposts', 'Posts'], ['xexplore', 'Explore page'], ['xprofile', 'Profiles'], ['xmetrics', 'Numbers'],
    ['rdfeed', 'Feeds'], ['rdnav', 'Menus and sidebars'], ['rdposts', 'Posts'],
    ['ttfeed', 'Feeds'], ['ttnav', 'Menu'], ['ttvideo', 'Videos'], ['ttpages', 'Explore and profiles'], ['ttmetrics', 'Numbers'],
    ['rbhome', 'Home'], ['rbfeed', 'My Feed'], ['rbvideo', 'Video page'], ['rbnav', 'Menu and header'], ['rbmetrics', 'Numbers'],
    ['ighome', 'Home'], ['igreels', 'Reels and Explore'], ['igmedia', 'Photos and videos'], ['igposts', 'Post buttons'], ['ignav', 'Menu'], ['igprofile', 'Profiles'], ['igmetrics', 'Numbers'],
    ['thhome', 'Home'], ['thside', 'Right column'], ['thsearch', 'Search page'], ['thnav', 'Menu'], ['thposts', 'Posts'], ['thprofile', 'Profiles'], ['thmetrics', 'Numbers'],
    ['fbhome', 'Home'], ['fbreels', 'Reels'], ['fbmedia', 'Photos and videos'], ['fbposts', 'Posts'], ['fbtop', 'Top bar'], ['fbnav', 'Left menu'], ['fbmetrics', 'Numbers']
  ];
  // Group id prefix -> site. Everything else is YouTube.
  const PREFIXES = [['sp', 'spotify'], ['x', 'x'], ['rd', 'reddit'], ['tt', 'tiktok'], ['rb', 'rumble'], ['ig', 'instagram'], ['th', 'threads'], ['fb', 'facebook']];
  const siteOf = g => (PREFIXES.find(([p]) => g.startsWith(p)) || [, 'youtube'])[1];
  const ALL = [];
  const add = group => (id, label, spec = {}) => {
    if (typeof spec === 'string') spec = { hide: spec };
    ALL.push({ group, id: group + '.' + id, label, ...spec });
  };

  // Shared selector pieces
  const CARD = ':is(ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-playlist-video-renderer, yt-lockup-view-model)';
  const THUMB = ':is(ytd-thumbnail, yt-thumbnail-view-model, ytd-playlist-thumbnail)';
  const WATCHED = ':has(ytd-thumbnail-overlay-resume-playback-renderer, [class*="WatchedProgressBarSegment"])';
  const LIVE = ':has(.badge-style-type-live-now-alternate, .badge-style-type-live-now, [overlay-style="LIVE"], badge-shape[class*="ThumbnailLive"], [class*="BadgeShapeLive"])';
  const UPCOMING = ':has([overlay-style="UPCOMING"], [class*="Upcoming"])';
  const SHORTS_SHELF = ':is(ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], grid-shelf-view-model:has(ytm-shorts-lockup-view-model-v2, ytm-shorts-lockup-view-model))';
  const ENTRY = href => `ytd-guide-entry-renderer:has(a#endpoint[href="${href}"]), ytd-mini-guide-entry-renderer:has(a[href="${href}"])`;
  const TITLED = title => `ytd-guide-entry-renderer:has(a#endpoint[title="${title}"]), ytd-mini-guide-entry-renderer[aria-label="${title}"]`;
  const SEC_HOME = 'ytd-guide-section-renderer:has(a#endpoint[href="/"])';
  const SEC_YOU = 'ytd-guide-section-renderer:has(a[href="/feed/playlists"], a[href="/playlist?list=WL"], a[href="/playlist?list=LL"], a[href="/feed/downloads"]):not(:has(a#endpoint[href="/"]))';
  const SEC_SUBS = 'ytd-guide-section-renderer:has(a[href="/feed/channels"], a[href="/feed/guide_builder"])';
  const SEC_EXPLORE = 'ytd-guide-section-renderer:has(a[href="/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"], a[href="/channel/UC4R8DWoMoI7CAwX8_LjQHig"], a[href="/feed/trending"], a[href="/gaming"])';
  const SEC_MORE = 'ytd-guide-section-renderer:has(a[href="/premium"], a[href^="https://music.youtube.com"])';
  const SEC_HELP = 'ytd-guide-section-renderer:has(a[href="/reporthistory"], a[href="/account"])';
  const WMETA = 'ytd-watch-metadata';
  const ACT = label => `${WMETA} #actions :is(yt-button-view-model, ytd-button-renderer):has(button[aria-label="${label}"], a[aria-label="${label}"])`;
  const CH = 'ytd-browse[page-subtype="channels"]';
  const CHHEAD = `${CH} yt-page-header-view-model`;
  const YOU = 'ytd-browse[page-subtype="you"]';
  // A shelf on the You page, or (2026-12 layout) its tile in the combined "Library" grid shelf.
  const YOUSHELF = href => `${YOU} :is(ytd-item-section-renderer, ytd-rich-section-renderer, ytd-shelf-renderer):has(#title-container a[href^="${href}"], .ytShelfHeaderLayoutTitle a[href^="${href}"], a#title-link[href^="${href}"]), ${YOU} .ytGridShelfViewModelGridShelfItem:has(> yt-lockup-view-model a.ytLockupViewModelContentImage[href^="${href}"])`;
  const COMMENT = 'ytd-comment-view-model';
  const SHORT = 'ytd-shorts ytd-reel-video-renderer';
  const ABAR = `${SHORT} reel-action-bar-view-model`;
  const NOT_EMBED = ':not([ytdc-page="embed"])';
  const EMBED = '[ytdc-page="embed"]';
  const pct = (vals, fn) => Object.fromEntries(vals.map(v => [v, fn(v)]));

  // ---------- Everywhere
  let s = add('global');
  s('enabled', 'Turn Plainview on', { master: true, def: true });
  s('ads', 'Hide all ads and sponsored items',
    '#masthead-ad, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-video-renderer, ytd-promoted-sparkles-web-renderer, ytd-promoted-sparkles-text-search-renderer, ytd-banner-promo-renderer, ytd-statement-banner-renderer, ytd-companion-slot-renderer, #player-ads, ytd-rich-item-renderer:has(ytd-ad-slot-renderer), ytd-search-pyv-renderer, .ytp-ad-overlay-container, ytd-action-companion-ad-renderer, ytd-merch-shelf-renderer');
  s('shorts', 'Hide Shorts everywhere',
    `${SHORTS_SHELF}, ytd-rich-section-renderer:has(${SHORTS_SHELF}), ${TITLED('Shorts')}, ${CARD}:has(a[href^="/shorts/"]), yt-tab-shape[tab-title="Shorts"], ytd-guide-entry-renderer:has(a#endpoint[title="Shorts"])`);
  s('popups', 'Hide promo pop-ups and surveys',
    'ytd-mealbar-promo-renderer, yt-mealbar-promo-renderer, tp-yt-paper-dialog:has(ytd-mealbar-promo-renderer), ytd-single-option-survey-renderer, ytd-inline-survey-renderer, ytd-tooltip-renderer, yt-tooltip-renderer, ytd-popup-container tp-yt-paper-toast:has(.yt-upsell-dialog-renderer)');
  s('noAutoplay', 'Do not start videos until I press play', { run: true });
  s('adSkip', 'Jump past video ads', { run: true });
  s('plainControls', 'Use the browser\'s plain video controls', {
    run: true,
    css: `&${NOT_EMBED} #movie_player :is(.ytp-chrome-bottom, .ytp-chrome-top, .ytp-gradient-top, .ytp-gradient-bottom, .ytp-large-play-button){display:none!important}
          &${NOT_EMBED} #movie_player .html5-video-container{position:relative;z-index:60}`
  });
  s('quality', 'Preferred video quality', {
    run: true,
    options: [['auto', 'Automatic'], ['tiny', '144p'], ['small', '240p'], ['medium', '360p'], ['large', '480p'], ['hd720', '720p'], ['hd1080', '1080p'], ['hd1440', '1440p'], ['hd2160', '4K'], ['highres', 'Highest']]
  });

  // ---------- Top bar
  s = add('header');
  s('all', 'Hide the whole top bar', {
    css: `& #masthead-container{display:none!important}
          & ytd-app{--ytd-masthead-height:0px!important}
          & ytd-page-manager{margin-top:0!important}
          & tp-yt-app-drawer#guide #guide-content{padding-top:0!important}`
  });
  s('menu', 'Hide the sidebar menu button', 'ytd-masthead #start #guide-button');
  s('logo', 'Hide the logo', 'ytd-masthead ytd-topbar-logo-renderer');
  s('wordmark', 'Show only the play icon in the logo', {
    css: `& ytd-topbar-logo-renderer #logo-icon :is(span, div){width:29px!important;overflow:hidden!important}
          & ytd-topbar-logo-renderer #logo-icon svg{width:93px!important;min-width:93px!important}`
  });
  s('country', 'Hide the country code next to the logo', 'ytd-topbar-logo-renderer #country-code');
  s('logoTint', 'Logo colour', {
    options: [['default', 'Normal'], ['monochrome', 'Single colour'], ['muted', 'Muted']],
    css: {
      monochrome: '& ytd-topbar-logo-renderer #logo-icon{filter:grayscale(1) contrast(1.6)}',
      muted: '& ytd-topbar-logo-renderer #logo-icon{filter:saturate(.35)}'
    }
  });
  s('logoGray', 'Grey logo', { css: '& ytd-topbar-logo-renderer #logo-icon{filter:grayscale(1)!important}' });
  s('logoInert', 'Make the logo not clickable', { css: '& ytd-topbar-logo-renderer a#logo{pointer-events:none!important}' });
  s('search', 'Hide the search box', 'ytd-masthead #center');
  s('voice', 'Hide voice search',
    'ytd-masthead :is(#voice-search-button, [ytdc-mh="voice"], button[aria-label*="voice" i])');
  s('searchIcon', 'Hide the search icon on narrow windows', 'ytd-masthead #search-button-narrow');
  s('filters', 'Hide the Filters button above search results', 'ytd-search-header-renderer #filter-button, ytd-search-sub-menu-renderer #filter-button');
  s('create', 'Hide the Create button',
    'ytd-masthead :is(#buttons :is(ytd-button-renderer, yt-button-view-model):has([aria-label="Create" i], [title="Create" i]), [ytdc-mh="create"])');
  s('upload', 'Hide the upload button',
    'ytd-masthead #buttons ytd-topbar-menu-button-renderer:has(a[href*="upload"], [aria-label*="pload"])');
  s('bell', 'Hide the notifications bell', 'ytd-masthead ytd-notification-topbar-button-renderer');
  s('bellCount', 'Hide the notification count', 'ytd-notification-topbar-button-renderer :is(.yt-spec-icon-badge-shape__badge, [class*="IconBadgeShapeBadge"])');
  s('settings', 'Hide the settings menu button (signed out)', 'ytd-masthead #end ytd-topbar-menu-button-renderer:not(:has(#avatar-btn))');
  s('loginBtn', 'Hide the Sign in button', 'ytd-masthead #end :is(ytd-button-renderer, yt-button-view-model):has(a[href*="ServiceLogin"])');

  // ---------- Home
  s = add('home');
  const HOME = 'ytd-browse[page-subtype="home"]';
  s('feed', 'Hide the recommended videos', `${HOME} ytd-rich-grid-renderer`);
  s('chips', 'Hide the topic chips at the top', `${HOME} #header:has(ytd-feed-filter-chip-bar-renderer), ${HOME} ytd-feed-filter-chip-bar-renderer, ${HOME} #chips-wrapper`);
  s('adSlot', 'Hide the ad in the first slot', `${HOME} ytd-rich-item-renderer:has(ytd-ad-slot-renderer), ${HOME} ytd-ad-slot-renderer`);
  s('banners', 'Hide banner promos', '#masthead-ad, ytd-banner-promo-renderer, ytd-statement-banner-renderer, ytd-primetime-promo-renderer, ytd-brand-video-singleton-renderer');
  s('historyNudge', 'Hide "Your watch history is off"', `${HOME} :is(ytd-feed-nudge-renderer, ytd-rich-section-renderer:has(ytd-feed-nudge-renderer))`);
  s('shortsShelf', 'Hide the Shorts shelf', `${HOME} ytd-rich-section-renderer:has(${SHORTS_SHELF}), ${HOME} ${SHORTS_SHELF}`);
  s('shelves', 'Hide topic shelves (news, trending and similar)', `${HOME} ytd-rich-section-renderer:not(:has(${SHORTS_SHELF}))`);
  s('allShelves', 'Hide every shelf between rows', `${HOME} ytd-rich-section-renderer`);
  s('mixes', 'Hide Mixes', `${HOME} ytd-rich-item-renderer:has(a[href*="start_radio=1"])`);
  s('titled', 'Hide shelves with these titles (Home, search, channels)', { text: true, placeholder: 'Breaking news, Latest posts', hide: '[pv-titled]' });
  s('watched', 'Hide videos I have watched', `${HOME} ytd-rich-item-renderer${WATCHED}`);
  s('noScroll', 'Stop loading more videos at the bottom', `${HOME} ytd-continuation-item-renderer`);
  s('explore', 'Hide Explore entry (mobile layout)', `${TITLED('Explore')}, ytd-mini-guide-entry-renderer[aria-label="Explore"]`);
  s('columns', 'Videos per row', {
    options: [['default', 'YouTube decides'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']],
    css: pct(['2', '3', '4', '5', '6'], v => `& ${HOME} ytd-rich-grid-renderer{--ytd-rich-grid-items-per-row:${v}!important;--ytd-rich-grid-posts-per-row:${v}!important}`)
  });
  s('rows', 'Number of rows', {
    run: true,
    css: pct(['1', '2', '3', '4', '5'], () => `& ${HOME} :is(ytd-rich-item-renderer[ytdc-over], ytd-continuation-item-renderer, ytd-rich-section-renderer){display:none!important}`),
    options: [['default', 'Unlimited'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']]
  });
  s('start', 'Open this instead of Home', {
    run: true,
    options: [['home', 'Home'], ['subscriptions', 'Subscriptions'], ['you', 'You'], ['history', 'History'], ['watch_later', 'Watch later'], ['liked', 'Liked videos']]
  });

  // ---------- Left sidebar
  s = add('sidebar');
  s('all', 'Hide the whole sidebar', {
    css: `& :is(tp-yt-app-drawer#guide, ytd-mini-guide-renderer, ytd-masthead #guide-button){display:none!important}
          & ytd-app ytd-page-manager{margin-left:0!important}
          & ytd-app{--ytd-mini-guide-width:0px!important;--app-drawer-width:0px!important}`
  });
  // Exactly Home, Subscriptions and Watch later as icons.
  s('slim', 'Icons only: Home, Subscriptions and Watch later (sidebar never opens)', {
    run: true,
    css: `& :is(ytd-masthead #guide-button, tp-yt-app-drawer#guide){display:none!important}
          & ytd-mini-guide-entry-renderer:not(:has(a[href="/"], a[href="/feed/subscriptions"])){display:none!important}
          & .ytdc-wl{display:flex;flex-direction:column;align-items:center;width:64px;padding:16px 0 14px;border-radius:10px;
            color:var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary));text-decoration:none;font:10px/16px Roboto, Arial, sans-serif}
          & .ytdc-wl svg{margin-bottom:6px}
          & .ytdc-wl:hover, & .ytdc-wl:focus-visible{background:var(--yt-sys-color-baseline--tonal-background, var(--yt-spec-10-percent-layer))}
          & .ytdc-wl.ytdc-wl-on{background:var(--yt-sys-color-baseline--tonal-background, var(--yt-spec-10-percent-layer))}`
  });
  s('collapse', 'Start with the sidebar collapsed', { run: true });
  s('icons', 'Hide icons next to entries', 'ytd-guide-entry-renderer :is(yt-icon.guide-icon, .guide-icon:not(yt-img-shadow))');
  s('mainSection', 'Hide the first section (Home, Shorts, Subscriptions)', SEC_HOME);
  s('home', 'Hide Home', ENTRY('/'));
  s('shorts', 'Hide Shorts', TITLED('Shorts'));
  s('subscriptions', 'Hide Subscriptions', ENTRY('/feed/subscriptions'));
  s('you', 'Hide You', ENTRY('/feed/you'));
  s('subsFlyout', 'No channel list when hovering Subscriptions (collapsed sidebar)', { run: true });
  s('youFlyout', 'No menu when hovering You (collapsed sidebar)', { run: true });
  s('loginBox', 'Hide the sign-in box', 'ytd-guide-signin-promo-renderer, ytd-guide-renderer #sections > ytd-guide-signin-promo-renderer');
  s('youSection', 'Hide the You section', SEC_YOU);
  s('library', 'Hide Library', `${ENTRY('/feed/library')}`);
  s('history', 'Hide History', ENTRY('/feed/history'));
  s('playlists', 'Hide Playlists', ENTRY('/feed/playlists'));
  s('myChannel', 'Hide Your channel', TITLED('Your channel'));
  s('myVideos', 'Hide Your videos', `${TITLED('Your videos')}, ytd-guide-entry-renderer:has(a#endpoint[href*="studio.youtube.com"][href*="videos"])`);
  s('wl', 'Hide Watch later', ENTRY('/playlist?list=WL'));
  s('liked', 'Hide Liked videos', ENTRY('/playlist?list=LL'));
  s('clips', 'Hide Your clips', ENTRY('/feed/clips'));
  s('downloads', 'Hide Downloads', ENTRY('/feed/downloads'));
  s('movies', 'Hide Your movies & TV', `${SEC_YOU} ${ENTRY('/feed/storefront').split(', ')[0]}`);
  s('youMore', 'Hide "Show more" in the You section', `${SEC_YOU} ytd-guide-collapsible-entry-renderer #expander-item`);
  s('expandYou', 'Always expand the You section', { run: true });
  s('subsSection', 'Hide the subscriptions list', SEC_SUBS);
  s('subsTitle', 'Hide the Subscriptions heading', `${SEC_SUBS} #guide-section-title`);
  s('subsIcons', 'Hide channel pictures in the subscriptions list', `${SEC_SUBS} ytd-guide-entry-renderer :is(yt-img-shadow, .guide-icon)`);
  s('subsGray', 'Grey channel pictures in the subscriptions list', { css: `& ${SEC_SUBS} ytd-guide-entry-renderer :is(yt-img-shadow, img){filter:grayscale(1)}` });
  s('subsLive', 'Hide live markers in the subscriptions list', `${SEC_SUBS} ytd-guide-entry-renderer :is(.guide-entry-badge, #endpoint yt-icon:not(.guide-icon))`);
  s('subsDots', 'Hide new-video dots in the subscriptions list', `${SEC_SUBS} ytd-guide-entry-renderer #newness-dot`);
  s('subsMore', 'Hide "Show more" in the subscriptions list', `${SEC_SUBS} ytd-guide-collapsible-entry-renderer #expander-item`);
  s('expandSubs', 'Always expand the subscriptions list', { run: true });
  s('allSubs', 'Hide All subscriptions', ENTRY('/feed/channels'));
  s('browse', 'Hide Browse channels', ENTRY('/feed/guide_builder'));
  s('explore', 'Hide the Explore section', SEC_EXPLORE);
  s('exploreHeading', 'Hide the Explore heading', `${SEC_EXPLORE} #guide-section-title`);
  s('trending', 'Hide Trending', `${ENTRY('/feed/trending')}, ${TITLED('Trending')}`);
  s('music', 'Hide Music (Explore)', ENTRY('/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ'));
  s('moviesTv', 'Hide Movies & TV (Explore)', `${SEC_EXPLORE} ${ENTRY('/feed/storefront').split(', ')[0]}`);
  s('live', 'Hide Live (Explore)', ENTRY('/channel/UC4R8DWoMoI7CAwX8_LjQHig'));
  s('gaming', 'Hide Gaming', `${ENTRY('/gaming')}, ${ENTRY('/channel/UCOpNcN46UbXVtpKMrmU4Abg')}`);
  s('news', 'Hide News', ENTRY('/channel/UCYfdidRxbB8Qhf0Nx7ioOYw'));
  s('sports', 'Hide Sports', ENTRY('/channel/UCEgdi0XIXXZ-qJOFPf4JSKw'));
  s('learning', 'Hide Courses / Learning', `${ENTRY('/channel/UCtFRv9O2AHqOZjjynzrv-xg')}, ${ENTRY('/feed/courses_destination')}`);
  s('podcasts', 'Hide Podcasts', `${ENTRY('/podcasts')}, ${ENTRY('/feed/podcasts')}`);
  s('more', 'Hide "More from YouTube"', SEC_MORE);
  s('moreHeading', 'Hide the "More from YouTube" heading', `${SEC_MORE} #guide-section-title`);
  s('premium', 'Hide YouTube Premium', ENTRY('/premium'));
  s('studio', 'Hide YouTube Studio', 'ytd-guide-entry-renderer:has(a#endpoint[href^="https://studio.youtube.com"]):not(:has([title="Your videos"]))');
  s('ytMusic', 'Hide YouTube Music', 'ytd-guide-entry-renderer:has(a#endpoint[href^="https://music.youtube.com"])');
  s('ytMusic2', 'Hide YouTube Music (second switch)', 'ytd-guide-entry-renderer:has(a#endpoint[href^="https://music.youtube.com"])');
  s('kids', 'Hide YouTube Kids', 'ytd-guide-entry-renderer:has(a#endpoint[href*="youtubekids.com"])');
  s('labs', 'Hide YouTube Labs', TITLED('YouTube Labs'));
  s('helpSection', 'Hide the settings and help section', SEC_HELP);
  s('settings', 'Hide Settings', ENTRY('/account'));
  s('reports', 'Hide Report history', ENTRY('/reporthistory'));
  s('help', 'Hide Help', `${SEC_HELP} ${TITLED('Help').split(', ')[0]}`);
  s('feedback', 'Hide Send feedback', `${SEC_HELP} ${TITLED('Send feedback').split(', ')[0]}`);
  s('footer', 'Hide the links at the bottom', 'ytd-guide-renderer #footer');

  // ---------- Video cards (all lists)
  s = add('cards');
  s('thumb', 'Hide thumbnails', `${CARD} :is(${THUMB}, a.ytLockupViewModelContentImage, .ytLockupViewModelContentImage)`);
  s('thumbFrame', 'Thumbnail image', {
    run: true,
    options: [['hqdefault', 'The one the uploader chose'], ['hq1', 'Frame from the start'], ['hq2', 'Frame from the middle'], ['hq3', 'Frame from the end']]
  });
  s('thumbGray', 'Grey thumbnails', {
    options: [['0', 'Off'], ['50', 'Half'], ['100', 'Full']],
    css: pct(['50', '100'], v => `& ${THUMB} img, & .ytThumbnailViewModelImage img{filter:grayscale(${v}%)}`)
  });
  s('thumbBlur', 'Blur thumbnails', {
    options: [['0', 'Off'], ['3', 'Light'], ['8', 'Medium'], ['16', 'Strong']],
    css: pct(['3', '8', '16'], v => `& ${CARD} ${THUMB}{filter:blur(${v}px)} & ${CARD} :is(${THUMB}, .ytLockupViewModelContentImage){overflow:hidden}`)
  });
  s('thumbFade', 'Fade thumbnails', {
    options: [['0', 'Off'], ['25', 'A little'], ['50', 'Half'], ['75', 'Mostly']],
    css: pct(['25', '50', '75'], v => `& ${CARD} ${THUMB}{opacity:${(100 - v) / 100}}`)
  });
  s('thumbMirror', 'Mirror thumbnails', { css: `& ${CARD} ${THUMB} img{transform:scaleX(-1)}` });
  s('square', 'Square thumbnail corners', {
    css: `& ${CARD} :is(${THUMB}, ${THUMB} *, a#thumbnail, .ytLockupViewModelContentImage, .ytThumbnailViewModelImage, yt-image img){border-radius:0!important}`
  });
  s('noPreview', 'No video preview on hover', '#video-preview, ytd-video-preview, ytd-thumbnail #mouseover-overlay, yt-thumbnail-view-model .ytInlinePlayerControlsHost');
  s('duration', 'Hide video length', `${THUMB} :is(ytd-thumbnail-overlay-time-status-renderer, yt-thumbnail-overlay-badge-view-model:has(badge-shape), yt-thumbnail-bottom-overlay-view-model yt-thumbnail-overlay-badge-view-model)`);
  s('title', 'Hide titles', `${CARD} :is(#video-title, #video-title-link, h3:has(> .ytLockupMetadataViewModelTitle), .ytLockupMetadataViewModelTitle)`);
  s('untruncated', 'Show the full title (no cut-off)', {
    css: `& ${CARD} :is(#video-title, #video-title-link, .ytLockupMetadataViewModelTitle, .ytLockupMetadataViewModelTitle *){-webkit-line-clamp:unset!important;max-height:none!important;overflow:visible!important}`
  });
  s('capitals', 'Title capitals', {
    options: [['default', 'As written'], ['lowercase', 'lowercase'], ['uppercase', 'UPPERCASE'], ['capitalize', 'Capitalise Each Word'], ['sentence', 'Sentence case']],
    css: Object.fromEntries(['lowercase', 'uppercase', 'capitalize', 'sentence'].map(v => [v,
      v === 'sentence'
        ? `& ${CARD} :is(#video-title, .ytLockupMetadataViewModelTitle){text-transform:lowercase} & ${CARD} :is(#video-title, .ytLockupMetadataViewModelTitle)::first-letter{text-transform:uppercase}`
        : `& ${CARD} :is(#video-title, .ytLockupMetadataViewModelTitle){text-transform:${v}}`]))
  });
  s('menu', 'Hide the three-dot menu', `${CARD} :is(#menu, .ytLockupMetadataViewModelMenuButton, button-view-model:has(button[aria-label="More actions"]), button-view-model:has(button[aria-label="Action menu"]))`);
  s('paid', 'Hide "Includes paid promotion"', `${CARD} :is(ytd-paid-content-overlay-renderer, [class*="PaidContent"])`);
  s('channel', 'Hide channel names', `${CARD} :is(#channel-info ytd-channel-name, ytd-video-meta-block ytd-channel-name, #byline-container), yt-lockup-metadata-view-model .ytContentMetadataViewModelMetadataRow:first-child:not(:last-child)`);
  s('avatar', 'Hide channel pictures', `${CARD} :is(#channel-thumbnail, #avatar-link, #avatar-container, .ytLockupMetadataViewModelAvatar)`);
  s('avatarGray', 'Grey channel pictures', { css: `& ${CARD} :is(#channel-thumbnail, #avatar-link, .ytLockupMetadataViewModelAvatar){filter:grayscale(1)}` });
  s('verified', 'Hide verified ticks', `${CARD} ytd-channel-name ytd-badge-supported-renderer, ${CARD} .ytContentMetadataViewModelMetadataRow :is(.ytContentMetadataViewModelIcon, .yt-core-attributed-string__image-element, span:has(> .ytIconWrapperHost), .ytIconWrapperHost)`);
  s('badges', 'Hide badges such as New, 4K and CC', `${CARD} :is(ytd-badge-supported-renderer.video-badge, #badges.ytd-video-renderer, #badges.ytd-rich-grid-media, ytd-video-renderer #badges, .ytContentMetadataViewModelMetadataRow badge-shape, yt-content-metadata-view-model .ytBadgeShapeHost)`);
  s('liveBadge', 'Hide LIVE badges', `${CARD} :is(.badge-style-type-live-now-alternate, .badge-style-type-live-now, ytd-thumbnail-overlay-time-status-renderer[overlay-style="LIVE"], badge-shape[class*="Live"])`);
  s('fundraiser', 'Hide fundraiser badges', `${CARD} :is(.badge-style-type-fundraiser, ytd-badge-supported-renderer:has([aria-label*="undraiser"]), badge-shape[aria-label*="undraiser"])`);
  s('chapters', 'Hide chapter lists in results', `${CARD} ytd-expandable-metadata-renderer`);
  s('snippet', 'Hide description snippets', `${CARD} :is(.metadata-snippet-container, .metadata-snippet-container-one-line, #description-text, #dismissible > #details #description-text)`);

  // ---------- Numbers
  s = add('metrics');
  s('views', 'Hide view counts on cards',
    `${CARD} #metadata-line > span.inline-metadata-item:first-of-type, ${CARD} #metadata-line > span.inline-metadata-item:first-of-type + span::before, ${CARD} .ytContentMetadataViewModelMetadataRow span:has(+ .ytContentMetadataViewModelDelimiter + span[aria-label$=" ago"]), ${CARD} .ytContentMetadataViewModelMetadataRow:has(span[aria-label$=" ago"]) .ytContentMetadataViewModelDelimiter`);
  s('age', 'Hide upload dates on cards',
    `${CARD} #metadata-line > span.inline-metadata-item:nth-of-type(2), ${CARD} .ytContentMetadataViewModelMetadataRow :is(span[aria-label$=" ago"], .ytContentMetadataViewModelDelimiter:has(+ span[aria-label$=" ago"]))`);
  s('comments', 'Hide comment counts', `ytd-comments-header-renderer :is(#count, h2#count), ${ABAR} button-view-model:has(button[aria-label*="comment"]) :is(.ytSpecButtonShapeWithLabelLabel, [class*="ButtonShapeWithLabelLabel"])`);

  // ---------- Watch page
  s = add('video');
  const W = 'ytd-watch-flexy';
  s('theater', 'Open videos in theatre mode', { run: true });
  s('ambient', 'Turn off ambient mode (the glow around the video)', {
    level: 2, css: `& ${W} :is(#cinematics, #cinematics-container){display:none!important}`
  });
  s('center', 'Centre the page content', {
    css: `& ${W}:not([theater]):not([fullscreen]) #columns{justify-content:center!important}
          & ${W}:not([theater]):not([fullscreen]) #columns #primary{margin-left:auto!important;margin-right:auto!important}`
  });
  s('stickySide', 'Keep the right column in view while scrolling', {
    css: `& ${W} #secondary{position:sticky!important;top:calc(var(--ytd-masthead-height, 56px) + 8px);max-height:calc(100vh - var(--ytd-masthead-height, 56px) - 16px);overflow-y:auto;align-self:flex-start}`
  });
  s('panelHeight', 'Limit side panels to the window height', {
    css: `& ${W} ytd-engagement-panel-section-list-renderer{max-height:calc(100vh - var(--ytd-masthead-height, 56px) - 24px)!important}`
  });
  s('playerGray', 'Grey video', { css: `& ${W} #movie_player video{filter:grayscale(1)}` });
  s('noAutonext', 'Turn off autoplay of the next video', { run: true });
  s('title', 'Hide the video title', `${WMETA} #title`);
  s('superTitle', 'Hide the tag line above the title', `${WMETA} #super-title, ${WMETA} ytd-badge-supported-renderer#super-title`);
  s('avatar', 'Hide the channel picture', `${WMETA} ytd-video-owner-renderer #avatar`);
  s('avatarGray', 'Grey the channel picture', { css: `& ${WMETA} ytd-video-owner-renderer #avatar{filter:grayscale(1)}` });
  s('channelName', 'Hide the channel name', `${WMETA} ytd-video-owner-renderer ytd-channel-name`);
  s('verified', 'Hide the verified tick', `${WMETA} ytd-video-owner-renderer ytd-badge-supported-renderer`);
  s('subCount', 'Hide the subscriber count', `${WMETA} #owner-sub-count`);
  s('subscribe', 'Hide Subscribe', `${WMETA} #subscribe-button`);
  s('join', 'Hide Join', `${WMETA} #sponsor-button`);
  s('actions', 'Hide the button row below the video', `${WMETA} #actions`);
  s('thumbs', 'Hide like and dislike', `${WMETA} #actions segmented-like-dislike-button-view-model, ${WMETA} #actions ytd-segmented-like-dislike-button-renderer`);
  s('likeCount', 'Hide the like count', `${WMETA} like-button-view-model :is(.ytSpecButtonShapeNextButtonTextContent, .yt-spec-button-shape-next__button-text-content)`);
  s('likeAnim', 'Turn off the like animation', {
    css: `& ${WMETA} :is(like-button-view-model, dislike-button-view-model) *{animation:none!important;transition:none!important}
          & ${WMETA} like-button-view-model :is(.ytLottieComponentHost, lottie-component, yt-animated-icon){display:none!important}`
  });
  s('share', 'Hide Share', ACT('Share'));
  s('save', 'Hide Save', `${ACT('Save to playlist')}, ${ACT('Save')}`);
  s('download', 'Hide Download', `${WMETA} #actions ytd-download-button-renderer, ${ACT('Download')}`);
  s('clip', 'Hide Clip', ACT('Clip'));
  s('thanks', 'Hide Thanks', ACT('Thanks'));
  s('ask', 'Hide Ask (the AI question button)', ACT('Ask'));
  s('more', 'Hide the three-dot menu', `${WMETA} #actions ytd-menu-renderer > yt-button-shape#button-shape, ${WMETA} #actions ytd-menu-renderer > yt-icon-button#button`);
  s('report', 'Hide Report in the menu', 'ytd-menu-popup-renderer [ytdc-item="report"], tp-yt-paper-listbox [ytdc-item="report"]');
  s('infoLine', 'Hide the views and date line', `${WMETA} ytd-watch-info-text`);
  s('views', 'Hide the view count', `${WMETA} ytd-watch-info-text #info > span:first-child, ${WMETA} ytd-watch-info-text #view-count`);
  s('date', 'Hide the upload date', `${WMETA} ytd-watch-info-text #info > span:nth-child(3), ${WMETA} ytd-watch-info-text #date-text`);
  s('description', 'Hide the description', `${WMETA} #description, ${WMETA} #bottom-row #description`);
  s('expand', 'Open the description automatically', { run: true });
  s('more2', 'Hide "...more" and "Show less" in the description', `${WMETA} ytd-text-inline-expander :is(#expand, #collapse)`);
  s('minimalDesc', 'Description text only (no extra panels)', `${WMETA} ytd-structured-description-content-renderer #items > :not(ytd-expandable-video-description-body-renderer)`);
  s('hashtags', 'Hide hashtags', `${WMETA} :is(#description, #super-title, ytd-watch-info-text) a[href^="/hashtag/"]`);
  s('transcript', 'Hide the transcript box', `${WMETA} ytd-video-description-transcript-section-renderer`);
  s('descChannel', 'Hide the channel box in the description', `${WMETA} ytd-video-description-infocards-section-renderer`);
  s('descVideos', 'Hide the Videos button in the description', `${WMETA} ytd-video-description-infocards-section-renderer :is(ytd-button-renderer, yt-button-view-model):has(a[href$="/videos"])`);
  s('descAbout', 'Hide the About button in the description', `${WMETA} ytd-video-description-infocards-section-renderer :is(ytd-button-renderer, yt-button-view-model):has(a[href$="/about"])`);
  s('descShorts', 'Hide Shorts in the description', `${WMETA} :is(#description, ytd-structured-description-content-renderer) ${SHORTS_SHELF}`);
  s('paid', 'Hide "Includes paid promotion"', `${W} .ytp-paid-content-overlay, ${W} ytd-paid-content-overlay-renderer`);
  s('health', 'Hide health-source and fact panels', 'ytd-watch-flexy :is(ytd-info-panel-content-renderer, ytd-info-panel-container-renderer, ytd-clarification-renderer, #clarify-box)');
  s('fundraiser', 'Hide fundraisers', 'ytd-watch-flexy :is(ytd-donation-shelf-renderer, ytd-donation-unavailable-renderer, #donation-shelf)');
  s('fundBadge', 'Hide the fundraiser badge', `${WMETA} :is(.badge-style-type-fundraiser, ytd-badge-supported-renderer:has([aria-label*="undraiser"]))`);
  s('merch', 'Hide merch and product shelves', 'ytd-watch-flexy :is(ytd-merch-shelf-renderer, ytd-product-list-renderer, #ticket-shelf, ytd-ticket-shelf-renderer)');
  s('belowAds', 'Hide the ad box below the video', `${W} :is(#player-ads, ytd-ad-slot-renderer, ytd-companion-slot-renderer)`);
  s('chat', 'Hide live chat', `${W} :is(#chat-container, ytd-live-chat-frame#chat)`);
  s('playlist', 'Hide the playlist panel', `${W} ytd-playlist-panel-renderer#playlist`);
  s('chapters', 'Open the chapters panel automatically', { run: true });
  s('related', 'Hide related videos', `${W} #secondary #related, ${W} #below #related`);
  s('relatedChips', 'Hide the topic chips above related videos', `${W} #related :is(yt-related-chip-cloud-renderer, yt-chip-cloud-renderer)`);
  s('upNextMixes', 'Hide playlists and mixes in related videos', `${W} #related :is(ytd-compact-playlist-renderer, ytd-compact-radio-renderer, yt-lockup-view-model:has(a[href*="list="]))`);
  s('upNextSeen', 'Hide videos I have already watched from the side list', `${W} #related :is(ytd-compact-video-renderer, yt-lockup-view-model)${WATCHED}`);
  s('relatedShorts', 'Hide Shorts in related videos', `${W} #related ${SHORTS_SHELF}`);
  s('relatedAds', 'Hide ads in related videos', `${W} #related :is(ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer), ${W} #player-ads`);
  s('relatedNoScroll', 'Stop loading more related videos', `${W} #related ytd-continuation-item-renderer`);
  s('comments', 'Hide comments', `${W} ytd-comments#comments`);
  s('teaser', 'Hide the comment preview', `${W} :is(ytd-comments-entry-point-header-renderer, #comment-teaser)`);
  s('sort', 'Hide the comment sort button', 'ytd-comments-header-renderer #sort-menu');
  s('commentBox', 'Hide the add-comment box', 'ytd-comments-header-renderer ytd-comment-simplebox-renderer, ytd-comments #simple-box');
  s('commentAvatars', 'Hide commenter pictures', `${COMMENT} #author-thumbnail`);
  s('commentAvatarsGray', 'Grey commenter pictures', { css: `& ${COMMENT} #author-thumbnail{filter:grayscale(1)}` });
  s('commentNames', 'Hide commenter names', `${COMMENT} :is(#author-text, #header-author h3, ytd-author-comment-badge-renderer)`);
  s('commentTime', 'Hide comment dates', `${COMMENT} #published-time-text`);
  s('commentBar', 'Hide all comment buttons', `${COMMENT} ytd-comment-engagement-bar`);
  s('commentUp', 'Hide thumbs up on comments', `${COMMENT} ytd-comment-engagement-bar #like-button`);
  s('commentDown', 'Hide thumbs down on comments', `${COMMENT} ytd-comment-engagement-bar #dislike-button`);
  s('commentLikeCount', 'Hide comment like counts', `${COMMENT} #vote-count-middle`);
  s('replyBtn', 'Hide Reply buttons', `${COMMENT} ytd-comment-engagement-bar :is(#reply-button-end, #reply-button)`);
  s('heart', 'Hide hearts from the creator', `${COMMENT} ytd-comment-engagement-bar #creator-heart`);
  s('replies', 'Hide replies', 'ytd-comment-thread-renderer ytd-comment-replies-renderer');
  s('replyToggle', 'Hide the reply count button', 'ytd-comment-replies-renderer :is(#more-replies, #more-replies-sub-thread, #expander-header)');

  // ---------- Video player (watch page)
  s = add('player');
  const P = '#movie_player';
  const ps = (id, label, sel) => s(id, label, { scope: NOT_EMBED, hide: sel });
  ps('play', 'Hide play/pause', `${P} .ytp-play-button`);
  ps('replay', 'Hide the replay button at the end', `${P}.ended-mode .ytp-play-button`);
  ps('prev', 'Hide previous', `${P} .ytp-prev-button`);
  ps('next', 'Hide next', `${P} .ytp-next-button`);
  ps('volume', 'Hide volume', `${P} .ytp-volume-area`);
  ps('time', 'Hide the time', `${P} .ytp-time-display`);
  ps('chapter', 'Hide the chapter name', `${P} .ytp-chapter-container`);
  ps('autoplay', 'Hide the autoplay switch', `${P} .ytp-autonav-toggle`);
  ps('subtitles', 'Hide subtitles', `${P} .ytp-subtitles-button`);
  ps('settings', 'Hide settings', `${P} .ytp-settings-button`);
  ps('miniplayer', 'Hide miniplayer and picture-in-picture', `${P} :is(.ytp-miniplayer-button, .ytp-pip-button)`);
  ps('theater', 'Hide the theatre button', `${P} .ytp-size-button`);
  ps('cast', 'Hide Play on TV', `${P} :is(.ytp-remote-button, .ytp-airplay-button)`);
  ps('fullscreen', 'Hide full screen', `${P} .ytp-fullscreen-button`);
  ps('shadow', 'Hide the dark gradient behind controls', `${P} :is(.ytp-gradient-bottom, .ytp-gradient-top)`);
  ps('heatmap', 'Hide the most-replayed graph', `${P} .ytp-heat-map-container`);
  ps('watermark', 'Hide the channel watermark', `${P} :is(.ytp-watermark, .iv-branding, .annotation-type-custom.iv-branding)`);
  ps('endCards', 'Hide end-screen cards', `${P} :is(.ytp-ce-element, .ytp-cards-teaser, .ytp-cards-button)`);
  ps('endGrid', 'Hide suggested videos at the end', `${P} :is(.ytp-endscreen-content, .html5-endscreen, .ytp-fullscreen-grid)`);
  ps('moreVideos', 'Hide "More videos" in the player', `${P} :is(.ytp-fullscreen-grid-peeking, .ytp-fullscreen-grid-buttons-container, .ytp-fullscreen-grid-expand-button, .ytp-pause-overlay)`);
  s('square', 'Square player corners', {
    scope: NOT_EMBED,
    css: `& ytd-watch-flexy :is(#ytd-player, #movie_player, #container.ytd-player, .html5-video-container, video){border-radius:0!important}`
  });

  // ---------- Embedded player
  s = add('embed');
  const es = (id, label, sel) => s(id, label, { scope: EMBED, hide: sel });
  // YouTube serves two embed players: the classic .ytp- one and a newer one built from yt*/ytm*/ytw* components.
  es('title', 'Hide the title', `:is(${P} :is(.ytp-title, .ytp-title-text), .ytmVideoInfoVideoTitleContainer)`);
  es('avatar', 'Hide the channel picture', `:is(${P} :is(.ytp-title-channel, .ytp-title-channel-logo), .ytmVideoInfoChannelAvatar, .ytmVideoInfoChannelContainer)`);
  es('share', 'Hide Share', `:is(${P} :is(.ytp-share-button, .ytp-share-button-visible), .fullscreen-action-menu ytm-button-renderer.icon-link)`);
  es('dots', 'Hide the three-dot menu', `${P} .ytp-overflow-button`);
  es('topFade', 'Hide the top gradient', `${P} .ytp-gradient-top`);
  s('shadow', 'Hide the bottom gradient', {
    scope: EMBED, hide: `${P} .ytp-gradient-bottom`, css: `& .player-controls-background{background:none!important}`
  });
  es('play', 'Hide play/pause', `:is(${P} .ytp-chrome-bottom .ytp-play-button, .player-controls-middle .player-control-play-pause-icon)`);
  es('volume', 'Hide volume', `:is(${P} .ytp-volume-area, volume-controls)`);
  es('time', 'Hide the time', `:is(${P} .ytp-time-display, player-time-display)`);
  es('subtitles', 'Hide subtitles', `:is(${P} .ytp-subtitles-button, ytm-closed-captioning-button)`);
  es('settings', 'Hide settings', `:is(${P} .ytp-settings-button, .player-settings-icon)`);
  es('fullscreen', 'Hide full screen', `:is(${P} .ytp-fullscreen-button, .ytwPlayerBottomControlsFullscreenButtonWrapper)`);
  es('logo', 'Hide the YouTube logo button', `:is(${P} .ytp-youtube-button, .watch-on-youtube-button-wrapper)`);
  es('ytLink', 'Hide "Watch on YouTube"', `:is(${P} :is(.ytp-impression-link, .ytp-watch-on-youtube-button, .ytp-title-expanded-overlay a[href*="watch"]), .watch-on-youtube-button-wrapper)`);
  es('watermark', 'Hide the watermark', `${P} :is(.ytp-watermark, .iv-branding)`);
  es('pauseGrid', 'Hide suggestions when paused', `${P} .ytp-pause-overlay`);
  es('moreVideos', 'Hide "More videos"', `:is(${P} :is(.ytp-more-videos-view, .ytp-pause-overlay-container, .ytp-fullscreen-grid), .fullscreen-watch-next-entrypoint-wrapper, .fullscreen-controls.style-recommendations-in-portrait)`);
  es('endCards', 'Hide end-screen cards', `${P} :is(.ytp-ce-element, .ytp-cards-teaser, .ytp-cards-button)`);
  es('endGrid', 'Hide suggested videos at the end', `${P} :is(.ytp-endscreen-content, .html5-endscreen)`);

  // ---------- Search
  s = add('search');
  const SR = 'ytd-search';
  s('suggest', 'Hide search suggestions', '.ytSearchboxComponentSuggestionsContainer, .gstl_50.sbdd_a');
  s('history', 'Hide my previous searches in suggestions', '.ytSearchboxComponentSuggestionsContainer :is([role="option"], .ytSuggestionComponentSuggestion):has(.ytSuggestionComponentRemoveLink, [class*="RemoveLink"], [aria-label*="emove"])');
  s('sort', 'Sort results by', {
    run: true,
    options: [['relevance', 'Relevance'], ['upload_date', 'Upload date'], ['view_count', 'View count'], ['rating', 'Rating']]
  });
  s('chips', 'Hide the filter chips', `${SR} ytd-search-header-renderer :is(yt-chip-cloud-renderer, #chip-bar)`);
  s('header', 'Hide the whole filter row', `${SR} ytd-search-header-renderer`);
  s('about', 'Hide "About these results"', `${SR} :is(#about-these-results, ytd-search-header-renderer #about-these-results)`);
  s('side', 'Hide the right column', `${SR} :is(ytd-secondary-search-container-renderer, #secondary)`);
  s('noScroll', 'Stop loading more results', `${SR} ytd-continuation-item-renderer`);
  s('shorts', 'Hide Shorts', `${SR} :is(${SHORTS_SHELF}, ytd-video-renderer:has(a#thumbnail[href^="/shorts/"]))`);
  s('channels', 'Hide channels', `${SR} ytd-channel-renderer`);
  s('playlists', 'Hide playlists', `${SR} :is(ytd-playlist-renderer, yt-lockup-view-model:has(a[href*="list="]):not(:has(a[href*="start_radio"])))`);
  s('mixes', 'Hide Mixes', `${SR} :is(ytd-radio-renderer, yt-lockup-view-model:has(a[href*="start_radio"]))`);
  s('extraShelves', 'Hide extra shelves (For you, Latest from, People also watched)', `${SR} ytd-shelf-renderer:has(ytd-vertical-list-renderer)`);
  s('relatedQueries', 'Hide "People also search for"', `${SR} :is(ytd-horizontal-card-list-renderer, ytd-search-refinement-card-renderer)`);
  s('watched', 'Hide videos I have watched', `${SR} ytd-video-renderer${WATCHED}`);
  s('adVideos', 'Hide promoted videos', `${SR} :is(ytd-ad-slot-renderer, ytd-promoted-video-renderer, ytd-in-feed-ad-layout-renderer, ytd-search-pyv-renderer)`);
  s('adSites', 'Hide promoted websites', `${SR} :is(ytd-promoted-sparkles-web-renderer, ytd-promoted-sparkles-text-search-renderer, ytd-text-image-no-button-layout-renderer)`);
  s('adProducts', 'Hide product suggestions', `${SR} :is(ytd-shelf-renderer:has(ytd-product-list-renderer), ytd-ad-slot-renderer:has(ytd-shopping-companion-carousel-renderer), ytd-shopping-companion-carousel-renderer)`);

  // ---------- Shorts
  s = add('shorts');
  s('redirect', 'Open Shorts in the normal video player', { run: true });
  s('noScroll', 'Stop scrolling to the next Short', {
    run: true,
    css: '& ytd-shorts :is(#navigation-button-up, #navigation-button-down){display:none!important} & ytd-shorts #shorts-inner-container{overflow:hidden!important}'
  });
  s('avatar', 'Hide the channel picture', `${SHORT} yt-reel-channel-bar-view-model yt-decorated-avatar-view-model`);
  s('channel', 'Hide the channel name', `${SHORT} yt-reel-channel-bar-view-model :is(.ytReelChannelBarViewModelChannelName, a[href^="/@"]:not(:has(yt-avatar-shape)))`);
  s('subscribe', 'Hide Subscribe', `${SHORT} yt-reel-channel-bar-view-model :is(button-view-model:has([aria-label^="Subscribe"]), yt-subscribe-button-view-model, .ytReelChannelBarViewModelReelSubscribeButton)`);
  s('title', 'Hide the title and description', `${SHORT} yt-reel-metapanel-view-model :is(yt-shorts-video-title-view-model, yt-shorts-suggested-action-view-model, yt-reel-multi-format-link-view-model)`);
  s('like', 'Hide Like', `${ABAR} like-button-view-model`);
  s('likeCount', 'Hide the like count', `${ABAR} like-button-view-model :is(.ytSpecButtonShapeWithLabelLabel, [class*="ButtonShapeWithLabelLabel"], .yt-spec-button-shape-with-label__label)`);
  s('dislike', 'Hide Dislike', `${ABAR} dislike-button-view-model`);
  s('comments', 'Hide Comments', `${ABAR} button-view-model:has(button[aria-label*="comment"])`);
  s('commentCount', 'Hide the comment count', `${ABAR} button-view-model:has(button[aria-label*="comment"]) :is(.ytSpecButtonShapeWithLabelLabel, [class*="ButtonShapeWithLabelLabel"], .yt-spec-button-shape-with-label__label)`);
  s('share', 'Hide Share', `${ABAR} button-view-model:has(button[aria-label="Share"])`);
  s('labels', 'Hide the Dislike, Save, Share and Remix labels', `${ABAR} :is(dislike-button-view-model, toggle-button-view-model:not(:has(like-button-view-model)), button-view-model:not(:has([aria-label*="comment"]))) :is(.ytSpecButtonShapeWithLabelLabel, [class*="ButtonShapeWithLabelLabel"], .yt-spec-button-shape-with-label__label)`);
  s('more', 'Hide the three-dot menu', `${SHORT} :is(button-view-model:has(button[aria-label="More actions"]), #menu-button)`);
  s('sound', 'Hide the sound button', `${ABAR} pivot-button-view-model`);
  s('play', 'Hide play/pause', `${SHORT} :is(desktop-shorts-play-pause-button-view-model, .ytdShortsPlayerControlsPlayPauseButton, #play-pause-button-shape)`);
  s('mute', 'Hide volume', `${SHORT} :is(desktop-shorts-volume-controls, .ytdDesktopShortsVolumeControlsHost, #volume-controls, volume-controls)`);

  // ---------- Subscriptions
  s = add('subs');
  const SUBS = 'ytd-browse[page-subtype="subscriptions"]';
  s('shorts', 'Hide Shorts', `${SUBS} :is(ytd-rich-section-renderer:has(${SHORTS_SHELF}), ${SHORTS_SHELF}, ytd-rich-item-renderer:has(a[href^="/shorts/"]))`);
  s('live', 'Hide live streams', `${SUBS} ytd-rich-item-renderer${LIVE}`);
  s('upcoming', 'Hide upcoming premieres and streams', `${SUBS} ytd-rich-item-renderer${UPCOMING}`);
  s('watched', 'Hide videos I have watched', `${SUBS} ytd-rich-item-renderer${WATCHED}`);
  // The Subscriptions inbox (src/inbox.js). Off by default because it hides videos on YouTube itself.
  s('inbox', 'Inbox buttons: X hides a video, the clock saves it to Watch later then hides it, and "Clear inbox" hides everything loaded. Hides on YouTube, so other devices match.', { def: false, run: true });
  s('sidebarList', 'Hide channel list in the sidebar', `${SEC_SUBS} #items > ytd-guide-entry-renderer, ${SEC_SUBS} ytd-guide-collapsible-entry-renderer`);
  s('sidebarGray', 'Grey the channel list in the sidebar', { css: `& ${SEC_SUBS} ytd-guide-entry-renderer :is(yt-img-shadow, img){filter:grayscale(1)}` });
  s('sidebarLive', 'Hide live markers in the sidebar list', `${SEC_SUBS} ytd-guide-entry-renderer .guide-entry-badge`);
  s('sidebarDots', 'Hide new-video dots in the sidebar list', `${SEC_SUBS} ytd-guide-entry-renderer #newness-dot`);

  // ---------- Channel pages
  s = add('channel');
  s('start', 'Open channels on this tab', {
    run: true,
    options: [['home', 'Home'], ['videos', 'Videos'], ['shorts', 'Shorts'], ['streams', 'Live'], ['playlists', 'Playlists'], ['posts', 'Posts']]
  });
  s('banner', 'Hide the banner', `${CH} :is(#page-header-banner, yt-image-banner-view-model)`);
  s('bannerGray', 'Grey the banner', { css: `& ${CH} :is(#page-header-banner, yt-image-banner-view-model){filter:grayscale(1)}` });
  s('avatar', 'Hide the channel picture', `${CHHEAD} yt-decorated-avatar-view-model`);
  s('avatarGray', 'Grey the channel picture', { css: `& ${CHHEAD} yt-decorated-avatar-view-model{filter:grayscale(1)}` });
  s('name', 'Hide the channel name', `${CHHEAD} .ytPageHeaderViewModelTitle`);
  s('tick', 'Hide the verified tick by the name', `${CHHEAD} .ytPageHeaderViewModelTitle :is(.yt-core-attributed-string--inline-block-mod, .ytIconWrapperHost, .yt-core-attributed-string__image-element, span:has(> svg), yt-icon, .ytCoreAttributedStringImageElement)`);
  s('handle', 'Hide the @handle', `${CHHEAD} [ytdc-meta="handle"], ${CHHEAD} [ytdc-meta="handle"] + .ytContentMetadataViewModelDelimiter`);
  s('subCount', 'Hide the subscriber count', `${CHHEAD} [ytdc-meta="subs"], ${CHHEAD} .ytContentMetadataViewModelDelimiter:has(+ [ytdc-meta="subs"])`);
  s('videoCount', 'Hide the video count', `${CHHEAD} [ytdc-meta="videos"], ${CHHEAD} .ytContentMetadataViewModelDelimiter:has(+ [ytdc-meta="videos"])`);
  s('tagline', 'Hide the description line', `${CHHEAD} yt-description-preview-view-model`);
  s('links', 'Hide the links line', `${CHHEAD} yt-attribution-view-model`);
  s('subscribe', 'Hide Subscribe', `${CHHEAD} yt-flexible-actions-view-model :is(button-view-model, yt-subscribe-button-view-model, div):has(> * button[aria-label^="Subscribe"], > button[aria-label^="Subscribe"])`);
  s('join', 'Hide Join', `${CHHEAD} yt-flexible-actions-view-model :is(button-view-model, div):has(> button[aria-label^="Join"], > * button[aria-label^="Join"])`);
  s('store', 'Hide the store / purchase button', `${CHHEAD} yt-flexible-actions-view-model :is(button-view-model, div):has(> button[aria-label*="urchase"], > a[href*="/store"], > * a[href*="/store"])`);
  s('playButtons', 'Hide "Play all" buttons', `${CH} :is(ytd-shelf-renderer #play-button, ytd-shelf-renderer #title-container ytd-button-renderer:has(a[href*="list="]), yt-shelf-header-layout button-view-model:has(a[href*="list="]))`);
  s('tabs', 'Hide the tab row', `${CH} ytd-tabbed-page-header tp-yt-app-toolbar`);
  const tab = (id, label, ...titles) => s(id, label, titles.map(t => `${CH} :is(yt-tab-shape[tab-title="${t}"], tp-yt-paper-tab:has(> .tab-content[tab-title="${t}"]))`).join(', '));
  tab('tabHome', 'Hide the Home tab', 'Home');
  tab('tabVideos', 'Hide the Videos tab', 'Videos');
  tab('tabShorts', 'Hide the Shorts tab', 'Shorts');
  tab('tabLive', 'Hide the Live tab', 'Live');
  tab('tabReleases', 'Hide the Releases tab', 'Releases');
  tab('tabPodcasts', 'Hide the Podcasts tab', 'Podcasts');
  tab('tabPlaylists', 'Hide the Playlists tab', 'Playlists');
  tab('tabPosts', 'Hide the Posts tab', 'Posts', 'Community');
  tab('tabChannels', 'Hide the Channels tab', 'Channels');
  tab('tabStore', 'Hide the Store tab', 'Store');
  s('tabSearch', 'Hide the search button in the tab row', `${CH} :is(yt-tab-shape:has(ytd-expandable-tab-renderer), ytd-expandable-tab-renderer)`);
  const shelf = (id, label, kind) => s(id, label, `${CH} ytd-item-section-renderer[ytdc-shelf="${kind}"]`);
  shelf('secForYou', 'Hide "For you" on the Home tab', 'foryou');
  shelf('secVideos', 'Hide "Videos" on the Home tab', 'videos');
  shelf('secPopular', 'Hide "Popular videos" on the Home tab', 'popular');
  shelf('secShorts', 'Hide "Shorts" on the Home tab', 'shorts');
  shelf('secLive', 'Hide live streams on the Home tab', 'live');
  shelf('secPlaylists', 'Hide playlist shelves on the Home tab', 'playlist');
  shelf('secReleases', 'Hide "Releases" on the Home tab', 'releases');
  shelf('secChannels', 'Hide featured channels on the Home tab', 'channels');
  shelf('secMembers', 'Hide "Our members" on the Home tab', 'members');

  // ---------- You page
  s = add('you');
  s('sections', 'Hide every section', `${YOU} #contents > :is(ytd-item-section-renderer, ytd-rich-section-renderer):not(:first-child)`);
  s('history', 'Hide History', YOUSHELF('/feed/history'));
  s('playlists', 'Hide Playlists', YOUSHELF('/feed/playlists'));
  s('wl', 'Hide Watch later', YOUSHELF('/playlist?list=WL'));
  // Watch later cleanup (src/inbox.js). Off by default because it changes the Watch later list on YouTube.
  s('wlClean', 'Remove videos from Watch later once watched to the end', { def: false, run: true });
  s('liked', 'Hide Liked videos', YOUSHELF('/playlist?list=LL'));
  s('clips', 'Hide Your clips', YOUSHELF('/feed/clips'));
  s('movies', 'Hide Your movies & TV', YOUSHELF('/feed/storefront'));
  s('videos', 'Hide Your videos', `${YOU} :is(ytd-item-section-renderer, ytd-rich-section-renderer):has(a[href*="studio.youtube.com"][href*="videos"]), ${YOU} .ytGridShelfViewModelGridShelfItem:has(> yt-lockup-view-model a.ytLockupViewModelContentImage[href*="studio.youtube.com"])`);
  s('header', 'Hide my channel header', `${YOU} :is(yt-page-header-renderer, ytd-page-header-renderer, #page-header)`);
  s('avatar', 'Hide my picture', `${YOU} yt-page-header-view-model yt-decorated-avatar-view-model`);
  s('myPicture', 'Hide my picture in the top bar', 'ytd-masthead #avatar-btn');
  s('name', 'Hide my channel name', `${YOU} yt-page-header-view-model .ytPageHeaderViewModelTitle`);
  s('handle', 'Hide my @handle', `${YOU} yt-page-header-view-model yt-content-metadata-view-model`);
  s('channelLink', 'Hide "View channel"', `${YOU} yt-page-header-view-model :is(yt-content-metadata-view-model a, button-view-model:has(a[href^="/@"]), button-view-model:has(a[href^="/channel/"]))`);
  s('switch', 'Hide "Switch account"', `${YOU} yt-flexible-actions-view-model :is(button-view-model, div):has(a[href*="channel_switcher"], button[aria-label*="witch account"])`);
  s('google', 'Hide "Google Account"', `${YOU} yt-flexible-actions-view-model :is(button-view-model, div):has(a[href*="myaccount.google"], a[href*="accounts.google"])`);
  s('footer', 'Hide the help links at the bottom', `${YOU} :is(ytd-compact-link-renderer, ytd-guide-section-renderer, ytd-item-section-renderer:last-child:has(ytd-compact-link-renderer))`);
  s('premium', 'Hide the Premium link', `${YOU} :is(ytd-compact-link-renderer, ytd-guide-entry-renderer):has(a[href="/premium"], a[href^="/paid_memberships"])`);
  s('help', 'Hide Help', `${YOU} :is(ytd-compact-link-renderer, ytd-guide-entry-renderer)[ytdc-item="help"]`);
  s('feedback', 'Hide Send feedback', `${YOU} :is(ytd-compact-link-renderer, ytd-guide-entry-renderer)[ytdc-item="feedback"]`);

  // ---------- Appearance
  s = add('appearance');
  const fonts = { system: 'system-ui, sans-serif', arial: 'Arial, Helvetica, sans-serif', georgia: 'Georgia, serif', verdana: 'Verdana, sans-serif', mono: 'ui-monospace, "DejaVu Sans Mono", monospace' };
  s('font', 'Font', {
    options: [['default', 'YouTube default'], ['system', 'System font'], ['arial', 'Arial'], ['georgia', 'Georgia'], ['verdana', 'Verdana'], ['mono', 'Monospace']],
    css: Object.fromEntries(Object.entries(fonts).map(([k, f]) => [k, `& body, & body *:not(svg):not(path):not(yt-icon):not(.material-icons){font-family:${f}!important}`]))
  });
  const accents = { blue: '#3b82f6', green: '#16a34a', orange: '#ea7a12', pink: '#db2777', gray: '#8a8a8a' };
  s('accent', 'Accent colour (progress bar, highlights)', {
    options: [['default', 'YouTube red'], ['blue', 'Blue'], ['green', 'Green'], ['orange', 'Orange'], ['pink', 'Pink'], ['gray', 'Grey']],
    css: Object.fromEntries(Object.entries(accents).map(([k, c]) => [k,
      `& {--yt-spec-static-brand-red:${c};--yt-spec-brand-button-background:${c};--yt-spec-red-indicator:${c}}
       & :is(.ytp-play-progress, .ytp-swatch-background-color, .ytp-scrubber-button, #progress.ytd-thumbnail-overlay-resume-playback-renderer, [class*="ProgressBarSegment"]){background:${c}!important}
       & .ytp-scrubber-button{background:${c}!important}`]))
  });
  const bgs = { black: ['#000', '#0f0f0f'], dim: ['#1b1d21', '#25282d'], paper: ['#f6f1e7', '#efe8da'] };
  s('background', 'Page background', {
    options: [['default', 'YouTube default'], ['black', 'Black'], ['dim', 'Dim grey'], ['paper', 'Warm paper']],
    css: Object.fromEntries(Object.entries(bgs).map(([k, [a, b]]) => [k,
      `& , & [dark], & ytd-app{--yt-spec-base-background:${a}!important;--yt-spec-general-background-a:${a}!important;--yt-spec-general-background-b:${a}!important;--yt-spec-raised-background:${b}!important;--yt-spec-menu-background:${b}!important}
       & body, & ytd-app, & #masthead-container #background{background:${a}!important}`]))
  });

  // ---------- Spotify (open.spotify.com, handled by src/spotify.js).
  // Page scopes: home (/), search (/search with no query), results (/search/<query>...).
  // `tag` settings are found by heading text in src/spotify.js (Spotify gives those parts no stable attributes).
  const SP_SHELF = 'section[data-testid="component-shelf"]';
  const SP_HOME_SHELF = label => `[data-testid="home-page"] ${SP_SHELF}:is(${label})`;
  const SP_PODCAST = `${SP_SHELF}:has(a[href^="/show/"], a[href^="/episode/"])`;
  const SP_CHIP = end => `main a[href^="/search/"][href$="/${end}"]`;
  const SP_RESULT = (shelf, chip) => `[data-testid="${shelf}-search-entity-shelf"], ${SP_CHIP(chip)}`;
  const TAG = name => `[pv-tag="${name}"]`;

  s = add('sphome');
  s('search', 'Replace the Home feed with a search box (moves Spotify\'s own search bar to the middle and hides the filter chips)', { level: 2, run: true, scope: '[ytdc-page="home"]', hide: '[data-testid="home-page"]' });
  s('podcasts', 'Hide podcast and episode shelves everywhere but search (podcasts stay in search and your library)', {
    level: 2, scope: ':not([ytdc-page="results"])', hide: `${SP_PODCAST}, nav section:has(a[href^="/genre/podcasts"])`
  });
  s('audiobooks', 'Hide audiobook shelves', { level: 2, hide: `[data-testid="home-page"] ${SP_SHELF}:has(a[href^="/audiobook/"]), ${SP_HOME_SHELF('[aria-label*="audiobook" i]')}` });
  s('chips', 'Hide the filter chips above the Home feed (All, Music, Podcasts...)', { level: 3, hide: TAG("chips") });
  s('jumpBack', 'Hide "Jump back in"', { level: 3, hide: SP_HOME_SHELF('[aria-label="Jump back in" i]') });
  s('recent', 'Hide "Recently played"', { hide: SP_HOME_SHELF('[aria-label^="Recently played" i]') });
  s('madeFor', 'Hide "Made for you" and mix shelves', { level: 3, hide: SP_HOME_SHELF('[aria-label^="Made for" i], [aria-label*="mixes" i]') });
  s('popular', 'Hide Popular, Trending and chart shelves', { level: 3, hide: SP_HOME_SHELF('[aria-label^="Popular" i], [aria-label^="Trending" i], [aria-label*="charts" i]') });

  s = add('spsearch');
  s('suggestions', 'Hide search suggestions and recent searches under the search bar', { level: 2, hide: '#search-dropdown' });
  s('browse', 'Hide Browse all on the empty search page', {
    level: 2, css: `&[ytdc-page="search"] ${SP_SHELF}:has([data-testid="grid-container"]){display:none!important}`
  });
  s('featuring', 'Hide editorial playlist shelves in results ("Featuring ...")', {
    level: 2, scope: '[ytdc-page="results"]', hide: `${SP_SHELF}:has(a[href^="/playlist/"]):not(:has([data-testid="top-result-card"]))`
  });
  s('profiles', 'Hide Profiles in results', { level: 2, hide: SP_RESULT('users', 'users') });
  s('genres', 'Hide Genres & Moods in results', { level: 2, hide: SP_RESULT('genres', 'genres') });
  s('audiobooks', 'Hide Audiobooks in results', { level: 2, hide: SP_RESULT('audiobooks', 'audiobooks') });
  s('playlists', 'Hide Playlists in results', { hide: SP_RESULT('playlists', 'playlists') });
  s('podcasts', 'Hide Podcasts in results', { hide: `${SP_RESULT('podcasts', 'podcasts')}, ${SP_CHIP('podcastAndEpisodes')}` });
  s('episodes', 'Hide Episodes in results', { hide: SP_RESULT('episodes', 'episodes') });

  s = add('spvideo');
  s('toAudio', 'Switch music videos to audio when Spotify offers it', { level: 2, run: true });
  s('hideVideo', 'Hide all video: Canvas loops, video podcasts and music videos play as artwork', { level: 2, hide: 'video' });
  s('shelves', 'Hide music video and video podcast shelves (including "Watch more from")', { level: 2, run: true, hide: TAG('video') });

  s = add('spnpv');
  s('about', 'Hide About the artist', { level: 3, run: true, hide: TAG('about') });
  s('credits', 'Hide Credits', { run: true, hide: TAG('credits') });
  s('tour', 'Hide On tour and concerts', { level: 3, run: true, hide: TAG('tour') });
  s('merch', 'Hide Merch', { level: 2, run: true, hide: TAG('merch') });
  s('queue', 'Hide Next in queue', { run: true, hide: TAG('queue') });

  s = add('spartist');
  s('pick', 'Hide Artist pick', { run: true, hide: TAG('pick') });
  s('featuring', 'Hide "Featuring" playlists', { level: 3, run: true, hide: TAG('featuring') });
  s('discovered', 'Hide "Discovered on"', { level: 3, run: true, hide: TAG('discovered') });
  s('fansLike', 'Hide "Fans also like"', { level: 3, run: true, hide: TAG('fanslike') });
  s('appearsOn', 'Hide "Appears on"', { run: true, hide: TAG('appearson') });
  s('playlists', 'Hide "Artist Playlists"', { run: true, hide: TAG('artistplaylists') });
  s('moreBy', 'Hide "More by" on album pages', { run: true, hide: TAG('moreby') });
  s('similarShows', 'Hide "More podcasts like this"', { level: 3, run: true, hide: TAG('similar') });
  s('ratings', 'Hide podcast star ratings', { hide: 'main :is(button, a, div)[aria-label*="stars," i]' });

  s = add('spplayer');
  s('connect', 'Hide Connect to a device', { hide: '[data-testid="now-playing-bar"] button[aria-label="Connect to a device"]' });
  s('fullscreen', 'Hide Full screen', { hide: '[data-testid="now-playing-bar"] [data-testid="fullscreen-mode-button"]' });
  s('miniplayer', 'Hide Open Miniplayer', { hide: '[data-testid="now-playing-bar"] button[aria-label*="Miniplayer" i]' });
  s('queue', 'Hide the Queue button', { hide: '[data-testid="now-playing-bar"] [data-testid="control-button-queue"]' });
  s('lyrics', 'Hide Lyrics', { hide: '[data-testid="now-playing-bar"] [data-testid="lyrics-button"]' });
  s('download', 'Hide Download buttons on albums, playlists and episodes', { level: 1, hide: 'main button[aria-label="Download" i]' });

  s = add('spother');
  s('upsell', 'Hide Upgrade to Premium', { level: 1, run: true, hide: '[data-testid="upgrade-button"], [pv-tag="upsell"]' });
  s('install', 'Hide Install App', { level: 1, hide: '[data-testid="global-nav-bar"] a[href="/download"], [pv-tag="install"]' });
  s('whatsNew', 'Hide the What\'s New bell', { level: 3, hide: '[aria-label="What\'s New" i], [data-testid="whats-new-button"], [data-testid="whats-new-feed-button"]' });
  s('friends', 'Hide Listening activity (friend activity)', { level: 3, hide: '[aria-label="Friend Activity" i], [data-testid="friend-activity-button"]' });
  s('onboarding', 'Hide the Onboarding Checklist', { level: 1, run: true, hide: TAG('onboarding') });
  s('browse', 'Hide the Browse button next to search', { hide: '[data-testid="global-nav-bar"] [data-testid="browse-button"]' });
  s('libraryPromos', 'Hide Your Library prompts (Create your first playlist, Browse podcasts)', { level: 2, run: true, hide: TAG('libpromo') });
  s('footer', 'Hide the footer links', { level: 3, hide: '[data-testid="footer-div"], [data-testid="left-sidebar-footer"]' });
  s('titled', 'Hide shelves with these titles (any page)', { text: true, run: true, placeholder: 'Popular radio, Shows to try' });
  s('explicit', 'Hide explicit tracks in lists (for clean versions, turn off "Allow explicit content" in Spotify settings)', {
    hide: '[role="row"]:has(> [data-testid="tracklist-row"] [aria-label="Explicit"])'
  });
  s('grayArt', 'Grey cover art and pictures', { css: `& :is(main img, [data-testid="now-playing-widget"] img, [data-testid="cover-art-image"]){filter:grayscale(1)!important}` });
  // ---------- X (x.com, src/x.js). Signed-out X shows only a login wall, so these follow X's long-standing
  // data-testid and aria-label names; `pv-tag` parts are found by text in src/x.js.
  const XCOL = '[data-testid="primaryColumn"]', XSIDE = '[data-testid="sidebarColumn"]';
  const XNAV = href => `header nav a[href${href}]`;
  const XCOUNT = id => `[data-testid="${id}"] [data-testid="app-text-transition-container"]`;
  const XTAB = href => `${XCOL} [role="presentation"]:has(> a[role="tab"][href${href}])`;
  const XTOOL = id => `${XCOL} [data-testid="toolBar"] [role="presentation"]:has([data-testid="${id}"])`;
  const XPOSTBTN = sel => `[data-testid="tweet"] [role="group"] > div:has(${sel})`;
  s = add('xhome');
  s('feed', 'Hide the Home timeline (search stays in the sidebar)', {
    level: 2, run: true, scope: '[ytdc-page="home"]', hide: `${XCOL} section[role="region"], ${XCOL} [role="tablist"], ${XCOL} [pv-tag="pill"]`
  });
  s('following', 'Open the Following tab instead of For You (when the timeline is shown)', { run: true });
  s('forYouTab', 'Hide the For you tab (Home opens on Following)', { run: true, scope: '[ytdc-page="home"]', hide: `${XCOL} [role="presentation"][pv-tag="foryou"]` });
  s('listTabs', 'Hide pinned list and community tabs', { run: true, scope: '[ytdc-page="home"]', hide: `${XCOL} [role="presentation"][pv-tag="listtab"]` });
  s('manageTabs', 'Hide the add-timeline (+) button', { scope: '[ytdc-page="home"]', hide: `${XCOL} div:has(> [aria-label="Manage timelines"])` });
  s('compose', 'Hide the "What\'s happening?" post box on Home', { scope: '[ytdc-page="home"]', hide: `${XCOL} [data-testid="tweetTextarea_0_label"], ${XCOL} div:has(> div > [data-testid="toolBar"])` });
  s('titled', 'Hide sidebar cards with these titles', { text: true, run: true, placeholder: "Today's News, Who to follow" });
  s = add('xcompose');
  s('grokImage', 'Hide Generate image (Grok)', { level: 2, hide: XTOOL('grokImgGen') });
  s('gif', 'Hide Add a GIF', { hide: XTOOL('gifSearchButton') });
  s('poll', 'Hide Add poll', { hide: XTOOL('createPollButton') });
  s('emoji', 'Hide Add emoji', { hide: `${XCOL} [data-testid="toolBar"] [role="presentation"]:has([aria-label="Add emoji"])` });
  s('schedule', 'Hide Schedule post', { hide: XTOOL('scheduleOption') });
  s('location', 'Hide Tag location', { hide: XTOOL('geoButton') });
  s('disclosure', 'Hide Content disclosure', { hide: XTOOL('contentDisclosureButton') });
  s = add('xside');
  s('trending', 'Hide Trending and "What\'s happening"', { level: 2, run: true, hide: `${XSIDE} section:has([aria-label^="Timeline: Trending"]), ${XSIDE} [pv-tag="trending"]` });
  s('news', 'Hide Today\'s News', { level: 2, run: true, hide: `${XSIDE} [pv-tag="news"]` });
  s('whoToFollow', 'Hide Who to follow and You might like', { level: 2, run: true, hide: `${XSIDE} :is(aside[aria-label="Who to follow"], section:has(> * [aria-label="Who to follow"])), ${XSIDE} [pv-tag="follow"]` });
  s('scores', 'Hide live sports scores', { level: 2, run: true, hide: `${XSIDE} [pv-tag="scores"]` });
  s('premium', 'Hide Premium and Grok upgrade cards', { level: 1, run: true, hide: `${XSIDE} :is([pv-tag="premium"], aside:has([data-testid="grokBotOfferDismiss"]), aside[aria-label*="Premium"])` });
  s('search', 'Hide the search box', { hide: `${XSIDE} form[role="search"]` });
  s('footer', 'Hide the Terms, Privacy and More links', { level: 3, hide: `${XSIDE} nav[aria-label="Footer"]` });
  s = add('xnav');
  s('explore', 'Hide Explore', { level: 2, hide: XNAV('="/explore"') });
  s('notifications', 'Hide Notifications', { hide: XNAV('="/notifications"') });
  s('messages', 'Hide Chat (direct messages)', { hide: `${XNAV('="/messages"')}, ${XNAV('^="/i/chat"')}` });
  s('calls', 'Hide Calls', { level: 2, hide: XNAV('="/i/calls"') });
  s('grok', 'Hide Grok in the menu', { level: 2, hide: XNAV('="/i/grok"') });
  s('money', 'Hide Money', { level: 2, hide: XNAV('="/i/money"') });
  s('history', 'Hide History', { hide: XNAV('="/i/history"') });
  s('premium', 'Hide Premium and Verified Orgs', { level: 1, hide: `${XNAV('^="/i/premium"')}, ${XNAV('="/i/verified-orgs-signup"')}` });
  s('jobs', 'Hide Jobs', { level: 2, hide: XNAV('="/jobs"') });
  s('communities', 'Hide Communities', { level: 3, hide: XNAV('$="/communities"') });
  s('lists', 'Hide Lists', { hide: XNAV('$="/lists"') });
  s('bookmarks', 'Hide Bookmarks', { hide: XNAV('="/i/bookmarks"') });
  s('postButton', 'Hide the Post button', { hide: 'header [data-testid="SideNav_NewTweet_Button"]' });
  s('grokButton', 'Hide the floating Grok button', { level: 2, hide: '[data-testid="GrokDrawer"]' });
  s('chatButton', 'Hide the floating Chat button', { level: 3, hide: '[data-testid="chat-drawer-root"]' });
  s = add('xposts');
  s('promoted', 'Hide promoted posts (ads)', { level: 1, run: true, hide: '[data-testid="cellInnerDiv"][pv-tag="ad"]' });
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('grok', 'Hide the Grok button on each post', { level: 2, hide: '[data-testid="tweet"] div:has(> [aria-label="Grok actions"])' });
  s('bookmark', 'Hide the Bookmark button', { hide: XPOSTBTN('[data-testid="bookmark"], [data-testid="removeBookmark"]') });
  s('share', 'Hide the Share button', { hide: XPOSTBTN('[aria-label="Share post"]') });
  s('analytics', 'Hide the views button', { hide: XPOSTBTN('a[href$="/analytics"]') });
  s('grayMedia', 'Grey photos and videos in posts', { css: `& :is([data-testid="tweet"] :is(img, video)){filter:grayscale(1)!important}` });
  s('avatarsGray', 'Grey profile pictures', { css: `& :is([data-testid="Tweet-User-Avatar"], [data-testid^="UserAvatar-Container"]){filter:grayscale(1)!important}` });
  s('avatars', 'Hide profile pictures in posts', { hide: '[data-testid="tweet"] [data-testid="Tweet-User-Avatar"]' });
  s = add('xexplore');
  s('forYou', 'Hide the For You tab', { hide: XTAB('="/explore/tabs/for_you"') });
  s('trending', 'Hide the Trending tab', { hide: XTAB('="/explore/tabs/trending"') });
  s('news', 'Hide the News tab', { hide: XTAB('="/explore/tabs/news"') });
  s('sports', 'Hide the Sports tab', { hide: XTAB('="/explore/tabs/sports"') });
  s('entertainment', 'Hide the Entertainment tab', { hide: XTAB('="/explore/tabs/entertainment"') });
  s = add('xprofile');
  s('followersYouKnow', 'Hide "Followers you know"', { hide: `${XCOL} div:has(> div > a[href$="/followers_you_follow"])` });
  s('details', 'Hide location, birthday and join date', { hide: `${XCOL} [data-testid="UserProfileHeader_Items"] > :is([data-testid="UserLocation"], [data-testid="UserBirthdate"], [data-testid="UserJoinDate"], :has(> :is([data-testid="UserLocation"], [data-testid="UserBirthdate"], [data-testid="UserJoinDate"])))` });
  s('replies', 'Hide the Replies tab', { hide: XTAB('$="/with_replies"') });
  s('highlights', 'Hide the Highlights tab', { hide: XTAB('$="/highlights"') });
  s('articles', 'Hide the Articles tab', { hide: XTAB('$="/articles"') });
  s('media', 'Hide the Media tab', { hide: XTAB('$="/media"') });
  s = add('xmetrics');
  s('replies', 'Hide reply counts', { hide: XCOUNT('reply') });
  s('reposts', 'Hide repost counts', { hide: `${XCOUNT('retweet')}, ${XCOUNT('unretweet')}` });
  s('likes', 'Hide like counts', { hide: `${XCOUNT('like')}, ${XCOUNT('unlike')}` });
  s('views', 'Hide view counts', { hide: '[data-testid="tweet"] a[href$="/analytics"] [data-testid="app-text-transition-container"]' });
  s('follows', 'Hide follower and following counts on profiles', { hide: `${XCOL} :is(a[href$="/verified_followers"], a[href$="/following"], a[href$="/followers"]):not([role="tab"])` });

  // ---------- Reddit (www.reddit.com, src/reddit.js). Reddit puts a captcha in front of automated browsers,
  // so these follow the current shreddit element names; menu links and sidebar cards are also found by
  // href and heading text in src/reddit.js, including inside shadow roots.
  s = add('rdfeed');
  s('home', 'Replace the Home feed with a search box (subreddits you open stay)', {
    level: 2, run: true, scope: '[ytdc-page="home"]', hide: 'shreddit-feed, shreddit-async-loader[bundlename*="feed" i]'
  });
  s('popular', 'Replace Popular, All and Explore with a search box', {
    level: 2, run: true, scope: '[ytdc-page="popular"]', hide: 'shreddit-feed, #main-content > :not(.pv-home)'
  });
  s('tabs', 'Hide the For You and Following tabs above the Home feed', { hide: 'shreddit-feed-tabs' });
  s = add('rdnav');
  s('popular', 'Hide Popular, News, All and Explore in the left menu', {
    level: 2, run: true, hide: '#left-sidebar :is(li, faceplate-tracker):has(> a:is([href="/r/popular/"], [href="/r/all/"], [href="/explore/"])), #left-sidebar a:is([href="/r/popular/"], [href="/r/all/"], [href="/explore/"])'
  });
  s('answers', 'Hide Reddit Answers', { level: 3, run: true, hide: '#left-sidebar :is(li, faceplate-tracker):has(> a[href^="/answers"]), #left-sidebar a[href^="/answers"]' });
  s('recent', 'Hide Recent Posts in the right sidebar', { level: 2, run: true, hide: '[pv-tag="recent"]' });
  s('communities', 'Hide Popular Communities in the right sidebar', { level: 2, run: true, hide: '[pv-tag="communities"]' });
  s('getApp', 'Hide Get App and Advertise buttons', { level: 1, run: true, hide: '[pv-tag="upsell"]' });
  s('chat', 'Hide the chat button', { level: 3, hide: 'reddit-chat-header-button' });
  s('create', 'Hide the Create post button', { hide: 'create-post-entry-point-wrapper' });
  s('inbox', 'Hide the notifications button', { hide: 'faceplate-tracker:has(> rpl-tooltip > #notifications-inbox-button)' });
  s = add('rdposts');
  s('promoted', 'Hide promoted posts and ads', { level: 1, hide: 'shreddit-ad-post, shreddit-comments-page-ad, shreddit-sidebar-ad, [data-promoted="true"], shreddit-post[promoted]' });
  s('related', 'Hide "Related answers" and "More posts you may like"', { level: 2, run: true, hide: '[pv-tag="related"]' });
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('join', 'Hide Join buttons on posts', { level: 2, hide: 'shreddit-post shreddit-join-button' });
  s('status', 'Hide community status notes next to community names', { hide: 'shreddit-post rpl-hovercard:has([data-testid="community-status-trigger"])' });
  // Vote and comment counts and Share sit in each post's shadow root; src/reddit.js styles them there.
  s('counts', 'Hide vote and comment counts on posts', { run: true });
  s('share', 'Hide Share buttons on posts', { run: true });
  s('repost', 'Hide Repost buttons on posts', { hide: 'shreddit-post > [slot="repost-button"]' });
  s('fromCommunities', 'Hide posts from these communities', {
    text: true, run: true, placeholder: 'AskReddit, pics',
    hide: 'article:has(> shreddit-post[pv-named]), article:has(> shreddit-post[pv-named]) + hr, shreddit-post[pv-named]'
  });
  s('grayMedia', 'Grey images and videos', { css: `& :is(shreddit-post :is(img, video, shreddit-player, shreddit-player-2), shreddit-aspect-ratio img){filter:grayscale(1)!important}` });

  // ---------- TikTok (www.tiktok.com, src/tiktok.js). Pages: foryou (/ and /foryou), following, explore.
  const TT_MAIN = ':is(main, div)[id^="main-content-"]';
  const TT_NAV = name => `:is(h2, div):has(> :is(a, button, div)[data-e2e="nav-${name}"]), h2:has(> div > :is(a, button, div)[data-e2e="nav-${name}"])`;
  s = add('ttfeed');
  s('foryou', 'Replace the For You feed with a search box (its videos stop playing)', { level: 2, run: true, scope: '[ytdc-page="foryou"]', hide: TT_MAIN });
  s('explore', 'Replace the Explore page with a search box', { level: 2, run: true, scope: '[ytdc-page="explore"]', hide: TT_MAIN });
  s('following', 'Replace the Following feed with a search box', { run: true, scope: '[ytdc-page="following"]', hide: TT_MAIN });
  s = add('ttnav');
  s('explore', 'Hide Explore', { level: 2, hide: TT_NAV('explore') });
  s('live', 'Hide LIVE', { level: 2, hide: TT_NAV('live') });
  s('shop', 'Hide Shop', { level: 2, hide: TT_NAV('shop') });
  s('drama', 'Hide Short dramas', { level: 2, hide: TT_NAV('short-drama') });
  s('following', 'Hide Following', { hide: TT_NAV('following') });
  s('friends', 'Hide Friends', { level: 3, hide: TT_NAV('friends') });
  s('messages', 'Hide Messages', { hide: TT_NAV('messages') });
  s('activity', 'Hide Activity', { hide: TT_NAV('activity') });
  s('upload', 'Hide Upload', { level: 3, hide: TT_NAV('upload') });
  s('profile', 'Hide Profile', { hide: TT_NAV('profile') });
  s('more', 'Hide More', { hide: TT_NAV('more-menu') + ', :is(h2, div):has(> [data-e2e="nav-more-menu"])' });
  s('accounts', 'Hide the Following accounts list', { level: 3, hide: '[data-e2e="following-accounts"]' });
  s('coins', 'Hide Get Coins and Get App', { level: 1, hide: '[data-e2e="side-nav-utilities"]' });
  s('footer', 'Hide the Company, Program and Terms links', { level: 3, hide: '[data-e2e="copyright"]' });
  s('promos', 'Hide promo tooltips and pop-ups (Shop deals, "Post video", Shop on web)', { level: 1, run: true, hide: '[pv-tag="ttpromo"]' });
  s('toasts', 'Hide activity pop-ups (new followers, follow requests)', { level: 3, hide: '[data-e2e="notice-list-item"]' });
  s = add('ttvideo');
  s('comments', 'Hide comments and the comment button', { level: 3, hide: '[data-e2e="comment-icon"][role="button"], :is(button, div):has(> span [data-e2e="comment-icon"], > [data-e2e="comment-icon"]), [data-e2e="comment-list"], [data-e2e="search-comment-container"]' });
  const TT_ACTION = name => `:is(button, div):has(> span [data-e2e="${name}-icon"], > [data-e2e="${name}-icon"])`;
  s('save', 'Hide the Save (favourite) button', { hide: TT_ACTION('favorite') });
  s('share', 'Hide the Share button', { hide: TT_ACTION('share') });
  s('speed', 'Hide the playback speed button', { hide: '[data-e2e="cinema-playback-control-speed"]' });
  s('captions', 'Hide the captions button', { hide: '[data-e2e="cinema-playback-control-captions"]' });
  s('autoscroll', 'Hide the auto-scroll switch', { hide: '[data-e2e="cinema-playback-control-autoscroll"]' });
  s('arrows', 'Hide the up and down arrows beside the feed', { hide: '[data-e2e="anchoring-scroll-controls"]' });
  s('grayVideo', 'Grey videos and thumbnails', { css: `& :is(video, [data-e2e="user-post-item"] img, [data-e2e="explore-item"] img){filter:grayscale(1)!important}` });
  s = add('ttpages');
  s('chips', 'Hide the category chips on Explore', { level: 3, hide: ':is(div, ul):has(> [data-e2e="explore-category-chip"]), :is(div, ul):has(> * > [data-e2e="explore-category-chip"])' });
  s('suggested', 'Hide Suggested accounts on profiles', { level: 2, run: true, hide: '[pv-tag="ttsuggested"], [data-e2e="show-suggested-accounts"]' });
  s('liked', 'Hide the Liked tab on profiles', { hide: '[data-e2e="liked-tab"]' });
  s('reposts', 'Hide the Reposts tab on profiles', { hide: '[data-e2e="repost-tab"]' });
  s('favorites', 'Hide the Favorites tab on profiles', { hide: '[data-e2e="favorites-tab"]' });
  s('dramaTab', 'Hide the Short dramas tab on profiles', { hide: '[data-e2e="drama-tab"]' });
  s = add('ttmetrics');
  s('likes', 'Hide like counts', { hide: '[data-e2e="like-count"], [data-e2e="browse-like-count"]' });
  s('comments', 'Hide comment counts', { hide: '[data-e2e="comment-count"], [data-e2e="browse-comment-count"]' });
  s('saves', 'Hide save counts', { hide: '[data-e2e="favorite-count"], [data-e2e="undefined-count"]' });
  s('shares', 'Hide share counts', { hide: '[data-e2e="share-count"]' });
  s('followers', 'Hide follower counts on profiles', { hide: '[data-e2e="followers-count"]' });
  s('following', 'Hide following counts on profiles', { hide: '[data-e2e="following-count"]' });
  s('profileLikes', 'Hide total like counts on profiles', { hide: '[data-e2e="likes-count"]' });
  s('views', 'Hide view counts on video grids', { hide: '[data-e2e="video-views"]' });

  // ---------- Rumble (rumble.com, src/rumble.js). Pages: home (/), video (/v...), other.
  const RB_SECTION = kind => `[data-testid="page-content-section"][data-kind="${kind}"]`;
  const RB_NAV = title => `li.rum-page-nav__entry:has(> a[title="${title}"])`;
  s = add('rbhome');
  s('feed', 'Replace the Home feed with a search box (moves Rumble\'s own search bar to the middle)', { level: 2, run: true, scope: '[ytdc-page="home"]', hide: 'rum-home-page-provider' });
  s('shorts', 'Hide Shorts shelves', { level: 2, hide: `${RB_SECTION('shorts')}, rum-card-short, rum-shorts-row` });
  s('live', 'Hide Top Live Categories', { level: 2, hide: RB_SECTION('categories') });
  s('banners', 'Hide ads and sign-up banners', { level: 1, hide: `${RB_SECTION('banner')}, ${RB_SECTION('ad_block')}, rum-rac-ad` });
  s = add('rbfeed');
  s('following', 'Hide the followed channels row at the top', { hide: 'rum-following-carousel' });
  s('filters', 'Hide the Continue Watching and Reposts filters', { hide: 'rum-carousel[aria-label="Filter My Feed"] a:is([href="/subscriptions/continue-watching"], [href="/subscriptions/reposts"])' });
  s('channels', 'Hide videos from these channels', { text: true, run: true, placeholder: 'Channel name', hide: ':is(rum-card-video, rum-card-short)[pv-named]' });
  s = add('rbvideo');
  s('related', 'Hide the related videos sidebar', { level: 2, hide: 'aside.media-page-related-media-desktop-sidebar, .media-page-related-media-mobile' });
  s('comments', 'Hide comments', { level: 3, hide: '.media-page-comments-container' });
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('grayMedia', 'Grey videos and thumbnails', { css: `& :is(video, .thumbnail__image, :is(rum-card, rum-card-video, rum-card-short) img){filter:grayscale(1)!important}` });
  s = add('rbnav');
  s('shorts', 'Hide Shorts in the menu', { level: 2, hide: RB_NAV('Shorts') });
  s('live', 'Hide Live in the menu', { level: 2, hide: RB_NAV('Live') });
  s('you', 'Hide the You section in the menu', { hide: '.rum-page-nav__section:has(> h2 a[href="/my-library"])' });
  s('following', 'Hide the Following section in the menu', { hide: '.rum-page-nav__section:has(> h2 a[href="/followed-channels"])' });
  s('premium', 'Hide Go Ad-Free and the Premium promo strip', { level: 1, hide: '.news_notification, rum-unified-payment-form-trigger' });
  s = add('rbmetrics');
  s('views', 'Hide view counts on the video page', { hide: '.media-description-info-views' });
  s('followers', 'Hide follower counts on the video page', { hide: '.media-heading-num-followers' });

  // ---------- Instagram (www.instagram.com, src/instagram.js). No stable names: parts are tagged pv-tag,
  // pv-post (feed posts) and pv-count (numbers beside icons) by src/instagram.js and the helpers in run.js.
  // Pages: home (/), login (a login wall: signed-out Home or a password prompt), reels (/reels/...),
  // explore (/explore/), post, profile, other.
  const IGTAG = t => `[pv-tag="ig-${t}"]`;
  const IGBTN = l => `main [role="button"]:has(> svg[aria-label="${l}"])`;
  s = add('ighome');
  s('feed', 'Replace the Home feed with a search box', { level: 2, run: true, scope: '[ytdc-page="home"]', hide: 'main[role="main"] > :not(.pv-home)' });
  s('following', 'Open the Following feed instead of For you (when the feed is shown)', { run: true });
  s('stories', 'Hide the Stories tray', { hide: IGTAG('stories') });
  s('suggested', 'Hide "Suggested for you" accounts', { level: 2, hide: IGTAG('suggested') });
  s('suggestedPosts', 'Hide suggested posts in the feed', { level: 2, run: true, hide: 'main article[pv-post="suggested"]' });
  s('sponsored', 'Hide sponsored posts (ads)', { level: 1, run: true, hide: 'main article[pv-post="ad"]' });
  s('videoPosts', 'Hide video posts and Reels in the feed', { level: 2, run: true, hide: 'main article[pv-post="video"]' });
  s('footer', 'Hide the About, Help and Terms links', { level: 3, hide: 'main nav:has(> ul > li > a), footer[role="contentinfo"]' });
  s('notifPrompt', 'Hide the "Turn on Notifications" prompt', { level: 1, run: true, hide: IGTAG('notifprompt') });
  s = add('igreels');
  s('block', 'Block the Reels feed (it opens Home; a Reel someone sends you still opens)', { level: 2, run: true });
  s('explore', 'Hide the Explore grid (the search box stays)', { level: 2, scope: '[ytdc-page="explore"]', hide: IGTAG('explore-grid') });
  s('audio', 'Hide the audio link on Reels', { hide: IGTAG('audio') });
  s = add('igmedia');
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('grayMedia', 'Grey photos and videos', { css: `& main :is(img:not([alt*="profile picture" i]), video){filter:grayscale(1)!important}` });
  s('avatarsGray', 'Grey profile pictures', { css: `& img[alt*="profile picture" i]{filter:grayscale(1)!important}` });
  s = add('igposts');
  s('repost', 'Hide the Repost button', { hide: IGBTN('Repost') });
  s('share', 'Hide the Share button', { hide: IGBTN('Share') });
  s('save', 'Hide the Save button', { hide: 'main [role="button"]:has(> [role="button"] > div > svg:is([aria-label="Save"], [aria-label="Remove"]))' });
  s = add('ignav');
  s('reels', 'Hide Reels in the menu', { level: 2, run: true, hide: IGTAG('nav-reels') });
  s('search', 'Hide Search in the menu', { run: true, hide: IGTAG('nav-search') });
  s('messages', 'Hide Messages in the menu', { run: true, hide: IGTAG('nav-messages') });
  s('notifications', 'Hide Notifications in the menu', { run: true, hide: IGTAG('nav-notifications') });
  s('create', 'Hide Create in the menu', { run: true, hide: IGTAG('nav-create') });
  s('dashboard', 'Hide the professional dashboard in the menu', { run: true, hide: IGTAG('nav-dashboard') });
  s('meta', 'Hide Also from Meta', { level: 2, run: true, hide: IGTAG('nav-meta') });
  s('messagesButton', 'Hide the floating Messages button', { hide: 'div[role="button"]:has(svg[aria-label="Messages"]):not(nav *, main *)' });
  s = add('igprofile');
  s('similar', 'Hide the Similar accounts button and list', { level: 2, run: true, hide: `main header [role="button"]:has(svg[aria-label="Similar accounts"]), ${IGTAG('similar')}` });
  s('mutual', 'Hide "Followed by" people you know', { run: true, hide: IGTAG('mutual') });
  s('reels', 'Hide the Reels tab', { level: 2, run: true, hide: IGTAG('tab-reels') });
  s('reposts', 'Hide the Reposts tab', { run: true, hide: IGTAG('tab-reposts') });
  s('tagged', 'Hide the Tagged tab', { run: true, hide: IGTAG('tab-tagged') });
  s = add('igmetrics');
  s('likes', 'Hide like counts', { run: true, hide: `main [pv-count="likes"], ${IGTAG('likedby')}` });
  s('comments', 'Hide comment counts', { run: true, hide: 'main [pv-count="comments"]' });
  s('reposts', 'Hide repost counts', { run: true, hide: 'main [pv-count="reposts"]' });
  s('shares', 'Hide share counts', { run: true, hide: 'main [pv-count="shares"]' });
  s('profile', 'Hide post, follower and following counts on profiles', { run: true, hide: IGTAG('stat') });

  // ---------- Threads (www.threads.com, src/threads.js). Same approach as Instagram.
  // Pages: home (/ and /for_you), login (a login wall: signed-out Home or a password prompt), following,
  // search (no query), post, profile, other.
  const THTAG = t => `[pv-tag="th-${t}"]`;
  s = add('thhome');
  s('feed', 'Replace the For you feed with a search box', { level: 2, run: true, scope: '[ytdc-page="home"]', hide: '[role="region"][aria-label="Column body"]' });
  s('following', 'Open the Following feed instead of For you (when the feed is shown)', { run: true });
  s('compose', 'Hide the post box at the top of the feed', { run: true, hide: THTAG('compose') });
  s('ghost', 'Hide Create ghost post', { run: true, hide: THTAG('ghost') });
  s('addColumn', 'Hide Add a column', { run: true, hide: THTAG('addcolumn') });
  s = add('thside');
  s('trending', 'Hide "What people are saying" (trending, summarized by AI)', { level: 2, run: true, scope: ':not([ytdc-page="search"])', hide: THTAG('trending') });
  s('follow', 'Hide Follow suggestions', { level: 2, run: true, scope: ':not([ytdc-page="search"])', hide: THTAG('follow') });
  s('footer', 'Hide the Terms and Privacy links', { level: 3, hide: 'footer:has(a[href*="help.instagram.com"])' });
  s = add('thsearch');
  s('trending', 'Hide "What people are saying" on the search page', { level: 2, run: true, scope: '[ytdc-page="search"]', hide: THTAG('trending') });
  s('follow', 'Hide Follow suggestions on the search page', { level: 2, run: true, scope: '[ytdc-page="search"]', hide: THTAG('follow') });
  s('topics', 'Hide Topics picked for you', { level: 2, run: true, hide: THTAG('topics') });
  s('communities', 'Hide Suggested communities', { level: 2, run: true, hide: THTAG('communities') });
  s = add('thnav');
  s('search', 'Hide Search in the menu', { run: true, hide: THTAG('nav-search') });
  s('activity', 'Hide Activity (notifications) in the menu', { run: true, hide: THTAG('nav-activity') });
  s('insights', 'Hide Insights', { level: 2, run: true, hide: THTAG('nav-insights') });
  s('topics', 'Hide topic feeds and communities in the menu', { level: 2, run: true, hide: THTAG('nav-topics') });
  s('editFeeds', 'Hide Edit feeds', { run: true, hide: THTAG('nav-editfeeds') });
  s('following', 'Hide Following in the menu', { run: true, hide: THTAG('nav-following') });
  s('saved', 'Hide Saved', { run: true, hide: THTAG('nav-saved') });
  s('liked', 'Hide Liked', { run: true, hide: THTAG('nav-liked') });
  s('newThread', 'Hide the New thread button', { run: true, hide: THTAG('nav-new') });
  s = add('thposts');
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('topicTags', 'Hide topic tags', { run: true, hide: THTAG('topictag') });
  s('repost', 'Hide the Repost button', { run: true, hide: THTAG('repost') });
  s('share', 'Hide the Share button', { run: true, hide: THTAG('share') });
  s('grayMedia', 'Grey photos and videos in posts', { css: `& [role="region"] :is(img:not([alt*="profile picture" i]), video){filter:grayscale(1)!important}` });
  s('avatarsGray', 'Grey profile pictures', { css: `& img[alt*="profile picture" i]{filter:grayscale(1)!important}` });
  s = add('thprofile');
  s('replies', 'Hide the Replies tab', { run: true, hide: THTAG('tab-replies') });
  s('media', 'Hide the Media tab', { run: true, hide: THTAG('tab-media') });
  s('reposts', 'Hide the Reposts tab', { run: true, hide: THTAG('tab-reposts') });
  s('fediverse', 'Hide the fediverse badge', { run: true, hide: THTAG('fediverse') });
  s('instagram', 'Hide the Instagram link', { run: true, hide: THTAG('instagram') });
  s('searchFrom', 'Hide "Search posts from" on profiles', { run: true, hide: THTAG('searchfrom') });
  s = add('thmetrics');
  s('likes', 'Hide like counts', { run: true, hide: '[pv-count="likes"]' });
  s('replies', 'Hide reply counts', { run: true, hide: '[pv-count="replies"]' });
  s('reposts', 'Hide repost counts', { run: true, hide: '[pv-count="reposts"]' });
  s('shares', 'Hide share counts', { run: true, hide: '[pv-count="shares"]' });
  s('followers', 'Hide follower and view counts on profiles', { run: true, hide: THTAG('stat') });

  // ---------- Facebook (www.facebook.com, src/facebook.js). Generated class names: parts are tagged pv-tag,
  // feed posts pv-post (kinds: reels, pymk, ad, suggested, video) and button numbers pv-count by src/facebook.js.
  // Pages: home (/), login (a login wall: signed-out Home or a password prompt), reels (the Reels feed),
  // reel (one reel), search, other.
  const FBTAG = t => `[pv-tag="fb-${t}"]`;
  const FBPOST = k => `[role="main"] [pv-post~="${k}"]`;
  s = add('fbhome');
  s('feed', 'Replace the Home feed with a search box', { level: 2, run: true, scope: '[ytdc-page="home"]', hide: '[role="main"] > :not(.pv-home)' });
  s('stories', 'Hide Stories', { level: 2, run: true, hide: FBTAG('stories') });
  s('compose', 'Hide the post box at the top of the feed', { run: true, hide: FBTAG('compose') });
  s('pymk', 'Hide People you may know', { level: 2, run: true, hide: FBPOST('pymk') });
  s('reels', 'Hide the Reels row in the feed', { level: 2, run: true, hide: FBPOST('reels') });
  s('suggested', 'Hide posts from people, pages and groups you do not follow', { level: 2, run: true, hide: FBPOST('suggested') });
  s('sponsored', 'Hide sponsored posts (ads)', { level: 1, run: true, hide: FBPOST('ad') });
  s('videoPosts', 'Hide video posts in the feed', { run: true, hide: FBPOST('video') });
  s('rightColumn', 'Hide the right column (contacts and ads)', { level: 2, hide: '[role="complementary"]' });
  s = add('fbreels');
  s('block', 'Block the Reels feed (it opens Home; a reel someone sends you still opens)', { level: 2, run: true });
  s = add('fbmedia');
  s('autoplay', 'Stop videos playing on their own (they play when you click them)', { level: 2, run: true });
  s('grayMedia', 'Grey photos and videos', { css: `& [role="main"] :is(img, video){filter:grayscale(1)!important}` });
  s = add('fbposts');
  s('fromNames', 'Hide posts from these people, pages and groups', { text: true, run: true, placeholder: 'Name or page address, e.g. NASA',
    hide: '[role="main"] :is([pv-post]:has([pv-named]), [pv-named])' });
  s('react', 'Hide the Like (react) button', { hide: '[role="main"] [aria-posinset] [role="button"][aria-label^="React "]' });
  s('comment', 'Hide the Comment button', { hide: '[role="main"] [aria-posinset] [role="button"][aria-label^="Comment on "]' });
  s('share', 'Hide the Share button', { hide: '[role="main"] [aria-posinset] [role="button"][aria-label^="Share "]' });
  s = add('fbtop');
  s('friends', 'Hide Friends in the top bar', { run: true, hide: FBTAG('top-friends') });
  s('reels', 'Hide Reels and Video in the top bar', { level: 2, run: true, hide: FBTAG('top-reels') });
  s('groups', 'Hide Groups in the top bar', { run: true, hide: FBTAG('top-groups') });
  s('gaming', 'Hide Gaming in the top bar', { level: 2, run: true, hide: FBTAG('top-gaming') });
  s('messenger', 'Hide the Messenger button', { run: true, hide: FBTAG('top-messenger') });
  s('notifications', 'Hide the Notifications button', { run: true, hide: FBTAG('top-notifications') });
  s = add('fbnav');
  s('friends', 'Hide Friends', { run: true, hide: FBTAG('nav-friends') });
  s('memories', 'Hide Memories', { run: true, hide: FBTAG('nav-memories') });
  s('saved', 'Hide Saved', { run: true, hide: FBTAG('nav-saved') });
  s('groups', 'Hide Groups', { run: true, hide: FBTAG('nav-groups') });
  s('reels', 'Hide Reels and Video', { level: 2, run: true, hide: FBTAG('nav-reels') });
  s('marketplace', 'Hide Marketplace', { run: true, hide: FBTAG('nav-marketplace') });
  s('metaAi', 'Hide Meta AI', { level: 2, run: true, hide: FBTAG('nav-metaai') });
  s('shortcuts', 'Hide Your shortcuts', { run: true, hide: FBTAG('nav-shortcuts') });
  s('footer', 'Hide the Privacy, Terms and Advertising links', { level: 3, hide: '[role="navigation"][aria-label="Shortcuts"] footer[role="contentinfo"], [role="complementary"] footer[role="contentinfo"]' });
  s = add('fbmetrics');
  s('reactions', 'Hide reaction counts', { run: true, hide: '[pv-count="reactions"]' });
  s('comments', 'Hide comment counts', { run: true, hide: '[pv-count="comments"]' });
  s('shares', 'Hide share counts', { run: true, hide: '[pv-count="shares"]' });

  for (const e of ALL) e.site = siteOf(e.group);

  // One on/off switch per site, shown at the top of that site's tab.
  const SITES = [['youtube', 'YouTube'], ['spotify', 'Spotify'], ['x', 'X'], ['reddit', 'Reddit'], ['tiktok', 'TikTok'], ['rumble', 'Rumble'], ['instagram', 'Instagram'], ['threads', 'Threads'], ['facebook', 'Facebook']];
  s = add('sites');
  for (const [site, name] of SITES) s(site, `Turn Plainview on for ${name}`, { siteSwitch: site, def: true });

  // YouTube preset levels. Light: ads and promos. Recommended adds feeds, Shorts and end screens. Strict adds the rest.
  const LIGHT = ['global.ads', 'global.popups', 'home.adSlot', 'home.banners', 'cards.paid', 'video.paid', 'video.merch', 'video.belowAds',
    'video.relatedAds', 'search.adVideos', 'search.adSites', 'search.adProducts', 'video.noAutonext', 'player.endGrid', 'embed.endGrid', 'embed.pauseGrid'];
  const RECOMMENDED = ['global.shorts', 'home.feed', 'home.shortsShelf', 'home.shelves', 'shorts.redirect', 'sidebar.shorts', 'sidebar.explore',
    'sidebar.trending', 'video.relatedShorts', 'video.descShorts', 'search.extraShelves', 'search.relatedQueries', 'search.shorts', 'subs.shorts',
    'channel.tabShorts', 'channel.secShorts', 'channel.secForYou', 'player.moreVideos', 'embed.moreVideos', 'player.autoplay'];
  const STRICT = ["header.bell", "header.bellCount", "home.feed", "home.adSlot", "home.banners", "home.shortsShelf", "sidebar.shorts", "sidebar.explore", "sidebar.exploreHeading", "sidebar.trending", "sidebar.music", "sidebar.moviesTv", "sidebar.live", "sidebar.gaming", "sidebar.news", "sidebar.sports", "sidebar.learning", "sidebar.podcasts", "sidebar.more", "sidebar.ytMusic", "cards.noPreview", "cards.paid", "cards.badges", "cards.fundraiser", "cards.snippet", "video.ambient", "video.noAutonext", "video.descVideos", "video.descShorts", "video.paid", "video.health", "video.fundraiser", "video.fundBadge", "video.merch", "video.related", "video.teaser", "player.autoplay", "player.endCards", "player.endGrid", "player.moreVideos", "embed.pauseGrid", "embed.moreVideos", "embed.endCards", "embed.endGrid", "search.suggest", "search.playlists", "search.mixes", "search.extraShelves", "search.relatedQueries", "search.adVideos", "search.adSites", "search.adProducts", "shorts.redirect", "shorts.noScroll", "shorts.likeCount", "shorts.commentCount", "subs.shorts", "subs.watched", "video.comments"];
  for (const [ids, level] of [[STRICT, 3], [RECOMMENDED, 2], [LIGHT, 1]]) for (const id of ids) { const e = ALL.find(x => x.id === id); if (e) e.level = level; }

  for (const e of ALL) {
    e.type = e.options ? 'select' : e.text ? 'text' : 'bool';
    e.default = 'def' in e ? e.def : e.options ? e.options[0][0] : e.text ? '' : e.level ? e.level <= 2 : false;
    e.attr = 'ytdc-' + e.id.replace('.', '-').replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  }
  const BY_ID = Object.fromEntries(ALL.map(e => [e.id, e]));

  // Ids renamed in 1.6.0 (old -> new). Saved values move to the new id once, then the old key is dropped.
  const RENAMED = {"global.skipAds":"global.adSkip", "global.nativePlayer":"global.plainControls", "header.logoColor":"header.logoTint", "header.logoLink":"header.logoInert", "header.signIn":"header.loginBtn", "home.shortsRow":"home.shortsShelf", "sidebar.signIn":"sidebar.loginBox", "sidebar.yourChannel":"sidebar.myChannel", "sidebar.yourVideos":"sidebar.myVideos", "sidebar.watchLater":"sidebar.wl", "sidebar.browseChannels":"sidebar.browse", "sidebar.exploreTitle":"sidebar.exploreHeading", "sidebar.moreTitle":"sidebar.moreHeading", "sidebar.reportHistory":"sidebar.reports", "cards.fullTitle":"cards.untruncated", "cards.titleCase":"cards.capitals", "video.likeDislike":"video.thumbs", "video.adsUnder":"video.belowAds", "video.relatedPlaylists":"video.upNextMixes", "video.relatedWatched":"video.upNextSeen", "video.addComment":"video.commentBox", "video.commentLike":"video.commentUp", "video.commentDislike":"video.commentDown", "video.commentReply":"video.replyBtn", "video.commentHeart":"video.heart", "video.repliesCount":"video.replyToggle", "embed.topShadow":"embed.topFade", "embed.watchOn":"embed.ytLink", "search.forYou":"search.extraShelves", "search.alsoSearch":"search.relatedQueries", "channel.nameBadge":"channel.tick", "channel.playAll":"channel.playButtons", "you.watchLater":"you.wl", "you.accountAvatar":"you.myPicture", "you.viewChannel":"you.channelLink"};
  // Returns the values with renamed ids moved, and whether anything changed.
  function migrate(saved) {
    const v = { ...(saved || {}) }; let changed = false;
    for (const [from, to] of Object.entries(RENAMED)) if (from in v) { if (!(to in v)) v[to] = v[from]; delete v[from]; changed = true; }
    return { values: v, changed };
  }
  // Saved values from storage, migrated (and written back) if they use old ids.
  async function load() {
    const { values: saved } = await chrome.storage.local.get('values');
    const { values, changed } = migrate(saved);
    if (changed) await chrome.storage.local.set({ values });
    return saved ? values : undefined;
  }

  function defaults() {
    return Object.fromEntries(ALL.filter(e => !e.skipped).map(e => [e.id, e.default]));
  }

  // Values as a content script on `site` should see them: the master switch also covers the site switch.
  function effective(saved, site) {
    const v = { ...defaults(), ...(saved || {}) };
    if (v['sites.' + site] === false) v['global.enabled'] = false;
    return v;
  }

  // One stylesheet for every setting; each rule only applies while its attribute is on <html>.
  function buildCss(site = 'youtube') {
    const out = [];
    for (const e of ALL) {
      if (e.skipped || e.siteSwitch || e.site !== site) continue;
      const scope = e.scope || '';
      if (e.type === 'bool' || e.type === 'text') {
        const pre = `html[${e.attr}]${scope}`;
        if (e.hide) out.push(`${pre} :is(${e.hide}){display:none!important}`);
        if (e.css) out.push(e.css.replace(/&/g, pre));
      } else if (e.css) {
        for (const [v, rules] of Object.entries(e.css)) out.push(rules.replace(/&/g, `html[${e.attr}="${v}"]${scope}`));
      }
    }
    return out.join('\n');
  }

  globalThis.YTDC = { SITES, siteOf, GROUPS, ALL, BY_ID, RENAMED, migrate, load, defaults, effective, buildCss };
})();
