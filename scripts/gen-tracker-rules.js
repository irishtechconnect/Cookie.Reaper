'use strict';
// Builds rules/trackers.json (Chrome/Firefox declarativeNetRequest static ruleset) from the .txt lists.
const fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..', 'rules');
const lines = f => fs.readFileSync(path.join(R, f), 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const TYPES = ['script', 'xmlhttprequest', 'image', 'ping', 'sub_frame', 'media', 'font', 'stylesheet', 'websocket', 'other']; // never main_frame
const domains = [...new Set(lines('tracker-domains.txt'))].sort();
const filters = [...new Set(lines('tracker-urlfilters.txt'))];
const rules = []; let id = 1;
for (let i = 0; i < domains.length; i += 100)
  rules.push({ id: id++, priority: 1, action: { type: 'block' },
    condition: { requestDomains: domains.slice(i, i + 100), domainType: 'thirdParty', resourceTypes: TYPES } });
for (const f of filters)
  rules.push({ id: id++, priority: 1, action: { type: 'block' },
    condition: { urlFilter: f, domainType: 'thirdParty', resourceTypes: TYPES } });
fs.writeFileSync(path.join(R, 'trackers.json'), JSON.stringify(rules, null, 2) + '\n');
console.log(`rules/trackers.json: ${rules.length} rules, ${domains.length} domains, ${filters.length} url filters`);
