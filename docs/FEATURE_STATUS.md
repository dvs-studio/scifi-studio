# Feature Status — Sci-Fi Designer Studio

**Last updated: 2026-12-18**

All changes in this pass were committed directly to `main`. Latest code commit: `4d61a4d`. The latest geometry and desktop + Android-style browser tests passed on application commit `4d61a4d`; package build and source archive extraction passed on main commit `36e5221`. Physical Android testing remains outstanding.

## Board vector editing — latest interaction pass

| Capability | Current implementation | Verification |
|---|---|---|
| Workspace selection | Square/Lasso can begin outside the canvas anywhere within the workspace frame and continue into the canvas | Desktop + Android-style browser smoke passed on `4d61a4d` |
| Direct node movement | Tap selects; hold for configurable delay (150–700 ms, default 300 ms), then drag single or selected nodes | Browser test passed on `4d61a4d`; physical Android pending |
| BCI corner pins | Corner test now accepts 45° turns and excludes near-collinear corners | Geometry and browser tests passed on `4d61a4d` |
| Contextual node controls | Standard nodes show BCI modifiers; Bézier nodes show tangent modes and Convert to BCI; modifier buttons remain disabled until Edit Controls is active | Browser test pending |
| Select / Node Edit MRS | Move/Resize/Rotate mode remains within its originating Select or Node Edit workspace | Browser test pending |
| Pan/Zoom controls | Pan, Zoom, zoom-in and zoom-out are compact controls beneath Undo/Redo at approximately 75% button dimensions | Rendered in browser smoke; physical mobile layout check pending |
| Multi-node Smooth | Appears only when multiple nodes are selected; adjusts anchor and tangent/BCI influence data with self-intersection rollback | Geometry/browser smoke passed; physical touch QA pending |
| Reduce | Remains available alongside Smooth | Existing node-reduction regression coverage |
| Boolean curve preservation | Existing contained-ellipse and clipped-curve reconstruction remains in main | Previously passed geometry suite |
| Hole Cutter | No scope expansion | Deferred as requested |

## Automation baseline

## Procedural engines

| Capability | Current state | Verification |
|---|---|---|
| Engine selector | Nine standalone engines plus Nexus Hybrid | Geometry suite and Actions run #27 pass physical, seamless, repeatability, bounds and density assertions |
| Standalone catalogue | Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus | Deterministic output and density response tested |
| Shared controls | Density slider and seed; density maps to each standalone engine's native scale | Local HTTP desktop smoke verified density regeneration; mobile/device checks pending |
| Nexus Hybrid | Density-responsive composition of all nine modern engines; each route retains contributor identity | Geometry suite and Actions run #27 passed |
| Retired engine IDs | Not selectable; retired helper implementations are not used by refreshed Nexus | Unknown/retired IDs fall back to Blue-Noise Mesh; saved paths are retained |
| Project persistence | Density, edge weighting, stroke, pad styles/probability and per-node mode/IDs stored in existing project records | Source inspected; browser save/load round-trip pending |
| Visual quality/seams | Route geometry has sparse/mid/dense crossing tests; artist-led visual quality and 3×3 seam review still required | Automated proper-crossing checks pass; visual review pending |

## Current implementation status: vectors and procedural detail

| Capability | Requested next behavior | Current status |
|---|---|---|
| Node selection | Stable node identity; separate vector/ring scope, Tap/Square/Lasso, and Replace/Add/Subtract; never select procedural read-only paths | Stable node IDs and per-node mode persist; selection still uses vector-scoped indices internally, so full ID-based selection state remains a follow-up |
| BCI + Bézier handles | Only the active node mode is visible: BCI pin in BCI mode (only for valid angles), Bézier tangents in Bézier mode; inactive data remains stored | Source regression passes; live browser/touch QA pending |
| Bidirectional conversion | Exact quadratic-to-cubic elevation; reverse reduction only when control candidates and transition endpoints meet tolerance; preserve source and split provenance | Untouched split round-trip and incompatible-edit refusal tests pass; live interaction QA pending |
| Engine refinement | Refine Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt; update Nexus Hybrid to compose all nine modern engines | Density metrics and deterministic composition checks pass in Actions run #27 |
| Dedicated edge-weight randomizer | Seeded stable graph weights influence Blue-Noise ranking, Prim frontier choice and Entropy tile choice; distinct from appearance | Determinism and bounded-output checks pass in isolated V8 |
| Stroke thickness | Light 0.72 / standard 1.00 / heavy 1.35; optional stable 0.82–1.18 variation; shared viewport/PNG renderer | Source checks and deterministic range tests pass; visual parity pending |
| Endpoint pads | Independent start/end styles, seeded enabled-style selection and 0–1 probability; only degree-one terminals, never junctions or wrap fragments | Endpoint/junction/seam metadata tests pass; visual QA pending |
| Test coverage | Node modes, conversion safety, sparse/dense progression, route crossings, deterministic weights/pads and endpoint semantics | Geometry regression suites and GitHub Actions run #27 pass; browser save/reload and touchscreen QA pending |

