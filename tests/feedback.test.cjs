const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadSite() {
  class Element {
    constructor() { this.children = []; this.listeners = {}; this.style = {}; this.dataset = {}; this.value = ''; }
    add(item) { this.children.push(item); }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = [...items]; }
    setAttribute() {}
    removeAttribute() {}
    addEventListener(type, fn) { this.listeners[type] = fn; }
    scrollIntoView() {}
  }
  const elements = new Map();
  const document = {
    getElementById(id) { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); },
    createElement() { return new Element(); },
    querySelectorAll() { return []; }
  };
  const context = { document, location: { hostname: 'localhost' }, URLSearchParams,
    Option: function(text, value) { this.text = text; this.value = value; } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), context);
  return id => document.getElementById(id);
}
test('editing feedback removes the previously prepared issue link', () => {
  const el = loadSite();
  el('feedbackApp').value = 'ForgeDesk';
  el('feedbackPlatform').value = 'Android';
  el('feedbackVersion').value = '0.1.0-beta.1';
  el('feedbackText').value = 'Initial report';
  el('feedbackForm').onsubmit({ preventDefault() {} });
  assert.match(el('feedbackStatus').children[1].href, /GloriaIesu-ForgeDesk/);
  el('feedbackText').value = 'Updated report';
  el('feedbackForm').listeners.input();
  assert.equal(el('feedbackStatus').children.length, 0);
});
test('changing the selected app clears a prepared issue', () => {
  const el = loadSite();
  el('feedbackStatus').append('old link');
  el('feedbackApp').value = 'TaskLoom';
  el('feedbackApp').onchange();
  assert.equal(el('feedbackStatus').children.length, 0);
});
