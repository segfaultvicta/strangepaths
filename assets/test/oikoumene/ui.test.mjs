import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";

import { STORAGE_KEY, serializeState } from "../../js/oikoumene/state.js";
import { createSiteButtons, createPersistence, safeStorage, createPanelToggles, createPinGlow, pinNearness, SPOT_GLOW_RANGE } from "../../js/oikoumene/ui.js";

// ---- Minimal fake DOM: attribute queries, dataset, listeners and the few properties ui.js uses ----

const camel = name => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

class FakeElement {
  constructor(tag, attributes = {}) {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.listeners = {};
    this.style = {};
    this.className = "";
    this.value = "";
    this.textContent = "";
    this.clientWidth = 0;
    this.ownerDocument = fakeDocument;
    for (const [name, value] of Object.entries(attributes)) this.setAttribute(name, value);
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name.startsWith("data-")) this.dataset[camel(name.slice(5))] = String(value);
  }
  getAttribute(name) {
    return name in this.attributes ? this.attributes[name] : null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(listener => listener !== fn);
  }
  dispatch(type, init = {}) {
    const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...init };
    for (const fn of [...(this.listeners[type] ?? [])]) fn(event);
    return event;
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, right: this.clientWidth, bottom: 0, width: this.clientWidth, height: 0 };
  }
  // Supports only the "[name]" form that ui.js uses.
  querySelectorAll(selector) {
    const name = selector.slice(1, -1);
    const found = [];
    const walk = node => {
      for (const child of node.children) {
        if (name in child.attributes) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  focus() {
    this.focusCount = (this.focusCount ?? 0) + 1;
  }
  contains(node) {
    return node === this || this.children.some(child => child.contains(node));
  }
}

const fakeDocument = { createElement: tag => new FakeElement(tag), activeElement: null };

// The globe's five site buttons under one root.
function makeSiteButtons() {
  const root = new FakeElement("div");
  const buttons = ["near", "pole", "rim", "far", "alsos"].map(key => new FakeElement("button", { "data-site": key }));
  root.children.push(...buttons);
  const chosen = [];
  const sites = createSiteButtons(root, { onSite: key => chosen.push(key) });
  return { sites, buttons, chosen };
}

// ---- Window stub for the pagehide listener ----

const fakeWindow = {
  listeners: {},
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter(f => f !== fn); },
  fire(type) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ type }); },
};

const memoryStorage = (value = null) => ({
  value,
  writes: [],
  read() { return this.value; },
  write(text) { this.writes.push(text); },
});

afterEach(() => {
  mock.timers.reset();
  delete globalThis.window;
});

// ---- Persistence ----

test("createPersistence coalesces saves: one write 2000 ms after the first save, carrying the latest state", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window = fakeWindow;
  const storage = memoryStorage();
  const persistence = createPersistence(storage);

  persistence.save({ n: 1 });
  mock.timers.tick(1500);
  persistence.save({ n: 2 });
  mock.timers.tick(499);
  assert.deepEqual(storage.writes, [], "nothing is written before the 2000 ms delay");
  mock.timers.tick(1);
  assert.deepEqual(storage.writes, [serializeState({ n: 2 })]);

  mock.timers.tick(10000);
  assert.equal(storage.writes.length, 1, "no further write without a new save");
  persistence.destroy();
});

test("createPersistence flushes the pending state on pagehide, without waiting for the timer", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window = fakeWindow;
  const storage = memoryStorage();
  const persistence = createPersistence(storage);

  persistence.save({ n: 7 });
  fakeWindow.fire("pagehide");
  assert.deepEqual(storage.writes, [serializeState({ n: 7 })]);
  mock.timers.tick(2000);
  assert.equal(storage.writes.length, 1, "the cancelled timer does not write again");
  persistence.destroy();
});

test("createPersistence flushes on destroy and removes its pagehide listener", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window = fakeWindow;
  const storage = memoryStorage();
  const persistence = createPersistence(storage);

  persistence.save({ n: 3 });
  persistence.destroy();
  assert.deepEqual(storage.writes, [serializeState({ n: 3 })]);
  assert.deepEqual(fakeWindow.listeners.pagehide, [], "pagehide listener removed");
  mock.timers.tick(5000);
  assert.equal(storage.writes.length, 1);
});

