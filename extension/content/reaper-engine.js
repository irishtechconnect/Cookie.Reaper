'use strict';
/*
 * Cookie Reaper engine (v6).
 *  - Auto mode: watches the page at load and reaps consent walls without a click.
 *  - Manual mode: popup sends COOKIE_REAPER_FRAME_ACTION (scan | reap) to every frame.
 *  - Never clicks "accept". Only reject / necessary-only / save-after-switching-off.
 *  - Everything is local. No network calls.
 */
(() => {
  if (globalThis.__COOKIE_REAPER_ENGINE_V6__) return;
  globalThis.__COOKIE_REAPER_ENGINE_V6__ = true;

  const api = globalThis.browser ?? globalThis.chrome;
  const RULES = globalThis.__CR_CMP_RULES__ || [];
  const DEFAULTS = { enabled: true, auto: true, strict: true, pausedHosts: [] };
  const STYLE_ID = 'cookie-reaper-preflash';

  // ---------- text rules ----------
  const norm = v => String(v || '').toLowerCase().replace(/[\u2018\u2019]/g, "'")
    .replace(/[.!?\u2026]+/g, ' ').replace(/\s+/g, ' ').trim();

  const consentRx = /cookie|consent|gdpr|privacy|tracking|personal data|legitimate interest|your choices|data preferences|partners/i;
  const consentActionRx = /accept|agree|reject|decline|allow|manage|preferences|settings|choices|save|necessary|refuse|deny/i;
  const optionalRx = /advert|marketing|analytic|measurement|personali[sz]|profil|target|social|third.?party|performance|functional|vendor|legitimate interest|data sharing|share my data|sale of|optional|non.?essential|audience|content|store and.?or access|device information|statistic|preference|ads\b/i;
  const essentialRx = /strictly necessary|essential|always active|always on|required|necessary for|security|fraud prevention|authentication|session|load balancing/i;
  const manageRx = /^(manage|view|more|show|customi[sz]e|cookie|privacy|your|set|change)\b.*(options|preferences|settings|choices|consent|purposes|cookies)$|^(more options|options|settings|preferences|manage|customi[sz]e)$|^(einstellungen|verwalten|param[eè]tres|personnaliser|configurar|gestisci|instellingen)$/i;
  const saveRx = /^(save( my)?( choices| preferences| settings| selection)?|save (and|&) (exit|close|continue)|confirm( my)?( choices| preferences| selection)|apply (choices|settings)|submit preferences|update preferences|continue with selected|accept selected|allow selection|speichern|enregistrer|guardar|salva|opslaan)$/i;

  const REJECT_PHRASES = [
    'essential cookies only', 'allow only necessary', 'allow only strictly necessary', 'allow only essential',
    'allow necessary( cookies)?( only)?', 'accept (only )?(necessary|essential|required)( cookies)?( only)?',
    'reject all', 'reject optional', 'reject non.?essential', 'reject all cookies', 'reject( cookies)?', 'decline all',
    'decline optional', 'decline( cookies)?', 'deny all', 'deny optional', 'deny( all cookies)?', 'refuse all', 'refuse optional',
    'i do not agree', "i don't agree", 'do not agree', "don't agree", 'disagree', 'only necessary', 'necessary only',
    'necessary cookies only', 'use necessary cookies only', 'continue without accepting', 'continue without agreeing',
    'no thanks', 'opt out( of all)?', 'do not sell or share my personal information',
    'alle ablehnen', 'nur notwendige', 'nur erforderliche', 'ablehnen',
    'tout refuser', 'refuser tout', 'continuer sans accepter', 'refuser',
    'rechazar todo', 'rechazar todas', 'solo necesarias', 'rechazar',
    'rifiuta tutto', 'rifiuta tutti', 'solo necessari', 'rifiuta',
    'alles weigeren', 'weiger alles', 'alleen noodzakelijke', 'rejeitar tudo', 'rejeitar todos', 'apenas necess\u00e1rios'
  ];
  const rejectRx = new RegExp('^(' + REJECT_PHRASES.join('|') + ')$', 'i');

  // ---------- DOM helpers ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const isEl = n => !!n && n.nodeType === 1;

  function visible(el) {
    if (!isEl(el) || !el.isConnected) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  const label = el => norm(el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.textContent || el.value || '');

  /** querySelectorAll that also descends into OPEN shadow roots (e.g. Usercentrics). */
  function deepAll(selector, root = document) {
    const out = [];
    const walk = r => {
      try { r.querySelectorAll(selector).forEach(e => out.push(e)); } catch (_) { /* bad selector */ }
      for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot);
    };
    walk(root);
    return out;
  }
  const firstOf = (selectors, filter = () => true) => {
    for (const sel of selectors || []) for (const el of deepAll(sel)) if (filter(el)) return el;
    return null;
  };

  function controls(root = document) {
    return deepAll('button,[role="button"],input[type="button"],input[type="submit"],a[role="button"]', root).filter(visible);
  }

  function isOverlay(el) {
    for (let p = el, i = 0; p && p !== document.body && p !== document.documentElement && i < 8; p = p.parentElement, i++) {
      const s = getComputedStyle(p);
      if (s.position === 'fixed' || s.position === 'sticky') return true;
      if (p.matches('[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog[open]')) return true;
    }
    return false;
  }

  // ---------- CMP + consent root detection ----------
  function matchRule() {
    return RULES.find(r => r.detect.some(sel => deepAll(sel).length > 0)) || null;
  }

  function genericRoots(deep) {
    const sel = '[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog[open],' +
      '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[id*="gdpr" i],[class*="gdpr" i],' +
      '[id*="privacy" i],[class*="privacy" i],[id*="cmp" i],iframe[title*="consent" i],iframe[title*="privacy" i],iframe[src*="consent" i]';
    let cands = [...document.querySelectorAll(sel)];
    if (deep) {
      // Manual reap only (heavier): any fixed/sticky box that talks about consent.
      for (const el of document.querySelectorAll('div,section,aside,form,dialog')) {
        const p = getComputedStyle(el).position;
        if (p === 'fixed' || p === 'sticky') cands.push(el);
      }
    }
    const roots = new Set();
    for (const el of cands) {
      if (el === document.body || el === document.documentElement || !visible(el)) continue;
      if (el.tagName === 'IFRAME') { roots.add(el); continue; }
      const text = (el.innerText || '').slice(0, 4000);
      if (!consentRx.test(text) || !consentActionRx.test(text)) continue;
      if (!isOverlay(el)) continue; // normal in-flow content (e.g. a cookie recipe) is never a wall
      roots.add(el);
    }
    return [...roots].sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
  }

  // ---------- actions ----------
  function controlLabel(c) {
    const bits = [c.getAttribute('aria-label'), c.getAttribute('title'), c.closest('label')?.innerText];
    if (c.labels) for (const l of c.labels) bits.push(l.innerText || l.textContent);
    const id = c.getAttribute('aria-labelledby');
    if (id) id.split(/\s+/).forEach(x => bits.push(document.getElementById(x)?.innerText));
    const row = c.closest('[class*="purpose" i],[class*="vendor" i],[class*="category" i],[role="group"],li,tr');
    if (row && (row.innerText || '').length < 350) bits.push(row.innerText);
    if (c.parentElement && (c.parentElement.innerText || '').length < 200) bits.push(c.parentElement.innerText);
    return norm(bits.filter(Boolean).join(' '));
  }
  function isEnabled(c) {
    if (c instanceof HTMLInputElement && (c.type === 'checkbox' || c.type === 'radio')) return c.checked;
    const a = c.getAttribute('aria-checked'); if (a !== null) return a === 'true';
    const p = c.getAttribute('aria-pressed'); if (p !== null) return p === 'true';
    return /(^|[\s_-])(on|active|checked|enabled)([\s_-]|$)/.test(String(c.className || '').toLowerCase());
  }
  function isLocked(c) {
    return c.disabled === true || c.getAttribute('aria-disabled') === 'true' || c.hasAttribute('readonly');
  }
  async function switchOff(c) {
    if (!isEnabled(c) || isLocked(c)) return false;
    c.click();
    await wait(60);
    if (isEnabled(c) && c instanceof HTMLInputElement) {
      c.checked = false;
      c.dispatchEvent(new Event('input', { bubbles: true }));
      c.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (isEnabled(c)) {
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
        c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
    }
    await wait(30);
    return !isEnabled(c);
  }

  function toggleSelector() {
    return 'input[type="checkbox"],[role="switch"],[role="checkbox"],button[aria-pressed],button[aria-checked]';
  }
  /** Enabled, non-essential switches inside the given roots (does not touch them). */
  function preEnabled(roots, strict) {
    const seen = new Set(), out = [];
    for (const root of roots) for (const c of deepAll(toggleSelector(), root)) {
      if (seen.has(c)) continue; seen.add(c);
      if (!isEnabled(c) || isLocked(c)) continue;
      const t = controlLabel(c);
      if (!t || essentialRx.test(t)) continue;
      if (strict || optionalRx.test(t)) out.push(c);
    }
    return out;
  }

  const clickEl = el => { el.click(); };

  function unlockScroll() {
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      if (el.style.overflow === 'hidden') el.style.setProperty('overflow', 'auto', 'important');
      for (const cls of [...el.classList])
        if (/^(no-?scroll|scroll-?lock(ed)?|sp-message-open|modal-open|overflow-hidden|cookie-?(modal|banner)-open)$/i.test(cls)) el.classList.remove(cls);
    }
  }
  function hideNode(el) {
    if (el === document.body || el === document.documentElement || el.dataset?.cookieReaper === 'hidden') return 0;
    el.style.setProperty('display', 'none', 'important');
    el.setAttribute('data-cookie-reaper', 'hidden');
    return 1;
  }
  function hideWall(rule, roots) {
    let n = 0;
    for (const sel of rule?.hide || []) for (const el of deepAll(sel)) n += hideNode(el);
    for (const root of roots) {
      n += hideNode(root);
      // consent backdrops: fixed, large ancestors that carry consent text
      for (let p = root.parentElement, i = 0; p && p !== document.body && i < 4; p = p.parentElement, i++) {
        const s = getComputedStyle(p), r = p.getBoundingClientRect();
        if ((s.position === 'fixed' || s.position === 'sticky') && r.width >= innerWidth * .45 && r.height >= innerHeight * .25 &&
          consentRx.test((p.innerText || '').slice(0, 5000))) n += hideNode(p);
      }
    }
    if (n) unlockScroll();
    return n;
  }

  // ---------- main operation ----------
  async function reapOnce({ manual = false, strict = true } = {}) {
    const rule = matchRule();
    const roots = rule ? [] : genericRoots(manual);
    const res = {
      cmp: rule ? rule.name : (roots.length ? 'Consent UI (generic)' : 'Not identified'),
      ruleId: rule?.id || null, ruleVerified: rule?.verified ?? null,
      consentFound: !!rule || roots.length > 0,
      rejectTargetFound: false, rejectClicked: false, rejectLabel: '',
      togglesChanged: 0, saveClicked: false, wallNodesHidden: 0, wallStillDetected: false, acted: false
    };
    if (!res.consentFound) return res;

    // 1. explicit reject
    let target = null;
    if (rule) {
      target = firstOf(rule.reject, el => !rule.rejectByLabel || rejectRx.test(label(el)));
    } else {
      for (const r of roots) { target = controls(r).find(c => rejectRx.test(label(c))); if (target) break; }
      if (!target) target = controls().find(c => rejectRx.test(label(c)) && roots.some(r => r.contains(c)));
    }
    if (target) {
      res.rejectTargetFound = true; res.rejectLabel = label(target);
      try { clickEl(target); res.rejectClicked = true; await wait(700); } catch (_) { /* ignore */ }
    }

    // 2. no reject button: open preferences, switch off pre-enabled toggles, save
    if (!res.rejectClicked) {
      const scope = () => rule ? [document] : (genericRoots(manual).length ? genericRoots(manual) : roots);
      let manage = rule ? firstOf(rule.manage) : null;
      if (!manage) manage = scope().flatMap(r => controls(r)).find(c => manageRx.test(label(c)) && !rejectRx.test(label(c)));
      let toggles = preEnabled(scope(), strict);
      if (!toggles.length && manage) { clickEl(manage); await wait(600); toggles = preEnabled(scope(), strict); }
      for (const c of toggles) if (await switchOff(c)) res.togglesChanged++;
      if (res.togglesChanged || manage) {
        const save = firstOf(rule?.save) || controls().find(c => saveRx.test(label(c)));
        if (save && res.togglesChanged) { clickEl(save); res.saveClicked = true; await wait(500); }
      }
    }

    // 3. hide whatever is left (only if the CMP did not close itself)
    await wait(200);
    const stillThere = rule ? rule.detect.some(s => deepAll(s).some(visible)) : genericRoots(manual).length > 0;
    if (stillThere || !res.rejectClicked) {
      res.wallNodesHidden = hideWall(rule, rule ? [] : genericRoots(manual));
    }
    res.wallStillDetected = rule ? rule.detect.some(s => deepAll(s).some(visible)) : genericRoots(manual).length > 0;
    res.acted = res.rejectClicked || res.togglesChanged > 0 || res.wallNodesHidden > 0;
    return res;
  }

  function scan() {
    const rule = matchRule();
    const roots = rule ? [] : genericRoots(true);
    const reject = rule ? firstOf(rule.reject, el => !rule.rejectByLabel || rejectRx.test(label(el)))
      : roots.map(r => controls(r).find(c => rejectRx.test(label(c)))).find(Boolean);
    return {
      cmp: rule ? rule.name : (roots.length ? 'Consent UI (generic)' : 'Not identified'),
      ruleId: rule?.id || null, ruleVerified: rule?.verified ?? null,
      consentFound: !!rule || roots.length > 0,
      rejectTargetFound: !!reject, rejectLabel: reject ? label(reject) : '',
      preEnabledSwitches: preEnabled(rule ? [document] : roots, true).length
    };
  }

  const summary = () => (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const describe = r => r.consentFound
    ? [r.rejectClicked ? `Clicked "${r.rejectLabel}".` : '', r.togglesChanged ? `Switched off ${r.togglesChanged} pre-enabled switch(es).` : '',
      r.saveClicked ? 'Saved preferences.' : '', r.wallNodesHidden ? `Hid ${r.wallNodesHidden} wall element(s).` : '',
      r.wallStillDetected ? 'A wall element is still visible.' : ''].filter(Boolean).join(' ') || 'Consent UI found; no safe action available.'
    : 'No consent UI in this frame.';

  // ---------- settings, reporting ----------
  async function loadSettings() {
    try { return { ...DEFAULTS, ...(await api.storage.local.get(DEFAULTS)) }; } catch (_) { return { ...DEFAULTS }; }
  }
  function report(r) {
    try {
      const p = api.runtime.sendMessage({
        type: 'CR_REPORT', host: location.hostname,
        rejects: r.rejectClicked ? 1 : 0, switches: r.togglesChanged || 0, walls: r.wallNodesHidden || 0
      });
      if (p && p.catch) p.catch(() => { });
    } catch (_) { /* extension reloaded */ }
  }

  // ---------- auto mode ----------
  function injectPreflash() {
    if (document.getElementById(STYLE_ID)) return;
    const css = RULES.flatMap(r => r.hide || []).filter(s => !/privacy-mgmt/.test(s))
      .map(s => `${s}{display:none!important}`).join('\n');
    const st = document.createElement('style');
    st.id = STYLE_ID; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
    setTimeout(() => st.remove(), 10000); // never keeps a user-opened privacy manager hidden
  }

  async function startAuto() {
    if (window !== window.top && location.protocol === 'about:') return;
    const s = await loadSettings();
    if (!s.enabled || !s.auto || s.pausedHosts.includes(location.hostname)) return;
    injectPreflash();
    let attempts = 0, busy = false, done = false;
    const attempt = async () => {
      if (busy || done || attempts >= 10) return;
      busy = true; attempts++;
      try {
        const r = await reapOnce({ manual: false, strict: s.strict });
        if (r.acted) { report(r); if (!r.wallStillDetected) done = true; }
      } catch (_) { /* never break the page */ } finally { busy = false; }
    };
    let t; const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(attempt, 250); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    [400, 1500, 4000, 9000].forEach(ms => setTimeout(attempt, ms));
    setTimeout(() => { mo.disconnect(); done = true; }, 30000);
  }

  // ---------- popup bridge ----------
  try {
    api.runtime.onMessage.addListener((m, _s, reply) => {
      if (m?.type !== 'COOKIE_REAPER_FRAME_ACTION') return;
      const base = { ok: true, action: m.action, frameHost: location.hostname, frameUrl: location.href, summaryText: summary() };
      (async () => {
        if (m.action === 'scan') return { ...base, ...scan() };
        const s = await loadSettings();
        const r = await reapOnce({ manual: true, strict: s.strict });
        if (r.acted) report(r);
        return { ...base, ...r, summary: describe(r) };
      })().then(reply).catch(e => reply({ ok: false, frameHost: location.hostname, error: e?.message || 'Frame operation failed' }));
      return true;
    });
  } catch (_) { /* no runtime (tests) */ }

  globalThis.__COOKIE_REAPER_API__ = { reapOnce, scan, matchRule, genericRoots, preEnabled };

  if (api?.storage?.local && !globalThis.__CR_NO_AUTO__) {
    startAuto(); // runs at document_start; the MutationObserver catches banners as they render
  }
})();
