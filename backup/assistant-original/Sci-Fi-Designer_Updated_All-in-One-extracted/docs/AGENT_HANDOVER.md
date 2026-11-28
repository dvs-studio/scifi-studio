# Sci-fi Designer — agent handover

## Current revision — 2026-11-10 (UI restoration and shared styling)

This is the latest working baseline. It reconciles the Grok UI structure with the newer Claude PCB generation logic; it does **not** revert the newer PCB and line-engine work.

### Visual system

- `shared/shared.css` is the single stylesheet for the gallery and all four app pages.
- The PCB Editor now uses a three-part desktop workbench: left toolbox, central board preview, and right contextual Properties inspector.
- On narrow screens, the board preview is first and the toolbox / inspector move below it in two columns. The shared stylesheet explicitly restores the PCB panels at the generic 960 px hide breakpoint.
- The separate Texture Generator's former inline stylesheet has been moved into `shared/shared.css` and namespaced under `body.texture-generator-page`, so it keeps its own workbench behaviour without leaking styles into other apps.
- Static inline `style` attributes were removed from HTML and replaced with shared utility classes.
- Texture Mode remains its own seamless texture workflow; it is not the PCB Editor and its output is not part of the MPCB board export workflow.

### PCB Editor trace field

- The PCB page retains the newer placement / flock / board logic, but its UI is now driven by the shared styling system.
- The right inspector has a dedicated Decorative PCB Traces context with density, spacing, width, spacing pattern, contour, visibility, and a `Randomise traces` action.
- Decorative traces have their own `decorSeed`; randomising the trace field does not change the component-layout seed.
- Trace width is used by the drawing pass. Trace generation is performed by the shared `shared/line-engine.js` module and clipped to the board outline.
- `apps/line-generator/` already uses this same shared line engine. Therefore the line technology is not copied into a second algorithm: future line-engine upgrades should be made once in `shared/line-engine.js` and tested in both callers.
- The decorative trace field is a visual design aid, not electrical connectivity validation or a substitute for PCB routing / DRC.

### Not yet implemented in this revision

The UI restoration and decorative trace controls do not mark the broader PCB Editor plan complete. Still outstanding: multi-component selection for Scatter and Flocking; independent named flock stack management; editable path tracing from imported PNG into an SVG board outline; manual connector drawing and editing tools; the dedicated board / connector / component layer workflow; and MPCB export/import integration in the current PCB Editor page. Do not claim these features are complete until they are implemented and tested.

### Verification status for this revision

- `node --check` passed for `build.js`, every shared JavaScript file, and every worker script.
- Inline JavaScript in PCB Editor and Texture Generator parsed successfully.
- All five entry pages (gallery plus four apps) reference `shared/shared.css`; no active duplicate IDs or inline HTML style attributes were found. The shared stylesheet passed a brace-balance sanity check.
- Shared line-engine runtime check generated 72 segments for random seed 101, 78 for seed 202, and 37 for uniform mode at 512 px; changing the trace seed changed the generated pattern.
- `node build.js` succeeded and regenerated the four-app package.
- A browser render / interaction pass has not been completed for this revision: headless Chromium did not finish within the test window in this environment. Do not reuse an older browser-test statement as proof for this new UI.

---

Current milestone: **M7 complete** for the generators phase (PCB Placement, Line Generator, Texture Mode). The JS placement port is a later prompt and has not been started.

## Completed

- M1 Shell: gallery, header, footer, Home, directory worker, component worker, embedded template fallback.
- M2 PCB Placement: PNG/SVG import to an alpha mask, grid, scatter sliders, editable hex colours.
- M3 Holes (circle, square, rounded square, hex, triangle, custom SVG), screw-hole tool, Bezier pen, flocking crosshair.
- M4 Export: front, back, combined PNG, displacement PNG, `.mpcb` (manifest, obj, mtl, texture, thumbnail).
- M5 Line Generator (uniform and random, wrap, 2×2 tile) and Texture Mode (same PCB engine, seamless locked on, base shape off, PNG only).
- M6 `.mpcb` import rebuilds layout from `manifest.json`.
- M7 `build.js` scans `apps/*/index.html` into `apps/manifest.json`. The gallery does not hardcode app ids.