Detailed implementation criteria and mathematical notes are in `docs/PROCEDURAL_BUS_GENERATORS.md` and `docs/AGENTIC_HANDOVER.md` §§19.8–19.9.

## Component library

| Capability | Current state | Verification |
|---|---|---|
| IndexedDB persistence | Version 4 stores assets, projects, components, pads, footprints, settings, revisions, history, sync queue and conflicts; requests persistent storage | Syntax checked; real browser migration/persistence pending |
| No automatic expiration | No TTL/expiry policy is applied | Source inspected |
| Portable library file | Create/connect a user-selected `.sfdlib.json` using File System Access API; auto-write after edits and merge again on focus | API source added; browser permission testing pending |
| Import/export | Versioned JSON full-library backup and merge import | Source added; browser download/upload pending |
| Automatic merge | Timestamp/revision-aware merge; dirty-record conflicts are retained for review | Source added; conflict scenarios pending browser/API tests |
| Online sync | Automatically attempts sync on startup and on the browser `online` event when an endpoint has been saved; publishes public records only | Requires a compatible GET/POST JSON server; no hosted server is included |
| Conflict resolution | Gallery UI allows keeping the local or remote snapshot | Source added; interaction pending |
| Recycle bin | Soft-delete preserves previous visibility and revisions | Source added; browser test pending |
| History bin | Permanent removal retains a recoverable component snapshot, artwork icon, pads and footprints | Source added; recovery test pending |
| Community privacy | Local/private data and projects are excluded from public export; explicitly public assets/components are sent | Source added; server replacement semantics required |

## Gallery and board component workflow

| Capability | Current state | Verification |
|---|---|---|
| PNG import and descriptions | Implemented; name, category, tags, description, intended use and publication flag | Source added |
| Component tooltips | Gallery cards and board-canvas hover expose description/usage text | Source added |
| Contact-pad authoring | SVG overlay: tap/click to add and drag to reposition normalized image-relative pads | Source added |
| Contact-pad non-overlap | Same-asset/same-path overlap is rejected; merged-square pads are exempt only with a shared merge-group ID | Collision test passes |
| Pad following transforms | Board rendering transforms pads with the PNG component during translation, scale and rotation | Source added; visual test pending |
| Pad snapping | Component placement/movement aligns the nearest source pad to a target pad; bus and point placement snap directly to the nearest pad when the snap toggle is enabled | Source added; visual/touch test pending |
| Component placement | Gallery queue handoff, board component selector and HTML drag/drop receiver | Source added; cross-window browser test pending |
| Missing-reference worker | Classifies available, recycled, history-recoverable, missing and legacy marker-only components | Simulated worker test passes |
| Missing component UX | Warns with the component name below the board instance and removes missing instances from hit-testing | Source added; visual test pending |
| Vector footprint editor | Editable rectangle/square width, height, origin and label coordinates stored as vector data | Source added; richer arbitrary-curve drawing remains future work |
| Manual bus overlap | Rejects self-crossings and overlaps during Pen commit and while moving paths/nodes; merged-square shared contacts are allowed | Collision helper test passes; browser gesture tests pending |

## Testing package

| Capability | Current state | Verification |
|---|---|---|
| Manual GitHub Action | Separate `workflow_dispatch` package workflow; includes runtime files only | Workflow source added; GitHub Action run pending |
| Artifact retention | Default 7 days; manual input configurable 1–90 days (subject to repository policy) | Workflow source added; artifact upload pending |

## Explicit limitations and next QA

- IndexedDB is persistent by browser request, not guaranteed permanent storage. Users must keep a portable backup.
- Direct connected-file editing depends on browser File System Access API support and user-granted permission. Import/export is the fallback.
- Online synchronisation requires a real server endpoint. Its POST handler must atomically replace the public-library snapshot so unpublishing, hiding and deletion are reflected online. A write endpoint must enforce access control; no login/backend is supplied here.
- The footprint editor currently covers rectangle and square primitives, not arbitrary Bézier footprints.
- The snap system uses nearest available contact pads; typed electrical compatibility is not implemented and the project is an artwork/layout tool, not electrical CAD.
- No real browser/device run has been performed for this milestone. Test HTTP mode, `file://` fallback, IndexedDB upgrade, storage persistence, file permissions, external file merge, online conflict/visibility behaviour, drag-and-drop, touch controls, project save/reload and PNG export before marking runtime behaviour verified.


## Breadboard / PCB base and Hole Cutter — source milestone (2026-12-11)

