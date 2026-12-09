'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, page } = require('./harness');

// Click recorder: every button records itself in window.__clicks
const rec = `<script>window.__clicks=[];document.addEventListener('click',e=>{const b=e.target.closest('button,[role=button]');if(b)window.__clicks.push(b.id||b.textContent.trim())},true)</script>`;

test('OneTrust: clicks the reject handler, never accept', async () => {
  const { window, engine } = load(page(`
    <div id="onetrust-consent-sdk" style="position:fixed">
      <div id="onetrust-banner-sdk">We use cookies for advertising.
        <button id="onetrust-accept-btn-handler">Accept All Cookies</button>
        <button id="onetrust-reject-all-handler">Reject All</button>
      </div></div>`));
  window.__clicks = [];
  window.document.addEventListener('click', e => window.__clicks.push(e.target.id), true);
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.cmp, 'OneTrust');
  assert.equal(r.rejectClicked, true);
  assert.deepEqual(window.__clicks, ['onetrust-reject-all-handler']);
});

test('Sourcepoint (Sky News): clicks "Essential cookies only" via sp_choice_type_SE', async () => {
  const { window, engine } = load(page(`
    <div class="message"><button class="sp_choice_type_11" title="Accept all" aria-label="Accept all">Accept all</button>
    <button class="sp_choice_type_SE" title="Essential cookies only" aria-label="Essential cookies only">Essential cookies only</button></div>`));
  window.__clicks = [];
  window.document.addEventListener('click', e => window.__clicks.push(e.target.className), true);
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.cmp, 'Sourcepoint');
  assert.equal(r.ruleVerified, true);
  assert.deepEqual(window.__clicks, ['sp_choice_type_SE']);
});

test('BBC style: generic "I do not agree" inside a fixed dialog', async () => {
  const { window, engine } = load(page(`
    <div role="dialog" style="position:fixed">Your cookie choices: we use cookies and similar tech.
      <button id="yes">I agree</button><button id="no">I do not agree</button></div>`));
  window.__clicks = [];
  window.document.addEventListener('click', e => window.__clicks.push(e.target.id), true);
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.rejectClicked, true);
  assert.deepEqual(window.__clicks, ['no']);
});

test('No reject button: switches OFF pre-enabled optional toggles, keeps essential, saves', async () => {
  const { window, doc, engine } = load(page(`
    <div role="dialog" style="position:fixed"><p>Cookie preferences and consent</p>
      <label>Strictly necessary <input id="ess" type="checkbox" checked disabled></label>
      <label>Analytics <input id="ana" type="checkbox" checked></label>
      <label>Advertising partners <input id="ads" type="checkbox" checked></label>
      <label>Personalisation <input id="per" type="checkbox"></label>
      <button id="accept">Accept all</button><button id="save">Save preferences</button></div>`));
  window.__clicks = [];
  doc.addEventListener('click', e => window.__clicks.push(e.target.id), true);
  const r = await engine.reapOnce({ manual: true });
  assert.equal(doc.getElementById('ess').checked, true, 'essential untouched');
  assert.equal(doc.getElementById('ana').checked, false);
  assert.equal(doc.getElementById('ads').checked, false);
  assert.equal(r.togglesChanged, 2);
  assert.equal(r.saveClicked, true);
  assert.ok(!window.__clicks.includes('accept'), 'accept-all must never be clicked');
});

test('ARIA switches (role=switch) are turned off', async () => {
  const { doc, engine } = load(page(`
    <div aria-modal="true" role="dialog" style="position:fixed">Privacy settings: cookies and consent
      <div>Marketing cookies <button role="switch" aria-checked="true" id="m"></button></div>
      <button id="save">Save and close</button></div>
    <script>document.getElementById('m').addEventListener('click',e=>e.target.setAttribute('aria-checked','false'))</script>`));
  doc.getElementById('m').addEventListener('click', e => e.target.setAttribute('aria-checked', 'false'));
  await engine.reapOnce({ manual: true });
  assert.equal(doc.getElementById('m').getAttribute('aria-checked'), 'false');
});

test('Open shadow DOM (Usercentrics style) is pierced', async () => {
  const { window, doc, engine } = load(page(`<div id="usercentrics-root"></div>`));
  const root = doc.getElementById('usercentrics-root').attachShadow({ mode: 'open' });
  root.innerHTML = `<div>cookies<button data-testid="uc-accept-all-button">Accept all</button><button data-testid="uc-deny-all-button">Deny</button></div>`;
  window.__clicks = [];
  root.addEventListener('click', e => window.__clicks.push(e.target.getAttribute('data-testid')), true);
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.cmp, 'Usercentrics');
  assert.deepEqual(window.__clicks, ['uc-deny-all-button']);
});

test('Stuck wall: hides overlay and restores scrolling', async () => {
  const { doc, engine } = load(page(`
    <div id="wall" role="dialog" style="position:fixed">We value your privacy. Cookies and consent. <button>Accept</button></div>`));
  doc.documentElement.style.overflow = 'hidden';
  const r = await engine.reapOnce({ manual: true });
  assert.ok(r.wallNodesHidden >= 1);
  assert.equal(doc.getElementById('wall').style.display, 'none');
  assert.equal(doc.documentElement.style.overflow, 'auto');
});

test('FALSE POSITIVE GUARD: a cookie recipe page is left completely alone', async () => {
  const { doc, engine } = load(page(`
    <article class="cookie-recipe"><h1>Best chocolate chip cookie recipe</h1>
      <p>Accept no substitutes. Our cookie privacy policy: eat them warm. Your choices: nuts?
      <label>Add walnuts <input id="nuts" type="checkbox" checked></label></p>
      <button id="go">Save recipe</button></article>`));
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.consentFound, false);
  assert.equal(r.acted, false);
  assert.equal(doc.getElementById('nuts').checked, true);
  assert.notEqual(doc.querySelector('.cookie-recipe').style.display, 'none');
});

test('Page with no consent UI: nothing happens', async () => {
  const { engine } = load(page(`<h1>Hello</h1><button>Subscribe</button>`));
  const r = await engine.reapOnce({ manual: true });
  assert.equal(r.consentFound, false);
  assert.equal(r.acted, false);
});

test('scan() is read-only and counts pre-enabled switches', () => {
  const { doc, engine } = load(page(`
    <div role="dialog" style="position:fixed">Cookie settings consent
      <label>Analytics <input type="checkbox" checked></label><label>Ads <input type="checkbox" checked></label></div>`));
  const s = engine.scan();
  assert.equal(s.preEnabledSwitches, 2);
  assert.equal(doc.querySelectorAll('input:checked').length, 2, 'scan must not change anything');
});

test('Essential switch that is NOT disabled is still left on (label-based protection)', async () => {
  const { doc, engine } = load(page(`
    <div role="dialog" style="position:fixed">Cookie preferences consent
      <label>Strictly necessary cookies <input id="ess" type="checkbox" checked></label>
      <label>Analytics <input id="ana" type="checkbox" checked></label>
      <button>Save preferences</button></div>`));
  const r = await engine.reapOnce({ manual: true });
  assert.equal(doc.getElementById('ess').checked, true);
  assert.equal(doc.getElementById('ana').checked, false);
  assert.equal(r.togglesChanged, 1);
});
