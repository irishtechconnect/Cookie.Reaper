'use strict';
// Cookie Reaper background: defaults, lifetime stats, toolbar badge. No network access.
const api = globalThis.browser ?? globalThis.chrome;
const DEFAULTS = { enabled: true, auto: true, strict: true, blockTrackers: true, pausedHosts: [] };
const ZERO = { rejects: 0, switches: 0, walls: 0 };
const badge = {}; // tabId -> count (resets on navigation)
let queue = Promise.resolve(); // serialise stat writes from many frames

api.runtime.onInstalled.addListener(async () => {
  const cur = await api.storage.local.get(null);
  const missing = Object.fromEntries(Object.entries({ ...DEFAULTS, stats: ZERO }).filter(([k]) => !(k in cur)));
  if (Object.keys(missing).length) await api.storage.local.set(missing);
  try {
    const on = (cur.blockTrackers ?? DEFAULTS.blockTrackers);
    await api.declarativeNetRequest.updateEnabledRulesets(on ? { enableRulesetIds: ['trackers'] } : { disableRulesetIds: ['trackers'] });
  } catch (_) { /* DNR unavailable */ }
});

api.runtime.onMessage.addListener((m, sender) => {
  if (m?.type !== 'CR_REPORT') return;
  const add = (m.rejects || 0) + (m.switches || 0) + (m.walls || 0);
  queue = queue.then(async () => {
    const { stats = ZERO } = await api.storage.local.get('stats');
    await api.storage.local.set({ stats: {
      rejects: stats.rejects + (m.rejects || 0), switches: stats.switches + (m.switches || 0), walls: stats.walls + (m.walls || 0) } });
    const tabId = sender.tab?.id;
    if (tabId != null && add) {
      badge[tabId] = (badge[tabId] || 0) + add;
      await api.action.setBadgeBackgroundColor({ tabId, color: '#5ec6d0' });
      await api.action.setBadgeText({ tabId, text: String(badge[tabId]) });
    }
  }).catch(() => { });
});

api.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') { delete badge[tabId]; api.action.setBadgeText({ tabId, text: '' }).catch(() => { }); }
});
api.tabs.onRemoved.addListener(tabId => { delete badge[tabId]; });
