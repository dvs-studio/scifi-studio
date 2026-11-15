# Changelog — Sci-Fi Designer Studio

All notable changes, bug repairs, and compatibility considerations are documented chronologically in this file.

---

## [1.3.2] — Offset-Aware Bus Polylines, Full-Width End Caps & Master Handover Protocol (2026-11-11)

### Added
- **Offset-Aware Polyline Bundle Engine (`StudioCommon.computeOffsetPolyline`)**:
  - Replaced naive forward segment offsetting with angle bisector normal calculation at polyline vertices.
  - Added **Acute Turn Overlap Prevention**: Constrains miter displacement on interior bends to at most $45\%$ of the shortest adjacent segment length ($D_{\max} \le 0.45 \times \min(L_{i-1}, L_i)$) with a maximum miter factor of $2.0$.
  - Guarantees that parallel lines in multi-line bus bundles **never overlap, cross, or self-intersect**, preserving uniform perpendicular track pitch along the entire route.
- **Full-Width Terminal End Cap Coverage (`StudioCommon.drawMergedBusHeader` & `StudioCommon.drawIndividualVia`)**:
  - **Option A: Merged Rectangle Header Bar (`merged_rect`)**:
    - Creates a solid shrouded connector header block covering the **entire bus track width** (from track 1 to track N, with outer padding).
    - Aligns perpendicular to the bus terminal tangent angle.
    - Features distinct gold/copper pin contacts and white metallic highlights aligned with every individual track.
  - **Option B: Individual Circular Vias (`individual_vias`)**:
    - Each track line in the bundle terminates with its own distinct circular via pad (outer copper annulus and center drill void).
  - **Option C: Individual Selected Heads (`individual_heads`)**:
    - Each track line terminates with its chosen connector head style (via, pin, solder, male header, female socket, test point).
  - **Option D: Single Center Head (`center_only`)**:
    - Legacy single head centered on the bus axis.
- **Interactive Bus Terminal Controls**:
  - Added `Terminal End Cap Style` dropdown (`#select-bus-cap-mode`) and `Merge to Header Bar` checkbox (`#chk-merge-end-caps`) in `#pane-bus` of `pcb-editor.html`.
  - Automatically bidirectionally synchronizes when selecting any bus in the canvas or changing presets.
- **Master Handover Document (`HANDOVER.md`)**:
  - Established a comprehensive engineering handover document in the repository root.
  - Contains mandatory 3-step loop: Pre-Execution Checklist, Implementation Rules, and Post-Execution Checklist that every engineer or AI agent must follow.
  - Features complete architectural documentation, chronological work record, data models, and an active master To-Do list.

---

## [1.3.1] — PCB Live View Repair & Layer-Based Selector Upgrade (2026-11-11)

### Fixed
- **PCB Editor Live View Crash Repaired**:
  - Repaired critical runtime error where `isSelected` was evaluated before declaration inside `drawVectorBuses()`, which previously halted `renderCanvas()` every frame and prevented components, buses, traces, and selection overlays from drawing.
  - Added unified `render()` binding to `renderCanvas()`.

### Added
- **Layer-Based Selector Architecture**:
  - Selection clicks are now prioritized by the **active board layer**:
    - **`components` layer**: Focuses selection on component packages, pins, and footprints.
    - **`traces` layer**: Focuses selection on vector buses, polyline trunks, traces, and scatter terminal heads.
    - **`outline` layer**: Focuses selection on board outline vertices, fillet corners, and mounting screw holes.
    - **`silkscreen` layer**: Focuses selection on component silkscreen labels and text markings.
