# SCI-FI DESIGNER STUDIO — HANDOVER & ENGINEERING CONSTITUTION

> **IMPORTANT PROTOCOL FOR ALL ENGINEERS & AI AGENTS**:
> You **MUST** read this file in its entirety **BEFORE ANY EXECUTION**.
> You **MUST** update this file **AFTER EVERY EXECUTION** to document newly completed tasks, update the To-Do list, and record architectural changes.

---

## 1. MANDATORY EXECUTION PROTOCOL

Every agent or engineer continuing work on this codebase must adhere to the following 3-step loop:

### Step 1: Pre-Execution Checklist
1. **Read `HANDOVER.md`**: Understand current implementation status, active components, and open To-Do items.
2. **Review `docs/FEATURE_STATUS.md` & `docs/CHANGELOG.md`**: Confirm the latest version and feature verification records.
3. **Check Code Health**: Run `compile_applet` and `lint_applet` to ensure the project is in a clean build state before writing any new code.

### Step 2: Implementation Guidelines
1. **100% Offline Capability**: Absolutely zero external CDN links or unbundled external assets. All dependencies (Three.js, OrbitControls, JSZip, RBush, Lucide icons) reside in `/vendor/`.
2. **Dual-Engine Discipline**:
   - **PCB Editor (`pcb-editor.html` / `pcb-editor.js`)**: Real-world CAD engineering rules. Traces are clean, solid copper without glowing decorative shaders. Units are exact millimeters (`mm`).
   - **Texture Mode (`texture-mode.html` / `texture-mode.js`)**: Sci-fi cybernetic aesthetic. Features chromium connection trace graphics, inline core glow, multi-color gradients, groove shadows, and 3D PBR material baking.
3. **Blender MPCB Export Separation**: Reference background tracing images must **never** be exported into `.mpcb.zip`. The `.obj` mesh must preserve separated vertex groups (`g Board_Polygon`, `g Connector_Traces`, `g Mounting_Holes`, `g Components`).
4. **Single-Response Tool Invocations**: When adding new packages, install once with `install_applet_package`. On final build checks, run `compile_applet` and `lint_applet` co-executed in the same turn.

### Step 3: Post-Execution Checklist
1. **Rebuild Shared HTML Fragments**: If any HTML header or footer changed, run `node build.js`.
2. **Update Documentation**: Update `HANDOVER.md`, `docs/FEATURE_STATUS.md`, and `docs/CHANGELOG.md` with exact details of your changes.
3. **Verify Build**: Run `compile_applet` and `lint_applet` together to verify 0 errors.
4. **Restart Dev Server**: Run `restart_dev_server` if scripts, config, or server files were updated.

---

## 2. REPOSITORY ARCHITECTURE & WORKSPACES

The workstation consists of 5 standalone HTML/JS workspaces unified by `app-common.js`, `shared-shell.js`, and `shared.css`:

```
/
├── index.html                   # Workstation Hub, project launcher, diagnostics
├── pcb-editor.html & .js        # 2D Vector CAD PCB Workstation & MPCB exporter
├── line-generator.html & .js    # Procedural 45° circuit line generator
├── texture-generator.html & .js # Procedural asset-driven texture creator
├── texture-mode.html & .js      # 3D PBR Viewport & Chromium Conduits engine
├── app-common.js                # Shared geometric, bus offset, PBR filter utilities
├── shared-shell.js              # Theme manager, toast HUD, canvas zoom/pan
├── shared.css                   # Common dark theme styling and tokens
├── build.js                     # Injects shared header/footer into HTML workspaces
├── /vendor/                     # Offline libraries (Three.js, JSZip, RBush, etc.)
├── /assets/components/          # Rendered PNG component thumbnails (QFP, BGA, SMD)
└── /docs/                       # Documentation (CHANGELOG.md, FEATURE_STATUS.md)
```

---

## 3. WORK DONE SO FAR (COMPREHENSIVE SUMMARY)

