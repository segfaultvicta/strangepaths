import { test } from "node:test";
import assert from "node:assert/strict";

import { createVistaCache } from "../../js/oikoumene/vista-cache.js";

test("without IndexedDB the vista cache misses quietly and stores nothing, so the worker builds as before", async () => {
  const saved = globalThis.indexedDB;
  delete globalThis.indexedDB;
  try {
    const cache = createVistaCache({ workerUrl: "/worker.js" });
    assert.equal(await cache.get("alsos"), null);
    await cache.put("alsos", { depths: new Float32Array(4) });
    assert.equal(await cache.get("alsos"), null);
  } finally {
    if (saved !== undefined) globalThis.indexedDB = saved;
  }
});

test("a cached vista is used only when it was built by the same worker script", async () => {
  // A minimal in-memory IndexedDB, and a worker script whose contents can change.
  const stores = new Map();
  const later = (req, value) => setTimeout(() => { req.result = value; req.onsuccess?.(); }, 0);
  const db = {
    transaction: () => ({
      objectStore: () => ({
        get: key => { const req = {}; later(req, stores.get(key)); return req; },
        put: (value, key) => { const req = {}; stores.set(key, value); later(req, undefined); return req; },
      }),
    }),
    createObjectStore: () => {},
  };
  const savedDB = globalThis.indexedDB, savedFetch = globalThis.fetch;
  let script = "worker v1";
  globalThis.indexedDB = { open: () => { const req = {}; setTimeout(() => { req.result = db; req.onupgradeneeded?.(); req.onsuccess?.(); }, 0); return req; } };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new TextEncoder().encode(script).buffer });
  try {
    const first = createVistaCache({ workerUrl: "/worker.js" });
    await first.put("alsos", { marker: 1 });
    assert.deepEqual(await first.get("alsos"), { marker: 1 });
    script = "worker v2";
    const second = createVistaCache({ workerUrl: "/worker.js" });
    assert.equal(await second.get("alsos"), null, "a vista from an older worker is not used");
  } finally {
    globalThis.indexedDB = savedDB;
    globalThis.fetch = savedFetch;
    if (savedDB === undefined) delete globalThis.indexedDB;
  }
});