| Capability | Current state | Verification |
|---|---|---|
| Empty Breadboard document | No pre-drawn shape; full canvas is PCB base when no closed base shapes exist | Source inspected; browser test pending |
| Shape-defined PCB base | Closed vector shapes define the base; remaining canvas is decorative background | Source implemented; browser test pending |
| Central tool menu | Drawing tools moved out of left dock into a horizontally scrollable menu immediately above canvas | HTML/source inspected; responsive visual test pending |
| Shared vector primitives | Rectangle, circle/ellipse and polygon; polygon sides configurable 3–64 | Geometry tests pass for polygon count |
| Pen modes | Board Pen (sharp), Bézier, Bevel Pen and Chamfer use common closed vector data | Source implemented; drawing/handle browser test pending |
| Node edit and corner controls | Explicit Node Edit mode; selected joint handle cycles Sharp, Bevel, Curve and Inverted; Boolean inner rings have ring-index support; move/duplicate preserve all rings | Source implemented; desktop/touch testing pending |
| Base Boolean | Merge, Intersect, Subtract produce editable vector rings | Isolated geometry checks pass for basic overlap and containment cases |
| Hole Cutter layer | Separate rectangle/circle/polygon cutters; own Boolean operations; board-only cutout | Source implemented; design layers are clipped to board and cutter boundaries; browser rendering and layer-isolation test pending |
| Seamless transparency preview | Checker pattern appears inside Hole Cutter cutouts in seamless mode | Source implemented; visual test pending |
| Separate textures | Independent canvas-background and PCB-base image inputs; seamless mode repeats the textures | Source implemented; image selection, save/reload and export test pending |
| Project persistence | Version-5 project snapshot stores board shapes, hole cutters and separate texture data; older root-level arrays accepted | Source inspected; real database round-trip pending |
| Existing Bus Pen / Line Cutter | Bus Pen remains separate; Line Cutter remains procedural-bus-only | Source inspection only; regression test pending |

### Geometry test results

Ten isolated V8 checks pass: overlapping union, intersection and subtraction; contained subtraction returning an outer and inner ring; disjoint intersection; polygon side count; and Bézier flattening before Boolean operations. JavaScript syntax compilation passed for `.js/apps/pcb-editor.js`, `.js/geometry/path-corners.js`, `.js/geometry/vector-geometry.js` and its test file.

### Explicitly unverified

No real browser/device session has been run. Drawing gestures, shape hit testing, node dragging, corner-handle interaction, Boolean selection order, hole transparency rendering, mobile toolbar scrolling, texture persistence, project save/reload and PNG export all require user/browser QA. Current Boolean geometry is intended for simple polygon boundaries; self-intersections, coincident/collinear edges and complex nested multi-ring combinations remain limitations.

## Touch-first UI and pen tools — source milestone (2026-12-12)

| Capability | Current state | Verification |
|---|---|---|
| Layer-aware centre toolbar | Tool buttons are assigned to Board, Hole Cutters, Holes, Procedural, Line Cutters, Hand-drawn Buses, Stamps, Connectors, Scatter, Component Text and Labels | Static mapping check passed |
| Contextual Boolean controls | Board Boolean buttons appear on Board; a separate Merge / Intersect / Subtract set appears on Hole Cutters | Static source check passed |
| Pen subtool strip | Select Point, Edit Handle, Add Point and Delete Point appear below the main toolbar for Board/Bus pen and vector edit contexts | Static markup/source check passed |
| Point selection/editing | Modes route taps to node selection, node dragging, segment insertion or node deletion | Source syntax passed; browser QA pending |
| Topology guard | Closed vectors retain at least 3 nodes; open paths retain at least 2 through Delete Point | Source inspected; browser QA pending |
| Hole Cutter Square | Explicit Square option, default tool shape | Source option check passed |
| Hole Cutter aspect lock | 1:1 lock checkbox for other shapes; Square forces lock; constrained in preview and on release | Source check passed; visual aspect test pending |
| Touch redraw scheduling | Pointer-move redraws coalesced through requestAnimationFrame | Static source check passed |
| Touch preview resolution | 1x during active gesture, 1.25x coarse-pointer idle, 2x desktop cap | Source check passed; device profiling pending |
| Touch target sizing | Larger layer rows, toolbar buttons, pen subtools, corner controls and inspector fields | CSS source check passed |
| Mobile panels | Full-height layer/inspector drawers with Close buttons | CSS/markup source check passed |

**Test results:** PCB editor, path-corners, vector geometry and vector test files pass JavaScript syntax compilation. The existing 10-assertion vector geometry suite passes.

**Not yet verified:** Real browser rendering, phone/tablet touch interactions, toolbar scrolling, layer switching by touch, point editing gestures, square aspect accuracy on different board ratios, and actual mobile frame-rate/latency. Gesture rendering is lower-resolution rather than fully cached; static-layer caching/dirty-region redraw remains the next optimisation if real-device profiling requires it.


## 2026-12-13 — Touch-first selection and navigation (source milestone)

