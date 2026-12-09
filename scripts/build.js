'use strict';
// npm run build  ->  dist/chromium, dist/firefox (+ .zip when the `zip` tool exists). dist/ is gitignored.
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const man = require('../manifest.json'), overlay = require('../manifests/firefox.overlay.json');
const copy = (from, to) => fs.cpSync(path.join(ROOT, from), path.join(to, from), { recursive: true });
fs.rmSync(DIST, { recursive: true, force: true });
for (const target of ['chromium', 'firefox']) {
  const out = path.join(DIST, target); fs.mkdirSync(out, { recursive: true });
  copy('extension', out); copy('rules/trackers.json', out); copy('LICENSE', out);
  const m = target === 'firefox' ? { ...man, ...overlay } : man;
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
  const zip = path.join(DIST, `cookie-reaper-${target}-${man.version}.zip`);
  try { cp.execFileSync('zip', ['-qr', zip, '.'], { cwd: out }); console.log('built', path.relative(ROOT, zip)); }
  catch (_) { console.log('built', path.relative(ROOT, out) + '/ (install `zip` to also get a .zip)'); }
}
