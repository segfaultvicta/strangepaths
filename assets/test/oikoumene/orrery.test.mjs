import { test } from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { createOrrery, GIMBAL } from "../../js/oikoumene/orrery.js";
import { readPNG } from "../../scripts/lib/png.mjs";
import { decodeHeightmapRG } from "../../js/oikoumene/sim/terrain.js";
import { globeConstants } from "../../js/oikoumene/sim/globe.js";
import { cameraBasis } from "../../js/oikoumene/sim/globe.js";

// A canvas whose 2D context counts its clears (one per redraw) and ignores everything else.
function canvas() {
  const context = new Proxy({ clears: 0 }, {
    get(object, name) {
      if (name in object) return object[name];
      if (name === "clearRect") return () => { object.clears++; };
      if (name === "createRadialGradient" || name === "createLinearGradient") return () => ({ addColorStop() {} });
      return () => {};
    },
    set(object, name, value) { object[name] = value; return true; },
  });
  return { clientWidth: 420, clientHeight: 420, width: 0, height: 0, context, getContext: () => context };
}

test("the rings redraw on every frame the globe turns, not on the orrery's throttle, and skip frames where nothing moved", () => {
  const front = canvas(), back = canvas();
  const orrery = createOrrery({ machine: null, rings: front, ringsBack: back, getDevicePixelRatio: () => 1 });
  const globe = yaw => ({ centre: [210, 210], radius: 150, basis: cameraBasis(yaw, .2) });
  const egregore = [.6, .5, .62];
  orrery.drawRings({ globe: globe(0), egregore, dt: 0 });
  assert.equal(front.context.clears, 1);
  assert.equal(back.context.clears, 1);
  orrery.drawRings({ globe: globe(0), egregore, dt: .016 });
  assert.equal(front.context.clears, 1, "nothing moved: no redraw");
  for (let i = 1; i <= 5; i++) orrery.drawRings({ globe: globe(i * .01), egregore, dt: .016 });
  assert.equal(front.context.clears, 6, "each frame of a turn redraws");
  assert.equal(back.context.clears, 6);
  orrery.drawRings({ globe: globe(.05), egregore, dt: .016, show: false });
  assert.equal(front.context.clears, 6, "hidden: nothing drawn");
});

test("the gimbal's innermost ring clears the globe's highest relief, and the rings nest without touching", () => {
  const file = fileURLToPath(new URL("../../../priv/static/images/oikoumene/heightmap-rg.png", import.meta.url));
  const heightmap = readPNG(readFileSync(file));
  const { globeOuterRadius } = globeConstants({ elevation: decodeHeightmapRG(heightmap.data, 1440, 720, heightmap.channels) });
  // a ring's bar reaches GIMBAL.width / 2 in toward the globe
  assert.ok(GIMBAL.inner - GIMBAL.width / 2 > globeOuterRadius + .02, `inner ring ${GIMBAL.inner} vs relief ${globeOuterRadius}`);
  assert.ok(GIMBAL.middle - GIMBAL.inner > GIMBAL.width && GIMBAL.outer - GIMBAL.middle > GIMBAL.width, "the bars never touch");
  assert.ok(Math.abs(GIMBAL.crystal - (globeOuterRadius + .01)) < .002, "the loops sit at the height gl/globe.js hovers the crystal");
});