| Capability | Current source state | Verification |
|---|---|---|
| Region selection | Square and Lasso modes; visible drag preview | Source wiring; touch QA pending |
| Selection modes | Replace, Add, Subtract | Source wiring; additive/subtractive touch QA pending |
| Node multi-select | Region selection in Node Edit; multi-node move and resize grip | Source wiring; geometry QA pending |
| Shape multi-select | Highlight, group move, duplicate, delete; two-shape same-layer Boolean selection | Source wiring; Boolean QA pending |
| Node modifiers | Sharp / Bevel / Curve / Inverted contextual strip below tool shelf for a single node | DOM/source wiring; visual QA pending |
| Clear selection | Double-tap outside document bounds | Pointer event wiring; device QA pending |
| Undo / Redo | Independent buttons and keyboard shortcuts; bounded object snapshots | Source wiring; complete edit-history coverage pending |
| Side navigation | Independent left/right collapse and centre-edge reveal handles | CSS/markup/source wiring; layout QA pending |
| Icon assets | No remote icon font introduced; future third-party assets must be vendored | Source/documentation check |

**On hold:** nine-direction canvas resizing; crop-time component rearrangement; component restoration on expansion. Do not mix these with the touch-first fixes. Circuit/bus lines are intended for 3D-model export.

## Touch-first selection and shelf repair — 2026-12-13

| Capability | Current source state | Verification |
|---|---|---|
| Shape tap selection | Select maintains a whole-object set; Replace/Add/Subtract apply per tap | Static wiring; real tap QA pending |
| Node tap selection | Node Edit maintains vertex indices for the active editable vector; Add/Subtract apply per tap | Static wiring; real touch QA pending |
| Confirm node selection | Dedicated Confirm control in additive Node Edit | Source wiring; device QA pending |
| Square/Lasso region selection | Active-layer geometry intersection; compound rings respect inner holes | 14 selection-helper assertions passed; browser QA pending |
| Selection feedback | Region preview, cursor marker, mode tag, selected outlines, vertex highlights and counts | Source wiring; visual/device QA pending |
| Whole-shape vs vertex separation | Select handles shapes; Node Edit handles vertices | Source wiring; browser QA pending |
| Group operations | Multi-shape move/duplicate/delete; two-shape same-layer Boolean; multi-node move/scale | Source wiring; real geometry QA pending |
| Direct shelf actions | Duplicate/Delete are in Selection group and disabled without applicable selection | Markup/source check |
| Contextual tool flyouts | Active tool's flyout is anchored beneath its shelf button; tool quick-settings included | Source wiring; responsive visual QA pending |
| Node corner modifiers | Sharp/Bevel/Curve/Inverted only for a single eligible node in Node Edit flyout | Source wiring; browser QA pending |
| Undo/Redo | Floating bottom-right buttons, disabled state, keyboard shortcuts, bounded transactions | Source checks; full control-history QA pending |
| Canvas navigation | Explicit Pan and Zoom modes; pointer cancel/capture-loss/blur recovery | Source wiring; physical device QA pending |
| Side-panel controls | Side-mounted reveal handles and panel Close buttons removed; mobile uses existing command-bar toggles | Markup/source check |
| Icons | Inline locally stored SVG symbols; no external icon font/CDN | Markup/source check |

**Executed tests:** Selection-set helper assertions: 14 passed. Existing vector geometry assertions: 10 passed. V8 syntax parsing passed for the editor and touched geometry/helper/test modules. Path-corner and procedural test files were syntax-checked but not executed in this harness because they depend on Node's require.

**Not verified:** Real browser rendering, phone/tablet touch input, responsive flyout positioning, exact hit areas, node group scaling, actual Boolean output geometry after this interaction change, texture undo, full undo/redo coverage, component footprint selection with image-loaded assets, and PNG/3D export.

**ON HOLD:** Nine-direction canvas resizing, intelligent component rearrangement during cropping, and restoration after canvas expansion. Do not mix these into the current touch-first repair. Circuit/bus lines are intended for 3D model export; that export is not part of this source milestone.
## Follow-up hardening — 2026-12-13

| Capability | Latest source refinement | Verification |
|---|---|---|
| Marquee preview | Live candidate shape/vertex highlighting, Add/Subtract-aware preview colour and candidate count | Source check; browser visual QA pending |
| Node corner controls | Canvas corner hit handle and Inspector duplicate controls removed; modifiers only in Node Edit flyout for one eligible node | Source check; touch QA pending |
| Add Point | Projects the tap onto the nearest editable segment and inserts at the tapped position | Source check; actual canvas QA pending |
| Object footprints | Hit testing accounts for round/elliptical elements and label text bounds | Source check; visual hit QA pending |
| Tool flyout | Open/closed state persists across selection changes and is repositioned on layout resize | Source check; responsive QA pending |
| Bus Pen continuation | Existing hand-drawn path is reinserted after successful continuation; multi-tap stroke is one history transaction; cancel restores original path | Source check; undo/redo browser QA pending |
| Keyboard Delete | Uses undoable edit transaction | Source check; browser QA pending |

**Selection limitation:** Node selection is scoped to one active vector/ring at a time; cross-vector node selection is not implemented.

