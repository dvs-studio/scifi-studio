# Project Architecture — Pre-Consolidation Source Review

## 1. GitHub snapshot structure

The pre-consolidation GitHub project is preserved at `backup/github-original/`. Its application files are a flat root set:
- `index.html` — Studio Hub.
- `pcb-editor.html` + `pcb-editor.js`.
- `line-generator.html` + `line-generator.js`.
- `texture-generator.html` + `texture-generator.js`.
- `texture-mode.html` + `texture-mode.js`.

Shared root modules:
- `shared.css` — shared visual system.
- `shared-header.html`, `shared-footer.html` — canonical fragments.
- `shared-shell.js` — navigation, docs modal, and ZIP packaging.
- `app-common.js` — geometry, trace helpers, PBR image operations, worker fallbacks.
- `build.js` — injects header/footer fragments into five HTML files.

Other source areas:
- `vendor/` — JSZip, RBush, Three.js.
- `workers/` — app scanner and asset scanner.
- `data/component-library.json` — component definitions.
- `assets/` — component PNGs and background asset.
- `scripts/` — asset and thumbnail scripts.
- `public/`, `src/`, and Vite/React/Tailwind config — additional scaffolding whose role in the static app needs assessment.

## 2. Application responsibilities

### PCB Editor
The controller maintains a millimetre-based board state with outline, holes, components, buses, traces, layers, selection, and view state. It uses a canvas rendering pipeline, RBush spatial index, pointer/touch interactions, undo/redo, and JSZip-based MPCB import/export.

### Line Generator
A separate controller maintains a seeded procedural generator state. Its own PRNG drives line path generation; rendering supports line styles, branches/pairs, seamless wrap, styling, a 2×2 tile preview, and PNG export.

### Texture Generator
A separate asset-driven procedural surface tool. It manages theme, trace/via density, placed assets, line pairing, color styling, tile preview, and PNG export.

### Texture Mode
An image-based material workflow. It performs image blending and offset/edge processing, generates PBR canvases, and creates a Three.js viewport with triplanar-style material code, OBJ loading, and UV-related export operations.

## 3. Shared runtime and build assumptions

The standalone pages use classic script tags and local relative paths. The root package also contains a Vite/React/Tailwind scaffold; the static pages do not appear to be React entry points. These two execution paths must be distinguished before any new architecture is selected.

The documented intent is local/offline use. Actual source inspection found runtime fetch operations for component data and ZIP packaging, so full `file://` support must be verified rather than assumed.

## 4. Known implementation risks

- PCB component data parsing expects an object with a `components` field, while the current JSON file is an array.
- The PCB editor redraws the entire canvas continuously via `requestAnimationFrame`.
- The hub and ZIP exporter use runtime fetch operations.
- Texture Mode starts a WebGL viewport as part of initialization; startup and idle GPU costs need measurement.
- The UV baking implementation needs a mesh/UV correctness review before relying on its export claims.
- Historical docs contain architecture and testing claims that do not fully match the source.

This document records the pre-rebuild architecture only. It is not an approved architecture for the redesigned application.