## Worker fallback

Workers are skipped on `file://` and if `new Worker` throws or the ping times out.

Browsers that need the fallback:

- Chrome and Edge block classic workers on `file://`.
- Safari often blocks workers on `file://`.
- Firefox may allow workers on `file://` depending on privacy settings. The fallback still covers a failed fetch.

Fallback path: `build.js` writes `shared/fallback-bundle.js` and injects `<template id="frag-{app}-{name}">` blocks into `index.html` and each app page. The main thread reads those templates. No synchronous XHR.

## File map

- `index.html` — gallery shell.
- `apps/{pcb-placement,line-generator,texture-mode}/` — metadata, fragments, thumbnails.
- `apps/manifest.json` — generated scan list.
- `shared/shared.js` — chrome, workers, gallery, history.
- `shared/pcb-engine.js` — PCB Placement and Texture Mode.
- `shared/line-engine.js` — Line Generator.
- `shared/geometry.js` — scatter, cuts, distance field, masks.
- `shared/mpcb.js` — STORE zip, OBJ, MTL.
- `shared/fallback-bundle.js` — generated.
- `workers/directory-worker.js`, `workers/component-worker.js`.
- `library/library.json` and `library/icons/*.png`.
- `build.js` — icons, manifest, fallback, templates, `app.zip`, preview copy.

## Test log

- M1: `shared.js` had a broken `escapeHtml` that stopped the gallery from parsing. Fixed. HTTP gallery uses the directory worker against `apps/manifest.json`. `file://` uses `SFD_FALLBACK` without starting a worker.
- M2: Node scatter of 12 parts, radius 24, no pair closer than the spacing. Alpha mask from a rounded board contains 213919 solid pixels at 512². Scatter samples only where the mask is solid.
- M3: Flocking samples inside the radius with falloff. A cut segment between the crosshair and a candidate rejects that candidate. Holes are destination-out on the canvas and omitted from the board mask before meshing.
- M4: STORE zip round-trip kept `manifest.json`, `board.obj`, `board.mtl`, `texture_board.png`, `thumbnail.png`. OBJ has `o`/`g` groups `board`, `trace`, `pad`, `hole`, `text`, `label` and `vt` UVs (`u = x/w`, `v = 1 - y/h`). Displacement is a separate PNG, not inside the archive.
- M5: Uniform lines touch opposite edges (19 lines at 256px). Random wrap continues from the opposite edge. Tile 2×2 draws the same canvas four times.
- M6: Import reads colours, components, holes, paths, labels, and the mask from `manifest.json`, then redraws. PNG files are not used to rebuild positions.
- M7: `build.js` lists every `apps/*/index.html`. Adding a folder and running the build updates the gallery without editing gallery code.

Node check this session: scatter placed 12 with no overlap; uniform lines 19; random lines 12; zip 4697 bytes; OBJ round-trip identical.

## Open issues

- Browser workers cannot list a directory. Auto-scan means `build.js` rewrites `apps/manifest.json`. A new folder is invisible until that build runs.
- Flock crosshair is editor-only and is not written into `.mpcb`.
- Text groups exist in the OBJ as marker quads. Glyphs are texture-only (`texture_only: true`).
- No electrical simulation, by spec.
- JS placement port is not started. Do not begin it until the original JS placement source is supplied.

## Next steps

- Blender add-on consumes `.mpcb` version 1.0.
- JS placement port only after Victory supplies the original app.

## Fix: conduit routing (line generator)

