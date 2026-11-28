# Sci-fi Designer — agent handover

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
