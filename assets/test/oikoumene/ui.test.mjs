import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";

import { newYearTotality } from "../../js/oikoumene/sim/core.js";
import { formatDate } from "../../js/oikoumene/sim/calendar.js";
import { rateFromSlider, rateLabel, spanFromZoom, zoomLabel } from "../../js/oikoumene/timeline.js";
import { STORAGE_KEY, serializeState } from "../../js/oikoumene/state.js";
import { createTimeBar, createPersistence, safeStorage, createPanelToggles } from "../../js/oikoumene/ui.js";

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

const timebarMarkup = () => {
  const root = new FakeElement("div");
  const add = (tag, attributes) => {
    const element = new FakeElement(tag, attributes);
    root.children.push(element);
    return element;
  };
  const dom = {
    root,
    date: add("b", { "data-calendar-date": "" }),
    clock: add("span", { "data-calendar-clock": "" }),
    track: add("div", { "data-track": "" }),
    scrub: add("input", { "data-scrub": "", "data-label-new-year": ", Eclipse New Year" }),
    rate: add("input", { "data-rate": "", value: "0" }),
    rateValue: add("output", { "data-rate-value": "" }),
    zoom: add("input", { "data-zoom": "", value: "0" }),
    zoomValue: add("output", { "data-zoom-value": "" }),
    siteSelect: add("select", { "data-site-select": "" }),
    siteButtons: ["near", "pole", "rim", "far", "alsos"].map(key => add("button", { "data-site": key })),
  };
  dom.track.clientWidth = 800;
  dom.siteSelect.value = "near";
  return dom;
};

