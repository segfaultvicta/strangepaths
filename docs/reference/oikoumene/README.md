# The World That Was

A handoff for integrating the Sanctuary observatory into an existing codebase. Open `world-that-was.html` directly in a modern browser to see the reference implementation. It is self-contained and uses the DOM and Canvas 2D. It needs no build, server, network requests, or external libraries.

## Package contents

| File | Use |
| --- | --- |
| `world-that-was.html` | Current working source and reference UI, with the sky, globe, terrain, orbits, calendars, weather, and interaction logic. |
| `assets/oikoumene-heightmap.png` | Lossless 16-bit elevation and bathymetry, in metres after decoding. |
| `assets/oikoumene-surface-colors.png` | Matching unlit surface colour map baked from the renderer. Terrain relief, the terminator, eclipses, glow, and markers are applied at runtime. |
| `reference/reference-state.json` | Site coordinates and numeric snapshots from the reference simulation, with calendar strings and example dates for visual checks. |

## Terrain inputs

Both PNGs are 1440 × 720, equirectangular and north-up. The image spans 180° W to 180° E from left to right and 90° N to 90° S from top to bottom. Those are pixel-edge bounds. Samples are at pixel centres on a 0.25° grid. Wrap longitude at the seam and clamp latitude at the poles.

Read the elevation PNG as unsigned 16-bit grayscale without colour management or 8-bit conversion. Elevation in metres is `(sample - 32768) / 2`. Zero is sea level and negative values are bathymetry. Use the colour PNG as display colour data. The reference implementation generates both maps from authored geometry. The PNGs provide a baked path for an integration that already has a terrain loader.

The point at 125.125° E, 22.125° S is Theoria Hypsiste's 8,360 m summit and the actual observer location for that viewpoint. The Teratourgeion's observer is on the outer flank. Its summit and crater are anchored to separate coordinates in the atlas.

## Porting the simulation

Inspect the host application's routing, rendering, state management, and conventions first. Use the standalone file as a runnable visual reference. If the host accepts static pages, the HTML can also be mounted directly with an accessible page or frame title.

- Start with `moonFrame`, `solarOrbitAt`, `giantAt`, `skyAt`, and `formatDate`. Port these pure calculations before adapting the UI. Simulation time is in days. The calendar formatter takes civil days since `newYearTotality`, which is anchored to the reference site at 0° latitude and 0° longitude. The selectable Synydron observer is elsewhere on its island. Preserve the 260-day eclipse year, 365-day solar year, and 52-solar-year round.
- Use one simulation time and one active site for the orbital panels, surface view, and globe. Preserve the three independent orbital/globe camera orientations and the option to track Drakon's near side relative to the moon. Site changes preserve the simulation time.
- Use `paintAtlas`, `buildElevation`, and `shadeTerrain` as the source for terrain generation. `makeTerrainSampler` and `buildSurfaceVista` handle the ground views, including local relief and projection. The globe and surface intentionally use different visual exaggerations. Keep those separate from physical elevations used in the sky calculation. Theoria Hypsiste uses its actual station altitude and a dipped sea horizon to determine whether Drakon's limb is visible.
- Preserve the shared Drakon cloud and lightning renderer across the views. `updateWeather` uses wall-clock animation time, independently of the paused simulation clock. The Long Night flowers and water motion use that same animation time.
- Preserve pointer and keyboard rotation, site selection, and the scrubber's keyboard controls. Preserve the user-authored names and existing player-facing copy. Use the host's UI conventions for operational labels.

## Acceptance checks

- Compare `reference/reference-state.json` with the port. The fixture contains exact simulation times and expected sun bearings, Drakon positions, disc coverage fractions, and calendar strings. The tolerances cover normal floating-point variation.
- Open Theoria Hypsiste at **Key-and-Gate 20 Omichlokrypta, Sunwise 1:2, 14:08**. In the default view, Drakon's upper limb should appear as a narrow cap at the western horizon.
- Visit Telesterion at **Soldier-and-Brother 12 Kaumateion, Sunwise 1:1, 06:29**. Check that the flowers pulse as you pan. Compare a sunlit view of the same glade.
- Switch among all five observation sites with time paused. The date should stay fixed and the sky should update to the selected site. Drag and key-rotate the globe and orbital panels, and confirm that the scale of the eclipse markers follows timeline zoom.
