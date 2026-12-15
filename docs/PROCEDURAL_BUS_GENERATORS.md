# Procedural Bus Generators

**Last updated: 2026-12-15T13:32:39Z**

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

### Nexus Hybrid (refreshed)

Nexus Hybrid now composes the nine modern standalone engines: Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus. It uses deterministic per-contributor sub-seeds, preserves contributor identity on each route, and responds to the shared density slider with a bounded target route budget. A seeded route-proximity/crossing filter limits excessive overlap while ensuring at least one route from each contributor. The old 48-path digest is historical only; it is no longer the expected output.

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
- `node --check .js/geometry/procedural-engines.js`, `node --check .js/apps/pcb-editor.js`, and `node .js/geometry/procedural-engines.test.js` pass. Tests cover determinism, output bounds, physical padding, seamless padding independence, monotonic density metrics, route crossings, graph-edge weighting, endpoint semantics and the refreshed Nexus composition.
- GitHub Actions run #27 passed the geometry regression tests and the HTTP desktop/mobile plus local-file startup smoke checks. Project save/reload, mobile touch gestures, visual route quality and 3×3 seamless preview still need review. Project save/reload, mobile/device interaction, route collision quality and visual continuity in a 3×3 seamless preview still need review. The only browser console error was the local test server's missing \`/favicon.ico\`; no generator/editor JavaScript error appeared. Passing normalized-coordinate and determinism assertions does not establish visual quality or continuity.

## Next-agent implementation brief

This section captures the next requested work. It is not a claim that the features are implemented. The selector refers to both the **engine selector** and the **node editor's selection/control selectors**; keep those distinct in code and UI.

### Node selection and mode-specific BCI/Bézier controls

The editor has separate object selection, Tap/Square/Lasso region selection, Replace/Add/Subtract operations, and per-node BCI/Bézier control mode. Node IDs are persisted, and selection remains scoped to one vector/ring. The corner helper retains BCI influence distance and P1/P2 transition metadata; active Bevel/Curve/Inverted conversion creates two BCI-origin split nodes. Untouched pairs restore exactly; edited cubic pairs are reduced only when their quadratic candidates and BCI transition endpoints satisfy tolerance. Incompatible edits remain Bézier and are not silently discarded.

Recommended contract:

1. **Selection is identity-based and separate from representation.** Give editable nodes stable IDs. Keep target vector/ring, selected node IDs, selection shape, and selection operation as separate state. Retain the current procedural-path read-only guard. Do not rely on mutable array offsets as identity after split/merge or insertion.
2. **Keep both control models available.** A selected node displays only its active mode's controls. Standard/BCI mode shows the orange influence pin only when the corner has a valid non-collinear angle; Bézier mode shows only its blue tangent handles. Both representations remain stored, and switching modes must preserve inactive data, stable node identity and selection.
3. **Make conversion explicit and bidirectional.** Preserve BCI anchor, corner mode, P1/P2, influence distance/weight, original node ID, and split-pair provenance when producing Bézier nodes. Preserve the editable cubic controls and source BCI snapshot when reversing. Untouched conversions round-trip without drift; any approximation after edits must be measured and surfaced.
4. **Use exact conversion where possible.** For quadratic endpoints P0/P3 and control Q, exact degree elevation to cubic is C1 = P0 + 2/3(Q-P0), C2 = P3 + 2/3(Q-P3). For cubic controls C1/C2, quadratic reconstruction candidates are Q1 = P0 + 3/2(C1-P0) and Q2 = P3 + 3/2(C2-P3). They must agree within tolerance for exact cubic-to-quadratic reduction. If not, calculate a bounded approximation error; if above threshold, retain the cubic and explain why it cannot be represented as one BCI corner.
5. **Convert split corners carefully.** Rejoin a two-node BCI split only when both nodes share the split ID, expected incoming/outgoing roles, adjacency and valid provenance. If the user inserted a node between them or edited controls incompatibly, never silently merge or discard geometry. Offer a lossless restore of the stored source state or a checked approximation.
6. **Prioritize pointer targets consistently.** In screen pixels, test active BCI and Bézier handles before the anchor/segment; keep their hit regions distinct, with deterministic tie-breaking (nearest distance, then explicit active mode). BCI drag changes influence only; tangent drag changes the chosen tangent only. The inactive representation remains intact.
7. **Make edits atomic.** Conversion, reverse conversion and multi-node mode changes each form a single undoable history transaction. Persist stable IDs, alternate representation, conversion provenance, and node mode in project snapshots. Loading older projects initializes absent metadata safely without converting their geometry.

### Refine existing algorithms only