- Problem: random mode used a random walk with per-step angle jitter, so lines wandered and did not look like PCB traces.
- Fix: `shared/line-engine.js` now routes tracks on a pitch grid. Each step is 0°, 45° or 90°. Tracks never share a node, and diagonals do not cross inside a cell. Branches form junctions, track ends get pads, some corners get vias, and short co-join bridges link neighbouring tracks.
- Corners are rounded with quadratic curves (radius = 0.35 × pitch). Line width is capped at 0.7 × pitch.
- Seamless wrap: the grid divides the tile exactly, and runs are split at tile edges so the texture tiles without a seam.
- Uniform mode is unchanged apart from returning a `pitch` value.
- Node check: 6 runs (wrap on/off, 3 seeds). All segments fall on multiples of 45°, all points stay inside the tile, and no run leaves the tile.
- Browser check (headless Chromium, file://): no console errors; render matches the conduit style.
- Not changed: PCB Placement and Texture Mode have no automatic trace router. Their traces come from the pen tool.

## Rework: PCB Placement rebuilt, seamless texture restored

Current apps: `pcb-placement` (rebuilt, self-contained), `line-generator` (updated), `texture-generator` (restored), `texture-mode` (old engine, superseded, see below).

### PCB Placement (`apps/pcb-placement/index.html`)
- Self-contained page. No fragments, no `components/` folder. Gallery metadata is in `sfd:` meta tags.
- Board outline: rounded rectangle, an imported image (alpha, or corner-colour background removal for opaque images), or a pen path that closes into a polygon.
- Components come from `library/library.json` (footprints and pads). When served over file://, a built-in copy of the list is used.
- Footprints: pads sit at the tip of each lead. Rotation is in 90° steps. Sizes are scale units with uniform or random range modes.
- Components are placed only where all pads and footprint corners are on the board, with the edge padding respected, and never overlap (5 px gap).
- Traces: A* on a 4 px grid with headings at 0/45/90°, a turn penalty, and 1-cell clearance from other nets. The grid blocks cells outside the outline and leads, so traces stay on the board. A net retries with a different start pin up to 4 times.
- Flocks: any number of flock areas (circle or bevelled square). Parts are placed inside the area, avoid components and each other within the flock. Flocks overlap each other and ignore traces.
- Right-click a library part to add it or set it as the flock part.
- Seamless: traces and parts wrap. Export draws the tile 3×3 with offsets, so the PNG tiles without seams.
- Lines mode: uses `shared/line-engine.js` for a line texture in the same stage and export.
- Exports: PNG at the chosen size, and seamless texture PNG with a colour dialog.
- Not yet: `.mpcb` export and holes. They are removed from this rebuild and will return in the next phase.

### Line Generator
- Random contour: each conduit is drawn in pieces of 2 to 4 segments with a small gap at each joint. Tile-edge pieces can be shorter.
- Background colour is editable. "Randomise colours" builds a dark background and two accents.

### Texture Generator
- Restored from the earlier standalone file as `apps/texture-generator/index.html`.

### Build
- `build.js` skips self-contained apps when injecting templates.
- `library/icons.js` holds the library icons as data URIs. Canvas export under file:// is untainted because of it. Regenerate it when icons change.

### Test log (headless Chromium, file://)
- PCB Placement: no console errors. Randomise 8 seeds, 8 to 13 traces each.
- Flock: square bevel, 2 overlapping flocks, 52 parts.
- Pen path: closed outline, components and traces stay inside.
- Image outline (alpha with a cut-out): cut-out respected, traces on board.
- Exports: plain PNG 1024×1024, seamless PNG 512×512 both download.
- Line Generator: contour runs 2 to 5 segments, no errors.
- Texture Generator: loads, no errors.
- Gallery index: loads, four apps listed.

### Open items
- `texture-mode` still uses `shared/pcb-engine.js`. Remove it once Victory confirms.
- Routing success is about 8 to 13 traces per board. Denser boards may need a router with rip-up.
- `.mpcb` export, holes, and the Blender import are next. The Blender add-on still waits for the `.mpcb` spec.
