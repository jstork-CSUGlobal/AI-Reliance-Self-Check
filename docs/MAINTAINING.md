# Maintainer notes

Setup and publishing steps for the person who runs this repo. You do not need any of this to use the app.

## Turn on GitHub Pages

In the repository on GitHub, go to Settings, then Pages, and set Source to "GitHub Actions". The workflow in `.github/workflows/pages.yml` runs the parity test and then publishes `web/` on every push to `main`.

## Google Play

A Play Store listing needs a Trusted Web Activity built with Bubblewrap and a `/.well-known/assetlinks.json` file at the root of a custom domain (for example `check.deeeznuuuts.com`). See [`play-store/GOOGLE_PLAY_CHECKLIST.md`](../play-store/GOOGLE_PLAY_CHECKLIST.md) for the step-by-step checklist, templates, and store assets.

## Put it on WordPress

The site runs on a WordPress.com Simple plan. That plan does not allow plugins and usually removes script tags from posts.

- **On the current plan:** link to the Pages URL with a Button block.
- **With hosting features turned on** (WordPress.com, Settings, Hosting features): upload `wordpress/ai-reliance-self-check/` as a plugin, then add the shortcode `[ai_reliance_check]` to any page. The frame grows to fit the app. Options: `src="..."` for another host, `audio="https://.../file.mp3"` for an audio player.

## Audio overview

To show an audio player in "Why this exists", download the audio file from NotebookLM and upload it to the WordPress media library. Then put its https link in `web/config.js` as `audioSrc`. You can also pass it with the shortcode's `audio` option.

## Releasing a change

- Change `reliance_planner.py` and `web/engine.js` together. The parity test blocks the deploy if they differ.
- Bump `VERSION` in `web/sw.js` when a cached file in `web/` changes.
- The WordPress page text is separate from the app, so update it by hand.
