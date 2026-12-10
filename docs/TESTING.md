# Test log

This page records what has actually been tested, how, and what has not. Results are from manual testing by the maintainer; they are indicative, not a guarantee. Cookie banners change often and differ by country and by visit.

## Automated tests

`npm test` runs unit tests (jsdom) on Node 20 and Node 22. They exercise the detection, click and switch-off logic against synthetic pages that imitate the markup of common banners, plus false-positive guards (for example, a cookie-recipe page must be left alone). **They do not load real sites or a real browser.**

## Manual runs

Site list used (20): The Irish Times, Irish Independent, The Journal, Daily Mail, The Guardian, The Independent (UK), The Sun, Der Spiegel, Le Monde, Bild, Forbes, Fandom, Yahoo, Allrecipes, WebMD, CNN, BBC, IGN, Stack Overflow, Reddit.

| Run | Build | Browser(s) | Outcome |
|---|---|---|---|
| 1 | 0.4.0 | Chromium-based browser | 17 of 20 cleared. Not cleared: Forbes, Allrecipes, Reddit |
| 2 | 0.4.0 | Chrome, Brave | 19 of 20 cleared automatically, without changing any settings. Not cleared: Daily Mail |
| 2 | 0.4.0 | Firefox (normal window) | Not cleared: Forbes, Yahoo, Allrecipes, Reddit. No other failures observed |

Run 2 was on 10 December 2026, Linux (Debian 13), one pass per browser.

Browser versions were not recorded for these runs. Future runs will record them.

### What we know about the failures

* **Forbes, Allrecipes, Reddit (run 1, and Firefox in run 2):** inspection of the shipped code against screenshots of the banners found real gaps: button wordings that were not recognised ("Reject All Non-Required", "Reject Optional Cookies", "Save Your Choices"), banners inside shadow DOM, and banners whose markup carries no "cookie" or "consent" in its names. These are reproduced in unit tests and fixed in later development builds. **They have not yet been re-tested on the live sites.**
* **Run 1 vs run 2 (Chromium):** Forbes, Allrecipes and Reddit did not clear in run 1 but did in run 2 on the same build. We have not identified what differed between the runs.
* **Yahoo (Firefox only):** cause not yet identified.
* **Daily Mail:** uses a "consent or pay" wall. The only choices are a paid subscription ("Reject and Purchase") or accepting. There is no free reject option. This build does not handle that case. Cookie Reaper never clicks Accept.

## Not yet tested

* Microsoft Edge, Opera, Vivaldi (same code as the Chrome build, not exercised)
* Firefox for Android
* Safari (no build yet)
* Private/incognito windows
* Most of the 16 built-in consent-platform rules. Only the Sourcepoint rule (used by Sky News) was written from a real captured page; the others come from public markup conventions and are unverified.
* Automated real-browser tests (planned)

## How to report a problem

Open an issue with the site address, your browser and version, and what you saw. In Cookie Reaper's popup, press **Scan**, then **Copy report** (available from a later build), and paste it into the issue. The report contains no page text or addresses.
