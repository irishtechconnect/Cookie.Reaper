# Roadmap

**Now (0.4):** auto mode, pre-enabled switch handling, 16 CMP rules, tracker ruleset, new popup, Chromium + Firefox builds, tests, repo guard rails.

**Next**
1. Real-browser e2e (Playwright + `--load-extension`) against local fixture pages, then a live-site smoke list.
2. Verify/repair CMP rules on live sites; capture HAR + DOM for each (like the Sky capture) and set `verified: true`.
3. "Legitimate interest" objection buttons and per-vendor toggles.
4. Larger tracker coverage by converting an existing community list to DNR (check each list's licence before bundling), with per-site "allow trackers".
5. Options page: per-CMP overrides, export/import settings, blocked-request counter.
6. Store listings: Chrome Web Store, Edge Add-ons, Firefox AMO; Safari via Xcode converter.

**Be aware of the landscape:** Consent-O-Matic, "I still don't care about cookies", uBlock Origin and Ghostery already cover parts of this. Cookie Reaper's edge is the combination: reject + switch-off of pre-enabled toggles + wall removal + trackers in one small, auditable, zero-network extension with a polished UI.
