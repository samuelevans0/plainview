// X, Reddit, TikTok and Rumble checks, signed out against the live sites: each setting on its own hides its
// target and leaves it alone when off; the feed search box searches; no sideways scroll.
// Usage: node run-sites.js tiktok|rumble|x|reddit|spotify|instagram|threads|facebook   (HEADED=1 for sites that block headless browsers)
const fs = require('fs');
const path = require('path');
const { Y, baseline, launch } = require('./lib');

const site = process.argv[2];
const SITES = {
  tiktok: {
    base: 'https://www.tiktok.com', ready: ':is(main, div)[id^="main-content-"]',
    targets: {
      'ttfeed.foryou': ['/foryou', ':is(main, div)[id^="main-content-"]'],
      'ttfeed.explore': ['/explore', ':is(main, div)[id^="main-content-"]'],
      'ttnav.explore': ['/foryou', 'a[data-e2e="nav-explore"]'],
      'ttnav.live': ['/foryou', 'a[data-e2e="nav-live"]'],
      'ttnav.shop': ['/foryou', 'a[data-e2e="nav-shop"]'],
      'ttnav.drama': ['/foryou', 'a[data-e2e="nav-short-drama"]'],
      'ttnav.following': ['/foryou', 'a[data-e2e="nav-following"]'],
      'ttmetrics.likes': ['/foryou', '[data-e2e="like-count"]'],
      'ttmetrics.comments': ['/foryou', '[data-e2e="comment-count"]'],
      'ttmetrics.saves': ['/foryou', '[data-e2e="favorite-count"], [data-e2e="undefined-count"]'],
      'ttmetrics.shares': ['/foryou', '[data-e2e="share-count"]'],
      // Signed in (PC profile) from here on.
      'ttnav.friends': ['/foryou', 'a[data-e2e="nav-friends"]'],
      'ttnav.messages': ['/foryou', '[data-e2e="nav-messages"]'],
      'ttnav.activity': ['/foryou', '[data-e2e="nav-activity"]'],
      'ttnav.upload': ['/foryou', 'a[data-e2e="nav-upload"]'],
      'ttnav.profile': ['/foryou', 'a[data-e2e="nav-profile"]'],
      'ttnav.more': ['/foryou', '[data-e2e="nav-more-menu"]'],
      'ttnav.accounts': ['/foryou', '[data-e2e="following-accounts"]'],
      'ttnav.coins': ['/foryou', '[data-e2e="side-nav-utilities"]'],
      'ttnav.footer': ['/foryou', '[data-e2e="copyright"]'],
      'ttvideo.save': ['/foryou', '[data-e2e="favorite-icon"]'],
      'ttvideo.share': ['/foryou', '[data-e2e="share-icon"]'],
      'ttvideo.arrows': ['/foryou', '[data-e2e="anchoring-scroll-controls"]'],
      'ttvideo.comments': ['/foryou', '[data-e2e="comment-icon"]'],
      'ttpages.chips': ['/explore', '[data-e2e="explore-category-chip"]'],
      'ttpages.liked': ['/@nasa', '[data-e2e="liked-tab"]'],
      'ttpages.reposts': ['/@nasa', '[data-e2e="repost-tab"]'],
      'ttpages.suggested': ['/@nasa', '[data-e2e="show-suggested-accounts"]'],
      'ttmetrics.followers': ['/@nasa', '[data-e2e="followers-count"]'],
      'ttmetrics.following': ['/@nasa', '[data-e2e="following-count"]'],
      'ttmetrics.profileLikes': ['/@nasa', '[data-e2e="likes-count"]'],
    },
    grey: { 'ttvideo.grayVideo': ['/foryou', 'video'] },
    feed: { id: 'ttfeed.foryou', path: '/foryou', expect: /\/search\?q=lofi/ }
  },
  // Signed in only, on the PC profile. run-spotify.js covers the Home search flow with a stand-in page.
  spotify: {
    base: 'https://open.spotify.com', ready: '[data-testid="global-nav-bar"]',
    targets: {
      'spother.upsell': ['/', '[data-testid="upgrade-button"]'],
      'spother.install': ['/', '[data-testid="global-nav-bar"] a[href="/download"]'],
      'spother.whatsNew': ['/', ':is([data-testid="whats-new-button"], [data-testid="whats-new-feed-button"], [aria-label="What\'s New" i])'],
      'spother.friends': ['/', ':is([data-testid="friend-activity-button"], [aria-label="Friend Activity" i])'],
      'spother.browse': ['/', '[data-testid="global-nav-bar"] [data-testid="browse-button"]'],
      'spother.footer': ['/', ':is([data-testid="footer-div"], [data-testid="left-sidebar-footer"])'],
      'spplayer.connect': ['/', '[data-testid="now-playing-bar"] button[aria-label="Connect to a device"]'],
      'spplayer.fullscreen': ['/', '[data-testid="now-playing-bar"] [data-testid="fullscreen-mode-button"]'],
      'spplayer.queue': ['/', '[data-testid="now-playing-bar"] [data-testid="control-button-queue"]'],
      'spartist.pick': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="pick"]'],
      'spartist.featuring': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="featuring"]'],
      'spartist.discovered': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="discovered"]'],
      'spartist.fansLike': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="fanslike"]'],
      'spartist.appearsOn': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="appearson"]'],
      'spartist.playlists': ['/artist/4gzpq5DPGxSnKTe4SA8HAU', '[pv-tag="artistplaylists"]'],
      'spartist.moreBy': ['/album/4aawyAB9vmqN3uQ7FjRGTy', '[pv-tag="moreby"]'],
      'spplayer.download': ['/album/4aawyAB9vmqN3uQ7FjRGTy', 'main button[aria-label="Download" i]'],
      'spartist.similarShows': ['/show/4rOoJ6Egrf8K2IrywzwOMk', '[pv-tag="similar"]'],
      'spartist.ratings': ['/show/4rOoJ6Egrf8K2IrywzwOMk', 'main :is(button, a, div)[aria-label*="stars," i]']
    },
    titled: { id: 'spother.titled', path: '/', value: 'Getting started', sel: 'section h2', heading: true },
    grey: { 'spother.grayArt': ['/album/4aawyAB9vmqN3uQ7FjRGTy', 'main img'] }
  },
  // Signed in only (PROFILE=path to a signed-in test profile); signed out X shows a login wall.
  x: {
    base: 'https://x.com', ready: '[data-testid="primaryColumn"]',
    targets: {
      'xhome.feed': ['/home', '[data-testid="primaryColumn"] section[role="region"]'],
      'xhome.forYouTab': ['/home', '[data-testid="primaryColumn"] [role="presentation"][pv-tag="foryou"]'],
      'xhome.manageTabs': ['/home', '[aria-label="Manage timelines"]'],
      'xhome.compose': ['/home', '[data-testid="tweetTextarea_0_label"]'],
      'xcompose.grokImage': ['/home', '[data-testid="grokImgGen"]'],
      'xcompose.gif': ['/home', '[data-testid="gifSearchButton"]'],
      'xcompose.poll': ['/home', '[data-testid="createPollButton"]'],
      'xcompose.emoji': ['/home', '[data-testid="toolBar"] [aria-label="Add emoji"]'],
      'xcompose.schedule': ['/home', '[data-testid="scheduleOption"]'],
      'xcompose.location': ['/home', '[data-testid="geoButton"]'],
      'xcompose.disclosure': ['/home', '[data-testid="contentDisclosureButton"]'],
      'xside.news': ['/home', '[data-testid="news_sidebar"]'],
      'xside.trending': ['/home', '[data-testid="sidebarColumn"] [data-testid="trend"]'],
      'xside.whoToFollow': ['/home', '[data-testid="sidebarColumn"] [data-testid="UserCell"]'],
      'xside.premium': ['/home', '[data-testid="sidebarColumn"] [data-testid="grokBotOfferDismiss"]'],
      'xside.search': ['/home', '[data-testid="SearchBox_Search_Input"]'],
      'xnav.explore': ['/home', 'header nav a[href="/explore"]'],
      'xnav.notifications': ['/home', 'header nav a[href="/notifications"]'],
      'xnav.messages': ['/home', 'header nav :is(a[href="/messages"], a[href^="/i/chat"])'],
      'xnav.calls': ['/home', 'header nav a[href="/i/calls"]'],
      'xnav.grok': ['/home', 'header nav a[href="/i/grok"]'],
      'xnav.money': ['/home', 'header nav a[href="/i/money"]'],
      'xnav.history': ['/home', 'header nav a[href="/i/history"]'],
      'xnav.premium': ['/home', 'header nav a[href^="/i/premium"]'],
      'xnav.postButton': ['/home', '[data-testid="SideNav_NewTweet_Button"]'],
      'xnav.grokButton': ['/home', '[data-testid="GrokDrawer"]'],
      'xnav.chatButton': ['/home', '[data-testid="chat-drawer-root"]'],
      'xposts.grok': ['/NASA', '[data-testid="tweet"] [aria-label="Grok actions"]'],
      'xposts.bookmark': ['/NASA', '[data-testid="tweet"] [data-testid="bookmark"]'],
      'xposts.share': ['/NASA', '[data-testid="tweet"] [aria-label="Share post"]'],
      'xposts.analytics': ['/NASA', '[data-testid="tweet"] a[href$="/analytics"]'],
      'xposts.avatars': ['/NASA', '[data-testid="tweet"] [data-testid="Tweet-User-Avatar"]'],
      'xmetrics.replies': ['/NASA', '[data-testid="reply"] [data-testid="app-text-transition-container"]'],
      'xmetrics.likes': ['/NASA', '[data-testid="like"] [data-testid="app-text-transition-container"]'],
      'xmetrics.views': ['/NASA', '[data-testid="tweet"] a[href$="/analytics"] [data-testid="app-text-transition-container"]'],
      'xmetrics.follows': ['/NASA', 'a[href$="/verified_followers"], a[href$="/following"]:not([role="tab"])'],
      'xprofile.followersYouKnow': ['/NASA', 'a[href$="/followers_you_follow"]'],
      'xprofile.details': ['/NASA', '[data-testid="UserJoinDate"]'],
      'xprofile.replies': ['/NASA', 'a[role="tab"][href$="/with_replies"]'],
      'xprofile.media': ['/NASA', 'a[role="tab"][href$="/media"]'],
      'xexplore.forYou': ['/explore', 'a[role="tab"][href="/explore/tabs/for_you"]'],
      'xexplore.trending': ['/explore', 'a[role="tab"][href="/explore/tabs/trending"]'],
      'xexplore.news': ['/explore', 'a[role="tab"][href="/explore/tabs/news"]'],
      'xexplore.sports': ['/explore', 'a[role="tab"][href="/explore/tabs/sports"]'],
      'xexplore.entertainment': ['/explore', 'a[role="tab"][href="/explore/tabs/entertainment"]']
    },
    titled: { id: 'xhome.titled', path: '/home', value: "Today's News", sel: '[data-testid="news_sidebar"]' },
    grey: {
      'xposts.grayMedia': ['/NASA', '[data-testid="tweet"] [data-testid="tweetPhoto"] img'],
      'xposts.avatarsGray': ['/NASA', '[data-testid="Tweet-User-Avatar"]']
    }
  },
  reddit: {
    base: 'https://www.reddit.com', ready: 'shreddit-post',
    targets: {
      // The test account's left menu has no Popular link (none in any shadow root either), so rdnav.popular has no target.
      'rdnav.recent': ['/', 'recent-posts'],
      'rdnav.chat': ['/', '#header-action-item-chat-button'],
      'rdnav.create': ['/', '#create-post'],
      'rdnav.inbox': ['/', '#notifications-inbox-button'],
      'rdfeed.tabs': ['/', '#feed-tab-group'],
      'rdposts.join': ['/', 'shreddit-post shreddit-join-button'],
      'rdposts.status': ['/', 'shreddit-post [data-testid="community-status-trigger"]'],
      'rdposts.counts': ['/', 'shreddit-post >>> [data-testid="action-row"] faceplate-number'],
      'rdposts.share': ['/', 'shreddit-post >>> shreddit-post-share-button'],
      'rdposts.repost': ['/', 'shreddit-post > [slot="repost-button"] button']
    },
    titled: { id: 'rdposts.fromCommunities', path: '/r/AskReddit/', value: 'AskReddit', sel: 'shreddit-post' },
    grey: { 'rdposts.grayMedia': ['/', 'shreddit-post img'] }
  },
  rumble: {
    base: 'https://rumble.com', ready: 'rum-page-content, .main-content',
    targets: {
      // My Feed first: Rumble's Home often shows a Cloudflare check, and the video page link is read here too.
      'rbfeed.following': ['/subscriptions', 'rum-following-carousel'],
      'rbfeed.filters': ['/subscriptions', 'a[href="/subscriptions/reposts"]'],
      'rbnav.you': ['/subscriptions', 'a.rum-page-nav__heading[href="/my-library"]'],
      'rbnav.following': ['/subscriptions', 'a.rum-page-nav__heading[href="/followed-channels"]'],
      'rbvideo.related': ['VIDEO', 'aside.media-page-related-media-desktop-sidebar'],
      'rbvideo.comments': ['VIDEO', '.media-page-comments-container'],
      'rbmetrics.views': ['VIDEO', '.media-description-info-views'],
      'rbmetrics.followers': ['VIDEO', '.media-heading-num-followers'],
      'rbhome.feed': ['/', 'rum-home-page-provider'],
      'rbhome.shorts': ['/', '[data-kind="shorts"]'],
      'rbhome.live': ['/', '[data-kind="categories"]'],
      'rbhome.banners': ['/', '[data-kind="banner"], [data-kind="ad_block"]'],
      'rbnav.shorts': ['/', 'a.rum-page-nav__item[title="Shorts"]'],
      // Live sits in the collapsed part of the menu at desktop width, so rbnav.live has no visible target here.
      'rbnav.premium': ['/subscriptions', '.news_notification, rum-unified-payment-form-trigger']

    },
    titled: { id: 'rbfeed.channels', path: '/subscriptions', value: 'Dr Disrespect', sel: 'rum-card-video' },
    grey: { 'rbvideo.grayMedia': ['/subscriptions', 'rum-card-video img'] },
    feed: { id: 'rbhome.feed', path: '/', expect: /\/search\/all\?q=lofi/ }
  },
  // Signed in only, on the PC profile (Instagram and Threads show login walls signed out). Tags come from
  // src/instagram.js and src/threads.js, so most targets are the tagged parts.
  instagram: {
    base: 'https://www.instagram.com', ready: 'main[role="main"]',
    targets: {
      'ighome.feed': ['/', 'main article'],
      'ighome.stories': ['/', '[pv-tag="ig-stories"]'],
      'ighome.suggested': ['/', '[pv-tag="ig-suggested"]'],
      'ighome.suggestedPosts': ['/', 'main article[pv-post="suggested"]'],
      'ighome.sponsored': ['/', 'main article[pv-post="ad"]'],
      'ighome.videoPosts': ['/', 'main article[pv-post="video"]'],
      'ighome.footer': ['/', 'main nav:has(> ul > li > a)'],
      'ighome.notifPrompt': ['/', '[pv-tag="ig-notifprompt"]'],
      'igposts.repost': ['/', 'main [role="button"]:has(> svg[aria-label="Repost"])'],
      'igposts.share': ['/', 'main [role="button"]:has(> svg[aria-label="Share"])'],
      'igposts.save': ['/', 'main [role="button"]:has(> [role="button"] > div > svg:is([aria-label="Save"], [aria-label="Remove"]))'],
      'ignav.reels': ['/', '[pv-tag="ig-nav-reels"]'],
      'ignav.search': ['/', '[pv-tag="ig-nav-search"]'],
      'ignav.messages': ['/', '[pv-tag="ig-nav-messages"]'],
      'ignav.notifications': ['/', '[pv-tag="ig-nav-notifications"]'],
      'ignav.create': ['/', '[pv-tag="ig-nav-create"]'],
      'ignav.dashboard': ['/', '[pv-tag="ig-nav-dashboard"]'],
      'ignav.meta': ['/', '[pv-tag="ig-nav-meta"]'],
      'ignav.messagesButton': ['/', 'div[role="button"]:has(svg[aria-label="Messages"]):not(nav *, main *)'],
      'igmetrics.likes': ['/', '[pv-tag="ig-likedby"]'],
      'igreels.explore': ['/explore/', '[pv-tag="ig-explore-grid"]'],
      'igreels.audio': ['/reels/', '[pv-tag="ig-audio"]'],
      'igmetrics.comments': ['/reels/', 'main [pv-count="comments"]'],
      'igmetrics.reposts': ['/reels/', 'main [pv-count="reposts"]'],
      'igmetrics.shares': ['/reels/', 'main [pv-count="shares"]'],
      'igprofile.similar': ['/natgeo/', 'main header [role="button"]:has(svg[aria-label="Similar accounts"])'],
      'igprofile.mutual': ['/natgeo/', '[pv-tag="ig-mutual"]'],
      'igprofile.reels': ['/natgeo/', '[pv-tag="ig-tab-reels"]'],
      'igprofile.reposts': ['/natgeo/', '[pv-tag="ig-tab-reposts"]'],
      'igprofile.tagged': ['/natgeo/', '[pv-tag="ig-tab-tagged"]'],
      'igmetrics.profile': ['/natgeo/', '[pv-tag="ig-stat"]']
    },
    grey: { 'igmedia.grayMedia': ['/natgeo/', 'main a[href*="/p/"] img'], 'igmedia.avatarsGray': ['/', 'img[alt*="profile picture" i]'] },
    redirects: { 'igreels.block': ['/reels/', /instagram\.com\/$/], 'ighome.following': ['/', /variant=following/] },
    autoplay: { id: 'igmedia.autoplay', path: '/reels/' },
    feed: { id: 'ighome.feed', path: '/', also: { 'ighome.notifPrompt': true }, expect: /\/explore\/search\/keyword\/\?q=lofi/ }
  },
  threads: {
    base: 'https://www.threads.com', ready: '[role="region"][aria-label="Column body"]',
    targets: {
      'thhome.feed': ['/', '[role="region"][aria-label="Column body"]'],
      'thhome.compose': ['/', '[pv-tag="th-compose"]'],
      'thhome.ghost': ['/', '[pv-tag="th-ghost"]'],
      'thhome.addColumn': ['/', '[pv-tag="th-addcolumn"]'],
      'thside.trending': ['/', '[pv-tag="th-trending"]'],
      'thside.follow': ['/', '[pv-tag="th-follow"]'],
      'thnav.search': ['/', '[pv-tag="th-nav-search"]'],
      'thnav.activity': ['/', '[pv-tag="th-nav-activity"]'],
      'thnav.insights': ['/', '[pv-tag="th-nav-insights"]'],
      'thnav.topics': ['/', '[pv-tag="th-nav-topics"]'],
      'thnav.editFeeds': ['/', '[pv-tag="th-nav-editfeeds"]'],
      'thnav.following': ['/', '[pv-tag="th-nav-following"]'],
      'thnav.saved': ['/', '[pv-tag="th-nav-saved"]'],
      'thnav.liked': ['/', '[pv-tag="th-nav-liked"]'],
      'thnav.newThread': ['/', '[pv-tag="th-nav-new"]'],
      'thposts.repost': ['/', '[pv-tag="th-repost"]'],
      'thposts.share': ['/', '[pv-tag="th-share"]'],
      'thmetrics.likes': ['/', '[pv-count="likes"]'],
      'thmetrics.replies': ['/', '[pv-count="replies"]'],
      'thmetrics.reposts': ['/', '[pv-count="reposts"]'],
      'thmetrics.shares': ['/', '[pv-count="shares"]'],
      'thsearch.trending': ['/search', '[pv-tag="th-trending"]'],
      'thsearch.follow': ['/search', '[pv-tag="th-follow"]'],
      'thsearch.topics': ['/search', '[pv-tag="th-topics"]'],
      'thsearch.communities': ['/search', '[pv-tag="th-communities"]'],
      'thside.footer': ['/@zuck', 'footer:has(a[href*="help.instagram.com"])'],
      'thposts.topicTags': ['/@zuck', '[pv-tag="th-topictag"]'],
      'thprofile.replies': ['/@zuck', '[pv-tag="th-tab-replies"]'],
      'thprofile.media': ['/@zuck', '[pv-tag="th-tab-media"]'],
      'thprofile.reposts': ['/@zuck', '[pv-tag="th-tab-reposts"]'],
      'thprofile.fediverse': ['/@zuck', '[pv-tag="th-fediverse"]'],
      'thprofile.instagram': ['/@zuck', '[pv-tag="th-instagram"]'],
      'thprofile.searchFrom': ['/@zuck', '[pv-tag="th-searchfrom"]'],
      'thmetrics.followers': ['/@zuck', '[pv-tag="th-stat"]']
    },
    grey: { 'thposts.grayMedia': ['/@zuck', '[role="region"] :is(video, img:not([alt*="profile picture" i]))'], 'thposts.avatarsGray': ['/', 'img[alt*="profile picture" i]'] },
    redirects: { 'thhome.following': ['/', /threads\.com\/following/] },
    autoplay: { id: 'thposts.autoplay', path: '/@zuck/media', kick: true },
    feed: { id: 'thhome.feed', path: '/', expect: /\/search\?q=lofi/ }
  },
  // Facebook: read-only on a real account. Loads, scrolls and Plainview switches only; the feed search request
  // is caught and aborted. Names list tested on a public page (NASA) so no person's name is stored.
  facebook: {
    base: 'https://www.facebook.com', ready: '[role="main"]',
    targets: {
      'fbhome.feed': ['/', '[role="main"] [aria-posinset]'],
      'fbhome.stories': ['/', '[pv-tag="fb-stories"]'],
      'fbhome.compose': ['/', '[pv-tag="fb-compose"]'],
      'fbhome.pymk': ['/', '[role="main"] [pv-post~="pymk"]'],
      'fbhome.reels': ['/', '[role="main"] [pv-post~="reels"]'],
      'fbhome.suggested': ['/', '[role="main"] [pv-post~="suggested"]'],
      'fbhome.videoPosts': ['/', '[role="main"] [pv-post~="video"]'],
      'fbhome.rightColumn': ['/', '[role="complementary"]'],
      'fbposts.react': ['/', '[role="main"] [aria-posinset] [role="button"][aria-label^="React "]'],
      'fbposts.comment': ['/', '[role="main"] [aria-posinset] [role="button"][aria-label^="Comment on "]'],
      'fbposts.share': ['/', '[role="main"] [aria-posinset] [role="button"][aria-label^="Share "]'],
      'fbtop.friends': ['/', '[pv-tag="fb-top-friends"]'],
      'fbtop.reels': ['/', '[pv-tag="fb-top-reels"]'],
      'fbtop.groups': ['/', '[pv-tag="fb-top-groups"]'],
      'fbtop.gaming': ['/', '[pv-tag="fb-top-gaming"]'],
      'fbtop.messenger': ['/', '[pv-tag="fb-top-messenger"]'],
      'fbtop.notifications': ['/', '[pv-tag="fb-top-notifications"]'],
      'fbnav.friends': ['/', '[pv-tag="fb-nav-friends"]'],
      'fbnav.memories': ['/', '[pv-tag="fb-nav-memories"]'],
      'fbnav.saved': ['/', '[pv-tag="fb-nav-saved"]'],
      'fbnav.groups': ['/', '[pv-tag="fb-nav-groups"]'],
      'fbnav.reels': ['/', '[pv-tag="fb-nav-reels"]'],
      'fbnav.marketplace': ['/', '[pv-tag="fb-nav-marketplace"]'],
      'fbnav.metaAi': ['/', '[pv-tag="fb-nav-metaai"]'],
      'fbnav.shortcuts': ['/', '[pv-tag="fb-nav-shortcuts"]'],
      'fbnav.footer': ['/', '[role="navigation"][aria-label="Shortcuts"] footer[role="contentinfo"]'],
      'fbmetrics.reactions': ['/NASA', '[pv-count="reactions"]'],
      'fbmetrics.comments': ['/NASA', '[pv-count="comments"]'],
      'fbmetrics.shares': ['/NASA', '[pv-count="shares"]']
    },
    titled: { id: 'fbposts.fromNames', path: '/NASA', value: 'NASA', sel: '[role="main"] [aria-posinset]' },
    grey: { 'fbmedia.grayMedia': ['/NASA', '[role="main"] [aria-posinset] img'] },
    redirects: { 'fbreels.block': ['/reel/', /facebook\.com\/$/] },
    autoplay: { id: 'fbmedia.autoplay', path: '/', scroll: 3, kick: true },
    feed: { id: 'fbhome.feed', path: '/', expect: /\/search\/top\/\?q=lofi/ }
  }
};
const S = SITES[site];
if (!S) { console.log('Usage: node run-sites.js ' + Object.keys(SITES).join('|')); process.exit(2); }

