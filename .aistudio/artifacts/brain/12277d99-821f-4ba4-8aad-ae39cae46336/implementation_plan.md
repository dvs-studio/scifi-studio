# Implementation Plan — Chromium Trace Graphics in Texture Mode & PCB Editor Accordion Restoration

Restores full tool options and auto-expanding accordion behavior in the PCB Editor, removes glow/gradient shaders from PCB CAD traces, and implements stand-out chromium connection trace graphics and glowing conduit effects exclusively within Texture Mode (2D infinite canvas and 3D PBR triplanar viewport).

## User Review & Critical Decisions

> [!IMPORTANT]
> The following user-confirmed decisions govern this implementation:

- **Confirmed Decision 1 (Scope of Glow & Line Colors)**: Line colors, multi-color gradients, and inline glow effects belong strictly to **Texture Mode** (`texture-mode.html` / `texture-mode.js`). In Texture Mode, they function as standout chromium connection trace graphics—giving procedural surfaces illuminated, high-contrast metallic sci-fi circuit accents that project through the 3D triplanar model view and export into PBR diffuse/emission maps.
- **Confirmed Decision 2 (PCB Editor Engineering CAD Integrity)**: PCB Editor (`pcb-editor.html` / `pcb-editor.js`) traces remain standard real-world engineering conductors (copper, solder mask, silkscreen) without neon glow shaders.
- **Confirmed Decision 3 (Accordion Behavior & Missing Options)**: The tool accordion panel in `pcb-editor.html` / `pcb-editor.js` has its visibility logic corrected (`.active` class binding) so that clicking any tool icon immediately expands its dedicated sliders, presets, and controls, while collapsing inactive tool panes.

---

## 1. Overview & Core Concept

### What It Delivers
1. **PCB Editor Tool Accordion Restoration**:
   - Repair the pane visibility synchronization in `pcb-editor.js` so clicking any icon (`Select`, `Pen`, `Holes`, `Bus`, `Route`, `Scatter`) opens its options pane seamlessly (`.tool-accordion-pane.active`).
   - Remove the glow and gradient color pickers from `#pane-bus` in PCB Editor, keeping genuine PCB fabrication parameters (trace width, spacing, array count, 45° chamfers, terminal heads).
2. **Texture Mode Chromium Connection Trace Graphics & Glow**:
   - Add a dedicated **Chromium Traces & Glow Conduits** panel to Texture Mode (`texture-mode.html`).
   - Enable users to synthesize striking chromium/metallic bus traces and conduits directly across their seamless texture patches.
   - Sliders and color pickers for:
     - Trace Chromium Lustre (metallic specular contrast).
     - Trace Core Color & Secondary Conductor Color.
     - Inline Conduit Glow Color & Glow Emission Radius.
     - Trace Density & 45° Chamfer Interconnects.
   - Synchronize with the 2D infinite canvas and the 3D model viewport (Three.js triplanar box mapping on Cube, Plane, Sphere, and custom imported OBJs), baking directly into UV exports.

---

## 2. User Experience & Visual Design

### A. PCB Editor Accordion UX
- Clicking any tool in the horizontal icon rail smoothly expands its contextual controls into view:
  - **Select (V)**: Component palette with top-down image thumbnails and search.
  - **Pen (P)**: Photoshop bezier pen modes (Corner, Bezier, Fillet Round) with fillet radius slider.
  - **Holes (H)**: Screw presets (`M2`, `M2.5`, `M3`, `M4`, `Slot`), clearance slider, 4-corner mounting array button, and vector crosshairs.
  - **Bus (B)**: Decoupled custom bus width, repetition array count ($1\text{–}32$), pitch spacing, 5 visual SVG preset stamps, custom SVG bus importer, and connector head selectors.
  - **Route (T)**: Trace snapping toggle, routing angles (45°, 90°, straight), and pairing array triggers.
  - **Scatter (S)**: Flock cluster density and collision clearance radius.
- Inactive tools collapse automatically, preserving vertical screen real estate.

