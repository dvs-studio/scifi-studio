---
name: scifi-studio-svg-vector
description: Use when creating SVG UI assets or implementing vector-path, node, curve, handle, chamfer, contact-marker, route, or export geometry for Sci-Fi Designer Studio.
---

# Sci-Fi Designer Studio — SVG and Vector Geometry

This project vendors the upstream MIT svg-skill pack in UPSTREAM_SKILL.md, scenarios.md, reference.md, and the adjacent LICENSE. Apply it alongside the project-specific constraints below.

## SVG authoring

- Use a deliberate viewBox, meaningful geometry, unique IDs, and currentColor for themeable monochrome UI icons.
- Use title and desc for informative graphics; mark decorative glyphs as hidden from assistive technology.
- Keep controls as semantic HTML buttons/selects/inputs. An SVG icon is an icon, not the interactive target.
- Reuse shared defs for markers or symbols. Avoid duplicated filter IDs and unnecessary filters.
- SVG is useful for crisp UI iconography, geometry previews, and interoperable vector export. Do not replace the current Canvas 2D renderer or introduce a new vector dependency without an architectural need.

## Path and node model

- Keep editable nodes/edge metadata separate from their rendered SVG path string. A rendered d attribute is derived output, never the only saved source.
- Continue using normalized 0..1 board coordinates in the editor model. Convert to screen pixels only in the renderer/hit-test layer.
- Keep hand-drawn paths, generated procedural bus paths, board substrate artwork, and future Breadboard PCB vectors as distinct object collections/layers even when they share geometry functions.
- Reuse StudioPathCorners.expandCorners for the existing Bevel / Curve / Inverted corner rendering. New Bézier controls must store explicit handle data and remain editable; do not silently flatten them to pixels.
- For chamfers, retain original straight-segment direction and model the chamfer distance/influence as editable metadata. A temporary chamfer construction may be resolved into ordinary editable path points only after confirmation.
- Keep open endpoints distinct from interior corners. Endpoints do not receive corner handles.
- Node hit targets are screen-space controls: their hit radius must not shrink when the canvas zooms out. Separate visual size from hit area.
- Edge selection and deletion must identify an exact segment index or stable edge ID. Removing an edge must not accidentally delete an adjacent node or unrelated path.
- Use pointer capture and explicit states for node, handle, edge, path, and canvas navigation actions. Pan/zoom modes must take precedence over drawing only when explicitly selected.

## Geometry invariants

- Pure geometry helpers belong under .js/geometry/; no DOM, canvas, storage, or randomness from global state inside them.
- Procedural engines must be deterministic: same engine, seed, mode, and settings produce identical output.
- Physical-board paths respect board bounds and padding. Seamless mode uses toroidal wrap and split runs; it must not mirror edges or draw a long chord across the tile.
- Every generated polyline stays finite and normalized after wrap splitting.
- A crossing is only intentional when represented by a shared junction in route data. Avoid accidental intersections and overlaps where the generator can prevent them.
- Keep procedural buses read-only to point edits until the separately specified derived-geometry workflow is implemented. Replacing a generated result must preserve hand paths, cutters, Boolean records, component objects and pad overrides.
- Never describe the artistic generator as electrical-rule-checked routing, schematic connectivity, or a manufacturing-ready design.

## Verification

- Add deterministic tests for each pure engine and test both physical and seamless modes.
- Test edge cases: minimum path count, maximum count, extreme padding, seed zero/fallback, short paths, and repeated generation.
- Validate standalone SVG syntax and IDs when SVG assets are added.
- Verify browser rendering and touch hit testing separately from Node geometry tests; one does not substitute for the other.
- The Blender custom animated-curve workflow is deferred. Do not add a timeline or animation controls in this phase.
