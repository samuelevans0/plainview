# Plainview

A browser extension that hides the parts of social and video sites you don't want to see. Feeds, Shorts and Reels, recommendations, counts, ads and autoplay each have their own switch, so you can turn off the For you page and keep everything else.

It works on YouTube, Spotify, X, Reddit, TikTok, Rumble, Instagram, Threads and Facebook.

Plainview has no dependencies, no build step and no account. It asks for one permission, `storage`, to keep your settings, and it never sends anything to a server of its own. The one network call it makes is optional: the YouTube Subscriptions inbox (off by default) asks YouTube itself to hide a video or add it to Watch later.

## Install

Plainview isn't in the Chrome Web Store. It installs as an unpacked extension in Chrome, Brave, Edge or any other Chromium browser.

1. Download `plainview-<version>.zip` from the latest release and unzip it somewhere you'll keep it.
2. Open `chrome://extensions` (in Brave, `brave://extensions`) and turn on Developer mode.
3. Click Load unpacked and pick the unzipped folder.
4. Click the Plainview icon to open the settings.

To update, unzip the new release over the old folder and click the reload arrow on Plainview's card in the extensions page. Your settings stay.

If you'd rather use git, clone the repo and load the folder the same way. `git pull` and the reload arrow update it.

## Settings

Every site has its own tab and its own on/off switch. The search box finds a setting across all sites. Each setting has a level, and the Light, Recommended and Strict buttons turn on everything up to that level for that site in one click, with an Undo.

Settings can be exported to a file and imported again, which is the way to copy them to another browser.

## How it works

`src/settings.js` holds every setting: its label, level, default and the CSS or code it switches. The content script for each site puts one attribute per active setting on the page's `<html>` element, so the CSS applies before the page paints. Instagram, Threads and Facebook have no stable class names, so `src/run.js` finds things by their headings, labels and links and tags them, and the CSS hides the tags.

When a feed is hidden, the home page shows a search box instead.

## When something stops working

These sites change their markup often, and a setting that worked last month can stop hiding anything. Open an issue with the site, the setting and what you see. The tests below find most breakages.

## Tests

The tests run Playwright Chromium with the unpacked extension against the live sites. Each setting is switched on, then off, and the test checks its target hides and comes back.

```
cd test
node run-css.js           # YouTube, signed out
node run-behaviour.js     # YouTube settings that act rather than hide
node run-sites.js x       # one site: spotify, x, reddit, tiktok, rumble, instagram, threads
node run-options.js       # the settings page
node make-checklist.js    # writes docs/CHECKLIST.md from the results
```

Sites that need an account (Instagram and Threads, and parts of the others) read a browser profile from the `PROFILE` environment variable. Use a throwaway account for this, never your own.

## License

GPL-3.0. See `LICENSE`. You can use, change and share Plainview, and anything you share that's built from it has to be GPL-3.0 too, with its source.
