// Builds 2026-12-11-orrery-and-globe-sketch.html from the sketch module, the real astrolabe and its compiled CSS.
// Run from the repo root after `mix assets.build`: node docs/design-plans/2026-12-11-orrery-and-globe-build.mjs
import { readFileSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { readPNG, writePNG } from "../../assets/scripts/lib/png.mjs"

const here = new URL(".", import.meta.url).pathname
const repo = new URL("../../", import.meta.url).pathname
const js = execFileSync(`${repo}_build/esbuild-linux-x64`, [`${here}2026-12-11-orrery-and-globe-sketch.mjs`, "--bundle", "--format=iife", "--minify"], { maxBuffer: 1 << 26 }).toString()

// The astrolabe's compiled rules, from the first to the colon's last.
const css = readFileSync(`${repo}priv/static/assets/app.css`, "utf8").split("\n")
const from = css.findIndex(l => l.startsWith(".oikoumene-astrolabe {"))
const to = css.findIndex((l, i) => i > from && l.startsWith(".oikoumene-glyph {"))
const hidden = css.findIndex(l => l.startsWith(".oikoumene-visually-hidden {"))
const astrolabeCss = css.slice(from, to).join("\n") + "\n" + css.slice(hidden, hidden + 9).join("\n")

// Box-averaged downscale of a map (rows from the top), RGB.
function shrink(src, W, H) {
  const out = new Float32Array(W * H * 3), fx = src.width / W, fy = src.height / H, c = src.channels
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0
    for (let sy = Math.floor(y * fy); sy < Math.floor((y + 1) * fy); sy += 2) for (let sx = Math.floor(x * fx); sx < Math.floor((x + 1) * fx); sx += 2) {
      const k = (sy * src.width + sx) * c; r += src.data[k]; g += src.data[k + 1]; b += src.data[k + 2]; n++
    }
    out.set([r / n, g / n, b / n], (y * W + x) * 3)
  }
  return out
}
// A blur that wraps in longitude, then k-means: an enamel palette and a map of palette indices.
function enamel(src, W, H, k, blur, along = 0) {
  let px = shrink(src, W, H)
  for (let pass = 0; pass < along; pass++) {   // along longitude only (the giant's bands)
    const next = new Float32Array(px.length)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
      let s = 0
      for (let dx = -2; dx <= 2; dx++) s += px[(y * W + (x + dx + W) % W) * 3 + ch]
      next[(y * W + x) * 3 + ch] = s / 5
    }
    px = next
  }
  for (let pass = 0; pass < blur; pass++) {
    const next = new Float32Array(px.length)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
      let s = 0, n = 0
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = Math.min(H - 1, Math.max(0, y + dy)), xx = (x + dx + W) % W
        s += px[(yy * W + xx) * 3 + ch]; n++
      }
      next[(y * W + x) * 3 + ch] = s / n
    }
    px = next
  }
  const n = W * H, sorted = Array.from({ length: n }, (_, i) => i).sort((a, b) => (px[a * 3] + px[a * 3 + 1] + px[a * 3 + 2]) - (px[b * 3] + px[b * 3 + 1] + px[b * 3 + 2]))
  let centres = Array.from({ length: k }, (_, j) => [...px.slice(sorted[Math.floor((j + .5) / k * n)] * 3, sorted[Math.floor((j + .5) / k * n)] * 3 + 3)])
  const idx = new Uint8Array(n)
  for (let it = 0; it < 20; it++) {
    const sum = centres.map(() => [0, 0, 0, 0])
    for (let i = 0; i < n; i++) {
      let best = 0, bd = Infinity
      centres.forEach((c, j) => { const d = (px[i * 3] - c[0]) ** 2 + (px[i * 3 + 1] - c[1]) ** 2 + (px[i * 3 + 2] - c[2]) ** 2; if (d < bd) { bd = d; best = j } })
      idx[i] = best; sum[best][0] += px[i * 3]; sum[best][1] += px[i * 3 + 1]; sum[best][2] += px[i * 3 + 2]; sum[best][3]++
    }
    centres = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centres[j])
  }
  // Spread the enamels apart a little from their mean (enamel is vivid), and ship the blurred colour itself:
  // the page samples it smoothly and snaps each pixel to the nearest enamel, so the wires follow smooth curves.
  const mean = [0, 1, 2].map(ch => centres.reduce((s, c) => s + c[ch], 0) / k)
  const palette = centres.map(c => c.map((v, ch) => Math.round(Math.min(255, Math.max(0, mean[ch] + (v - mean[ch]) * 1.25)))))
  return { w: W, h: H, palette, centres: centres.map(c => c.map(Math.round)), rgb: Buffer.from(Uint8Array.from(px, v => Math.round(v))).toString("base64") }
}
const moonSrc = readPNG(readFileSync(`${repo}docs/reference/oikoumene/assets/oikoumene-surface-colors.png`))
const giantSrc = readPNG(readFileSync(`${repo}priv/static/images/oikoumene/giant-clouds.png`))
// The giant's enamels by hand, from its character: four bands of violet by lightness quantile, and peach for its
// warmest, brightest streaks and the rose storm cluster.
function giantEnamel(src, W, H) {
  const e = enamel(src, W, H, 2, 1, 5)
  const px = Buffer.from(e.rgb, "base64"), n = W * H
  const L = i => .3 * px[i * 3] + .55 * px[i * 3 + 1] + .15 * px[i * 3 + 2], warm = i => px[i * 3] - px[i * 3 + 2]
  const ls = Array.from({ length: n }, (_, i) => L(i)).sort((a, b) => a - b), ws = Array.from({ length: n }, (_, i) => warm(i)).sort((a, b) => a - b)
  const q = (a, f) => a[Math.floor(f * (a.length - 1))]
  return { w: W, h: H, rgb: e.rgb, mode: "bands",
    bands: [q(ls, .3), q(ls, .6), q(ls, .85)], warm: q(ws, .93), warmL: q(ls, .55),
    palette: [[52, 40, 104], [96, 74, 160], [134, 128, 214], [196, 182, 236], [238, 172, 138], [214, 128, 146]] }
}
const enamels = JSON.stringify({ moon: enamel(moonSrc, 144, 72, 5, 2), giant: giantEnamel(giantSrc, 144, 72) })

