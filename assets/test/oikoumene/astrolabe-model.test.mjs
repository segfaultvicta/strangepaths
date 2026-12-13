import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ROUND, RATES, NOTCH_MAX, DEFAULT_NOTCH, clampNotch, rateForNotch, rateText, ringKeyTarget, dateParts, fullDate,
  realignment, governorLevel, needleAt, spinGoal, eventsIn, seenEclipse, seeds, disc, wrapCivil, keepClock,
} from "../../js/oikoumene/astrolabe-model.js";
import { formatDate } from "../../js/oikoumene/sim/calendar.js";
import { calendarRound } from "../../js/oikoumene/sim/core.js";
import { encodeEclipseTable, decodeEclipseTable } from "../../js/oikoumene/sim/eclipse-table.js";

const MINUTE = 1 / 1440;
const TICK = 2e-4;   // the baked table's times are kept to 1e-4 day
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("the lever: nine notches each way, the first one second a second, straight out paused", () => {
  assert.equal(NOTCH_MAX, 9);
  assert.equal(RATES.length, 9);
  assert.equal(DEFAULT_NOTCH, 1);
  assert.equal(rateForNotch(0), 0);
  assert.equal(rateForNotch(1), 1 / 86400);
  assert.equal(rateForNotch(-9), -60);
  for (let k = 1; k < NOTCH_MAX; k++) assert.ok(RATES[k] > RATES[k - 1], "faster outward");
  assert.equal(clampNotch(12), 9);
  assert.equal(clampNotch(-12), -9);
  assert.equal(clampNotch(2.4), 2);
});

test("the speed readout names the amount and the direction", () => {
  assert.equal(rateText(0), "Paused");
  assert.equal(rateText(rateForNotch(1)), "1 s a second, later");
  assert.equal(rateText(rateForNotch(2)), "1 min a second, later");
  assert.equal(rateText(rateForNotch(-3)), "10 min a second, earlier");
  assert.equal(rateText(rateForNotch(5)), "6 h a second, later");
  assert.equal(rateText(rateForNotch(6)), "1 day a second, later");
  assert.equal(rateText(rateForNotch(-9)), "60 days a second, earlier");
});

test("ring keys: the hand by ten minutes (Shift one), the eclipse ring a day, the solar ring a month, the Round a year", () => {
  const civil = 1000.5;
  assert.ok(close(ringKeyTarget("day", "ArrowUp", { civil }), civil + 10 * MINUTE));
  assert.ok(close(ringKeyTarget("day", "ArrowLeft", { civil, shiftKey: true }), civil - MINUTE));
  assert.equal(ringKeyTarget("eclipse", "ArrowRight", { civil }), civil + 1);
  assert.equal(ringKeyTarget("solar", "ArrowDown", { civil }), civil - 20);
  assert.equal(ringKeyTarget("round", "ArrowUp", { civil }), civil + 365);
  assert.equal(ringKeyTarget("round", "Enter", { civil }), null);
  assert.equal(ringKeyTarget("solar", "PageUp", { civil }), null, "only the eclipse ring takes Page Up and Down");
});

test("Page Up and Page Down on the eclipse ring go to the previous and next Eclipse New Year", () => {
  assert.equal(ringKeyTarget("eclipse", "PageDown", { civil: 1000.5 }), 1040);
  assert.equal(ringKeyTarget("eclipse", "PageUp", { civil: 1000.5 }), 780);
  // From a New Year exactly, they move a whole eclipse year.
  assert.equal(ringKeyTarget("eclipse", "PageDown", { civil: 1040 }), 1300);
  assert.equal(ringKeyTarget("eclipse", "PageUp", { civil: 1040 }), 780);
});

test("the drums count days of the month from zero and agree with the calendar", () => {
  for (const civil of [0, 19.99, 20, 359.5, 360, 364.9, 365, 1234.567, ROUND - 1e-6]) {
    const p = dateParts(civil), { date, clock } = formatDate(civil);
    assert.equal(clock, `${p.hours}:${p.minutes}`, `clock at ${civil}`);
    if (p.day !== null) {
      // formatDate counts from one; the drums from zero.
      assert.ok(date.includes(` ${p.day + 1} ${p.month},`), `${date} vs day ${p.day} at ${civil}`);
    } else {
      assert.ok(date.includes(` ${p.month},`), `year-end day ${p.month} at ${civil}`);
    }
    assert.ok(date.endsWith(`${p.direction} ${p.solarYear}:${p.eclipseYear}`), `${date} at ${civil}`);
  }
  assert.equal(dateParts(0).day, 0);
  assert.equal(dateParts(19.5).day, 19);
  assert.equal(dateParts(362).day, null);
});

test("the Round wraps both ways", () => {
  assert.equal(ROUND, calendarRound);
  assert.ok(close(wrapCivil(-1), ROUND - 1));
  assert.ok(close(wrapCivil(ROUND + 2.5), 2.5));
  assert.equal(fullDate(-1), fullDate(ROUND - 1));
  assert.equal(fullDate(3 * ROUND + 40.25), fullDate(40.25));
});

test("the realignment line lights only at the Round's turn, the lenses at their own years' turns", () => {
  const turn = realignment(0);
  assert.deepEqual(turn.lenses, [1, 1, 1]);
  assert.equal(turn.line, 1);
  const newYear = realignment(365);
  assert.equal(newYear.lenses[1], 1, "the solar lens lights at the solar New Year");
  assert.equal(newYear.lenses[0], 0, "the Round's lens does not");
  assert.equal(newYear.line, 0);
  assert.ok(realignment(ROUND - MINUTE / 2).line > .9, "the line glows just before the turn");
  assert.equal(realignment(ROUND - 10 * MINUTE).line, 0, "the hand has to be on it too");
});

