# Sci-Fi Designer Studio — Product Specification & Implementation Plan

**Last updated: 2026-12-20**
**Status:** Board-layer interaction pass underway on `main`: intelligent combined Select / Edit, unbounded lasso/rectangle workspace selection, selected-only BCI-to-Bézier conversion, zero-length angled handles, zero initial BCI influence with configurable visual pin offset, and configurable inactivity-based edge deselection. Browser/Android regression testing remains pending. Square/Lasso selection can start anywhere in the workspace outside the canvas. Node Edit now supports delayed hold-to-drag for a single or selected group of nodes, with a configurable 150–700 ms delay (300 ms default); the explicit Edit Controls subtool gates BCI and Bézier modifier controls, and BCI/Bezier controls are shown according to the selected node representation. BCI corner eligibility now supports 45-degree corners while excluding near-collinear points. Select and Node Edit each retain their own contextual Move/Resize/Rotate mode instead of switching to the global MRS tool. Pan, Zoom and manual zoom controls are compactly placed below Undo/Redo. Multi-node Smooth is available beside Reduce and preserves control-mode metadata with self-intersection rollback. Geometry regressions and the updated desktop + Android-style browser smoke passed on application commit `4d61a4d`; package build and source archive extraction passed on documentation-updated main commit `36e5221`. Physical Android testing remains outstanding. Physical Android testing remains outstanding.
**Repository:** dvs-studio/scifi-studio

## 1. Product definition

Build a new, local-first browser application for PCB-inspired artwork, physical board composition, and seamless circuit-surface design. The product must be authored independently. Historical source versions are reference material for capabilities and compatibility, not code to transplant into the active application.

This is a visual design tool. Do not claim electrical simulation, electrical rule checking, or manufacturing validation unless separately delivered and verified.

Two workflows share core geometry:
- Physical board: bounded design with configurable inner padding.
- Seamless canvas: genuinely tileable design using toroidal wrap-around, without physical-board padding or mirrored edges.

The standalone Seamless Image Editor is already built as a separate web app. Its standalone engine is crossed off this repository's active implementation list; integration is deferred to a later phase. Do not rebuild it or merge its editor engine into the PCB geometry engine.

## 2. User-requested workspace

### Landscape/tablet workspace
- Persistent shared header and navigation.
- Context-sensitive top tool shelf.
- Large central editor/canvas.
- Left layer dock with visibility, selection, ordering, and layer operations.
- Right collapsible inspector for selected tool/object/group/layer.
- Compact bottom-left configurator for frequently used settings.
- Shared asset gallery and lightbox.
- Context menus on right-click and equivalent long-press on touch.
- Grouping and independent pan/zoom locks where appropriate.

### Portrait/mobile workspace
Reflow the same functional workspace for a narrow screen. Use a compact/accordion-style panel arrangement so the canvas remains usable and panels do not permanently occupy the viewport. Preserve access to tools, layers, and inspector settings; do not simply hide essential controls. Mouse and touch actions should have equivalent outcomes.

### Contextual configuration
Organize relevant settings under Geometry, Appearance, Behaviour, and Advanced. Show quick options first and the full inspector on demand. Settings must apply to the active tool/object/group/layer and must not fill the layer list with unrelated controls.

## 3. Board modes and boundaries

The Board layer owns the physical/seamless mode.

| Behaviour | Physical board | Seamless canvas |
|---|---|---|
| Boundary | Configurable board outline | Canvas edge wraps |
| Inner padding | Configurable and enforced | Not applied |
| Edge crossing | Clip/respect board | Continue at opposite edge |
| Preview | Board composition | Optional 3×3 tile |
| Holes | Cut through board/background | Cut through seamless background |
| Topology | Bounded geometry | Toroidal geometry |

Seamless means continuous across both opposing edges and corners. Do not implement it as mirroring or merely placing clipped fragments. Geometry must be split/rejoined or represented with periodic coordinates so the 3×3 preview has no seams.

## 4. Shared procedural geometry engine

Create one deterministic geometry core for procedural buses across both modes.

Required capabilities:
- Straight, curved, branching, and repeating-contour patterns.
- Seeded/deterministic generation.
- Configurable width, spacing, density, margins and pattern controls as appropriate.
- Offset/companion contours that remain valid around bends.
- Explicit branch/junction modelling.
- Seam splitting/rejoining and toroidal neighbour awareness.
- Collision/intersection checks that reject accidental overlaps while allowing intentional junctions.
- Board boundary and inner-padding enforcement in physical mode.
- No physical padding in seamless mode.

Quality target: composed circuit-like routes, not random tangled “noodle” paths. Identical seed and settings must yield identical output. Geometry services must be shared; separate generators must not drift into incompatible rules.

## 5. Hand-drawn buses and handles

Procedural and hand-drawn buses use separate workflows over shared path/geometry primitives.

- Hand-drawn route creation and editing must not trigger procedural regeneration.
- Replace visible Bezier anchors/tangents with draggable handles designed for mouse and touch.
- Each handle has Curve, Inverted, and Bevel modes.
- Support selection, dragging, insertion/removal of points, path width and appearance settings.
- Ensure mode changes alter actual path geometry, not only labels in the inspector.

## 6. Requested layer model

User-facing visual order:
1. Board
2. Holes
3. Procedural buses
4. Line cutter
5. Hand-drawn bus
6. Line stamps
7. Connector items
8. Scatter
9. Component text
10. Manual labels

Keep this visual order separate from internal dependency/processing order. Visibility controls must map to actual render collections. Layer selection, grouping, locking, and contextual settings should not break object-level editing.

## 7. Line cutters and line stamps

### Line cutters
- Editable shape modifiers that cut procedural buses only.
- Never affect hand-drawn buses or unrelated layers.
- Preserve original procedural paths and cutter data.
- Support direct manipulation and resize.
- Apply identically in preview and final resolved export.
- Support correct seamless wrap behaviour.
- A raster mask can be used temporarily for preview, but it is not acceptance of the final Boolean geometry requirement.

### Line stamps
- Reusable geometric shapes positioned/associated with buses.
- Editable shape, size, placement, and orientation.
- Resolve into the intended bus geometry during save/export, rather than being a disconnected decorative overlay.

## 8. Appearance system

### Bus-only gradient editor
An optional CorelDRAW-style editor with:
- Add/remove stops.
- Per-stop colour and position.
- Gradient angle.
- Gradient shifting/offset.
- Consistent application to bus lines.
- Ability to disable gradient for export.

The editor applies to bus lines only.

### Separate effects and textures
- Embossing is distinct from glow; neither may be substituted for the other.
- Independent seamless texture input for board/background.
- Separate independent seamless texture input for bus lines.
- Seamless texture inputs must tile correctly.
- The initial PNG output must render gradient, embossing, glow (if enabled), and texture settings as selected. No inert appearance controls.

## 9. Components and connectivity model

### Shared PNG gallery
- PNG component assets live under contents/ and are catalogued in the shared database.
- Gallery supports categories, search, tags, descriptions, preview/lightbox, metadata editing, and asset selection.
- Soft-delete/archive and restore; protect assets referenced by projects.

### Contact pads
- Multiple individually named contact-pad definitions per component.
- Normalized x/y coordinates relative to the PNG dimensions.
- Optional pad shape, dimensions, and type.
- Contact points follow component translation, rotation, and scale.
- Contact points act as snap targets.

### Connector Items
- Independent terminal objects, not whole component footprints.
- Physical pad and logical terminal remain distinct data concepts even if spatially coincident.
- Support relationships/snapping between component pads and logical terminals.

### Footprints
- Generate an editable footprint boundary from the component's pad arrangement.
- Link it to the component asset identity and component text/name.
- Update derived geometry when pad definitions change without silently discarding intentional user edits.

## 10. Scatter

- Scatter points/groups are independent editable entities.
- Each has its own seed and settings.
- Regenerating one must not perturb other scatter objects.
- Respect board padding in physical mode and toroidal wrapping in seamless mode.

## 11. Shared database and runtime

One database serves the shell, editor, and gallery. Versioned records include assets, tags, named pads, footprint metadata, projects, settings, and soft-delete state. Asset records reference stable paths under contents/.

Use IndexedDB where available, guarded fallback where supported, and portable JSON export/import. Strict file:// storage behaviour varies by browser; do not guarantee persistence without testing. HTTP/hosted mode fetches the selected app document and replaces the app body mount. Strict file:// mode uses a local document/frame fallback because fetch restrictions differ. Keep one shared database API and use the existing bridge for isolated app frames.

Active directory contract:
- Root: index.html, logo.svg, header.html, footer.html.
- header.html contains shared general UI CSS.
- .js/ contains runtime, database/bridge, and controllers.
- app/ contains replaceable app body documents.
- gallery/style.css contains gallery-specific CSS.
- contents/ contains PNG assets and portable database data.
- backup/ contains preserved original sources; do not edit or transplant them.

## 12. Export and project preservation

### PNG first
Export selected layers in the intended composition: board/background below buses, components above buses, and footprints/text/contact details in their proper relationships. Export must match the visible settings.

### MPCB authoritative editable format
Preserve editable paths, layers, cutters/stamps, board mode/dimensions, appearance settings, component identity/transforms, pads, terminals, footprints, scatter settings/seeds, and asset references. Inspect historical MPCB manifests and schemas before defining migration rules. Do not silently drop unknown fields.

### SVG
Standalone SVG export is not requested for this stage. Keep editable vector data in MPCB.

### Blender
Export resolved flat 2D geometry plus JSON component identity and transform data. Resolve expensive Boolean geometry at save/export time, not continuously during pointer movement.

### AI generation package
Include AI-Generation-Prompt.md, Material-Map-Instructions.md, Project-Summary.json, Component-Reference-Collage.png, and a PCB reference or seamless texture image. Component references should be identifiable/numbered and mapped to project metadata.

## 13. Implementation roadmap

### Phase A — Source/schema audit
- [ ] Inventory preserved versions and identify relevant geometry, MPCB, gallery, and export code.
- [ ] Compare incompatible algorithms and data schemas.
- [ ] Record a source/schema compatibility matrix.
- [ ] Do not copy old UI/controller implementations into the new app.

