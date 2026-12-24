# Google Play Readiness Checklist

AI-Reliance Self-Check is packaged for Google Play as a **Trusted Web Activity (TWA)** using [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (or PWABuilder). Because everything runs locally on the device with zero backend API keys or trackers, it keeps the Play Store **Data Safety** declaration simple and clean.

## Already done in this repo

- **Installable web manifest** ([`web/manifest.webmanifest`](../web/manifest.webmanifest)) with `id`, `lang`, `orientation`, `categories`, `shortcuts`, `display_override`, and dedicated `any` + `maskable` icons.
- **Website-matched app icons** built from `web/logo.png`:
  - `web/icon-192.png` (192×192)
  - `web/icon-512.png` (512×512)
  - `web/icon-maskable-512.png` (512×512 with Android adaptive icon safe-zone padding)
- **Play Store feature graphic** (`play-store/feature-graphic-1024x500.png`) matching the website branding and palette.
- **Offline service worker** ([`web/sw.js`](../web/sw.js)) with versioned cache, OK-response guard, `privacy.html` caching, and in-app update banner.
- **Privacy Policy page** ([`web/privacy.html`](../web/privacy.html)) linked from the footer.
- **Edge-to-edge mobile polish** (`viewport-fit=cover`, `env(safe-area-inset-*)`, 44px touch targets, `overscroll-behavior-y: contain`, offline banner).
- **Zero-key native-feeling web features**:
  - Weekly check-offs & progress bar
  - Persistent storage request (`navigator.storage.persist()`)
  - Weekly Calendar reminders (`.ics` download)
  - Web Share sheet (`navigator.share`, with copy fallback)
  - Local JSON backup / restore / wipe controls
- **`.nojekyll`** in `web/` so `.well-known/` files are served cleanly once a custom domain is attached.

## Remaining steps to publish on Google Play

### 1. Attach a custom domain (required for TWA full-screen verification)
GitHub project pages live at `jstork-csuglobal.github.io/AI-Reliance-Self-Check/`, so they cannot serve `/.well-known/assetlinks.json` at the domain root.

1. Point a subdomain (for example `check.deeeznuuuts.com`) at GitHub Pages with a DNS `CNAME` record targeting `jstork-csuglobal.github.io`.
2. In GitHub → **Settings → Pages → Custom domain**, enter `check.deeeznuuuts.com` and enable **Enforce HTTPS**.
3. Before you switch, tell current users to export a backup. Saved plans belong to the old web address and do not follow the app to the new one.
4. Update `ARSC_DEFAULT_SRC` in `wordpress/ai-reliance-self-check/ai-reliance-self-check.php` if you switch WordPress embeds to the custom domain.

### 2. Build the Android App Bundle (`.aab`) with Bubblewrap
Ensure the generated Android project targets **Android 16 (API level 36)** or higher (required by Google Play for new apps and updates since August 31, 2026).

```bash
npm install -g @bubblewrap/cli
mkdir -p twa-build && cd twa-build
cp ../play-store/twa-manifest.template.json ./twa-manifest.json
# Edit host / packageId if needed. Create the signing key once:
keytool -genkeypair -v -keystore android.keystore -alias arsc -keyalg RSA -keysize 2048 -validity 10000
# Then:
bubblewrap update
bubblewrap build
```

> **Note:** Keep `android.keystore` and its passwords **out of git** (back them up securely).

### 3. Host `/.well-known/assetlinks.json`
1. Upload your `.aab` to Google Play Console (Internal or Closed testing) with **Play App Signing** enabled.
2. In Play Console → **Setup → App signing**, copy the **SHA-256 certificate fingerprint** (the *App signing key*, not just the upload key — or include both).
3. Copy `play-store/assetlinks.json.template` to `web/.well-known/assetlinks.json`, replace the placeholder fingerprint, commit, and push to `main`.
4. The deploy workflow uses `actions/upload-pages-artifact@v3`. Version 4 and later leave out dotfiles such as `.well-known/`, so check this file again if you upgrade it.
5. Verify it loads at `https://check.deeeznuuuts.com/.well-known/assetlinks.json` with `Content-Type: application/json` and HTTP 200.

### 4. Google Play Console requirements
- **Developer account:** One-time $25 registration fee.
- **Closed testing gate (personal accounts created after Nov 13, 2023):** At least **12 testers opted in continuously for 14 days** before applying for production access. (Organization accounts for Deeez Nuuuts Consulting LLC skip this gate once DUNS-verified.)
- **Privacy Policy URL:** `https://check.deeeznuuuts.com/privacy.html` (or `https://jstork-csuglobal.github.io/AI-Reliance-Self-Check/privacy.html` until the custom domain is active).
- **Data Safety form:**
  - Does your app collect or share any of the required user data types? **No** (assuming you keep the app 100% local and do not add cloud APIs or analytics).
- **Health / Content disclaimers:** Make clear in the store description that this is an educational self-reflection tool, **not** clinical screening or medical advice, and include the 988 crisis note as in the app footer.
- **Store graphics:**
  - Hi-res icon: `web/icon-512.png` (512×512 PNG)
  - Feature graphic: `play-store/feature-graphic-1024x500.png` (1024×500 PNG)
  - Phone screenshots: Upload at least 2–4 portrait screenshots (e.g., 1080×1920 or 1080×2400) showing:
    1. Header + self-check form
    2. Flagged patterns & rule explanation
    3. Generated week-by-week plan
    4. Active plan card with progress bar
- **Target API level:** Confirm `targetSdkVersion 36` (Android 16) in the generated `app/build.gradle`.
