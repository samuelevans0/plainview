// Builds docs/CHECKLIST.md from the result files in test/out, plus test/signed-out-baseline.json:
// the signed-out run-css passes (id -> page) kept from before the CSS results came from the signed-in PC profile.
// Usage: node make-checklist.js
const fs = require('fs');
const path = require('path');
require('../src/settings.js');
const Y = globalThis.YTDC;
const out = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'out', f), 'utf8'));
const css = out('css-results.json'), beh = out('behaviour-results.json'), opts = out('options-results.json');
const signedOut = JSON.parse(fs.readFileSync(path.join(__dirname, 'signed-out-baseline.json'), 'utf8'));
const SITE_NAMES = { youtube: 'YouTube', spotify: 'Spotify', x: 'X', reddit: 'Reddit', tiktok: 'TikTok', rumble: 'Rumble', instagram: 'Instagram', threads: 'Threads', facebook: 'Facebook' };

// Why a setting could not be seen, and how to check it in your own browser.
const SIGNED_IN = 'Not found signed out or on the signed-in test account (watch history off). Check: open the page signed in, toggle the setting, the item disappears and comes back.';
const NOTES = {
  'global.adSkip': 'Ads were too inconsistent to catch in tests (one run: a 54s ad played with skipping off, no ad seen in 4 loads with it on). Check: play a few videos; ads should skip or fast-forward.',
  'header.create': 'Only shown when signed in. Hidden by its label or, as a fallback, by its visible text; both were checked with a stand-in button in the live top bar. Check: the Create button is gone when signed in.',
  'header.voice': 'Check: the mic beside the search box is gone.',
  'header.country': 'The country code only shows in some regions. Check: if you see a small code beside the logo, toggle the setting.',
  'home.banners': 'Promo banners appear only occasionally. Check when one shows on Home.',
  'home.mixes': 'Signed-out Home has no feed. Check on your Home feed: Mix cards disappear.',
  'home.watched': 'Needs watch history. Check on your Home feed: cards with a red progress bar disappear.',
  'home.explore': 'Signed-out Home has no feed or explore row. Check on your Home feed.',
  'sidebar.trending': 'Not in the signed-out sidebar. Check in the expanded left sidebar, Explore section.',
  'sidebar.news': 'Not in the signed-out sidebar. Check in the expanded left sidebar, Explore section.',
  'sidebar.sports': 'Not in the signed-out sidebar. Check in the expanded left sidebar, Explore section.',
  'sidebar.learning': 'Not in the signed-out sidebar. Check in the expanded left sidebar, Explore section.',
  'sidebar.settings': 'Not in the signed-out sidebar. Check near the bottom of the expanded left sidebar.',
  'sidebar.help': 'Not in the signed-out sidebar. Check near the bottom of the expanded left sidebar.',
  'sidebar.feedback': 'Not in the signed-out sidebar. Check near the bottom of the expanded left sidebar.',
  'sidebar.expandYou': SIGNED_IN.replace('the item disappears and comes back', 'the You section opens fully without clicking Show more'),
  'sidebar.expandSubs': SIGNED_IN.replace('the item disappears and comes back', 'the subscriptions list opens fully without clicking Show more'),
  'cards.noPreview': 'Hover previews never played in headless tests. Check: hover a thumbnail on Home; no preview plays.',
  'cards.paid': 'Needs a video with a paid promotion label. Check when you see "Includes paid promotion" on a card.',
  'cards.fundraiser': 'Needs a fundraiser video. Check when one appears.',
  'video.superTitle': 'Needs a video with hashtags or a location above the title. Check on such a video.',
  'video.join': 'Needs a channel with memberships while signed in. Check: the Join button goes away.',
  'video.download': SIGNED_IN, 'video.clip': SIGNED_IN, 'video.thanks': SIGNED_IN, 'video.report': SIGNED_IN,
  'video.descShorts': 'Needs a video whose description lists Shorts. Check when one appears.',
  'video.paid': 'Needs a video with a paid promotion overlay. Check when one appears.',
  'video.health': 'Needs a health video with an information panel. Check on a medical video.',
  'video.fundraiser': 'Needs a fundraiser video. Check when one appears.',
  'video.fundBadge': 'Needs a fundraiser video. Check when one appears.',
  'video.chat': 'Needs a live stream or premiere with chat. Check on a live video.',
  'video.relatedChips': 'The filter chips above related videos were not served in tests. Check on a watch page when they show.',
  'video.upNextSeen': 'Needs watch history. Check: related videos you have watched disappear.',
  'video.teaser': 'Needs a video with a teaser carousel. Check when one appears.',
  'player.miniplayer': 'The miniplayer button was not shown in the test browser. Check: hover the player; the miniplayer button goes away.',
  'player.cast': 'Cast needs a real browser with cast support. Check in Brave: the cast button goes away.',
  'player.moreVideos': 'Shows only in fullscreen. Check: go fullscreen, the "more videos" strip goes away.',
  'search.history': SIGNED_IN.replace('open the page', 'click the search box'),
  'search.about': 'Search info panels show only for some queries. Check when one appears.',
  'search.playlists': 'Playlist results were not served for the test queries. Check when a playlist result shows.',
  'search.relatedQueries': '"People also search for" was not served in tests. Check when it shows.',
  'search.watched': 'Needs watch history. Check: results you have watched disappear.',
  'search.adSites': 'Search ads were not served in tests. Check when a sponsored result shows.',
  'search.adProducts': 'Shopping ads were not served in tests. Check when one shows.',
  'shorts.dislike': 'Not on Shorts signed out or signed in (2026-11-30: the action bar has Like, Comments, Share, Remix and the sound only). Check if a Dislike button returns.',
  'channel.store': 'Needs a channel with a merch shelf. Check on a channel that sells merch.',
  'channel.tabChannels': 'The Channels tab was not on the test channels. Check on a channel that has it.',
  'channel.secForYou': 'The "For you" section needs signing in. Check on a channel page signed in.',
  'channel.secLive': 'Needs a channel with past live streams. Check on such a channel.',
  'channel.secReleases': 'Needs a music artist channel with a Releases shelf. Check on one.',
};
const GROUP_NOTE = {
  header: SIGNED_IN, sidebar: SIGNED_IN, subs: 'The Subscriptions page needs signing in. Check on /feed/subscriptions.', you: 'The You page needs signing in. Check on /feed/you.',
  embed: 'YouTube now serves a new embed player without this item; the setting still covers the classic player if it comes back.',
};

