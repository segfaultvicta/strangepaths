import { test } from "node:test";
import assert from "node:assert/strict";

import { paniniDepth, paniniRay } from "../../js/oikoumene/gl/projection.js";
import { paniniStrength } from "../../js/oikoumene/sim/surface-frame.js";

const rad = Math.PI / 180;
const camera = { forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1] };
// The image-plane point (plane units) of an eye-frame point.
const project = (p, panini) => {
  const depth = paniniDepth(p, { ...camera, panini });
  return [p[0] / depth, p[2] / depth];
};
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

test("at strength 0 the projection is the plain pinhole one", () => {
  for (const p of [[.3, 1, .2], [-.8, 1, -.4], [1.5, 1, .9]]) {
    const [X, Y] = project(p, 0);
    assert.ok(Math.abs(X - p[0] / p[1]) < 1e-12 && Math.abs(Y - p[2] / p[1]) < 1e-12);
  }
});

test("a direction projected and turned back into a ray is itself, at any strength", () => {
  for (const panini of [0, .4, 1]) {
    for (const p of [[.3, 1, .2], [-1.4, 1, -.4], [2.5, 1, .9], [.01, 1, -1.2], [-3, .4, .5]]) {
      const ray = paniniRay(project(p, panini), { ...camera, panini });
      const expected = unit(p);
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(ray[i] - expected[i]) < 1e-9, `${panini}: ${p} → ${ray}`);
    }
  }
});

test("verticals stay vertical: points above one another project to the same X", () => {
  for (const panini of [0, .5, 1]) {
    const xs = [-1, 0, .5, 2].map(height => project([1.2, .8, height], panini)[0]);
    for (const x of xs) assert.ok(Math.abs(x - xs[0]) < 1e-12);
  }
});

test("at full strength the stretch at the edge of a wide view is much smaller", () => {
  // How much wider a small object 60° to the side is drawn than one straight ahead.
  const widthAt = (angle, panini) => {
    const a = project([Math.sin(angle * rad), Math.cos(angle * rad), 0], panini)[0];
    const b = project([Math.sin((angle + .1) * rad), Math.cos((angle + .1) * rad), 0], panini)[0];
    return b - a;
  };
  const stretch = panini => widthAt(60, panini) / widthAt(0, panini);
  assert.ok(stretch(0) > 3.9, `pinhole ${stretch(0)}`);
  assert.ok(stretch(1) < 1.4, `Panini ${stretch(1)}`);
});

test("paniniStrength(): 0 for narrow views, 1 for wide ones, rising smoothly between", () => {
  assert.equal(paniniStrength(40 * rad), 0);
  assert.equal(paniniStrength(110 * rad), 1);
  assert.ok(paniniStrength(75 * rad) > .3 && paniniStrength(75 * rad) < .7);
});
