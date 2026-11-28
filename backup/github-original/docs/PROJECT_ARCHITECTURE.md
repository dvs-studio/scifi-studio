# Project Architecture — Sci-Fi Designer Studio

This document details the software architecture, design token system, graphics pipeline, and data lifecycle across Sci-Fi Designer Studio.

---

## 1. Unified Design Token System & Master Stylesheet (`shared.css`)

All applications reference a single master stylesheet `shared.css`. The styling is namespaced and structured into:

1. **Global Tokens (`:root`)**:
   - Deep obsidian canvas: `--bg-deep: #0a0d14`
   - Slate structural panels: `--bg-panel: #131824`, `--border-subtle: #1e2638`
   - Precision accents: `--accent-copper: #d97706`, `--accent-gold: #f59e0b`, `--accent-cyan: #06b6d4`
   - Technical typefaces: Clean sans for UI labels, `ui-monospace` with `font-variant-numeric: tabular-nums` for coordinates and dimensional inputs.
2. **Standard Components**:
   - Buttons (`.btn`, `.btn-primary`, `.btn-cyan`, `.btn-sm`)
   - Forms & Steppers (`.form-input`, `.form-select`, `.form-range`)
   - Segmented Controls (`.segmented-control`, `.segmented-btn`)
   - Modal Dialogs (`.modal-overlay`, `.modal-card`, `.modal-header`, `.modal-body`)
   - Floating Toolbars & Coordinate HUDs (`.floating-toolbar`, `.coord-hud`)

---

## 2. Shared Shell & Build Injection Architecture

### Zero-Fetch Runtime Contract
Opening files locally via the `file://` protocol causes browsers to block asynchronous `fetch()` calls for HTML templates due to cross-origin security rules.

To guarantee that each application works instantly out-of-the-box when double-clicked locally:
1. `shared-header.html` and `shared-footer.html` exist as the single source of truth for navigation, branding, and status footers.
2. `build.js` parses each application's HTML file and injects the header and footer between `<!-- INJECT_SHARED_HEADER -->` and `<!-- INJECT_SHARED_FOOTER -->` markers.
3. At runtime, `shared-shell.js` inspects `window.location.pathname`, dynamically sets the `.active` link on the navigation bar, updates the tool status badge, and hooks up the global documentation modal and offline ZIP bundle exporter.

---

## 3. Graphics & Computation Engines

### 1. 2D Multi-Layer Canvas Engine (`pcb-editor.js`)
- **Coordinate Space**: The board exists in physical millimeters ($mm$). A unified transformation pipeline (`mmToScreen` and `screenToMm`) translates between canvas screen pixels and physical dimensions based on current zoom and pan.
- **Layer Stacking**:
  - `Layer 1 (Reference)`: Imported raster concept image with adjustable alpha transparency.
  - `Layer 2 (Outline)`: Closed vector polygon representing the physical FR4 PCB edge, with interactive anchor handles.
  - `Layer 3 (Traces)`: 45°/90° orthogonal tracks, high-power rails, and multi-line bus arrays.
  - `Layer 4 (Components)`: SMT and through-hole component models with solder pads and pin 1 markers.
  - `Layer 5 (Silkscreen)`: White reference designator lettering (U1, R1, C1) and board telemetry markings.
- **Spatial Indexing**: `RBush` 2D R-Tree structure indices all placed components. Bounded collision checking runs in $O(\log n)$ time, ensuring that flocking and scatter operations never freeze the main thread.

### 2. Procedural Circuit Line Engine (`line-generator.js`)
- Uses a deterministic seed-based pseudorandom generator.
- Bounded grid walk algorithms step forward, bend at 45°/90° angles, and spawn secondary branches.
- Toroidal edge wrapping calculates coordinate modular overflow (`x % size`, `y % size`) and splits boundary-crossing vectors into continuous paired segments on opposing edges.

### 3. WebGL Triplanar Shader & UV Baker (`texture-mode.js`)
- Real-time WebGL rendering powered by bundled `Three.js`.
- **Intelligent Triplanar Mapping**: A custom GLSL shader samples the texture along the world-space $X$, $Y$, and $Z$ axes simultaneously, blending them weighted by the absolute surface normal:
  $$\text{weight} = \frac{|\vec{N}|}{\sum |\vec{N}_i|}$$
- **UV Baking**: An offscreen render-to-texture pass renders the triplanar projection into the mesh's 2D UV layout, allowing users to bake seamless materials directly into imported 3D models.
