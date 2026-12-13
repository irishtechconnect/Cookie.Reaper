# Changelog

## 0.5.0 Final — Flagship Stable Release

Cookie Reaper 0.5.0 is the main stable release, bringing the automatic engine, manual REAP action, consent safeguards and browser interface together in a thoroughly tested build.

### Consent engine
- Auto mode now performs the same wide overlay scan as the manual REAP action on its scheduled passes.
- Expanded recognition for consent actions including “Accept & continue”, “Agree and close”, “Yes, I am happy”, “Consent” and “Continue”.
- Automatic re-arming when a background tab is first brought into view.
- Improved handling of optional switches labelled “Non-essential”, “Non-required”, “Not strictly necessary” and “Optional”.
- Restored cleanup of separate dark backdrops when a consent wall is removed.
- Invisible buttons are excluded from interaction.
- Added detection for the Didomi popup variant.
- Consent-or-pay protection keeps paid options and acceptance choices untouched.

### Controls and interface
- Preserved the user's master kill-switch state when upgrading from 0.3.x.
- Refined the popup to a consistent 380 px width with a compact layout.
- Grouped secondary controls under **More settings**.
- Improved switch-save feedback so the interface reflects the saved state.
- Retained per-site pause, Auto mode, strict switch-off, notification guard, counters and Copy report.

### Quality and release engineering
- 39 automated tests, including background-worker and Auto-mode timing coverage.
- Eight regression tests demonstrate the 0.5.0 fixes against the previous engine.
- Firefox package checked with Mozilla `web-ext lint`: 0 errors, 0 warnings, 0 notices.
- Build and repository validation refreshed.
- Node.js 20+ documented; pre-commit guard works with stock macOS bash.

### Clean-profile browser results

| Browser | Sites recorded | Cleared automatically | Manual REAP |
|---|---:|---:|---:|
| Chrome | 22 | 22 | 0 |
| Firefox 162 | 19 | 18 | 1 |

## 0.4.2
- Added consent-or-pay safety handling.
- Added the notification permission guard.
- Expanded closed Shadow DOM discovery and cached shadow-root lookups.
- Added structured Copy report diagnostics.
- Updated Firefox installation guidance and permissions.

## 0.4.1
- Expanded consent detection across Shadow DOM and classless banners.
- Improved matching for “Reject Optional Cookies”, “Reject All Non-Required” and “Save Your Choices”.
- Added regression coverage for consent controls and false-positive protection.

## 0.4.0
- Introduced Auto mode, pre-enabled optional-switch handling and 16 CMP rules.
- Added the static tracker ruleset, Firefox build, refreshed popup and automated tests.
