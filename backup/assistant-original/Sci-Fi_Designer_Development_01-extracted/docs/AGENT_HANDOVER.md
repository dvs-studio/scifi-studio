# Sci-fi Designer — agent handover

Owner: Victory Ukpong. Scope of this repair: **Generators phase only**. The JS Placement port (Phase 3) is explicitly deferred.

## Current status

The uploaded project contains four browser apps: `pcb-placement`, `line-generator`, `texture-generator` (an additional seamless texture editor), and `texture-mode` (the older PCB-engine implementation). The first prompt governs the current work. The Phase 3 prompt is retained as future architecture context only.

## Verified source facts

- `pcb-placement` has image-mask import, footprint library, component scatter, no-overlap checks, A* trace routing, flock areas, line mode, and PNG/seamless PNG export.
- `line-generator` uses `shared/line-engine.js` for uniform and routed seamless line textures.
- `texture-generator` is a separate existing seamless texture editor and must be preserved.
- `texture-mode` remains a separate older engine app; do not remove it without Victory's sign-off.
- The shared `.mpcb` ZIP/OBJ helpers exist in `shared/mpcb.js`, but the current PCB Placement page does not expose the required `.mpcb` export/import workflow.
- The current PCB Placement page does not expose the specified screw-hole/boolean-cut or displacement-export workflow.
- The pen tool previously only added straight polygon anchors and closed through the button; it did not provide anchor editing or Bezier handles.
- The library icon files are consumed directly by the page. `build.js` previously regenerated/overwrote all library icon PNGs on every build, which could destroy authored icon artwork.

## Source baseline selected for this development pass

- `Sci-fi_Designer_Generators_Repaired.zip` is the working baseline. Its PCB page, line engine, shared MPCB helper, and build script match `Sci-fi_Designer_app.zip` byte-for-byte.
- `Claude Last Export.zip` is an earlier/different branch: its PCB page is smaller and its handover explicitly says the `.mpcb` and holes workflow were removed from that rebuild.
- `Original Project from grok.zip` is the oldest source snapshot.
- The original `texture-mode` page is byte-identical across all four project archives. It remains the visual reference only; it is not being upgraded or repurposed in this pass.

## Changes in the previous repair pass

- `build.js`: preserve existing non-empty library icon files; generate a fallback icon only when an icon is missing or empty.
- `apps/pcb-placement/index.html`: pen anchors can now be dragged in Select mode after creation/closure; Shift-click removes an anchor while the path is open; double-click closes a path with at least three anchors; the hint explains these interactions.

## Changes in the current development pass

- Added a dedicated PCB decorative-trace randomiser using the existing shared `SFDLine` algorithm.
- Added PCB controls for routed-random or uniform-bus style, density, spacing, width, contour style, and a one-click new pattern seed.
- Randomised decorative traces remain clipped to the board shape and use the board's trace colour.
- The Line Generator already imports `shared/line-engine.js` directly and uses the same `SFDLine.generate` / `renderCanvas` implementation. Keep this as one shared algorithm rather than forking a second copy into its HTML.
- Rebuilt the generated manifest, fallback bundle, templates, and `app.zip` with `node build.js`.

## Reference image review

All 12 images in `PCB examples.zip` were inspected. They show a mix of dense photographic SMD boards, aligned component rows, via/pad arrays, mounting rings, backside routing, geometric 45/90-degree traces, and repeatable circuit patterns. The generator should prioritize functional spacing, alignment, board containment, and repeatable layout—not a single photographic style.

## Worker and file-mode notes

- `shared/shared.js` skips worker startup under `file://` and uses `shared/fallback-bundle.js`.
- HTTP worker loading is implemented through `workers/directory-worker.js` and `workers/component-worker.js`.
- The generated fallback bundle is rebuilt by `node build.js`.
- Do not add CDN dependencies or require a server for file-mode operation.

## Test log

- `node --check build.js`: passed.
- `node --check shared/shared.js`, `geometry.js`, `line-engine.js`, `mpcb.js`, `workers/directory-worker.js`, and `workers/component-worker.js`: passed in the initial audit.
- Inline script syntax checks for the app HTML files: passed in the initial audit; PCB Placement inline scripts passed again after the pen-anchor change.
- `node build.js`: passed after the trace-randomisation controls; generated four-app manifest and `app.zip` (469,223 bytes).
- `node --check` passed for build, shared, worker, library and every inline HTML script after the trace-randomisation change.
- Direct Node exercise of `SFDLine.generate` passed for both routed-random and uniform-bus modes; generated points remained within the 512×512 tile.
- Headless Chromium was attempted against the gallery and PCB page, but Chromium did not complete within the environment timeout. This is **not** recorded as a successful browser acceptance test; runtime opening/crash diagnosis remains outstanding.

## Open issues / remaining work

1. Diagnose and fix the reported PCB Editor opening crash with a real browser runtime trace; static syntax checks are not enough.
2. Upgrade the PCB Editor layout using the original Texture Mode clone as a visual reference: desktop three-part split, contextual properties, and preview-first mobile layout.
3. Implement independent multi-component selection for Scatter and each Flock, plus a named Flock stack (add, rename, duplicate, hide, edit, delete).
4. Implement proper Bezier in/out handles and convert-point behaviour for the pen tool; anchor dragging is only a first repair.
5. Implement concept-PNG tracing to editable SVG board paths while retaining the source image as a hidden reference layer.
6. Add a separate connector/trace drawing layer and tools (straight, polyline, Bezier, 45° and 90°); add layer locking/visibility and preserve connector/component ordering in export.
7. Implement screw-hole shapes, manual draggable holes, edge notches, and actual boolean cuts in the board mask and OBJ mesh.
8. Wire the existing `.mpcb` helpers into PCB Placement: five-file export, manifest-driven import, physical-model image/library locations and placements, and round-trip validation. Keep Blender add-on work deferred.
9. Implement front/back/combined exports and displacement PNG export with configurable strength/algorithm where consistent with the confirmed MPCB workflow.
10. Transfer/reuse the stable line technology in Line Generator. It is already wired to the shared engine; extend its algorithm/UI only after the PCB connector technology stabilises.
11. Verify the icon artwork against the component library and replace generic artwork with intentional footprint illustrations where needed. Build must continue preserving authored icon files.
12. Add browser acceptance tests for both `file://` and HTTP, including image import, pen editing, seamless 2×2 tiling, exports, and gallery navigation.
13. Test the extra `texture-generator` app as part of regression checks; preserve it. Texture Mode stays on standby for later seamless PCB texture work and is not an MPCB editor.

## Scope guard

Do not implement `apps/js-placement` or the Phase 3 port in this phase. Do not remove `texture-mode` or `texture-generator` without approval. Do not add electrical simulation.
