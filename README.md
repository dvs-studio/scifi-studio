# Sci-Fi Designer Studio

A new, local-first browser-based PCB artwork and board-layout studio for two related workflows: bounded physical-board composition and genuinely seamless circuit-surface design.

## Product direction

Sci-Fi Designer Studio is a local-first browser-based visual design studio for PCB-inspired artwork, physical substrate composition and seamless mechanical/circuit-surface texturing. It is designed primarily for artists and visual designers, with predictable geometry and clear controls that are useful to technically minded users as well.

The Procedural Bus tool has nine deterministic standalone engines: Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus. One shared 1–100 density slider and a seed control work across the standalone engines; each algorithm translates density into its own sampling or layout scale. Nexus Hybrid is a density-responsive composition of all nine modern engines. The Procedural inspector also exposes deterministic graph-edge weighting, separate trace thickness/variation, and independently configurable logical start/end pads. Retired engine IDs fall back to Blue-Noise Mesh for regeneration; saved paths are retained. The selector replaces generated bus artwork without replacing hand-drawn paths or other design objects. See [Procedural bus generators](docs/PROCEDURAL_BUS_GENERATORS.md) for algorithm notes, sources, limitations, and the next-agent handoff for reversible BCI/Bézier editing and procedural route weights/pads.

The refreshed engine family passes deterministic, coordinate-bound, density, route-crossing, edge-weight, endpoint and Nexus-contributor regression checks. GitHub Actions run #27 passed the geometry suites and the desktop/mobile/local-file startup smoke test. Physical touchscreen interaction, visual route quality, project save/reload and actual PNG appearance parity remain outstanding. Its generated paths are decorative artwork, not validated electrical routing: the app does not currently provide DRC, netlist validation, circuit simulation or manufacturing checks.

The Board / Breadboard layer is an empty vector document: with no closed base shapes, the full canvas is the PCB; once closed shapes exist, they define the PCB and the remaining canvas becomes a separate decorative background. The centred tool menu above the canvas contains the Board Pen, Bézier, Bevel, Chamfer, Rectangle, Circle, Polygon and Merge / Intersect / Subtract tools. A separate Hole Cutter Boolean layer cuts only the board base; the existing Line Cutter remains procedural-bus-only. Canvas-background and PCB-base textures are independent, and seamless Hole Cutter cutouts show a checker transparency preview.

The current UI pass is touchscreen-first: the centre toolbar filters tools by the selected layer, and a secondary Pen strip exposes Select Point, Edit Handle, Add Point and Delete Point. Node Edit stores Standard/Bézier identity per node, so mixed paths remain supported; only the selected node's active control is shown, and the Standard BCI pin is limited to interior angles below 100°. Pointer input uses the actual canvas backing-store scale, including high-DPI and pixel-budget-capped views. Hole Cutters have their own Merge / Intersect / Subtract actions, an explicit Square shape and a 1:1 aspect-lock option. Pointer-move redraws are coalesced through animation frames and gesture previews use reduced resolution. Simulated Chromium mouse/touch input was exercised; real physical-device QA remains outstanding.

The separate Seamless Image Editor is already built as a standalone web app. Its integration into Sci-Fi Designer Studio is deferred; do not rebuild or merge its editor engine here. Blender-created animated path curves are also deferred until the current editor, vector interaction, procedural geometry and Boolean workflows are stable.

Earlier source versions are preserved under backup/ for algorithm and compatibility reference only. Do not transplant their page markup, styles, or controllers into the active application.

## Active project layout

- `index.html`, `logo.svg` — root host and brand mark.
- `header.html` — shared header and embedded general UI CSS.
- `footer.html` — shared footer.
- `.js/` — app loader, shared database/bridge, and application modules.
- `app/` — replaceable application body documents.
- `gallery/style.css` — gallery-specific styles.
- `contents/` — PNG assets and portable database/catalogue data.
- `backup/` — preserved historical source versions; reference only.

HTTP/hosted mode loads the selected app into the shared body mount. Strict `file://` mode uses a local document/frame fallback because browser security does not guarantee local-file fetch access.

## Read before contributing

1. [Agent handover](docs/AGENTIC_HANDOVER.md) — authoritative requirements, architecture, constraints, and agent rules.
2. [Implementation plan](docs/IMPLEMENTATION.md) — full feature specification, roadmap, acceptance criteria, and verified status.
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md) — dated user decisions and repository actions.
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md) — historical source comparisons.
5. [Documentation index](docs/README.md).


## Component library and persistence

