import { test } from "node:test";
import assert from "node:assert/strict";

import { calendarRound } from "../../js/oikoumene/sim/core.js";
import {
  rateFromSlider, rateLabel, spanFromZoom, zoomFromSpan, zoomLabel,
  centerWindow, isNewYear, scrubKeyTarget, newYearSnap,
} from "../../js/oikoumene/timeline.js";

const track = { windowStart: 0, windowSpan: 365, trackWidth: 800 };
const key = (name, day, extra = {}) => scrubKeyTarget(name, { day, shiftKey: false, ...track, ...extra });

test("PageDown and PageUp jump between Eclipse New Years", () => {
  assert.equal(key("PageDown", 10), 260);
  assert.equal(key("PageUp", 300), 260);
  assert.equal(key("PageDown", 260), 520);
  assert.equal(key("PageUp", 260), 0);
});

test("Page keys hold at exactly 260 plus or minus 5e-9", () => {
  assert.equal(key("PageDown", 260 - 5e-9), 520);
  assert.equal(key("PageDown", 260 + 5e-9), 520);
  assert.equal(key("PageUp", 260 - 5e-9), 0);
  assert.equal(key("PageUp", 260 + 5e-9), 0);
});

test("arrow steps are max(windowSpan / max(100, trackWidth), 1/1440)", () => {
  assert.ok(Math.abs(key("ArrowRight", 100) - (100 + 365 / 800)) < 1e-12);
  assert.ok(Math.abs(key("ArrowLeft", 100) - (100 - 365 / 800)) < 1e-12);
  assert.ok(Math.abs(key("ArrowUp", 100, { trackWidth: 1e9, windowSpan: 1 }) - (100 + 1 / 1440)) < 1e-12);
});

test("shift-arrow steps exactly one minute", () => {
  assert.equal(key("ArrowRight", 100, { shiftKey: true }), 100 + 1 / 1440);
  assert.equal(key("ArrowDown", 100, { shiftKey: true }), 100 - 1 / 1440);
});

test("Home and End go to the window edges", () => {
  const window = { windowStart: 40, windowSpan: 100, trackWidth: 800 };
  assert.equal(scrubKeyTarget("Home", { day: 50, shiftKey: false, ...window }), 40);
  assert.equal(scrubKeyTarget("End", { day: 50, shiftKey: false, ...window }), 140);
});

test("unrelated keys return null", () => {
  assert.equal(key("a", 10), null);
  assert.equal(key("Enter", 10), null);
});

test("rateFromSlider runs from a true zero to the fastest rate", () => {
  assert.equal(rateFromSlider(0), 0);
  assert.equal(rateFromSlider(1), 12);
});

test("rateLabel reads Paused at zero and picks a unit by magnitude", () => {
  assert.equal(rateLabel(0), "0 · Paused");
  assert.equal(rateLabel(2), "2 days/sec");
  assert.equal(rateLabel(1 / 24 * 2), "2 hours/sec");
});

test("spanFromZoom and zoomFromSpan are inverses", () => {
  assert.ok(Math.abs(spanFromZoom(zoomFromSpan(365)) - 365) < 1e-9);
  assert.equal(spanFromZoom(0), calendarRound);
  assert.equal(spanFromZoom(1), 1);
});

test("zoomLabel formats the span", () => {
  assert.equal(zoomLabel(calendarRound), "Full round · 52 years");
  assert.equal(zoomLabel(1), "1 day");
  assert.equal(zoomLabel(1.5), "1.5 days");
  assert.equal(zoomLabel(365), "365 days");
  assert.equal(zoomLabel(730), "2 years");
});

test("centerWindow keeps the window inside the round", () => {
  assert.equal(centerWindow(0, 100), 0);
  assert.equal(centerWindow(500, 100), 450);
  assert.equal(centerWindow(calendarRound, 100), calendarRound - 100);
});

test("isNewYear is true only at multiples of 260 days", () => {
  assert.equal(isNewYear(520), true);
  assert.equal(isNewYear(261), false);
});

test("newYearSnap snaps within 5 px and only when marks are wide enough", () => {
  // 800 px over 365 days: about 2.19 px per day, so 260 days is ~570 px wide and snapping applies.
  assert.equal(newYearSnap(259.5, track), 260);
  assert.equal(newYearSnap(200, track), null);
  // 800 px over 10000 days gives 0.08 px per day, so marks are 20.8 px apart: below the 26 px threshold.
  assert.equal(newYearSnap(259.5, { windowStart: 0, windowSpan: 10000, trackWidth: 800 }), null);
});
