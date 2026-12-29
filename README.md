# PackPal

A simple packing-list app. One codebase: plain HTML/CSS/JS in `www/`, wrapped as an Android app with Capacitor.
Trips are saved on the phone. The only things that need internet are destination search and weather averages.

---

## 1. Get the APK onto your phone (no Android Studio needed)

1. Create a new **GitHub repository** and upload everything in this folder (keep the `.github` folder and `keystore/`).
2. Open the repo's **Actions** tab. The **Build Android APK** workflow runs on every push to `main`
   (or press **Run workflow**). It takes about 5-8 minutes the first time.
3. Open the finished run, scroll to **Artifacts**, and download **PackPal-APK** (a zip containing `app-debug.apk`).
4. Send `app-debug.apk` to your phone (Drive, email, USB) and tap it.
   Android will ask you to allow installs from that app (Files / Chrome / Drive). Allow it once.
5. To update: change files, push, wait for the build, install the new APK **over the old one**.
   Your saved trips are kept, because every build is signed with the same key (`keystore/debug.keystore`).

> The keystore in this repo is a throwaway *debug* key, fine for sideloading to your own phone.
> Do not reuse it if you ever publish to Google Play.

### Optional: website preview
Repo **Settings > Pages > Source: GitHub Actions**. The **Deploy web preview** workflow then publishes the same app
at `https://<you>.github.io/<repo>/`. Handy for checking edits in a browser before building an APK.

### Preview on your computer
Run `npm run preview` and open http://localhost:8080 (or just open `www/index.html`). Use your browser's device
toolbar at 375px wide.

---

## 2. Where to edit things

| I want to change... | Edit this file |
|---|---|
| Colors (light and dark), fonts, type sizes, corner radius, row height | `www/css/tokens.css` (names match the PackPal Style Guide) |
| Layout and component styling (cards, accordions, buttons) | `www/css/app.css` |
| Packing items and categories | `www/data/content.js` -> `categories` |
| Tips shown on the packing list ("Check your passport validity") | `www/data/content.js` -> `banners` |
| Screen text (titles, buttons, placeholders) | `www/data/content.js` -> `copy` |
| Weather wording and packing-tip wording | `www/data/content.js` -> `weather` |
| App icon | `assets/icon-foreground.png` + `assets/icon-background.png` (1024 x 1024) |
| App name on the phone | `capacitor.config.json` -> `appName` |

**Items can depend on the trip.** Add a `when` to any item, category or tip:

```js
{ id: 'adapter', name: 'Power adapter', when: { international: true } }
{ id: 'neck-pillow', name: 'Neck pillow', when: { mode: 'plane' } }
{ id: 'road-snacks', name: 'Road snacks', when: { mode: 'car' } }
```

Right now every trip type gets the same list (the international-by-plane example from your design); the two
tips are the only things that already depend on the trip. Add `when` rules as you build out car and domestic lists.

**Existing trips keep the list they were created with.** After editing `content.js`, create a new trip to see changes.

### Logo
The logo is live text ("Pack" + "Pal") in the Lobster font, which the build bundles automatically. To use your exact
Figma wordmark instead: export it as SVG, save as `www/img/logo.svg`, and in `www/js/views.js` replace the
`<div class="logo">...</div>` in `topbar()` with `<img class="logo-img" src="img/logo.svg" alt="PackPal" height="32">`.

---

## 2b. Packing list behaviours

- **Packed items sink.** Checking an item moves it under a "Packed" divider after a short pause (so quick taps don't hit moving rows). Unchecking returns it to its original spot.
- **Swipe left to hide.** A short swipe reveals an 88 px Hide button; tap it, or swipe all the way across, to hide the item. Long-press a row, or focus it and press the left arrow key, for the same button.
- **Undo and restore.** Every hide shows a 5-second Undo bar. Hidden items stay in each section's "Hidden items" list, where you can restore them (items you added yourself can also be deleted). Hidden items don't count toward progress.
- **One-time hint.** The first time you open a section, the first row peeks to show the swipe. It never repeats.

Text for all of this is in `www/data/content.js` -> `copy`.

## 3. How it works (short version)

```
www/
  index.html            page shell
  css/tokens.css        design tokens (colors, fonts, sizes), same names as the Style Guide
  css/app.css           component styles
  data/content.js       items, tips and text
  js/app.js             navigation and events
  js/views.js           the four screens
  js/trips.js           builds a trip, progress maths
  js/weather.js         place search + weather (Open-Meteo, no key)
  js/storage.js         saves trips on the device
  js/theme.js           light/dark theme
  fonts/                Inter (bundled) + Lobster (added at build)
```

- **Weather:** averages for the leaving month over the last 3 years, from Open-Meteo's history data.
  If you are offline when you create a trip, the list is still created and the weather fills in the next time
  you open the trip with a connection.
- **Android back button:** goes back one screen, and exits from Home.
- **Dark mode:** follows your phone the first time, then remembers the toggle.

## 4. Known MVP limits

- Trips are stored on that one phone only. No sync, no account.
- A screen reader (TalkBack) can reach Hide through the keyboard-style path, but there is no dedicated TalkBack custom action yet.
- Destination search needs internet (you can still type a destination by hand).
- The APK is a debug build: fine for your own phone, not for the Play Store.
