import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import { eclipseEvents, locationFor } from "../../js/oikoumene/sim/core.js";

// The worker keeps its maps and vista queue at module level, so each case imports a fresh instance
// (the query string gives it its own module record). It posts through globalThis.self, which each
// case installs before importing. Flat 1440×720 maps, as in terrain.test.mjs; the builds are slow
// (cloud map and each vista take seconds), so the cases are kept to the minimum.

const width = 1440, height = 720, cells = width * height;

const flatMaps = () => {
  const colors = new Uint8ClampedArray(cells * 4);
  for (let i = 0; i < cells; i++) {
    colors[i * 4] = 120;
    colors[i * 4 + 1] = 120;
    colors[i * 4 + 2] = 120;
    colors[i * 4 + 3] = 255;
  }
  return { type: "maps", width, height, elevation: new Float32Array(cells).fill(100), colors };
};

let instance = 0;
async function loadWorker() {
  const posted = [];
  globalThis.self = { postMessage: (message) => { posted.push(message); }, onmessage: null };
  await import(`../../js/oikoumene/worker.js?case=${++instance}`);
  const { onmessage } = globalThis.self;
  return { posted, send: data => onmessage({ data }) };
}

afterEach(() => {
  delete globalThis.self;
});

test("a vista requested before the maps is queued, then served after the cloud map in request order", async () => {
  const { posted, send } = await loadWorker();
  send({ type: "vista", key: "near" });
  send({ type: "vista", key: "rim" });
  assert.equal(posted.length, 0, "nothing is built or posted before the maps arrive");

  send(flatMaps());
  assert.deepEqual(posted.map(message => message.type), ["cloud", "vista", "vista"]);
  assert.deepEqual(posted.slice(1).map(message => message.key), ["near", "rim"]);
  assert.equal(posted[0].cloud.width, width);
  assert.equal(posted[0].cloud.height, height);
  assert.equal(posted[1].vista.columns, 1536);
  assert.equal(posted[1].vista.rows, 596);
});

test("an events request posts the eclipse events for the observer location, without needing the maps", async () => {
  const { posted, send } = await loadWorker();
  const lat = -10, lon = 40, height = 0, year = 3;
  send({ type: "events", site: "rim", year, lat, lon, height });
  assert.equal(posted.length, 1, "events are posted synchronously and do not wait for the maps");
  assert.deepEqual(posted[0], {
    type: "events",
    site: "rim",
    year,
    events: eclipseEvents(year, locationFor(lat, lon, height)),
  });
});

test("a vista requested after the maps is served immediately, without a second cloud map", async () => {
  const { posted, send } = await loadWorker();
  send(flatMaps());
  assert.deepEqual(posted.map(message => message.type), ["cloud"]);

  send({ type: "vista", key: "rim" });
  assert.deepEqual(posted.map(message => message.type), ["cloud", "vista"], "the vista is posted by the time the message returns");
  assert.equal(posted[1].key, "rim");
});