### Phase B — Workspace and runtime foundation
- [x] Minimal shared shell, header/footer, app loader, app documents.
- [x] Shared database module and file-mode bridge in source.
- [x] Original active editor and gallery pages/controllers.
- [ ] Browser-verify HTTP app loading and strict file:// fallback.
- [ ] Browser-verify database persistence and cross-app shared data.

### Phase C — Core interaction model
- [x] Starter Tool Shelf with 14 tools and basic object handlers.
- [x] Starter object selection/movement and contextual inspector.
- [x] Starter Curve/Inverted/Bevel handle modes. These are labels plus a rough quadratic; they are not the pen specified in section 18.
- [ ] Pen phase (section 18): source implementation is committed, but the phase remains open until the Node CLI and real-browser checks pass. The prior renderObjectOptions selection crash and duplicate setTool/regeneration defects have been fixed in source.
- [ ] Complete all tool lifecycles and object transforms.
- [ ] Add grouping, locks, context menus, touch long-press, undo/redo.
- [ ] Complete responsive portrait/tablet panel behaviour.

### Phase D — Geometry engine
- [ ] Define canonical path/contour/junction/modifier types.
- [ ] Implement deterministic procedural route generation.
- [ ] Implement robust offsets and companion contours.
- [ ] Implement true toroidal path topology and 3×3 continuity tests.
- [ ] Implement board bounds and configurable inner padding.
- [ ] Implement collision/intersection validation and deliberate junctions.
- [ ] Complete separate hand-drawn route editing over shared geometry.

### Phase E — Modifiers, components, and gallery
- [x] Starter procedural-bus raster cutter preview.
- [x] Starter line-stamp objects and marker placeholders for components/connectors.
- [ ] Final non-destructive vector/geometry Boolean cutters.
- [ ] Seam-aware cutter wrapping and export parity.
- [ ] PNG-backed component placement.
- [ ] Normalized named pad editing and transform-following snap targets.
- [ ] Distinct physical pad/logical terminal relationship model.
- [ ] Derived editable footprints.
- [ ] Independent deterministic scatter objects.

### Phase F — Appearance and export
- [ ] Bus gradient-stop editor and export toggle.
- [ ] Separate emboss and glow controls.
- [ ] Independent seamless board and bus texture inputs.
- [ ] Selected-layer PNG export with parity against canvas preview.
- [ ] 3×3 seamless preview and texture validation.
- [ ] Resolved stamp/cutter geometry in export.

### Phase G — Persistence and downstream handoff
- [ ] Inspect/reconcile historical MPCB schemas.
- [ ] Finalize versioned MPCB only after audit.
- [ ] Verify project save/load round-trip for all object types.
- [ ] Blender resolved geometry + component JSON export.
- [ ] AI generation handoff package.

## 14. Current implementation status (do not overstate)

### Present in active source after the 2026-12-06 procedural engine implementation

- Existing straight-line Pen and the Bevel / Curve / Inverted corner presets remain in the editor. Its browser QA is still incomplete.
- The pure module \`.js/geometry/procedural-engines.js\` exposes nine standalone choices plus Nexus Hybrid through \`StudioProceduralEngines\`.
- Current standalone engines: Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus. The retired standalone engines are not used by the refreshed Nexus composition.
- Four referenced algorithmic approaches extend the retained three: Delaunay triangulation, Hilbert curves, Wilson loop-erased random walks and A* pathfinding. Two original designs add Resonant Weave and Isoline Field Bus. No legacy page/UI/controller or runtime algorithm dependency is copied.
- The Procedural Bus tool exposes one shared 1–100 density slider and a deterministic seed. Standalone engines convert density into their own sampling/layout scales; Nexus Hybrid now uses density to control its route budget while composing the nine modern engines.
- Switching engines immediately replaces only \`kind:'procedural'\` paths. Hand-drawn Pen paths and the separate object collections (cutters, stamps, components, connectors, labels, etc.) are not deleted by the engine switch.
- Project snapshots store the selected engine ID and procedural settings, including density. Retired/unknown engine IDs fall back to Blue-Noise Mesh when generating again; existing saved path records remain loaded.
- The output is stored as normalized path points in the existing procedural collection and remains read-only in the current vertex editor.

### Present in the repo as agent guidance

- \`.agents/skills/mobile-design/\`: upstream MIT mobile-design skill with touch/accessibility and responsive references, plus a project-specific canvas interaction SKILL.md.
- \`.agents/skills/svg-skill/\`: upstream MIT SVG skill, scenario/reference/examples and validator, plus project-specific normalized vector geometry instructions.
- \`.agents/skills/pcb-vector-editing/SKILL.md\`: project-specific path, chamfer, layers, contacts, Boolean and generator contract.
- \`docs/THIRD_PARTY_SOURCES.md\`: attribution and algorithm-source scope.

### Still incomplete or unverified

- Node syntax checks and the procedural test suite pass. Real-browser verification has not yet been run for this generator update.
- No browser screenshot/visual inspection or touch test has been performed. Selector switching, mobile layout, project save/reload, export, 3×3 seam appearance and console errors need browser QA.
- Coordinate-bound and deterministic checks do not prove visually pleasing routing, clearance, non-crossing geometry, manufacturing suitability, electrical connectivity or professional engineering quality.
- All nine standalone engines need artist review for density/style; coordinate-bound and determinism tests do not establish attractive routing, collision avoidance or 3×3 seam continuity.
- The current Bus-layer cutter is still a raster preview mask, not a fully resolved vector Boolean. The separate Manual Boolean layer is not present in the active app.
- Touch Pan/Zoom toggles, bottom-right Undo/Redo, full adjustable vector handles, Chamfered Pen, node/edge/range editing, manual contact-pad interaction, gallery PNG contact snapping and the Breadboard PCB vector workflow are approved requirements but are not yet implemented.
- The Board surface remains the substrate/artwork surface, not a bus-contour target. Infinite/seamless surface is also intended for mechanical design and texturing.
- Appearance, gallery PNG components, MPCB reconciliation, Blender handoff and AI package remain unfinished.
- Blender-created animated path curves are deferred by the user.

The backup source archives were not modified. The standalone Seamless Image Editor remains a separate app whose integration is deferred.


## 15. Acceptance criteria

- Identical seed/settings produce identical procedural geometry.
- Physical mode respects board outline and inner padding.
- Seamless 3×3 preview has no edge or corner discontinuities; no mirror wrapping.
- Curves/offsets remain valid around bends and seams.
- No unintended collisions/intersections; intentional junctions are explicit.
- Handle modes change actual geometry.
- Cutter affects procedural buses only, preserves source geometry, and matches export output.
- Stamps resolve into bus geometry.
- Components retain correct normalized pad positions under translation/rotation/scale.
- Physical pads and logical terminals remain distinct and correctly related.
- Footprints remain editable and linked to component identity.
- Scatter regeneration is independent.
- Gradient, emboss, glow, and textures act independently and render in PNG.
- PNG selected-layer export matches preview composition.
- MPCB round-trip preserves all editable data and references.
- Blender and AI handoff outputs match project metadata.
- Browser tests are recorded by browser, mode, device/input, and result.

## 16. Verification record

### Section 18 checks actually run (2026-12-02)
- The JavaScript parser available in the tool runtime parsed .js/apps/pcb-editor.js and .js/geometry/path-corners.test.js successfully. This was not the requested node --check command.
- The actual .js/geometry/path-corners.js helper was evaluated and assertions passed for deterministic output, Bevel containing only M/L, Curve and Inverted producing Q, the Inverted reflected control point, and a collinear Bevel remaining straight.
- Static checks passed for removal of pendingStart, removal of renderObjectOptions, one setTool, removal of tool-bus-routing, no buildPattern call inside setTool, and helper-before-editor script order.
- Loader source inspection confirmed that HTTP injection recreates app scripts and that file:// mode uses the full app document in an iframe.

### Required checks not run
- node --check .js/geometry/path-corners.js.
- node --check .js/apps/pcb-editor.js.
- node .js/geometry/path-corners.test.js.
- Any real browser test: four-click pen, corner/sub-handle/chip interactions, procedural read-only click, save/reload, console inspection, and 390px viewport.

The parser/assertions above are useful source-level checks only. They do not establish Node CLI or browser/runtime correctness.

## 17. Documentation discipline

After each meaningful user instruction, design decision, implementation session, or repository operation, update this plan, docs/AGENTIC_HANDOVER.md, and docs/conversation/CONVERSATION_LOG.md. Use UTC timestamps. Keep user requirements, implemented features, and verified features clearly separated. Never invent conversation text or testing results.


## 18. Pen phase programme — implement and verify this phase only

The behavioural contract is section 18 of [docs/AGENTIC_HANDOVER.md](AGENTIC_HANDOVER.md). This section is the build sequence and the definition of done. If the two documents disagree, the handover's section 18 wins for behaviour and this section wins for file order.

### 18.1 Done means all of the following are true

Current status: The source implementation is committed, but section 18 is not marked complete until the Node CLI checks and real-browser checks below have been run and passed. Do not proceed to section 19 while those checks are outstanding.


- A hand path is created by successive clicks. Every planted segment is straight. Finishing is double-click, Enter, or clicking the first point when at least three points exist (that last one closes).
- Escape discards the unfinished pen stroke. Backspace removes the last planted point.
- Every vertex that joins two segments is chamfered (`corner:'bevel'`) until that vertex is changed.
- Dragging a selected corner moves it. Dragging a selected hand path with the Select tool moves the whole path. Neither gesture changes the corner mode.
- Exactly one selected eligible corner shows a sub-handle and a three-button chip (Bevel, Curve, Inverted). The sub-handle cycles the three modes. The chip sets the named mode. The inspector group shows the same value.
- Curve, Inverted, and Bevel each change the stroked path via `StudioPathCorners.expandCorners`. Bevel is a straight chamfer (line to P1, line to P2). Curve is a quadratic through the corner. Inverted is a quadratic through the reflection of the corner across P1P2.
- Open endpoints have no sub-handle.
- Procedural paths cannot be point-edited. Clicking one does not throw.
- Selecting any object does not throw. `renderObjectOptions` is gone or is an alias of `renderToolOptions`.
- Activating the procedural tool does not regenerate paths.
- `corner` and `closed` round-trip through the existing project snapshot. Old points that stored `mode` still load.
- `backup/` is untouched. No legacy PCB editor file is copied into `.js/` or `app/`.

### 18.2 Build sequence

1. **Unblock selection.** In `.js/apps/pcb-editor.js`, point both `renderObjectOptions()` call sites at `renderToolOptions`. Collapse the two `setTool` declarations into one. Remove `buildPattern()` from tool activation. Browser-check: click a generated bus, click empty canvas, switch tools. The status line updates and the console stays clean.
2. **Add the pure expander.** Create `.js/geometry/path-corners.js`:

```js
(function (global) {
  'use strict';
  function expandCorners(points, closed) {
    // returns [{type:'M'|'L'|'Q', x, y, cx, cy}]
  }
  global.StudioPathCorners = { expandCorners: expandCorners };
})(typeof window !== 'undefined' ? window : globalThis);
```

Load it before the editor controller. If `app-loader.js` injects body HTML without executing script tags, do not rely on a script tag inside the injected fragment; load the helper from the shell or from the same mechanism that loads `pcb-editor.js`. Confirm this against the loader before shipping.

Chamfer distance inside the expander:

```
d = min(0.35 * min(|AB|, |BC|), 0.08)
P1 = B - U * d
P2 = B + V * d
```

`U` and `V` are unit vectors into and out of B. Skip the treatment when either neighbour distance is under `1e-4`. Closed paths wrap the neighbour lookup. Inverted control point is `P1 + P2 - B`, not a stored tangent.

3. **Stroke through the expander.** `drawPath` maps expanded commands to pixels. `lineCap='butt'`, `lineJoin='miter'`. Hit tests stay on the raw polyline.
4. **Replace the bus pointer branch** with the `state.pen` machine in the handover. Delete the `#tool-bus-routing` control and its orthogonal elbow. Relabel the tool "Pen" in `app/pcb-editor.html`. Keep `data-tool="bus"`.
5. **Chrome.** Vertex squares on the selected hand path. Sub-handle only for the one selected interior (or closed-path) vertex, 22px out along the outward bisector, hit-tested before the vertex. DOM chip `#corner-toggle` inside `#canvas-stage`, shown only for that selection. Wire chip, sub-handle, and inspector to `points[i].corner`.
6. **Arrange.** Select-tool drag on a hand stroke moves every point. Vertex drag moves one point. Procedural hits in the edit tool announce the read-only rule and do not set `selectedVertex`.
7. **Insert/delete.** New points are bevels, inserted on the selected segment (or the segment nearest the cursor). Deleting below two points deletes the path.
8. **Persist.** `projectSnapshot` already stores `paths`. No schema migration beyond reading `mode` as a fallback. Update the three living documents with the commit hash and the checks actually run.

