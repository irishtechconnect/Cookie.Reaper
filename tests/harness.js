'use strict';
// jsdom harness: loads the real rule table + engine into a fixture page.
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function load(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/' });
  const { window } = dom;
  // jsdom has no layout: give every element a box and implement innerText.
  window.Element.prototype.getBoundingClientRect = function () { return { width: 300, height: 120, top: 0, left: 0, right: 300, bottom: 120 }; };
  Object.defineProperty(window.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
  window.__CR_NO_AUTO__ = true; // tests drive the engine directly
  window.eval(read('extension/content/cmp-rules.js'));
  window.eval(read('extension/content/reaper-engine.js'));
  return { window, doc: window.document, engine: window.__COOKIE_REAPER_API__ };
}
const page = body => `<!doctype html><html><head></head><body>${body}</body></html>`;
module.exports = { load, page };