Refine the three retained standalone algorithms—**Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt**—without adding algorithm families. Nexus Hybrid is also approved for update as a deterministic composition of all nine modern engines; its density control is active.

- Tune each existing density mapping to provide meaningfully sparser and denser results across the shared slider, retaining each engine's distinctive topology and composition.
- Define and test a monotonic engine-specific density metric: Blue-Noise sample/route site target and sampling radius; Prim grid resolution and resulting corridor network; Entropy grid resolution plus connected-port occupancy. Do not falsely equate density percentages to equal path counts across engines.
- At sparse, midpoint and dense values, test non-empty output, expected metric progression, determinism, physical margins, seamless continuity and valid path geometry. Also inspect route crossings, disconnected stubs, redundant overlaps, path-count/runtime growth and visual legibility.
- No added engine is authorized by this handoff. New algorithm proposals belong in a separate request.

### Edge weighting, stroke-weight styling and endpoint pads

Add these as separate concepts; do not overload a single "weight" value:

- **Graph edge weight:** a dedicated seeded randomizer assigns costs/probabilities to logical edges and influences which candidate edges survive or are selected. Randomness should be a stable function of project seed, engine ID and stable edge ID, not a shared sequential PRNG whose draw order changes when an unrelated edge is added.
- **Visual stroke weight:** an independent appearance setting controls lighter/thinner, standard, or heavier/thicker traces (with bounded numeric values). Optional seeded per-route/per-edge variation is explicit and repeatable. Keep normalized topology coordinates unchanged. Render/export consume the same style resolver.
- **Endpoint contact pads:** support independently configured logical start/end pads on each open generated route. Offer off, outline circle, filled circle and square styles; allow seeded random selection among an explicit enabled-style set and optional probabilities. Deterministic identity must be based on path and terminal IDs.
- Add pads only at actual logical terminals, not every polyline fragment created by seamless edge splitting. Do not treat junctions or closed-loop seams as terminal ends. Keep these pads separate from cutter-generated pads, component pads and Connector Items; do not place component-terminal behavior in the bus generator.
- Persist density, edge-weight randomization settings, line-weight settings, and endpoint-pad settings in the existing procedural project settings. Density changes route coverage; it must not silently randomize line thickness or pad choice.
- Test that identical seed/settings reproduce edge choices, styles and pads; endpoint toggles and styles affect both ends independently; visual weights stay in range; wrap-split fragments add no terminals; and canvas/PNG exports match.

### Research basis and references

The repository-source review for this handoff covered \`.js/geometry/path-corners.js\`, \`.js/geometry/path-corners.test.js\`, and the node selection/pointer handling in \`.js/apps/pcb-editor.js\`. The conversion equations above follow Bézier degree-elevation/reduction constraints; they imply an exact reverse conversion is not always possible after arbitrary cubic-handle edits. A lossless stored source representation plus a tolerance-checked reverse conversion is safer than mutating nodes in place and hoping to invert the transformation.

Research verified on 2026-12-15: [W3C SVG 2 Paths](https://www.w3.org/TR/SVG2/paths.html) defines quadratic and cubic path segment/control-point semantics; [Farin & Hansford, *The Essentials of CAGD*, Chapter 4](https://farinhansford.com/books/essentials-cagd/slides/chap4.pdf#page=16) derives exact quadratic-to-cubic degree elevation; [Pomax's Primer on Bézier Curves](https://pomax.github.io/BezierInfo-2/) provides practical curve construction and subdivision background. Do not copy upstream implementations.


## 2026-12-15 — Implemented procedural refinement

- Seeded logical edge weights are separate from stroke thickness. They influence Blue-Noise link ranking, Prim frontier selection and Entropy Quilt tile choice.
- Density metrics are exposed per engine: Blue-Noise sample target and sampling radius; Prim grid columns/rows/cells; Entropy grid columns/rows/cells; Nexus density tier and route budget.
- Tests cover deterministic output, normalized bounds, physical padding, seamless padding independence, monotonic sparse/mid/dense metrics, proper crossings for the three refined engines, all nine Nexus contributors, and terminal/junction semantics.
- Stroke scale is light 0.72, standard 1.00, heavy 1.35. Optional deterministic variation multiplies by 0.82–1.18.
- Start and end pads are independent: off, outline circle, filled circle or square. Optional seeded style selection uses a user-enabled style set and probability from 0 to 1. Logical endpoint IDs use stable normalized coordinates. Only true degree-one endpoints receive pads; graph junctions, closed loops and seam-created fragments do not.
- Generated route metadata is copied into project records; the common path renderer draws stroke and pad appearance for viewport and PNG export. Visual parity and saved-project round-trip remain to be verified in a live browser.