const OUT = path.join(__dirname, 'out');
const results = [];
const check = (name, ok, evidence) => { results.push({ name, status: ok ? 'verified' : 'failed', evidence }); console.log(ok ? 'PASS' : 'FAIL', name, '-', evidence); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { ctx, setValues } = await launch({ profile: process.env.PROFILE || 'profile-' + site });
  const page = await ctx.newPage();
  let video = null;
  const go = async p => {
    if (p === 'VIDEO') {
      if (!video) throw new Error('No video link on the page before (bot check?): ' + await page.title());
      p = video;
    }
    await page.goto(S.base + p, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector(S.ready, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(4000);
  };
  // 'host >>> inner' looks for inner inside each host's shadow root.
  const shown = sel => page.evaluate(s => {
    const [host, inner] = s.split(' >>> ');
    const els = inner ? [...document.querySelectorAll(host)].flatMap(h => [...(h.shadowRoot?.querySelectorAll(inner) || [])]) : [...document.querySelectorAll(s)];
    return els.some(e => e.getBoundingClientRect().height > 0);
  }, sel);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // One load per page (settings apply live), so bot checks see as few page loads as possible. The feed
  // search is checked on the feed page while it is loaded; its results request is caught and not loaded.
  const v = baseline();
  const f = S.feed;
  const pages = [...new Set([...Object.values(S.targets).map(([p]) => p), S.titled?.path, ...Object.values(S.grey || {}).map(([p]) => p)].filter(Boolean))];
  for (const p of pages) {
    await setValues(v); await go(p);
    for (const [id, [tp, sel]] of Object.entries(S.targets)) {
      if (tp !== p) continue;
      await setValues(v); await page.waitForTimeout(600);
      await page.waitForSelector(sel, { state: 'visible', timeout: 10000 }).catch(() => {});
      const before = await shown(sel);
      await setValues({ ...v, [id]: true }); await page.waitForTimeout(1000);
      const after = await shown(sel);
      await setValues(v); await page.waitForTimeout(600);
      const restored = await shown(sel);
      check(Y.BY_ID[id].label, before && !after && restored, `${p}: target visible off=${before}, on=${after}, off again=${restored}, overflow ${await overflow()}px`);
    }
    // Rumble's video page is found from a link on Home, read before the search below leaves the page.
    // Prefer a finished, free video: upcoming and live streams have a chat panel instead of related videos and no view count.
    video ||= await page.evaluate(() => [...document.querySelectorAll('rum-card-video[url]:not([duration="0"]):not([hints*="scheduled"]):not([hints*="live"]):not([hints*="premium"])')].map(c => new URL(c.getAttribute('url'), location.href).pathname)[0]);
    video ||= await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => new URL(a.href)).filter(u => u.host === location.host && /^\/v[^/]*\.html$/.test(u.pathname)).map(u => u.pathname)[0]);
    if (S.titled?.path === p) {
      const t = S.titled;
      const shownT = s => t.heading ? page.evaluate(([s, v]) => [...document.querySelectorAll(s)].some(h => h.textContent.trim() === v && h.getBoundingClientRect().height > 0), [s, t.value]) : shown(s);
      await setValues(v); await page.waitForTimeout(800);
      const before = await shownT(t.sel);
      await setValues({ ...v, [t.id]: t.value }); await page.waitForTimeout(1200);
      const after = await shownT(t.sel);
      await setValues(v); await page.waitForTimeout(1200);
      const back = await shownT(t.sel);
      check(`Titled list hides "${t.value}" and brings it back`, before && !after && back, `${p}: off=${before}, on=${after}, cleared=${back}`);
    }
    for (const [id, [gp, sel]] of Object.entries(S.grey || {})) {
      if (gp !== p) continue;
      const grey = () => page.evaluate(s => { const e = document.querySelector(s); return e ? getComputedStyle(e).filter : 'missing'; }, sel);
      await setValues(v); await page.waitForTimeout(600);
      const before = await grey();
      await setValues({ ...v, [id]: true }); await page.waitForTimeout(800);
      const after = await grey();
      await setValues(v); await page.waitForTimeout(600);
      const back = await grey();
      check(Y.BY_ID[id].label, before === 'none' && /grayscale\(1\)/.test(after) && back === 'none', `${p}: filter off=${before}, on=${after}, off again=${back}`);
    }
    if (f && p === f.path) await (await feedSearch())();
  }

  async function feedSearch() {
    await setValues({ ...v, ...f.also, [f.id]: true }); await page.waitForTimeout(1500);
    const mode = await page.evaluate(() => document.documentElement.getAttribute('pv-search'));
    const box = await page.evaluate(() => {
      const el = document.documentElement.getAttribute('pv-search') === 'pin' ? document.querySelector('[pv-pin]') : document.querySelector('.pv-own');
      const r = el?.getBoundingClientRect(); return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width) } : null;
    });
    check('Feed search box sits in the middle', !!box && box.w > 200 && Math.abs(box.x - 700) < 250 && box.y > 150, `mode ${mode}, box ${JSON.stringify(box)}`);
    const playing = await page.evaluate(() => [...document.querySelectorAll('video')].filter(v => !v.paused).length);
    check('No video plays behind the hidden feed', playing === 0, `${playing} playing`);
    await page.screenshot({ path: path.join(OUT, `${site}-feed-search.png`) });

    // Off for the site: the feed comes back and the box goes, live.
    await setValues({ ...v, ...f.also, [f.id]: true, ["sites." + site]: false }); await page.waitForTimeout(1500);
    check('Site switch off leaves the feed alone', await shown(S.targets[f.id][1]) && !(await page.evaluate(() => document.documentElement.hasAttribute('pv-search'))), 'feed visible, no search box');
    await setValues({ ...v, ...f.also, [f.id]: true }); await page.waitForTimeout(1500);

    // Typing and Enter. The results request is caught and aborted, so it costs no extra page load.
    return async () => {
      const input = (await page.evaluate(() => document.documentElement.getAttribute('pv-search'))) === 'pin' ? '[pv-pin] input' : '.pv-own input';
      await page.route(u => f.expect.test(u.href), r => r.abort());
      const req = page.waitForRequest(r => f.expect.test(r.url()) && r.isNavigationRequest(), { timeout: 10000 }).catch(() => null);
      // Signed out, TikTok puts a login and birthday gate over the page and makes it inert, so a click cannot
      // reach the box; then the query is typed and submitted from inside the page instead.
      const gated = await page.evaluate(s => !!document.querySelector(s)?.closest('[inert]'), input);
      let how = 'typed and Enter';
      if (gated) {
        how = 'submitted in-page (page inert behind the signed-out gate)';
        await page.evaluate(s => { const i = document.querySelector(s); i.value = 'lofi'; i.form.requestSubmit(); }, input);
      } else {
        await page.click(input).catch(() => {});
        await page.fill(input, 'lofi'); await page.keyboard.press('Enter');
      }
      const r = await req;
      check('The feed search box opens results', !!r, `${how}: ${r ? r.url() : 'no results request'}`);
      await page.waitForURL(/^chrome-error:/, { timeout: 5000 }).catch(() => {});
      await page.unrouteAll();
    };
  }

  // Settings that change the page: each on its own, from a fresh load.
  for (const [id, [p, re]] of Object.entries(S.redirects || {})) {
    await setValues({ ...v, [id]: true }); await go(p); await page.waitForTimeout(2000);
    const on = page.url();
    await setValues(v); await go(p);
    const off = page.url();
    check(Y.BY_ID[id].label, re.test(on) && !re.test(off), `${p}: on -> ${on}, off -> ${off}`);
  }
  if (S.autoplay) {
    const a = S.autoplay;
    // scroll: feeds that only start a video once it scrolls into view.
    const playing = async () => {
      await page.waitForTimeout(3000);
      for (let i = 0; i < (a.scroll || 0); i++) { await page.mouse.wheel(0, 900); await page.waitForTimeout(1500); }
      // kick: start each video from script, as a feed's own autoplay does, when the feed has none in view.
      if (a.kick) await page.evaluate(() => { for (const x of document.querySelectorAll('video')) { x.muted = true; x.play().catch(() => {}); } });
      await page.waitForTimeout(1000);
      return page.evaluate(() => [...document.querySelectorAll('video')].filter(x => !x.paused).length);
    };
    await setValues(v); await go(a.path);
    const off = await playing();
    await setValues({ ...v, [a.id]: true }); await go(a.path);
    const on = await playing();
    await setValues(v);
    check(Y.BY_ID[a.id].label, off > 0 && on === 0, `${a.path}: playing off=${off}, on=${on}`);
  }

  fs.writeFileSync(path.join(OUT, `${site}.json`), JSON.stringify(results, null, 2));
  const failed = results.filter(r => r.status === 'failed').length;
  console.log(`${results.length - failed}/${results.length} passed`);
  await ctx.close();
  process.exit(failed ? 1 : 0);
})();
