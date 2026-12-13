// The sea lab (2026-12-12): a tuning panel for the open sea (gl/ocean.js), shown only when the page's address carries
// ?oceanlab. A development tool, removed once the sea's settings are chosen (they then become OCEAN_DEFAULTS), so its
// few words are written here rather than in the template's labels. Settings persist in their own storage item, and
// "copy" puts them on the clipboard as JSON, to be baked in.
import { OCEAN_CONTROLS, OCEAN_DEFAULTS } from "./gl/ocean.js"
import { safeStorage } from "./ui.js"

export const OCEAN_LAB_KEY = "oikoumene-ocean-lab"

export function oceanLabWanted(search = globalThis.location?.search ?? "") {
  try {
    return new URLSearchParams(search).has("oceanlab")
  } catch {
    return false
  }
}

// Saved settings, each checked on its own (a bad or missing one takes its default; numbers clamped to their range).
export function restoreOceanParams(raw) {
  let saved = {}
  try {
    const parsed = JSON.parse(raw ?? "{}")
    if (parsed && typeof parsed === "object") saved = parsed
  } catch {
    saved = {}
  }
  const params = { ...OCEAN_DEFAULTS, calendar: true }
  if (typeof saved.on === "boolean") params.on = saved.on
  params.calendar = typeof saved.calendar === "boolean" ? saved.calendar : true
  for (const { key, min, max } of OCEAN_CONTROLS) {
    const value = saved[key]
    if (typeof value === "number" && Number.isFinite(value)) params[key] = Math.min(max, Math.max(min, value))
  }
  return params
}

export function createOceanLab(doc = globalThis.document, storage = safeStorage(undefined, OCEAN_LAB_KEY)) {
  let params = restoreOceanParams(storage.read())
  let shownAt = -Infinity
  const save = () => storage.write(JSON.stringify(params))

  const panel = doc.createElement("div")
  panel.className = "oikoumene-sea-lab"
  Object.assign(panel.style, {
    position: "fixed", top: "12px", right: "12px", zIndex: 1000, width: "260px", padding: "10px 12px",
    background: "rgba(8, 10, 20, .82)", color: "#cfd6ea", font: "11px/1.35 ui-monospace, monospace",
    border: "1px solid rgba(160, 170, 220, .35)", borderRadius: "6px", maxHeight: "90vh", overflowY: "auto",
  })
  // The camera listens on the canvas below; nothing here should reach it.
  for (const type of ["pointerdown", "wheel", "keydown"]) panel.addEventListener(type, event => event.stopPropagation())

  const title = doc.createElement("div")
  title.textContent = "sea lab"
  Object.assign(title.style, { fontWeight: "bold", marginBottom: "6px", letterSpacing: ".08em" })
  panel.append(title)

  const toggleRow = doc.createElement("label")
  Object.assign(toggleRow.style, { display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" })
  const toggle = doc.createElement("input")
  toggle.type = "checkbox"
  toggle.checked = params.on
  toggle.addEventListener("change", () => { params = { ...params, on: toggle.checked }; save() })
  toggleRow.append(toggle, doc.createTextNode("new sea (off: the old water)"))
  panel.append(toggleRow)

  // Following the calendar, the date's weather stands in for some sliders, which show it and don't move. Switched off,
  // they keep the weather they were showing, to be changed from there.
  let live = null
  const calendarRow = doc.createElement("label")
  Object.assign(calendarRow.style, { display: "flex", gap: "6px", alignItems: "center" })
  const calendar = doc.createElement("input")
  calendar.type = "checkbox"
  calendar.checked = params.calendar
  const today = doc.createElement("div")
  Object.assign(today.style, { minHeight: "15px", margin: "2px 0 6px", opacity: ".75" })
  calendar.addEventListener("change", () => {
    const kept = {}
    if (!calendar.checked && live) for (const { key } of OCEAN_CONTROLS) if (key in live) kept[key] = live[key]
    params = restoreOceanParams(JSON.stringify({ ...params, ...kept, calendar: calendar.checked }))
    live = null
    sliders.forEach(show => show())
    save()
  })
  calendarRow.append(calendar, doc.createTextNode("follow the calendar"))
  panel.append(calendarRow, today)

  const sliders = []
  for (const control of OCEAN_CONTROLS) {
    const row = doc.createElement("label")
    Object.assign(row.style, { display: "block", marginTop: "4px" })
    const head = doc.createElement("div")
    Object.assign(head.style, { display: "flex", justifyContent: "space-between" })
    const name = doc.createElement("span")
    name.textContent = control.label
    const value = doc.createElement("span")
    const input = doc.createElement("input")
    Object.assign(input, { type: "range", min: control.min, max: control.max, step: control.step })
    input.style.width = "100%"
    const show = () => {
      const followed = live !== null && control.key in live
      const now = followed ? live[control.key] : params[control.key]
      input.disabled = followed
      row.style.opacity = followed ? ".6" : "1"
      input.value = String(now)
      value.textContent = String(Math.round(now * 100) / 100)
    }
    show()
    input.addEventListener("input", () => {
      params = { ...params, [control.key]: Number(input.value) }
      value.textContent = input.value
      save()
    })
    head.append(name, value)
    row.append(head, input)
    panel.append(row)
    sliders.push(show)
  }

  const buttons = doc.createElement("div")
  Object.assign(buttons.style, { display: "flex", gap: "6px", marginTop: "8px" })
  const button = (text, onClick) => {
    const element = doc.createElement("button")
    element.type = "button"
    element.textContent = text
    Object.assign(element.style, { flex: "1", font: "inherit", color: "inherit", background: "rgba(60, 70, 120, .5)", border: "1px solid rgba(160, 170, 220, .35)", borderRadius: "4px", padding: "3px", cursor: "pointer" })
    element.addEventListener("click", onClick)
    buttons.append(element)
    return element
  }
  const copy = button("copy", () => {
    const text = JSON.stringify(params)
    globalThis.navigator?.clipboard?.writeText(text).then(() => { copy.textContent = "copied" }, () => { copy.textContent = "failed" })
    setTimeout(() => { copy.textContent = "copy" }, 1500)
  })
  button("reset", () => {
    params = restoreOceanParams(null)
    calendar.checked = params.calendar
    toggle.checked = params.on
    sliders.forEach(show => show())
    save()
  })
  panel.append(buttons)
  doc.body.append(panel)

  return {
    params: () => params,
    // The date's weather (sim/sea-climate.js), or null when not followed; shown a few times a second.
    show(weather, now = performance.now()) {
      if (now - shownAt < 250) return
      shownAt = now
      live = weather
      today.textContent = weather ? `${weather.month}${weather.storm > .05 ? `, storm ${Math.round(weather.storm * 100)}%` : ""}` : "set by hand"
      sliders.forEach(show => show())
    },
    destroy: () => panel.remove(),
  }
}
