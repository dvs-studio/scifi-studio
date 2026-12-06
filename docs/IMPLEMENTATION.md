# Sci-Fi Designer Studio — Product Specification & Implementation Plan

**Last updated:** 2026-12-06T05:56:00Z
**Status:** Pen source implementation is committed to main (5b5fb3f40adf499d9d0309158c99e0c07faea671). Existing corner-helper assertions and JavaScript syntax parsing passed in an isolated runtime on 2026-12-06; literal Node CLI checks and real-browser verification remain outstanding. Section 19 is still blocked.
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

Latest section 18 source milestone: 5b5fb3f40adf499d9d0309158c99e0c07faea671 on main (2026-12-02). This does not mean the browser acceptance criteria have passed.

Present in the active source:
- 14-tool shelf; the hand-drawn route control is now labelled Pen while retaining data-tool="bus".
- Successive-click straight-line Pen creation, rubber-band preview, double-click/Enter completion, first-point closure, Escape cancellation, Backspace point removal, and a minimum-length guard.
- StudioPathCorners.expandCorners is the shared stroke expander for procedural and hand-drawn paths. It applies the specified normalized chamfer distance and emits line/quadratic commands for Bevel, Curve, and Inverted.
- Hand-drawn vertex squares, selected-corner sub-handle, three-mode cycle, DOM chip, inspector buttons, corner dragging, Select-tool whole-path dragging, selected-segment insertion, cursor-nearest insertion, and point removal.
- Project load normalizes legacy mode into corner; closed and corner remain in the existing path snapshot.
- Selection rendering calls renderToolOptions; one setTool remains; selecting the procedural tool no longer regenerates the network.
- Procedural paths do not show vertex handles or point insertion/removal in the Edit tool.
- Helper and plain Node assertion file are present at .js/geometry/path-corners.js and .js/geometry/path-corners.test.js.

Still incomplete or unverified:
- Node CLI syntax checks and execution of the Node test file have not been run.
- No real browser verification of gestures, selection, chip placement, save/reload, responsive layout, or console errors.
- The procedural generator remains the starter lane generator; cutter rendering remains a raster preview.
- Boolean cutter resolution, procedural pads/popovers, appearance, gallery PNG placement, MPCB reconciliation, Blender export, and the AI package are later phases and were not started.
- Existing shell/runtime browser verification, strict file:// persistence, and cross-app database behaviour remain unverified.

backup/ was not modified during the pen implementation.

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

## 19. Procedural generator programme — blocked until section 18 is verified

Study, then reimplement. Do not paste the reference files into the active app.

| Reference | Take | Leave |
|---|---|---|
| `backup/assistant-original/Sci-Fi_Designer_Development_01-extracted/shared/line-engine.js` function `routedField` | Grid pitch that divides the tile; 8-direction steps ordered straight, then ±90, then ±45; node occupancy; diagonal cell orientation; mid-path branches; `trackRuns` seam split that restarts a run on the opposite edge, including the two-event case when one step crosses both x and y | Its DOM, palette, contour chunking, and the UI shell around it |
| `backup/github-original/line-generator.js` function `generate` | Seeded walk and the idea of ending a polyline at the tile boundary and continuing at the wrapped coordinate | The companion built by adding the same offset to x and y; the page controls; glow rendering |

Target module `.js/geometry/procedural-field.js`:

```js
function generateField(settings) {
  // settings: { seed, count, spacing, width, paddingX, paddingY, seamless }
  // returns { paths: [{kind:'procedural', editable:false, points:[{x,y,corner:'bevel'}], junctions:[{x,y}]}], pads: [] }
}
```

- One LCG or mulberry32 from `settings.seed`. No `Math.random`.
- Physical: grid origin is `(paddingX, paddingY)` and the far edge is `1 - padding`. Seamless: origin is 0, indices wrap, padding is ignored.
- Degree-2 vertices go through `expandCorners` as bevel. Degree ≠ 2 is stored in `junctions` and drawn as a junction disc so it cannot be mistaken for a chamfer or for an accidental crossing.
- If the next step's node is owned, the track stops. No overlap repair pass that shoves lines around.
- Optional companion: offset each segment by its normal, chamfer with the same expander, drop the companion if it comes within the clearance of another track.
- `buildPattern` deletes and replaces `kind==='procedural'` only.
- 3×3 preview translates the split runs. It is not a second generator and not a scaled screenshot.

## 20. Cutter and procedural pad programme — blocked until section 19 exists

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

## 21. Remaining product, in the order to programme it

Do not start these while 18–20 are open.

1. **Line stamps.** Editable shape, position, rotation, size. Export unions a stamp onto the bus it is tied to. Until the tie exists, do not claim the stamp is part of the copper.
2. **Gallery PNGs as components.** The shared database already has an asset API; the editor and the gallery must use that one instance. Pad definitions are normalized to the image, named, and transformed with the component. They are not section 20 pads.
3. **Connector items.** Physical pad record and logical terminal record may share coordinates. Two fields, not one enum pretending to be both.
4. **Footprints.** Rebuild the derived outline when pad definitions change. Keep a separate user-edit overlay.
5. **Scatter.** Independent seed per item. One item's regenerate must not reseed another.
6. **Appearance.** Gradient stops, stop positions, angle, and shift for bus copper only, with an export disable. Emboss pass and glow pass are separate. Two tiling images: board, and bus. The PNG must show whichever of those is enabled.
7. **MPCB.** Diff historical manifests under `backup/` before renaming the current snapshot. Preserve unknown keys.
8. **Blender JSON and the AI handoff package.** Run resolution once at export, using `resolveProcedural` and the pen expander, not on pointer move.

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
