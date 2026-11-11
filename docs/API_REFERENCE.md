# API Reference — Sci-Fi Designer Studio

This document specifies the shared JavaScript modules, utility APIs, data structures, and schemas used across Sci-Fi Designer Studio.

---

## 1. `StudioCommon` API (`app-common.js`)

The `StudioCommon` global namespace provides geometric, algorithmic, PBR processing, and worker management functions.

### `StudioCommon.dist(p1, p2)`
Calculates Euclidean distance between two points `{x, y}`.

### `StudioCommon.routeOrtho45(p1, p2)`
Calculates a 45-degree chamfered orthogonal routing path between two points.
- **Returns:** Array of points `[{x, y}, {x, y}, {x, y}]`.

### `StudioCommon.generateBusArray(startPt, endPt, count, spacing, width)`
Generates an array of parallel bus traces for engineers and multiplexer breakouts.
- `startPt`: `{x, y}` Start center vector.
- `endPt`: `{x, y}` End center vector.
- `count`: Number of parallel lines (e.g. 8, 16).
- `spacing`: Perpendicular spacing in millimeters between adjacent traces.
- `width`: Trace width in millimeters.
- **Returns:** Array of line objects `{ id, start: {x, y}, end: {x, y}, width }`.

### `StudioCommon.generateNormalMap(srcCanvas, strength)`
Applies a 3x3 Sobel kernel to extract a tangent-space RGB normal map from a height canvas.
- `srcCanvas`: HTML5 Canvas containing source height/grayscale data.
- `strength`: Normal depth multiplier (default 2.5).
- **Returns:** HTML5 Canvas containing the normal map image.

### `StudioCommon.generateHeightMap(srcCanvas, invert)`
Converts color image data into high-contrast luminance displacement values.

### `StudioCommon.generateMetallicMap(srcCanvas, threshold, strength)`
Identifies warm copper/gold tones and high luminance areas to produce an 8-bit metallic mask.

### `StudioCommon.scanApps(candidateApps, onComplete)`
Discovers standalone applications in the directory using `workers/app-scanner.worker.js`.
- Automatically executes synchronously on the main thread if WebWorker instantiation is blocked under `file://`.
- **Callback:** `onComplete({ status: 'success', apps: [...] })`.

### `StudioCommon.downloadCanvasAsPNG(canvas, filename)`
Triggers a client-side browser download of the canvas rendered as a PNG image.

---

## 2. Shared Shell API (`shared-shell.js`)

### `window.showStudioToast(message, duration)`
Displays a floating status toast notification in the bottom right corner of the workspace.

---

## 3. MPCB Manifest Schema (`manifest.json`)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "formatVersion": { "type": "string", "enum": ["1.0.0"] },
    "generator": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "board": {
      "type": "object",
      "properties": {
        "width": { "type": "number" },
        "height": { "type": "number" },
        "thickness": { "type": "number" },
        "units": { "type": "string", "enum": ["mm"] },
        "outline": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": { "x": { "type": "number" }, "y": { "type": "number" } },
            "required": ["x", "y"]
          }
        }
      },
      "required": ["width", "height", "thickness", "units", "outline"]
    },
    "components": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "defId": { "type": "string" },
          "designator": { "type": "string" },
          "position": {
            "type": "object",
            "properties": { "x": { "type": "number" }, "y": { "type": "number" }, "z": { "type": "number" } },
            "required": ["x", "y", "z"]
          },
          "rotation": { "type": "number" },
          "footprint": {
            "type": "object",
            "properties": { "width": { "type": "number" }, "height": { "type": "number" } }
          },
          "modelRef": { "type": "string" }
        },
        "required": ["id", "designator", "position", "rotation"]
      }
    },
    "traces": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "width": { "type": "number" },
          "style": { "type": "string" },
          "points": {
            "type": "array",
            "items": { "type": "object", "properties": { "x": { "type": "number" }, "y": { "type": "number" } } }
          }
        }
      }
    }
  },
  "required": ["formatVersion", "board", "components", "traces"]
}
```
