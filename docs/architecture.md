# Architecture (0.4)

## Flow
1. `cmp-rules.js` + `reaper-engine.js` are injected into **every frame** at `document_start` (manifest) and again on demand by the popup (idempotent via `__COOKIE_REAPER_ENGINE_V6__`).
2. **Auto mode** (`startAuto`): reads settings from `storage.local`; if enabled and the host is not paused it injects a 10-second anti-flash stylesheet for known CMP containers, then runs `reapOnce` on a debounced `MutationObserver` plus timers (0.4s, 1.5s, 4s, 9s). It stops after success or 30 s.
3. **`reapOnce`** order of operations:
   1. Match a CMP rule (`detect`) or fall back to generic consent roots (fixed/sticky/dialog + consent wording; in-flow content is never a wall).
   2. Click an explicit reject control (rule `reject` selectors, or label matching `rejectRx`).
   3. Otherwise open preferences (`manage`), switch off enabled non-essential switches (`preEnabled` + `switchOff`), click save.
   4. If the wall is still visible (or nothing could be clicked), hide it (`display:none !important`, never `remove()`, so CMP scripts don't throw) and unlock scroll.
4. Popup **Scan/Reap** messages each frame (`COOKIE_REAPER_FRAME_ACTION`) and aggregates results. Frames that can't be reached are reported, not fatal.
5. The engine reports counts to the background (`CR_REPORT`) which updates lifetime stats and the tab badge.
6. **Tracker blocking** is a static `declarativeNetRequest` ruleset (`rules/trackers.json`), toggled with `updateEnabledRulesets`.

## Design rules
* Never click accept. Never touch `disabled`/`aria-disabled` switches or ones labelled essential/necessary.
* Prefer hiding to removing. Prefer explicit reject to toggling.
* No network APIs in extension code (enforced by `scripts/validate.js`).
* Cross-browser through `globalThis.browser ?? globalThis.chrome` and promise APIs only.

## Known trade-offs
* Anti-flash CSS excludes `iframe[src*="privacy-mgmt.com"]` and expires after 10 s so a privacy manager you open yourself isn't hidden.
* Hiding a wall without a successful reject leaves consent *undecided*; compliant sites then load no optional trackers, and the tracker ruleset blocks common ones anyway.
* Closed shadow roots can't be pierced.

## Sky News / Sourcepoint evidence
The supplied HAR shows Sourcepoint resources on `cdn.privacy-mgmt.com`. The saved frame document identifies necessary-only rejection as a button with `title`/`aria-label` "Essential cookies only" and class `sp_choice_type_SE`. The adapter matches exactly that.
