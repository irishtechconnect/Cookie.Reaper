<p align="center"><img src="docs/media/logo.png" width="120" alt="Cookie Reaper"></p>

# Cookie Reaper

**CONSENT WALLS? REAP THEM ALL!**

Cookie Reaper is a local-first browser extension built to put consent choices back in your hands.

- **Rejects optional cookie consent** using clear rejection and essential-only choices.
- **Switches OFF pre-enabled optional tracking toggles**, while keeping strictly necessary settings enabled.
- **Clears stuck consent walls**, removes stray backdrops and restores page scrolling.
- **Blocks known third-party trackers** with a static network ruleset.
- **Guards against site notification prompts** with a user-controlled permission setting.
- **Handles consent-or-pay walls safely**, leaving paid and accept choices untouched.
- **Runs automatically** as pages load, with a manual REAP action whenever you want it.

Cookie Reaper never clicks “Accept” or a paid option. Extension state is stored locally, with no accounts, analytics or remote configuration. Build validation enforces the local-first design.

## 0.5.0 Final

**The flagship stable release.** Version 0.5.0 brings the automatic reaping engine and manual REAP action into line, with broader consent wording recognition, stronger optional-toggle handling, reliable backdrop cleanup and a refined popup.

### Browser test results

| Browser | Clean-profile sites recorded | Cleared automatically | Manual REAP |
|---|---:|---:|---:|
| Chrome | 22 | 22 | 0 |
| Firefox 162 | 19 | 18 | 1 |

The release also includes 39 automated tests, build validation and a Firefox package checked with Mozilla web-ext lint.

## Install from source

```bash
git clone https://github.com/irishtechconnect/Cookie.Reaper.git
cd Cookie.Reaper
npm install
npm run build
```

The build creates ready-to-load packages in `dist/chromium` and `dist/firefox`, together with browser ZIP archives.

| Browser | Installation |
|---|---|
| Chrome, Edge, Brave, Opera, Vivaldi, Arc | Open the browser extensions page, enable Developer mode, choose **Load unpacked**, and select `dist/chromium`. |
| Firefox desktop | Open **about:debugging** → **This Firefox** → **Load Temporary Add-on**, then select `dist/firefox/manifest.json`. |

For Firefox, enable site access for all websites under the add-on's **Permissions and data** settings.

## Use

- **Browse normally:** Auto mode detects and reaps consent walls as pages load.
- **REAP THIS PAGE:** run an immediate, deeper pass on the current page.
- **Scan:** inspect the consent interface and available controls.
- **Reaper armed:** master on/off switch.
- **Pause on this site:** exempt the current website.
- **Strict switch-off:** control how optional toggles are handled.
- **Block notification prompts:** independently control the notification guard.
- **Copy report:** copy structured diagnostics for a test result.

## Privacy by design

- No extension-originated network requests.
- No analytics, accounts or remote configuration.
- Settings and lifetime counters remain in local browser storage.
- Tracker blocking uses a static declarative ruleset.

## Project structure

```
manifest.json                   Chromium Manifest V3 source
manifests/firefox.overlay.json  Firefox build configuration
extension/content/              Consent rules, reaper engine, permission guard
extension/background/            Settings, counters and toolbar badge
extension/popup/                 Extension interface
rules/                           Tracker rules and source lists
scripts/                          Build, validation and rule generation
tests/                            Automated engine and popup tests
docs/                             Architecture, testing and contributor guides
```

Run `npm run check` to regenerate tracker rules, validate the build and execute the test suite.

**Irish Tech Connect · MIT License**
