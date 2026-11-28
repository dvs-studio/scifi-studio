# Sci-Fi Designer Studio

Sci-Fi Designer Studio is a complete, coordinated collection of four interconnected but independent standalone HTML web applications for professional electronic visual design, 2D PCB composition, procedural circuit lines, asset-driven PCB textures, and seamless 3D PBR materials.

## Applications in the Suite

1. **Studio Hub (`index.html`)**: Central workspace launcher featuring WebWorker application discovery (excluding `index.html`), component catalog inspection, live embedded preview, and one-click complete studio ZIP export.
2. **PCB Editor & MPCB Studio (`pcb-editor.html`)**: Interactive 2D board layout tool with 5 genuine layers (Reference, Outline, Traces, Components, Silkscreen), vector bezier pen tool, engineer bus repetition array tool, millimeter footprint component library, collision-aware scattering and flocking (`RBush`), 45°/90° trace routing, 1-click Sci-Fi trace randomizer, and Blender MPCB project archive packaging (`manifest.json`, `board.obj`, `board.mtl`, board texture).
3. **Circuit Line Generator (`line-generator.html`)**: Dedicated procedural circuit trace generator with straight, angled, and curved paths, co-joined buses, two-color styling, and seamless toroidal edge wrapping exported as PNG.
4. **Texture Generator (`texture-generator.html`)**: Asset-driven fake PCB surface synthesizer featuring an interactive draggable component gallery, ground plane meshes, via arrays, and seamless tileable PNG exports.
5. **Texture Mode (`texture-mode.html`)**: Image-only infinite canvas blending with Displacement, Bump, and Metallic PBR generation, interactive 3D WebGL viewport with intelligent triplanar box-mapping (Cube, Plane, Sphere, custom OBJ), `background.bg` reflection lighting, automated UV unwrapping, UV texture baking, and standardized PBR suffix exports (`_diffuse`, `_normal`, `_bump`, `_metallic`, `_displacement`, `_baked_uv`).

## Offline & `file://` Compatibility

This project is built from first principles for guaranteed offline and local execution:
- **Zero External CDNs**: All vendor libraries (`JSZip`, `Three.js`, `RBush`) are bundled locally under `/vendor`.
- **Zero Runtime Fetch for Templates**: Shared header and footer HTML fragments are pre-injected into HTML files using `build.js`.
- **WebWorker Graceful Fallbacks**: Background app and asset scanners automatically fallback to synchronous execution when browser cross-origin policies restrict workers under the `file://` protocol.
- **Direct Opening**: Double-click any `.html` file directly in your browser.

## Build & Packaging

- **Build Script**: `node build.js` injects the canonical `shared-header.html` and `shared-footer.html` into all five HTML files.
- **One-Click Offline ZIP**: Click **"Studio ZIP"** in the top navigation header on any page to generate and download the complete offline archive.
