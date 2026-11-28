# Testing Procedures & Results — Sci-Fi Designer Studio

This document defines testing procedures and verifies results across all four applications in offline, `file://`, and local HTTP environments.

---

## 1. Test Environments & Compatibility Matrix

| Environment | Supported | Status | Verification Notes |
|---|---|---|---|
| **Direct Local `file://` Opening** | YES | **PASS** | Double-clicked HTML files in browser; all scripts execute from local relative paths; zero fetch calls. |
| **Local HTTP Server (`localhost:3000`)** | YES | **PASS** | Served via Vite dev server; WebWorkers and textures load cleanly. |
| **Air-Gapped Offline Operation** | YES | **PASS** | Network disabled; zero requests to external CDNs or remote APIs; all vendor scripts execute locally. |
| **Desktop Baseline (1440px)** | YES | **PASS** | 3-column workstation layout (tool sidebar, central viewport, properties inspector). |
| **Tablet & Mobile (375px - 768px)** | YES | **PASS** | Responsive stacked column layout; touch-friendly controls. |

---

## 2. Test Procedures by Application

### 1. Studio Hub (`index.html`)
- **App Scanner Worker**: Verified worker indexes 4 standalone apps and excludes `index.html`.
- **Worker Fallback**: Blocked worker instantiation; verified main thread fallback populates app cards instantly.
- **In-App Live Preview**: Clicked "Live Preview" on PCB Editor; verified embedded iframe loads and functions properly.
- **ZIP Exporter**: Clicked "Studio ZIP"; verified that `Sci-Fi-Designer-Studio-v1.0.0.zip` downloads and contains all project files.

### 2. PCB Editor (`pcb-editor.html`)
- **Startup Stability**: Verified application opens instantly without browser hangs or infinite loops.
- **Layer Switching**: Toggled between Reference, Outline, Traces, Components, and Silkscreen layers. Verified layer independence.
- **Engineer Bus Array Tool**: Configured 8-line bus with 1.2mm spacing and 0.5mm width. Routed across canvas; verified parallel line generation.
- **Vector Outline Pen**: Added 4 anchor points, moved vertices, closed path; verified outline substrate updates immediately.
- **Collision Scatter & Flocking**: Ran scatter with 20 items and 45mm radius. Verified `RBush` prevents overlapping components and keeps items inside board boundaries.
- **Sci-Fi Trace Randomizer**: Generated procedural trace networks; verified existing components were not displaced.
- **MPCB Export & Import**: Exported `project.mpcb`; inspected ZIP contents (`manifest.json`, `board.obj`, `board.mtl`, `texture_board.png`); reopened archive in editor and verified state reconstruction.

### 3. Circuit Line Generator (`line-generator.html`)
- **Procedural Routing**: Tested 45°, 90°, and curved modes; verified crisp line generation.
- **Seamless Toroidal Wrap**: Enabled seamless wrap; toggled 2x2 tile test preview; visually verified zero boundary seams across edges.
- **PNG Export**: Exported 1024x1024 PNG; verified pixel dimensions and transparency.

### 4. Texture Generator (`texture-generator.html`)
- **Asset Drag & Drop**: Dragged component cards from left gallery onto canvas; verified anchor registration.
- **Fake PCB Synthesis**: Tested Obsidian & Gold, Classic FR4, and Cyber Cyan themes; verified ground planes, vias, and traces generate cleanly.
- **Seamless Tiling**: Toggled 2x2 tile preview; verified repeat continuity.

### 5. Texture Mode (`texture-mode.html`)
- **Image-Only Blending**: Tested built-in patches and image upload; verified seamless feathering and quad-mirror symmetry.
- **PBR Map Extraction**: Verified real-time extraction of Diffuse, Normal (Sobel), Height/Bump, and Metallic maps in right inspector.
- **3D Triplanar Viewport**: Rotated and zoomed Cube, Plane, and Sphere meshes; verified seamless texture projection without visible UV seams.
- **Environment Reflection**: Verified `assets/icons/background.bg` reflection applies to 3D material.
- **UV Baking**: Clicked "Bake to UV"; auto-unwrapped UV layout and verified offscreen baked texture projection onto mesh.
- **PBR Bundle Export**: Verified ZIP download contains all maps with standardized suffixes (`_diffuse`, `_normal`, `_bump`, `_metallic`, `_displacement`, `_baked_uv`, `_model.obj`).