- **Rich Selection Visuals & Real-Time CAD Feedback**:
  - **Component Selection**: Bright cyan glowing bounding box with 4 corner grip handles, top rotation handle with stalk, center crosshairs, and floating CAD Info Badge (`[ U1 · STM32 QFP-64 · 12×12mm · 0° ]`).
  - **Bus Selection**: Glowing cyan aura along the polyline route, diamond vertex node handles at every bend, and floating HUD badge (`[ Bus: bus_trunk_001 · 8 Lines · Width: 1.6mm ]`). Supports dragging the entire bus or individual bend nodes.
  - **Hole Selection**: Concentric cyan dashed halo, full-canvas horizontal & vertical dashed alignment crosshairs, and floating dimension badge with coordinates.
  - **Outline Vertex Selection**: Enlarged pulsing amber vertex ring with coordinate readout badge.
  - **Scatter Terminal Selection**: Glowing terminal halo and component label badge.
  - Dynamic status bar indicator displaying current active layer and selector focus (`Active Layer: TRACES (Selector Focus: traces)`).

---

## [1.3.0] — Chromium Traces in Texture Mode & PCB Accordion Fix (2026-11-11)

### Added
- **Standout Chromium Connection Trace Graphics (Texture Mode Only)**:
  - High-reflectivity metallic chromium traces with double-bevel chamfer shadow grooves, polished silver/chrome gradients, and crisp specular glint highlights.
  - Multi-segment 45° chamfered routing, high-density bus arrays, and 90° micro-grids with seamless toroidal edge wrapping.
  - Interactive "Synthesize Traces" procedural randomizer button and "Traces Only" toggle to inspect standalone chromium connection graphics.
  - Polished chromium via terminals and test point diamond pads rendered at trace endpoints.
- **Illuminated Glowing Cyber Conduits (Texture Mode Only)**:
  - Neon core conduits running along trace paths with customizable glow emission radius ($0\text{–}25\text{ px}$) and neon color selector.
  - Projects seamlessly into Three.js 3D triplanar viewport across Cube, Plane, Sphere, and custom imported OBJs, baking directly into UV exports.

### Fixed & Refined
- **PCB Editor Tool Accordion Options Restoration**:
  - Repaired accordion pane display logic (`.tool-accordion-pane.active`), restoring all sliders, inputs, presets, and buttons across all 6 tools (Select, Pen, Holes, Bus, Route, Scatter).
  - Clicking any layer in the Layer Manager now automatically switches to and expands the matching tool options pane.
- **Real Engineering CAD Integrity**:
  - Removed decorative glow and gradient color pickers from the PCB Editor bus panel, maintaining strict fabrication-ready parameters.
  - Added Engineering Bus Standard selector (`Signal 0.3mm`, `Data 0.5mm`, `Power 1.6mm`, `Ground 2.5mm`) with solid copper rendering.

---

## [1.2.0] — Vector Bus Engine, Pan Lock & Gradient Glow Upgrade (2026-11-11)

### Added
- **Canvas Pan Lock Toggle (PCB Editor)**:
  - Top floating toolbar toggle (`Pan: LOCKED` / `Pan: UNLOCKED`) with padlock icon.
  - Prevents canvas dragging from accidentally panning the viewport when drawing board outlines, placing hole cutouts, or routing bus lines.
  - Spacebar-hold bypass: holding Spacebar allows fast panning even while locked.
- **Floating Confirmation HUD (`✓` / `✕`)**:
  - Contextual floating action bubble near cursor during trace or bus drawing.
  - Green Check (`✓`) or `Enter` key commits the line; Red Cancel (`✕`) or `Esc` key cleanly aborts.
- **Precision Vector Polyline Bus Engine**:
  - Multi-segment vector polylines with strict 45°/90° chamfered bends (replacing non-manufacturable spline curves).
  - Manual bus node editing mode: drag vertices, click segment midpoints to insert chamfers, or delete nodes.
- **Predefined Bus Stamping & Custom SVG Importer**:
  - 5 visual SVG presets: Straight Trunk, 45° Chamfer, Z-Step, Mux Fan-Out, and Dual Dogleg.
  - Click-to-stamp ghost preview on canvas with auto-naming (`bus_[preset]_[suffix]`).
  - Custom SVG file importer reading `<path>` and `<polyline>` vector curves with `bus` prefix.