// Builds a time bar at 100 civil days into the round, with the window at its default solar year.
function makeTimeBar({ site = "near" } = {}) {
  const dom = timebarMarkup();
  const calls = { seek: [], rate: [], zoom: [], site: [], requestEvents: [] };
  const state = { time: newYearTotality + 100 };
  const bar = createTimeBar(dom.root, {
    getTime: () => state.time,
    seek: time => calls.seek.push(time),
    getSiteKey: () => site,
    onRate: slider => calls.rate.push(slider),
    onZoom: slider => calls.zoom.push(slider),
    onSite: key => calls.site.push(key),
    requestEvents: (siteKey, year) => calls.requestEvents.push([siteKey, year]),
  });
  return { ...dom, bar, calls, state };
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

// ---- Time bar ----

test("update writes the calendar readings and the scrubber's accessible value", () => {
  const { bar, date, clock, scrub } = makeTimeBar();
  bar.update();
  const expected = formatDate(100);
  assert.equal(date.textContent, expected.date);
  assert.equal(clock.textContent, expected.clock);
  assert.equal(scrub.getAttribute("aria-valuetext"), expected.date + ", " + expected.clock);
});

test("a repeat update at the same time leaves the scrubber's value and aria-valuetext untouched", () => {
  const { bar, scrub } = makeTimeBar();
  bar.update();
  let attributeWrites = 0, valueWrites = 0;
  const setAttribute = scrub.setAttribute.bind(scrub);
  scrub.setAttribute = (name, value) => { attributeWrites++; setAttribute(name, value); };
  let value = scrub.value;
  Object.defineProperty(scrub, "value", { get: () => value, set: next => { valueWrites++; value = next; } });
  bar.update();
  assert.equal(attributeWrites, 0);
  assert.equal(valueWrites, 0);
});

test("update adds the Eclipse New Year label at an exact new year", () => {
  const { bar, scrub, state } = makeTimeBar();
  state.time = newYearTotality;
  bar.update();
  assert.match(scrub.getAttribute("aria-valuetext"), /, Eclipse New Year$/);
});

test("requestEvents is called once per missing site:year key, and receiveEvents re-renders", () => {
  const { bar, track, calls } = makeTimeBar();
  bar.update();
  assert.deepEqual(calls.requestEvents, [["near", 0]], "the window covers only year 0");

  bar.update();
  assert.equal(calls.requestEvents.length, 1, "a pending key is not requested again");

  bar.receiveEvents("near", 0, [{ day: 50, visible: true }, { day: 200, visible: false }]);
  assert.equal(calls.requestEvents.length, 1, "received keys are not requested again");
  const classes = track.children.map(mark => mark.className);
  assert.ok(classes.includes("event visible"), "the visible event is drawn");
  assert.ok(classes.includes("event"), "the hidden event is drawn");
  const visible = track.children.find(mark => mark.className === "event visible");
  assert.equal(visible.style.left, 50 / 365 * 100 + "%");
});

test("events for another site are not drawn", () => {
  const { bar, track } = makeTimeBar({ site: "rim" });
  bar.update();
  assert.deepEqual(track.children.filter(mark => mark.className.startsWith("event")), []);
});

test("scrub keydown seeks to newYearTotality plus the key's target and prevents the default", () => {
  const { scrub, calls } = makeTimeBar();
  const event = scrub.dispatch("keydown", { key: "PageDown", shiftKey: false });
  assert.deepEqual(calls.seek, [newYearTotality + 260]);
  assert.equal(event.defaultPrevented, true);
});

test("scrub keydown ignores keys it does not handle", () => {
  const { scrub, calls } = makeTimeBar();
  const event = scrub.dispatch("keydown", { key: "a", shiftKey: false });
  assert.deepEqual(calls.seek, []);
  assert.equal(event.defaultPrevented, false);
});

test("scrub input seeks to the window position in simulation time", () => {
  const { scrub, calls } = makeTimeBar();
  scrub.value = "0.5";
  scrub.dispatch("input");
  assert.deepEqual(calls.seek, [newYearTotality + 0 + 0.5 * 365]);
});

test("a click on the track snaps to a nearby Eclipse New Year, and a drag does not", () => {
  const { scrub, calls } = makeTimeBar();
  // 800 px over 365 days: 260 days sits at 570 px.
  scrub.dispatch("pointerdown", { clientX: 570 });
  scrub.dispatch("pointerup", { clientX: 571 });
  assert.deepEqual(calls.seek, [newYearTotality + 260]);

  scrub.dispatch("pointerdown", { clientX: 570 });
  scrub.dispatch("pointerup", { clientX: 600 });
  assert.equal(calls.seek.length, 1, "a drag of 30 px is not a click");
});

test("rate input writes the speed readout and reports the slider", () => {
  const { rate, rateValue, bar, calls } = makeTimeBar();
  rate.value = "1";
  rate.dispatch("input");
  const text = rateLabel(rateFromSlider(1));
  assert.equal(rateValue.textContent, text);
  assert.equal(rate.getAttribute("aria-valuetext"), text);
  assert.deepEqual(calls.rate, [rate]);

  bar.setRateSlider(0);
  assert.equal(rateValue.textContent, "0 · Paused");
  assert.equal(rate.value, "0");
});

test("zoom input changes the span, writes the readout with ' in view', and reports the slider", () => {
  const { zoom, zoomValue, calls } = makeTimeBar();
  zoom.value = "0.5";
  zoom.dispatch("input");
  const text = zoomLabel(spanFromZoom(0.5));
  assert.equal(zoomValue.textContent, text);
  assert.equal(zoom.getAttribute("aria-valuetext"), text + " in view");
  assert.deepEqual(calls.zoom, [zoom]);
});

test("syncSite sets the select value and aria-pressed on every site button", () => {
  const { bar, siteSelect, siteButtons } = makeTimeBar();
  bar.syncSite("far");
  assert.equal(siteSelect.value, "far");
  const pressed = Object.fromEntries(siteButtons.map(button => [button.dataset.site, button.getAttribute("aria-pressed")]));
  assert.deepEqual(pressed, { near: "false", pole: "false", rim: "false", far: "true", alsos: "false" });
});

test("site select change and site button clicks call onSite", () => {
  const { siteSelect, siteButtons, calls } = makeTimeBar();
  siteSelect.value = "rim";
  siteSelect.dispatch("change");
  siteButtons[4].dispatch("click");
  assert.deepEqual(calls.site, ["rim", "alsos"]);
});

test("destroy removes every listener, so later events do nothing", () => {
  const { bar, rate, zoom, scrub, siteSelect, siteButtons, calls } = makeTimeBar();
  bar.destroy();
  rate.dispatch("input");
  zoom.dispatch("input");
  scrub.dispatch("input");
  scrub.dispatch("keydown", { key: "PageDown", shiftKey: false });
  scrub.dispatch("pointerdown", { clientX: 570 });
  scrub.dispatch("pointerup", { clientX: 571 });
  siteSelect.dispatch("change");
  siteButtons[0].dispatch("click");
  assert.deepEqual(calls, { seek: [], rate: [], zoom: [], site: [], requestEvents: [] });
  for (const element of [rate, zoom, scrub, siteSelect, siteButtons[0]]) {
    assert.deepEqual(Object.values(element.listeners).flat(), [], "no listener left on " + element.tagName);
  }
});

// ---- Panel toggles ----

// Three toggle buttons and three panel sections under one root, keyed as the template keys them.
function panelToggleMarkup() {
  const root = new FakeElement("div");
  const keys = ["eschara", "drakon", "oikoumene"];
  const toggles = {}, panels = {};
  for (const key of keys) {
    toggles[key] = new FakeElement("button", { "data-toggle": key });
    root.children.push(toggles[key]);
  }
  for (const key of keys) {
    panels[key] = new FakeElement("section", { "data-panel": key });
    root.children.push(panels[key]);
  }
  return { root, toggles, panels };
}

afterEach(() => {
  fakeDocument.activeElement = null;
});

test("createPanelToggles sets aria-pressed and hidden from the saved panel state at mount", () => {
  const { root, toggles, panels } = panelToggleMarkup();
  createPanelToggles(root, { panels: { eschara: true, drakon: false, oikoumene: true }, onToggle() {} });
  assert.equal(toggles.eschara.getAttribute("aria-pressed"), "true");
  assert.equal(toggles.drakon.getAttribute("aria-pressed"), "false");
  assert.equal(panels.eschara.hidden, false);
  assert.equal(panels.drakon.hidden, true);
  assert.equal(panels.oikoumene.hidden, false);
});

test("a click flips the saved state, updates aria-pressed and hidden, and calls onToggle", () => {
  const { root, toggles, panels } = panelToggleMarkup();
  const state = { eschara: true, drakon: true, oikoumene: true };
  const calls = [];
  createPanelToggles(root, { panels: state, onToggle: (key, value) => calls.push([key, value]) });
  toggles.drakon.dispatch("click");
  assert.equal(state.drakon, false, "the panels object is updated in place");
  assert.equal(toggles.drakon.getAttribute("aria-pressed"), "false");
  assert.equal(panels.drakon.hidden, true);
  toggles.drakon.dispatch("click");
  assert.equal(state.drakon, true);
  assert.equal(toggles.drakon.getAttribute("aria-pressed"), "true");
  assert.equal(panels.drakon.hidden, false);
  assert.deepEqual(calls, [["drakon", false], ["drakon", true]]);
});

test("hiding a panel moves focus to its toggle when focus was inside the panel", () => {
  const { root, toggles, panels } = panelToggleMarkup();
  const inside = new FakeElement("canvas");
  panels.drakon.children.push(inside);
  fakeDocument.activeElement = inside;
  createPanelToggles(root, { panels: { eschara: true, drakon: true, oikoumene: true }, onToggle() {} });
  toggles.drakon.dispatch("click");
  assert.equal(toggles.drakon.focusCount, 1, "the toggle takes focus before the panel is hidden");
});

test("focus is left alone when the focused element is outside the hidden panel, or when showing", () => {
  const { root, toggles, panels } = panelToggleMarkup();
  const outside = new FakeElement("button");
  fakeDocument.activeElement = outside;
  createPanelToggles(root, { panels: { eschara: true, drakon: false, oikoumene: true }, onToggle() {} });
  toggles.eschara.dispatch("click");
  assert.equal(toggles.eschara.focusCount, undefined, "focus outside the panel is not moved");
  toggles.drakon.dispatch("click");
  assert.equal(toggles.drakon.focusCount, undefined, "showing a panel never moves focus");
  assert.equal(panels.drakon.hidden, false);
});

test("destroy removes the click listeners, so later clicks do nothing", () => {
  const { root, toggles, panels } = panelToggleMarkup();
  const state = { eschara: true, drakon: true, oikoumene: true };
  const calls = [];
  const toggle = createPanelToggles(root, { panels: state, onToggle: (key, value) => calls.push([key, value]) });
  toggle.destroy();
  toggles.eschara.dispatch("click");
  assert.equal(state.eschara, true);
  assert.equal(panels.eschara.hidden, false, "the section keeps its state from mount");
  assert.deepEqual(calls, []);
});

test("forgetPendingEvents releases the requested keys, so the next window change asks again without spinning", () => {
  const { bar, calls } = makeTimeBar();
  bar.update();
  assert.deepEqual(calls.requestEvents, [["near", 0]], "the first render requests year 0");

  bar.update();
  assert.equal(calls.requestEvents.length, 1, "a repeat render with no reply does not re-request");

  bar.forgetPendingEvents();
  bar.update();
  assert.equal(calls.requestEvents.length, 1, "forgetting alone does not re-request on an unchanged window");

  bar.setZoomSlider(0.6);
  bar.update();
  assert.deepEqual(calls.requestEvents, [["near", 0], ["near", 0]], "a window change asks for the forgotten key again");
});