test("the governor rises with the log of the speed, and the gauge barely stirs at real time", () => {
  assert.equal(governorLevel(0), 0);
  assert.ok(close(governorLevel(60), 1));
  assert.ok(close(needleAt(1), 1, TICK), "the last notch sweeps the whole scale");
  assert.ok(needleAt(governorLevel(rateForNotch(1))) < .01, "one second a second is barely noticeable");
  for (let k = 2; k <= 9; k++) {
    assert.ok(needleAt(governorLevel(RATES[k - 1])) > needleAt(governorLevel(RATES[k - 2])), "each notch sweeps further");
  }
  assert.equal(spinGoal(0), 0);
  assert.ok(close(spinGoal(rateForNotch(1)), 1 / 16), "real time still turns the governor, once in 16 s");
  assert.ok(spinGoal(-60) < 0, "it spins the other way when time runs back");
});

// A table with three eclipses: day 10 (seen from near 30 minutes after the conjunction), day 140 (not seen), and
// day ROUND - 5 (seen from near an hour before).
const table = () => decodeEclipseTable(encodeEclipseTable({
  near: { heightKm: 0, events: [
    { day: 10, visible: true, best: 10 + 30 * MINUTE },
    { day: 140, visible: false, best: null },
    { day: ROUND - 5, visible: true, best: ROUND - 5 - 60 * MINUTE },
  ] },
  far: { heightKm: 0, events: [
    { day: 10, visible: false, best: null },
    { day: 140, visible: false, best: null },
    { day: ROUND - 5, visible: false, best: null },
  ] },
}));

test("eventsIn finds events across the Round's wrap, on the unwrapped axis", () => {
  const t = table();
  assert.deepEqual(eventsIn(t, -10, 20).map(e => e.index), [2, 0]);
  assert.ok(close(eventsIn(t, -10, 20)[0].day, -5));
  assert.ok(close(eventsIn(t, ROUND, ROUND + 20)[0].day, ROUND + 10));
});

test("the next and previous seen eclipses wrap the Round and skip the unseen", () => {
  const t = table();
  assert.ok(close(seenEclipse(t, "near", 2, 1), 10 + 30 * MINUTE, TICK));
  assert.ok(close(seenEclipse(t, "near", 11, 1), ROUND - 5 - 60 * MINUTE, TICK), "day 140 is not seen: skipped");
  assert.ok(close(seenEclipse(t, "near", ROUND - 1, 1), ROUND + 10 + 30 * MINUTE, TICK), "wraps into the next Round");
  assert.ok(close(seenEclipse(t, "near", 2, -1), -5 - 60 * MINUTE, TICK), "wraps back into the last Round");
  // Next skips an eclipse under 15 minutes away, so a second press from the landing spot (ten minutes early) moves on.
  assert.ok(close(seenEclipse(t, "near", 10 + 10 * MINUTE, 1), 10 + 30 * MINUTE, TICK));
  assert.ok(close(seenEclipse(t, "near", 10 + 20 * MINUTE, 1), ROUND - 5 - 60 * MINUTE, TICK));
  assert.equal(seenEclipse(t, "far", 2, 1), null, "nothing is ever seen from there");
  assert.equal(seenEclipse(t, "moon", 2, 1), null);
});

test("seeds mark the eclipses within half an eclipse year, lit where seen", () => {
  const t = table();
  const list = seeds(t, "near", 50);
  assert.equal(list.length, 3, "the last Round's final eclipse (55 days back), day 10 and day 140");
  assert.deepEqual(list.map(seed => seed.lit), [true, true, false]);
  assert.ok(close(list[1].angle, 10 / 260, TICK));
  assert.equal(seeds(t, "near", 200).length, 1, "only day 140 within 130 days of day 200");
});

test("the disc shows the next eclipse within 11.5 hours at its best view's hour, glowing as the hand meets it", () => {
  const t = table();
  assert.equal(disc(t, "near", 9), null, "a day ahead: no disc");
  const ahead = disc(t, "near", 10 + 30 * MINUTE - 6 / 24);
  assert.ok(ahead && ahead.lit);
  assert.ok(close(ahead.angle, ((10 + 30 * MINUTE) % .5) / .5, 1e-3), "placed at the best view's hour");
  assert.equal(ahead.meet, 0);
  assert.ok(disc(t, "near", 10 + 30 * MINUTE).meet > .99, "the hand covers it at the best view");
  assert.ok(disc(t, "near", 10 + 30 * MINUTE + 30 * MINUTE).fade > 0, "it lingers after");
  assert.equal(disc(t, "near", 10 + 30 * MINUTE + 2 / 24), null, "gone two hours after");
  const unseen = disc(t, "far", 10 - 1 / 24);
  assert.ok(unseen && !unseen.lit, "an unseen eclipse shows dark, at the conjunction");
  assert.ok(close(unseen.angle, (10 % .5) / .5, 1e-3));
});

test("a drag on the outer rings keeps the time of day it was grabbed at, to the nearest day", () => {
  const clock = .3125;                         // 07:30
  assert.equal(keepClock(100.3125, clock), 100.3125);
  assert.equal(keepClock(104.1, clock), 104.3125, "the nearest day with that clock");
  assert.equal(keepClock(104.9, clock), 105.3125);
  assert.equal(keepClock(-3.6, clock), -3.6875);
  for (const raw of [-50.2, 0, 7.77, 18979.5]) {
    const kept = keepClock(raw, clock);
    assert.ok(Math.abs(kept - raw) <= .5 + 1e-9, "never more than half a day from where the drag points");
    assert.ok(Math.abs(((kept % 1) + 1) % 1 - clock) < 1e-9, "the same clock");
  }
});
