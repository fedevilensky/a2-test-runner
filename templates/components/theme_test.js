// Run with: node templates/components/theme_test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('templates/components/theme.templ', 'utf8');
const script = source.match(/const themeInit = `<script>([\s\S]*?)<\/script>`/)[1];

function environment(storage, systemLight = false) {
  const documentEvents = {};
  const windowEvents = {};
  const root = {
    attributes: {},
    getAttribute(name) { return this.attributes[name] || null; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
  const button = {
    attributes: {},
    addEventListener(type, callback) { this[type] = callback; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
  const document = {
    documentElement: root,
    getElementById(id) { return id === 'theme-toggle' ? button : null; },
    addEventListener(type, callback) { documentEvents[type] = callback; },
  };
  const window = {
    matchMedia() { return {matches: systemLight}; },
    addEventListener(type, callback) { windowEvents[type] = callback; },
  };
  vm.runInNewContext(script, {document, window, localStorage: storage});
  documentEvents.DOMContentLoaded();
  return {root, button, windowEvents};
}

let value = null;
const views = [];
function makeStorage() {
  let owner;
  return {
    setOwner(view) { owner = view; },
    getItem() { return value; },
    setItem(key, next) {
      if (value === next) return;
      value = next;
      for (const view of views) if (view !== owner) view.windowEvents.storage({key, newValue: next});
    },
  };
}
for (let i = 0; i < 2; i++) {
  const storage = makeStorage();
  const view = environment(storage, true);
  storage.setOwner(view);
  views.push(view);
}
const [shell, report] = views;
assert.equal(shell.root.getAttribute('data-theme'), 'light');
report.button.click();
for (const view of views) {
  assert.equal(view.root.getAttribute('data-theme'), 'dark');
  assert.equal(view.button.attributes['aria-label'], 'Switch to light theme');
  assert.equal(view.button.attributes['aria-pressed'], 'true');
}
shell.button.click();
assert.equal(report.root.getAttribute('data-theme'), 'light');
assert.equal(value, 'light');
const offline = environment({getItem() { throw Error('unavailable'); }, setItem() { throw Error('unavailable'); }});
offline.button.click();
assert.equal(offline.root.getAttribute('data-theme'), 'light');
assert.equal(offline.button.attributes['aria-pressed'], 'false');
console.log('Theme synchronization and standalone toggle passed');
