# Contributing

```bash
npm install && npm run hooks     # hooks = pre-commit guard (no backups/videos/secrets)
npm run check                    # rules + validate + tests
npm run build                    # dist/chromium, dist/firefox
```

## Workflow (no more installer scripts)
Edit files in place and use git. **Do not** create `*-update.sh` scripts or `.cookie-reaper-backup-*` folders: git is the backup (`git stash`, `git restore`, tags). Releases: bump `version` in `package.json` **and** `manifest.json` (validate checks they match), `npm run check`, commit, `git tag vX.Y.Z`, push tags.

## Manual browser checklist (until Playwright e2e exists)
Use a fresh profile / cleared site data for each:
- [ ] sky.com/news: Sourcepoint banner rejected automatically, no wall left, scroll works
- [ ] bbc.com: "I do not agree" path
- [ ] rte.ie: necessary-only path
- [ ] A OneTrust site, a Cookiebot site, a Didomi site, a Usercentrics site
- [ ] A normal page with the word "cookie" in an article (nothing hidden)
- [ ] Popup: kill switch, pause on site, tracker toggle, Scan, Reap
- [ ] Firefox desktop: same popup + auto mode
