const repo = process.argv[2];
const core = await import(repo + "/assets/js/oikoumene/sim/core.js");
const { sites } = await import(repo + "/assets/js/oikoumene/sim/sites.js");
const out = { days: null, sites: {} };
for (const [key, s] of Object.entries(sites)) {
  const where = core.locationFor(s.lat, s.lon, 0), days = [], vis = [];
  for (let y = 0; y < 52; y++) for (const e of core.eclipseEvents(y, where)) { days.push(Math.round(e.day * 1e4)); vis.push(e.visible ? 1 : 0); }
  out.days ??= days;
  if (days.length !== out.days.length) throw new Error("day lists differ for " + key);
  out.sites[key] = { name: s.name, vis: vis.join("") };
  console.error(key, s.name, "visible", vis.filter(Boolean).length, "of", vis.length);
}
// delta-encode days (units of 1e-4 day) to shrink
const d = out.days; out.days = d.map((v, i) => i ? v - d[i - 1] : v);
process.stdout.write(JSON.stringify(out));