test("createPersistence reads through the storage it was given", () => {
  const persistence = createPersistence(memoryStorage("{\"site\":\"rim\"}"));
  assert.equal(persistence.read(), "{\"site\":\"rim\"}");
});

// ---- safeStorage ----

test("safeStorage round-trips through the storage area under the observatory key", () => {
  const store = new Map();
  const area = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  };
  const storage = safeStorage(area);
  storage.write("saved");
  assert.equal(store.get(STORAGE_KEY), "saved");
  assert.equal(storage.read(), "saved");
});

test("safeStorage returns null and does nothing when the storage area throws", () => {
  const blocked = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("quota"); },
  };
  const storage = safeStorage(blocked);
  assert.equal(storage.read(), null);
  assert.doesNotThrow(() => storage.write("ignored"));
});

test("safeStorage with no storage area reads null and writes nothing", () => {
  const storage = safeStorage(null);
  assert.equal(storage.read(), null);
  assert.doesNotThrow(() => storage.write("ignored"));
});

test("safeStorage survives localStorage itself throwing when the accessor is read", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() { throw new Error("SecurityError: storage is disabled"); },
  });
  try {
    const storage = safeStorage();
    assert.equal(storage.read(), null);
    assert.doesNotThrow(() => storage.write("ignored"));
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

// ---- Site buttons ----

test("the site buttons mark the chosen site with aria-pressed", () => {
  const { sites, buttons } = makeSiteButtons();
  sites.sync("far");
  const pressed = Object.fromEntries(buttons.map(button => [button.dataset.site, button.getAttribute("aria-pressed")]));
  assert.deepEqual(pressed, { near: "false", pole: "false", rim: "false", far: "true", alsos: "false" });
});

test("a site button click chooses its site, until destroy removes the listeners", () => {
  const { sites, buttons, chosen } = makeSiteButtons();
  buttons[2].dispatch("click");
  buttons[4].dispatch("click");
  assert.deepEqual(chosen, ["rim", "alsos"]);
  sites.destroy();
  buttons[0].dispatch("click");
  assert.deepEqual(chosen, ["rim", "alsos"]);
  for (const button of buttons) assert.deepEqual(Object.values(button.listeners).flat(), []);
});

// ---- The panels glyph ----

// The one glyph button and the three panel sections under one root, keyed as the template keys them.
function panelToggleMarkup() {
  const root = new FakeElement("div");
  const glyph = new FakeElement("button", { "data-panels-toggle": "" });
  root.children.push(glyph);
  const panels = {};
  for (const key of ["eschara", "drakon", "oikoumene"]) {
    panels[key] = new FakeElement("section", { "data-panel": key });
    root.children.push(panels[key]);
  }
  return { root, glyph, panels };
}

afterEach(() => {
  fakeDocument.activeElement = null;
});

test("createPanelToggles sets aria-pressed on the glyph and hidden on each panel from the saved state at mount", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  createPanelToggles(root, { panels: { eschara: true, drakon: false, oikoumene: true }, onToggle() {} });
  assert.equal(glyph.getAttribute("aria-pressed"), "true", "pressed while any panel shows");
  assert.equal(panels.eschara.hidden, false);
  assert.equal(panels.drakon.hidden, true);
  assert.equal(panels.oikoumene.hidden, false);

  const closed = panelToggleMarkup();
  createPanelToggles(closed.root, { panels: { eschara: false, drakon: false, oikoumene: false }, onToggle() {} });
  assert.equal(closed.glyph.getAttribute("aria-pressed"), "false");
});

test("a glyph click hides every panel, the next shows them all, calling onToggle for each that changes", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  const state = { eschara: true, drakon: false, oikoumene: true };
  const calls = [];
  createPanelToggles(root, { panels: state, onToggle: (key, value) => calls.push([key, value]) });
  glyph.dispatch("click");
  assert.deepEqual(state, { eschara: false, drakon: false, oikoumene: false }, "the panels object is updated in place");
  assert.equal(glyph.getAttribute("aria-pressed"), "false");
  assert.ok(Object.values(panels).every(panel => panel.hidden));
  glyph.dispatch("click");
  assert.deepEqual(state, { eschara: true, drakon: true, oikoumene: true });
  assert.equal(glyph.getAttribute("aria-pressed"), "true");
  assert.ok(Object.values(panels).every(panel => !panel.hidden));
  assert.deepEqual(calls, [["eschara", false], ["oikoumene", false], ["eschara", true], ["drakon", true], ["oikoumene", true]]);
});