### 18.3 Node checks (test file present; execution pending)

A file `.js/geometry/path-corners.test.js` is acceptable if it stays a plain Node script (`node .js/geometry/path-corners.test.js`) and does not add a package or a bundler. Assertions:

- expand of a fixed triangle is stable across two calls;
- bevel emits only `M` and `L`;
- curve and inverted emit one `Q` per interior corner;
- inverted control equals `P1.x + P2.x - B.x` (and the same for y);
- a vertex with a zero-length neighbour does not produce `NaN`.

### 18.4 Explicit non-goals for the session that implements section 18

Leave `buildPattern` as the current lane generator. Leave cutter masking as a raster preview. Do not add pad popovers, universal pad toggles, gradient editors, textures, PNG component placement, or MPCB changes. Those are specified below so the following session does not invent a different behaviour.

## 19. Procedural generator selector — refreshed 2026-12-15; browser QA pending

The user authorized the original generator work on 2026-12-06 and expanded the active catalogue and controls on 2026-12-15. Section 18's independent browser verification remains outstanding.

### Engine catalogue

Nine standalone engines are selectable: Blue-Noise Mesh (Poisson-disk sampling), Prim Maze Circuit (randomized Prim), Entropy Quilt (Wave Function Collapse), Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave (original), and Isoline Field Bus (original). Nexus Hybrid remains a separate preserved choice. The retired standalone engines are no longer in the selector; their private legacy implementations remain only to preserve Nexus Hybrid.

### Implementation and controls

