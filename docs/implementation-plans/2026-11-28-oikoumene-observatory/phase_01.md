# Oikoumene Observatory Implementation Plan — Phase 1: Scaffolding and reference

**Goal:** The hidden route renders a complete, inert shell; the handoff reference material is in the repo; JS tests can run.

**Architecture:** Thin LiveView (mirrors `ObservatoryLive`) rendering one `phx-update="ignore"` root owned by an `Oikoumene` JS hook. All label text lives in the template; JS-composed labels use `data-label-*` template strings. Node's built-in test runner is added for later JS tests.

**Tech Stack:** Phoenix 1.6.12, LiveView 0.17.5, HEEx, Dart Sass, esbuild 0.14.29, Node 24 (`node:test`), Floki 0.38 (tests).

**Scope:** Phase 1 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands (add/commit/push). The user handles all git. "Commit" lines below are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.1 Success [auto]:** An anonymous `GET /observatory/oikoumene` renders the `Oikoumene` hook root; page title is "Observatory".
- **oikoumene-observatory.AC1.2 Success [auto]:** No link to `/observatory/oikoumene` appears on `/observatory` or in the site nav.
- **oikoumene-observatory.AC1.6 Failure [auto]:** "Oikoumene", "Drakon" and "Eschara" (case-insensitive) appear in no visible text, `title`, `aria-label` or the page title.

### oikoumene-observatory.AC6: Failures and lifecycle
- **oikoumene-observatory.AC6.4 Success [auto]:** The existing `/observatory` test passes unchanged; no `/observatory` files are modified.

---

## Conventions established in this phase (later phases rely on them)

- Root element: `#oikoumene.oikoumene-root[phx-hook=Oikoumene][phx-update=ignore]`.
- JS finds elements by `data-*` attributes only (never by class).
- **Label rule:** every human-readable string JS puts into the DOM, other than date/clock text, speed/zoom readouts, site names and constellation names, comes from a `data-label-*` attribute in the template. Templates use `{placeholder}` tokens; lists are `|`-separated. The handoff's own labels named the giant and the sun; the template below rewrites them ("the giant", "the sun").
- Panel keys (code only, never shown): `eschara` (solar orbit), `drakon` (giant/moon orbit), `oikoumene` (globe).
- Site keys and names, in handoff globe order: `near` Synydron, `pole` Telesterion, `rim` Theoria Hypsiste, `far` Teratourgeion, `alsos` Alsos Machedatos.
- The whole template is built in this phase so the name-rule test covers every label from the start. Later phases wire behaviour to it and extend the tests; they do not add label text unless a phase says so explicitly.

<!-- START_TASK_1 -->
### Task 1: Copy the handoff reference material into the repo

**Verifies:** None (infrastructure)

**Files:**
- Create: `docs/reference/oikoumene/` containing `README.md`, `world-that-was.html`, `assets/oikoumene-heightmap.png`, `assets/oikoumene-surface-colors.png`, `reference/reference-state.json`

**Step 1:** `docs/reference/` does not exist yet. Extract the handoff zip (root folder `oikoumene-observatory/`) and rename:

```bash
cd /home/jon/proj/strangepaths
mkdir -p docs/reference
unzip -oq /mnt/c/Users/joncc/Downloads/oikoumene-observatory-handoff.zip -d docs/reference
mv docs/reference/oikoumene-observatory docs/reference/oikoumene
```

**Step 2: Verify**

Run: `find docs/reference/oikoumene -type f | sort && file docs/reference/oikoumene/assets/*.png && wc -c docs/reference/oikoumene/reference/reference-state.json`
Expected: exactly 5 files; heightmap is `1440 x 720, 16-bit grayscale`; colours is `1440 x 720, 8-bit/color RGBA`; `reference-state.json` is 3762 bytes.

**Commit:** user handles git (`docs: add oikoumene handoff reference`).
<!-- END_TASK_1 -->

<!-- START_SUBCOMPONENT_A (tasks 2-4) -->
<!-- START_TASK_2 -->
### Task 2: OikoumeneLive module and route

**Verifies:** None directly (tested in Task 4)

