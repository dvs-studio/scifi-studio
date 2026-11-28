# Data Formats Specification — Sci-Fi Designer Studio

This document defines the storage schemas, archive structures, and file naming conventions used by the studio.

---

## 1. MPCB Project Archive Specification

The MPCB (`.mpcb`) design format is a standard ZIP archive used by PCB Editor for project storage and 3D Blender interchange.

### Archive File Structure
```
project.mpcb (ZIP Archive)
├── manifest.json       # Authoritative design state and placement metadata
├── board.obj           # 2D planar polygon geometry in Wavefront OBJ format
├── board.mtl           # Material definition referencing board texture
├── texture_board.png   # Rendered high-resolution board graphic texture
├── thumbnail.png       # 256x256 project preview image
└── assets/             # Component models and footprint references
```

### Coordinate System & Scale Conventions
- **Units**: Millimeters ($mm$).
- **Origin**: Center-based or top-left origin normalized to board dimensions.
- **Blender Coordinate Mapping**:
  - $X_{\text{Blender}} = X_{\text{PCB}} \times 0.001$ (meters)
  - $Y_{\text{Blender}} = 0.0$ (planar board height)
  - $Z_{\text{Blender}} = -Y_{\text{PCB}} \times 0.001$ (meters)
- **Object Separation**: The manifest preserves distinct entity lists for board outline vertices, traces, and placed components so the Blender add-on can merge physical 3D component models onto the board mesh at their exact physical coordinates.

---

## 2. PBR Material Suffix Specification (Texture Mode)

To ensure immediate compatibility with Blender, game engines, and DCC tools, Texture Mode exports texture maps with standardized filename suffixes:

| Map Type | Filename Suffix | Color Space | Description |
|---|---|---|---|
| **Diffuse / Base Color** | `[name]_diffuse.png` | sRGB | Blended albedo surface color |
| **Normal Map** | `[name]_normal.png` | Linear RGB | Tangent-space normal vector map |
| **Bump Map** | `[name]_bump.png` | Linear / Gray | Micro-surface height variations |
| **Displacement Map** | `[name]_displacement.png` | Linear / Gray | Height displacement for geometry tessellation |
| **Metallic Map** | `[name]_metallic.png` | Linear / Gray | Dielectric (0.0) to metallic (1.0) mask |
| **Baked UV Texture** | `[name]_baked_uv.png` | sRGB | Triplanar texture baked directly to mesh UV coordinates |
| **Baked 3D Mesh** | `[name]_model.obj` | Text / OBJ | Geometry containing generated/unwrapped UV coordinates |