The shared component gallery stores PNG assets, normalized contact pads, vector footprints, descriptions, tags and component definitions in IndexedDB (schema version 4). It requests persistent browser storage where supported and does not apply an automatic expiration period. Browser storage can still be cleared by a user or browser policy, so the Gallery also supports full library export/import.

On supported browsers, users can create or connect a `.sfdlib.json` file in a chosen folder. Gallery edits are written back to that file and the file is checked for external edits when the app regains focus. If the File System Access API is unavailable, the portable export/import flow remains available.

Personal and public libraries are separate: only explicitly published components are included in the online sync payload. Online sync is client-side and requires a compatible GET/POST JSON API endpoint; this repository does not include or provision a hosted community-library backend. See [Library sync protocol](docs/LIBRARY_SYNC_PROTOCOL.md) before configuring an endpoint.

The gallery includes recoverable recycle/history views, component descriptions and tooltips, image-relative contact-pad editing, and a first vector footprint editor for rectangles/squares with dimensions and label coordinates. The PCB editor can place gallery PNGs, accept component drag-and-drop, render and transform contact pads with their artwork, align the closest source/target contact-pad pair during component placement and movement, snap bus/point placements directly to pads, and report unavailable component references using a WebWorker with a fallback. Manual bus paths are checked for self-crossing and overlap with other manual paths; intentional merged-square shared contacts are the explicit exception.

## Verification

V8 syntax parsing passed for the PCB editor and touched selection/vector helper modules. The new selection-set helper passed 14 assertions (tap Add/Subtract, unique shape/node sets, region intersection and compound-hole containment). The existing vector geometry suite passed 10 assertions for Boolean overlap/containment, disjoint intersection, polygon side count and Bézier flattening. The earlier procedural-engine, contact-pad/path-collision and simulated component-worker checks also passed. Path-corner and procedural test files were syntax-checked but not executed in this JavaScript harness because they require Node's require. These are source-level checks, not browser/device tests. Responsive shelf rendering, real tap/gesture behaviour, node group scaling, complete undo/redo, texture persistence, project round-trip, PNG/3D output and actual export still require browser/device testing.


## Touch-first PCB editing

The PCB editor now has grouped, layer-aware SVG tools, active-tool flyouts, separate shape and vertex selection, tap-by-tap Replace/Add/Subtract, visible Lasso/Square previews, direct Duplicate/Delete actions, floating Undo/Redo, and explicit Pan/Zoom navigation. The current icons are authored inline SVG; no remote icon font or CDN is loaded. See the latest sections in the handover and feature-status documents for limits and acceptance tests.


### Final interaction refinements

Square/Lasso now highlight candidate shapes or vertices live and show the number that will be changed. Point insertion places the new vertex at the tapped segment location. Corner modifiers are only in the Node Edit flyout; legacy canvas corner handles and duplicate Inspector point/modifier actions have been removed. Continued Bus Pen strokes are atomic undoable edits. Vertex multi-selection is scoped to one vector/ring at a time. These refinements are source-checked but still need real browser and touchscreen testing.


## Independent surfaces and vector editing

The PCB editor now keeps the workspace checkerboard, document Canvas and PCB Board/Breadboard visually independent. Canvas and Board have separate fill colours, border colours and texture channels. The checkerboard has two colour controls and a scale setting; seamless mode hides the workspace checkerboard. A millimetre ruler can be toggled on/off. Layer and Inspector panels collapse independently from their headings into centred vertical rails.

The editing shelf groups Select, Node Edit, Move, Resize, Rotate, Duplicate, Delete and Board Constructor tools together; Rectangle, Circle and Polygon remain in the Board shape selector group. Circles and ellipses use four cubic Bézier anchors with editable tangent handles. Boolean operations flatten curves to sampled segments, then re-fit handles on smooth output contours while leaving sharp intersections Standard. This is sampled-curve reconstruction, not an exact CorelDRAW Boolean implementation. A tolerance-based Node Reduction modifier is available for closed shapes and open paths. The BCI pin is separate from Bézier handles and appears only on a selected Standard node with an interior angle below 100°.

Latest verification: isolated path-corner and vector-geometry suites pass, including the 100° boundary, per-node mode toggling, sharp Boolean output, and smooth Boolean handle reconstruction. Chromium browser interaction checks exercised mouse drawing, touch vertex selection, node type toggling, mouse node dragging and touch handle dragging at a backing scale of 2× while devicePixelRatio was 4. Browser canvas rendering remained ready without application errors. Physical-device input, save/reload and export remain unverified.
