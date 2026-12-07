# Cookie Reaper

**CONSENT WALLS ? REAP THEM ALL !**

Cookie Reaper is a local-first Chromium Manifest V3 extension. It scans the active tab and its accessible frames, identifies consent interfaces, and lets the user reject optional consent with one deliberate action.

## Build 0.3.2

- Kill switch is **OFF by default** (Reaper armed). Existing 0.2.x saved stop state is reset once on upgrade.
- The popup injects the engine into accessible frames and reports per-frame host, CMP, consent detection, and rejection-target evidence. Restricted frames are reported without blocking the frames that can be reached.
- Sourcepoint support uses the supplied Sky HAR and captured DOM. It searches the accessible CMP frame for the **Essential cookies only** action, including the Sourcepoint `sp_choice_type_SE` selector.
- Explicit rejection controls are preferred. If none exists, the engine opens preferences, turns off clearly-labelled optional switches, and looks for a save/confirm control.
- Strictly necessary controls are left alone. Ambiguous controls are not clicked.\n- After the rejection/preferences attempt, Reap performs a local consent-overlay cleanup: it removes or hides identified consent dialogs, CMP frames and associated consent backdrops, and restores page scrolling when the wall had locked it. It does not remove the whole page.
- No analytics, telemetry, remote service, or consent API endpoint is called by Cookie Reaper. All analysis and actions run in the browser.

## Install from source

1. Extract this folder.
2. Open `chrome://extensions` (or your Chromium browser's extensions page).
3. Enable Developer mode.
4. Choose **Load unpacked** and select the extracted `Cookie.Reaper-0.3.2` directory.
5. Reload the website tab before testing.

The extension requests access to HTTP/HTTPS sites so it can reach consent CMPs inside cross-origin frames. Actions are user initiated from the popup.

## Testing

Test with a fresh consent state:
- Sky News: expect Sourcepoint detection in the `cdn.privacy-mgmt.com` consent frame and the **Essential cookies only** action. This exact button and frame origin were verified in the supplied HAR and archive.
- BBC: expect its visible **I do not agree** action when available.
- RTE: expect the CMP's necessary-only/reject action.
- If a wall remains, use the popup report to identify frame reachability and whether the click/control/save stage occurred.

A click is not proof of server-side consent persistence. The extension reports what it observed in the page.

## Project

Irish Tech Connect · MIT License
