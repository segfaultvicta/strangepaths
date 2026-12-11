// Generates the calendar-astrolabe sketch artboards from the real calendar maths.
// Usage: node gen.mjs <repo>/assets/js/oikoumene/sim/calendar.js <outdir>
const [calendarPath, outDir] = process.argv.slice(2);
const { formatDate, eclipseSigns, yearDirections, solarMonths } = await import(calendarPath);
const fs = await import("node:fs");

const ROUND = 18980, SOLAR = 365, ECLIPSE = 260;
const f2 = x => x.toFixed(2);
const pol = (r, deg) => { const a = deg * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
// Ring position u (0..1) to an angle with u = 0 at the top, clockwise.
const ang = u => u * 360 - 90;

function sector(r0, r1, u0, u1) {
  const a0 = ang(u0), a1 = ang(u1), large = (u1 - u0) > 0.5 ? 1 : 0;
  const [x0, y0] = pol(r1, a0), [x1, y1] = pol(r1, a1), [x2, y2] = pol(r0, a1), [x3, y3] = pol(r0, a0);
  return `M${f2(x0)} ${f2(y0)}A${r1} ${r1} 0 ${large} 1 ${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}A${r0} ${r0} 0 ${large} 0 ${f2(x3)} ${f2(y3)}Z`;
}
function radial(r0, r1, u, extra = "") {
  const [x0, y0] = pol(r0, ang(u)), [x1, y1] = pol(r1, ang(u));
  return `<line x1="${f2(x0)}" y1="${f2(y0)}" x2="${f2(x1)}" y2="${f2(y1)}" ${extra}/>`;
}
function arcPath(id, r, u0, u1) {
  const [x0, y0] = pol(r, ang(u0)), [x1, y1] = pol(r, ang(u1));
  return `<path id="${id}" d="M${f2(x0)} ${f2(y0)}A${r} ${r} 0 0 1 ${f2(x1)} ${f2(y1)}" fill="none"/>`;
}
// A lozenge (crystal stud) centred at radius r, ring position u.
function lozenge(r, u, len, wid, fill = "url(#crystal)") {
  const a = ang(u), [cx, cy] = pol(r, a), [ox, oy] = pol(len / 2, a), [px, py] = pol(wid / 2, a + 90);
  return `<polygon points="${f2(cx + ox)},${f2(cy + oy)} ${f2(cx + px)},${f2(cy + py)} ${f2(cx - ox)},${f2(cy - oy)} ${f2(cx - px)},${f2(cy - py)}" fill="${fill}" stroke="#eafcff" stroke-width="0.8"/>`;
}
function dot(r, u, rad, fill) { const [x, y] = pol(r, ang(u)); return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${rad}" fill="${fill}"/>`; }

const DIRECTION_ENAMEL = ["#e8cf8a", "#8fa9c9", "#c4643f", "#cf8a9c"]; // Sunwise, Widdershins, Emberwise, Rosewise
const SEASON_ENAMEL = ["#bcd3d9", "#93b07e", "#6fa3a0", "#cf8648", "#c9a24a", "#77708f"];

let uid = 0;
function face(D, hourFrac, spread, aligned) {
  const roundF = (D + hourFrac) / ROUND, solarF = ((D % SOLAR) + hourFrac) / SOLAR, eclipseF = ((D % ECLIPSE) + hourFrac) / ECLIPSE;
  const p = `f${uid++}`;
  const out = [];
  out.push(`<svg viewBox="-500 -560 1400 1060" width="1316" height="996" role="img" aria-label="Calendar astrolabe face" style="display:block">`);
  out.push(`<defs>
<radialGradient id="${p}brass" cx="0" cy="0" r="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f4dfa6"/><stop offset="0.55" stop-color="#c89a52"/><stop offset="0.8" stop-color="#e2c27e"/><stop offset="1" stop-color="#7c5a27"/></radialGradient>
<linearGradient id="${p}brassLin" x1="0" y1="-480" x2="0" y2="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6e3ac"/><stop offset="0.5" stop-color="#b98a45"/><stop offset="1" stop-color="#e9cc8c"/></linearGradient>
<linearGradient id="crystal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4feff" stop-opacity="0.95"/><stop offset="0.5" stop-color="#9fd6ea" stop-opacity="0.8"/><stop offset="1" stop-color="#8a7de0" stop-opacity="0.85"/></linearGradient>
<linearGradient id="${p}lens" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dff8ff" stop-opacity="0.10"/><stop offset="0.35" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="0.6" stop-color="#b9e6f5" stop-opacity="0.12"/><stop offset="1" stop-color="#a99cff" stop-opacity="0.22"/></linearGradient>
<radialGradient id="${p}lacquer" cx="0" cy="0" r="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#26304f"/><stop offset="1" stop-color="#0e1326"/></radialGradient>
<radialGradient id="${p}shadow" cx="0" cy="0" r="290" gradientUnits="userSpaceOnUse"><stop offset="0.7" stop-color="#1b2140"/><stop offset="1" stop-color="#2d2a55"/></radialGradient>
<filter id="${p}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
<linearGradient id="${p}crownLin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c5a27"/><stop offset="0.3" stop-color="#f6e3ac"/><stop offset="0.55" stop-color="#c89a52"/><stop offset="1" stop-color="#5a3f17"/></linearGradient>
</defs>`);

  // ---- Crest above the face, holding the index (fixed) ----
  out.push(`<g>
<polygon points="-70,-470 -52,-520 -30,-520 -22,-548 22,-548 30,-520 52,-520 70,-470" fill="url(#${p}brassLin)" stroke="#5a3f17" stroke-width="2"/>
${[-1, 1].map(s => [0, 1, 2, 3, 4].map(i => `<line x1="0" y1="-476" x2="${s * (14 + i * 13)}" y2="-542" stroke="#6b4c1e" stroke-width="1.2"/>`).join("")).join("")}
<polygon points="0,-560 10,-540 0,-526 -10,-540" fill="url(#crystal)" stroke="#eafcff" stroke-width="1" opacity="${aligned ? 1 : 0.6}"/>
</g>`);

  out.push(`<g transform="translate(470 0) scale(1.38) translate(-470 0)">${crown(spread, p)}</g>`);
  // ---- Bezel (fixed): stepped brass rim with fluting ----
  out.push(`<circle r="482" fill="#5a3f17"/><circle r="478" fill="url(#${p}brass)"/><circle r="462" fill="#3a2a10"/>`);
  for (let i = 0; i < 144; i++) out.push(radial(465, 476, i / 144, `stroke="#7a5726" stroke-width="${i % 4 ? 1 : 2.2}"`));
  out.push(`<circle r="470" fill="none" stroke="#f3dda0" stroke-width="0.8" opacity="0.6"/>`);

  // ---- The Round: 52 years (rotates once per Round) ----
  out.push(`<g transform="rotate(${f2(-roundF * 360)})">`);
  out.push(`<circle r="459" fill="url(#${p}brass)"/>`);
  for (let k = 0; k < 52; k++) {
    const u0 = k / 52, u1 = (k + 1) / 52;
    out.push(`<path d="${sector(421, 455, u0 + 0.0015, u1 - 0.0015)}" fill="${DIRECTION_ENAMEL[k % 4]}" stroke="#4d3612" stroke-width="1.2"/>`);
    // The year's opening sign as a bar-and-dot numeral: (k mod 13) + 1.
    const n = (k % 13) + 1, bars = Math.floor(n / 5), dots = n % 5, mid = (u0 + u1) / 2;
    const g = [];
    for (let b = 0; b < bars; b++) {
      const r = 429 + b * 7, [x0, y0] = pol(r, ang(mid) - 1.9), [x1, y1] = pol(r, ang(mid) + 1.9);
      g.push(`<line x1="${f2(x0)}" y1="${f2(y0)}" x2="${f2(x1)}" y2="${f2(y1)}" stroke="#2c1f0a" stroke-width="3.2" stroke-linecap="round"/>`);
    }
    const rd = 429 + bars * 7 + (bars ? 1 : 0);
    for (let d = 0; d < dots; d++) {
      const off = (d - (dots - 1) / 2) * 1.25, [x, y] = pol(rd, ang(mid) + off);
      g.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="2.1" fill="#2c1f0a"/>`);
    }
    out.push(g.join(""));
  }
  // The eclipse years: 73 crystal ticks drifting against the 52 years.
  out.push(`<path d="${sector(398, 419, 0, 0.99999)}" fill="#20264a"/>`);
  for (let j = 0; j < 73; j++) out.push(lozenge(408.5, j / 73, 16, 4.2));
  out.push(lozenge(426.5, 0, 60, 9)); // the Round's origin spoke, at its zero
  out.push(`</g>`);

  // ---- The solar year: 18 months of 20 days and the 5 year-end days (rotates once a year) ----
  out.push(`<g transform="rotate(${f2(-solarF * 360)})">`);
  out.push(`<circle r="394" fill="#3a2a10"/><circle r="391" fill="url(#${p}brass)"/>`);
  for (let s = 0; s < 6; s++) out.push(`<path d="${sector(304, 370, (s * 60) / SOLAR + 0.0015, ((s + 1) * 60) / SOLAR - 0.0015)}" fill="${SEASON_ENAMEL[s]}" stroke="#4d3612" stroke-width="1.4"/>`);
  out.push(`<path d="${sector(300, 391, 360 / SOLAR, 0.99999)}" fill="#141a33" stroke="#4d3612" stroke-width="1.2"/>`);
  for (let d = 0; d < 5; d++) out.push(lozenge(347, (360 + d + 0.5) / SOLAR, 22, 3.6));
  for (let m = 0; m <= 18; m++) out.push(radial(300, 391, (m * 20) / SOLAR, `stroke="#3a2a10" stroke-width="${m % 3 ? 1.2 : 2.4}"`));
  for (let d = 0; d < 360; d++) out.push(radial(d % 5 ? 382 : 375, 391, (d + 0.5) / SOLAR, `stroke="#4d3612" stroke-width="0.8"`));
  out.push(lozenge(345.5, 0, 92, 10)); // the solar year's origin spoke, at 1 Pachnon
  out.push(`</g>`);

  // ---- The eclipse year: 260 days, the two eclipse seasons in shadow (rotates once an eclipse year) ----
  out.push(`<g transform="rotate(${f2(-eclipseF * 360)})">`);
  out.push(`<circle r="298" fill="#3a2a10"/><circle r="295" fill="url(#${p}brass)"/>`);
  for (const [a, b] of [[0, 78], [130, 208]]) {
    out.push(`<path d="${sector(214, 281, a / ECLIPSE, b / ECLIPSE)}" fill="url(#${p}shadow)" stroke="#9fd6ea" stroke-width="0.8" stroke-opacity="0.6"/>`);
    // Facets: thin crystal chords across the shadow.
    for (let i = a + 6; i < b; i += 6) out.push(radial(218, 277, i / ECLIPSE, `stroke="#9fd6ea" stroke-width="0.5" opacity="0.35"`));
    out.push(lozenge(247.5, (a + 39) / ECLIPSE, 40, 9)); // the node: mid-season
  }
  for (let d = 0; d < ECLIPSE; d++) out.push(radial(d % 13 ? 286 : 279, 295, (d + 0.5) / ECLIPSE, `stroke="#4d3612" stroke-width="${d % 13 ? 0.7 : 1.4}"`));
  out.push(`<path d="${sector(205, 212, 0, 0.99999)}" fill="#3a2a10"/>`);
  out.push(lozenge(253.5, 0, 84, 10)); // the eclipse year's origin spoke, at Eclipse New Year
  out.push(`</g>`);

  // ---- The day: lacquered dial with the sun hand (hand turns once a day; noon at the top) ----
  out.push(`<circle r="204" fill="#3a2a10"/><circle r="200" fill="url(#${p}lacquer)"/>`);
  for (let i = 0; i < 48; i++) {
    const u = i / 48, a0 = ang(u) - 1.6, a1 = ang(u) + 1.6, [x0, y0] = pol(60, a0), [x1, y1] = pol(60, a1), [x2, y2] = pol(i % 2 ? 150 : 176, ang(u));
    out.push(`<polygon points="${f2(x0)},${f2(y0)} ${f2(x2)},${f2(y2)} ${f2(x1)},${f2(y1)}" fill="#c89a52" opacity="${i % 2 ? 0.18 : 0.32}"/>`);
  }
  for (let hr = 0; hr < 12; hr++) out.push(radial(hr % 3 ? 184 : 174, 197, hr / 12, `stroke="#e2c27e" stroke-width="${hr % 3 ? 1.6 : 3}"`));
  for (let mn = 0; mn < 60; mn++) if (mn % 5) out.push(radial(192, 197, mn / 60, `stroke="#e2c27e" stroke-width="0.8" opacity="0.7"`));
  // Day/night aperture at 6 o'clock on the dial: the sun by day, stars by night.
  const day = hourFrac >= 0.25 && hourFrac < 0.75;
  out.push(`<circle cx="0" cy="118" r="26" fill="#3a2a10"/><circle cx="0" cy="118" r="23" fill="${day ? "#2f5d86" : "#070a16"}"/>`);
  if (day) out.push(`<circle cx="0" cy="118" r="9" fill="#f6e3ac"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const [x0, y0] = pol(12, i * 45), [x1, y1] = pol(17, i * 45); return `<line x1="${f2(x0)}" y1="${f2(118 + y0)}" x2="${f2(x1)}" y2="${f2(118 + y1)}" stroke="#f6e3ac" stroke-width="1.6"/>`; }).join("")}`);
  else out.push([[-9, 110, 1.8], [6, 106, 1.3], [11, 122, 2], [-4, 128, 1.2], [1, 116, 1.5], [-13, 121, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eafcff"/>`).join(""));
  out.push(`<circle cx="0" cy="118" r="23" fill="none" stroke="#e2c27e" stroke-width="1.5"/>`);
  const handA = ((hourFrac * 2) % 1) * 360 - 90; // a 12-hour dial: midnight and noon at the top
  const [hx, hy] = pol(168, handA), [bx, by] = pol(30, handA + 180);
  out.push(`<line x1="${f2(bx)}" y1="${f2(by)}" x2="${f2(hx)}" y2="${f2(hy)}" stroke="#f0d79a" stroke-width="5" stroke-linecap="round"/>`);
  out.push(`<circle cx="${f2(hx)}" cy="${f2(hy)}" r="11" fill="#f6e3ac" stroke="#7c5a27" stroke-width="2"/>`);
  for (let i = 0; i < 12; i++) { const [x0, y0] = pol(13, i * 30), [x1, y1] = pol(19, i * 30); out.push(`<line x1="${f2(hx + x0)}" y1="${f2(hy + y0)}" x2="${f2(hx + x1)}" y2="${f2(hy + y1)}" stroke="#f6e3ac" stroke-width="1.6"/>`); }
  // Crystal boss
  out.push(`<polygon points="0,-40 28,-28 40,0 28,28 0,40 -28,28 -40,0 -28,-28" fill="url(#crystal)" stroke="#eafcff" stroke-width="1.2"/>`);
  out.push(`<polygon points="0,-40 28,-28 0,0" fill="#ffffff" opacity="0.35"/><polygon points="40,0 28,28 0,0" fill="#6b5fc4" opacity="0.25"/>`);

  // ---- The index (fixed): a brass rule up to the crest with a crystal lens over each ring ----
  out.push(`<rect x="-3" y="-470" width="6" height="250" fill="#5a3f17"/>`);
  for (const [r0, r1, w] of [[398, 457, 30], [300, 392, 34], [212, 296, 38]]) {
    out.push(`<rect x="${-w / 2}" y="${-r1}" width="${w}" height="${r1 - r0}" rx="3" fill="url(#${p}lens)" stroke="#eafcff" stroke-width="1.4"/>`);
    out.push(`<line x1="${-w / 2 + 5}" y1="${-r1 + 4}" x2="${-w / 2 + 5}" y2="${-r0 - 4}" stroke="#ffffff" stroke-width="1.5" opacity="0.7"/>`);
  }
  // ---- At the Round's turn every origin spoke is under the index: light runs up through the lenses to the crest gem ----
  if (aligned) {
    out.push(`<rect x="-10" y="-548" width="20" height="520" rx="10" fill="#bff3ff" opacity="0.6" filter="url(#${p}glow)"/>`);
    out.push(`<rect x="-2" y="-530" width="4" height="490" fill="#f4feff" opacity="0.85"/>`);
    out.push(`<circle cx="0" cy="-543" r="34" fill="#dffaff" opacity="0.8" filter="url(#${p}glow)"/>`);
    out.push(`<polygon points="0,-560 10,-540 0,-526 -10,-540" fill="#f4feff" stroke="#ffffff" stroke-width="1.2"/>`);
  }
  out.push(`</svg>`);
  return out.join("\n");
}

// The winding crown at 3 o'clock: a stepped collar, a crystal housing with the flyball governor on the stem, and
// the fluted crown with its cabochon. `spread` is the governor arms' angle from the spindle, in degrees.
function crown(spread, p) {
  const o = [];
  o.push(`<polygon points="470,-30 512,-30 512,-22 522,-22 522,22 512,22 512,30 470,30" fill="url(#${p}crownLin)" stroke="#4d3612" stroke-width="1.5"/>`);
  o.push(`<rect x="520" y="-6" width="180" height="12" fill="url(#${p}crownLin)" stroke="#4d3612" stroke-width="1"/>`);
  const hingeX = 548, arm = 58, rad = spread * Math.PI / 180;
  const sleeve = hingeX + 2 * arm * 0.55 * Math.cos(rad);
  for (const side of [-1, 1]) {
    const bx = hingeX + arm * Math.cos(rad), by = side * arm * Math.sin(rad);
    const mx = hingeX + arm * 0.55 * Math.cos(rad), my = side * arm * 0.55 * Math.sin(rad);
    o.push(`<line x1="${hingeX}" y1="0" x2="${f2(bx)}" y2="${f2(by)}" stroke="#e2c27e" stroke-width="3"/>`);
    o.push(`<line x1="${f2(mx)}" y1="${f2(my)}" x2="${f2(sleeve)}" y2="0" stroke="#c89a52" stroke-width="2"/>`);
    o.push(`<circle cx="${f2(bx)}" cy="${f2(by)}" r="11" fill="url(#${p}brass)" stroke="#4d3612" stroke-width="1.5"/>`);
    o.push(`<circle cx="${f2(bx - 3)}" cy="${f2(by - 3)}" r="3.5" fill="#fff6d6" opacity="0.8"/>`);
  }
  o.push(`<rect x="${hingeX - 5}" y="-9" width="10" height="18" fill="#9b7434" stroke="#4d3612" stroke-width="1"/>`);
  o.push(`<rect x="${f2(sleeve - 6)}" y="-10" width="12" height="20" fill="#9b7434" stroke="#4d3612" stroke-width="1"/>`);
  o.push(`<rect x="526" y="-74" width="128" height="148" rx="22" fill="url(#crystal)" opacity="0.28" stroke="#eafcff" stroke-width="1.6"/>`);
  o.push(`<line x1="540" y1="-62" x2="540" y2="62" stroke="#ffffff" stroke-width="2" opacity="0.6"/>`);
  for (const x of [526, 654]) o.push(`<rect x="${x - 6}" y="-80" width="12" height="160" rx="3" fill="url(#${p}crownLin)" stroke="#4d3612" stroke-width="1"/>`);
  o.push(`<polygon points="690,-30 706,-30 706,-44 716,-44 716,44 706,44 706,30 690,30" fill="url(#${p}crownLin)" stroke="#4d3612" stroke-width="1.4"/>`);
  o.push(`<rect x="714" y="-62" width="40" height="124" rx="7" fill="url(#${p}crownLin)" stroke="#4d3612" stroke-width="1.6"/>`);
  for (let i = 0; i < 15; i++) { const y = -56 + i * 8; o.push(`<line x1="716" y1="${y}" x2="752" y2="${y}" stroke="#4d3612" stroke-width="1.6" opacity="0.7"/>`); }
  o.push(`<path d="M754 -36 Q778 0 754 36 Z" fill="url(#crystal)" stroke="#eafcff" stroke-width="1.4"/>`);
  o.push(`<path d="M756 -26 Q766 -10 760 4" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.7"/>`);
  return o.join("\n");
}


function board(title, D, hourFrac, spread, aligned) {
  const formatted = formatDate(D + hourFrac);
  // Beside a clock, the solar and eclipse year numbers are joined by an interpunct, not a colon.
  const date = formatted.date.replace(/(\d+):(\d+)$/, "$1·$2"), clock = formatted.clock;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@400;600&amp;family=Poiret+One&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:#c89a52}a:hover{color:#f4dfa6}
</style>
</helmet>
<div style="width: 1400px; height: 1240px; box-sizing: border-box; background: #0f1220; padding: 48px 40px; display: flex; flex-direction: column; align-items: center; gap: 28px; font-family: 'Josefin Sans', sans-serif; color: #e2c27e">
${face(D, hourFrac, spread, aligned)}
<div style="width: 940px; margin-right: 376px; box-sizing: border-box; border: 2px solid #c89a52; outline: 1px solid #5a3f17; outline-offset: 5px; background: #171b30; padding: 18px 28px; display: flex; flex-direction: column; align-items: center; gap: 6px">
<div style="display: flex; flex-direction: row; align-items: baseline; gap: 40px"><span style="font-family: 'Poiret One', sans-serif; font-size: 34px; letter-spacing: 0.5px; color: #f4dfa6">${date}</span><span style="font-family: 'Poiret One', sans-serif; font-size: 30px; color: #c89a52">${clock}</span></div>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1400,"height":1240}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
}

const main = board("A date in the Round", 29 * 365 + 6 * 20 + 11, (21 + 40 / 60) / 24, 42, false);
const realign = board("The Round turns", 0, 0, 7, true);
fs.writeFileSync(`${outDir}/project/Main.dc.html`, main);
fs.writeFileSync(`${outDir}/project/Realignment.dc.html`, realign);
// Standalone copies for a headless look.
const strip = s => s.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<\/?x-dc>|<\/?helmet>/g, "");
fs.writeFileSync(`${outDir}/preview-main.html`, strip(main));
fs.writeFileSync(`${outDir}/preview-realign.html`, strip(realign));
console.log("sizes", main.length, realign.length);