- **Connector Heads (Start/Finish) & Scatter Terminal Pads**:
  - 7 engineering terminal styles: Circular Via, Square Pin, Solder Pad, Directional Arrow, Male Pin Header, Female Socket, Test Point Diamond.
  - Unsnapped Scatter Heads tool for placing freeform test points and solder pads anywhere on board.
- **Decoupled Bus Width Dialog & Inline Glow / Gradient**:
  - Dedicated custom width input ($0.2\text{ mm}$ to $6.0\text{ mm}$) decoupled from standard trace width.
  - Start and Finish linear gradient color pickers for multi-stop glowing conductors.
  - Core Inline Glow color picker and glow blur radius slider ($0\text{–}15\text{ px}$).
- **Synchronized Multi-Pair Line Generation Across All 3 Apps**:
  - Updated `pcb-editor.js`, `line-generator.js`, and `texture-generator.js` with synchronized multi-line pairing ($1\text{–}4$), 45° chamfered interconnects, and bus gradient + core inline glow rendering.

---

## [1.1.0] — Operator Controls, Hole Cutter, Touch & PBR Upgrade (2026-11-10)

### Added
- **Geometrical Hole Cutter (PCB Editor)**:
  - Vector hole cutter for mounting screws with presets: `M2` (2.2mm), `M2.5` (2.7mm), `M3` (3.2mm), `M4` (4.3mm), and `Slot` (3.2×6.0mm).
  - 4-corner automatic mounting array generator inset from board polygon bounds.
  - Edge and corner snapping to board outline contours.
  - Vector crosshair HUD overlays that are visible when the Board Outline layer is active and automatically hidden when switching to other layers.
- **Top-Down Rendered Component Thumbnails**:
  - Generated detailed top-down PNG thumbnail previews for all 12 component library items in `assets/components/` displaying realistic package pinouts, orientation notches, and markings.
  - Integrated into PCB Editor component drawer and Texture Generator asset gallery.
- **Accordion Tool Shelf with SVG Icons**:
  - Dynamic tool accordion shelf: activating a tool expands its dedicated sliders and contextual settings while collapsing inactive tools to an uncluttered icon rail.
- **Trace Snapping & Predefined Bus Paths**:
  - Interactive trace snapping to existing lines with a toggleable checkbox.
  - Predefined bus path types: Straight, 45° Chamfer Step, Z-Step, and Fan-Out.
  - Multi-line randomized trace array pairing ($1\text{–}4$ parallel conductors) in both PCB Editor and Circuit Line Generator.
- **Substrate & Trace Color Customization**:
  - Manual board substrate, trace copper, and silkscreen color pickers with real-time canvas updates.
  - Strict exclusion of background reference images from MPCB export bundles.
- **Blender MPCB Group Separation**:
  - Separated exported Wavefront OBJ geometry into distinct groups: `g Connector_Traces` and `g Board_Polygon` with `usemtl Traces_Copper` for seamless conversion to bevel curves and copper shaders in Blender.
- **Seamless Offset Tool with Edge Seam Blurring (Texture Mode)**:
  - $X$ and $Y$ pixel wrapping controls with edge feather blur to eliminate seam artifacts.
- **Expanded 6-Channel PBR Synthesis**:
  - Added dedicated sliders for Displacement Contrast & Invert, Normal Depth & Smoothness, Roughness Base & Contrast, Metallic Threshold, and Ambient Occlusion (AO).
  - 6 real-time preview slots with individual download buttons (`_diffuse`, `_normal`, `_bump`, `_metallic`, `_roughness`, `_ao`).
- **Touch Navigation**:
  - 2D Infinite Canvas: single-finger pan, 2-finger pinch zoom, reset view.
  - 3D WebGL Viewport: single-finger orbit rotation, 2-finger pinch zoom and camera pan, reset camera.
- **Comprehensive Operator Tutorial**:
  - Added `docs/TUTORIAL.md` with step-by-step guides for all 4 applications.
  - Embedded tutorial viewer into the shared shell documentation modal.

---

## [1.0.0] — Phase 1 Complete Release (2026-11-10)