// The colour map at 720 × 360 for the globe.
const W = moonSrc.width / 2, H = moonSrc.height / 2, out = Buffer.alloc(W * H * 3)
const half = shrink(moonSrc, W, H)
for (let i = 0; i < out.length; i++) out[i] = Math.round(half[i])
const map = "data:image/png;base64," + writePNG({ width: W, height: H, channels: 3, data: out }).toString("base64")
const eclipses = readFileSync(`${repo}priv/static/images/oikoumene/eclipse-events.json`, "utf8")

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Observatory: orrery and globe sketch</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poiret+One&display=swap" rel="stylesheet">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#04060d}
.oikoumene-root{position:fixed;inset:0;background:radial-gradient(ellipse at 60% 30%,#1a2246 0%,#0a0f22 45%,#04060d 100%);font-family:"Poiret One",serif;color:#f4dfa6}
.oikoumene-root::before{content:"";position:absolute;inset:0;background-image:radial-gradient(1px 1px at 12% 18%,#fff8 50%,transparent 51%),radial-gradient(1px 1px at 47% 9%,#fff6 50%,transparent 51%),radial-gradient(1.5px 1.5px at 66% 24%,#fffa 50%,transparent 51%),radial-gradient(1px 1px at 83% 12%,#fff7 50%,transparent 51%),radial-gradient(1px 1px at 58% 47%,#fff5 50%,transparent 51%),radial-gradient(1px 1px at 31% 61%,#fff6 50%,transparent 51%),radial-gradient(1.5px 1.5px at 74% 58%,#fff8 50%,transparent 51%),radial-gradient(1px 1px at 92% 36%,#fff6 50%,transparent 51%),radial-gradient(1px 1px at 41% 33%,#fff5 50%,transparent 51%);pointer-events:none}
#machine{position:absolute;inset:0;width:100%;height:100%}
.sketch-bar{position:absolute;top:12px;right:14px;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;max-width:min(560px,60vw);font-size:15px}
.sketch-bar button{font:inherit;color:#f4dfa6;background:#141a33cc;border:1px solid #8a6428;border-radius:3px;padding:6px 10px;cursor:pointer}
.sketch-bar button:hover,.sketch-bar button:focus-visible{border-color:#f4dfa6;outline:none}
.sketch-site{position:absolute;top:96px;right:16px;font-size:15px;opacity:.8}
${astrolabeCss}
</style></head><body>
<div id="oikoumene" class="oikoumene-root" data-map="${map}">
  <canvas id="machine" aria-hidden="true"></canvas>
  <div class="sketch-bar">
    <button type="button" data-site-button="near">Synydron</button>
    <button type="button" data-site-button="pole">Telesterion</button>
    <button type="button" data-site-button="alsos">Alsos Machedatos</button>
    <button type="button" data-site-button="rim">Theoria Hypsiste</button>
    <button type="button" data-site-button="far">Teratourgeion</button>
    <button type="button" id="to-season">Run an eclipse season</button>
    <button type="button" id="to-turn">Watch the Round turn</button>
  </div>
  <p class="sketch-site">Site: <span id="site-name"></span> (or press a pin on the globe; drag the globe to turn it)</p>
  <section class="oikoumene-astrolabe" aria-label="Calendars and time" aria-describedby="observatory-astrolabe-help">
    <div class="oikoumene-astrolabe-device" data-astrolabe data-label-device="Calendar astrolabe" data-label-round="Round of 52 years"
      data-label-solar="Solar year" data-label-eclipse="Eclipse year" data-label-day="Hour hand" data-label-lever="Speed lever"
      data-label-next="Next eclipse seen from here" data-label-previous="Previous eclipse seen from here"></div>
    <div class="oikoumene-readout" data-readout aria-hidden="true"></div>
    <p class="oikoumene-visually-hidden" data-astrolabe-date></p>
    <p class="oikoumene-visually-hidden" id="observatory-astrolabe-help">Drag a ring, or use the arrow keys on it, to move through time. On the speed lever, the arrow keys change speed and Space pauses or resumes.</p>
  </section>
</div>
<script type="application/json" id="enamels">${enamels}</script>
<script type="application/json" id="eclipses">${eclipses}</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>
`
writeFileSync(`${here}2026-12-11-orrery-and-globe-sketch.html`, html)
console.log(`wrote ${(html.length / 1024).toFixed(0)} KB`)
