// Time bar and saved-state binding for the observatory. Pure maths lives in timeline.js and
// state.js; this module only touches the DOM elements of the Phase 1 template. A close port of
// the handoff's time-bar code (world-that-was.html lines 413–500 and 1323–1402).
import { newYearTotality, eclipseYear, solarYear, eclipseSeasons } from "./sim/core.js"
import { formatDate, civilDayAt } from "./sim/calendar.js"
import { clamp } from "./sim/maths.js"
import {
  rateFromSlider, rateLabel, spanFromZoom, zoomFromSpan, zoomLabel,
  centerWindow, isNewYear, scrubKeyTarget, newYearSnap,
} from "./timeline.js"
import { STORAGE_KEY, serializeState } from "./state.js"

const SAVE_DELAY_MS = 2000
const CLICK_SLOP_PX = 4          // pointer movement below this is a click, not a drag
const TRACK_EVENTS_MIN_PX_PER_DAY = .55
const TRACK_SEASONS_MIN_PX = 25

// localStorage access can throw (blocked site data, private windows) even to read the property.
function storageArea() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

// Storage that never throws. read() gives the raw string or null; write() silently does nothing
// when storage is blocked or full.
export function safeStorage(area = storageArea()) {
  return {
    read() {
      try {
        const value = area?.getItem(STORAGE_KEY)
        return typeof value === "string" ? value : null
      } catch {
        return null
      }
    },
    write(value) {
      try {
        area?.setItem(STORAGE_KEY, value)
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

// callbacks: { getTime(), seek(simTime), getSiteKey(), onRate(slider), onZoom(slider), onSite(key),
// requestEvents(site, year) }. Every seek goes through the owner, which pauses playback by calling
// setRateSlider(0).
export function createTimeBar(root, callbacks) {
  const { getTime, seek, getSiteKey, onRate, onZoom, onSite, requestEvents } = callbacks
  const cleanups = []
  const listen = (element, type, fn) => {
    element.addEventListener(type, fn)
    cleanups.push(() => element.removeEventListener(type, fn))
  }

  const dateElement = root.querySelector("[data-calendar-date]")
  const clockElement = root.querySelector("[data-calendar-clock]")
  const track = root.querySelector("[data-track]")
  const scrub = root.querySelector("[data-scrub]")
  const rate = root.querySelector("[data-rate]")
  const rateValue = root.querySelector("[data-rate-value]")
  const zoom = root.querySelector("[data-zoom]")
  const zoomValue = root.querySelector("[data-zoom-value]")
  const siteSelect = root.querySelector("[data-site-select]")
  const siteButtons = [...root.querySelectorAll("[data-site]")]

  // Window in civil days. The handoff starts at one solar year.
  let windowStart = 0
  let windowSpan = solarYear
  let timelineCache = null
  const seasonCache = new Map()   // year -> [[start, stop], ...]
  const eventCache = new Map()    // "site:year" -> [{ day, visible }, ...]
  const pendingEvents = new Set() // "site:year" keys already requested from the worker

  const civilNow = () => civilDayAt(getTime())

  const markTrack = (className, day, duration) => {
    const mark = track.ownerDocument.createElement("span")
    mark.className = className
    mark.style.left = (day - windowStart) / windowSpan * 100 + "%"
    if (duration !== undefined) mark.style.width = duration / windowSpan * 100 + "%"
    return mark
  }

  // Events for a site and year, or undefined while the worker is computing them.
  function eventsFor(site, year) {
    const key = site + ":" + year
    if (eventCache.has(key)) return eventCache.get(key)
    if (!pendingEvents.has(key)) {
      pendingEvents.add(key)
      requestEvents(site, year)
    }
    return undefined
  }

  function renderTimeline() {
    const width = track.clientWidth
    if (!width) return
    const pixelsPerDay = width / windowSpan
    const showEvents = pixelsPerDay >= TRACK_EVENTS_MIN_PX_PER_DAY
    const showSeasons = pixelsPerDay * eclipseYear >= TRACK_SEASONS_MIN_PX
    const end = windowStart + windowSpan
    const site = getSiteKey()
    if (timelineCache?.start === windowStart && timelineCache.span === windowSpan &&
        timelineCache.width === width && timelineCache.site === site) return

    const firstYear = Math.floor(windowStart / solarYear)
    const lastYear = Math.ceil(end / solarYear)
    const marks = []
    if (showSeasons) {
      for (let year = firstYear; year < lastYear; year++) {
        if (!seasonCache.has(year)) seasonCache.set(year, eclipseSeasons(year))
        for (const [start, stop] of seasonCache.get(year)) {
          const left = Math.max(start, windowStart), right = Math.min(stop, end)
          if (right > left) marks.push(markTrack("season", left, right - left))
        }
      }
    }
    if (showEvents) {
      for (let year = firstYear; year < lastYear; year++) {
        for (const event of eventsFor(site, year) ?? []) {
          if (event.day >= windowStart && event.day <= end) {
            marks.push(markTrack(event.visible ? "event visible" : "event", event.day))
          }
        }
      }
    }
    for (let day = Math.ceil((windowStart - 1e-9) / eclipseYear) * eclipseYear;
         day <= end + 1e-9; day += eclipseYear) {
      marks.push(markTrack("yearmark", day))
    }
    track.replaceChildren(...marks)
    timelineCache = { start: windowStart, span: windowSpan, width, site }
  }

  let lastValueText = null

  function update() {
    const civil = civilNow()
    const { date, clock } = formatDate(civil)
    if (dateElement.textContent !== date) dateElement.textContent = date
    if (clockElement.textContent !== clock) clockElement.textContent = clock
    if (civil < windowStart - 1e-9 || civil > windowStart + windowSpan + 1e-9) {
      windowStart = centerWindow(civil, windowSpan)
    }
    // Per-frame call: touch the DOM only when the written value actually changes.
    const position = String(clamp((civil - windowStart) / windowSpan, 0, 1))
    if (scrub.value !== position) scrub.value = position
    const newYearSuffix = isNewYear(civil) ? scrub.dataset.labelNewYear ?? "" : ""
    const valueText = date + ", " + clock + newYearSuffix
    if (lastValueText !== valueText) {
      scrub.setAttribute("aria-valuetext", valueText)
      lastValueText = valueText
    }
    renderTimeline()
  }

  function showRate(playbackRate) {
    const text = rateLabel(playbackRate)
    rateValue.textContent = text
    rate.setAttribute("aria-valuetext", text)
  }

  function showZoom(span) {
    const text = zoomLabel(span)
    zoomValue.textContent = text
    zoom.setAttribute("aria-valuetext", text + " in view")
  }

  function setRateSlider(position) {
    rate.value = String(position)
    showRate(rateFromSlider(position))
  }

  // Changing the span re-centres the window on the current civil day. The owner calls update().
  function setZoomSlider(position) {
    zoom.value = String(position)
    windowSpan = spanFromZoom(position)
    windowStart = centerWindow(civilNow(), windowSpan)
    showZoom(windowSpan)
  }

  function syncSite(key) {
    siteSelect.value = key
    for (const button of siteButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.site === key))
    }
  }

  function receiveEvents(site, year, events) {
    const key = site + ":" + year
    eventCache.set(key, events)
    pendingEvents.delete(key)
    timelineCache = null
    renderTimeline()
  }

  // Drops every "site:year" key marked as requested, for when the events worker fails and the reply
  // never arrives. Timeline caching is left alone, so nothing re-asks on every frame: the keys are
  // requested again on the next window or site change.
  function forgetPendingEvents() {
    pendingEvents.clear()
  }

  // Initial readings for the slider labels. The owner restores the saved slider positions.
  zoom.value = String(zoomFromSpan(solarYear))
  showRate(rateFromSlider(Number(rate.value)))
  showZoom(windowSpan)

  listen(rate, "input", () => {
    showRate(rateFromSlider(Number(rate.value)))
    onRate(rate)
  })

  listen(zoom, "input", () => {
    windowSpan = spanFromZoom(Number(zoom.value))
    windowStart = centerWindow(civilNow(), windowSpan)
    showZoom(windowSpan)
    onZoom(zoom)
    update()
  })

  listen(scrub, "input", () => {
    seek(newYearTotality + windowStart + Number(scrub.value) * windowSpan)
  })

  listen(scrub, "keydown", event => {
    const target = scrubKeyTarget(event.key, {
      day: civilNow(),
      shiftKey: event.shiftKey,
      windowStart,
      windowSpan,
      trackWidth: track.clientWidth,
    })
    if (target === null) return
    event.preventDefault()
    seek(newYearTotality + target)
  })

  // Click-to-snap: a press and release within 4 px snaps to a nearby Eclipse New Year.
  let pointerStart
  listen(scrub, "pointerdown", event => { pointerStart = event.clientX })
  listen(scrub, "pointercancel", () => { pointerStart = undefined })
  listen(scrub, "pointerup", event => {
    const wasClick = pointerStart !== undefined && Math.abs(event.clientX - pointerStart) < CLICK_SLOP_PX
    pointerStart = undefined
    if (!wasClick) return
    const pixelsPerDay = track.clientWidth / windowSpan
    const clickDay = windowStart + (event.clientX - track.getBoundingClientRect().left) / pixelsPerDay
    const snapped = newYearSnap(clickDay, { windowStart, windowSpan, trackWidth: track.clientWidth })
    if (snapped !== null) seek(newYearTotality + snapped)
  })

  listen(siteSelect, "change", () => onSite(siteSelect.value))
  for (const button of siteButtons) {
    listen(button, "click", () => onSite(button.dataset.site))
  }

  function destroy() {
    while (cleanups.length) cleanups.pop()()
  }

  return { update, setRateSlider, setZoomSlider, syncSite, receiveEvents, forgetPendingEvents, destroy }
}

// The three panel toggles. `panels` is the saved {key: boolean} object and is updated in place. Each
// [data-toggle] button shows its panel's state: aria-pressed on the button, `hidden` on the
// [data-panel] section. A click flips the state and calls onToggle(key, shown). When the focus is
// inside a panel that is being hidden, the toggle takes it first, so focus is never lost.
export function createPanelToggles(root, { panels, onToggle = () => {} }) {
  const cleanups = []
  const sections = [...root.querySelectorAll("[data-panel]")]
  const sectionFor = key => sections.find(section => section.dataset.panel === key) ?? null

  const render = (button, section, shown) => {
    button.setAttribute("aria-pressed", String(shown))
    if (section) section.hidden = !shown
  }

  for (const button of root.querySelectorAll("[data-toggle]")) {
    const key = button.dataset.toggle
    const section = sectionFor(key)
    render(button, section, panels[key])

    const onClick = () => {
      const shown = !panels[key]
      if (!shown && section?.contains(root.ownerDocument?.activeElement)) button.focus()
      panels[key] = shown
      render(button, section, shown)
      onToggle(key, shown)
    }
    button.addEventListener("click", onClick)
    cleanups.push(() => button.removeEventListener("click", onClick))
  }

  function destroy() {
    while (cleanups.length) cleanups.pop()()
  }

  return { destroy }
}
