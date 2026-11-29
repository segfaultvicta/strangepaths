import { calendarRound, solarYear, eclipseYear, newYearTotality } from "./core.js";
import { clamp } from "./maths.js";

export const eclipseSigns = [
  "Warp-and-Weft", "Key-and-Gate", "Lantern-and-Eye", "Beating Heart", "Duelist’s Mask",
  "Unburnt Book", "Sundered Wolf", "Hollow Skull", "Golden Lion", "Fiend Engine",
  "Soldier-and-Brother", "Falling Leaf", "Dreaming Serpent"
];
export const solarMonths = [
  "Pachnon", "Glaukon", "Selason", "Auxesis", "Epiklysis", "Ardeusis",
  "Ombroessa", "Anthoessa", "Koralloessa", "Eschareion", "Typheion", "Kaumateion",
  "Sykophoria", "Botryophoria", "Stachyophoria", "Phyllokrypta", "Omichlokrypta", "Spodokrypta"
];
export const yearDirections = ["Sunwise", "Widdershins", "Emberwise", "Rosewise"];
export const yearEndDays = ["Kenōsis", "Anapsis", "Zētēsis", "Euthyna", "Nostos"];
export const monthLength = 20;

export function formatDate(time) {
  const minutes = Math.floor((time + 1e-8) * 1440);
  const dayInRound = Math.floor(minutes / 1440) % calendarRound;
  const eclipseSign = eclipseSigns[dayInRound % eclipseSigns.length];
  const solarDay = dayInRound % solarYear;
  const month = solarMonths[Math.floor(solarDay / monthLength)];
  const solarDate = month ? (solarDay % monthLength + 1) + " " + month
    : yearEndDays[solarDay - solarMonths.length * monthLength];
  const solarYearIndex = Math.floor(dayInRound / solarYear);
  const eclipseYearIndex = Math.floor(dayInRound / eclipseYear);
  const yearDirection = yearDirections[solarYearIndex % yearDirections.length];
  const yearNumbers = (solarYearIndex + 1) + ":" + (eclipseYearIndex + 1);
  const hours = String(Math.floor(minutes % 1440 / 60)).padStart(2,"0");
  const minute = String(minutes % 60).padStart(2,"0");
  return {
    date: eclipseSign + " " + solarDate + ", " + yearDirection + " " + yearNumbers,
    clock: hours + ":" + minute
  };
}

// Civil days since the Eclipse New Year epoch, clamped to one calendar round.
export const civilDayAt = time => clamp(time - newYearTotality, 0, calendarRound)