### A. Vector Polyline Bus Engine & Offset Awareness (Latest Feature)
- **Offset-Aware Polyline Algorithm (`StudioCommon.computeOffsetPolyline`)**:
  - Calculates parallel polylines for multi-line bundles using unit segment normals and angle bisector vectors at bends.
  - **Acute Overlap Prevention**: Constrains miter displacement magnitude on inner turns to $D_{\max} \le 0.45 \times \min(L_{i-1}, L_i)$, with $miter \le 2.0$. Parallel bundle lines **never cross, buckle, or overlap**, even on sharp bends.
- **Full-Width Terminal End Cap Coverage (`StudioCommon.drawMergedBusHeader` & `StudioCommon.drawIndividualVia`)**:
  - **Option A (Merged Rectangle Header)**: A sleek rectangular connector header/shroud block spanning the **entire track width** (from outer left track to outer right track) with individual gold contact fingers aligned to each line.
  - **Option B (Individual Circular Vias)**: Each individual trace in the bundle terminates with its own distinct circular via pad (outer copper annulus and dark drill void).
  - **Option C (Individual Selected Heads)**: Each line receives its own individual connector head (pin, solder, male header, female socket, test point).
  - **Option D (Single Center Head)**: Legacy single head centered on the bus axis.
  - **Interactive Controls**: Added `select-bus-cap-mode` dropdown and `chk-merge-end-caps` toggle in `#pane-bus` of `pcb-editor.html`, automatically synchronized when selecting a bus.

### B. Active Layer-Based Selector & Visual Feedback HUD
- **Strict Layer Priority**: Clicking in the PCB Editor canvas with the `select` tool filters hit-testing by `state.activeLayer`:
  - `components` layer $\to$ Selects and moves ICs, passives, and chips.
  - `traces` layer $\to$ Selects vector buses, scatter heads, and trace paths.
  - `outline` layer $\to$ Selects screw mounting holes and board outline anchor vertices.
  - `silkscreen` layer $\to$ Selects component designators.
  - Graceful secondary fallback across visible layers if no item in the active layer was hit.
- **Rich Visual Feedback HUD**:
  - **Components**: Cyan dashed bounding box, 4 corner handles, rotation stalk & ring, center crosshairs, and floating dimension badge (`[ U1 · STM32 QFP-64 · 12×12mm · 0° ]`).
  - **Vector Buses**: Glowing polyline halo, diamond vertex handles at every bend, midpoint tag (`[ Bus: bus_trunk_001 · 8 Lines · Width: 1.6mm ]`). Full-bus polyline dragging.
  - **Hole Cutouts**: Concentric ring, full-canvas horizontal & vertical dashed alignment crosshairs, and floating dimension badge (`[ Hole M3 · Ø3.2mm · Pos: (X, Y) ]`).
  - **Outline Anchors**: Amber vertex ring with coordinate tag.

### C. Live View Render Stability
- Fixed `ReferenceError: isSelected is not defined` inside `drawVectorBuses()`. Live view updates continuously at 60 FPS across all layers, routing previews, and selection overlays.
- Restored `.tool-accordion-pane` active states so all 6 tool panels expand smoothly.

### D. Geometrical Hole Cutter & Screw Mount Tool
- Supports M2 (Ø2.2mm), M2.5 (Ø2.7mm), M3 (Ø3.2mm), M4 (Ø4.3mm), Square Slots (4×4mm), and Polygonal ventilation cutouts.
- Subtractive canvas cutting using `globalCompositeOperation = 'destination-out'` with outer copper pad ring.
- Automatic edge-snapping magnet. Overlapping holes merge into unified voids. Alignment crosshairs visible only on the board layer.

### E. Photoshop-like Bezier Pen Tool
- Sub-modes: Corner (Sharp), Smooth Bezier with draggable tangent control handles (`cp1`, `cp2`), and Corner Fillet rounding.
- Seamless texture PCB mode: if no board is defined, canvas assumes seamless infinite tiling with wrapping traces.

### F. Texture Mode & Chromium Trace Graphics
- Dedicated cybernetic engine in `texture-mode.html` & `texture-mode.js`.
- Features Polished Chromium traces, Glowing Cyber Conduits, and Chromium + Inline Core Glow with specular glints, double-bevel groove shadows, toroidal wrapping, and terminal via/test point heads.
- Real-time 3D PBR triplanar preview (Three.js) with normal map generation (Sobel filter), roughness, metallic, and ambient occlusion.

