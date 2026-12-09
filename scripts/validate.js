'use strict';
// Fails loudly on the mistakes that cost the most time before. Run: npm run validate
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const errors = [], ok = m => console.log('  ok  ' + m), bad = m => { errors.push(m); console.log('  FAIL ' + m); };
const json = p => { try { return JSON.parse(rd(p)); } catch (e) { bad(`${p} is not valid JSON (${e.message})`); return null; } };

const pkg = json('package.json'), man = json('manifest.json');
if (pkg && man) pkg.version === man.version ? ok(`version ${man.version} matches in package.json + manifest.json`) : bad(`version mismatch: package ${pkg.version} vs manifest ${man.version}`);

// every file the manifest points at must exist
const refs = [];
if (man) {
  Object.values(man.icons || {}).forEach(f => refs.push(f));
  refs.push(man.action?.default_popup, man.background?.service_worker);
  (man.content_scripts || []).forEach(c => (c.js || []).forEach(f => refs.push(f)));
  (man.declarative_net_request?.rule_resources || []).forEach(r => refs.push(r.path));
  const missing = refs.filter(f => f && !fs.existsSync(path.join(ROOT, f)));
  missing.length ? bad('manifest references missing files: ' + missing.join(', ')) : ok(`all ${refs.filter(Boolean).length} manifest file references exist`);
  const hostAll = (man.host_permissions || []).length > 0;
  hostAll && ok('host_permissions present (needed for cross-origin CMP frames)');
}
// popup html refs
const popup = rd('extension/popup/popup.html');
for (const m of popup.matchAll(/(?:src|href)="([^"#]+)"/g))
  fs.existsSync(path.join(ROOT, 'extension/popup', m[1])) || bad('popup.html references missing ' + m[1]);
ok('popup.html asset references checked');

// JS syntax
const js = []; (function walk(d) { for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
  const p = path.join(d, f.name); f.isDirectory() ? walk(p) : p.endsWith('.js') && js.push(p); } })('extension');
for (const f of js) { try { new vm.Script(rd(f), { filename: f }); } catch (e) { bad(`${f}: ${e.message}`); } }
ok(`${js.length} extension scripts parse`);

// NO TELEMETRY: the extension code may not contain any network API
const net = /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts)\b\s*\(?/;
for (const f of js) rd(f).split('\n').forEach((line, i) => {
  if (/^\s*(\/\/|\*)/.test(line)) return;
  if (net.test(line.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, ''))) bad(`${f}:${i + 1} uses a network API: ${line.trim()}`);
});
ok('no network APIs in extension code (no-telemetry promise enforced)');

// tracker ruleset sanity
const rules = json('rules/trackers.json');
if (rules) {
  const ids = rules.map(r => r.id);
  new Set(ids).size === ids.length ? ok(`${rules.length} DNR rules, unique ids`) : bad('duplicate DNR rule ids');
  rules.some(r => (r.condition.resourceTypes || []).includes('main_frame')) ? bad('a rule blocks main_frame (would break navigation)') : ok('no rule blocks top-level navigation');
  const doms = rules.flatMap(r => r.condition.requestDomains || []);
  const cmp = ['privacy-mgmt.com', 'onetrust.com', 'cookielaw.org', 'cookiebot.com', 'didomi.io', 'usercentrics.eu', 'consensu.org', 'quantcast.com'];
  const hit = doms.filter(d => cmp.some(c => d === c || d.endsWith('.' + c)));
  hit.length ? bad('tracker list blocks CMP domains the Reaper needs: ' + hit.join(', ')) : ok('tracker list does not block any CMP domain');
  const src = fs.readFileSync(path.join(ROOT, 'rules/tracker-domains.txt'), 'utf8').split('\n').map(s => s.trim()).filter(s => s && s[0] !== '#');
  [...new Set(src)].sort().join() === [...new Set(doms)].sort().join() ? ok('trackers.json is up to date with tracker-domains.txt') : bad('trackers.json is stale: run npm run rules');
}
// CMP rule table
const sandbox = {}; vm.runInNewContext(rd('extension/content/cmp-rules.js'), { globalThis: sandbox });
const table = sandbox.__CR_CMP_RULES__ || [];
const dupe = table.map(r => r.id).filter((x, i, a) => a.indexOf(x) !== i);
dupe.length ? bad('duplicate CMP rule ids: ' + dupe) : ok(`${table.length} CMP rules (${table.filter(r => r.verified).length} verified against real captures)`);
let doc = null; try { doc = new (require('jsdom').JSDOM)('').window.document; } catch (_) { console.log('  skip selector syntax check (run npm install for jsdom)'); }
for (const r of table) { if (!r.detect?.length || !r.reject?.length) bad(`CMP rule ${r.id} needs detect + reject`);
  if (doc) for (const s of [...r.detect, ...r.reject, ...(r.hide || [])]) { try { doc.querySelector(s); } catch (_) { bad(`CMP rule ${r.id}: invalid selector ${s}`); } } }

console.log(errors.length ? `\n${errors.length} problem(s).` : '\nAll checks passed.');
process.exit(errors.length ? 1 : 0);