- \`.js/geometry/procedural-engines.js\` remains pure geometry with no DOM or external runtime dependency.
- \`.js/apps/pcb-editor.js\` maps each engine's result to read-only \`kind:'procedural'\` records and passes the shared density and seed.
- \`app/pcb-editor.html\` loads the module before the editor and exposes one 1–100 density slider plus seed. Density maps to each standalone engine's native scale; Nexus disables the slider to preserve output.
- Engine changes replace generated paths only. Hand-drawn paths and other project collections remain intact.
- Density is stored in the existing procedural project settings. Unknown/retired IDs fall back to Blue-Noise Mesh on regeneration; saved path records remain loaded.
- All outputs use normalized coordinates. Physical mode observes independent X/Y padding; seamless mode omits physical padding and applies wrap-aware splitting.
- Source references and the clean-room/no-dependency boundary are in \`docs/THIRD_PARTY_SOURCES.md\`; full algorithm descriptions are in \`docs/PROCEDURAL_BUS_GENERATORS.md\`.

### Tests actually run

- \`node --check .js/geometry/procedural-engines.js\`, \`node --check .js/apps/pcb-editor.js\`, and \`node .js/geometry/procedural-engines.test.js\` pass.
- All ten choices pass three configurations: physical, seamless and compact physical with high padding. Tests cover determinism, non-empty output, finite normalized points, padding rules, density response and path engine identity.
- Nexus Hybrid still produces 48 paths for its original baseline input and matches SHA-256 \`5705e0bf0d175bc42b33c1c2fbc415884a618f5243f4023f4dd40d7d49c63e3a\`.
- Local HTTP desktop Playwright smoke testing verified engine selection, density regeneration and the Nexus disabled-density state; the only console error was a missing local \`/favicon.ico\`. Project save/reload, PNG export, route collision quality, 3×3 seam continuity, responsive layout and touch QA remain unverified.

Artist-led review remains essential. These are visual paths, not electrically verified, DRC-clean, netlist-validated or manufacturing-ready routes.

### 19.1 Original AI handoff — superseded by the 2026-12-15 user clarification

The next requested milestone is documented in full in \`docs/PROCEDURAL_BUS_GENERATORS.md\` and authoritative handover Section 19.7. Its bounded scope is:

- Refine Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt for sparse-to-dense output, and update Nexus Hybrid as a deterministic composition of all nine modern engines.
- Make node controls mode-exclusive: BCI mode shows only a valid BCI influence pin; Bézier mode shows only tangent handles. Preserve both data representations and safely switch without losing geometry.
- Use exact quadratic-to-cubic degree elevation and tolerance-checked cubic-to-quadratic reduction. Preserve split provenance and alternate source geometry; never silently lose edits when a split pair cannot safely merge.
- Add a dedicated deterministic graph-edge weight randomizer, a separate lighter/standard/heavier visual stroke-weight option, and deterministic endpoint contact-pad options with explicit randomization. Edge costs, visual thickness and pad styles are distinct settings.
- Exclude seam-created fragments from endpoint-pad placement; keep procedural endpoint pads separate from cutter pads and component/Connector Item pads.
- Add tests for selection/round-trip/edit compatibility, monotonic sparse/dense metrics, deterministic edge/stroke/pad randomization, endpoint semantics, physical/seamless geometry and canvas/export parity.

The equation/source research and references are in the generator guide. Research was checked against the W3C SVG 2 path specification, Farin & Hansford's degree-elevation notes, and Pomax's Bézier primer; the current formulas and conservative reverse-conversion rule are documented in the agent handover.


## 20. Bus-layer Boolean cutter and procedural-pad implementation — next stage

User constraint: the cutter crops procedural copper and adds a contact pad at the cut. It is not a general boolean toolkit, and it is not a reason to hand-edit procedural vertices.

Derived view, recomputed in render and again in PNG export from the same function:

```js
function resolveProcedural(paths, cutters, padOverrides, padsEnabled) {
  // returns { runs: [polyline], pads: [{key, x, y, style}] }
}
```

- Clip expanded procedural polylines to the outside of each cutter (rectangle, or ellipse as a polygon).
- A run endpoint on the cutter boundary becomes a pad. Default style `'circle'`.
- `padOverrides` is a map from stable key to style. Key: `pathId + ':' + segmentIndex + ':' + cutterId + ':' + end`.
- Styles: `'circle'` outline, `'filled'` filled circle, `'square'` filled square, `'off'` drawn as nothing.
- Clicking the pad opens exactly three choices. Circle sets `'circle'`. Filled sets `'filled'`, and if the style is already `'filled'` that same choice sets `'square'`. Off sets `'off'` and that end stays disabled.
- `padsEnabled === false` suppresses every procedural pad. It does not affect connectors or component pads. Per-pad `'off'` remains off when the universal switch is enabled again.
- Pads are not draggable and procedural points are still not editable.
- Hand paths are passed through `resolveProcedural` untouched.
- PNG export paints resolved procedural runs, enabled pads, and hand pen strokes in one copper pass. Project JSON continues to store the uncut procedural paths, the cutters, the pen paths, and the pad overrides as separate fields.

The current `destination-out` mask can stay only as a temporary preview behind this resolved result. Remove it once the resolved runs match the mask closely enough that drawing both would double-paint. Do not call the mask a completed boolean.

## 21. Remaining product work after the component-library source milestone

The gallery/component foundation below is now present in source. Verify it in browsers before expanding it.

1. **Connector semantics.** Separate physical contact-pad properties from logical terminal/net labels; add any compatibility filters only after the user-facing data model is defined.
2. **Footprint editor expansion.** The initial vector editor stores rectangle/square primitives, dimensions, origin and labels. Extend to arbitrary vector primitives/curves and derived outlines only after the first editor passes QA.
3. **Touch/vector completion.** Complete the previously approved pan/zoom state separation, adjustable Bézier handles, Chamfered Pen, node/edge/range selection and accessible Undo/Redo.
4. **Breadboard PCB layer.** Reuse the shared vector interaction engine while preserving independent layer semantics.
5. **Line stamps and scatter.** Finish editable shape placement, path ties, deterministic per-item seeds and export behaviour.
6. **Appearance.** Gradient stops, angle, shift and export disable for bus copper only; keep emboss and glow separate, and board/bus textures independent.
7. **Manual Boolean layer.** Keep it distinct from procedural bus cutters and implement actual editable vector geometry.
8. **MPCB, Blender JSON and AI handoff.** Diff historical manifests before renaming snapshots; preserve unknown keys; resolve path geometry only at export.

The separate Seamless Image Editor and Blender-created animated path curves remain deferred. The visual PCB generator is not electrical CAD and must not be described as netlist-validated, DRC-clean or manufacturing-ready.

## 22. Verification record for the pen implementation — 2026-12-02

The pen source work is committed on main at 5b5fb3f40adf499d9d0309158c99e0c07faea671. The source-level parser and helper assertions listed in section 16 passed.

The requested Node commands (node --check for the helper and editor, plus execution of .js/geometry/path-corners.test.js) were not run. A real browser session was not run. Therefore the four-click pen, corner gestures, sub-handle/chip, procedural read-only click, save/reload, console cleanliness, and narrow viewport requirements remain unverified.

Do not begin section 19. Complete the missing Node and browser checks first.

## 23. Verification and scope follow-up — 2026-12-06T05:56:00Z

- Audited GitHub: `main` is still at `4922267085b78d2fbfeef7fd948bff9b6859cfdb`. No newer application-code commit or open PR was found. The other branch contains an archive upload only.
- Re-parsed `.js/geometry/path-corners.js`, `.js/apps/pcb-editor.js`, and `.js/geometry/path-corners.test.js` in an isolated JavaScript runtime; all parsed. Executed the existing test assertions against the current helper using a compatible shim; they passed. Confirmed helper script precedes editor script in `app/pcb-editor.html`.
- This is not a claim that `node --check` ran. The actual Node CLI commands remain outstanding. No real browser was available: pen gestures, sub-handle cycle, chip controls, procedural-path read-only interaction, console, 390px layout, and database save/reload remain unverified.
- Standalone Seamless Image Editor: already exists separately; remove its standalone engine from active scope. Its integration into this app is deferred and must not be started in this phase.
- Next: complete section 18.12 browser acceptance tests, fix observed failures, and record exact browser and URL scheme. Do not start section 19 until they pass.

## 24. Approved vector, touch and layer extension — 2026-12-06

The detailed requirements are recorded in Section 25 of the authoritative handover and the project-specific skills under \`.agents/skills/\`. Implementation status is **approved backlog**, not completed runtime work.

1. Touch interaction must separate Pan and Zoom toggles from drawing, node and handle editing. Pointer capture/cancellation and a gesture-state machine prevent accidental point creation. Undo and Redo form one floating pair at the bottom-right of the PCB canvas window.
2. Normal vector Pen gains a draggable curve handle for direction/intensity, the existing Bevel/Curve/Inverted selector, and an incremental bevel amount control.
3. Dedicated Chamfered Pen preserves incoming/outgoing straight headings, applies a 45° diagonal bevel to a 90° turn, exposes minimum/maximum influence, live preview and Absolute Straight, supports continuous tap-to-add-node, and converts its temporary construction to a normal editable path on confirmation.
4. Bus routes gain tap-to-select, tap-segment-to-insert, node removal, double-node/range selection and Fill, single-edge selection/deletion and independent manual per-node contact-pad triggers.
5. Gallery component contacts use normalized image-relative metadata, optional snapping and a visible snap cue.
6. Breadboard PCB layer also uses the shared vector interaction engine with independent layer state.
7. Board surface is the substrate that houses components and artwork; it receives no procedural bus contours. Infinite/seamless mode also serves mechanical layout and texturing.
8. Keep bus-layer cutters separate from the dedicated Manual Boolean layer. Current cutters are a raster preview only; true geometry Boolean remains to be implemented.
9. Defer the custom animated line curve constructed in Blender. Finish the current core editor, procedural engine and vector/Boolean workflows first.


## 25. Component library and testing-package implementation source — 2026-12-06

The implementation details, storage contract and explicit server limitations are recorded in [Library Sync Protocol](LIBRARY_SYNC_PROTOCOL.md). Source-level additions are in place for IndexedDB v4, a connected user-selected `.sfdlib.json` file, public-only online snapshots, revision/conflict handling, recycle/history recovery, normalized contact pads, initial rectangle/square vector footprints, tooltips, board placement/drag-drop, pad snapping, collision checks and missing-component WebWorker reporting. `Package Testing Build` is a separate manual workflow with a seven-day default artifact retention input.

The source was syntax-checked in an isolated JavaScript runtime. The eight-choice procedural suite, component collision suite and simulated worker state check passed in that runtime. Browser/device QA, Node CLI commands, GitHub Actions artifact execution and a real secured online API are not verified. See `docs/FEATURE_STATUS.md` for the detailed state matrix.


### 25.2 Contact-to-contact alignment follow-up — 2026-12-06T10:39:47.842Z

Component placement and component dragging now align the nearest source contact pad to a target component contact pad, with a grid-snapped centre as the fallback when no pad pair is near enough. Bus and other point placements continue to snap directly to the target contact. The shared collision helper now only permits a merged-square path join when both segments meet at the same pad and do not continue collinearly along the same ray.


## 14. Breadboard PCB base and Hole Cutter — active implementation module (2026-12-11)

### 14.1 Document rules

- Treat Board / Breadboard as an empty vector document. Do not pre-populate a rectangle or any other closed shape.
- If there are no closed shapes, the entire fixed canvas is the PCB base.
- If one or more closed shapes exist, those shapes define the PCB base and the remaining canvas becomes an independent decorative background.
- Keep canvas-background texture and PCB-base texture separate in UI, state, persistence and export.
- Preserve both states when opening/saving projects: empty base-shape collection means full-canvas board; non-empty collection means shape-defined board.

### 14.2 Central drawing menu

- All drawing/pen tools belong in a centred, horizontally scrollable menu immediately above the canvas.
- The left dock is for layer stack/document management, not drawing tools.
- Board tools: Board Pen, Bézier, Bevel Pen, Chamfer, Rectangle, Circle/Ellipse, Polygon.
- Polygon sides are editable from 3 to 64.
- Every tool creates the same editable closed-vector data structure. Tool modes determine the initial corner behaviour, not a separate incompatible geometry type.
- Node Edit is an explicit node-drag mode. The selected joint's corner handle remains available outside Node Edit and cycles Sharp, Bevel, Curve, Inverted.
- Ring-specific selection/editing supports multi-ring Boolean results; move and duplicate preserve every ring.
- Boolean results must be baked into editable vector rings. Curves are sampled into polygon points for Boolean computation and can then be edited as nodes/corners.

### 14.3 Board Boolean operations

- Merge, Intersect and Subtract are available for two Board / Breadboard closed shapes.
- They are separately available for two Hole Cutter shapes. Never combine records across those two layers.
- Source shapes are replaced only after a non-empty result is produced; on empty/failure, preserve the source shapes.
- A contained subtraction must retain an inner ring so the result is a genuine hole rather than a filled disk/rectangle.

### 14.4 Hole Cutter

- Hole Cutter is a distinct secondary Boolean layer between Board / Breadboard and Holes.
- Supported cutter primitives: rectangle, circle/ellipse and editable-side polygon.
- It cuts only the PCB base. It must not alter bus routes, components, labels, stamps or other artwork.
- Seamless mode shows a checker transparency preview in cutouts (preview only; omitted from PNG export). Physical mode reveals the separate canvas-background texture beneath the base.
- All design layers are clipped to the active PCB outline and excluded from Hole Cutter regions.
- Keep the existing Line Cutter as a procedural-bus-only modifier.

### 14.5 Source modules

- `.js/geometry/vector-geometry.js` — primitive generation, ring handling, polygon Boolean operations, Bézier flattening and result baking.
- `.js/geometry/path-corners.js` — shared corner expansion for sharp, bevel, chamfer, curve and inverted joints.
- `.js/apps/pcb-editor.js` — Breadboard and Hole Cutter state, drawing, editing, rendering, texture channels, Boolean actions and version-5 project persistence.
- `app/pcb-editor.html` — centred canvas menu, layer rows, separate texture inputs and script order.
- `.js/geometry/vector-geometry.test.js` — seven assertions covering basic polygon Boolean cases, contained holes, disjoint intersection, polygon sides and Bézier flattening.

### 14.6 Verification and limits

- Isolated V8 syntax compilation passed for the editor, path-corners helper, vector geometry module and geometry test file.
- Ten isolated geometry assertions passed: overlapping union, intersection and subtraction; contained subtraction returning outer + inner rings; disjoint intersection; editable polygon side count; and Bézier flattening.
- These checks do not establish browser runtime, Node CLI, visual correctness, touch support, IndexedDB migration, texture persistence, save/reload or PNG export.
- Current Boolean operations target simple polygon boundaries. Self-intersecting paths, coincident/collinear edges and complex nested multi-ring Boolean arrangements still need a stronger geometry kernel and dedicated regression coverage.

### 14.7 User acceptance test order

1. New project with no closed base shapes: the full canvas must behave as the PCB base.
2. Add a closed shape: that shape defines the PCB and the rest of the canvas becomes independent background.
3. Reshape nodes and cycle corner handles.
4. Test rectangle/circle/polygon Merge, Intersect and Subtract; edit resulting nodes, including inner rings.
5. Test Hole Cutter independently, including its own Boolean operations, layer visibility and board-only effect.
6. Test seamless checker preview and physical background-texture reveal.
7. Repeat the core cases on desktop and touch devices.

Wait for the user's test report before starting another unrelated module. Patch defects in their responsible module and preserve the working Bus Pen.

## 15. Touch-first layer toolbars, Pen subtools and Hole Cutter sizing (2026-12-12)

### Layer-specific tool menu

- The centre canvas toolbar is filtered by the selected layer.
- Common actions remain Select, Node Edit and Move.
- Board exposes Board Pen, Bézier, Bevel Pen, Chamfer, Rectangle, Circle, Polygon and its Boolean actions.
- Hole Cutters exposes the Hole Cutter tool, its shape controls and a separate set of Merge / Intersect / Subtract actions.
- Holes, Procedural buses, Line cutters, Hand-drawn buses, Stamps, Connectors, Scatter, Component text and Manual labels each expose their own placement/editing tools.
- Selecting a layer updates the active row, toolbar, and inspector context.

### Pen subtool strip

A second strip appears directly below the main toolbar for Board Pen modes, Bus Pen and vector edit contexts:
- Select point
- Edit handle
- Add point
- Delete point

These modes are implemented as explicit pointer interaction states. Add Point inserts a node on the nearest segment. Delete Point removes the tapped node but protects minimum topology (3 nodes for closed shapes, 2 for open paths). Edit Handle drags the chosen node; corner mode controls remain available for Bevel, Curve, Inverted and Sharp.

### Hole Cutter square and aspect lock

- Shape options: Square, Rectangle, Circle/Ellipse, Polygon.
- Square forces a 1:1 visual aspect ratio.
- Other shapes can use the Lock aspect ratio (1:1) checkbox.
- The constraint is applied during drag preview and final creation; it is calculated in displayed canvas pixels and constrained to the board bounds.

### Touch rendering and layout

- Pointer-move redraws are coalesced into requestAnimationFrame.
- During an active gesture, the preview is rendered at 1x. On coarse-pointer idle rendering is capped at 1.25x, and desktop at 2x. Pointer release restores idle quality.
- Layer rows, tools, pen subtools, corner controls and inspector controls use larger touch targets.
- Mobile side panels open as full-height drawers with Close buttons.
- Main and secondary toolbars scroll horizontally.

### Verification

JavaScript syntax compilation passed for the editor and geometry modules. The existing 10-assertion vector geometry suite passed. Static source checks confirmed the layer-tool mapping, pen subtools, square and ratio-lock controls, drag/release constraint, requestAnimationFrame scheduling and responsive controls. Real browser, phone/tablet, touch-performance, and visual QA have not been performed. If profiling still identifies lag, cache static layers and use dirty-region redraws in the next performance pass.


## 16. Touch-first multi-selection, history and side navigation (2026-12-13)

- Added selectable Square/Lasso region modes and Replace/Add/Subtract selection modes in a contextual strip below the canvas tools. The active mode arms the next touch drag; a visible region outline previews the selection.
- Node Edit region selection supports additive and subtractive node selection. Multiple selected nodes can be moved as a group and show a bounding outline/grip for proportional group resizing.
- Shape selection highlights selected objects and supports multi-object movement, duplication and deletion. Exactly two selected shapes in the same Board or Hole Cutter layer can be passed to the corresponding Boolean operation.
- Sharp, Bevel, Curve and Inverted controls now appear in a toolbar below the tool shelf only for a single selected node; the prior floating corner chip is suppressed.
- Double-tap outside the document boundary clears selection.
- Added independent Undo/Redo controls and Ctrl/Cmd+Z, Ctrl/Cmd+Y shortcuts. Initial bounded history stores editable object collection snapshots (maximum 60 states); inspector-field history coverage still needs QA.
- Both side panels can collapse independently, with reveal handles centred vertically at the left/right screen edges.
- The current icon treatment uses native glyphs; no runtime icon CDN was added. Third-party CDN/icon identity and license requirements are documented in CONTRIBUTING.md and THIRD_PARTY_SOURCES.md.

**Scope hold:** Do not implement nine-direction resize, intelligent crop rearrangement, or component restoration until the touch-first selection/navigation work is tested. Circuit/bus lines are exported onto 3D models; they are not the only content-scale rule for the deferred crop feature.

**QA:** Syntax parsing and static checks only; browser and physical touchscreen behaviour remain unverified.

## 17. Touch-first shelf and selection repair (2026-12-13)

### Selection model
- Separate object-level Select from vertex-level Node Edit.
- Each mode exposes Tap / Square / Lasso selection and Replace / Add / Subtract selection modes.
- Add/Subtract work both for regions and per-item taps. Object selection stores a set of {type,id} references; node selection stores indices on the active editable vector/ring.
- The additive Node Edit workflow offers an explicit Confirm control.
- Lasso and Square preview a filled mint region, dashed boundary, cursor marker and active mode label. Selected shapes and vertices retain clear outlines, bounding handles and selected counts.
- Marquee selection applies only to the active visible layer and uses geometry intersection. Compound Board/Hole Cutter rings use even-odd containment so cut-out interiors are not mistakenly selected.
- Selected nodes can be group-moved or group-scaled; selected objects can be group-moved, duplicated and deleted.
- Node Delete respects the minimum point count for open and closed paths.
- Double-tap outside the document boundary clears selection.

### Shelf structure
- The centre shelf is grouped into Selection, Board drawing, Board Boolean, Hole Cutters, Buses and Objects.
- The active tool opens a flyout anchored under its button. Selection modes and tool-specific options are grouped in that flyout.
- Duplicate and Delete are direct actions in the Selection group.
- Boolean buttons are enabled only for exactly two selected shapes of the appropriate type in the active Board or Hole Cutter layer.
- Node corner modes are contextual in Node Edit and require exactly one eligible selected vertex. The old floating modifier chip is disabled.
- The shelf icons are a locally embedded, authored SVG symbol sprite. There is no external icon-font/CDN runtime dependency.

### History and navigation
- Undo/Redo float at the canvas bottom-right, are independently actionable, expose disabled states and support Ctrl/Cmd+Z and Ctrl/Cmd+Y.
- History uses begin/commit/rollback transactions and stores up to 60 snapshots of object collections, Board settings, appearance and common tool settings. Texture-file imports and all possible browser-side preferences are not yet guaranteed to be undoable.
- Pan and Zoom are explicit canvas navigation modes. Pan uses drag; Zoom changes magnification from vertical drag.
- Pointer capture state is guarded and recovers from pointer cancellation, capture loss and window blur.
- Side-panel reveal/close controls have been removed. Existing command-bar toggles remain for mobile layer/Inspector drawers. Desktop side panels are not collapsible in this pass.

### Tests and remaining QA
- V8 syntax parsing passed for the PCB editor and touched geometry/helper/test modules.
- Selection geometry helper: 14 assertions passed.
- Vector geometry: 10 assertions passed.
- Path-corner and procedural test files were syntax-checked but not executed in this harness because they require Node's require.
- No browser or physical touchscreen session was run. Device-level toolbar appearance, tap targeting, Lasso/Square feel, selected-object visibility, Pan/Zoom ergonomics, node scaling, full history coverage and actual Boolean outcomes remain pending.

**Hold:** Nine-direction canvas resizing, crop-time intelligent component rearrangement and component restoration after expansion remain ON HOLD. Bus/circuit lines are intended to be exported onto 3D models; that export is outside this UI pass.
## 18. Final CAD and touch interaction refinements (2026-12-13)

- Lasso/Square now draws live candidate previews, not only a marquee border. Preview colour and candidate inclusion follow Replace/Add/Subtract; a live label reports the operation and number of vertices or objects that will change.
- Removed the old on-canvas corner handle and its pointer interception. Sharp/Bevel/Curve/Inverted are available only in the Node Edit flyout for one eligible node. Duplicate modifier controls were removed from the Inspector.
- Removed duplicate Inspector Add Point / Remove Point controls. Add Point now projects the tap onto the nearest vector segment and inserts at the tapped segment location. Delete Point and Edit Handle remain contextual Node Edit operations.
- Hit-test footprints were refined for circular/elliptical objects, square stamps and document-scaled labels.
- Contextual flyout open/closed state persists through selection updates, and the flyout repositions on canvas layout changes.
- Hand-drawn Bus Pen continuation now re-adds the original path after successful editing and is treated as one atomic undoable stroke. Cancel restores the original path without recording its temporary removal. Keyboard Delete uses the same history transaction system.
- Vertex selection currently applies to one active vector/ring at a time; cross-vector node selection is not implemented.

Final verification: V8 syntax parsing passed for all touched modules; selection helper 14 assertions passed; vector geometry 10 assertions passed. No real browser/phone/tablet session was available.

## 2026-12-13 — Workspace, surface and vector editing refinement

The editor now distinguishes three visible surfaces: the workspace surrounding the document (checkerboard), the fixed document Canvas, and the PCB Board/Breadboard base geometry. Canvas and Board each have their own fill and border colours. The Canvas background texture and Board base texture continue to use separate data/image channels; Hole Cutter cutouts restore the Canvas surface rather than the Board substrate. The checkerboard is the default workspace appearance and has independent A/B colour and scale settings. Seamless mode suppresses the workspace checkerboard so the seamless preview reads as the active work environment.

A separate horizontal ruler canvas draws measurements directly below the workspace/canvas, outside the document. Its only visibility toggle is inside Interface Settings. Layer and Inspector headings are independent collapse controls; when collapsed, each panel becomes a narrow vertical rail with a centred heading and fade transition. Shelf buttons now share a fixed height. Board Pen/Bézier/Bevel/Chamfer are grouped with the editing/transform tools, while Rectangle/Circle/Polygon remain in the Board shape selector group.

Circle and ellipse primitives are authored as four cubic Bézier anchors with separate incoming/outgoing tangent handles. The renderer supports cubic path commands; polygon Boolean operations flatten those curves to sampled segments for the Boolean engine. This keeps normal circle editing compact while retaining polygon-compatible Boolean processing.

The Node Reduction modifier uses a tolerance-based simplifier for closed rings and open paths. Open paths preserve endpoints. Nodes with Bézier handles, non-default corner modifiers, or explicit corner influence are retained as anchors. Reduction is an undoable edit. Bézier tangent handles and the sharp-corner influence handle are visually and interactively distinct: blue tangent handles edit cubic curves, while the separate corner influence handle appears only on a selected sharp corner without tangent handles.

Resize and Rotate tools provide on-canvas grips for selected vector geometry and selected node sets, and transform the associated Bézier handles with their anchors. These tools do not yet replace the Inspector-based width/height/rotation controls for non-vector component objects.

Verification performed in the isolated V8 harness: editor/geometry/test sources parsed; vector geometry suite passed 10 assertions; node reduction/Bezier suite passed 8 assertions; selection helper suite passed 14 assertions. Static source checks confirmed surface separation, checker settings, panel collapse, ruler wiring, tool grouping, transform paths, cubic rendering and corner-handle separation. No browser/device, persistence round-trip, or export QA was performed.


## 2026-12-13 — Current implementation delta: node tools and UI settings

The active PCB editor now has Standard and Bézier node-edit sets. Manual Standard/Bézier switching remains in the Node Edit flyout. An optional double-tap on the same vertex switches sets only when the Interface Settings gesture checkbox is enabled (off by default); movement cancels the gesture. Bézier Sharp is the untouched default and does not create tangent handles. Explicitly choosing Angled, Symmetry + Distance, or Symmetry Line initializes handles for the selected node only. The node stores `bezierMode`, `cornerPinDistance`, `bciWeight`, and `bciMode` metadata on explicit conversion. Existing corner influence remains a separate standard-node control.

Node Reduction has been moved into the Node Edit flyout. Board Constructor preview shows point markers. Bevel Pen now uses straight/sharp segments, leaving Chamfer as a separate corner treatment.

The Interface Settings dialog currently exposes four independent multipliers: `uiScale` (0.7–1.5), `buttonScale` (0.7–1.5), `textScale` (0.7–1.6), and `borderWeight` (0–3). Preferences persist under `sfd-pcb-ui-settings` in localStorage. Border weight is multiplicative relative to the existing one-pixel baseline. Theme settings remain deferred.

Ruler visibility defaults to on. Its only toggle is in Interface Settings. A separate horizontal ruler canvas sits beneath the workspace/canvas; the collapsed Inspector has no ruler control.

Known limitations: reverse Bézier-to-Standard conversion with curve-preserving node insertion remains incomplete; visual verification of BCI conversion, symmetry constraints and device-level double-tap interaction still require hands-on testing. Do not mark these as finished based only on the present UI controls.


## 2026-12-13 — Approved vector-node, BCI and workspace interface correction
### Current implementation state

- Collapsed Layer and Inspector expansion buttons now share a checker-visible style: their background is approximately 80% opaque and fades into the checkerboard; their theme-coloured box shadow is static. Only the vertical header text has a blinking glow. Panel hide/reveal transitions animate the grid, panel content and header presentation.
- The ruler is a separate horizontal canvas directly below the workspace/canvas. Its only toggle is in Interface Settings; the collapsed Inspector has no ruler button.
- Standard/Bézier mode is switched manually in the Node Edit flyout by default. An optional double-tap gesture on the same vertex can be enabled in Interface Settings; it defaults off and is not a tap-delay.
- The Standard corner remains one logical anchor while its BCI distance is increased. The shared BCI pin geometry and hit-test use a robust interior bisector. Explicit active Bézier conversion above the default BCI distance replaces that anchor with two independent Bézier BCI nodes, each with a side identity and cubic control. At or below default distance, conversion stays one Bézier anchor. Bézier Sharp remains inactive.
- Full node metadata survives Board Constructor creation, project loading, vector point copying and Node Reduction. Split BCI anchors are protected from reduction.
- Circle/Ellipse uses four cubic Bézier nodes with axis-aligned tangents and independent axis-scaled handle distances.

Verification: existing vector geometry suite 16/16; path-corner suite passed; five additional BCI/Node Reduction helper checks passed; editor and geometry JavaScript syntax parsing passed; static integration checks passed. No live browser or device QA has yet been performed.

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


## 2026-12-14 — Infinite ruler scale, SI display units and collapsed tool flyout

- All four workspace rulers display visible coordinates beyond document boundaries, including negative values, using the current zoom/pan transform.
- Major intervals adapt with 1/2/5 × powers of ten and intermediate ticks. Canvas-range ticks/labels are brighter; surrounding workspace marks are subdued.
- Interface Settings offers µm, mm, cm and m. mm is default; preference persists. Conversion is display-only and project geometry remains stored in millimetres.
- The active-tool sub-tool flyout starts collapsed. Select remains the neutral base tool; contextual controls open only after deliberate tool activation.
- Source-level verification: JavaScript syntax parsing and static wiring checks. Browser visual QA, zoom/pan edge cases, responsive layout and physical touch QA remain outstanding.


## 2026-12-14 — BCI split conversion and target-edge feedback

- Active Bevel/Curve/Inverted corner effects always convert to two Bézier nodes at transition boundaries, including default influence distance. A no-effect/default-distance corner remains one zero-distance Bézier anchor.
- Each split point keeps its own BCI data and Bézier tangent controls. The original vertex is replaced; switching node tool sets does not merge the pair. Each split node can be independently selected and adjusted.
- BCI influence handles remain independently visible/hit-testable for selected eligible nodes, including active-corner and split-node cases; blue tangent handles remain separate.
- Add Point mode provides a live edge highlight plus a separate insertion marker. After insertion, the two resulting edge segments remain highlighted. The canvas coordinate readout follows the selected SI display unit.
- Verification: syntax parsing and isolated BCI conversion assertions; static editor integration checks. Browser/physical input and rendered edge-highlight QA remain outstanding.


## 2026-12-14 — BCI geometry fidelity follow-up

- The two BCI split nodes are now placed at the actual corner renderer's P1/P2 transition boundaries. This replaces the earlier approximation based on the separate BCI handle distance.
- Curve and Inverted corner transitions are converted to equivalent cubic Bézier controls; Bevel transitions remain linear. Each split node retains its own BCI metadata.
- No active corner effect converts to one Bézier anchor with coincident incoming/outgoing handles (both handle distances exactly zero), preserving the default sharp-node behaviour.
- Pointer hover edge targeting is restricted to the uncaptured-pointer state so it cannot overwrite the selected edge immediately after insertion.


## 2026-12-14 — BCI/Bézier control separation and selector icon pass

- Standard/BCI and Bézier tangent controls are mutually exclusive in the Node Edit viewport: Standard shows the BCI influence control; Bézier shows tangent handles. Switching the node control set changes visibility and hit-testing without rewriting stored data.
- BCI split metadata is preserved independently from the active Bézier tangent mode. Split nodes retain BCI origin, source corner mode, influence distance and weight; conversion no longer writes the Bézier mode into the BCI mode field.
- Bézier Angled remains a zero-distance/independent-handle mode on a sharp node. Both symmetry modes initialize mirrored non-zero tangent distances from adjacent edge lengths. Symmetry + Distance keeps equal handle lengths; Symmetry Line starts curved with mirrored directions while allowing distance adjustment.
- Bézier mode buttons: Sharp remains text-labelled; Angled, Symmetry Line + Distance and Symmetry Line are icon-only, with hover titles and accessible names. Selector controls now pair SVG symbols with their text, including Tap/Square/Lasso, Replace/Add/Subtract, Standard/Bézier, point actions and node-corner selectors.
- Icons are embedded locally with no CDN/runtime dependency. Selected symbols are sourced from the ISC-licensed Lucide project; custom symmetry glyphs follow its 24×24 line-icon conventions. Upstream: https://github.com/lucide-icons/lucide (ISC).
- Verification for this pass: syntax parsing and isolated geometry assertions are run before commit. Browser/device visual QA and edge-drag curvature interaction remain pending.
- **Historical state note:** This records the current mode-gated presentation. The requested next state is simultaneous BCI/tangent handles and reversible conversion; see Section 19.1 and `docs/PROCEDURAL_BUS_GENERATORS.md`.


## Mixed BCI/Bézier node implementation

The active editing representation is per node. `bezierMode !== 'sharp'` marks a node as Bézier-active; otherwise it remains a Standard/BCI node. `drawBoardVectorHandles` and edit-pointer hit testing use this per-node predicate, never `state.nodeControlSet` as a ring-wide geometry or interaction gate.

`StudioPathCorners.expandCorners` retains the Standard-only path when no Bézier nodes are active. For mixed paths, it computes entry/exit transitions for each Standard BCI node and cubic edge segments for Bézier nodes. Converted BCI split nodes store `bciOrigin`, and BCI neighbour calculations resolve that original coordinate when a split node is adjacent to an unconverted corner. Keep this metadata synchronized through point translation and shape transforms.


## Browser startup smoke coverage

`tests/browser-startup.cjs` runs a real Chromium session against the static application shell. It captures uncaught page errors and console errors, checks the canvas dimensions, and samples the canvas centre pixel to verify the initial board actually painted. The workflow `.github/workflows/pcb-editor-browser-smoke.yml` runs this check on relevant pushes for desktop and mobile viewports; local-file mode is included and passed in the expanded test. This supplements (but does not replace) physical device QA and user-profile-specific reproduction.


## 2026-12-16 — Node selector and pointer input repair

- Fixed node selection reading an undeclared `ring` variable; selection now derives the active object ring before resolving the selected node's type.
- Pointer coordinate conversion, pan deltas, wheel anchors, handle hit tests and BCI hit tests now use the canvas's current backing-store-to-CSS scale. This preserves input alignment when the six-megapixel budget or touch rendering quality cap lowers the effective scale below `window.devicePixelRatio`.
- Added explicit per-node `nodeType` identity. Standard and Bézier nodes coexist in one path; the selected node's active representation controls its handle display. Standard BCI pins are visible and draggable only for internal nodes whose calculated angle is strictly less than 100°. Selecting Bézier initializes symmetric tangent handles or preserves the existing BCI split conversion; switching to Standard retains the Bézier data inactive.
- Circle/ellipse primitives remain four cubic anchors with four incoming/outgoing handle pairs and store explicit Bézier identity. Boolean output keeps sharp intersections Standard and reconstructs tangent handles on smooth sampled contours using neighbouring points. The existing polygon Boolean algorithm still flattens curves before processing; reconstructed handles are an approximation.
- Extended `path-corners.test.js` for <100°, exactly 100°, >100°, Bézier exclusion and per-node mode round trips. Extended `vector-geometry.test.js` for sharp Boolean node identity and reconstructed Bézier handles on smooth Boolean contours. Extended the browser startup workflow with high-DPI mouse rectangle creation, touch node selection and type-toggle checks.
- Verification completed locally: changed JS syntax checks passed; `path-corners.test.js` passed; `vector-geometry.test.js` and `selection-sets.test.js` passed in the isolated VM harness; `git diff --check` passed. Chromium manual interaction checks selected a vertex with simulated touch, toggled Standard/Bézier, dragged a node with simulated mouse, dragged a Bézier handle with simulated touch, and repeated selection at `devicePixelRatio=4` with a 2× canvas backing scale. Canvas remained in `ready` state. No physical touchscreen was available.
- Research limitation: official CorelDRAW documentation fetch failed due unavailable DNS. Do not claim exact vendor algorithm parity; details are recorded in `docs/THIRD_PARTY_SOURCES.md`.
- Remaining validation: run the committed browser startup workflow in CI and test on a real touch device. Do not add more generator algorithms or modify Nexus Hybrid during the queued procedural refinement.


## Canvas startup and rendering resilience

The PCB editor must paint the base canvas before running initial procedural generation. Initial generation is deferred until the first animation frame so the board surface can become visible independently of the procedural layer. The viewport canvas uses an effective-DPR calculation capped to a six-megapixel backing store to limit memory spikes on high-density screens.

`render()` must recover a missing 2D context, catch drawing exceptions, reset the backing canvas to clear stale drawing state, leave a visible fallback surface and write `data-render-state` diagnostics (`ready` / `error`) to `#board-canvas`. Canvas context restoration triggers a redraw. If the procedural offscreen canvas cannot provide a 2D context, procedural paths are drawn directly instead of failing the entire render.

