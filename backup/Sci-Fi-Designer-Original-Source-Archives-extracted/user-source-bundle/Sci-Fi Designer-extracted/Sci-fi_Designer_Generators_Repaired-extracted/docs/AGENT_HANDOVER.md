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

## Changes in this repair pass

- `build.js`: preserve existing non-empty library icon files; generate a fallback icon only when an icon is missing or empty.
- `apps/pcb-placement/index.html`: pen anchors can now be dragged in Select mode after creation/closure; Shift-click removes an anchor while the path is open; double-click closes a path with at least three anchors; the hint explains these interactions.
- Rebuilt generated gallery manifest, fallback bundle, embedded templates, and `app.zip` using `node build.js`.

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
- `node build.js`: passed; generated four-app manifest and `app.zip` (468,794 bytes at this build).
- Headless Chromium launch was attempted for a `file://` screenshot, but the local Chromium process did not complete within the environment timeout. This is **not** recorded as a successful browser acceptance test.

## Open issues / remaining work

1. Implement proper Bezier in/out handles and convert-point behaviour for the pen tool; anchor dragging is only a first repair.
2. Implement screw-hole shapes, manual draggable holes, edge notches, and actual boolean cuts in the board mask and OBJ mesh.
3. Wire the existing `.mpcb` helpers into PCB Placement: five-file export, manifest-driven import, and round-trip validation.
4. Implement front/back/combined exports and displacement PNG export with configurable strength/algorithm.
5. Verify the icon artwork against the component library and replace generic artwork with intentional footprint illustrations where needed. Build must continue preserving authored icon files.
6. Add browser acceptance tests for both `file://` and HTTP, including image import, pen editing, seamless 2×2 tiling, exports, and gallery navigation.
7. Test the extra `texture-generator` app as part of regression checks; preserve it.

## Scope guard

Do not implement `apps/js-placement` or the Phase 3 port in this phase. Do not remove `texture-mode` or `texture-generator` without approval. Do not add electrical simulation.