// Switches with their own signed-in script, run attached to the PC test window (results in docs/PROGRESS.md).
const DEDICATED = {
  'subs.inbox': 'run-inbox-preview.js, signed in 2026-12-07: X and clock through the playing hover preview, Undo, Watch later cleared, off leaves the page clean',
  'sidebar.subsFlyout': 'run-flyout.js, signed in 2026-12-07: flyout opens with it off, stays closed when switched on live, link still works',
  'you.wlClean': 'run-wl-clean.js, signed in 2026-12-08: test video removed when played to the end from Watch later and from the Watch later page once fully watched, Undo put it back both times, Watch later left as before',
  'sidebar.youFlyout': 'run-flyout.js, signed in 2026-12-07: flyout opens with it off, stays closed when switched on live, link still works',
};

function result(s) {
  if (s.skipped) return { status: 'skipped', note: s.skipped };
  if (DEDICATED[s.id]) return { status: 'verified', note: DEDICATED[s.id] };
  if (beh[s.id]) return { status: beh[s.id].status, note: [].concat(beh[s.id].evidence).join('; ') };
  if (css[s.id]?.status === 'verified' || css[s.id]?.status === 'failed') return { status: css[s.id].status, note: css[s.id].page ? `on ${css[s.id].page}, signed in` : '', fail: css[s.id].evidence };
  if (signedOut[s.id]) return { status: 'verified', note: `on ${signedOut[s.id]}, signed out` };
  // Other sites are checked by run-sites.js and run-spotify.js on the PC; their signed-in totals are kept in docs/PROGRESS.md.
  if (s.site && s.site !== 'youtube') return { status: 'site', note: `Checked by the ${SITE_NAMES[s.site]} site run; see docs/PROGRESS.md.` };
  // A choice setting is verified when every non-default option was checked.
  const opts = (s.options || []).map(o => o[0]).filter(v => v !== s.default && css[`${s.id}=${v}`]);
  if (opts.length) {
    const bad = opts.filter(v => css[`${s.id}=${v}`].status !== 'verified');
    return bad.length ? { status: 'failed', note: `options failed: ${bad.join(', ')}` } : { status: 'verified', note: `options checked: ${opts.join(', ')}` };
  }
  return { status: 'not-found' };
}

const counts = { verified: 0, failed: 0, untestable: 0, skipped: 0, site: 0 };
let body = '', lastSite = '';
for (const [g, name] of Y.GROUPS) {
  const list = Y.ALL.filter(x => x.group === g);
  if (!list.length) continue;
  const site = list[0].site || 'youtube';
  if (site !== lastSite) { body += `\n## ${SITE_NAMES[site]}\n`; lastSite = site; }
  body += `\n### ${name}\n\n| Setting | Status | Notes |\n| --- | --- | --- |\n`;
  for (const s of list) {
    const r = result(s);
    let status = r.status, note = r.note || '';
    if (status === 'not-found') { status = 'untestable'; note = NOTES[s.id] || GROUP_NOTE[g] || SIGNED_IN; }
    if (status === 'failed') note = `Failed: ${note || JSON.stringify(r.fail)}`;
    counts[status]++;
    body += `| ${s.label.replace(/\|/g, '/')} | ${status === 'site' ? 'site run' : status} | ${note.replace(/\|/g, '/').replace(/\n/g, ' ')} |\n`;
  }
}

const optRows = opts.map(o => `| ${o.name} | ${o.status} | ${String(o.evidence).replace(/\|/g, '/')} |`).join('\n');
const md = `# Toggle checklist

Generated by \`test/make-checklist.js\` from the latest runs of \`run-css.js\` (signed in on the PC test profile, with the earlier signed-out passes in \`test/signed-out-baseline.json\`), \`run-behaviour.js\` and \`run-options.js\` (signed out). Playwright Chromium on the real sites.

- verified: the setting was turned on and off on a live page; the target changed and came back, with no sideways overflow. The note says on which page and whether signed in or out.
- untestable: the item was not found signed out or on the signed-in test account; the note says how to check it.
- site run: another site's setting, checked by \`run-sites.js\` or \`run-spotify.js\`; see docs/PROGRESS.md for the last signed-in totals.
- skipped: deliberately not built.

Totals: ${Y.ALL.length} settings. ${counts.verified} verified, ${counts.failed} failed, ${counts.untestable} untestable, ${counts.site} site run, ${counts.skipped} skipped.

## Options page

| Check | Status | Evidence |
| --- | --- | --- |
${optRows}
${body}`;
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'CHECKLIST.md'), md);
console.log(counts);