2026-12-15 — User clarification and vector safety correction

- User clarified the node-mode presentation: BCI and Bézier data coexist, but the selected node exposes only the active system's controls. BCI/Standard mode shows only its angle-valid influence pin; Bézier mode shows only tangent handles. The prior simultaneous-handle recommendation is superseded.
- Source review found the BCI handle helper fell back to the anchor when its angle-bisector was undefined, causing a misleading pin on straight-through corners. BCI pin calculation now rejects collinear/degenerate corners instead of manufacturing a perpendicular pin.
- Added per-node `controlMode` handling so rendering and geometry evaluation can distinguish stored Bézier controls from the active BCI representation. Added conservative restoration for untouched BCI split pairs; edited split cubic geometry is retained and refuses a destructive merge.
- Added adaptive curve flattening and self-intersection counting. BCI influence and Bézier handle drags are rejected if they introduce additional self-crossings compared with the drag-start geometry.
- Added regression assertions for straight-through pin suppression, lossless untouched split-pair restoration, refusal to discard edited cubic geometry, and crossing detection.
- Verification is pending automated execution and browser QA. The pointer/handle behaviour must still be exercised on desktop and touchscreen before claiming full runtime completion.



2026-12-15 — Nexus Hybrid, mode-specific vector editing and procedural route styling

