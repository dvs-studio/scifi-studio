# PROMPT FOR GROK: Sci-fi Designer (PCB Web App, Generators Phase)

## 0. Purpose
Build the web app generators for "Sci-fi Designer", a PCB texture and mesh-prep toolkit by Victory Ukpong. This phase covers the browser app only. The Blender add-on and the JS-placement port come later. Their data format is specified here so the format is future-proof.

Build as static files that run from `file://` and from HTTP, with no server required. Copy-paste ready code, no placeholder comments.

## 1. Folder layout (`export/`)
export/
index.html                  (home/gallery, auto-scans app folder via worker)
apps/
pcb-placement/
index.html              (self-contained app: HTML + inline CSS + JS)
components/             (modular HTML fragments loaded by worker)
icons/                  (UI icons, SVG or PNG; NOT loaded by worker)
line-generator/
index.html
components/
icons/
texture-mode/
index.html              (same codebase as PCB placement, seamless on)
components/
icons/
shared/
header.html
footer.html
shared.js                 (utilities, worker bootstrap)
shared.css
mpcb.js                   (read/write .mpcb archive)
workers/
directory-worker.js     (Worker 1: scans app directory, reads app metadata)
component-worker.js     (Worker 2: fetches and parses component HTML fragments)
library/
library.json              (component library manifest)
icons/                    (component icon PNGs, e.g. bulb.png; NOT loaded by worker)
docs/
API_REFERENCE.md
AGENT_HANDOVER.md
PROMPT_TRANSFER.md
app.zip                     (regenerated on every update)
build.js                    (Node, no dependencies, rebuilds app.zip)
## 2. Web worker system

Two dedicated workers. Both communicate with the main thread through `postMessage`.

### 2.1 Directory worker (`directory-worker.js`)
- Purpose: discover apps and build the index gallery.
- Reads a generated manifest of app folders, or fetches `apps/*/index.html` metadata, and returns a list of `{ id, name, description, thumbnail, entry }`.
- Each app declares its name, description, and thumbnail in a `<meta>` block inside its `index.html`.
- The worker returns the list, and the main thread renders the gallery.
- Thumbnails referenced by the list are loaded directly by the page, not by the worker.

### 2.2 Component worker (`component-worker.js`)
- Purpose: fetch and parse HTML component fragments (`components/*.html`) for the active app.
- On request `{ app, fragments: [...] }`, fetches each fragment, extracts its `<style>` and `<script>` blocks separately, and returns `{ name, html, css, js }`.
- The main thread injects `html`, applies `css`, and runs `js` in the app's scope.
- Fragments are cached in the worker for the session.

### 2.3 Icons
- Icons are never routed through either worker. They are referenced directly by `<img>` or inline `<svg>` in the page.

### 2.4 Fallback under `file://`
- Workers can fail under `file://` in some browsers. If a worker cannot load, the main thread falls back to a synchronous-free path: an embedded `<template>` block generated at build time containing all fragments. Document which browsers need this fallback in `AGENT_HANDOVER.md`.
- Milestone M1 must test this first.

## 3. Loading rules
- Clicking an app sends its `entry` to the main thread, which fetches its `index.html`, extracts the `<body>` content, injects it into the main body, and runs its inline scripts.
- The Home button reloads the index page and re-requests the directory worker.
- Header and footer load from `shared/` and are injected into every app.

## 4. Apps

### 4.1 PCB Placement (`pcb-placement`)
- Base: imported SVG or PNG (alpha-aware).
- Alpha mask from `getImageData`, used for outline extraction and collision-aware scatter.
- Component scatter: spacing, rotation, density, no-overlap, all as sliders.
- Per-component outline and boundary parameters (alpha-aware).
- Colour selector: each colour exports as hex and stays editable after export.
- Virtual grid: snap, major/minor lines, visibility toggle.
- Shift+A opens an Add Component dialogue with a live preview of the library grid (from `library/library.json`), refreshed on demand.
- Optional custom name per component. Text scatter (circuit text) supported.
- Flocking point: editor-only crosshair. Scattered components cluster around it with falloff. Radius, density, and falloff are sliders. Works in seamless and cross-cut modes. Never exported.
- Holes notch into the board. Shapes: circle, square, rounded square, hexagon, triangle, custom SVG. Shape, size, count, and "cut outside edge" are sliders or toggles. A manual "add circle" tool places draggable circles for screw holes.
- Pen tool (Photoshop style): anchor points with Bezier handles, editable after placement (move, add, delete, convert point).
- Seamless toggle turns the canvas into a pure texture generator with wrap-around. Holes and base shape are optional in this mode.
- Export dialogue: resolution set manually for all files. Outputs:
  1. PNG front/back (front = components, back = lines).
  2. PNG combined (front and back together, editable colours applied).
  3. `.mpcb` archive (section 5).
  4. Displacement PNG, generated from a distance field of the board alpha. Saved from the app only, never written into `.mpcb`. Strength and algorithm are sliders.
