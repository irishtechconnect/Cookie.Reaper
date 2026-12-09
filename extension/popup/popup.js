'use strict';
const api = globalThis.browser ?? globalThis.chrome;
const $ = s => document.querySelector(s);
const ENGINE_FILES = ['extension/content/cmp-rules.js', 'extension/content/reaper-engine.js'];
const DEFAULTS = { enabled: true, auto: true, strict: true, blockTrackers: true, pausedHosts: [] };

let settings = { ...DEFAULTS };
let host = '';
let canInspect = false;

// ---------- rendering ----------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function message(text) { $('#result').replaceChildren(el('p', 'status', text)); }
function report(title, lines, note) {
  const box = $('#result'); box.replaceChildren(el('p', 'report-title', title));
  const ul = el('ul', 'report-list'); lines.forEach(l => ul.append(el('li', '', l))); box.append(ul);
  if (note) box.append(el('p', 'report-note', note));
  $('#reportBox').open = true;
}
function paint() {
  const paused = host && settings.pausedHosts.includes(host);
  const state = !settings.enabled ? 'off' : paused ? 'paused' : 'armed';
  $('#panel').dataset.state = state;
  $('#statePill').textContent = { off: 'DISARMED', paused: 'PAUSED HERE', armed: 'ARMED' }[state];
  $('#heroSub').textContent = {
    off: 'Kill switch is on. Nothing will be touched.',
    paused: 'Auto-reap skips this site. REAP still works if you press it.',
    armed: settings.auto ? 'Auto-reaping consent walls on this site.' : 'Auto mode is off. Press REAP to clear this page.'
  }[state];
  $('#host').textContent = canInspect ? host : 'This page cannot be inspected';
  $('#swEnabled').checked = settings.enabled;
  $('#swAuto').checked = settings.auto;
  $('#swTrackers').checked = settings.blockTrackers;
  $('#swStrict').checked = settings.strict;
  $('#swPause').checked = !!paused;
  $('#swPause').disabled = !canInspect;
  $('#reapButton').disabled = !settings.enabled || !canInspect;
  $('#scanButton').disabled = !canInspect;
}
function paintStats(stats = {}) {
  $('#stRejects').textContent = stats.rejects || 0;
  $('#stSwitches').textContent = stats.switches || 0;
  $('#stWalls').textContent = stats.walls || 0;
}

// ---------- settings ----------
async function save(patch) { settings = { ...settings, ...patch }; await api.storage.local.set(patch); paint(); }
async function setTrackers(on) {
  await save({ blockTrackers: on });
  try { await api.declarativeNetRequest.updateEnabledRulesets(on ? { enableRulesetIds: ['trackers'] } : { disableRulesetIds: ['trackers'] }); }
  catch (e) { message('Could not change tracker blocking: ' + (e?.message || e)); }
}
$('#swEnabled').addEventListener('change', e => save({ enabled: e.target.checked }));
$('#swAuto').addEventListener('change', e => save({ auto: e.target.checked }));
$('#swStrict').addEventListener('change', e => save({ strict: e.target.checked }));
$('#swTrackers').addEventListener('change', e => setTrackers(e.target.checked));
$('#swPause').addEventListener('change', e => {
  const set = new Set(settings.pausedHosts); e.target.checked ? set.add(host) : set.delete(host);
  save({ pausedHosts: [...set] });
});