### G. Blender MPCB Format Exporter
- Exports `.mpcb.zip` containing:
  - `manifest.json`: Board dimensions, layers, component manifests.
  - `board.obj` & `board.mtl`: Separated vertex groups `g Board_Polygon`, `g Connector_Traces`, `g Mounting_Holes`, `g Components`.
  - Layer textures (`copper.png`, `silkscreen.png`, `mask.png`).
  - Excludes reference images.

---

## 4. MASTER TO-DO LIST & FUTURE ROADMAP

### High Priority (Immediate Next Steps)
- [ ] **Bus Preset Expansion**: Add preset for high-density differential pair bus (coupled serpentine traces with matched length).
- [ ] **Seamless Texture PCB Edge Blur Dialogue**: In `pcb-editor.html`, connect the seamless texture offset dialogue (implemented in `app-common.js`) to the board canvas when in seamless mode.
- [ ] **Blender Addon Helper Script**: Provide a 1-click Python script in `/scripts/import_mpcb.py` that Blender users can run to automatically assign materials to vertex groups `g Connector_Traces` and `g Board_Polygon`.

### Medium Priority
- [ ] **DRC (Design Rule Check) Visualizer**: Show red warning circles if trace clearance is $< 0.2\text{ mm}$ or if components overlap without flock spacing.
- [ ] **Multi-Segment Bus Fillet Bends**: Option to render 90° bus bends as smooth concentric arcs rather than 45° chamfers.
- [ ] **SVG Custom Bus Auto-Stamping Suffix Filter**: Enhance SVG importer to automatically parse `<g id="bus_...">` suffix rules for auto-applying specific line counts and spacing.

### Low Priority / Exploratory
- [ ] **Gerber RS-274X Export**: Generate standard Gerber zip files alongside MPCB.
- [ ] **WebAssembly Acceleration**: Port Sobel normal map generator to WASM for 4K texture baking speedup.

---

## 5. SCHEMAS & DATA STRUCTURES

### Vector Bus Object
```javascript
{
  id: "bus_manual_1710000000",
  name: "bus_trunk_1",
  type: "vector_bus",
  points: [{ x: 20, y: 30 }, { x: 80, y: 30 }, { x: 120, y: 70 }],
  linesCount: 8,
  spacing: 1.2,           // mm between trace centerlines
  width: 1.6,             // stroke thickness in mm (independent)
  capMode: "merged_rect", // 'merged_rect' | 'individual_vias' | 'individual_heads' | 'center_only'
  mergeEndCaps: true,     // true: covers entire bundle with rectangle header; false: individual vias
  startHead: "via",       // 'via' | 'pin' | 'solder' | 'arrow' | 'male_header' | 'female_socket' | 'test_point' | 'none'
  endHead: "pin",
  headSize: 2.8
}
```

### Hole Object
```javascript
{
  id: "s1",
  x: 14.0,                // mm
  y: 14.0,                // mm
  radius: 1.6,            // mm (Ø 3.2mm for M3 screw)
  shape: "circle"         // 'circle' | 'square' | 'poly'
}
```

### Component Object
```javascript
{
  id: "comp_1",
  name: "STM32F4",
  designator: "U1",
  x: 50.0,
  y: 50.0,
  width: 12.0,
  height: 12.0,
  rotation: 0,
  color: "#1e293b"
}
```

---

## 6. INSTRUCTION SUMMARY FOR THE NEXT DEVELOPER

1. **Before any edits**: Review this `HANDOVER.md`. Check `compile_applet` and `lint_applet`.
2. **When modifying UI or tools**: Maintain the clean accordion behavior in `pcb-editor.html`. Keep PCB Editor as clean CAD copper, Texture Mode as glowing chromium.
3. **When modifying HTML templates**: Run `node build.js` to propagate canonical header and footer fragments.
4. **After editing**: Update this file (`HANDOVER.md`) with your completed work and updated To-Do list.
