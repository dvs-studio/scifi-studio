# Roadmap — Sci-Fi Designer Studio

## Current workstream: procedural generator refresh (2026-12-15)

This work is local on branch `work/procedural-generator-refresh`; it has not been pushed.

Completed in source:
- Kept three standalone engines (Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt), added four algorithm-inspired engines and two original engines, and removed retired standalone options.
- Kept Nexus Hybrid's legacy implementation and verified its original baseline output digest.
- Replaced engine-specific controls with one shared density slider and seed; Nexus disables density to preserve its output.
- Added dedicated procedural generator documentation and updated the active README, handover, implementation plan, feature status, sources and conversation log.
- Node syntax checks and the focused procedural engine suite pass.

Pending: project round-trip, mobile/device checks, and artist-led collision and 3×3 seam review. A local HTTP desktop smoke test exercised engine selection and density regeneration. These generators are decorative artwork, not electrical routing or DRC tools.

## Earlier completed work: component library and procedural baseline

The existing static/local-first architecture and shared IndexedDB instance remain the foundation. The component-library, gallery, contact-pad, worker, and online-sync work is recorded in the older dated conversation entries and implementation status documents.

## Next steps

1. Run the new GitHub Actions package workflow and verify artifact contents and retention settings.
2. Test database schema upgrade, persistence grant, export/import, file create/connect, auto-write and external-file conflict on supported desktop Chromium.
3. Test the Gallery ↔ Board Studio placement flow, cross-window drag/drop, contact-pad movement, free rotation, snapping toggle and missing/recycled/history warnings.
4. Test merged-square pad groups and manual path collision rejection with actual pointer/touch gestures.
5. Test online sync against a secured staging API that implements full public-snapshot replacement; verify unpublish/recycle/purge and conflict choices.
6. Run project save/reload and PNG export regression checks, then record browser, OS, scheme (`http(s)` or `file://`) and results in `docs/FEATURE_STATUS.md`.

## Deferred work

- Finish the broader touch/navigation, editable Bézier handles, chamfered Pen, Breadboard vector layer and full Manual Boolean workflows from the authoritative handover.
- Extend vector footprints beyond rectangles and squares when their first editor has passed browser QA.
- Keep the standalone Seamless Image Editor separate; integration is deferred.
- Keep Blender-created animated path curves deferred.
- Never describe the artistic PCB generator as DRC-clean, electrically validated or manufacturing-ready.