**Files:**
- Create: `lib/strangepaths_web/live/oikoumene_live.ex`
- Modify: `lib/strangepaths_web/router.ex:36` (add one line directly after `live("/observatory", ObservatoryLive)`, inside `live_session :app` at lines 35-85)

**Implementation:** Mirror `lib/strangepaths_web/live/observatory_live.ex` exactly (it calls `assign_defaults`, `subscribe_to_music`, sets `page_title`, and defines no `handle_info` — LiveView 0.17.5 silently drops unhandled messages, `deps/phoenix_live_view/lib/phoenix_live_view/channel.ex:398-405`). Add a `@sites` list for the template:

```elixir
defmodule StrangepathsWeb.OikoumeneLive do
  @moduledoc """
  Hidden planetarium page at /observatory/oikoumene. A thin shell: the
  `Oikoumene` JS hook owns everything inside the root element. Visible text
  must never name the world, the giant or the sun (see the design plan's name
  rule); all label strings live in the template.
  """

  use StrangepathsWeb, :live_view

  import StrangepathsWeb.MusicBroadcast

  @sites [
    {"near", "Synydron"},
    {"pole", "Telesterion"},
    {"rim", "Theoria Hypsiste"},
    {"far", "Teratourgeion"},
    {"alsos", "Alsos Machedatos"}
  ]

  @impl true
  def mount(_params, session, socket) do
    socket = assign_defaults(session, socket)
    subscribe_to_music(socket)

    {:ok, assign(socket, page_title: "Observatory", sites: @sites)}
  end
end
```

Router, directly after line 36:

```elixir
      live("/observatory/oikoumene", OikoumeneLive)
```

**Verification:** Do Task 3 first (the template is required to compile), then `mix compile` succeeds with no new warnings.

**Commit:** user handles git.
<!-- END_TASK_2 -->

<!-- START_TASK_3 -->
### Task 3: Shell template with all label text

**Verifies:** None directly (tested in Task 4)

**Files:**
- Create: `lib/strangepaths_web/live/oikoumene_live.html.heex`

**Implementation:** Complete markup. The asset files are created in Phase 3; only their URLs are emitted now. Copy text exactly.

