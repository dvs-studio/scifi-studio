# Third-party sources and attribution

This file records research references and vendored agent-skill packs. The application adds no runtime dependency for these algorithms.

## Procedural algorithm references

The selectable generators are clean-room implementations of algorithmic ideas. No source code, tile artwork, or UI was copied into the runtime module, and none of these references is a runtime dependency.

- **Blue-Noise Mesh — Poisson-disk sampling.** Reference: https://github.com/wren-hearn/poisson-disk-sample, MIT License. The engine uses minimum-distance sampling to distribute route seed points, then connects them with deterministic nearest-neighbour links. It does not import the upstream JavaScript library.
- **Prim Maze Circuit — randomized Prim.** Reference: https://github.com/evoluteur/maze-maker, MIT License. The engine uses randomized frontier growth to form a spanning-tree corridor network, then traces its edges as path geometry. It does not import the upstream maze app or code.
- **Entropy Quilt — Wave Function Collapse.** Reference: https://github.com/ianhandy/wave-function-collapse, MIT License. The engine collapses weighted directional-port tile domains and propagates adjacency constraints. It does not import the upstream visualizer or tile art.
- **Delaunay Circuit Mesh — Delaunay triangulation.** Reference: https://github.com/d3/d3-delaunay, ISC License. The project implements the triangulation independently and does not include d3-delaunay.
- **Hilbert Trace Cascade — Hilbert curve indexing.** Reference: https://github.com/w8r/hilbert, Apache-2.0 License. The project implements the integer curve transform independently and does not include the package.
- **Wilson Loop-Erased Circuit — Wilson's loop-erased random-walk maze algorithm.** Algorithm exposition: https://weblog.jamisbuck.org/2011/1/20/maze-generation-wilson-s-algorithm. This is cited as an algorithm description, not as a code/license source; the runtime implementation is original.
- **A-Star Waypoint Bus — A* pathfinding.** Reference: https://github.com/demyanovs/pathfinding-js, MIT License. The project implements a grid search independently and does not include the package.
- **Resonant Weave and Isoline Field Bus.** Original project designs: phase-shifted harmonic lanes and periodic scalar-field contour extraction, respectively.

The shared density setting controls each standalone engine's native sampling, grid resolution, path count, or contour count. The algorithm-specific meaning of density varies; it does not promise equal route counts. Nexus Hybrid retains its prior composition and does not consume density.

## Vector curve conversion research pointers

The next vector-editing handoff is documented in `docs/PROCEDURAL_BUS_GENERATORS.md`. Recommended references for the implementing agent:

- [W3C SVG 2 Paths](https://www.w3.org/TR/SVG2/paths.html) — path segment semantics and cubic command representation.
- [Pomax's Primer on Bézier Curves](https://pomax.github.io/bezierinfo/) — curve construction, degree elevation and reduction.

The conversion equations in the handoff are derived directly from Bézier polynomial equivalence. A quadratic segment can be elevated exactly to cubic form; arbitrary cubic handles generally cannot be reduced exactly to one quadratic/BCI corner. Preserve the editable cubic or report a tolerance-bounded approximation rather than silently discarding geometry. No upstream code is required. Network retrieval was unavailable during the 2026-12-15 documentation session, so the next agent should verify the references and add any sources actually consulted.

## CorelDRAW Boolean and node-type comparison — 2026-12-16

An attempt to retrieve CorelDRAW's official node-type documentation failed because DNS lookup was unavailable. The application therefore does **not** claim to reproduce CorelDRAW's proprietary Boolean or node-conversion algorithm. The current implementation follows the general sharp-versus-smooth node model: Boolean intersections remain Standard/sharp by default, sampled smooth contours receive tangent handles fitted from adjacent segments, and users can explicitly change a node's type. This is a geometric approximation over the existing sampled polygon Boolean engine, not verified CorelDRAW parity. Consult vendor documentation and compare outputs before describing it as equivalent.

The engine's existing/recovered sources are internal reference material, preserved unchanged under backup/:
- backup/assistant-original/Sci-Fi_Designer_Development_01-extracted/shared/line-engine.js — routedField and uniformField concepts.
- backup/github-original/line-generator.js — seeded random walks and wrap splitting.
- backup/github-original/texture-mode.js — chromium trace walk and 45°/90° trace logic only. Texture editor UI, image/PBR logic and glow/chrome rendering remain excluded.

## Vendored agent skills

Two upstream MIT-licensed Agent Skills packs are included under .agents/skills with their original license files and source skill/reference documents:

- https://github.com/RubenGlez/mobile-design — touch, responsive adaptation and accessibility guidance. The source skill is preserved as UPSTREAM_SKILL.md; the repository-specific SKILL.md applies the guidance to this canvas editor.
- https://github.com/linyaosky/svg-skill — accessible SVG authoring and vector-asset guidance. The source skill is preserved as UPSTREAM_SKILL.md; the repository-specific SKILL.md constrains its use to the current Canvas/normalized-vector architecture.

The local project-specific pcb-vector-editing skill lives at .agents/skills/pcb-vector-editing/SKILL.md and contains the application-specific geometry, layer and interaction contracts. Skill files are documentation for coding agents; they are not shipped to end users and add no runtime code.


## Icon/CDN policy for runtime assets

The active PCB editor currently uses native text glyphs for its toolbar controls and does not load an icon font from a CDN. If a future contribution introduces Font Awesome, another icon font, or an open-source icon set, record the exact upstream project identity, version, source URL, license and attribution here and in the root `CONTRIBUTING.md`. Copy the required distributable assets into the repository and reference them locally; do not depend on the upstream CDN at runtime. Do not copy proprietary or unlicensed icon assets.

## Current PCB editor runtime icons — 2026-12-13

The redesigned PCB shelf uses an authored SVG symbol sprite embedded locally in app/pcb-editor.html. The application does not currently request Font Awesome, an external icon-font package, or any icon CDN at runtime. There is therefore no third-party CDN identity/version to list for the current tool icons. If that changes, follow the provenance and vendoring rule above and the root CONTRIBUTING.md.