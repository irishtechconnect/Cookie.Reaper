**Pre-release.** An early build, tested by hand on 20 popular sites in three browsers. Results, known failures and gaps are listed below and in [docs/TESTING.md](https://github.com/irishtechconnect/Cookie.Reaper/blob/main/docs/TESTING.md).

## What it does

- Rejects optional cookie consent (never clicks "Accept").
- Switches off pre-enabled tracking toggles when a site hides its reject button behind a preferences screen. Essential switches are left on.
- Hides stuck consent walls and restores page scrolling.
- Blocks known third-party trackers (a starter list of about 66 domains, not exhaustive).
- Makes no network requests of its own; this is enforced by the build checks.

## Testing so far

**Automated:** 16 unit tests (Node 20 and 22) of the detection and click logic against synthetic pages. These do not load real sites.

**Manual:** 10 December 2026, Linux (Debian 13), one pass per browser, 20 popular news, media and web sites.

| Browser       | Cleared automatically | Not cleared                       |
| ------------- | --------------------- | --------------------------------- |
| Chrome, Brave | 19 of 20              | Daily Mail                        |
| Firefox       | 16 of 20              | Forbes, Yahoo, Allrecipes, Reddit |

## Known issues and limits

- **Daily Mail** uses a "consent or pay" wall (paid subscription or accept, no free reject option). This build does not handle it.
- **Firefox:** the four sites above are not cleared. Fixes are in development and will ship as a later pre-release once re-tested.
- An earlier run of this build in a Chromium-based browser also left Forbes, Allrecipes and Reddit uncleared; they cleared in the later run. The cause of the difference is not yet identified.
- Only the Sourcepoint rule (used by Sky News) is verified against a real page capture. The other 15 built-in consent-platform rules are unverified.
- Not yet tested: Edge, Opera, Vivaldi, Firefox for Android, private windows. Safari is not built.
- Single run per browser, by the author. Treat results as indicative.

## Install (from the zip files below)

- **Chrome, Edge, Brave, Opera, Vivaldi:** unzip `cookie-reaper-chromium-0.4.0.zip`, open the extensions page, turn on Developer mode, click **Load unpacked**, select the unzipped folder.
- **Firefox:** unzip `cookie-reaper-firefox-0.4.0.zip`, then Menu → Add-ons and themes → Extensions → ⚙ → **Debug Add-ons** → **Load Temporary Add-on…** → open `manifest.json`. (Removed when Firefox restarts.) Under the add-on's **Permissions and data**, allow access to all websites.

Found a site it misses? Please open an issue with the address and your browser version.