```heex
<div
  id="oikoumene"
  class="oikoumene-root"
  phx-hook="Oikoumene"
  phx-update="ignore"
  data-sky={Routes.static_path(@socket, "/images/oikoumene/oikoumene-sky.json")}
  data-background={Routes.static_path(@socket, "/images/oikoumene/background-stars.bin")}
  data-star-atlas={Routes.static_path(@socket, "/images/oikoumene/star-atlas.png")}
  data-colors={Routes.static_path(@socket, "/images/oikoumene/surface-colors.png")}
  data-heightmap={Routes.static_path(@socket, "/images/oikoumene/heightmap-rg.png")}
>
  <canvas
    data-surface
    class="oikoumene-surface"
    tabindex="0"
    aria-label="Sky view. Drag or use arrow keys to look around. Choose an observation site from the site list or the moon globe."
  ></canvas>
  <canvas data-overlay class="oikoumene-overlay" aria-hidden="true"></canvas>
  <p data-fallback class="oikoumene-fallback" hidden>
    The sky renderer is unavailable. The calendars and orbital view remain available.
  </p>
  <p data-message class="oikoumene-message" role="status" hidden></p>

  <div class="oikoumene-panel-stack">
    <section class="oikoumene-panel" data-panel="eschara" aria-label="Solar orbit">
      <div class="oikoumene-panel-tools" role="group" aria-label="Solar view rotation">
        <button type="button" data-reset="systemOrbit" aria-label="Reset solar view">Reset</button>
      </div>
      <canvas
        class="oikoumene-diagram"
        data-diagram="systemOrbit"
        tabindex="0"
        role="img"
        aria-label="View centred on the sun. The giant’s elliptical path is exaggerated for readability. The purple line shows where the orbital planes meet. Drag or use arrow keys to orbit the sun."
      ></canvas>
    </section>

    <section class="oikoumene-panel" data-panel="drakon" aria-label="Moon orbit">
      <div class="oikoumene-panel-tools" role="group" aria-label="Moon orbit view rotation">
        <button
          type="button"
          data-follow-moon
          aria-pressed="false"
          aria-label="Near side of the giant, follow the moon"
        >Near side</button>
        <button type="button" data-reset="moonOrbit" aria-label="Reset giant view">Reset</button>
      </div>
      <canvas
        class="oikoumene-diagram"
        data-diagram="moonOrbit"
        tabindex="0"
        role="img"
        aria-label="Moon orbit relative to the solar plane, with the sun and lunar spin axis"
        data-label-template="View centred on the giant. The moon follows the solid violet orbit. A pale dashed line marks its spin axis and a gold line marks the observer’s site. Drag or use arrow keys to orbit the giant. {shadow}."
        data-label-shadows="Direct Sun|Sun below horizon|Partial eclipse|Total eclipse"
      ></canvas>
    </section>
  </div>

  <section class="oikoumene-panel oikoumene-globe-panel" data-panel="oikoumene" aria-label="Moon globe">
    <div class="oikoumene-panel-tools" role="group" aria-label="Globe rotation">
      <button type="button" data-reset="moonGlobe" aria-label="Reset moon globe">Reset</button>
    </div>
    <div class="oikoumene-globe-stage">
      <canvas
        data-globe
        class="oikoumene-globe"
        tabindex="0"
        role="img"
        aria-label="Moon globe with day, night and eclipse shadow"
        data-label-template="Moon globe. Use arrow keys to rotate and reveal observation sites. The centre is in {state}. The selected site, {site}, is {visibility}."
        data-label-states="night|daylight|partial eclipse|total eclipse"
        data-label-visibility="visible on the globe|hidden by the globe"
      ></canvas>
      <div class="oikoumene-globe-sites" role="group" aria-label="Observation sites">
        <%= for {key, name} <- @sites do %>
          <button
            type="button"
            class="oikoumene-globe-spot"
            data-site={key}
            aria-label={name}
            aria-pressed={to_string(key == "near")}
            hidden
          ></button>
        <% end %>
      </div>
    </div>
  </section>

  <section class="oikoumene-timebar" data-timebar aria-label="Calendars and playback">
    <div class="oikoumene-calendar">
      <b data-calendar-date></b>
      <span class="oikoumene-clock" data-calendar-clock></span>
    </div>
    <div class="oikoumene-timeline">
      <div class="oikoumene-track" data-track aria-hidden="true"></div>
      <input
        class="oikoumene-scrub"
        data-scrub
        type="range"
        min="0"
        max="1"
        step="any"
        value="0"
        aria-label="Time"
        aria-describedby="oikoumene-scrub-help"
        data-label-new-year=", Eclipse New Year"
      />
      <span class="oikoumene-visually-hidden" id="oikoumene-scrub-help">
        Arrow keys scrub. Page Up and Page Down jump to the previous and next Eclipse New Year.
      </span>
    </div>
    <div class="oikoumene-controls">
      <div class="oikoumene-slider">
        <label for="oikoumene-rate">Speed <output data-rate-value aria-hidden="true"></output></label>
        <input id="oikoumene-rate" data-rate type="range" min="0" max="1" step=".001" value="0" />
      </div>
      <div class="oikoumene-slider">
        <label for="oikoumene-zoom">Zoom <output data-zoom-value aria-hidden="true"></output></label>
        <input id="oikoumene-zoom" data-zoom type="range" min="0" max="1" step=".001" value="0" />
      </div>
      <label class="oikoumene-site">
        <span>Site</span>
        <select data-site-select>
          <%= for {key, name} <- @sites do %>
            <option value={key} selected={key == "near"}><%= name %></option>
          <% end %>
        </select>
      </label>
      <div class="oikoumene-toggles" role="group" aria-label="Panels">
        <button type="button" class="oikoumene-toggle" data-toggle="eschara" aria-pressed="true" aria-label="Sun and orbit">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
            </g>
          </svg>
        </button>
        <button type="button" class="oikoumene-toggle" data-toggle="drakon" aria-pressed="true" aria-label="The giant and the moon">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="10" cy="13.5" r="7" fill="none" stroke="currentColor" stroke-width="1.6" />
            <path d="M3.6 11.5h12.8M3.4 15.5h13.2" stroke="currentColor" stroke-width="1.3" />
            <circle cx="20" cy="4.5" r="2" fill="currentColor" />
          </svg>
        </button>
        <button type="button" class="oikoumene-toggle" data-toggle="oikoumene" aria-pressed="true" aria-label="Globe">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6" />
            <ellipse cx="12" cy="12" rx="3.6" ry="8.5" fill="none" stroke="currentColor" stroke-width="1.3" />
            <path d="M3.5 12h17" stroke="currentColor" stroke-width="1.3" />
          </svg>
        </button>
      </div>
    </div>
  </section>
</div>
```