- Updated Nexus Hybrid to compose the nine modern engines, with a density-responsive route budget and per-path contributor identity.
- Added seeded logical-edge weighting to Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt. Added engine-specific monotonic density metrics and crossing/endpoint tests.
- Added independent light/standard/heavy stroke scale, optional deterministic variation, independent start/end pad styles, user-selected random style set and seeded pad probability. Pads are restricted to graph leaves, never junctions or seamless wrap fragments.
- Added persistent per-node IDs and `controlMode`; BCI and Bézier controls are mutually exclusive in the viewport while alternate data remains stored. Invalid straight-through BCI pins are suppressed. Untouched BCI split pairs restore exactly; edited cubic-to-quadratic restoration is tolerance-checked and refuses incompatible lossy merges.
- Added adaptive curve flattening/self-intersection checks for BCI influence and Bézier handle drags. Added Node geometry regression steps to the browser-smoke workflow.
- Source syntax and isolated geometry regression suites pass. GitHub Actions geometry/browser verification is being monitored; physical touchscreen, saved-project round-trip and visual export QA remain outstanding.


## 2026-12-17 — Main-branch Android web startup and selection repair

- HTTP startup: the shell previously injected Board Studio markup, CSS and scripts into the parent page, while the app database bridge sent requests to its parent and the shell only accepted requests from a registered child frame. No app frame was registered in HTTP injection mode, so project/library database requests could remain pending. HTTP and file serving now both load the app in an isolated iframe. This keeps the database bridge and app styling consistent.
- Visible diagnostics: after the app frame loads, the shell checks that the Board Studio root/canvas exists and that the renderer reached a ready state. Missing app HTML or canvas-render errors now display an explanation instead of leaving a blank workspace.
- Node selection: fixed the node-tap runtime exception caused by using an undeclared ring. The handler resolves and validates the ring and vertex, creates missing stable node IDs and sets the active node-control set from the selected node. The optional hidden double-tap representation switch is removed.
- Android touch: Node Edit is authoritative even when tapped repeatedly. Touch pointerdown is accepted independently of mouse button state, and a dedicated hit test searches editable nodes with a 32 CSS-pixel target radius before the narrow edge/object hit test.
- Workspace-originating selection: Square/Lasso selection can start on the visible workspace rulers outside the board canvas and continue into the board canvas. The workspace captures the pointer and maps the outside start point into board coordinates. touch-action:none prevents Android page scrolling from taking the gesture.
- BCI influence pins require a genuine corner below 100 degrees; straight-through, degenerate and wide corners are excluded.
- Board Merge accepts two or more selected Board shapes. Intersect and Subtract remain exactly-two operations. Hole Cutter merge behaviour remains restricted to two shapes. Source geometries remain intact if Boolean computation errors or returns an empty result.
- Regression coverage: the browser smoke script now targets the app iframe; checks canvas readiness, backing-pixel budget and a painted pixel; verifies a database bridge round trip; tests touch node selection; and tests a Square marquee beginning on the top workspace ruler. The package workflow now creates a testing ZIP after relevant changes reach main.
- Verification: JavaScript syntax checks and the ordered local geometry test suite passed in this working session. The container browser is blocked by its environment, so no local Chromium run or physical Android-device test is claimed. GitHub Actions browser and package runs are the next verification gate.