// ---------- tab + frames ----------
async function getTab() { const [t] = await api.tabs.query({ active: true, currentWindow: true }); return t; }
async function runAcrossFrames(action) {
  const tab = await getTab();
  if (!/^https?:/.test(tab?.url || '')) throw new Error('Open a normal website tab first.');
  let warning = '';
  try { await api.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ENGINE_FILES }); }
  catch (e) { warning = e?.message || 'Some frames could not be injected.'; }
  let frames;
  try { frames = await api.webNavigation.getAllFrames({ tabId: tab.id }); } catch (_) { frames = null; }
  if (!frames?.length) frames = [{ frameId: 0, url: tab.url }];
  const responses = await Promise.all(frames.map(async f => {
    let h = 'frame ' + f.frameId; try { h = new URL(f.url).hostname || 'about:blank'; } catch (_) { /* keep */ }
    try { return { frameId: f.frameId, frameHost: h, ...(await api.tabs.sendMessage(tab.id, { type: 'COOKIE_REAPER_FRAME_ACTION', action }, { frameId: f.frameId })) }; }
    catch (e) { return { ok: false, frameId: f.frameId, frameHost: h, error: e?.message || 'unreachable' }; }
  }));
  return { responses, warning };
}
function summarize(responses, action, warning) {
  const ok = responses.filter(r => r.ok), found = ok.filter(r => r.consentFound);
  const sum = k => ok.reduce((n, r) => n + (r[k] || 0), 0);
  const clicked = ok.filter(r => r.rejectClicked);
  const cmps = [...new Set(found.map(r => `${r.cmp} (${r.frameHost})`))];
  const lines = [`Frames reached: ${ok.length}/${responses.length}`, `Consent UI: ${found.length ? cmps.join('; ') : 'none detected'}`];
  if (action === 'scan') {
    const pre = sum('preEnabledSwitches');
    if (found.length) lines.push(`Reject control: ${found.some(r => r.rejectTargetFound) ? found.find(r => r.rejectTargetFound).rejectLabel : 'not found'}`, `Pre-enabled switches: ${pre}`);
    if (found.some(r => r.ruleVerified === false)) lines.push('CMP rule is unverified; please report if it fails.');
    return { title: found.length ? 'Consent interface found' : 'Nothing to reap', lines, note: warning ? 'Note: ' + warning.slice(0, 140) : '' };
  }
  lines.push(`Rejected: ${clicked.length ? clicked.map(r => `"${r.rejectLabel}"`).join(', ') : 'no explicit reject button'}`,
    `Switches turned off: ${sum('togglesChanged')}`, `Preferences saved: ${ok.some(r => r.saveClicked) ? 'yes' : 'no'}`,
    `Wall elements hidden: ${sum('wallNodesHidden')}`);
  const left = ok.filter(r => r.wallStillDetected).length;
  if (left) lines.push(`Frames still showing a wall: ${left}`);
  if (responses.length > ok.length) lines.push(`Unreachable frames: ${responses.length - ok.length}`);
  const acted = ok.some(r => r.acted);
  return {
    title: !found.length ? 'Nothing to reap' : acted ? (left ? 'Partly reaped' : 'REAPED') : 'No safe action found', lines,
    note: found.length ? 'A click is not proof the site stored your choice server-side. Reload to confirm.' : (warning ? 'Note: ' + warning.slice(0, 140) : '')
  };
}
async function perform(action) {
  const btn = action === 'scan' ? $('#scanButton') : $('#reapButton');
  btn.disabled = true; message(action === 'scan' ? 'Scanning this tab and its frames…' : 'Reaping…');
  try { const { responses, warning } = await runAcrossFrames(action); const o = summarize(responses, action, warning); report(o.title, o.lines, o.note); }
  catch (e) { message(e?.message || 'Cookie Reaper could not inspect this tab.'); }
  finally { paint(); }
}
$('#scanButton').addEventListener('click', () => perform('scan'));
$('#reapButton').addEventListener('click', () => perform('reap'));

// ---------- init ----------
(async function init() {
  $('#version').textContent = 'v' + api.runtime.getManifest().version;
  try { settings = { ...DEFAULTS, ...(await api.storage.local.get(DEFAULTS)) }; paintStats((await api.storage.local.get('stats')).stats); } catch (_) { /* defaults */ }
  try { const t = await getTab(); canInspect = /^https?:/.test(t?.url || ''); host = canInspect ? new URL(t.url).hostname : ''; } catch (_) { /* leave blank */ }
  paint();
  api.storage.onChanged.addListener(c => { if (c.stats) paintStats(c.stats.newValue); });
})();
