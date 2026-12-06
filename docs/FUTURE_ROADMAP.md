# Roadmap — Sci-Fi Designer Studio

## Current milestone: component library and procedural cleanup

The approved work is being integrated directly on `main`, keeping the current static/local-first architecture and the shared IndexedDB instance.

Completed in source for this milestone:
- Removed the seeded Signal Lanes implementation; retained Uniform Matrix and the other procedural engines. Nexus Hybrid now composes seven remaining base engines.
- Added IndexedDB schema version 4, persistent-storage request, portable JSON library import/export, connected-file support, revision snapshots, recycle/history recovery and conflict tracking.
- Added the public/private library boundary and client-side online sync adapter.
- Added gallery component descriptions/tooltips, image-relative contact-pad authoring, vector rectangle/square footprint metadata and a cross-app placement handoff.
- Added board placement/drag-drop, image/pad transforms, nearest-contact snapping, manual-path overlap checks and WebWorker missing-reference detection.
- Added a manual testing-package workflow with default seven-day artifact retention.

Important limits:
- The app does not ship a hosted community-library backend. Online sync requires a secured API endpoint implementing the contract in `docs/LIBRARY_SYNC_PROTOCOL.md`.
- Direct file editing depends on browser File System Access API support and permission; JSON import/export remains the fallback.
- The current vector footprint editor supports rectangle/square primitives; arbitrary Bézier authoring is future work.
- Snap targets are nearest contact pads; electrical compatibility and DRC are not implemented.
- Browser/device QA has not yet been completed for this milestone.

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