### Still incomplete from the broader Board vector request

MRS controls in Select and Node Edit, the full identity-based BCI/Bézier tool-shelf conversion workflow, edge selection/insertion and BCI edge dragging, Pen double-tap duplicate-node prevention, and tolerance-bounded Bézier curve fitting after Boolean clipping are not complete in this update. The current Boolean pipeline still flattens curves and performs approximate restoration; clipped ellipse curves must not be described as fully preserved. Hole Cutter authoring remains deferred.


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


## 2026-12-19 — Canvas contrast and Bézier handle isolation

- Changed the default canvas surface colour from `#202d30` to `#111b1d` in the editor's initial appearance state and rendering fallbacks. The PCB board fill remains `#17302d`; saved project appearance values and user-selected canvas colours are preserved when loading projects.
- Increased the Bézier handle grab radius from 15 to 23 backing-scale pixels (23 CSS pixels at the normal 1× scale) for more forgiving touch/mouse capture.
- Bézier handle drags now retain the selected anchor's original coordinates on every pointer update. Only the dragged handle changes; the paired handle is also adjusted only for symmetric tangent modes. Existing self-intersection rollback remains in place.
- **Verification status:** Source edits committed to `main`. Automated syntax, geometry, browser interaction and package checks are pending; no physical Android test is claimed.


## 2026-12-19 — Seven requested touch/vector repairs

- **Undo/Redo vs Pan/Zoom:** moved the history pair into a separate vertical lane above the compact navigation row; history buttons are reduced to approximately 75% of their prior dimensions. Safe-area offsets and a short-landscape layout keep the groups apart.
- **BCI corner pin visibility:** removed the incorrect requirement that every editable vector object's internal `kind` equal its selection type. Board-shape and hole-cutter records do not necessarily carry those strings, so eligible selected corners were being suppressed. Procedural paths remain excluded. The configured angle threshold still controls only automatic pin visibility.
- **Manual BCI influence:** added a Corner Pin slider immediately below the BCI mode buttons. It adjusts influence on selected BCI nodes and remains available when the angle threshold hides the automatic pin.
- **Magnetic Bézier handles:** expanded the handle hit radius to 28 scaled pixels, retained the anchor coordinates during every handle drag, and guarded symmetric tangent updates when the opposite handle is absent.
- **Workspace-origin selection:** workspace pointerdown now runs in capture phase on the editor root, captures the pointer on the workspace frame and converts starts outside the canvas into clamped canvas-normalized selection coordinates. Square and Lasso both use the same path.
- **Bézier → BCI conversion:** added a modal subdivision dialogue (default 1, range 1–64). One resets selected anchors to sharp BCI and discards the associated Bézier handles. Higher values sample each affected cubic by approximate arc length and insert sharp BCI nodes along every affected segment, with each shared segment processed once for multi-node selections.
- **Regression coverage:** added geometry tests for default reset, four-way curve sampling, multi-node shared-segment handling, and browser smoke checks for control overlap, BCI pin threshold/slider, magnetic handle-only movement, conversion dialogue, and Square/Lasso workspace-origin selection.
- **Verification:** GitHub Actions geometry regression passed; browser smoke run #129 passed on desktop (1365px) and Android-style mobile (390px); package build run #119 passed; source archive backup run #560 passed. The source archive was downloaded and both nested ZIP archives passed integrity checks. Physical Android testing remains outstanding.


## 18.3 Workspace selection and edge performance follow-up — 2026-12-19