These are source-level refinements only. Real browser and physical touchscreen tests remain outstanding.

## 2026-12-13 — Independent surface styling, workspace and vector controls

- Canvas and Board/Breadboard now have independent fill and border colours. The existing Canvas background texture and Board base texture remain separate, and the Board hole cutter reveals the Canvas surface beneath it.
- The workspace defaults to a checkerboard, with independent colour A/colour B and scale controls. Switching to seamless mode hides the workspace checkerboard while retaining the seamless preview and cutout transparency preview.
- Added a ruler visibility toggle with millimetre tick labels.
- Layer and Inspector panel headings are now the collapse controls. Collapsed panels become narrow vertical rails with centred, animated headings; the two panels collapse independently.
- Standardized shelf tool heights. Moved Board Pen, Bézier, Bevel and Chamfer constructor tools alongside Select, Node Edit, Move, Resize, Rotate, Duplicate and Delete. Rectangle, Circle and Polygon remain in the Board shape-selector group.
- Circle/Ellipse primitives now use four cubic Bézier anchor nodes and independent in/out tangent handles instead of a dense polygon ring. Cubic curves are flattened only for polygon Boolean processing.
- Added a Node Reduction modifier with adjustable tolerance. Closed rings use a closed-ring simplification pass; open hand-drawn paths preserve endpoints. Non-default corner modifiers, Bézier-handle nodes and explicit corner-influence nodes are retained.
- Added editable Bézier handle display and dragging. The separate sharp-corner influence handle is only shown for a selected sharp corner and is suppressed on nodes that have Bézier tangent handles.
- Added vector Resize and Rotate shelf tools for selected vector shapes or selected node sets. Transform grips are touch-sized and preserve attached Bézier handles.
- Project format advanced to version 6 to persist ruler and checker scale; surface palette remains part of the appearance snapshot. Older projects receive defaults for the new surface palette.
- Verification: JavaScript syntax parsing passed for the editor and geometry/test modules; vector geometry tests passed (16 assertions), node reduction/Bezier tests passed (8 assertions), and selection-set tests passed (14 assertions). Static checks passed for independent surface controls, checker controls, collapsible panel headings, ruler wiring, toolbar grouping, shape selector placement, transform tool wiring, cubic rendering, corner/Bezier handle separation and texture-channel separation.
- Not tested: live browser rendering, touch-device drag ergonomics, real project save/reload, export appearance, resize/rotate interactions, and seamless mode on a physical device. These require browser/device QA.
- Known scope: Resize/Rotate currently operate on editable vector shapes and selected vector nodes; non-vector component transforms remain controlled through their Inspector fields.


## 2026-12-13 — Node editing and interface settings update

- Implemented an explicit Standard/Bézier node tool-set switch. Manual Standard/Bézier switching is available in the Node Edit flyout. Optional same-vertex double-tap switching is controlled by an Interface Settings checkbox (off by default); movement cancels the gesture.
- Bézier Sharp is the default, non-converting node state. Bézier handles are shown only for selected nodes that have explicitly entered a non-sharp Bézier mode.
- Added four per-node Bézier mode choices: Sharp, Angled, Symmetry + Distance, and Symmetry Line. Explicit activation creates initial tangent handles and records corner-pin distance, BCI weight, and prior corner mode metadata.
- Moved Node Reduction controls from object inspector sections into the Node Edit flyout.
- Board Constructor now displays point markers during path creation. Bevel Pen creates straight/sharp polyline nodes; Chamfer remains the separate chamfered-corner tool.
- Sharp-corner influence control is directed into the interior angle sector.
- Added Interface Settings dialog with independent overall UI, button, text, and border-weight scales. Settings persist in localStorage. Border weight is a multiplier: 0 removes borders, 1 preserves the current base weight, and values above 1 increase it.
- Ruler is enabled by default. Its only toggle is in Interface Settings; a separate horizontal ruler strip renders underneath the workspace.
- Theme selection is deliberately deferred; the dialog reserves a note for future theme controls.
- Verification so far: JavaScript parses in V8; HTML div tags are balanced; source checks confirm the settings dialog, ruler placements, node mode controls, and Node Reduction placement. No live browser or touchscreen testing has been performed.
- Follow-up work still required: verify the tap-vs-drag interaction on device, confirm Bézier handle hit-testing and symmetry while dragging, finish exact corner/BCI conversion and reverse conversion with shape preservation, and validate scaling/layout across desktop and mobile.


