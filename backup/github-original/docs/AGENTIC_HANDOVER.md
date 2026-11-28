# AGENTIC HANDOVER — SCI-FI DESIGNER STUDIO

**Document Status:** Current & Authoritative  
**Last Updated:** Phase 1 Final Delivery  
**Target Audience:** Future AI Coding Agents, Engineers, and Maintainers

---

## 1. Executive Summary

Sci-Fi Designer Studio is a complete, four-application visual electronic design suite built for local desktop, `file://`, and static HTTP environments. It produces 2D PCB compositions, procedural circuit lines, asset-driven PCB textures, and seamless 3D PBR materials with zero external network dependencies.

All four applications share a unified dark CAD workstation design system (`shared.css`), canonical header/footer fragments injected at build time via `build.js`, and shared utilities (`app-common.js`, `shared-shell.js`).

---

## 2. Directory & Architecture Map

```
/
├── index.html                  # Studio Hub & App Launcher (WebWorker indexer)
├── pcb-editor.html             # Application 1: PCB 2D Editor & Blender MPCB Studio
├── line-generator.html         # Application 2: Circuit Line Generator (Seamless Wrap)
├── texture-generator.html      # Application 3: Fake PCB Texture Generator (Draggable Assets)
├── texture-mode.html           # Application 4: Image PBR & 3D Triplanar UV Baker
├── shared-header.html          # Canonical shared header fragment
├── shared-footer.html          # Canonical shared footer fragment
├── shared.css                  # Master shared stylesheet & dark CAD tokens
├── shared-shell.js             # Shell navigation, docs modal, and ZIP bundle exporter
├── app-common.js               # Shared geometry, bus generator, PBR filters, worker fallbacks
├── pcb-editor.js               # Application 1 controller & multi-layer canvas
├── line-generator.js           # Application 2 controller & procedural generator
├── texture-generator.js        # Application 3 controller & procedural renderer
├── texture-mode.js             # Application 4 controller & 3D triplanar WebGL engine
├── build.js                    # Ingestion script for shared fragments
├── package.json                # Local dev server & build scripts
├── pcb-editor.png              # Root thumbnail for App 1
├── line-generator.png          # Root thumbnail for App 2
├── texture-generator.png       # Root thumbnail for App 3
├── texture-mode.png            # Root thumbnail for App 4
├── vendor/                     # Self-contained bundled libraries
│   ├── jszip.min.js           # ZIP archive creation/reading
│   ├── rbush.min.js           # 2D R-Tree spatial indexing for collision avoidance
│   └── three.min.js           # WebGL 3D renderer for triplanar shading & UV baking
├── workers/
│   ├── app-scanner.worker.js   # Scans root HTML (excludes index.html, pairs [name].png)
│   └── asset-scanner.worker.js # Indexes component library PNGs & models
├── data/
│   └── component-library.json  # Comprehensive ICs, QFP, BGA, passives, and cores
├── assets/
│   ├── icons/background.bg     # Equirectangular studio reflection environment map (JPEG)
│   ├── components/
│   └── textures/
└── docs/                       # Permanent Multi-Agent Handover Suite
    ├── README.md
    ├── AGENTIC_HANDOVER.md
    ├── PROJECT_ARCHITECTURE.md
    ├── API_REFERENCE.md
    ├── FEATURE_STATUS.md
    ├── CHANGELOG.md
    ├── TESTING.md
    ├── LIBRARIES_AND_LICENSES.md
    ├── DATA_FORMATS.md
    ├── DECISIONS.md
    └── FUTURE_ROADMAP.md
```

---

## 3. Implemented Features by Application

### 1. Studio Hub (`index.html`)
- Discovers applications via `workers/app-scanner.worker.js`.
- Strictly excludes `index.html` from the card list.
- Dynamically pairs with root thumbnails (`pcb-editor.png`, `line-generator.png`, `texture-generator.png`, `texture-mode.png`).
- Seamless automatic fallback executes synchronously if WebWorkers fail under `file://`.
- Live in-app iframe preview launcher allowing live interactive testing of all 4 apps.
- One-click "Download Complete Suite (.zip)" button.