- Updated `.js/apps/pcb-editor.js` so the workspace capture handler no longer excludes the canvas. Selection gestures can therefore begin in the workspace and continue across the canvas/board. The canvas pointerdown handler now yields to an already-started workspace selection gesture.
- Select and Node Edit tap mode clears selection when the user clicks/taps within the workspace but outside the canvas.
- Replaced the selected-edge dashed overlay and midpoint marker with a direct solid accent stroke.
- Removed the repeated `vectorSelfIntersectionCount` call from BCI edge pointer movement to reduce interaction latency. This deliberately trades away the previous per-move self-intersection rollback check for that specific edge drag path; validate resulting geometry manually.
- Source commit: `4f9283788d15cac63a3912e5e110e8822dae4d12`.
- Verification: source-level replacement assertions passed during editing. No Node CLI suite, browser automation, mobile touch run, or physical Android test was run in this session. Do not mark the Board layer accepted until those checks pass.


## 18.4 Paired multi-file and standalone review builds — 2026-12-20

- Added `standalone/board-studio.html`, a single-file HTML5 Board Studio review build with the editor CSS and all eight runtime scripts embedded inline. The database is embedded directly rather than using the parent-frame database bridge.
- Added `.tools/build-standalone.mjs` as the repeatable generator. Run `node .tools/build-standalone.mjs` from the repository root after changing `app/pcb-editor.html`, `.js/database.js`, `.js/geometry/*`, or `.js/apps/pcb-editor.js`; commit the generated standalone with the source changes.
- The normal multi-file app remains authoritative. The standalone is a review twin intended to avoid repeated extraction of the testing archive. The current PCB page contains no external image file references; texture uploads are runtime data URLs. Browser storage support for `file://` varies, so serve the HTML locally if persistent IndexedDB storage is unavailable.
- Initial generated file was assembled from the active `main` source at the preceding commit. Static HTML/script-reference verification is still required; no physical Android test is claimed by this change.


## Board interaction update — 2026-12-20
- The shelf now exposes one Select / Edit entry point. Selecting an editable vector enters contextual node-edit mode; shape creation and Boolean operations remain separate quick tools.
- Square and lasso coordinates are intentionally unbounded relative to the document canvas, allowing gestures to start and end in the surrounding workspace.
- BCI-to-Bézier conversion uses only selected source indices, accounts for index shifts from split-node conversions, and restores unselected nodes from snapshots. Newly converted angled handles begin at the anchor (0 px).
- BCI geometry treats explicit `cornerPinDistance: 0` as zero rather than substituting a default. The visible pin is offset by 50 px initially; the offset is adjustable in Interface Settings.
- Edge auto-deselect defaults to 4 s of inactivity, resets during pointer activity, accepts `400 ms`, `2 s`, or plain seconds, and is disabled by `0`.
- Validation still required: run geometry/browser workflows, then test on Android touch. Confirm selected-only conversion and edge timeout behaviour before marking complete.


### Node-edit subtools repair (2026-12-20)
- Restored the context-sensitive node-edit flyout when the unified Select / Edit tool is active; the shape-selection flyout no longer shadows the node-edit branch.
- Added an explicit **Edit nodes and handles** action to the Select flyout. It requires a selected vector, switches into node-edit mode, and exposes the node controls.
- Grouped node selection, transforms, BCI/Bézier conversion, corner-pin controls, point add/delete, and refinement actions inside a native collapsible **Node Edit Subtools** disclosure, open by default and operable on touch and desktop.
- Kept the workspace-wide shape selection behaviour and existing shape/Boolean tools unchanged. Updated the standalone HTML with the same application source and disclosure styling.


### Focused Board-layer MRS and Bézier path pass (2026-12-20)
- Select-tool Move/Resize/Rotate now share one transform-mode resolver with Node Edit. With selected vector nodes, MRS targets those nodes; with no node selection, the same controls target the whole selected vector. Move supports a single selected node as well as multi-node selections.
- Added explicit **Exit to Select** and **Standard tools** actions so Bézier editing cannot trap the user in its submode. Transform buttons toggle off when pressed again.
- Path expansion now curves an edge only when that edge has a live, non-collapsed outgoing handle on its source or incoming handle on its destination (or an explicit Boolean curve control). Collapsed handles and dormant Bézier data on BCI nodes remain straight; BCI corner transitions still use the existing BCI algorithm.
- Added regression coverage for one-sided handles, collapsed handles, and dormant handles on BCI nodes. Canvas colour semantics were deliberately left unchanged in this pass to avoid mixing a visual preference change into geometry repair.


## Inner-edge crop and persistent shrink

The Inspector's inner-padding distance is now a non-destructive crop distance. A cached board-derived mask follows the actual vector board boundary and active hole-cutter boundaries, masking procedural and hand-drawn bus artwork in preview while retaining source paths and creating no contact pads. PNG export applies the same mask to the exported raster. The numeric millimetre field is not constrained by the quick slider range. The explicit persistent Shrink action stores each path's original geometry, scales anchors and control points to the board's projected four-side inset, and reapplies after procedural regeneration; changing crop distance never triggers shrink or regeneration. Procedural generation is passed zero padding so crop distance is not baked into generated coordinates.


## Inspector crop and shrink visibility repair — 2026-12-21

The Shrink paths control is a separate Inspector group, independent of the Inner Edge Crop field, with a touch-sized always-visible button in physical-board mode and explicit On/Off state. The crop mask is constructed in physical millimetres and mapped into the current viewport with separate X/Y scales. Its cache key includes the zoomed/panned board bounds to prevent stale masks. Each board and hole-cutter contour is processed independently, preserving overlapping and nested boundary contributions instead of collapsing them into one compound stroke. This remains non-destructive preview masking; PNG export uses the same renderer. Shrink remains a separate persistent geometry operation and reapplies after procedural regeneration.


## Hole Cutter Layer — foundation pass (2026-12-21)

- Screw cutters are separate editable Hole Cutter Layer objects with concentric guide rings, inner/outer physical diameter metadata, and outer-circle board cut preview. Project save/load includes screw metadata.
- Corner Screws is one modifier with two options: four corners or four side-centre positions. Node-corner target placement excludes Bézier nodes and rejects crowded candidates; target count may be higher than the number of viable positions.
- Board base shapes now support positive/additive and negative/subtractive preview without merging source shapes. Actual mesh Boolean processing at export remains pending.
- Outstanding: per-object diameter editing, snap enforcement, exact half-way placement against real padding boundaries, modifier identity/regeneration, polygon cutter drawing, groups, export mesh Boolean integration, and regression testing.


## 2026-12-22 — Board Boolean and renderer regression stabilisation

- Board rendering now paints positive contours independently, applies negative contours after additive fills, and strokes each contour from its own path. This prevents a negative contour from replacing the complete board outline path.
- Negative contours are applied again after texture/grid drawing so texture cannot repaint cutout regions. Overlapping positive board shapes remain additive.
- Board Boolean operations reject mixed additive/subtractive selections rather than silently producing ambiguous polarity. Same-polarity Boolean results retain their source polarity.
- Browser smoke automation now enters node editing through the unified Select/Edit flyout instead of the retired standalone Edit tool selector.
- Automated validation remains pending; physical Android testing is not claimed.


## 2026-12-23 — Hole Cutter cut-edge rendering and exposed-surface correction

- Applied a distinct warm coloured cut-edge treatment to every Hole Cutter shape and screw cutter, not only screw objects. The effect is rendered independently of the editable screw-guide outlines, so hiding those guides does not remove the visual cut edge.
- Corrected the exposed surface logic: when there is no user-drawn Board shape, cutter openings reveal the workspace checkerboard; when Board geometry exists, openings reveal the underlying canvas colour (and its configured background texture where applicable).
- Kept cutter objects editable and retained the existing Board Boolean implementation. This pass is a rendering/integration correction, not a Board geometry rewrite.
- Updated both standalone review pages with the same active editor source. Browser and physical Android validation are still required; no device test is claimed.


## 2026-12-26 — Backup archive-only repository cleanup

- Reduced the tracked `backup/` tree to ZIP archives only: retained all 21 `.zip` files and removed 914 extracted/non-ZIP files.
- Replaced the recursive source-archive extraction workflow with a read-only validation workflow. New pushes will no longer repopulate extracted backup trees.
- This reduces the checked-out file count and clone working-tree overhead. Git history is preserved, so historical objects remain available and this cleanup does not rewrite repository history.
- The active source tree and standalone review files are outside `backup/` and remain untouched.


## Hole Cutter integration repair — 2026-12-26

- Restored the Hole Cutters shelf with three adjacent controls in this order: **Pin Hole**, **Template Pin**, **Add Shape**. The template selector offers standard (2/4 mm), fine (1.5/3 mm), and mounting (3/6 mm) circular pin presets.
- Pin placements create independent editable screw-hole objects. They can be selected, moved, and have their inner and outer diameters edited independently in the Inspector. Pin snapping is a separate setting from the general canvas snap.
- Reworked cutter rendering to clip the actual cutter footprints and paint the exposed surface: checkerboard when no custom board shape exists, canvas colour/texture when a custom board exists. The previous destination-out clearing approach was removed from this layer renderer because it erased shared canvas pixels rather than reliably revealing the intended surface.
- The coloured cut-edge treatment is retained for both arbitrary cutting shapes and circular pin holes, independently of the optional screw guide rings.
- BCI corner-pin markers are now circular, easier to hit on touch, and their radius/max travel are derived from the current adjacent edge lengths plus the stored corner-pin distance. Geometry edits therefore recalculate the modifier location instead of leaving a fixed detached pin.
- Updated both the multi-file app shell and the standalone HTML review artifact; the standalone embeds the same .js/apps/pcb-editor.js source.
- Validation completed: JavaScript syntax compilation and embedded-source equality check. Browser/touch visual validation and the GitHub browser-smoke workflow are still pending; do not treat the render behaviour as physically device-verified.
- The requested Layer panel double-viewer UI enhancement is not included in this patch. The available earlier project notes specify a single central canvas and collapsible Layer/Inspector panels but do not define what the two views should display or how they should interact. Keep this item open rather than inventing an incompatible layout.