## 2026-12-13 — Approved vector-node, BCI and workspace interface correction
| Capability | Current source state | Verification |
|---|---|---|
| Collapsed Layer/Inspector buttons | Matching checker-visible expansion buttons; ~80%-opaque theme gradient fading to checkerboard; static theme-coloured box shadow; only label text blinks | CSS/markup source checks; visual browser QA pending |
| Panel transitions | Grid width, panel content opacity/translation and header orientation transition on collapse and reveal | CSS source check; browser visual QA pending |
| Workspace ruler | Separate horizontal ruler canvas below workspace; visibility only from Interface Settings | DOM/source checks; visual alignment QA pending |
| Optional node gesture | Manual Standard/Bézier flyout selector always available; double-tap same vertex only when enabled in settings, default off | Pointer/settings source checks; touchscreen QA pending |
| Standard BCI pin | One logical Standard node stores extended distance and influence weight; same geometry helper drives display and hit-test | Helper assertions; touch interaction pending |
| BCI conversion | Explicit conversion above default distance creates two individual BCI Bézier nodes; default-distance conversion keeps one node | Helper assertions; canvas conversion QA pending |
| BCI metadata persistence | Board creation, project load, geometry copy and reduction preserve BCI/Bezier fields; split nodes protected | Source checks and helper regression |
| Circle/Ellipse | Exactly four cubic nodes; axis-aligned tangents; X/Y handle distances derive independently from bounding radii | Vector geometry suite 15/15 |
| Geometry/helper verification | BCI pin/split, normal conversion, acute/obtuse/straight pins, circle/ellipse and Node Reduction | Five additional checks passed |


## 2026-12-14 — temporary desktop mouse and workspace ruler correction

- Canvas input remains on the shared Pointer Events pipeline for mouse, pen and touch. Desktop mouse behaviour now has explicit hover cursor feedback, primary-button-only editing, middle-button/Space panning, and cursor-anchored wheel zoom. Canvas context menus are suppressed so right-click does not interrupt drawing gestures.
- Replaced the single bottom ruler with a four-sided workspace ruler frame: top and bottom horizontal scales, left and right vertical scales, surrounding the central canvas between the Layer and Inspector docks and below the tool shelf/above the footer.
- Interface Settings now presents an explicit visible checkbox labelled “Show workspace rulers”. It controls all four rulers together through the existing ruler preference.
- Rulers measure the central workspace, not the board boundary. Panel collapse/expand changes the central grid width, so the ruler frame follows the available workspace.
- This is a temporary desktop-input pass, not a replacement of touch interactions. Live browser and physical mouse/touch QA remain outstanding.


## 2026-12-14 — PCB editor startup repair

- Root cause: the four-sided ruler change accidentally replaced the code between `drawRulers()` and `setNavigationMode()`. This removed `scheduleRender()`, resize/observer wiring, and the complete `renderToolOptions()` function, while leaving a dangling `else if` after `drawRulers()`. The JavaScript parser therefore rejected the editor bundle before any controls could initialize.
- Restored the missing helper and tool-options section from the immediately preceding known-good revision, while retaining the current four-sided ruler renderer and mouse/pointer input changes.
- Corrected two malformed collapsed-panel CSS selectors in the editor HTML.
- Verification: `new Function(editorSource)` syntax parse passed; static checks confirm `renderToolOptions`, `scheduleRender`, resize handling, four-sided ruler rendering, pointer input, mouse-wheel handling, and the ruler settings control are present.
- Not verified: no live browser session or physical mouse/touch QA was available in this repair pass. Do not mark runtime responsiveness as browser-tested until opened and exercised in a browser.


## Workspace rulers and interface startup — 2026-12-14

| Capability | Current state | Verification |
|---|---|---|
| Infinite workspace scale | Four rulers display visible coordinates beyond document boundaries, including negative values, using current zoom/pan | Source/static checks; browser visual QA pending |
| Adaptive ruler intervals | 1/2/5 × powers-of-ten major intervals with intermediate ticks | Source inspection; zoom-level visual QA pending |
| Canvas/workspace colour coding | Brighter ticks/labels inside the finite document canvas; subdued marks in surrounding workspace | Source inspection; contrast/accessibility visual QA pending |
| SI ruler units | µm, mm, cm and m; mm default; display conversion only, stored geometry remains mm | Settings wiring/source checks; browser preference persistence pending |
| Tool flyout startup | Contextual sub-tool flyout starts collapsed; neutral Select remains active | Static state/markup checks; browser interaction pending |


## BCI conversion and add-point feedback — 2026-12-14

| Capability | Current state | Verification |
|---|---|---|
| Active BCI-to-Bézier conversion | Bevel/Curve/Inverted corners split into two independent Bézier BCI nodes at transition boundaries, including default influence distance | Isolated conversion assertions; browser geometry QA pending |
| Default sharp conversion | No-effect/default-distance corner remains one zero-distance Bézier anchor | Isolated conversion assertion |
| Independent BCI handles | BCI controls remain separate from tangent handles and are accessible on active-effect/split nodes | Static render/hit-test checks; browser interaction pending |
| Add Point edge feedback | Target edge highlighted separately from insertion marker; both new segments remain highlighted after insertion | Static integration checks; browser/touch QA pending |


## BCI transition fidelity — 2026-12-14