### 2. PCB Editor (`pcb-editor.html` & `pcb-editor.js`)
- 5 Genuine Independent Layers: Reference Image, Board Outline, Connector/Traces, Components, Silkscreen.
- Vector Board Outline Tool: Anchor points, bezier handles, add/delete anchors, reference image tracing.
- Engineer Multi-Trace Bus Array Tool: Drag-and-drop parallel lines with adjustable repetition count (1–32 lines), custom pitch/spacing, and specialized width presets (Signal 0.3mm, Standard 0.5mm, Power Rail 1.2mm, Ground Bus 2.5mm).
- Searchable Component Library: Accurate millimeter footprints matching Blender coordinates.
- Collision-Aware Scatter & Flocking: Uses `RBush` 2D spatial indexing to prevent overlapping components and constrain them within board boundaries.
- 1-Click Sci-Fi Trace Randomizer: Industrial, Futuristic, and Dense Computer Board presets without rearranging existing components.
- MPCB Project Archive Packaging: Exports and re-imports `.mpcb` ZIP files with `manifest.json`, `board.obj` (2D planar mesh), `board.mtl`, and rendered board texture.

### 3. Circuit Line Generator (`line-generator.html` & `line-generator.js`)
- Straight, 45° angled, 90° orthogonal, and curved bezier paths.
- Branches and co-joined trace networks.
- Seamless toroidal edge wrapping: Lines crossing borders wrap seamlessly to the opposing edge.
- Two-color design (Primary trace, Secondary bus, Substrate).
- 2x2 tile test preview.
- High-resolution PNG export (512, 1024, 2048).

### 4. Texture Generator (`texture-generator.html` & `texture-generator.js`)
- Interactive Draggable Asset Gallery: Components can be dragged onto the canvas or clicked to add anchors.
- Procedural Fake PCB Synthesis: Synthesizes copper ground planes, cross-hatching, via clusters, solder pads, and connecting buses around placed components.
- Color themes (Obsidian & Gold, Classic FR4 Green, Cyber Cyan, Industrial Amber).
- Seamless tileable PNG export.

### 5. Texture Mode (`texture-mode.html` & `texture-mode.js`)
- Works strictly with images on an infinite canvas workspace.
- Real-time PBR Map Extraction: Diffuse Color, Normal Map (Sobel filter), Height/Bump, and Metallic.
- 3D Model Viewport (WebGL / Three.js):
  - Built-in primitives: Cube, Plane, Sphere.
  - Custom Wavefront `.obj` file loader.
  - Intelligent Triplanar / Box-Mapping Shader: Seamlessly projects texture along X, Y, and Z world normals with zero UV unwrapping required.
  - Environment reflection map from `assets/icons/background.bg`.
- UV Texture Baking Engine:
  - Detects if model has UV coordinates.
  - If UVs are missing, prompts user and automatically generates unwrapped box UVs.
  - Bakes the projected triplanar texture directly into the model's UV layout on an offscreen canvas.
- Standardized Suffix Export:
  - Individual PNG downloads: `_diffuse.png`, `_normal.png`, `_bump.png`, `_metallic.png`.
  - Complete bundled PBR ZIP: contains all maps, `_displacement.png`, `_baked_uv.png`, and `_model.obj`.

---

## 4. Critical Invariants (DO NOT VIOLATE)

1. **Flat Single-Directory Root**: All five `.html` files must live in the root directory. Never move them into subfolders.
2. **Zero CDN Dependencies**: Never introduce external `<script src="https://cdn...">` tags. All scripts must remain local in `vendor/` or project roots.
3. **No Runtime Fetch for Header/Footer**: Use `build.js` for injection. Runtime `fetch()` fails under local `file://`.
4. **Worker Fallback Required**: Any WebWorker must have an instant synchronous fallback in case local browser security blocks worker instantiation.
5. **Phase 2 JS Placement Reservation**: Do NOT discard or overwrite the JS placement architecture. The future roadmap in `docs/FUTURE_ROADMAP.md` is permanent.

---

## 5. Next Steps for Subsequent Agents

- Consult `docs/FUTURE_ROADMAP.md` before planning Phase 2.
- When adding new standalone HTML tools, add them to the root directory, register them in `candidateApps`, and create the matching `[name].png` thumbnail in the root folder.
