# Adding or fixing a CMP rule

Rules are plain objects in `extension/content/cmp-rules.js`:

```js
{ id: 'example', name: 'Example CMP', verified: false,
  detect: ['#example-banner'],            // proves the CMP is in THIS frame/document
  reject: ['#example-reject'],            // explicit reject / necessary-only button
  rejectByLabel: false,                   // true = only click if the text looks like a rejection
  manage: ['#example-settings'],          // opens the preferences panel (optional)
  save:   ['#example-save'],              // confirms preferences (optional)
  hide:   ['#example-banner', '.example-backdrop'] }
```

## Steps
1. Open the site with a fresh profile (or clear its cookies). Right-click the reject button → Inspect. Prefer stable `id`/`data-*` over generated class names.
2. If the CMP is inside an iframe, the rule runs *in that frame*: `detect`/`reject` are matched in the iframe's document. Put the `iframe[...]` selector in `hide` so the parent frame can hide it.
3. Shadow DOM (open) is searched automatically.
4. Add a fixture + test in `tests/engine.test.js` mirroring the real markup (copy the real HTML, trim it).
5. `npm run check`. Then test in a real browser and set `verified: true` **only** after it works on the live site.
6. Mention the site + date you verified in the PR.

Do not add selectors that match generic page content (`.button`, `[class*=cookie]`): the generic path already handles unknown CMPs safely.
