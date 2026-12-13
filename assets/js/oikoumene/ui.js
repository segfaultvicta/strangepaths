// Saved-state binding, the site buttons and the panel toggles for the observatory. Pure maths lives in state.js; the
// time control is the astrolabe (astrolabe.js).
import { STORAGE_KEY, serializeState } from "./state.js"

const SAVE_DELAY_MS = 2000

// localStorage access can throw (blocked site data, private windows) even to read the property.
function storageArea() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

// Storage that never throws. read() gives the raw string or null; write() silently does nothing
// when storage is blocked or full. key: the item (the observatory's saved state unless given).
export function safeStorage(area = storageArea(), key = STORAGE_KEY) {
  return {
    read() {
      try {
        const value = area?.getItem(key)
        return typeof value === "string" ? value : null
      } catch {
        return null
      }
    },
    write(value) {
      try {
        area?.setItem(key, value)
      } catch {
        // Blocked or full: the page keeps working, the state is simply not remembered.
      }
    },
  }
}

// Coalesces saves: the first save starts a 2 s timer and later saves within it only replace the
// pending state, so one write carries the latest state. flush() runs on pagehide and destroy.
export function createPersistence(storage = safeStorage()) {
  let pending = null
  let timer = null
  const flush = () => {
    if (pending !== null) {
      storage.write(pending)
      pending = null
    }
    clearTimeout(timer)
    timer = null
  }
  const onPageHide = () => flush()
  globalThis.window?.addEventListener?.("pagehide", onPageHide)
  return {
    read: () => storage.read(),
    save(state) {
      pending = serializeState(state)
      if (timer === null) timer = setTimeout(flush, SAVE_DELAY_MS)
    },
    destroy() {
      globalThis.window?.removeEventListener?.("pagehide", onPageHide)
      flush()
    },
  }
}

// The site buttons on the globe ([data-site]): a click chooses the site; aria-pressed marks the chosen one.
// How near the pointer is to a globe pin, 0 beyond `range` px to 1 on it, eased so the glow gathers as it closes in.
export function pinNearness(distance, range = SPOT_GLOW_RANGE) {
  const t = Math.max(0, 1 - distance / range)
  return t * t * (3 - 2 * t)
}
export const SPOT_GLOW_RANGE = 140

// The globe's pins glow as the pointer approaches them (they carry no names, so this is how they are found): sets
// --oik-near (0–1) on each shown [data-site] pin from the pointer's distance to its centre, and 0 when the pointer
// leaves the page. Returns { destroy }.
export function createPinGlow(root, { range = SPOT_GLOW_RANGE } = {}) {
  const pins = [...root.querySelectorAll("[data-site]")]
  const set = (pin, value) => pin.style?.setProperty?.("--oik-near", value.toFixed(3))
  const onMove = event => {
    for (const pin of pins) {
      if (pin.hidden || !pin.getBoundingClientRect) { set(pin, 0); continue }
      const r = pin.getBoundingClientRect()
      set(pin, pinNearness(Math.hypot(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2)), range))
    }
  }
  const onLeave = () => { for (const pin of pins) set(pin, 0) }
  root.addEventListener?.("pointermove", onMove)
  root.addEventListener?.("pointerleave", onLeave)
  return {
    destroy() {
      root.removeEventListener?.("pointermove", onMove)
      root.removeEventListener?.("pointerleave", onLeave)
    },
  }
}

export function createSiteButtons(root, { onSite }) {
  const buttons = [...root.querySelectorAll("[data-site]")]
  const cleanups = buttons.map(button => {
    const fn = () => onSite(button.dataset.site)
    button.addEventListener("click", fn)
    return () => button.removeEventListener("click", fn)
  })
  return {
    sync(key) { for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.site === key)) },
    destroy() { while (cleanups.length) cleanups.pop()() },
  }
}

// The panels' one glyph (narrow screens only; wider screens always show the panels and hide the glyph by CSS).
// `panels` is the saved {key: boolean} object and is updated in place; the glyph shows or hides every panel together:
// aria-pressed on the glyph, `hidden` on each [data-panel] section. A click calls onToggle(key, shown) per panel. When
// the focus is inside the panels being hidden, the glyph takes it first, so focus is never lost. showAll() shows them
// all (a screen widening past narrow).
export function createPanelToggles(root, { panels, onToggle = () => {} }) {
  const cleanups = []
  const sections = [...root.querySelectorAll("[data-panel]")]
  const glyph = root.querySelector("[data-panels-toggle]")

  const render = () => {
    const shown = Object.values(panels).some(Boolean)
    glyph?.setAttribute("aria-pressed", String(shown))
    for (const section of sections) section.hidden = !panels[section.dataset.panel]
  }

  function setAll(shown) {
    if (!shown && sections.some(section => section.contains(root.ownerDocument?.activeElement))) glyph?.focus()
    for (const key of Object.keys(panels)) {
      if (panels[key] === shown) continue
      panels[key] = shown
      onToggle(key, shown)
    }
    render()
  }

  render()
  if (glyph) {
    const onClick = () => setAll(!Object.values(panels).some(Boolean))
    glyph.addEventListener("click", onClick)
    cleanups.push(() => glyph.removeEventListener("click", onClick))
  }

  function destroy() {
    while (cleanups.length) cleanups.pop()()
  }

  return { showAll: () => setAll(true), destroy }
}
