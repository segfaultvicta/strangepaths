import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import { eclipseEvents, locationFor } from "../../js/oikoumene/sim/core.js";

// The worker keeps its maps and vista queue at module level, so each case imports a fresh instance
// (the query string gives it its own module record). It posts through globalThis.self, which each
// case installs before importing. Flat 1440×720 maps, as in terrain.test.mjs; the builds are slow
// (each vista takes seconds; the cloud map is baked offline now), so the cases are kept to the minimum.

const width = 1440, height = 720, cells = width * height;

// Vista requests are answered asynchronously (the worker first checks the browser cache, which misses in Node).
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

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

test("a vista requested before the maps is queued, then served once they arrive, in request order", async () => {
  const { posted, send } = await loadWorker();
  send({ type: "vista", key: "near" });
  send({ type: "vista", key: "rim" });
  await settle();
  assert.equal(posted.length, 0, "nothing is built or posted before the maps arrive");

  send(flatMaps());
  assert.deepEqual(posted.map(message => message.type), ["vista", "vista"]);
  assert.deepEqual(posted.map(message => message.key), ["near", "rim"]);
  assert.equal(posted[0].vista.columns, 3072);
  assert.equal(posted[0].vista.rows, 1200);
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

test("a vista requested after the maps is served immediately", async () => {
  const { posted, send } = await loadWorker();
  send(flatMaps());
  assert.deepEqual(posted.map(message => message.type), [], "the maps alone post nothing");

  send({ type: "vista", key: "rim" });
  await settle();
  assert.deepEqual(posted.map(message => message.type), ["vista"], "the vista is posted once the cache has missed");
  assert.equal(posted[0].key, "rim");
});
