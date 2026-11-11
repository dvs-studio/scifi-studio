# Sci-Fi Designer Studio — Step-by-Step Operator's Tutorial

Welcome to **Sci-Fi Designer Studio**, a coordinated suite of 100% offline CAD, procedural circuit generation, and PBR texture synthesis applications for sci-fi artists and engineers.

---

## Table of Contents
1. [Overview & Offline Setup](#1-overview--offline-setup)
2. [PCB Editor & MPCB Studio](#2-pcb-editor--mpcb-studio)
   - [Board Outline & Vector Pen Tool](#21-board-outline--vector-pen-tool)
   - [Geometrical Hole Cutter (Mounting Screws)](#22-geometrical-hole-cutter-mounting-screws)
   - [Engineering Bus Arrays & Predefined Paths](#23-engineering-bus-arrays--predefined-paths)
   - [Component Library & Top-Down Thumbnails](#24-component-library--top-down-thumbnails)
   - [Custom Board & Trace Colors](#25-custom-board--trace-colors)
   - [Exporting MPCB for Blender](#26-exporting-mpcb-for-blender)
3. [Circuit Line Generator](#3-circuit-line-generator)
   - [Randomized Trace Pairing Arrays](#31-randomized-trace-pairing-arrays)
   - [Seamless 2x2 Tiling Verification](#32-seamless-2x2-tiling-verification)
4. [Texture Generator](#4-texture-generator)
   - [Draggable Asset Placement](#41-draggable-asset-placement)
   - [BGA Solder Ball Arrays & Interconnecting Traces](#42-bga-solder-ball-arrays--interconnecting-traces)
5. [Texture Mode (PBR 3D & UV Baking)](#5-texture-mode-pbr-3d--uv-baking)
   - [Seamless Blending & Toroidal Overlap](#51-seamless-blending--toroidal-overlap)
   - [Seamless Offset Tool & Edge Blur](#52-seamless-offset-tool--edge-blur)
   - [Expanded PBR Synthesis (6 Channels)](#53-expanded-pbr-synthesis-6-channels)
   - [Touch Navigation in 2D & 3D Viewport](#54-touch-navigation-in-2d--3d-viewport)
   - [Baking Triplanar Textures into Model UVs](#55-baking-triplanar-textures-into-model-uvs)
   - [Exporting Standard PBR Map Bundles](#56-exporting-standard-pbr-map-bundles)

---

## 1. Overview & Offline Setup

### Zero-Server Execution
Sci-Fi Designer Studio is designed to run completely offline from any local storage, USB drive, or air-gapped workstation:
- Double-click `index.html` in your file manager to open the **Studio Hub**.
- All dependencies (`jszip.min.js`, `three.min.js`, `rbush.min.js`) are bundled locally in the `/vendor` directory.
- No network requests, CDNs, or telemetry are ever invoked.

### Downloading the Offline ZIP
At any time, click the **Studio ZIP** button in the top navigation bar to bundle the complete suite into a single portable `.zip` archive.

---

## 2. PCB Editor & MPCB Studio (`pcb-editor.html`)

The PCB Editor caters to both concept artists building fictional control panels and real hardware engineers drafting multi-layer boards.

### 2.1 Board Outline & Vector Pen Tool
1. In the left accordion toolbar, click the **Board Outline** tool.
2. Select **Photoshop Pen Mode** from the sub-tool selector:
   - **Click** anywhere on the canvas to place corner anchor vertices.
   - **Click & Drag** to pull out smooth cubic Bézier handles.
   - **Fillet Sub-Tool**: Click any existing corner to apply an interactive corner fillet radius (in millimeters).
   - **Chamfer Sub-Tool**: Click corners to bevel them at 45-degree angles.
3. Click near the starting anchor point or press `Enter` to close the polygon.
4. **Seamless PCB Mode**: If no board outline is drawn, the editor automatically treats the entire viewport as a toroidal boundary, allowing traces to wrap infinitely across opposite edges!

### 2.2 Geometrical Hole Cutter (Mounting Screws)
1. Select the **Hole Cutter** tool from the accordion shelf.
2. Choose a screw standard preset:
   - `M2` (2.2 mm clearance)
   - `M2.5` (2.7 mm clearance)
   - `M3` (3.2 mm clearance, standard PCB standoff)
   - `M4` (4.3 mm clearance)
   - `Slot` (3.2 × 6.0 mm elongated oval slot)
3. Set the placement pattern:
   - **Single Hole**: Place manually by clicking on the substrate.
   - **4-Corner Array**: Automatically inserts mounting holes inset from each polygon vertex or board corner.
   - **Snap to Board Edges**: When checked, dragging a hole snaps it cleanly along the perimeter of your outline.
4. While the Outline layer is active, vector crosshairs and clearance radii are visible. When you switch to the Components or Traces layer, crosshairs hide automatically to keep the workspace clean.

### 2.3 Precision Vector Bus Engine, Pan Lock & Stamping
1. **Canvas Pan Lock**:
   - In the top floating toolbar, toggle **Pan: LOCKED / UNLOCKED**.
   - When **LOCKED** (default cyan), dragging with left-click draws lines and moves vertices without accidentally sliding the viewport.
   - Hold **Spacebar** at any time to temporarily pan the canvas freely.
2. **Floating Confirmation HUD (`✓` / `✕`)**:
   - When drawing vector traces or buses, a floating action bubble appears beside your cursor.
   - Click the green Check button (`✓`) or press `Enter` to commit your route.
   - Click the red Cancel button (`✕`) or press `Esc` to cleanly abort without affecting existing geometry.
3. **Vector Polyline Bus Architecture**:
   - Buses are constructed as strict 45°/90° vector polylines with deterministic chamfers, ensuring 100% manufacturable geometry for Blender curve beveling.
   - **Decoupled Custom Bus Width**: Independently adjust the bus width slider ($0.2\text{ mm}$ to $6.0\text{ mm}$) without changing standard trace widths.
   - **Bus Gradient & Core Inline Glow**: Customize the Start and Finish linear gradient color pickers and select a vibrant Core Glow color with adjustable blur radius.
   - **Connector Heads**: Choose distinct terminal styles for the Start and Finish of your bus (`Circular Via`, `Square Pin`, `Solder Pad`, `Directional Arrow`, `Male Pin Header`, `Female Socket`, `Test Point Diamond`).
4. **Predefined Bus Stamping & Custom SVG**:
   - Click any bus preset card (`Straight Trunk`, `45° Chamfer`, `Z-Step`, `Mux Fan-Out`, `Dual Dogleg`) to activate stamp mode.
   - Move your cursor across the board to preview a ghost bus, then click once to stamp it.
   - Each stamped bus receives an auto-incremented identifier (e.g., `bus_chamfer_001`).
   - Click **Import Custom SVG Bus** to load your own vector paths prefixed with `bus_`.
5. **Manual Bus Node Editing**:
   - Toggle **Edit Bus Path Nodes (Vector)** in the bus accordion.
   - Click and drag existing vertices to adjust angles.
   - Click any segment midpoint to insert a new 45° bend node.
   - Press `Delete` or `Backspace` to remove unwanted vertices.
6. **Unsnapped Scatter Heads**:
   - Toggle **Scatter Terminal Heads (Unsnapped)** to place test points, solder pads, and via clusters anywhere on the board without snapping to existing bus lines.

### 2.4 Component Library & Top-Down Thumbnails
1. Select the **Components Layer** in the accordion shelf.
2. Browse the component drawer displaying high-resolution top-down rendered thumbnails of every part (ICs, QFP chips, capacitors, inductors, terminal blocks).
3. **Drag & Drop**: Drag any component directly onto your board substrate.
4. **Collision Scatter**: Click "Scatter Array" to procedurally distribute components across empty substrate space with guaranteed zero-overlap collision checking.
5. Click any placed component on canvas to manually translate, rotate (by 45° or 90° increments), or delete it.

### 2.5 Custom Board & Trace Colors
1. Expand the **Board & Color Properties** accordion panel.
2. Click the color pickers to customize:
   - **Substrate Color**: Dark Matte FR4 (`#0b1622`), Classic Green (`#0c3b24`), Stealth Black (`#111115`), or Royal Blue (`#0f224a`).
   - **Trace Copper**: Bright Gold (`#f59e0b`), Pure Copper (`#b45309`), or Tin/Silver (`#94a3b8`).
   - **Silkscreen Markings**: Crisp White (`#f8fafc`), Bright Yellow (`#facc15`), or Neon Cyan (`#06b6d4`).
3. Notice that reference background images are strictly rendering guides and are **never** included in exported meshes or textures.

### 2.6 Exporting MPCB for Blender
1. Click **Export MPCB Bundle (.zip)** in the top right.
2. The downloaded `.mpcb.zip` archive contains:
   - `manifest.json`: Metadata, board dimensions, layers, and coordinate scales.
   - `pcb_model.obj`: High-precision geometry separated into discrete vertex groups:
     - `o Board_Substrate` / `g Board_Polygon`
     - `o Traces_Network` / `g Connector_Traces`
     - `o Mounting_Holes` / `g Cutouts`
   - `pcb_material.mtl`: Pre-configured materials (`Board_FR4`, `Traces_Copper`, `Silkscreen_White`).
   - `components.json`: Exact $X, Y, Z$ and rotation angles for the Blender add-on to automatically instantiate 3D package models.

---

## 3. Circuit Line Generator (`line-generator.html`)

The Circuit Line Generator is a specialized algorithmic tool for producing tileable, seamless sci-fi circuit trace maps.

### 3.1 Randomized Trace Pairing Arrays
1. Adjust the **Trace Density** and **Angle Snapping** (45° or 90°).
2. Under **Random Trace Pairing Array**, set:
   - **Min Parallel Lines**: e.g., 1.
   - **Max Parallel Lines**: e.g., 4.
   - **Pairing Chance**: Probability that an outgoing trace branches into parallel multi-line buses.
3. Click **Generate Procedural Lines**. The generator automatically branches co-joined buses with equal spacing.

### 3.2 Seamless 2x2 Tiling Verification
1. Click the **2×2 Tile View** button in the floating viewport bar.
2. The viewport renders four adjoining quadrants side-by-side. Verify that traces exiting the right boundary enter seamlessly on the left, and traces exiting the bottom boundary enter seamlessly at the top.
3. Export the result as vector SVG or high-resolution PNG.

---

## 4. Texture Generator (`texture-generator.html`)

Designed for generating rich, high-density electronic surfaces with placed surface-mount components, vias, and copper etching.

### 4.1 Draggable Asset Placement
1. Browse the component asset gallery on the left, featuring detailed pin and package markings.
2. Drag components directly into the infinite surface viewport.
3. Adjust surface parameters:
   - **Via Density**: Controls the amount of gold grounding vias scattered across the board.
   - **Etch Noise**: Adds realistic chemical copper etching variation.

### 4.2 BGA Solder Ball Arrays & Interconnecting Traces
1. High-density BGA (Ball Grid Array) microchips automatically generate grid solder ball arrays under their packages.
2. Click **Synthesize Interconnects** to generate 45-degree angled circuit traces connecting pins to adjacent component pads.
3. Export as a high-resolution seamless electronic surface texture map.

---

## 5. Texture Mode: PBR 3D & UV Baking (`texture-mode.html`)

Texture Mode is an image-driven material synthesizer. It transforms any 2D image into a complete set of physically based rendering (PBR) maps and projects them seamlessly onto 3D models.

### 5.1 Seamless Blending & Toroidal Overlap
1. Upload any source photo/texture via **Upload Source Image** or select a built-in patch (`Sci-Fi Plated Hull`, `Brushed Copper`, `Hex Carbon Grid`, `Silicon Wafer`).
2. Adjust the **Edge Blend Feather** (5% to 50%) to soften borders.
3. Choose your symmetry algorithm:
   - **Toroidal Overlap**: Softly cross-fades opposing edges.
   - **Mirror Quad (Seamless)**: Mirrors the image along both $X$ and $Y$ axes for mathematically guaranteed 100% seam-free tiling.

### 5.2 Seamless Offset Tool & Edge Blur
1. In the **Seamless Offset & Edge Blur** panel:
   - Drag **Offset X** and **Offset Y** to roll the texture across its boundaries.
   - Check **Edge Blur on Seam** and set the **Blur Radius** (e.g., 8 px).
2. Click **Apply Offset & Blur**. The texture shifts, wrapping around edges and automatically blurring seam boundaries for artifact-free tiling.

### 5.3 Expanded PBR Synthesis (6 Channels)
Adjust the real-time PBR sliders to sculpt your material:
- **Displacement Contrast**: Multiplies height difference between light and dark regions.
- **Invert Displacement**: Flips height so dark grooves become ridges.
- **Bump / Normal Depth**: Sets the intensity of tangent-space surface normals.
- **Normal Smoothness**: Filters micro-noise for smooth bevels.
- **Roughness Base & Contrast**: Sets surface glossiness and specular falloff.
- **Metallic Threshold**: Controls conductivity mask based on warmth and luminance.
- **Ambient Occlusion (AO)**: Simulates deep self-shadowing in crevices.

### 5.4 Touch Navigation in 2D & 3D Viewport
- **2D Infinite Canvas**:
  - **1-Finger Drag / Mouse Drag**: Pan infinitely in any direction.
  - **Pinch-to-Zoom / Mouse Scroll**: Zoom smoothly from 25% to 400%.
  - **Reset View**: Instantly re-centers the canvas.
- **3D Model Viewport**:
  - **1-Finger Drag / Left-Click Drag**: Orbit rotate around the model.
  - **2-Finger Pan / Shift + Drag**: Pan the camera target.
  - **Pinch-to-Zoom / Wheel**: Zoom the 3D camera.
  - **Reset Cam**: Restores default perspective.

### 5.5 Baking Triplanar Textures into Model UVs
1. Switch to the **3D Model Viewport**.
2. Select a default primitive (`Cube`, `Plane`, `Sphere`) or click **Load OBJ** to import your custom 3D model.
3. The viewport immediately applies **Intelligent Triplanar Box Mapping**, projecting the texture seamlessly onto all sides without seams or stretching—no UV unwrapping required!
4. When satisfied with the material appearance, click **Bake to UV**:
   - If your model has existing UVs, the texture is baked directly into that layout.
   - If no UV layout exists, Texture Mode automatically generates an unwrapped box UV projection for you.
   - The viewport switches to `MeshStandardMaterial` to show the final baked result.

### 5.6 Exporting Standard PBR Map Bundles
Click **Download PBR Bundle (.zip)** to receive a clean package containing:
- `sci_fi_material_diffuse.png`
- `sci_fi_material_normal.png`
- `sci_fi_material_bump.png`
- `sci_fi_material_displacement.png`
- `sci_fi_material_metallic.png`
- `sci_fi_material_roughness.png`
- `sci_fi_material_ao.png`
- `sci_fi_material_baked_uv.png`
- `sci_fi_material_model.obj`
- `material.mtl`

---

## 6. Summary of Keyboard Shortcuts

| Shortcut | Action | Scope |
| :--- | :--- | :--- |
| `Space + Drag` | Pan Infinite Canvas | 2D Viewports |
| `Scroll Wheel` | Zoom in / Zoom out | All Viewports |
| `Ctrl + Z` / `Cmd + Z` | Undo last operation | PCB Editor |
| `Ctrl + Y` / `Cmd + Shift + Z` | Redo operation | PCB Editor |
| `G` | Toggle Grid Snapping | PCB Editor |
| `Delete` / `Backspace` | Delete selected element | PCB Editor |
| `Esc` | Cancel current tool | All Apps |

Enjoy creating with **Sci-Fi Designer Studio**!