test("showAll shows every panel, as a screen widening past narrow does", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  const state = { eschara: false, drakon: false, oikoumene: false };
  const toggle = createPanelToggles(root, { panels: state, onToggle() {} });
  toggle.showAll();
  assert.deepEqual(state, { eschara: true, drakon: true, oikoumene: true });
  assert.equal(glyph.getAttribute("aria-pressed"), "true");
  assert.ok(Object.values(panels).every(panel => !panel.hidden));
});

test("hiding the panels moves focus to the glyph when focus was inside one of them", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  const inside = new FakeElement("canvas");
  panels.drakon.children.push(inside);
  fakeDocument.activeElement = inside;
  createPanelToggles(root, { panels: { eschara: true, drakon: true, oikoumene: true }, onToggle() {} });
  glyph.dispatch("click");
  assert.equal(glyph.focusCount, 1, "the glyph takes focus before the panels are hidden");
});

test("focus is left alone when the focused element is outside the panels, or when showing", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  fakeDocument.activeElement = new FakeElement("button");
  createPanelToggles(root, { panels: { eschara: true, drakon: true, oikoumene: true }, onToggle() {} });
  glyph.dispatch("click");
  assert.equal(glyph.focusCount, undefined, "focus outside the panels is not moved");
  fakeDocument.activeElement = panels.drakon;
  glyph.dispatch("click");
  assert.equal(glyph.focusCount, undefined, "showing the panels never moves focus");
});

test("destroy removes the glyph's click listener, so later clicks do nothing", () => {
  const { root, glyph, panels } = panelToggleMarkup();
  const state = { eschara: true, drakon: true, oikoumene: true };
  const calls = [];
  const toggle = createPanelToggles(root, { panels: state, onToggle: (key, value) => calls.push([key, value]) });
  toggle.destroy();
  glyph.dispatch("click");
  assert.deepEqual(state, { eschara: true, drakon: true, oikoumene: true });
  assert.equal(panels.eschara.hidden, false, "the sections keep their state from mount");
  assert.deepEqual(calls, []);
  assert.deepEqual(Object.values(glyph.listeners).flat(), [], "no listener left on the glyph");
});


test("globe pins glow as the pointer approaches: 0 beyond range, 1 on the pin, rising in between", () => {
  assert.equal(pinNearness(SPOT_GLOW_RANGE + 1), 0);
  assert.equal(pinNearness(0), 1);
  const a = pinNearness(100), b = pinNearness(50), c = pinNearness(10);
  assert.ok(0 < a && a < b && b < c && c < 1);
});

test("createPinGlow sets --oik-near on shown pins from the pointer, clears it on leave, and unhooks on destroy", () => {
  const handlers = {};
  const pin = (left, hidden = false) => {
    const props = {};
    return { hidden, props, style: { setProperty: (name, value) => { props[name] = value; } },
      getBoundingClientRect: () => ({ left, top: 0, width: 10, height: 10 }) };
  };
  const near = pin(0), far = pin(1000), hidden = pin(0, true);
  const root = {
    querySelectorAll: () => [near, far, hidden],
    addEventListener: (type, fn) => { handlers[type] = fn; },
    removeEventListener: type => { delete handlers[type]; },
  };
  const glow = createPinGlow(root);
  handlers.pointermove({ clientX: 5, clientY: 5 });
  assert.equal(near.props["--oik-near"], "1.000");
  assert.equal(far.props["--oik-near"], "0.000");
  assert.equal(hidden.props["--oik-near"], "0.000", "a pin hidden behind the globe does not glow");
  handlers.pointerleave();
  assert.equal(near.props["--oik-near"], "0.000");
  glow.destroy();
  assert.deepEqual(Object.keys(handlers), []);
});