**Commit:** user handles git.
<!-- END_TASK_3 -->

<!-- START_TASK_4 -->
### Task 4: LiveView tests for shell, title, hidden link and name rule

**Verifies:** oikoumene-observatory.AC1.1, oikoumene-observatory.AC1.2, oikoumene-observatory.AC1.6, oikoumene-observatory.AC6.4

**Files:**
- Test: `test/strangepaths_web/live/oikoumene_live_test.exs` (integration; `use StrangepathsWeb.ConnCase`, `import Phoenix.LiveViewTest`; model on `test/strangepaths_web/live/observatory_live_test.exs`, which is not `async`)

**Testing:**
- AC1.1: anonymous `live(conn, "/observatory/oikoumene")` succeeds; `has_element?(view, "#oikoumene[phx-hook=Oikoumene][phx-update=ignore]")`; `canvas[data-surface]`, `canvas[data-overlay]`, the three `section[data-panel]` (`eschara`, `drakon`, `oikoumene`) and `[data-timebar]` exist; the five asset URLs (`/images/oikoumene/oikoumene-sky.json`, `background-stars.bin`, `star-atlas.png`, `surface-colors.png`, `heightmap-rg.png`) appear in the HTML. Separately, `get(conn, "/observatory/oikoumene") |> html_response(200)`, parse with `Floki.parse_document/1`, and assert the trimmed `<title>` text is exactly `"Observatory"`.
- AC1.2: `get(conn, "/observatory") |> html_response(200)` renders the root layout including the site nav (desktop and mobile links in `lib/strangepaths_web/templates/layout/root.html.heex`); assert the body does not contain `"/observatory/oikoumene"`.
- AC1.6: write a private helper that takes a parsed Floki document and returns all forbidden-name hits. Apply it to both the dead-render document (from the GET above) and the connected render (`render(view)` parsed with `Floki.parse_document/1`). The helper: remove `script` and `style` with `Floki.filter_out/2`; check `Floki.text/2` (with a separator) against `~r/oikoumene|drakon|eschara/i`; then for every element from `Floki.find(doc, "*")`, check each attribute whose name is in `~w(title aria-label aria-valuetext alt placeholder aria-roledescription)` or starts with `"data-label"`. Assert no hits. Asset URLs, ids, and `data-panel`/`data-toggle` keys are code and are deliberately not checked.
- AC1.6 (guard against a vacuous test): in the connected render, assert at least two `data-label-template` attributes and at least ten `aria-label` attributes were inspected.
- AC6.4: run `test/strangepaths_web/live/observatory_live_test.exs` unchanged as part of verification. Do not edit any `observatory*` file in this or any later phase.

**Verification:**
Run: `PGPASSWORD=1zc3edg5 mix test test/strangepaths_web/live/oikoumene_live_test.exs test/strangepaths_web/live/observatory_live_test.exs`
Expected: all pass.

**Commit:** user handles git (`feat: oikoumene observatory shell`).
<!-- END_TASK_4 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_TASK_5 -->
### Task 5: Stub `Oikoumene` hook and registration

**Verifies:** None (infrastructure)

**Files:**
- Create: `assets/js/oikoumene/index.js`
- Modify: `assets/js/app.js:27` (add an import line after it) and `assets/js/app.js:31` (add a registration line after it)

**Implementation:** Same shape as `assets/js/observatory.js:540-542` — a hook around a factory returning `{ destroy() }`. ES module syntax; every relative import in `assets/js/oikoumene/` must use an explicit `.js` extension (Node loads these files directly in tests from Phase 2 on).

