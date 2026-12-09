<p align="center"><img src="docs/media/logo.png" width="120" alt="Cookie Reaper"></p>

# Cookie Reaper

**CONSENT WALLS ? REAP THEM ALL !**

Cookie Reaper is a local-first browser extension that:

1. **Rejects** optional cookie consent (clicks "Reject all" / "Essential cookies only" / "I do not agree").
2. **Switches OFF pre-enabled toggles** (analytics, advertising, "legitimate interest"…) when a site hides its reject button behind a preferences screen, then saves. Strictly-necessary switches are left on.
3. **Hides the consent wall** and restores page scrolling if a banner gets stuck.
4. **Blocks known third-party trackers and telemetry** with a static network ruleset.

It never clicks "Accept". It makes **no network requests of its own**: `npm run validate` fails the build if any `fetch`/`XMLHttpRequest`/`sendBeacon`/`WebSocket` appears in the extension code.

## Install (from source)

```bash
git clone https://github.com/irishtechconnect/Cookie.Reaper.git && cd Cookie.Reaper
npm install        # dev tools only (tests); the extension itself has no dependencies
npm run build      # -> dist/chromium and dist/firefox (+ .zip files)
```

| Browser | How |
|---|---|
| Chrome, Edge, Brave, Opera, Vivaldi, Arc | `chrome://extensions` → Developer mode → **Load unpacked** → select `dist/chromium` (or the repo root) |
| Firefox (desktop) | `about:debugging` → This Firefox → **Load Temporary Add-on** → `dist/firefox/manifest.json` |
| Firefox for Android | Same build; install via AMO once published (needs Firefox 128+) |
| Safari (macOS/iOS) | Not built yet. Needs a Mac + Xcode: `xcrun safari-web-extension-converter dist/chromium` |
| Chrome on Android / iOS Chrome | Not possible: those browsers do not support extensions |

Firefox note: Firefox asks you to grant site access to MV3 extensions; Cookie Reaper needs "all sites" to reach consent frames from other origins.

## Use

* **Just browse.** Auto mode reaps walls as pages load. The toolbar badge shows how many actions it took on that tab.
* **REAP THIS PAGE** forces a pass now (also tries harder: scans any fixed overlay mentioning consent).
* **Scan** reports what it sees without changing anything (CMP, reject button found, count of pre-enabled switches).
* **Reaper armed** is the master kill switch. **Pause on this site** exempts one site.
* **Strict switch-off** (default on) turns off every enabled non-essential switch in a consent dialog; turn it off to only touch switches whose label clearly says advertising/analytics/etc.

## What is verified, honestly

| Area | Status |
|---|---|
| Engine logic (reject / toggles / shadow DOM / wall hiding / false-positive guards) | **Unit-tested** in jsdom against synthetic fixtures (`npm test`) |
| Sourcepoint (Sky News) `sp_choice_type_SE` "Essential cookies only" | Built from a real captured HAR + DOM |
| OneTrust, Cookiebot, Didomi, Usercentrics, Quantcast, Funding Choices, CookieYes, Complianz, Cookie Notice, iubenda, Termly, Klaro, Osano, TrustArc, Axeptio | Selectors from public CMP markup conventions. **Not yet verified on live sites.** Expect some to need a tweak |
| BBC / RTE | Handled by the generic "I do not agree" / necessary-only matcher; needs live confirmation |
| Real-browser behaviour (Chrome, Firefox) | **Not yet automated.** Test by hand with the checklist in `docs/contributing.md` |
| Tracker blocking | ~66 conservative domains + 3 path filters. A *starter* list, not a replacement for uBlock Origin |

A click is not proof a site stored your choice server-side. Reload to confirm.

## Privacy & permissions

* `host_permissions: http(s)://*/*` + `all_frames`: consent managers live in cross-origin iframes (Sourcepoint's `privacy-mgmt.com`), so the engine must run inside them.
* `storage`: your settings and lifetime counters, stored locally.
* `declarativeNetRequest`: the tracker ruleset. It cannot read your traffic.
* `scripting`, `activeTab`, `webNavigation`: let the popup's Scan/Reap reach every frame.
* No analytics, no accounts, no remote config.

## Project layout

```
manifest.json               Chromium MV3 manifest (also loadable straight from the repo root)
manifests/firefox.overlay.json   merged in by the build for Firefox
extension/content/          cmp-rules.js (data) + reaper-engine.js (logic)
extension/background/       defaults, stats, badge
extension/popup/            the GUI
rules/                      tracker-domains.txt -> trackers.json (generated)
scripts/                    build, validate, rule generator, cleanup-repo.sh, git hook
tests/                      jsdom engine + popup tests
docs/                       architecture, rule authoring, contributing, roadmap
```

`npm run check` = regenerate rules + validate + test. `npm run hooks` installs the pre-commit guard that blocks backups, videos, >1 MB files and anything token-shaped.

Irish Tech Connect · MIT License