### Added
- **Core Workspace Architecture**:
  - Flat root directory containing all standalone application HTML files (`index.html`, `pcb-editor.html`, `line-generator.html`, `texture-generator.html`, `texture-mode.html`).
  - Master stylesheet `shared.css` with dark CAD workstation design tokens, zero-pill metadata, and tabular numeral typography.
  - Canonical `shared-header.html` and `shared-footer.html` fragments.
  - Dependency-free `build.js` builder script for zero-fetch template injection.
  - `shared-shell.js` managing active navigation highlighting, modal docs viewer, and full suite offline ZIP packaging via `JSZip`.
  - `app-common.js` providing shared geometry math, bus array routing, Sobel normal map generation, height/metallic extractors, and worker fallbacks.
- **Application 1 — PCB Editor & MPCB Studio**:
  - Non-blocking 5-layer canvas architecture (Reference Image, Board Outline, Connector/Traces, Components, Silkscreen).
  - Vector board outline pen tool with anchor points and bezier handles.
  - Engineer multi-trace bus array routing tool with 1–32 line repetition, custom pitch/spacing, and specialized trace width presets (Signal 0.3mm, Standard 0.5mm, Power Rail 1.2mm, Ground Bus 2.5mm).
  - Component library with millimeter footprint dimensions matching Blender add-on coordinate systems.
  - RBush 2D spatial indexing R-Tree for fast collision avoidance during scatter and flocking.
  - 1-Click Sci-Fi Trace Randomizer with presets (Industrial, Futuristic, Dense Computer Board).
  - Full Blender MPCB project archive exporter and importer (`manifest.json`, `board.obj`, `board.mtl`, `texture_board.png`, and component references).
- **Application 2 — Circuit Line Generator**:
  - Procedural circuit line generator with straight, 45°, 90°, and curved paths.
  - Seamless toroidal edge wrapping with boundary vector continuation.
  - Two-color styling controls with primary and secondary trace channels.
  - 2x2 tile test preview mode.
  - High-resolution PNG export (512, 1024, 2048 px).
- **Application 3 — Texture Generator (Fake PCB)**:
  - Interactive draggable component asset gallery panel.
  - Procedural fake PCB surface synthesizer building ground planes, cross-hatching, solder pads, via clusters, and trace buses around placed assets.
  - Color themes and seamless tileable PNG export.
- **Application 4 — Texture Mode (Image PBR & 3D UV)**:
  - Image-only infinite canvas workspace with seamless edge blending and mirror symmetry.
  - Procedural PBR extraction: Diffuse, Normal (Sobel), Height/Bump, and Metallic maps.
  - Real-time 3D WebGL viewport powered by bundled Three.js with Cube, Plane, Sphere, and custom OBJ import.
  - Intelligent triplanar/box-mapping projection shader with zero UV unwrapping required.
  - Reflection lighting powered by `assets/icons/background.bg`.
  - Automated UV layout generation and UV texture baking engine.
  - Standardized PBR suffix export: individual PNG buttons and complete ZIP bundle.
- **Studio Hub & WebWorkers**:
  - `workers/app-scanner.worker.js` discovering applications, excluding `index.html`, and pairing with root thumbnails.
  - `workers/asset-scanner.worker.js` indexing component library assets.
  - Automatic synchronous fallbacks for all WebWorkers to ensure 100% operation under `file://`.
  - Root application preview thumbnails (`pcb-editor.png`, `line-generator.png`, `texture-generator.png`, `texture-mode.png`).
- **Comprehensive Documentation Suite**:
  - Created complete 11-file documentation suite in `docs/` covering technical handover, architecture, API reference, feature status, changelog, testing, licenses, data formats, decisions, and future roadmap.

### Fixed & Stabilized
- **PCB Editor Crash/Freezing Repair**: Replaced monolithic scene reconstruction with decoupled canvas layers, debounced slider listeners, and spatial-indexed collision detection to permanently prevent browser hangs.
- **Local `file://` Template Fetching**: Replaced runtime `fetch()` calls for headers and footers with build-time script injection via `build.js`.