```js
// Oikoumene observatory hook. Later phases fill in createOikoumene; the hook
// shape stays fixed: mounted() builds, destroyed() tears everything down.

function createOikoumene(root) {
  const cleanups = []
  return {
    destroy() {
      while (cleanups.length) cleanups.pop()()
    },
  }
}

export const Oikoumene = {
  mounted() {
    this.oikoumene = createOikoumene(this.el)
  },
  destroyed() {
    if (this.oikoumene) this.oikoumene.destroy()
  },
}
```

`assets/js/app.js`, after line 27 (`import { Observatory } from "./observatory"`):

```js
import { Oikoumene } from "./oikoumene/index.js"
```

After line 31 (`Hooks.Observatory = Observatory`):

```js
Hooks.Oikoumene = Oikoumene
```

**Verification:** Run: `mix assets.build` — Expected: completes without esbuild errors.

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: `.oikoumene-*` SCSS block

**Verifies:** None (visual; checked by the user in later phases)

**Files:**
- Modify: `assets/css/app.scss` — append after line 2695 (the `.observatory-*` block at lines 2559-2695 is the end of the file)

**Implementation:** A commented block header in the style of `app.scss:2559-2561`. Palette from the handoff's `:root` (`docs/reference/oikoumene/world-that-was.html:7`) as SCSS variables prefixed `$oik-`: `$oik-ink: #f6eef8`, `$oik-muted: #c0b2c8`, `$oik-dim: #897e9b`, `$oik-card: #191622`, `$oik-line: #3b3049`, `$oik-accent: #efb6f8`, `$oik-gold: #f6c58d`. Required rules:

