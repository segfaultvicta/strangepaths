// A browser cache for the sites' vistas (2026-11-30, at the user's request). A vista takes the worker 2–3.5 s to build
// and is about 40 MB, so it is built once and kept in IndexedDB: a later visit to the site reads it back from disk.
//
// The cache is keyed by site and stamped with a fingerprint of the worker script, which is where the vista is built:
// any change to the terrain code changes the worker bundle, so stale vistas are never used, in development or in
// production, without anyone bumping a version. Anything that fails (no IndexedDB, private browsing, quota, a fetch
// error) leaves the cache empty and the worker builds as before; it never throws.

const DATABASE = "oikoumene-vistas"
const STORE = "vistas"

const request = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

async function fingerprint(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Failed to load ${url}`)
  const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer())
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("")
}

// Deletes the whole cache, without waiting (2026-12-13: a worker in Firefox died, below its script, reading a stored
// vista back, on every load until the site's data was cleared; index.js calls this when the vista worker dies so). The
// deletion waits on any connection still open (the prefetching worker's), so a worker started meanwhile is told not to
// use the cache at all (disable), rather than open it behind the deletion and wait.
export function clearVistaCache() {
  try {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(DATABASE)
  } catch (error) {
    console.warn("Vista cache could not be cleared", error)
  }
}

// Returns { get(site): Promise<vista | null>, put(site, vista): Promise<void>, disable() }.
export function createVistaCache({ workerUrl }) {
  let ready = null
  let disabled = false
  const open = () => {
    if (disabled) return Promise.resolve(null)
    ready ??= (async () => {
      if (typeof indexedDB === "undefined" || typeof crypto === "undefined" || !crypto.subtle) return null
      const version = await fingerprint(workerUrl)
      const opening = indexedDB.open(DATABASE, 1)
      opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
      const db = await request(opening)
      return { db, version }
    })().catch(error => {
      console.warn("Vista cache unavailable", error)
      return null
    })
    return ready
  }

  return {
    disable() { disabled = true },
    async get(site) {
      try {
        const handle = await open()
        if (!handle) return null
        const entry = await request(handle.db.transaction(STORE, "readonly").objectStore(STORE).get(site))
        return entry && entry.version === handle.version ? entry.vista : null
      } catch (error) {
        console.warn("Vista cache read failed", error)
        return null
      }
    },
    async put(site, vista) {
      try {
        const handle = await open()
        if (!handle) return
        await request(handle.db.transaction(STORE, "readwrite").objectStore(STORE).put({ version: handle.version, vista }, site))
      } catch (error) {
        console.warn("Vista cache write failed", error)
      }
    },
  }
}