| Capability | Current state | Verification |
|---|---|---|
| Default no-effect Bézier conversion | Remains one anchor with zero-length incoming/outgoing handles | Isolated geometry assertion |
| Active effect split positions | Two nodes are placed at the shared corner renderer's actual P1/P2 transition boundaries | Isolated geometry assertion |
| Curve / Inverted preservation | Converted to equivalent cubic controls; Bevel remains linear | Isolated geometry assertions |
| Independent split-node BCI data | Each split node retains its own BCI identity/metadata and can be selected independently | Isolated geometry assertion; browser interaction pending |


## BCI/Bézier control separation and selector icon pass — 2026-12-14

| Capability | Current implementation | Verification / remaining QA |
|---|---|---|
| BCI/Bézier control visibility | Current source shows only the selected node's active control mode; inactive representation remains stored and can be restored safely | Geometry regression and Actions #27 pass; live browser/touch QA pending |
| Symmetry activation | Both symmetry modes initialize mirrored non-zero handles; equal-distance symmetry constrains lengths, symmetry-line mode allows independent lengths. | Isolated geometry assertions; rendered curvature QA pending |
| Bézier mode selector | Sharp remains labelled; Angled and both symmetry modes use icon-only buttons with hover titles and accessible names. | Markup/source checks; visual tooltip QA pending |
| Multi-selection selectors | Tap/Square/Lasso and Replace/Add/Subtract use icon + text controls. Point and node selectors also receive icons. | Static markup checks; touch target QA pending |
| Edge drag curvature | Select-and-drag edge to create curvature is not implemented in this pass. | Pending |


## Mixed BCI / Bézier regression repair — 2026-12-14

| Capability | Current state | Verification |
|---|---|---|
| Per-node control visibility | BCI influence handles remain available on unconverted nodes while converted nodes expose Bézier handles in the same vector | Source regression checks pass; browser/touch QA pending |
| Per-node pointer hit testing | BCI and Bézier handles are hit-tested according to the individual node's active mode | Source regression checks pass; browser/touch QA pending |
| Mixed geometry evaluation | BCI corner transitions and Bézier cubic segments coexist in one ring; one Bézier node no longer bypasses all other BCI corners | Isolated geometry regression passes |
| Neighbour BCI stability | Converted BCI nodes retain `bciOrigin` support coordinates so adjacent BCI influence direction and position remain stable | Before/after geometry assertions pass |
| Transform metadata | Translation, resize, rotation and multi-node scaling preserve transformed `bciOrigin` data | Source checks pass; interactive transform QA pending |

**Limitations:** No live browser, mouse, or touchscreen session was run. Full project load/save, undo/redo, and interactive mixed-node editing still require runtime QA.


## 2026-12-15 — Startup/freezing investigation

| Check | Result |
|---|---|
| JavaScript syntax for editor and geometry helpers | Passed |
| Default procedural pattern generation | 13 paths / 192 nodes generated in an isolated run in approximately 1 ms |
| HTTP browser startup at 1365×768 | Passed; no page/console errors; canvas painted |
| HTTP browser startup at 390×844 | Passed; no page/console errors; canvas painted |
| Local-file startup | Passed in browser smoke workflow |
| User's exact browser profile / stored database | Not reproduced or inspected |

**Current assessment:** No clean-profile HTTP startup failure was reproduced. The browser test runner itself initially failed because the default Ubuntu 26.04 image was unsupported by the pinned Playwright version; switching the job to Ubuntu 24.04 resolved the test-environment issue. Keep the reported freeze open until file mode and affected-device/profile reproduction are verified.


Clean-profile browser smoke: passed in Chromium for HTTP desktop, HTTP mobile and local-file mode. No uncaught page errors or console errors; the canvas had valid dimensions and a painted centre pixel.


## Canvas startup freeze hardening — 2026-12-15

| Area | Change | Verification |
|---|---|---|
| First paint ordering | Paint the board canvas before default procedural generation | Source check passed; browser workflow pending |
| Backing memory | Limit viewport canvas to six megapixels using an effective DPR | Source check passed; browser workflow pending |
| Renderer failure handling | Reacquire 2D context, catch drawing errors, reset and paint a fallback surface, and expose render state/error diagnostics | Source check passed; browser workflow pending |
| Offscreen procedural context | Fall back to direct procedural path drawing if offscreen 2D context is unavailable | Source check passed; browser workflow pending |
| Browser smoke | Wait for renderer ready/error state, check painted pixel and pixel budget in HTTP desktop/mobile and file mode | GitHub Actions run #5 passed; corrected-timeout rerun #6 pending |

**Open limitation:** This does not yet reproduce the user's existing browser storage/profile or any large saved project. A clean-profile smoke test cannot establish that project data is healthy.

### Vector node safety clarification (2026-12-15)
- Mode-specific handle visibility is the approved behaviour: BCI pin only in BCI mode and only for a valid non-collinear corner; Bézier tangents only in Bézier mode.
- Conservative restoration of untouched BCI split pairs and self-intersection guards are in source. Automated and live browser verification are pending.