- `.oikoumene-root`: `position: fixed; top: 100px; left: 0; right: 0; bottom: 0; overflow: hidden; background: #060910; color: $oik-ink; font: 15px/1.5 system-ui, sans-serif;` (bottom is overridden by JS in Phase 4 to track `#music-player`, as `/observatory` does).
- `.oikoumene-surface`, `.oikoumene-overlay`: `position: absolute; inset: 0; width: 100%; height: 100%; display: block;`. Surface: `cursor: grab; touch-action: none;` and `:active { cursor: grabbing }`. Overlay: `pointer-events: none`.
- `.oikoumene-panel-stack`: `position: absolute; top: 12px; left: 12px; width: 360px; display: grid; gap: 10px; z-index: 2`.
- `.oikoumene-globe-panel`: `position: absolute; top: 12px; right: 12px; width: 320px; z-index: 2`.
- `.oikoumene-panel`: `background: rgba($oik-card, .88); border: 1px solid $oik-line; border-radius: 8px; padding: 8px 10px;` and `.oikoumene-panel[hidden] { display: none }`.
- `.oikoumene-panel-tools`: `display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;` buttons `font-size: .73rem; padding: .2rem .45rem`.
- Inside `.oikoumene-root`, `button, select, input` use `font: inherit; accent-color: $oik-accent`; `button, select` use the handoff control styling: `color: $oik-ink; background: #251d30; border: 1px solid #524261; border-radius: 6px; padding: .42rem .68rem;` `button { cursor: pointer }`, `button:hover { background: #392949 }`, `button[aria-pressed=true] { background: #4d315c; border-color: #b27cc7 }`, `:focus-visible { outline: 2px solid #ffd88f; outline-offset: 3px }`.
- `.oikoumene-diagram`: `display: block; width: 100%; height: auto; aspect-ratio: 2.53; background: #040309; border: 1px solid #40364d; border-radius: 7px; cursor: grab; touch-action: none;` `:active { cursor: grabbing }`, `:focus-visible { outline-offset: -3px }`.
- `.oikoumene-globe`: `display: block; width: 100%; height: 300px; cursor: grab; touch-action: none;` plus `:active`/`:focus-visible` as above.
- `.oikoumene-globe-stage { position: relative }`; `.oikoumene-globe-sites { position: absolute; inset: 0; pointer-events: none }`; `.oikoumene-globe-spot` ported from the handoff `.globe-spot` rules (`world-that-was.html:46-61`): 28px transparent circle, `translate(-50%,-50%)`, `pointer-events: auto`, `::before` 10px dot `#f2e5fa`, `[aria-pressed=true]::before` gold `#ffce86` with ring, hover/focus-visible `::after` tooltip using `content: attr(aria-label)`, `[hidden] { display: none }`. Override the generic button padding/border/background for spots.
- `.oikoumene-timebar`: `position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); width: min(760px, calc(100% - 24px)); z-index: 3;` card background/border/radius as `.oikoumene-panel`, padding 10px 14px.
- `.oikoumene-calendar`: handoff `.calendar-date` (`background: #121019; border-radius: 5px; padding: 6px 10px; margin-bottom: 8px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px`), `b { font-weight: 600 }`; `.oikoumene-clock { color: $oik-muted; font-variant-numeric: tabular-nums }`.
- `.oikoumene-timeline`, `.oikoumene-track` (with child `span` classes `.season`, `.event`, `.event.visible`, `.yearmark`) and `.oikoumene-scrub` (including `::-webkit-slider-runnable-track`, `::-moz-range-track`, `::-webkit-slider-thumb`, `::-moz-range-thumb`): ported from handoff lines 9–20, renaming `.timeline`→`.oikoumene-timeline`, `.track`→`.oikoumene-track`, `.scrub`→`.oikoumene-scrub`. The track's child classes keep their short names, scoped under `.oikoumene-track`.
- `.oikoumene-controls`: `display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center`. `.oikoumene-slider { flex: 1 1 140px }`, its `label` `display: flex; justify-content: space-between; gap: 0 6px; color: $oik-muted; font-size: .78rem`, `output { color: $oik-ink; font-variant-numeric: tabular-nums }`, `input { width: 100%; display: block; margin: 3px 0 0; cursor: ew-resize }`.
- `.oikoumene-site`: `display: flex; align-items: center; gap: 6px; color: $oik-muted; font-size: .78rem`.
- `.oikoumene-toggles { display: inline-flex; gap: 4px }`; `.oikoumene-toggle { width: 34px; height: 34px; padding: 0; display: grid; place-items: center }`.
- `.oikoumene-fallback`, `.oikoumene-message`: handoff `.fallback` (`position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); max-width: 80%; background: $oik-card; padding: 12px; border-radius: 8px; z-index: 4`); `.oikoumene-message { color: #ffd191 }`; both `[hidden] { display: none }`.
- `.oikoumene-visually-hidden`: handoff `.visually-hidden` (`position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap`).
- `@media (max-width: 640px)`: `.oikoumene-timebar { left: 0; right: 0; bottom: 0; width: auto; transform: none; border-radius: 0 }`; `.oikoumene-panel-stack, .oikoumene-globe-panel { width: calc(100% - 24px) }`. Nothing else: panels overlay the sky on phones and start collapsed (Phase 7); further phone layout is out of scope.

**Verification:** Run: `mix assets.build` — Expected: sass compiles without errors.

**Commit:** user handles git.
<!-- END_TASK_6 -->

<!-- START_TASK_7 -->
### Task 7: Node test runner

**Verifies:** None (infrastructure)

**Files:**
- Modify: `assets/package.json` (add a `scripts` block; do NOT add a `"type"` field — `assets/tailwind.config.js` is CommonJS, and Node 24 detects ESM syntax in `.js` files on its own)
- Create: `assets/test/oikoumene/.gitkeep` (empty)

**Implementation:** `assets/package.json` becomes:

```json
{
  "scripts": {
    "test": "node --test \"test/**/*.test.mjs\""
  },
  "dependencies": {
    "@tailwindcss/typography": "^0.5.19",
    "wheelnav": "^1.7.1"
  }
}
```

**Verification:**
Run: `npm test --prefix assets`
Expected: `ℹ tests 0`, exit code 0 (verified: Node 24 exits 0 when the glob matches nothing).

Run: `PGPASSWORD=1zc3edg5 mix test`
Expected: whole suite passes.

Run: `mix assets.build`
Expected: succeeds.

**Commit:** user handles git (`chore: node test runner for oikoumene`).
<!-- END_TASK_7 -->