### B. Texture Mode Chromium & Glow UX
- A specialized **Chromium Traces & Glow** drawer in `texture-mode.html`:
  - **Chromium Style**: High-reflectivity metallic finish with sharp highlights mimicking polished chromium interconnects.
  - **Inline Glow Conduits**: Glowing neon sub-traces running through central channels.
  - **Real-Time 3D Projection**: The chromium traces and glowing conduits project seamlessly across 3D primitives and imported meshes via triplanar box mapping.
  - **Export Integration**: Diffuse PNG, normal map, metallic map (with elevated values for chromium traces), and emission glow map.

---

## 3. Key Product Decisions & Trade-Offs

| Decision | Chosen Approach | Rationale |
|---|---|---|
| **Accordion Pane Toggle** | Use unified `.active` class toggle in `setupAccordionShelf()` | Fixes bug where `.open` was toggled instead of `.active`, causing all tool options to remain hidden. |
| **PCB Trace Rendering** | Pure vector copper and solder mask styling without neon blur | Preserves genuine CAD engineering workflows and clean Blender MPCB mesh exports. |
| **Texture Mode Traces** | Chromium shader effect with procedural specular pass & inline glow | Matches user's exact specification for standout chromium graphic connection traces. |
| **Tiling & Blending** | Keep toroidal seam wrapping with edge blur on chromium conduits | Ensures traces wrap continuously when mapped across 3D meshes without seam seams. |

---

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Sci-Fi Designer Studio                          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
          ┌─────────────────────────┴─────────────────────────┐
          ▼                                                   ▼
┌───────────────────────────────────┐       ┌───────────────────────────────────┐
│     PCB Editor (pcb-editor.html)  │       │    Texture Mode (texture-mode.html│
│      Real Engineering CAD         │       │      PBR 3D & Infinite Canvas     │
├───────────────────────────────────┤       ├───────────────────────────────────┤
│ • Fixed Accordion (.active class) │       │ • Seamless Source Image Blending  │
│ • Component Library Drawer        │       │ • Chromium Trace Generator:       │
│ • Bezier Pen & Fillet Sub-Tools   │       │   - Metallic Lustre & Color       │
│ • Geometrical Hole Cutters (M2-M4)│       │   - Glow Conduits & Blur Radius   │
│ • Vector Polyline Bus & Stamping  │       │   - 45° Chamfer Routing           │
│ • CAD Copper / Silkscreen Colors  │       │ • 6-Channel PBR Map Synthesis     │
│ • Blender MPCB OBJ Group Export   │       │ • 3D Triplanar Preview & UV Bake  │
└───────────────────────────────────┘       └───────────────────────────────────┘
```

### Component & State Changes
1. `pcb-editor.html`:
   - Remove `col-bus-grad-start`, `col-bus-grad-finish`, `col-bus-glow`, and `param-bus-glow-radius` from `#pane-bus`.
   - Retain all engineering controls: bus width, repetition array, spacing, presets, terminal heads, node editor.
2. `pcb-editor.js`:
   - Fix `setActiveTool(toolId)`: remove `.active` and `.open` from all panes, then add `.active` to `toolMap[toolId].pane`.
   - Update `drawVectorBusToContext`: render solid copper traces with selected connector heads without canvas shadow blur.
3. `texture-mode.html`:
   - Add **Chromium Connection Traces & Glow** section in left properties sidebar with:
     - Trace Mode toggle (Off / Chromium / Cyber Conduits).
     - Chromium Trace Color & Core Glow Color.
     - Glow Radius slider ($0\text{–}15\text{ px}$).
     - Chromium Metallic Lustre slider.
     - Procedural Density slider.
4. `texture-mode.js`:
   - Implement `renderChromiumTraces(targetCtx, size)` blending metallic highlights, core conduits, and glow passes over base seamless textures.
   - Feed updated texture into Three.js triplanar material for live 3D preview and UV baking.
5. Verification:
   - Run `node build.js`.
   - Run `compile_applet` and `lint_applet` (`tsc --noEmit`).
   - Run `restart_dev_server`.