## 2026-12-15 — Updated implementation status

- Per-node `controlMode` and stable `nodeId` are persisted; BCI/Standard and Bézier handles are mutually exclusive in the viewport. The BCI pin is omitted for collinear/degenerate corners.
- Untouched split BCI/Bézier pairs restore without drift. Edited cubic pairs are reduced only when exact quadratic candidates agree within 0.0005 normalized units and the reconstructed BCI frame matches the current transition endpoints; incompatible cubic edits are retained.
- Handle and BCI influence drags reject newly introduced proper self-crossings using adaptive flattening. This is a conservative interactive guard, not a certified robust-geometry proof for every tangency or overlap.
- Nexus Hybrid composes all nine modern engines and uses density. Graph-edge weighting, independent stroke appearance, seeded endpoint style selection and probability are implemented in source.
- Source-level geometry checks pass; Actions run #27 is in progress. Browser/device QA, saved-project round-trip and actual PNG appearance parity remain outstanding.


## 2026-12-18 — BCI angle, influence symmetry and offline cache refinement

- User clarified the BCI influence-pin visibility rule: use the signed angle between the two outward edge vectors. Show the pin on the corresponding side from 0° through the configurable threshold (100° default), or on the opposite side from 360° minus that threshold through 360°. Angles between those ranges do not expose the pin.
- Added a persisted Interface Settings numeric threshold (1°–179°, default 100°). BCI modifier trigger buttons remain present but disabled until Edit Controls is active; Bézier controls retain the same edit gating.
- Corrected BCI pin geometry so the displayed handle sits at the midpoint implied by equal-distance start/end offsets. Dragging the radial handle now converts its radius back into the shared edge influence distance, preventing a slanted or uneven bevel/curve caused by mixing radial and along-edge distances.
- Added a short animated fade/slide label in the Node Edit flyout that switches between “Edit Node” and “Edit handle” according to the active subtool.
- Added a root-scoped service worker with runtime GET caching, network-first refresh when connected, offline cache fallback, and shell/editor precache. This preserves fetched app resources between wake/reload until browser site data/cache is cleared. IndexedDB/localStorage project data remains separate from the service-worker cache.
- Automated geometry, browser, offline reload and physical Android testing are not yet verified in this documentation entry; do not claim device-level validation until performed.


## Verification update — 2026-12-18

- Geometry regression initially caught an initialization-order defect in the new radial-handle calculation (the derived handle radius was calculated before the edge influence distance). The calculation order was corrected and a regression assertion was added.
- GitHub Actions browser smoke run #100 passed on the corrected BCI geometry; run #101 also passed the full geometry regression and desktop/mobile browser startup checks.
- Package workflow was updated to include `service-worker.js`, `manifest.webmanifest`, and `studio-icon.svg`; the generated runtime archive was inspected and confirmed to contain all three PWA resources.
- Package run #84 succeeded and produced artifact `17196822273` from main commit `9009022`. A follow-up cache-version bump is on main at `70de19a`; its package run is pending at the time of this note.
- The service worker uses network-first refresh with cached fallback, so resources update when connectivity is available and remain available offline after they have been fetched. Browser cache/site-data clearing removes this offline copy; saved projects in IndexedDB/localStorage are a separate store.
- Physical Android testing remains outstanding. The automated mobile viewport run is not a physical-device test.


| Canvas default contrast | Darker default canvas (`#111b1d`) while retaining normal PCB board colour and saved custom appearance values | Source change committed 2026-12-19; automated/browser checks pending |
| Bézier handle-only drag | Larger 23px handle grab radius; anchor coordinates preserved during handle movement; symmetric paired-handle modes retained | Source change committed 2026-12-19; automated/browser checks pending |


| Undo/Redo + Pan/Zoom layout | Separate non-overlapping touch lanes; history controls reduced to about 75% size; safe-area and short-landscape handling | Desktop + mobile browser layout check passed in Actions run #129 |
| BCI corner pin visibility | Board/hole vector objects no longer suppressed by an internal-kind mismatch; threshold still governs pin visibility only | Desktop + mobile BCI pin threshold check passed in Actions run #129 |
| Manual BCI Corner Pin slider | Always available for selected BCI nodes regardless of automatic pin threshold; updates influence distance | Desktop + mobile BCI slider check passed in Actions run #129 |
| Magnetic Bézier handles | 28px scaled hit radius; anchor stays fixed; symmetric counterpart handled safely | Desktop + mobile Bézier anchor-stability check passed in Actions run #129 |
| Workspace-origin Square/Lasso | Workspace capture-phase pointer handling starts selections outside canvas | Square + Lasso workspace-origin selection passed in Actions run #129 |
| Bézier-to-BCI conversion | Modal subdivision count default 1; arc-length sampled subdivisions for affected curves and multi-node selections | Geometry + desktop/mobile conversion dialogue and subdivision check passed in Actions run #129 |
