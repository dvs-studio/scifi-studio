# Roadmap — Sci-Fi Designer Studio

**Last updated: 2026-12-15T13:32:39Z**

## Current handoff: reversible vector nodes and procedural refinement (2026-12-15)

The nine-engine generator refresh was pushed to `main` as `f2c416c`. The next AI agent should use Sections 19.7 in `docs/AGENTIC_HANDOVER.md` and `docs/PROCEDURAL_BUS_GENERATORS.md` as its implementation brief.

Next requested work:
- Improve the three retained standalone algorithms (Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt) for useful sparse and dense outcomes; add no algorithms and leave Nexus Hybrid unchanged.
- Upgrade node selection/control architecture so BCI and Bézier handles can coexist, switching representation does not erase the other, and conversion is bidirectional and guarded against geometry loss.
- Add deterministic graph-edge weighting, independent visual stroke-thickness controls, and independently configurable/randomized contact pads at logical route endpoints.
- Test undo/redo, round-trip conversion, stable randomized output, endpoint semantics, physical/seamless constraints and canvas/export parity.

The detailed source audit, conversion equations, research pointers and acceptance tests are in the generator guide. No live external research fetch succeeded during documentation preparation; the next agent should verify the cited references before relying on them.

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
