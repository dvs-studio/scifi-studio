# Procedural Bus Generators

**Last updated: 2026-12-15T13:04:36Z**

This catalogue documents the selectable generators in `app/pcb-editor.html` and their pure geometry implementation in `.js/geometry/procedural-engines.js`. They create normalized decorative paths for the procedural bus layer; they do not produce electrically validated routes.

## Catalogue

The shared density setting ranges from 1 to 100. It changes each standalone engine's native sampling or layout scale, not a promise of identical path counts. The seed remains a separate reproducibility control. Physical mode applies the board's independent horizontal and vertical padding ratios; seamless mode uses wrap-aware path splitting and ignores physical padding.

| Engine | Algorithm and density interpretation |
|---|---|
| **Blue-Noise Mesh** | Poisson-disk samples spread route sites; a deterministic nearest-frontier connection builds a minimum-spanning mesh. Density increases the sample target and reduces the sampling radius. |
| **Prim Maze Circuit** | Randomized Prim grows a spanning tree over a rectangular grid. Density increases grid resolution. |
| **Entropy Quilt** | Weighted directional-port tiles are collapsed with Wave Function Collapse and neighbour-compatibility propagation. Density changes both grid resolution and the weighting of connected tiles. Contradictory collapses restart deterministically; failure after bounded retries is surfaced as an error. |
| **Delaunay Circuit Mesh** | A clean-room Delaunay triangulation connects seeded sites. Density increases the number of sites. |
| **Hilbert Trace Cascade** | A Hilbert space-filling route traverses the normalized board. Density increases the curve order and therefore the coverage/detail. |
| **Wilson Loop-Erased Circuit** | Wilson's loop-erased random walks generate a grid spanning tree. Density increases the grid resolution. |
| **A-Star Waypoint Bus** | Weighted A* connects seeded boundary waypoints while preferring unused grid cells. Density increases the number of routes and grid resolution. |
| **Resonant Weave** | Original design: seeded, phase-shifted harmonic lanes. Density increases lane count and harmonic variation. |
| **Isoline Field Bus** | Original design: seeded periodic scalar fields are converted to contours using marching squares and stitched into paths. Density increases the number of contour levels. |

### Nexus Hybrid (preserved)

Nexus Hybrid remains the separate legacy composition. Its code continues to call its original private engine implementations and its density control is disabled in the editor. Its original physical baseline input (160 × 100, padding 6, count 12, seed 48271, spacing 0.085, branching 35, companions 1, irregularity 48) still produces 48 paths with SHA-256 `5705e0bf0d175bc42b33c1c2fbc415884a618f5243f4023f4dd40d7d49c63e3a`. The legacy helper code needed for this output is not exposed as standalone selectable engines.

## Sources and implementation boundary

Algorithmic references are attribution and research sources only; no source code or runtime dependency is copied:

- Poisson-disk sampling: [wren-hearn/poisson-disk-sample](https://github.com/wren-hearn/poisson-disk-sample) (MIT).
- Randomized Prim: [evoluteur/maze-maker](https://github.com/evoluteur/maze-maker) (MIT).
- Wave Function Collapse: [ianhandy/wave-function-collapse](https://github.com/ianhandy/wave-function-collapse) (MIT).
- Delaunay triangulation: [d3/d3-delaunay](https://github.com/d3/d3-delaunay) (ISC).
- Hilbert curve indexing: [w8r/hilbert](https://github.com/w8r/hilbert) (Apache-2.0).
- Wilson's maze algorithm: [Jamis Buck's algorithm exposition](https://weblog.jamisbuck.org/2011/1/20/maze-generation-wilson-s-algorithm); the project implementation is clean-room.
- A* pathfinding: [demyanovs/pathfinding-js](https://github.com/demyanovs/pathfinding-js) (MIT); the project implementation is clean-room.
- Resonant Weave and Isoline Field Bus are original project designs.

See `docs/THIRD_PARTY_SOURCES.md` for the project-wide attribution policy and internal historical references.

## Project compatibility and validation

- The selected engine and shared density are stored in the project's existing `procedural.settings` object.
- Saved generated paths are preserved when a project contains a retired engine ID. If the user regenerates, retired or unknown IDs use Blue-Noise Mesh.
- Engine changes replace generated `kind: 'procedural'` paths only; other path and object collections remain separate.
- `node --check .js/geometry/procedural-engines.js`, `node --check .js/apps/pcb-editor.js`, and `node .js/geometry/procedural-engines.test.js` pass. Tests cover determinism, output bounds, physical padding, seamless padding independence, density response and the unchanged Nexus baseline.
- A local HTTP desktop smoke test exercised engine selection, Blue-Noise regeneration from the density slider and Nexus's disabled-density state. Project save/reload, mobile/device interaction, route collision quality and visual continuity in a 3×3 seamless preview still need review. The only browser console error was the local test server's missing \`/favicon.ico\`; no generator/editor JavaScript error appeared. Passing normalized-coordinate and determinism assertions does not establish visual quality or continuity.