- Boolean cuts and line cuts are applied before export, so the OBJ is a finished 2D page.

### 4.2 Line Generator (`line-generator`)
- Seamless, lines-only randomisation generator. Output is plain PNG textures, not `.mpcb`.
- Canvas UV is what-you-see-is-what-you-get. The UV layout matches the canvas exactly.
- Lines can have extra shapes (joined, co-joined, unusual shapes). Thinning keeps shapes and contours.
- Spacing toggle: randomised, or uniform with a distance slider.
- Shape scatter as part of the line system. If a line reaches one edge it wraps to the other (two colours only).
- Sliders for density, width, and wrap behaviour.
- Per-type toggle to scrap or keep lines. Density per side.

### 4.3 Texture Mode (`texture-mode`)
- Same codebase as PCB Placement with seamless on and base shape off. Outputs plain PNG textures.

### 4.4 Shared
- Undo/redo stack for placement actions.
- Shortcuts: Shift+A (add component), Home (home), Ctrl+Z / Ctrl+Y (undo/redo).

## 5. `.mpcb` archive (version 1.0)

Zip container with the `.mpcb` extension.

| File | Purpose |
|---|---|
| `manifest.json` | Source of truth: author, app name, version, components, net curves, simulator hooks, colours, export settings. |
| `board.obj` | Flat 2D mesh (z = 0), UV-mapped exactly as the canvas layout. Holes and line cuts already applied. Board, lines, pads, holes, and text are separate objects unified in one mesh file. |
| `board.mtl` | One material per part. Diffuse colour in hex (converted to RGB), texture reference to `texture_board.png`. |
| `texture_board.png` | Board and lines only. Resolution set at export. Packed into the `.blend` by Blender on import. Readable by the web app. |
| `thumbnail.png` | Full render (board and components), same resolution as `texture_board.png`. Used as the add-on preview icon. |

Rules:
- OBJ contains geometry only. No thickness (Blender adds solidify).
- Each part has a vertex group named after its role: `board`, `trace`, `pad`, `hole`, `text`, `label`.
- Components are not geometry. They are manifest entries: `{ name, library_mesh, position, rotation, scale, mesh_hint }`.
- Labels and silkscreen text are texture-only entries, tagged `texture_only: true`, with position, font, colour, and rotation. They are drawn into `texture_board.png`.
- Net curves: control points in `manifest.json`, one curve per net. Gaps between trace segments are bridged by a jump path (the curve dives into the board and resurfaces on the next segment). Optional side-curve flag for lightning-sequence PNGs.
- Simulator hooks: `{ net, hook_index, position_t, keyframable: true, driver_ready: true, point_light: true }`.
- Bi-directional: the web app reads `.mpcb` back and rebuilds its layout from `manifest.json`. The PNG is for display and fallback only.

## 6. Milestones and acceptance checks

- **M1 Shell:** index gallery, header/footer, app loader, Home button, both workers. Accept: loads from `file://` and HTTP; clicking an app injects its body; Home returns to index; worker fallback documented.
- **M2 PCB Placement core:** image import, alpha mask, grid, scatter with sliders, colours. Accept: scatter respects alpha and spacing; no overlap at default settings.
- **M3 Holes, pen tool, flocking:** Accept: notch holes cut the board; pen paths editable; flock clusters within radius.
- **M4 Export:** `.mpcb` with all five files, front/back and combined PNG, displacement PNG. Accept: archive opens; OBJ loads in a generic viewer with correct UVs; PNG matches canvas.
- **M5 Line Generator and Texture Mode:** Accept: seamless wrap shows no seam when tiled 2×2; uniform and random spacing both work.
- **M6 `.mpcb` import (round-trip):** Accept: export, then import, produces an identical layout.
- **M7 Index auto-scan and thumbnails:** Accept: new app folders appear on the index without code changes.

Each milestone ends with a short test log in `docs/AGENT_HANDOVER.md`.

## 7. Handover files (required)

- `docs/PROMPT_TRANSFER.md`: this prompt, verbatim, for a fresh agent.
- `docs/API_REFERENCE.md`: line-based reference. One line per function or event: `name(args) -> return | purpose`.
- `docs/AGENT_HANDOVER.md`: current milestone, completed items, open issues, file map, worker fallback status, and next steps. Updated at the end of every session.

## 8. Build and zip
- `build.js` (Node, no dependencies) copies the `export/` tree, excludes `app.zip`, and rebuilds `app.zip`. Run after every update.

## 9. Constraints
- No external libraries unless bundled in `shared/`. No CDN dependencies.
- No electrical simulation. This is a texture engine.
- Keep scatter usable on laptops and mobile/tablet interface: cap working resolution with a user setting.
- Do not add features beyond this spec without asking me to confirm.
