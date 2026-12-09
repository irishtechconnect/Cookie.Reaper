'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');

function boot({ url = 'https://news.example/story', reply } = {}) {
  const store = { enabled: true, auto: true, strict: true, blockTrackers: true, pausedHosts: [], stats: { rejects: 3, switches: 7, walls: 2 } };
  const calls = { rulesets: [], sent: [] };
  const api = {
    runtime: { getManifest: () => ({ version: '9.9.9' }) },
    storage: {
      local: {
        get: async k => typeof k === 'string' ? { [k]: store[k] } : k === null ? { ...store } : Object.fromEntries(Object.keys(k).map(x => [x, store[x] ?? k[x]])),
        set: async o => { Object.assign(store, o); }
      },
      onChanged: { addListener() { } }
    },
    tabs: { query: async () => [{ id: 1, url }], sendMessage: async (id, msg, opt) => { calls.sent.push(msg.action); return reply ? reply(msg) : { ok: true, consentFound: false }; } },
    scripting: { executeScript: async () => [] },
    webNavigation: { getAllFrames: async () => [{ frameId: 0, url }, { frameId: 5, url: 'https://cdn.privacy-mgmt.com/x' }] },
    declarativeNetRequest: { updateEnabledRulesets: async o => { calls.rulesets.push(o); } }
  };
  const html = fs.readFileSync(path.join(ROOT, 'extension/popup/popup.html'), 'utf8').replace('<script src="popup.js"></script>', '');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.browser = api;
  dom.window.eval(fs.readFileSync(path.join(ROOT, 'extension/popup/popup.js'), 'utf8'));
  return { dom, doc: dom.window.document, store, calls, tick: () => new Promise(r => setTimeout(r, 30)) };
}

test('popup renders state, host, version and lifetime stats', async () => {
  const { doc, tick } = boot(); await tick();
  assert.equal(doc.getElementById('panel').dataset.state, 'armed');
  assert.equal(doc.getElementById('host').textContent, 'news.example');
  assert.equal(doc.getElementById('version').textContent, 'v9.9.9');
  assert.equal(doc.getElementById('stSwitches').textContent, '7');
  assert.equal(doc.getElementById('reapButton').disabled, false);
});

test('kill switch disarms the Reaper and disables REAP', async () => {
  const { doc, store, tick } = boot(); await tick();
  const sw = doc.getElementById('swEnabled'); sw.checked = false; sw.dispatchEvent(new doc.defaultView.Event('change')); await tick();
  assert.equal(store.enabled, false);
  assert.equal(doc.getElementById('panel').dataset.state, 'off');
  assert.equal(doc.getElementById('reapButton').disabled, true);
});

test('pause-on-site stores the host; tracker toggle drives the DNR ruleset', async () => {
  const { doc, store, calls, tick } = boot(); await tick();
  const pause = doc.getElementById('swPause'); pause.checked = true; pause.dispatchEvent(new doc.defaultView.Event('change')); await tick();
  assert.equal(JSON.stringify(store.pausedHosts), '["news.example"]');
  assert.equal(doc.getElementById('panel').dataset.state, 'paused');
  const tr = doc.getElementById('swTrackers'); tr.checked = false; tr.dispatchEvent(new doc.defaultView.Event('change')); await tick();
  assert.equal(JSON.stringify(calls.rulesets.at(-1)), '{"disableRulesetIds":["trackers"]}');
});

test('REAP messages every frame and reports the Sky/Sourcepoint result', async () => {
  const { doc, calls, tick } = boot({ reply: () => ({ ok: true, consentFound: true, cmp: 'Sourcepoint', ruleVerified: true, rejectClicked: true, rejectLabel: 'essential cookies only', acted: true, togglesChanged: 0, wallNodesHidden: 1, wallStillDetected: false }) });
  await tick(); doc.getElementById('reapButton').click(); await tick(); await tick();
  assert.deepEqual(calls.sent, ['reap', 'reap']);
  const out = doc.getElementById('result').textContent;
  assert.match(out, /REAPED/); assert.match(out, /essential cookies only/);
});

test('browser-internal pages are refused cleanly (no crash, buttons disabled)', async () => {
  const { doc, tick } = boot({ url: 'chrome://extensions' }); await tick();
  assert.equal(doc.getElementById('reapButton').disabled, true);
  assert.match(doc.getElementById('host').textContent, /cannot be inspected/);
});
