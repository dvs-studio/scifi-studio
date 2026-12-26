# SCI-FI DESIGNER STUDIO — AUTHORITATIVE AGENT HANDOVER

**Last updated: 2026-12-21**
**Repository:** dvs-studio/scifi-studio (main; only active development line)
**Purpose:** Current product and engineering source of truth. Read this document, `docs/IMPLEMENTATION.md`, and `docs/conversation/CONVERSATION_LOG.md` before changing the active application.

## 0. Current work order — read this before writing code

- Work directly on `main` for all normal development. Do not create or use parallel development branches. After any temporary test operation, return to `main` before continuing.
- The repository still has two historical refs (`project-consolidation/backup-and-handover` and `repair/board-vector-touch-first`). The current GitHub connector does not expose a branch-delete operation; do not write to these refs. Delete them through GitHub branch settings when available.
- Latest application work is on main at `4d61a4d`; geometry and desktop + Android-style browser smoke passed. The package build and source archive extraction also passed on `36e5221`. Physical Android testing remains required.
- Board-layer focus: one intelligent Select / Edit tool (shape selection first, contextual node editing for editable vectors); keep shape creation and Boolean actions independent. Lasso and rectangular selection use unbounded workspace coordinates. BCI conversion must be scoped to selected nodes only; new BCI influence is explicitly zero, with a configurable 50 px visual pin offset. Angled Bézier conversion starts with both handles collapsed at the anchor. Edge selection auto-clears after 4 s of inactivity by default; `0` disables it, and settings accept seconds or milliseconds.
- Keep the multi-file project authoritative and regenerate `standalone/board-studio.html` from it for every Board-layer change.
- Keep BCI and Bézier metadata coexisting. Use active representation to show the matching control set; only enable modifier controls after Edit Controls is explicitly selected. Normal node movement must remain available without enabling Edit Controls.
- Keep Hole Cutter separate and do not expand its feature scope until Board authoring is accepted.
- Always provide a packaged source artifact from the latest main commit after substantial updates, with the exact source commit and CI/manual verification status.

## 0.2 Workspace selection and edge feedback repair (2026-12-19)

- Workspace selection pointer handling now includes the canvas surface instead of excluding it. A single captured gesture can start in the surrounding workspace and continue across the canvas/board without the canvas pointer handler replacing it.
- In Select and Node Edit tap mode, clicking or tapping in the workspace outside the canvas clears the current selection.
- BCI edge dragging no longer runs a full vector self-intersection scan on every pointer move. The selected edge is highlighted with a single solid accent stroke rather than a dashed overlay plus marker.
- This is a performance-oriented trade-off: BCI edge dragging no longer performs the previous per-move self-intersection rollback check. Geometry still needs browser/touch regression testing.
- Source commit: `4f9283788d15cac63a3912e5e110e8822dae4d12`. Static source review only; no real-browser or physical Android test has yet been run.

## 0.1 Latest Board interaction pass

Square/Lasso can start in the workspace outside the canvas. A node tap selects; a configurable hold delay (300 ms default) differentiates a subsequent drag from double-tap. Edit Controls gates BCI pins and Bézier tangent manipulation. Standard nodes show BCI controls; Bézier nodes show tangent modes plus Convert to BCI. Select and Node Edit have local Move/Resize/Rotate modes. Pan/Zoom/manual zoom are below Undo/Redo. Multi-node Smooth appears beside Reduce and rolls back self-intersecting results. Geometry regression and desktop + Android-style browser automation passed on `4d61a4d`; package build and source archive extraction passed on `36e5221`. Physical Android testing remains required.

## 1. Important correction: build the product the user described

The user has repeatedly corrected work that merely ports or decorates the old PCB editor. The active application must be an independently designed application. Historical projects are references for capabilities, algorithms, formats, and assets only. Do not transplant their page markup, styling, controllers, or shell into the active app. Preserve all historical sources under backup/ and do not modify them.

Do not mistake a starter implementation for the finished product. Report what is actually present and what remains incomplete. Static source checks are not browser verification.

## 2. Product purpose

Sci-Fi Designer Studio is a local-first, browser-based 2D PCB artwork and board-layout studio. It serves two related but distinct workflows:

1. **Physical PCB artwork/layout:** compose artwork within a configurable board boundary, with inner safety padding and board-aware placement.
2. **Seamless circuit-surface artwork:** create tileable circuit patterns on a canvas whose opposite edges connect continuously using true wrap-around topology.

The project is for visual design and editable artwork. Do not imply electrical rule checking, circuit simulation, manufacturability, or electrical connectivity unless those capabilities are separately implemented and validated.

The standalone Seamless Image Editor is already a separately built web app. Cross it off the active Sci-Fi Designer Studio implementation list: do not rebuild or implement a second standalone texture editor here. Integration of that existing app is deferred to a later, explicitly scheduled integration phase. Do not merge its editor engine into the PCB geometry engine.

## 3. Mandatory design principles

- Build a new application, not a reskinned or copied legacy page.
- Keep physical-board and seamless workflows distinct in their boundary behaviour while sharing the same underlying procedural geometry services.
- Keep procedural buses and hand-drawn buses as separate editing workflows over a shared geometry foundation.
- Preserve source geometry and editable project data. Modifiers must not destructively erase the original paths.
- Keep visual layer order distinct from internal dependency and rendering/processing order.
- Every visible control must perform its named function. Do not add decorative or inert controls and do not claim a feature exists merely because its button or setting is visible.
- Design for landscape-first mouse and touch use, with a responsive mobile/portrait arrangement.
- Prefer clear, compact contextual controls over permanently expanding every setting into the workspace.
- Inspect and reconcile existing MPCB schemas and source versions before finalizing compatibility or migration.

## 4. Intended workspace and interaction design

The workspace should be a purpose-built editor, not a generic form page.

### Main layout
- A persistent shared header provides studio identity, app navigation, and global actions.
- A context-sensitive top tool shelf exposes the active tool's relevant commands and quick settings.
- The central area is the main board/canvas editor and should receive the largest usable space.
- A left-side layer dock manages the ordered design layers, visibility, selection, grouping, and layer-level operations.
- A right-side collapsible inspector/subpanel shows settings for the selected tool, object, group, or layer.
- A compact bottom-left configurator/quick-options area provides frequently used context controls without replacing the full inspector.
- A shared asset gallery/lightbox is used to browse and inspect PNG assets and component artwork.
- Panels should collapse or expand without losing the editing context. Provide an uncluttered landscape/tablet layout and a usable portrait/mobile layout.
- Support mouse and touch, including right-click context menus and equivalent long-press menus.
- Support object/layer grouping and independent pan/zoom locks where appropriate.
- Selection, transform, and inspection should be predictable and consistent across object types.

### Contextual settings
Settings should be organized by purpose, normally Geometry, Appearance, Behaviour, and Advanced. Show only settings relevant to the active tool/object/layer. Provide quick options for common actions and a fuller inspector for detailed changes. Do not let settings panels consume the entire layer list or canvas.

### Tool shelf
The tool shelf is a real editing surface, not merely a row of shortcuts. Each tool must have a complete interaction lifecycle: activate, create/select, edit, configure, move/transform where relevant, duplicate, delete, and persist. The present 14-tool shelf is only a starter subset of the intended editor.

## 5. Board layer: physical and seamless modes

Both workflows are configured through the Board layer.

### Physical-board mode
- Define board dimensions and a visible/usable board boundary.
- Provide configurable inner padding; procedural geometry and relevant placement must respect this safe inset.
- Keep generated geometry within the board boundary and padding rules.
- Holes and cut-outs must affect the board/background as intended.

### Seamless mode
- Disabling the physical board boundary changes the canvas into a seamless design surface.
- Use true toroidal topology: content leaving one edge continues at the opposite edge.
- Do not mirror, reflect, or simply repeat disconnected edge fragments.
- Do not apply physical-board inner padding in seamless mode.
- Offer an optional 3×3 tiled preview so continuity can be inspected around all four edges and corners.
- Holes and background treatments must remain seamless too.

The physical and seamless modes must share core geometry and validation code but must not share incorrect boundary constraints.

## 6. Shared procedural bus geometry engine

Create one deterministic geometry foundation for procedural buses in both modes.

### Pattern capabilities
- Straight paths and controlled turns.
- Smooth curved paths and offset/companion contours.
- Branching patterns with deliberate junctions.
- Repeating contours and structured circuit-like patterns.
- Configurable spacing, width, density, seed, and other geometry parameters as appropriate.
- Predictable regeneration: identical inputs and seed produce identical output.

### Quality requirements
- Avoid tangled, noodle-like, random-looking paths.
- Prevent unintended overlaps and intersections; allow only explicitly designed junctions.
- Maintain valid spacing and offsets around bends.
- Handle endpoints, branches, junctions, and edge crossings deliberately.
- Split/rejoin paths at seamless boundaries so the 3×3 tile view has no discontinuities.
- Physical-board geometry must respect boundary and inner-padding rules.
- Share geometry algorithms, offsets, seam logic, and collision validation instead of allowing separate generators to drift apart.

The separately built Seamless Image Editor may be consulted as a visual reference only. Its standalone engine is out of this repository's current implementation scope; integration is deferred.

## 7. Hand-drawn bus and handle editing

Hand-drawn buses use their own creation and editing workflow while sharing the geometry model and rendering services.

- Replace visible Bezier anchor/tangent widgets with simple draggable handles suitable for touch.
- Each handle supports three distinct modes: **Curve**, **Inverted**, and **Bevel**.
- Curve creates a smooth bend; Inverted reverses the curve direction/behaviour; Bevel creates a corner treatment rather than a smooth curve.
- Users should be able to select and drag handles, insert or remove points, and configure path width/appearance.
- Do not expose conventional Bezier tangent controls as the primary interaction.
- Editing a hand-drawn bus must not unexpectedly regenerate or alter procedural buses.

## 8. Line cutters and line stamps

### Line cutters
- A cutter is an editable shape/modifier that behaves like an eraser/Boolean cutter on **procedural buses only**.
- It must not cut hand-drawn buses, board artwork, holes, components, or unrelated layers.
- Keep source procedural paths intact; cutter geometry and its settings remain editable.
- Support the intended cutter shapes and direct manipulation/resize.
- Apply the modifier consistently in the canvas preview and resolved export.
- Seamless mode must wrap cutter influence across edges correctly.
- A raster mask used as a temporary preview is not equivalent to the required final vector/geometry Boolean operation. Label such a preview honestly until resolved geometry is implemented.

### Line stamps
- Reusable geometric shapes can be placed on or associated with buses.
- Stamp placement, size, orientation, and shape remain editable.
- During final geometry resolution/export, stamps merge into the correct bus geometry rather than remaining unrelated decorative overlays.

## 9. Appearance and material controls

### Bus gradient editor
Provide an optional CorelDRAW-style gradient editor for bus lines only:
- Add and remove colour stops.
- Edit each stop's colour and position.
- Set gradient angle.
- Shift/offset the gradient.
- Apply the gradient consistently to the intended bus lines.
- Allow the gradient to be disabled for export when required.

Do not apply this bus-only editor indiscriminately to the board/background or imported component art.

### Embossing, glow, and texture
- Embossing is a distinct effect and must not be substituted with glow.
- Embossing and glow have separate controls and independent behaviour.
- Allow an independent seamless texture input for the board/background.
- Allow a separate independent seamless texture input for bus lines.
- Preserve texture tiling and edge continuity in seamless mode.
- The initial PNG output must actually reflect the chosen gradient, texture, and emboss settings; these cannot be nonfunctional placeholders.

## 10. Layers and their intended visual order

The requested visual stack order is:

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

Layer visibility and selection must affect the corresponding rendered collections. Keep this user-facing order separate from internal modifier dependency order. The editor must support layer visibility, selection, and relevant layer settings; grouping and locking should be added without breaking object-level editing.

## 11. Components, contact pads, terminals, and footprints

### Component assets
- Components are PNG images managed through the shared gallery/database.
- The gallery should provide asset browsing, preview/lightbox, categorization, tags, descriptions, and metadata editing.
- Asset deletion should be soft-delete/archive with restore. Do not destroy an asset still referenced by a saved project or another record.

### Named contact pads
- Each component asset can define multiple individually named contact points/pads.
- Store pad positions in normalized image-relative coordinates so they remain valid at different display sizes.
- Pad points follow component translation, rotation, and scale.
- Pad points are usable as snap targets when placing connectors and other relevant objects.
- Store pad type and optional shape/dimensions as metadata where needed.

### Connector Items
- Connector Items are independent terminal objects, not complete component footprints.
- Distinguish a physical conductive pad from a logical terminal. They may occupy the same location, but they are not the same concept.
- Connector placement should support pad/terminal relationships and snapping without forcing a connector to represent an entire component.

### Footprints
- Generate an editable footprint boundary from the component's contact-pad arrangement.
- Keep the footprint linked to the component asset identity and associated text/name.
- Footprint geometry should update when the underlying contact-pad definition changes, while preserving intentional user edits where appropriate.
- Component art, pads, terminals, footprint outline, and text should remain separately understandable/editable.

## 12. Scatter system

- Scatter points are independent objects/settings, not one global random cloud.
- Each point or scatter group has its own seed and settings.
- Regenerating one scatter item must not perturb the positions of unrelated items.
- Respect board padding in physical mode and wrap correctly in seamless mode.
- Provide contextual geometry/appearance/behaviour controls.

## 13. Shared gallery and local database

The editor and gallery must use one shared local database API. Neither should maintain a separate component catalogue.

Store versioned records for:
- PNG assets and stable relative paths under contents/.
- Asset names, descriptions, categories, tags, and dimensions.
- Named normalized contact-pad definitions.
- Footprint metadata and relationships.
- Projects and references to assets.
- Settings and soft-delete/restore state.

Use IndexedDB where supported, a guarded fallback where available, and JSON export/import as a portable recovery path. Do not promise that browser storage is reliable in every strict file:// context. The shell owns the shared database instance; the editor and gallery access it through the common API/bridge.

## 14. Export and project formats

### PNG
PNG is the first basic visual export. Allow selecting which design layers are included. The intended composition places board/background underneath buses, components above buses, and relevant footprints, component text, contact details, and labels in their proper visual positions. The exported image must reflect active appearance controls.

### MPCB
MPCB is the authoritative editable project format. Preserve editable vector paths, layer structure, modifiers, component identities/transforms, pad definitions, footprint relationships, scatter settings/seeds, board mode/dimensions, and appearance settings. Inspect and reconcile existing MPCB versions/schemas before designing migrations. Do not silently discard unknown legacy fields.

### SVG
Do not add standalone SVG export in this stage. Preserve editable vector data in MPCB instead.

### Blender
Blender export should receive resolved flat 2D geometry plus structured JSON metadata for component identity and transforms. Resolve geometry at save/export time rather than continuously rebuilding expensive 2D/3D Boolean results during every interactive edit.

### AI generation handoff package
Provide:
- AI-Generation-Prompt.md
- Material-Map-Instructions.md
- Project-Summary.json
- Component-Reference-Collage.png (numbered/identifiable component references)
- PCB reference image or seamless texture reference

The package must describe the actual exported project and component mapping, not invent missing component information.

## 15. Repository architecture and runtime contract

Keep the active repository structure purposeful:
- Root: index.html, logo.svg, header.html, footer.html.
- header.html: shared header and embedded general UI CSS.
- .js/: app loader, shared database/bridge, navigation, and application modules.
- app/: replaceable application body documents, including pcb-editor.html and gallery.html.
- gallery/style.css: gallery-specific styling only.
- contents/: PNG assets and portable database/catalogue data.
- backup/: preserved historical source versions and archives; reference only.

HTTP/local-server/hosted mode loads the selected app document and replaces the application body mount while retaining the shared shell. Strict file:// mode must use a browser-compatible local document/frame fallback; do not assume local fetch is permitted. Both modes must expose the same shared database behaviour as far as browser security allows. Resolve asset paths correctly when hosted in a subdirectory.

## 16. Current active implementation — honest status snapshot

This section describes the last recorded repository inspection, not a claim of a fresh browser test.

### Active starter implementation
- New shell, app loader, database module/bridge, PCB editor page/controller, and gallery page/controller exist.
- Dedicated Tool Shelf is above the Layer Stack in the left dock.
- Current shelf includes 14 tools: Select, Move, Edit handles, Board, Procedural bus, Pen, Line cutter, Line stamp, Hole, Component, Connector, Scatter, Component text, Manual label.
- Starter interactions include object selection/movement, procedural bus generation, a straight-line multi-click Pen for hand-drawn paths, chamfered corner geometry through StudioPathCorners.expandCorners, corner dragging, whole-path arrangement with Select, a sub-handle mode cycle, a single-corner Bevel/Curve/Inverted chip and inspector controls, point insertion/removal on the selected or cursor-nearest segment, cutter preview masks, stamps, holes, component marker placeholders, connector markers, scatter points, text/labels, duplicate/delete, layer visibility, board/seamless toggle, zoom/pan, project save/load, and PNG export code. Procedural paths are read-only in the Edit tool.
- Shared database and file-mode bridge are implemented in source.

### Important gaps — do not claim complete
- Procedural generator is a starter lane-based implementation, not the final shared geometry engine.
- True toroidal path splitting/rejoining, seam-aware offsets, robust branch/junction construction, collision/intersection avoidance, and quality validation remain incomplete.
- Cutter currently uses raster destination-out masking for procedural-bus preview. This is not the final editable vector Boolean resolution, and seamless cutter wrapping is not complete.
- Components are simple marker placeholders, not full PNG-backed asset placement with normalized contact-pad snapping.
- Connector/pad/terminal relationships and editable generated footprints are not complete.
- Full gradient-stop editor, separate emboss/glow, independent seamless board/bus textures, and final export parity remain incomplete.
- Line stamps are starter objects; merging them into resolved bus geometry is not complete.
- Scatter independence and advanced grouping/locking/transform workflows need full implementation and tests.
- MPCB compatibility/schema reconciliation, Blender export, and the AI handoff package remain future work.
- Undo/redo and robust object transform handles are not yet complete.

### Checks recorded from the last implementation pass
- JavaScript syntax parsing passed for the active editor controller, database, bridge, and app loader.
- Static checks confirmed 14 shelf tool types and handler names, handle modes, cutter mask code, inspector bindings, and 10 layer visibility keys.
- No real browser validation is recorded for this pass. Mouse/touch behaviour, responsive layout, HTTP app switching, strict file:// operation, IndexedDB persistence, save/load round-trip, and PNG export still require actual browser testing.

## 17. Agent workflow and quality gate

Before modifying code:
1. Read this handover, docs/IMPLEMENTATION.md, and docs/conversation/CONVERSATION_LOG.md.
2. Inspect the active files and relevant preserved sources; never infer runtime behaviour from documentation alone.
3. Confirm the task against the product requirements above.
4. State the intended change briefly, then implement it.
5. Do not replace the new app with legacy code or make a broad redesign without the user's direction.

After meaningful work:
- Update this handover, docs/IMPLEMENTATION.md, and docs/conversation/CONVERSATION_LOG.md together.
- Record exact files changed and commit identifiers.
- Separate static checks, automated tests, browser tests, and untested claims.
- Never say “implemented” when only a placeholder, preview mask, or visual mock-up exists.
- Keep progress updates concise and factual.


## 18. Existing Pen and hand-drawn path contract — browser QA remains outstanding

This section is the build specification for the next agent. Implement it in the active application (`.js/apps/pcb-editor.js`, `app/pcb-editor.html`, and a new pure helper `.js/geometry/path-corners.js`). Do not copy legacy editor code into these files.

### 18.1 What the user asked for, in implementation terms

The hand bus tool must become a normal straight-line pen:

- Each click plants a corner. The segment between two clicks is straight. There is no drag-out bezier, no tangent widget, and no automatic orthogonal elbow.
- After the path exists, the user arranges it by dragging a corner, or by dragging the whole path.
- A corner that joins exactly two segments is **always chamfered** until the user changes that one corner.
- Changing a corner is done from a **sub-handle** on that corner, and from a **toggle that appears only when a single corner is selected**. The three states are Curve, Inverted, and Bevel. Each state changes the stroked geometry.
- Procedural buses are not part of this tool. The pen and the handle editor must not move, insert, or restyle their vertices. Say so in the status line if the user clicks one.

### 18.2 Defects that must be fixed in this same phase

These are confirmed by reading `.js/apps/pcb-editor.js` on `main` at commit `3d9142e` (the file is 462 lines). They block any claim that selection or the pen works.

1. `selectObject` (around the `renderObjectOptions()` call) and `openProject` call `renderObjectOptions`. That function does not exist. The real function is `renderToolOptions`. Selecting an object throws `ReferenceError` and aborts the handler. Replace every `renderObjectOptions` call with `renderToolOptions`. Do not leave both names unless one is a one-line alias of the other.
2. `function setTool` is declared twice in the same scope. The second declaration replaces the first. The live one regenerates the procedural network whenever the procedural tool button is clicked (`if(tool==='procedural')buildPattern()`). Delete the dead first declaration. The surviving function must update the shelf help, the canvas tool label, and the inspector, and it must **not** regenerate geometry as a side effect of selecting a tool. Regeneration stays on the explicit Generate / Regenerate controls.
3. `addNode` searches for the shortest segment and inserts there. That is the wrong segment. Insert on the segment after the selected vertex, or, if no vertex is selected, on the segment closest to the last pointer position. Store the new point's corner as `'bevel'`.
4. The current hand-bus pointer handler commits a whole path on the second click and optionally inserts an orthogonal elbow from `#tool-bus-routing`. Remove that two-click behaviour and the orthogonal/diagonal routing control. The pen described below replaces it.
5. The edit tool currently calls `nearestVertex` on any path, including `kind:'procedural'`. Guard it. Procedural paths are read-only in this phase.

### 18.3 Data model

Hand-drawn paths stay inside `state.paths` with `kind:'handdrawn'`. Do not invent a second list.

```js
{
  id: string,
  kind: 'handdrawn',
  name: string,
  width: number,          // existing millimetre-ish width field; do not invent a new unit system
  color: string,
  closed: false,          // true only if the user closed the pen on the first point
  points: [
    { x: number, y: number, corner: 'bevel' | 'curve' | 'inverted' }
  ]
}
```

Rules:

- Coordinates stay normalized, 0..1, in the same space `toNormal` already uses. Physical padding continues to clamp placement. Seamless mode continues to use no padding inset.
- `corner` is meaningful only for a vertex with two neighbours: an interior vertex of an open path, or any vertex of a closed path. Endpoints of an open path have no corner. Ignore their `corner` value when stroking.
- Default for every new interior vertex is `'bevel'` (the chamfer). Never default a new corner to `'curve'`.
- Read old saved points that still use `mode` instead of `corner`: `corner = point.corner || point.mode || 'bevel'`. Write `corner` from now on. Keep reading `mode` so existing projects do not snap back to a missing field.
- A path with fewer than 2 points must not remain in `state.paths`.

Procedural records are unchanged in this phase except that the editor refuses point edits. Do not delete them and do not change `buildPattern` except to stop calling it from `setTool`.

### 18.4 Pen state machine

Keep the tool id `data-tool="bus"` so the shelf button does not need a new id. Change its visible label from "Hand bus" to "Pen". The top command-bar bus button uses the same tool.

State fields to add on the editor state object:

```js
pen: null
// null, or { points: [{x,y,corner}], closed:false }
```

Remove the old `pendingStart` two-click pair. Escape, save, and tool changes must cancel `pen` the same way they cancelled `pendingStart`.

Transitions, all on primary pointer (button 0), mouse and touch:

| Current | Event | Result |
|---|---|---|
| `pen === null` | pointerdown on empty board or on a non-path | Start `pen.points = [point]`. Status: "Click to add corners. Double-click, Enter, or click the first point to finish." |
| drawing, last segment longer than 0.012 | pointerdown not near the first point | Append `{x, y, corner:'bevel'}`. The previous free end is now an interior vertex and therefore chamfered. Rubber-band continues from the new point. |
| drawing, `points.length >= 3` | pointerdown within 0.02 of the first point | Set `closed:true`, commit the path, clear `pen`, select the new path with no vertex selected. |
| drawing, `points.length >= 2` | double-click | The double-click's second click must not also append an extra duplicate point. Commit what is already placed (if the first click of the double-click added a point, keep that one point). Clear `pen`. Select the path. |
| drawing, `points.length >= 2` | Enter | Commit without adding a point. |
| drawing | Escape | Discard `pen`. Do not touch committed paths. |
| drawing | Backspace, target not an input | Remove the last point. If none remain, `pen = null`. |
| `pen === null`, a hand path is selected, pointerdown within 0.02 of one of its open endpoints | | Continue that path: remove it from `state.paths` into `pen` (or edit it in place — pick in-place). New clicks append at that end. If the user grabbed the start point, reverse the array first so new points append. |
| any | tool change, mode switch | If `pen` has ≥ 2 points, commit it. If it has 1 point, discard it. |

Rubber-band: while `pen` is active, `pointermove` stores `pen.cursor` and `render` draws a straight preview segment from the last planted point to the cursor. Snap uses the existing `state.snap` grid (0.025). The preview is a straight line, never a curve.

Commit builds:

```js
{
  id: uid('hand-bus'),
  kind: 'handdrawn',
  name: 'Pen ' + (handCount + 1),
  points: pen.points.map(copy),
  closed: !!pen.closed,
  width: state.busWidth,
  color: state.colors.bus
}
```

Reject the commit when the total polyline length is ≤ 0.015, so a double click in one place does not create a dot.

### 18.5 Arranging

- Select tool, pointerdown on a hand path stroke: select the path, `selectedVertex = -1`. pointermove with the button held drags the **whole path** by the delta from `toNormal` (this is "dragging around to arrange"). Do not require the separate Move tool for this. Keep the Move tool working as it does now for every object type.
- Select tool or Edit tool, pointerdown on a vertex dot of the selected hand path: set `selectedVertex` to that index and drag **that corner only**.
- Edit tool, pointerdown on a hand stroke but not a vertex: select the path and clear the vertex. Do not drag the whole path from Edit unless the user then uses Select or Move. Edit is for corners.
- Dragging never changes `corner`. A chamfer stays a chamfer while its vertex moves.
- Procedural, cutter, hole, stamp, connector, scatter, label, component: selection and move stay as they are, except procedural vertices do not drag.

### 18.6 Sub-handle and the single-select toggle

Show corner chrome only for the selected hand-drawn path.

- Every vertex of that path draws a small square on the vertex (existing idea, about 8px). Endpoints and interior vertices both get the square, because both can be dragged.
- The **sub-handle** is drawn only when `selectedVertex` points at a vertex that has two neighbours. One vertex at a time. No multi-select in this phase.
- Place the sub-handle 22 CSS pixels from the vertex along the outward angle bisector. Compute the bisector from the previous point, this point, and the next point in normalized space, convert the vertex to pixels, then step 22px in the bisector's pixel direction. If the two segments are almost colinear (cross product near 0), offset along the left normal of the incoming segment so the sub-handle does not sit on the stroke.
- Draw it as a 7px circle, smaller than the vertex square. Bevel: amber fill. Curve: mint fill. Inverted: hollow mint ring. It must be visibly not a tangent line. Do not draw a handle line back to the vertex longer than a 1px stem, and do not draw a second tangent.
- pointerdown on the sub-handle (hit radius 12px, tested **before** the vertex) does not drag. On pointerup, if the pointer moved less than 6px, cycle that vertex: `bevel → curve → inverted → bevel`. If the pointer moved further, leave the mode unchanged and do not move the vertex. The sub-handle is a button, not a geometry handle.
- **Toggle on single select:** when, and only when, one eligible corner is selected, mount a DOM chip inside `#canvas-stage` (not drawn solely on the canvas, so touch targets stay large):

  `[ Bevel ] [ Curve ] [ Inverted ]`

  Position it just beyond the sub-handle, at least 32px tall, `pointer-events: auto`. The active mode has the existing `.active` treatment. Clicking a button sets `points[i].corner` to that mode. It does not cycle through the others. The chip and the sub-handle and the inspector button group are three views of the same field. Changing any one updates the other two and calls `render`.
- Hide the chip when no eligible corner is selected, when the tool is Pen and a stroke is in progress, and on touch-scroll of the panel. Reposition it inside `render`.
- Inspector: keep the existing three-button group, but bind it to `point.corner`, and show it only for an eligible selected vertex. Remove the hint that tells the user to pick a mode before drawing. New corners are always bevel; the mode is a per-corner edit.
- Endpoints: no chip, no sub-handle. Status text: "Open ends have no corner. Select a corner that joins two segments."

### 18.7 Corner geometry — one shared function

Create `.js/geometry/path-corners.js` as a browser global `StudioPathCorners` with no DOM access. The editor stroke, the rubber-band commit preview, and any later export flatten must call it. Do not reimplement the chamfer inside `drawPath`.

```js
// points: array of {x,y,corner}, closed: boolean
// returns a polyline/curve list in the same coordinate space:
// [{type:'M', x, y} | {type:'L', x, y} | {type:'Q', cx, cy, x, y}]
function expandCorners(points, closed) { /* ... */ }
```

For each vertex B with neighbours A and C (wrap indices when `closed`):

```
AB = distance(A, B);  BC = distance(B, C)
if AB < 1e-6 or BC < 1e-6: emit a line to B and continue
d = min(0.35 * min(AB, BC), 0.08)     // 0.08 is in normalized board units
U = (B - A) / AB                       // unit incoming direction
V = (C - B) / BC                       // unit outgoing direction
P1 = B - U * d
P2 = B + V * d
```

- `bevel`: line to P1, line to P2. This is the chamfer. It is the default for every vertex that joins two segments, including procedural vertices later. The user called this chamfer; the stored value remains `'bevel'` so existing inspector labels stay valid.
- `curve`: line to P1, then a quadratic from P1 to P2 with control point B. The bend passes through the corner.
- `inverted`: line to P1, then a quadratic from P1 to P2 with control point `B' = P1 + P2 - B` (B reflected across the chord P1P2). The bend bows to the opposite side of the corner. There is no user-positioned tangent. The amount of inversion is fully determined by A, B, and C.
- Then continue. The final open endpoint is a line to the last point. A closed path returns to its first expanded point and closes.

`d` shrinks on short segments so a chamfer cannot invert the segment or cross the next corner. When `min(AB, BC)` is under `1e-4`, skip the corner treatment and line to B.

Stroke the expanded commands with `lineCap = 'butt'` and `lineJoin = 'miter'`. Butt caps keep chamfers readable. Do not use `lineJoin = 'round'` as a substitute for the bevel mode; a round join would hide whether the mode actually changed.

`drawPath` becomes: expand, map every command through `toPixel`, `moveTo` / `lineTo` / `quadraticCurveTo`, stroke. Selection chrome is drawn after the stroke, from the raw vertices, not from P1/P2.

Hit-testing a hand path uses the raw point polyline (distance to segment), not the expanded chamfer, with the existing 0.032 normalized tolerance. That keeps picking stable when the mode changes.

### 18.8 Insert and delete points

- Add point: if a vertex i is selected and i is not the last point, insert at the midpoint of segment i → i+1. If the path is closed and the last vertex is selected, insert between last and first. New point `corner:'bevel'`. Select the new point so its sub-handle appears.
- If no vertex is selected, insert on the raw segment closest to the last pointer sample.
- Remove point: allowed when the path would still have at least 2 points. Removing an endpoint is allowed. If fewer than 2 points would remain, delete the whole path instead. After removal, clear `selectedVertex` if it now points past the end.
- These actions apply only to `kind:'handdrawn'`.

### 18.9 What this phase must not change

- Do not replace `buildPattern`.
- Do not change cutter rendering. It is still a raster preview. Do not describe it as finished boolean geometry.
- Do not add the contact-pad popover.
- Do not add gradient stops, emboss, glow, or texture uploads.
- Do not import gallery PNGs into the component tool.
- Do not modify anything under `backup/`.
- Do not add a second editor page or a new root stylesheet. General UI rules stay in `header.html` only if the shell itself needs them. Pen-chip CSS belongs in the `<style>` of `app/pcb-editor.html`, which is the application document, not a new root CSS file.

### 18.10 Files

| File | Action |
|---|---|
| `.js/geometry/path-corners.js` | Create. Pure `expandCorners`. Attach `window.StudioPathCorners`. |
| `app/pcb-editor.html` | Load the helper before `pcb-editor.js`. Relabel the shelf and command-bar hand-bus control to Pen. Add an empty `#corner-toggle` chip container inside `#canvas-stage`. Style the chip. |
| `.js/apps/pcb-editor.js` | Pen state machine, sub-handle, chip, drag-to-arrange, call `expandCorners`, fix the three defects in 18.2, block procedural vertex edits. |
| `docs/AGENTIC_HANDOVER.md`, `docs/IMPLEMENTATION.md`, `docs/conversation/CONVERSATION_LOG.md` | Update after the code lands, with the real commit and the real test results. |

`index.html` does not need a new script if the editor document loads the helper itself. Check the loader: HTTP mode injects the app body. A script tag inside `app/pcb-editor.html` may not re-execute if the loader only copies markup. If that is the case, load `path-corners.js` from the shell next to the editor controller, or have the editor controller define the helper only once. Verify which of those the loader actually does before choosing. Do not assume a script tag in the injected body runs.

### 18.11 Implementation order inside the phase

1. Fix `renderObjectOptions` and the duplicate `setTool` first, so the existing board can select an object without throwing. Verify in a browser before rewriting the pen.
2. Add `expandCorners` and switch `drawPath` to it, still reading `corner || mode || 'bevel'`. Confirm the three modes look different on an existing path.
3. Replace the two-click bus handler with the pen state machine. Remove orthogonal routing.
4. Add vertex drag on the Select tool and the sub-handle plus DOM toggle.
5. Block procedural vertex hits in the edit tool.
6. Save and reload a project. Confirm `corner` and `closed` survive.

### 18.12 Checks that must actually be run

Do not mark the phase done from a source reading.

1. `node --check .js/geometry/path-corners.js` and `node --check .js/apps/pcb-editor.js`.
2. A small Node assertion, by exporting the same function or by evaluating the file, that:
   - the same points always expand to the same commands;
   - a three-point colinear path in bevel mode does not bow (P1 and P2 stay on AB and BC);
   - curve and inverted produce a `Q` command and bevel does not;
   - inverted's control point is the reflection `P1 + P2 - B`, not B.
3. Browser, HTTP, desktop: load the PCB editor, draw a four-click pen path, see three straight segments with chamfered interior corners, double-click to finish, drag one corner, click its sub-handle through all three modes and see the stroke change, use the chip to set Bevel again, save, reload, and see the same corner mode. Resize the window and confirm the chip still sits next to that corner.
4. Browser, narrow viewport around 390px wide: the pen still plants points; the chip does not cover the whole canvas; layers and inspector still open from the existing mobile buttons.
5. Click a procedural bus with Edit handles. No squares, no sub-handle, no thrown error. Status text explains that procedural lines are not point-editable.
6. Console has no uncaught exception on load, on select, or on tool change.

Record the browser, the URL scheme (http vs file), and the result in the conversation log. A passing `node --check` is not a browser test.

## 19. Procedural engine selector and generator family — implementation delivered; browser QA pending

The user explicitly authorized proceeding beyond the Pen-only session on 2026-12-06. This section supersedes the older instruction that Section 19 must remain blocked until Section 18 browser tests pass. It does **not** make Section 18's missing browser verification pass retroactively.

### 19.1 Engine selector

The Procedural Bus inspector exposes a mutually exclusive engine selector. Changing the engine immediately generates its output and replaces only the existing records with \`kind:'procedural'\`. It must not stack engines on top of each other and must preserve hand-drawn paths, cutters, stamps, connectors, components, manual labels and other non-procedural objects.

The selector entries are:

1. **Blue-Noise Mesh** — Poisson-disk sample sites linked as a deterministic minimum-spanning mesh.
2. **Prim Maze Circuit** — randomized Prim spanning-tree corridors.
3. **Entropy Quilt** — weighted directional-port tiles with Wave Function Collapse constraint propagation.
4. **Delaunay Circuit Mesh** — clean-room Delaunay triangulation over seeded, evenly distributed sites.
5. **Hilbert Trace Cascade** — a recursively ordered Hilbert space-filling route whose order follows density.
6. **Wilson Loop-Erased Circuit** — Wilson loop-erased random walks generate a spanning-tree corridor network.
7. **A-Star Waypoint Bus** — weighted A* connects seeded boundary waypoints while preferring unused corridors.
8. **Resonant Weave** — original phase-shifted harmonic lanes.
9. **Isoline Field Bus** — original periodic scalar-field contours.
10. **Nexus Hybrid** — deterministic composition of all nine modern standalone engines, with shared density and seeded per-engine sub-seeds.

The retired standalone engines are not in the selector. Their legacy helper code is retained only for historical compatibility/reference; Nexus Hybrid now composes the nine modern selectable engines. The removed Signal Lanes implementation must not be reintroduced.
### 19.2 Active source and controls

- Pure engine module: \`.js/geometry/procedural-engines.js\`.
- Editor integration: \`.js/apps/pcb-editor.js\`.
- UI and script ordering: \`app/pcb-editor.html\`; the engine module must load before the editor controller.
- Automated assertions: \`.js/geometry/procedural-engines.test.js\`.
- The selector displays each engine's unique name, category and description.
- A shared 1–100 density slider and deterministic seed remain the core controls. Density maps to each engine's sampling/layout scale rather than prescribing equal path counts. Additional independent controls cover seeded graph-edge weighting, edge-weight strength, light/standard/heavy visual stroke, optional stroke variation, start/end pad style, enabled random pad styles and pad probability.
- Density is enabled for Nexus Hybrid; it adjusts the target route budget while preserving all nine contributors.
- Generate explicitly regenerates the selected engine. Clear removes only generated procedural artwork.
- Project snapshots store the selected engine ID and density in the existing procedural settings object; legacy projects with retired/unknown engine IDs keep their saved path records and use Blue-Noise Mesh on regeneration.
- Every generated record remains \`kind:'procedural', editable:false\` and uses normalized 0..1 point coordinates. Regeneration does not rewrite the hand-drawn Pen path records.
- There is no new runtime dependency. The procedural module is pure geometry code and does not import the archived applications.

### 19.3 Recovered and researched algorithm sources

Internal references, preserved unchanged under \`backup/\`:

- \`backup/assistant-original/Sci-Fi_Designer_Development_01-extracted/shared/line-engine.js\`: Routed Field and Uniform Field concepts.
- \`backup/github-original/line-generator.js\`: deterministic seeded random walks and wrap splitting.
- \`backup/github-original/texture-mode.js\`: chromium trace-walk / angled trace geometry only.

Algorithm references were researched and their ideas reimplemented independently:

- Poisson-disk sampling: [wren-hearn/poisson-disk-sample](https://github.com/wren-hearn/poisson-disk-sample), MIT.
- Randomized Prim maze generation: [evoluteur/maze-maker](https://github.com/evoluteur/maze-maker), MIT.
- Wave Function Collapse: [ianhandy/wave-function-collapse](https://github.com/ianhandy/wave-function-collapse), MIT.
- Delaunay triangulation: [d3/d3-delaunay](https://github.com/d3/d3-delaunay), ISC.
- Hilbert curve indexing: [w8r/hilbert](https://github.com/w8r/hilbert), Apache-2.0.
- Wilson's loop-erased maze algorithm: [Jamis Buck's algorithm exposition](https://weblog.jamisbuck.org/2011/1/20/maze-generation-wilson-s-algorithm); the engine is a clean-room implementation.
- A* pathfinding: [demyanovs/pathfinding-js](https://github.com/demyanovs/pathfinding-js), MIT; the engine is a clean-room grid search.
- Resonant Weave and Isoline Field Bus are original designs for this project.

The runtime implementation is a clean-room adaptation of algorithmic ideas, not a copied UI/application or bundled third-party library. See \`docs/THIRD_PARTY_SOURCES.md\` and \`docs/PROCEDURAL_BUS_GENERATORS.md\` for attribution, engine details and scope.

### 19.4 Geometry and product boundary

- Identical engine ID, seed, density and board mode must produce identical output.
- Physical-board mode respects independent horizontal and vertical inner-padding ratios derived from board width and height, and the bounded canvas.
- Seamless mode uses wrap-aware path splitting and no physical-board padding; it must not mirror the artwork.
- The nine standalone engines are alternative visual-art engines; Nexus Hybrid is a deterministic composition of those same nine engines. None is an electrical-routing solver.
- Nexus Hybrid is its own generator choice, not a separate layer stacked on top of the standalone choices.
- Nexus Hybrid output for the original physical baseline config is unchanged: 48 paths and SHA-256 \`5705e0bf0d175bc42b33c1c2fbc415884a618f5243f4023f4dd40d7d49c63e3a\`.
- Output is for artistic PCB-inspired composition. It does not provide netlist connectivity, electrical rule checking, circuit simulation, clearance validation, manufacturing checks or certification.
- The Board surface is the substrate that houses components and artwork; it is not a bus-contour generator target. Infinite/seamless surface mode is also intended for mechanical design and texturing.
- The standalone Seamless Image Editor remains a separate web app. Its integration is deferred; its implementation is not copied into this repository.
- The existing Bus-layer cutter/Boolean preview remains separate from the generator selector. It still uses a raster preview mask and is not yet resolved vector Boolean geometry.
- The dedicated Manual Boolean layer is a separate requested workflow; it is not present in the current active source and must not be confused with procedural cutters.

### 19.5 Verification actually performed for this delivery

- Ran \`node --check\` on the generator and editor, then ran \`.js/geometry/procedural-engines.test.js\`.
- All ten choices passed three configuration suites covering deterministic repeatability, non-empty paths, finite normalized points, physical padding, and seamless padding independence.
- Confirmed the three retained engines expose monotonic density metrics; Nexus Hybrid now changes its route budget with density and reports all nine contributor IDs.
- Confirmed the refreshed Nexus Hybrid composition includes all nine modern contributor IDs.
- Confirmed editor integration sends density to the generator, uses the shared density control, and retains the project settings/save-load route.

- **Commit chain:** 06e976ec32d627abdb94308ef7420f79af11a61f (initial selector, engine family and agent skills); b74bbbefa5b8cfbd99150b65d2e2f5f2b5e8ce7e (separate Uniform Matrix engine); 02647a28a430f8d7c3dc744c2e3dc816434d1955 (independent X/Y physical padding and expanded tests).

### 19.6 Not yet verified

- Historical local HTTP Playwright smoke testing verified the earlier engine selector. The refreshed Nexus now has an active density control and a nine-engine composition; the updated Actions run is recorded in Section 19.9. The only console error was the local server's missing \`/favicon.ico\` response. Project save/reload, mobile touch, visual route quality, 3×3 seam continuity, and export remain unverified.
- Generator quality still needs artist-led visual review, especially collision appearance, route aesthetics and seam continuity in a 3×3 preview. Coordinate-bound tests do not prove visual continuity or collision quality.
- Do not claim electrical or professional engineering validation.

### 19.7 Next AI handoff — reversible vector-node modes and procedural refinement

This subsection is the next bounded work order. Read the math/source research and acceptance criteria in \`docs/PROCEDURAL_BUS_GENERATORS.md\`. The current request is to prepare this handoff; do not claim these additions already exist.

#### A. Node selector and BCI/Bézier editing

- Keep object selection, node selection, selection shape (Tap/Square/Lasso), and selection operation (Replace/Add/Subtract) as distinct state. Node selection is scoped to one editable vector and ring, uses stable node identities rather than array indexes as persistent identity, and excludes read-only procedural paths.
- A selected node exposes only the active mode's controls: Standard/BCI displays the orange influence pin only when the corner angle yields a valid bisector; Bézier displays its blue tangent handle(s) only. Both representations and their data coexist, and switching modes must preserve the inactive data, node identity and selection.
- Implement both BCI → Bézier and Bézier → BCI conversion. Preserve source/alternate geometry and split-node provenance. Repeated round trips without edits must not drift. If an edited cubic cannot be represented by one BCI corner within the documented error tolerance, retain the cubic and report the conversion limitation rather than silently flattening it.
- Convert BCI curve transitions by exact quadratic-to-cubic degree elevation. Preserve the existing P1/P2 transition endpoints and BCI origin metadata. A split pair may be merged only when its shared identity, adjacency and compatibility checks succeed.
- Pointer hit-testing must resolve the nearest selected handle in screen space before falling back to node/edge selection. BCI and tangent hit regions are independent and visually distinct; ties must resolve deterministically. Dragging one handle edits only that control and preserves the other representation.
- Make conversion and multi-node mode changes one undoable history transaction. Persist stable node IDs, alternate geometry, BCI split provenance and the selected mode in projects. Migrate old projects without inventing handle data.

#### B. Improve the three existing engines only

- Refine **Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt** without adding new algorithm families. Also refresh Nexus Hybrid as a deterministic composition of all nine modern engines; its density is now active.
- Tune the density mapping so each engine offers usefully sparse through dense output across the existing slider range while retaining its own visual character. State which measurable quantity density controls per engine (for example site count, grid resolution, or connected tile occupancy); do not promise equal route counts across unlike algorithms.
- Avoid accidental self-crossings, redundant overlaps, dead fragments and excessive path counts. Preserve physical padding and genuine toroidal continuity. Add property tests at sparse, middle and dense settings for monotonic density metrics, determinism, path validity and output bounds.

#### C. Deterministic edge/stroke weighting and endpoint pads

- Add a dedicated deterministic edge-weight randomizer to the procedural graph-generation stage. It assigns a stable weight to logical graph edges and can influence edge selection/retention. Key randomness from project seed, engine ID and stable edge identity so unrelated route edits do not reshuffle every edge.
- Keep graph/selection weight separate from **visual stroke weight**. Add a user option for lighter/thinner, standard, and heavier/thicker procedural line appearance; define numeric bounds and ensure preview and export use the same per-path/per-edge style data. Provide seeded randomization as an explicit option, not an implicit side effect of the density slider.
- Add configurable contact pads at each generated line's logical start and end. Offer explicit pad styles including off, outline circle, filled circle and square, plus deterministic per-end randomization from a user-selected set/probability. Derive endpoint identity from the generated path/terminal, not from temporary canvas fragments.
- Seam splits are rendering fragments, not new logical terminals; do not add pads at wrap boundaries. Junctions and closed loops are not ordinary endpoints. Keep these procedural endpoint pads distinct from cutter-created pads, component pads and Connector Items.
- Persist endpoint-pad and line-weight options in procedural settings. Use a seed-derived stable random choice so rerendering, changing UI selection or exporting does not change pad styles or line weights. Pads are restricted to actual degree-one logical terminals; graph junctions, closed loops and seam-created fragments are not terminals.
- Test sparse/dense generation, edge weight determinism, style ranges, pad styles at both endpoints, disabled/randomized pads, seam-fragment exclusion, project round-trip, and parity between canvas and PNG export.

#### Research notes

- Source audit was performed against \`.js/geometry/path-corners.js\`, \`.js/apps/pcb-editor.js\`, and \`.js/geometry/path-corners.test.js\`. The current code computes BCI transition points P1/P2, converts active quadratic corner transitions to cubic controls, and creates a split-node pair; reverse merge/conversion and stable split identities across serialization are not a complete editing contract yet.
- Exact quadratic-to-cubic degree elevation for quadratic control Q and endpoints P0/P3 is C1 = P0 + 2/3(Q-P0), C2 = P3 + 2/3(Q-P3). A cubic is exactly reducible to a quadratic only if both recovered Q candidates, P0 + 3/2(C1-P0) and P3 + 3/2(C2-P3), agree within numerical tolerance. Otherwise conversion is approximation and must have an explicit error budget or retain the cubic.
- External reading pointers: [W3C SVG 2 Paths](https://www.w3.org/TR/SVG2/paths.html) and [Pomax's Primer on Bézier Curves](https://pomax.github.io/bezierinfo/). These references were verified during the 2026-12-15 research pass; see Section 19.9 for the source links and the reverse-conversion constraints. No code has been copied from these sources.


## 20. Bus-layer Boolean cutters and procedural cut pads — next geometry phase

The cutter is not a general vector illustrator. The user described one behaviour: crop procedural lines, and add a contact pad at each cut. Nothing more.

- Hand-drawn pen paths are never cut.
- Source procedural points stay stored. The crop is a derived view used for preview and for PNG export.
- Replace the "this is finished boolean" claim. A raster `destination-out` mask may remain as a fast preview only after the derived centerline also stops at the boundary. The pad has to exist as data, which a mask cannot represent.
- Flatten each procedural run with `expandCorners` first, then clip each segment against the cutter rectangle or ellipse. Keep the fragments outside the cutter.
- Every fragment end that lies on the cutter boundary is a cut section. Create one procedural contact pad there.
- Pad identity is a stable key: source path id, segment index, cutter id, and which end. Restyling that pad survives a redraw when the key still exists. If regeneration removes the key, drop the override. Do not try to fuzzy-match a moved pad.
- Seamless: a cutter that crosses the tile edge also cuts the wrapped continuation. Test the cutter against the periodic copies, or the runs will only be cropped on the primary tile.

## 21. Procedural contact-pad controls — next geometry phase

These pads belong to the procedural layer only. They are not component pads and not Connector Item terminals.

Each pad has `style`: `'circle' | 'filled' | 'square' | 'off'`. A new cut starts as `'circle'`.

Clicking a pad opens three options and nothing else:

1. **Circle** — outline ring. Sets `'circle'`.
2. **Filled** — filled circle (`'filled'`). If the pad is already `'filled'`, choosing this same option again sets `'square'` (filled square). The button's label shows which one will be applied next.
3. **Off** — `'off'`. That pad is not drawn. That cut end is disabled. The trace still ends; there is simply no pad artwork.

A universal control on the procedural tool, `proceduralPadsEnabled`, hides every procedural pad in preview and in export. It does not hide Connector Items, component pads, or hand-drawn geometry. Individual `'off'` pads stay off when the universal switch is turned back on.

Pads stick to the cut point. They are not dragged. Moving the cutter moves the cut, and the pad is recomputed. The user does not edit procedural vertices to fix a pad.

On PNG export, kept procedural runs, enabled procedural pads, and hand-drawn pen strokes are painted as one conductor image: board underneath, then that merged copper, then components and labels in the existing layer order. Merging on export does not mean destructively appending hand points onto the procedural list. The editable records stay separate in the project snapshot.

## 22. Later phases after pads (do not code yet)

Programme these only after sections 18 through 21 exist and have been checked. The product specification in sections 2–15 still stands; this is the build order, not a cancellation.

- **Stamps.** Keep them editable (shape, position, rotation, size). At export, union a stamp that is attached to a bus into that bus's resolved outline. Until the attach exists, a stamp is not "resolved".
- **Components.** Place a gallery PNG, not a drawn marker. Named pads live in normalized image coordinates and follow translation, rotation, and scale. Those pads are a different object from section 21 procedural pads. They snap Connector Items. Do not reuse the procedural pad popover for them.
- **Connector Items.** One record can carry a physical pad and a logical terminal at the same point without making them the same field.
- **Footprints.** Derive a boundary from the component's named pads. Store user edits separately so a pad-definition change can rebuild the derived part without wiping the edits.
- **Scatter.** One seed per scatter item. Regenerating item A must not call the RNG used by item B.
- **Appearance.** Bus gradient stops, angle, and shift apply only to bus copper and can be omitted on export. Emboss and glow are separate passes. Board texture and bus texture are two image inputs, each tiling. PNG output has to show the pass that is enabled.
- **Project file.** Keep the current JSON snapshot working while the pen fields (`corner`, `closed`) are added. Do not rename it to a final MPCB schema until the historical MPCB samples under `backup/` have been compared field by field. Unknown historical fields are preserved, not dropped.
- **Blender and the AI package** stay last. They consume resolved geometry produced at export time, not geometry rebuilt on every pointer move.

## 23. Pen phase implementation status — 2026-12-02

The section 18 source implementation has been committed to main in code commit 5b5fb3f40adf499d9d0309158c99e0c07faea671. This is a source-implementation milestone, not a verified completion of section 18.

### Code delivered
- .js/geometry/path-corners.js exposes the pure StudioPathCorners.expandCorners function and is loaded before .js/apps/pcb-editor.js by app/pcb-editor.html.
- .js/geometry/path-corners.test.js contains plain Node assertions for stable expansion, line-only bevels, curve/inverted quadratics, reflected inverted control, collinear bevels, and degenerate neighbours.
- The editor uses a multi-click straight-line Pen with double-click/Enter completion, first-point closure, Escape cancellation, Backspace point removal, and the minimum-length guard.
- Hand-drawn corners default to corner:'bevel'; selected corner and whole-path dragging, the sub-handle cycle, DOM corner chip, inspector mode buttons, and selected-segment insertion/removal are wired to the same per-point corner data.
- The previous selection crash and duplicate setTool were fixed in the preceding code commit. Tool activation no longer regenerates procedural paths.
- Procedural paths do not expose point handles or point-edit controls in the Edit tool. The active cutter remains the existing raster preview.

### Files changed relative to the supplied contract commit d63911a
- .js/apps/pcb-editor.js
- .js/geometry/path-corners.js
- .js/geometry/path-corners.test.js
- app/pcb-editor.html

backup/ was not modified. No legacy editor page, stylesheet, or controller was copied into the active app.

### Code commit chain
- 9afb3cd9de065fa9bc7035d6ca0ed83fda1fe155 — selection/tool activation fixes and shared corner expander plus Node test file (already present on main when this continuation began).
- 1915dc9cab7b673baa8fb7237f3c2fb8ca865f4f — pen interactions and editor/page updates.
- 9e1994eb0fb6b87040ce14e29627666aeeea9b05 — helper load order and closed-path hit testing.
- efb9806c306dc5fa6507100a3ca26b91d8b41267 — open-path continuation guard.
- ffa09197b3bad0d2f710884d9ea5f63bf427d452 — first-point double-click closure handling.
- 5b5fb3f40adf499d9d0309158c99e0c07faea671 — selected-corner chrome and chip remain available across tools.

### Verification actually run
- Parsed .js/apps/pcb-editor.js and .js/geometry/path-corners.test.js with the JavaScript parser available in the tool runtime.
- Evaluated the actual .js/geometry/path-corners.js helper and ran assertions for deterministic output, bevel emitting only M/L, curve and inverted emitting Q, inverted control reflection, and a collinear bevel remaining straight.
- Static checks confirmed the helper script precedes the editor script, pendingStart and renderObjectOptions are absent, exactly one setTool remains, the old routing control is absent, and procedural tool activation does not call buildPattern.
- The loader source was inspected: HTTP injection recreates and executes app script elements; file:// loads the app as a normal iframe document, so the editor document's script order is used.

### Still unverified / unfinished
- node --check .js/geometry/path-corners.js and node --check .js/apps/pcb-editor.js were not run. The plain Node test file was not executed with Node. The JavaScript parser and inline assertions above are not substitutes for those commands.
- No real browser session was available. Four-click pen creation, double-click/Enter/first-point completion, Escape/Backspace, corner dragging, whole-path dragging, sub-handle cycling, chip selection, procedural read-only behaviour, save/reload, console output, and the approximately 390px viewport remain unverified.
- Project snapshot fields are present in the existing paths data and old mode values are normalized on load, but save/reload persistence has not been browser-tested.
- The procedural generator remains the starter lane generator; cutter resolution, contact-pad popovers, appearance, gallery PNG placement, MPCB, Blender export, and the AI package remain explicitly out of scope.

Do not start section 19 or any later phase until the section 18 Node and browser checks are run and the pen phase is verified.

## 24. Verification follow-up — 2026-12-06T05:56:00Z

- Repository audit: `main` remains at `4922267085b78d2fbfeef7fd948bff9b6859cfdb`; no newer application-code commit or open pull request was found. The only other branch, `project-consolidation/backup-and-handover`, points to an archive-upload commit and does not contain a newer editor implementation.
- Current files checked: `.js/geometry/path-corners.js`, `.js/geometry/path-corners.test.js`, `.js/apps/pcb-editor.js`, and `app/pcb-editor.html`.
- Verification run in this session: JavaScript syntax parsing passed for the helper, editor controller, and test file in an isolated JavaScript runtime. The existing corner-helper assertion suite was executed against the fetched helper using a compatible test shim and passed. Helper-before-editor script order also passed.
- Verification not run: the literal `node --check` CLI commands and all real-browser checks in section 18.12. No browser automation/runtime was available in this session. These must not be reported as passed.
- Source review: the saved project snapshot includes `paths`, and load normalizes hand-drawn `corner` and `closed` values. Pointer gestures, sub-handle/chip positioning, narrow viewport behaviour, console cleanliness, and IndexedDB save/reload still require a real browser run.
- Scope correction: the standalone Seamless Image Editor already exists as a separate web app. Its standalone implementation is removed from this repository's active task list; later integration is deferred. Do not recreate it here.
- Next action: run section 18.12 in a real browser using both HTTP and the supported local-file route where applicable; fix any observed defects, record the browser/version and results, then update all three living documents. Do not start section 19 until those checks pass.

## 25. Newly approved touch, vector and PCB-layer requirements — design contract

These requirements were confirmed by the user in the 2026-12-06 conversation. They are approved direction, not a claim that the features are already present in the active app.

### 25.1 Touch navigation and history

- Provide separate, explicit Pan and Zoom toggle buttons. Navigation gestures must not accidentally create or move vector points.
- In normal edit mode, one-finger input acts on the active tool. Pan mode routes one-finger drag to canvas navigation; Zoom mode uses explicit zoom controls/gestures. Pinch/two-finger navigation must not steal an active one-finger node drag.
- Make the active navigation/edit mode visible and prevent gesture ambiguity with a pointer-state machine, pointer capture, and cancellation handling.
- Place Undo and Redo together as a floating paired control group at the bottom-right of the PCB canvas window, not the page. Use touch targets of at least 48px where practical, distinct disabled states and accessible labels.
- Core operations must also have visible button/keyboard alternatives; do not make a hidden gesture the only way to use a feature.

### 25.2 Normal Vector Pen and corner editing

- Retain the current Bevel / Curve / Inverted corner presets.
- Tapping a two-segment corner exposes a floating three-mode selector and a visible adjustable corner/curve handle.
- Dragging the handle adjusts curvature direction and intensity. Store editable handle properties in path data; do not silently flatten the result.
- Bevel amount has a small incremental + / − control (and an accessible numeric/stepper alternative). This is an editable bevel parameter.
- Preserve the distinction between the current click-to-cycle sub-handle and the future fully adjustable Illustrator/CorelDRAW-style vector handles.

### 25.3 Dedicated Chamfered Pen

- Separate Chamfered Pen mode from Normal Pen.
- Preserve incoming and outgoing segment headings. At a 90° turn, build a 45° diagonal chamfer while the adjoining path segments remain straight. Do not bend the whole route to create the chamfer.
- Provide minimum and maximum influence limits, an influence adjustment control, live preview, and an Absolute Straight option.
- Tapping places a node and connects it to the previous node as a continuous route. Double-tap, Enter or a visible completion control confirms the route.
- Treat chamfer construction as temporary/editable until confirmation. On confirmation, convert it into a normal editable vector path with the node and corner data preserved.

### 25.4 Bus path editing and contacts

- Tap a bus route to select it; tap an existing segment to insert a node.
- Provide explicit node removal.
- Support a two-node/range selection and a Fill command for a bounded selected region.
- Allow selecting an individual edge and deleting that edge without inadvertently deleting adjacent nodes or unrelated geometry.
- Each node can manually trigger its contact-pad controls. This manual action remains available even when automatic component snapping is enabled.
- Automatic snapping uses normalized contact points configured for gallery components and displays a visible snap cue.

### 25.5 Layer responsibilities and Boolean separation

- **Board surface:** the substrate/silicon surface that houses components, pads, artwork and material. Do not apply procedural bus contour generation to this layer.
- **Infinite/seamless surface:** supports mechanical design, artwork and texturing as well as tileable circuit-surface composition.
- **Procedural bus layer:** beautification only, using the interchangeable engines in Section 19.
- **Hand-drawn bus layer:** owns user-created routes and editable Pen/Chamfered Pen geometry.
- **Breadboard PCB layer:** must reuse the shared vector editing engine while keeping its own layer data and semantics. Do not restrict the vector tools to the regular PCB board layer.
- **Bus-layer Boolean/cutters:** modifiers for procedural bus artwork; preserve source paths and keep modifier records independently editable. The current cutter is only a raster preview mask, not a completed vector Boolean.
- **Manual Boolean layer:** separate user-authored Boolean geometry and controls. It must remain distinct from the bus-layer cutter system; it is not yet implemented in the active source.

### 25.6 Professional-minded artistic scope

The product is for artists and visual designers. Keep engineering-inspired layouts legible, repeatable and predictable, and make parameters understandable. Do not imply that a generated image is a valid electrical design: no electrical-rule checking, netlist verification, simulation, manufacturability check or professional certification is included.

### 25.7 Deferred Blender animation

The custom animated line curve constructed in Blender (not inside this app) is deferred. Do not add animation/timeline work while the core editor, procedural generation, Boolean geometry, vector interaction and touch handling are still being completed.



## 26. Persistent component library, contact pads and missing-reference recovery — implementation source added 2026-12-06

This section records the latest user-authorized work and supersedes older statements that gallery PNG component placement, contact-pad authoring or footprints remain wholly unimplemented. Source implementation is present; browser/server verification is still outstanding.

### 26.1 Persistent database and portable file

- IndexedDB database name `sfd-studio-library`, schema version 4. Stores: assets, projects, tags, components, contactPads, footprints, settings, revisions, history, syncQueue, conflicts and fileBindings.
- There is no automatic expiration/TTL. The app requests persistent browser storage where supported; this is not a guarantee against site-data clearing or browser storage pressure.
- Gallery supports full library JSON export/import and create/connect for a user-selected `.sfdlib.json` file through File System Access API. Database edits schedule automatic file writes; returning focus rereads and merges external file edits. Permission and browser support remain user-controlled.
- File and JSON import use record-level timestamp/revision-aware merge. Dirty divergent versions are retained as conflict snapshots; Gallery offers Keep local / Keep remote.

### 26.2 Public/private synchronisation boundary

- Personal/local assets remain in IndexedDB and in the connected personal library file. Public online export includes only explicitly public assets/components plus linked contact pads and footprints; projects, local history and private component data are excluded.
- A saved online endpoint is tried on Gallery startup and when the browser emits `online`; the user can also trigger sync manually.
- The client expects GET JSON plus POST full-snapshot replacement. An append-only endpoint cannot represent unpublishing or deletion. The repository does not include a hosted community database, authentication UI or production API. A deployed write endpoint must authenticate/authorize every mutation and validate schema/size.

### 26.3 Gallery and board component records

- Gallery imports PNGs, captures width/height, and stores name, category, tags, description, intended use and publication visibility.
- Contact pads use normalized image-relative x/y coordinates. Same-component/same-path pads cannot overlap, except merged-square pads sharing the same non-empty merge-group ID. Dragging pads updates their coordinates without losing connection metadata.
- The vector footprint editor stores editable rectangle/square geometry in mm, including dimensions, origin and label coordinates. Arbitrary Bezier/freehand footprints are not yet implemented.
- Board Studio can select/queue a Gallery component and accept an HTML drag/drop component ID. Component PNG, contact points and dimensions move/scale/rotate together. The existing snap toggle applies grid and nearest-contact snapping. Component placement/movement aligns the closest source contact to a target contact; bus/point placement snaps directly to the pin. Rotation is a separate un-snapped numeric property.
- Manual Pen paths reject self-crossings and overlaps with other manual paths on commit and while moving paths/nodes. Shared merged-square contacts are the explicit exception.

### 26.4 Missing components and history

- A component-library WebWorker checks project references and classifies available, recycled, history-recoverable, missing and legacy marker-only objects. Main-thread fallback preserves the same classification when Workers are unavailable.
- Missing/recycled/history items show a named warning beneath their board instance and are excluded from normal hit-testing. Legacy generic markers without an asset ID are not falsely marked missing.
- Moving an asset to recycle retains its prior visibility. Permanent removal is allowed only from recycle and creates a history entry containing the original asset/icon and linked component, pad and footprint records. Recovering the history entry restores the stable asset ID for existing project references.

### 26.5 Testing and known limits

- The earlier isolated procedural suite covered eight selector choices across three configurations. The newer Node CLI suite and ten-choice catalogue are recorded in Section 19. Contact-pad/path collision tests pass. Modified database, gallery, editor, worker, loader and bridge sources parse in the isolated JavaScript runtime. A simulated worker test returns all five statuses.
- IndexedDB migration, permission persistence, file auto-write/merge, cross-window drag/drop, touch, project round-trip and PNG export remain to be tested.
- Online sync is only a client adapter until a secured endpoint is provisioned. Do not claim production community sync is deployed.


## 27. Breadboard PCB base and independent Hole Cutter — implementation source added 2026-12-11

This is the current active module contract. It supersedes any earlier interpretation of Breadboard as a conventional breadboard, a pre-drawn board rectangle, or merely another decorative layer.

### 27.1 Breadboard document semantics

- The Board / Breadboard layer starts as an empty vector document. No shape or geometry is pre-created.
- When the layer contains **no closed shapes**, the entire fixed canvas is the default PCB base.
- When one or more closed base shapes exist, their geometry defines the PCB base. The remaining canvas is then an independent decorative background.
- The canvas background texture and PCB base texture are separate data channels and separate image inputs. In seamless mode, loaded textures repeat; in physical mode, the images are fitted to their respective surfaces.
- Project snapshots store the closed base shapes, hole cutters, and both texture data channels in the board record. Project version was advanced to 5; the loader also accepts the older root-level shape arrays.

### 27.2 Shared vector authoring model

- The primary drawing menu is centred directly above the canvas. Drawing and pen tools must not be placed in the left layer dock.
- The left dock is for the layer stack and document controls; the right inspector exposes the active tool/object settings.
- Board-base tools currently exposed in the central menu: Board Pen, Bézier, Bevel Pen, Chamfer, Rectangle, Circle/Ellipse, Polygon, and the Merge / Intersect / Subtract actions.
- Polygon side count is editable (3–64).
- All board primitives and pen-created outlines use the same closed vector record shape: node points, corner modes, closed flag, rings, identity and name.
- Board Pen creates sharp joints by default; Bézier defaults to curve joints; Bevel Pen defaults to bevel joints; Chamfer defaults to chamfer joints. These are drawing modes, not separate geometry formats.
- Node Edit is an explicit mode for exposing and dragging vector nodes. When a selected joint is not in node-edit mode, its special corner handle remains available to cycle Bevel, Curve and Inverted.
- Boolean results remain editable vector rings. Bézier corners are flattened to sampled polygon points before Boolean computation so the operation acts on the visible curve rather than its anchor-only control polygon.

### 27.3 Board-base Boolean operations

- Merge, Intersect and Subtract operate on two closed shapes in the Board / Breadboard layer.
- The operation consumes the selected/base shape and the other shape, then replaces those two source objects with a new editable vector result. A contained subtraction preserves both outer and inner rings.
- The same Boolean operation controls are available for two shapes in the Hole Cutter layer, but Board Base and Hole Cutter records are never mixed in one operation.
- Current Boolean geometry is a source implementation for simple polygon boundaries. It is not yet a production-grade arrangement engine for self-intersecting paths, coincident/collinear boundaries, highly complex nested multi-ring combinations, or manufacturing-grade geometry. Keep these limits explicit.

### 27.4 Hole Cutter layer

- Hole Cutter is a separate secondary editable Boolean layer, positioned directly above the Board / Breadboard layer and below the existing Holes layer.
- It supports rectangle, circle/ellipse and editable-side polygon cutters.
- It punches only the Board / Breadboard base. It must never affect procedural buses, hand-drawn buses, line stamps, components or labels.
- In seamless mode, cutouts show a checker transparency preview.
- In physical mode, a cutout reveals the independent canvas/decorative background texture beneath the PCB base.
- Hole Cutter has its own layer visibility and its own Boolean merge/intersect/subtract operations.

### 27.5 Existing bus workflow remains separate

- Preserve the already-functional hand-routed Bus Pen and its path data.
- The existing Line Cutter remains a procedural-bus-only modifier. Do not repurpose it as the board Hole Cutter. The existing Bus Pen continuation path must retain source-object identity during selection and continuation.
- The original visual stack is retained with the new Hole Cutter sublayer inserted after Board / Breadboard: Board / Breadboard, Hole Cutters, Holes, Procedural Buses, Line Cutters, Hand-drawn Buses, Line Stamps, Connector Items, Scatter, Component Text, Manual Labels.

### 27.6 Source modules and verification

- `.js/geometry/vector-geometry.js`: rectangle/circle/polygon primitives, ring utilities, point-in-polygon, polygon Boolean boundaries, Bézier flattening, and editable Boolean ring results.
- `.js/geometry/path-corners.js`: shared sharp/bevel/chamfer/curve/inverted corner expansion.
- `.js/apps/pcb-editor.js`: Breadboard state, board-shape creation/editing, base/background texture channels, Hole Cutter creation/rendering, Boolean actions, and version-5 project save/load.
- `app/pcb-editor.html`: centred canvas tool menu, Breadboard/Hole Cutter layer rows, independent texture inputs, and geometry module load order.
- `.js/geometry/vector-geometry.test.js`: regression assertions for overlapping union/intersection/subtraction, contained subtraction with inner ring, disjoint intersection, polygon side count and Bézier flattening.
- Verification performed in an isolated V8 JavaScript runtime: syntax compilation passed for editor, path-corners, vector-geometry and the test file; ten geometry assertions passed. This was not a Node CLI invocation and not a real browser.
- All design collections are clipped to the declared PCB base and Hole Cutter cutouts. The seamless checker is a preview only and is omitted from PNG export; a canvas background texture is redrawn inside physical cutouts. No desktop or mobile browser interaction test has yet been performed. In particular, do not claim that drawing, node dragging, touch gestures, texture preview, project round-trip or PNG export are verified.

### 27.7 Required user test pass and next work

Ask the user to test both document states:
1. A new project with no closed shapes: confirm the full canvas behaves as the PCB base.
2. A project with one or more closed shapes: confirm the closed shape(s) define the PCB and the remaining canvas behaves as an independent background.
3. Reshape the base with Node Edit and the Bevel / Curve / Inverted corner handle.
4. Add square/circle/polygon shapes and test Merge, Intersect and Subtract, including editing a resulting node.
5. Create a Hole Cutter, test its independent Boolean operations, verify it cuts only the board, and check the seamless checker preview and physical canvas-texture reveal.
6. Repeat core interactions on touch and desktop.

Do not start the next unrelated module until the user has tested these base and no-base cases and reported the results. Fix each defect in its own module, preserve the functional Bus Pen, and update this handover, implementation plan, feature status and conversation log for every patch.

## 28. Touch-first layer toolbars and pen editing — source milestone (2026-12-12)

This is the current UI interaction focus. The editor must remain a canvas-first application on phones and tablets, not a desktop layout with hidden sidebars.

### 28.1 Layer-to-toolbar mapping

The centre toolbar directly above the canvas is contextual. The left layer stack selects the active layer; only that layer's drawing tools and Boolean actions are shown. Select / Node Edit / Move remain common tools.

- Board / Breadboard: Board Pen, Bézier, Bevel Pen, Chamfer, Rectangle, Circle, Polygon, Merge, Intersect, Subtract.
- Hole Cutters: Hole Cutter tool, shape controls, and independent Merge / Intersect / Subtract actions. These Boolean actions are separate from Board Boolean operations and appear only when Hole Cutters is active.
- Holes: Hole placement.
- Procedural buses: Procedural generator.
- Line cutters: Procedural-bus Line Cutter.
- Hand-drawn buses: Bus Pen.
- Line stamps: Stamp.
- Connector items: Connector.
- Scatter: Scatter.
- Component text: Component placement and component text.
- Manual labels: Label.

Layer selection updates the active row, contextual inspector and toolbar. The existing Bus Pen remains separate from Board Pen.

### 28.2 Pen subtools

A secondary horizontal strip appears below the main tool menu for Board Pen/Bézier/Bevel/Chamfer, Bus Pen, and vector edit contexts. It exposes four explicit modes:
- Select point: select a vector node without moving it.
- Edit handle: drag the selected node/handle.
- Add point: tap a segment to insert a node.
- Delete point: tap a node to remove it.

The same editable vector representation is retained for Board and Hole Cutter shapes. Node Edit remains an explicit editing trigger. Closed shapes cannot be reduced below three nodes; open paths cannot be reduced below two nodes by the Delete Point action.

### 28.3 Hole Cutter shape controls

- The Hole Cutter shape selector now includes Square, Rectangle, Circle/Ellipse and Polygon.
- Square is a true 1:1 visual shape and automatically locks its aspect ratio.
- A Lock aspect ratio (1:1) checkbox is available for other cutter shapes.
- The constraint is applied while previewing and again at pointer release. It accounts for the board's displayed width/height ratio and clamps to the board bounds without distorting the locked shape.
- The cutter still affects only the Board / Breadboard base.

### 28.4 Touch responsiveness

- Canvas pointer-move redraws are coalesced through requestAnimationFrame; rapid touch events no longer each trigger a full synchronous redraw.
- While a pointer gesture is active, canvas rendering uses a 1x preview resolution. On coarse-pointer devices idle rendering is capped at 1.25x; desktop remains capped at 2x. Pointer release restores the normal device-appropriate quality.
- Layer rows, tool buttons, pen subtools, corner-mode buttons and inspector controls have touch-sized hit targets.
- Mobile layer and inspector panels are full-height drawers with in-panel Close controls.
- Toolbar groups scroll horizontally rather than shrinking controls into tiny targets.

### 28.5 Verification and limits

- JavaScript syntax compilation passed for the PCB editor, path-corners, vector geometry and vector regression test modules.
- The existing 10-assertion vector geometry suite passed.
- Static source checks confirmed each layer's tool mapping, four pen subtools, layer-scoped Board Boolean actions, Hole Cutter Square/ratio controls, preview + release ratio constraint, rAF scheduling, reduced gesture DPR and layer selection wiring.
- No real browser session or physical touchscreen/device test has been performed. Therefore visual layout, touch gesture feel, node editing, square aspect ratio on the rendered board, and mobile performance remain awaiting user testing.
- The current preview still redraws the canvas content at a lower resolution during gestures; it does not yet cache every static layer into separate offscreen surfaces. If real-device profiling still shows latency, the next optimisation should be static-layer caching and dirty-region redraws rather than adding more throttling.

### 28.6 Next acceptance tests

1. On a phone, select each layer and confirm only its relevant tools appear.
2. On Board, draw a closed outline with each pen mode; use Select Point, Edit Handle, Add Point and Delete Point.
3. Switch to Hole Cutters; confirm Board tools disappear, Square is available, and aspect lock keeps the cutout square during a drag.
4. Test Rectangle with aspect lock both on and off, then Circle and Polygon.
5. Check that the touch toolbar scrolls without shrinking buttons and that both side drawers can be opened and closed.
6. Confirm the working Bus Pen still draws and edits routes.
7. Report any slow preview feedback or touch target issue before the next module is started.


## 29. Touch-first selection and navigation — active implementation pass (2026-12-13)

**Priority remains touch-friendly interaction. Do not begin canvas-resize or seamless-placement work during this phase.**

- Selection toolbar now has Square and Lasso region modes plus Replace, Add and Subtract selection modes. Selecting a mode arms the next drag; the region preview is shown on the canvas. On touch devices the user can arm the tool from its subtool row and drag without a keyboard modifier.
- Node region selection uses the same Replace/Add/Subtract modes while Node Edit is active. Multiple selected nodes can be dragged together; a visible bounding outline and corner grip are provided for group resizing.
- Multi-object selection is highlighted, supports group movement, duplication and deletion, and can feed exactly two selected same-layer shapes to the existing Boolean operation.
- Sharp / Bevel / Curve / Inverted controls are moved into a contextual strip below the tool shelf and shown only for a single selected node. The old floating corner chip is disabled.
- Double-tapping outside the document boundary clears the current selection.
- Independent Undo and Redo buttons were added, with Ctrl/Cmd+Z and Ctrl/Cmd+Y shortcuts. The initial history implementation snapshots editable object collections and is bounded to 60 states.
- Left layer navigation and right inspector can be collapsed independently. Reveal handles sit at the vertical centre of the corresponding screen edge.
- No remote icon font/CDN was introduced; current controls use native text glyphs. Any future third-party icon/font identity, version, source URL and license must be recorded in `CONTRIBUTING.md` and `docs/THIRD_PARTY_SOURCES.md`, with the actual assets vendored into the repository.

**Deferred and intentionally out of scope:** Nine-direction canvas resizing, inward-crop component rearrangement, and component restoration after expansion remain ON HOLD. Keep these out of current fixes and repeat this warning in progress reports. Circuit/bus lines are intended to be exported onto 3D models; do not describe them as the only content that retains scale during deferred cropping work.

**Verification limits:** Source-level JavaScript parsing and static wiring checks only; no browser or physical touchscreen test is claimed. Selection gesture feel, node group resizing, history completeness for every inspector edit, Boolean order, and side reveal handles require user/device QA. This is an incremental source milestone, not a completed acceptance milestone.

## 30. Touch-first selection, shelf and navigation audit repair (2026-12-13)

This section supersedes earlier Section 29 statements about edge reveal handles and collapsible side panels. The user explicitly requested no reveal/collapse controls attached to the side panels. Those controls have been removed. The existing top command-bar panel controls remain available for opening the mobile layer and Inspector drawers; no new side-mounted handles or in-panel Close buttons are used.

### Selection contract

- Select is for complete objects/shapes only. It must not select or drag vertices.
- Node Edit is a separate mode for vertices on editable Board vectors, Hole Cutters and hand-drawn bus vectors. Procedural paths remain read-only.
- Both modes provide Tap, Square and Lasso region selection, with Replace, Add and Subtract modes.
- Add and Subtract also work on individual taps: tap adds an unselected item to the existing selection; tap on a selected item with Subtract active removes only that item. Shape selection maintains a set of object IDs; Node Edit maintains vertex indices for the active vector/ring.
- The Additive Node Edit workflow exposes its own Confirm control.
- Square/Lasso gestures preview a visible mint region with a high-contrast dashed outline, cursor marker and mode label. Selected objects and vertices receive persistent outlines/handles and visible selected counts.
- Marquee selection is restricted to the active, visible layer. Vector-region intersection checks the geometry rather than only testing object centres/endpoints; Board/Hole Cutter compound rings respect internal holes.
- Board and Hole Cutter Boolean actions require exactly two selected shapes in the active, corresponding layer. No arbitrary first-and-last fallback selection is allowed.
- Node multi-selection supports group movement and group scaling; shape multi-selection supports group movement, duplicate and delete. Node Delete enforces the minimum topology of 3 points for closed shapes and 2 for open paths.
- Double-tapping outside the document boundary clears selection.

### Tool shelf and contextual settings

- The centre shelf is grouped by Selection, Board drawing, Board Boolean, Hole Cutters, Buses and Objects. Layer-specific groups/buttons/separators are hidden when their layer is inactive.
- Each active tool opens a contextual flyout anchored below that tool. Selection/Node Edit flyouts contain the corresponding selection modes and editing subtools; placement tools expose their own quick settings.
- Duplicate and Delete are direct shelf actions and reflect whether the current shape/node selection can use them.
- Sharp, Bevel, Curve and Inverted controls are shown in the Node Edit flyout only when exactly one eligible node is selected. The old floating corner popup is disabled.
- Toolbar artwork uses a locally embedded SVG symbol sprite in app/pcb-editor.html, with semantic buttons, accessible labels and current-colour strokes. It does not import Font Awesome or any remote icon font. There is no runtime icon CDN identity to list; the project policy and provenance are documented in CONTRIBUTING.md and docs/THIRD_PARTY_SOURCES.md.
- Undo/Redo are separate floating buttons at the bottom-right of the canvas with disabled states and keyboard shortcuts (Ctrl/Cmd+Z and Ctrl/Cmd+Y). History is transaction-based, capped at 60 snapshots, and covers editable object collections, board dimensions/mode, appearance and common tool settings. Texture file imports and every possible browser-side setting have not been proven to participate in history.
- Explicit Pan and Zoom modes are available in the canvas toolbar. Pan supports one-finger drag; Zoom uses vertical drag. Pointer lifecycle recovery covers pointer cancellation, capture loss and window blur.

### Verification status and limitations

- V8 syntax compilation passed for the PCB editor and touched selection/vector helper/test modules.
- The new selection helper suite passed 14 assertions covering tap Add/Subtract, unique selections, marquee geometry, compound holes and region containment.
- The existing vector geometry suite passed 10 assertions.
- The path-corner and procedural test files were syntax-checked but not executed in this harness because they depend on Node's require; do not report those runtime suites as passed here.
- No real browser session or physical phone/tablet test was run. Actual rendered layout, gesture feel, group scaling accuracy, pointer cancellation on real devices, Undo/Redo across all controls, component visual hit areas, and Boolean outcomes still require browser/device QA.

### Explicit scope hold

Nine-direction canvas resizing, crop-time intelligent component rearrangement, and component restoration after canvas expansion remain ON HOLD. Do not mix them into touch-selection fixes. Circuit/bus lines are intended to be exported onto 3D models; that export is not implemented or tested by this UI pass.
## 31. Final interaction refinements after shelf audit (2026-12-13)

- Square/Lasso selection now previews not only the region boundary but also the candidate objects or vertices that will change. The preview label reports the current operation and candidate count; Add highlights new candidates and Subtract highlights only currently selected candidates.
- The old corner-mode handle has been removed from the canvas and from pointer hit-testing. Sharp, Bevel, Curve and Inverted controls exist only in the Node Edit flyout, and only for one eligible corner. The duplicate Inspector corner controls were also removed.
- The legacy Inspector Add Point / Remove Point buttons were removed. Node point selection, insertion, deletion and handle editing are reached through the Node Edit flyout. Add Point now projects the tap onto the nearest segment and inserts the vertex at that actual position rather than at a midpoint.
- Object footprint hit testing now uses circle/ellipse footprints for holes, stamps, connectors, scatter points and circular cutters, and document-scaled text bounds for labels.
- The active tool flyout remembers whether it is open or closed across selection changes and is repositioned after canvas layout changes.
- Continued hand-drawn Bus Pen paths are restored to the path collection after a successful continuation. The multi-click drawing sequence remains one undoable transaction; cancellation restores the pre-stroke path and does not leave a temporary deleted state in history. Keyboard Delete is included in history.
- Node selection is currently scoped to one editable vector and ring at a time; it does not yet support selecting vertices across multiple distinct vector objects.

Final source checks after these refinements: all touched JS modules parsed; selection helper passed 14 assertions; vector geometry passed 16 assertions. BCI corner-conversion helper tests also pass. Browser/device QA remains outstanding.

## 2026-12-13 — Surface separation, workspace and vector editing handoff

Latest implementation work is on main. Current changes add independent Canvas and Board/Breadboard fill/border colours, retain their independent texture channels, and restore Canvas appearance inside Board Hole Cutter openings. Workspace checkerboard is active by default with two colour controls and a scale setting; seamless mode removes the checkerboard behind the document. The ruler is a separate horizontal strip beneath the workspace/canvas; Interface Settings is its only visibility control.

Layer and Inspector panels now collapse by clicking their own headings. Collapsed panels become narrow vertical rails with centred headings and fade animation. Tool shelf heights are standardized. Board Pen/Bézier/Bevel/Chamfer are moved next to Select/Node Edit/Move/Resize/Rotate/Duplicate/Delete; Rectangle/Circle/Polygon remain in the Board shape selector group.

Vector circles/ellipses now use four cubic Bézier anchors with editable incoming/outgoing tangent handles. Cubic paths render directly and are flattened only for polygon Boolean computation. Node Reduction provides adjustable tolerance for closed rings and open paths; open paths retain endpoints, and explicitly curved or modified corner nodes are retained. Reduction is undoable. Blue Bézier tangent handles and the separate sharp-corner influence handle are distinct; the latter appears only on a selected sharp corner that has no tangent handles.

Resize/Rotate tools currently cover editable vector shapes and selected node sets, including their Bézier handles. Component objects continue to use their Inspector geometry fields.

Checks: isolated V8 syntax parsing passed for the editor and geometry/test files; vector geometry 10 assertions, node reduction/Bezier 8 assertions, selection helper 14 assertions. Static checks passed for surface colour controls, checker controls, panel headings, ruler, shelf grouping, transforms, cubic rendering and independent texture channels. No real browser, physical touchscreen, project save/reload or PNG export test has been performed.

Next QA: open the editor in a browser at desktop and phone widths; collapse/expand each panel; change each of the four surface colours; load independent Canvas and Board textures; switch to seamless mode; test ruler; create a circle and inspect four anchors/handles; edit Bézier handles and sharp-corner influence separately; run Node Reduction and undo; resize/rotate selected vector shapes and multi-selected nodes; verify PNG export and project persistence. Do not claim those runtime checks until they have been run.


## 2026-12-13 — Latest work order and remaining vector tasks (superseded by the approved implementation below)

The approved Standard/Bézier and BCI conversion model is now implemented in source. Read the next section for its active details. Do not reintroduce the old short-tap behaviour or the collapsed-Inspector ruler control.



## 2026-12-13 — Approved vector-node, BCI and workspace interface correction
The user-approved correction is now implemented in source. The key current rules are:

- Collapsed Layer and Inspector headers use the same expansion-button treatment. The panel rail retains the checkerboard; the button has an approximately 80%-opaque theme-coloured gradient fading to transparent, and a static theme-coloured box shadow. Only the button text has a blinking glow animation. Panel grid width, header orientation and content visibility animate during both collapse and reveal.
- The horizontal measurement ruler is a separate canvas directly below the workspace/canvas. Interface Settings is its only control point. No ruler button remains in the collapsed Inspector.
- The old tap-delay is removed. Manual Standard/Bézier switching remains permanently available in the Node Edit flyout. An optional double-tap on the same vertex switches tool sets only when enabled in Interface Settings; it defaults off.
- Standard mode keeps an extended sharp corner as one logical node and stores BCI distance/weight. Its orange pin and pointer hit-test share the same robust interior angle-bisector calculation. Explicit active Bézier conversion at extended distance creates two independently editable Bézier BCI nodes with a shared split ID, incoming/outgoing roles, source-corner metadata and cubic handles. Conversion at the default distance keeps one Bézier anchor. Bézier Sharp stays inactive and does not convert.
- Board creation, project loading, vector copying and Node Reduction retain BCI/Bézier metadata; BCI split anchors are protected from reduction.
- Circle/Ellipse remains exactly four Bézier anchors with tangent directions aligned to the axes and different handle lengths for the X/Y radii, so an unlocked shape can become an oval.

Current geometry checks: 15 vector-geometry assertions passed; 5 additional BCI/circle/reduction checks passed; JavaScript syntax parsing and static integration checks passed. Browser rendering, visual animation timing, real pointer/touch double-tap, save/reload round-trip and export QA remain outstanding.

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


## 2026-12-14 — Infinite measurement ruler and clean tool-shelf startup

- User authorised development of the current vector/BCI correction work and added three interface requirements: ruler scales must continue through the surrounding workspace, document-canvas ticks must be brighter than workspace ticks, and SI display units must be selectable in Interface Settings. The active tool's sub-tool flyout must start collapsed.
- Ruler design contract: the design document remains the finite canvas (0..document width/height); the surrounding workspace is an unbounded coordinate field. All four ruler edges calculate visible coordinates from the current zoom/pan transform, including negative and beyond-document values. Canvas-range marks are bright; outside-canvas workspace marks are subdued. Ruler units are display-only and do not change stored document dimensions (millimetres).
- Unit choices: µm, mm, cm and m. Unit preference is persisted with the existing UI settings. Tick spacing adapts to zoom using readable 1/2/5 × powers-of-ten intervals.
- Startup: the active-tool sub-tool flyout is closed by default. The neutral Select tool remains the editor's base interaction mode; no contextual sub-tool menu expands until the user opens a tool.


## 2026-12-14 — BCI conversion and add-point edge feedback

- Active Bevel, Curve or Inverted corner effects now trigger BCI-to-Bézier conversion into two independent nodes at the transition boundaries, even at default influence distance. The original anchor is replaced; each split point retains independent Bézier and BCI metadata.
- The orange BCI influence handle remains visible and hit-testable for eligible selected nodes even when a corner effect or Bézier tangents are active. It is also available on both split nodes and remains distinct from blue Bézier tangent handles.
- Switching node tool sets does not merge split BCI nodes.
- Add Point mode previews the target edge with a bright line and a separate amber insertion marker on hover. After insertion, both resulting edge segments remain highlighted around the new node. Touch users receive the same feedback on tap.


## 2026-12-14 — BCI transition-boundary and zero-handle correction

- Conversion now uses the actual rendered corner transition boundaries (P1/P2 from the shared corner-frame calculation), rather than a separate default BCI-pin distance. This keeps the split points on the true bevel/curve/inverted transition endpoints.
- Active Bevel, Curve and Inverted effects split into two nodes regardless of whether the influence distance is at its default. Curve and Inverted retain their respective quadratic shape as equivalent cubic tangent controls; Bevel remains a straight segment.
- With no Bevel/Curve/Inverted effect active, conversion keeps one anchor and explicitly sets both Bézier handle distances to zero. The BCI influence control remains a separate control.
- Hover-only edge targeting now runs only when no pointer is captured, preventing a touch/mouse click from replacing the post-insertion highlighted edge.


## 2026-12-14 — BCI/Bézier control separation and selector icon pass

- Standard/BCI and Bézier tangent controls are mutually exclusive in the Node Edit viewport: Standard shows the BCI influence control; Bézier shows tangent handles. Switching the node control set changes visibility and hit-testing without rewriting stored data.
- BCI split metadata is preserved independently from the active Bézier tangent mode. Split nodes retain BCI origin, source corner mode, influence distance and weight; conversion no longer writes the Bézier mode into the BCI mode field.
- Bézier Angled remains a zero-distance/independent-handle mode on a sharp node. Both symmetry modes initialize mirrored non-zero tangent distances from adjacent edge lengths. Symmetry + Distance keeps equal handle lengths; Symmetry Line starts curved with mirrored directions while allowing distance adjustment.
- Bézier mode buttons: Sharp remains text-labelled; Angled, Symmetry Line + Distance and Symmetry Line are icon-only, with hover titles and accessible names. Selector controls now pair SVG symbols with their text, including Tap/Square/Lasso, Replace/Add/Subtract, Standard/Bézier, point actions and node-corner selectors.
- Icons are embedded locally with no CDN/runtime dependency. Selected symbols are sourced from the ISC-licensed Lucide project; custom symmetry glyphs follow its 24×24 line-icon conventions. Upstream: https://github.com/lucide-icons/lucide (ISC).
- Verification for this pass: syntax parsing and isolated geometry assertions are run before commit. Browser/device visual QA and edge-drag curvature interaction remain pending.
- **Historical state note:** The mutually exclusive handle presentation above describes the 2026-12-14 implementation. The newer target is simultaneous BCI/tangent handle visibility plus non-destructive bidirectional conversion, specified in Section 19.7.


## 2026-12-14 — Mixed BCI and Bézier node stability

- BCI and Bézier are evaluated per node rather than by a ring-wide control-mode switch.
- A vector may contain active Bézier nodes and unconverted BCI nodes simultaneously. The renderer and pointer hit-testing expose tangent handles only for Bézier nodes and BCI influence handles only for unconverted nodes.
- Mixed path evaluation preserves BCI corner transitions on nodes without Bézier mode while using cubic segments for active Bézier nodes.
- Converted BCI split nodes retain their original corner coordinate in `bciOrigin`. Adjacent BCI calculations resolve those stable references, preventing conversion of one corner from changing neighbouring BCI influence direction/distance.
- Translation, resize, rotation and multi-node scaling carry `bciOrigin` metadata with the converted node.
- Regression checks: syntax compilation for both editor and geometry module; mixed BCI/Bézier command generation; adjacent BCI influence position/direction preserved after conversion. Browser/touch QA remains pending.


## 2026-12-15 — PCB canvas startup investigation

- Added a Playwright browser smoke test and GitHub Actions workflow to catch shell-visible / canvas-blank regressions.
- The first clean-profile HTTP browser run passed at desktop (1365×768) and mobile (390×844): no uncaught page errors or console errors, the canvas acquired a non-zero backing/CSS size, and the centre pixel was painted by the initial board render.
- The initial workflow attempt failed before running the application because Playwright did not support the `ubuntu-latest` runner image (Ubuntu 26.04 at that time). The workflow was corrected to `ubuntu-24.04`; the subsequent HTTP browser run passed.
- The expanded `file://` launch-mode test also passed. Both HTTP and local-file startup workflows completed successfully.
- No source-level canvas regression has yet been reproduced in a clean browser profile. This does not rule out a user-profile-specific issue, stale browser cache, persisted local data, or a device-only rendering problem. Do not claim the user's reported freeze is conclusively fixed until the expanded smoke test and a reproduction with the affected browser state have been checked.


## 2026-12-15 — Canvas startup freeze hardening

- The first canvas paint now happens before the default procedural pattern is generated, so an expensive generator cannot prevent the board surface from appearing.
- Canvas backing resolution is capped at six megapixels per viewport canvas to reduce memory spikes on high-DPI displays.
- Rendering reacquires a missing 2D context, catches draw failures, resets the backing canvas before painting a visible fallback surface, and records a diagnostic state on the canvas element. Context restoration triggers a redraw.
- The procedural offscreen layer now falls back to direct path drawing if its 2D context is unavailable, rather than aborting the whole canvas render.
- Browser smoke checks now wait for the renderer's explicit ready/error state, validate the painted pixel and enforce the backing-pixel budget in HTTP desktop/mobile and file mode.
- Runtime verification is pending the newly triggered GitHub Actions browser workflow; the user's affected browser profile and saved project have not been available for direct reproduction.

- **Browser verification:** GitHub Actions browser smoke run #5 passed after the startup/render hardening. Chromium confirmed painted canvas output for HTTP desktop, HTTP mobile and local-file mode, with no reported page or console errors. A follow-up run with the smoke test's explicit timeout argument corrected is in progress.

## 19.8 User clarification — mode-specific node controls and crossing safety

The user explicitly rejected simultaneous visible BCI and Bézier handles. Both representations/data coexist, but each node exposes only the active mode: BCI/Standard shows the BCI influence pin only when its interior angle produces a valid bisector; Bézier mode shows only tangent handles. Switching modes must preserve the inactive representation and node identity. The earlier Section 19.7 simultaneous-visible-handle wording is superseded. Do not silently discard edited split cubics when restoring BCI. Prevent new curve self-intersections during handle/influence drags, using a tolerance-aware geometry check.


## 19.9 Implementation update — 2026-12-15

### Node model and geometry safety
- Each editable vector node now receives a persistent `nodeId` before project save; older projects are migrated without manufacturing missing tangent handles. Per-node `controlMode` is persisted as `bci` or `bezier`.
- Viewport controls are mode-exclusive: BCI mode shows only the valid BCI pin; Bézier mode shows only tangent handles. A collinear/degenerate corner returns no BCI pin instead of a fabricated perpendicular handle.
- Default sharp BCI corners remain one logical anchor. Explicit Bevel/Curve/Inverted corners and extended BCI influence transitions convert to split Bézier nodes. Untouched pairs restore exactly; edited cubics are reduced only when their quadratic candidates agree within tolerance and their BCI transition endpoints still match. Otherwise the cubic remains intact and the switch reports why.
- BCI and Bézier handle drags use adaptive curve flattening and reject edits that add non-adjacent self-crossings relative to the drag-start geometry. This is a conservative interactive guard, not a proof against every tangency/overlap at arbitrary precision.

### Procedural engine update
- Nexus Hybrid now composes Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus. Density changes its route budget; each path retains its contributor identity.
- Seeded graph-edge weights influence Blue-Noise link ranking, Prim frontier selection and Entropy Quilt tile choice. They are separate from visual thickness.
- Visual stroke scale is 0.72 (light), 1.00 (standard), or 1.35 (heavy), with optional stable variation in the 0.82–1.18 multiplier range.
- Logical start/end pads support off, outline circle, filled circle and square; optional seeded style selection uses the user-enabled set and a 0–1 probability. Pads are only drawn on actual degree-one endpoints, not graph junctions, closed loops or seamless wrap fragments. The common path renderer carries the same pad/stroke data to viewport and PNG export.
- Density metrics are recorded for Blue-Noise sample target/radius, Prim grid cells, Entropy grid cells, and Nexus density tier/route budget. Sparse/mid/dense route-crossing tests and endpoint-junction tests have been added.

### Verification status
- Isolated V8 execution: path-corner and procedural-engine regression suites passed; all touched JavaScript modules parsed. Determinism, normalized bounds, physical padding, seamless padding independence, monotonic density metrics, proper route-crossing checks, nine Nexus contributors, terminal/junction semantics, style/pad determinism, mode-exclusive BCI/Bézier evaluation and safe split restoration passed.
- GitHub Actions run #22 exposed stale tests that still required the old fixed Nexus and simultaneous/legacy node assumptions; those tests were corrected. The updated geometry + browser smoke run is being monitored.
- No physical touchscreen session or artist-led visual review has been performed. Saved-project round-trip and live PNG visual parity remain to be checked before declaring full completion.

### Research references
- W3C SVG 2 path semantics: quadratic and cubic segments use different control-point structures; see [SVG 2 Paths](https://www.w3.org/TR/SVG2/paths.html).
- Exact degree elevation reference: [Farin & Hansford, *The Essentials of CAGD*, Chapter 4 slides](https://farinhansford.com/books/essentials-cagd/slides/chap4.pdf#page=16).
- Practical curve construction and subdivision reference: [Pomax, *A Primer on Bézier Curves*](https://pomax.github.io/BezierInfo-2/).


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


## 2026-12-19 — Canvas contrast and Bézier handle-only drag

- Main commit `df452e0` changes the default canvas fill/fallback from `#202d30` to `#111b1d`; the PCB board remains `#17302d`. Existing saved project appearance values are not overwritten on load.
- Bézier handle hit radius is now 23 scaled pixels instead of 15. The drag state captures the anchor coordinates and restores them during every handle pointer update, so the central anchor cannot be moved by a handle drag. Symmetric tangent modes may still move the opposite handle as designed.
- Automated and physical-device verification is pending. Next: run editor syntax and geometry tests, browser smoke (including a Bézier handle drag asserting unchanged anchor coordinates and changed handle coordinates), then package workflow. Do not claim physical Android testing unless performed.


## 2026-12-19 — Seven touch/vector repairs on main

- Undo/Redo controls now occupy a compact lane above the Pan/Zoom row, with safe-area spacing and short-landscape separation.
- `cornerEligible()` no longer rejects board/hole vector records just because their internal `kind` differs from the selected object type. It still excludes `kind==='procedural'`. BCI angle limit remains an automatic pin-visibility setting only.
- The BCI flyout now includes a `data-bci-influence` range control for selected BCI node(s), independent of angle eligibility. Input changes update `cornerPinDistance`, `bciWeight` and `cornerInfluence`.
- Bézier handle hit radius is 28 scaled pixels; pointer updates preserve the anchor and safely adjust paired handles in symmetric modes.
- Workspace-origin Square/Lasso listens in capture phase on the editor root, captures the pointer on `#workspace-frame` and normalizes coordinates relative to the canvas rectangle, allowing starts outside the canvas.
- `StudioPathCorners.convertBezierNodesToBci(points, indices, subdivisions, closed)` samples affected cubic segments by approximate arc length. The modal dialogue defaults to 1 subdivision; 1 produces sharp BCI nodes and discards Bézier handles; higher values insert sampled sharp BCI nodes. The return value includes `indexMap` for selection remapping.
- New tests cover reset/subdivision/multi-node conversion and browser assertions cover the pin threshold, slider, handle-only drag, conversion dialogue, Square/Lasso origin and control overlap.
- **Final verification:** geometry regression passed; browser smoke run #129 passed on desktop and Android-style mobile; package build run #119 passed; source archive backup run #560 passed. Both nested source ZIP archives passed integrity checks. Physical Android testing remains outstanding.


## Standalone review twin — 2026-12-20

- The project now maintains two active Board Studio representations until the Component layer work begins: the normal multi-file application remains authoritative, and `standalone/board-studio.html` is a self-contained HTML5 review twin.
- The standalone contains the Board Studio markup, CSS, database implementation, geometry modules and editor runtime inline. It does not load external scripts, stylesheets or image assets. The current PCB editor shell has no static raster-image dependencies; user-selected canvas/base textures are already stored as data URLs by the app.
- Regenerate after changing any source dependency with `node .tools/build-standalone.mjs`. Commit the regenerated HTML alongside the normal source changes. Do not edit the generated standalone independently.
- The standalone is for direct review/manual testing; it is not a replacement for the multi-file source, and it does not yet include the separate Asset Gallery application. Component-layer work remains gated until Board-layer regression testing is accepted.


## 2026-12-20 — Unified Board vector editing and edge lifecycle
- **User direction:** Combine shape and node selection/editing into one intelligent selector while retaining independent shape creation and existing Shapes/Boolean quick actions. Lasso and rectangle selection treat the surrounding workspace as unbounded. Convert only selected BCI nodes to Bézier; angled handles begin at zero length. New BCI influence starts at absolute zero while the visible corner-pin affordance begins 50 px away, configurable in settings. Automatically clear selected edges after 4 seconds of inactivity; accept `s`, `ms`, and bare seconds; zero disables.
- **Implementation:** Added contextual node-edit mode to Select, removed the separate Node Edit shelf button, removed workspace coordinate clamping, scoped BCI conversion to selected indices with index-shift handling and preservation of unselected nodes, added zero-distance angled handles and BCI geometry, and added configurable edge timeout and BCI pin display offset.
- **Verification:** Static checks and geometry regression tests are being updated. Browser and physical Android testing remain required; do not mark the Board layer complete until manually tested.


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


## 0.3 Inner-edge crop and persistent path shrink (2026-12-21)

- Inspector inner padding is an inner-edge crop distance in millimetres, separate from procedural path generation. The slider remains a quick range; the adjacent numeric field accepts larger exact values.
- Preview cropping uses a cached inset mask derived from the editable board outline and active hole-cutter boundaries. It hides procedural and hand-drawn bus artwork without creating contact pads or mutating source paths. PNG export renders the same crop into the exported raster image.
- Shrink is an explicit persistent toggle. It scales bus path anchors and Bézier/BCI controls to the projected inner rectangle of the board's four outer sides, stores original geometry for restoration, and reapplies to regenerated routes. It does not run when only the crop distance changes.
- Procedural generation receives zero padding so the Inspector distance is not baked into generator geometry. Board/hole mask cache invalidates when geometry, dimensions, or crop distance changes.
- Updated `standalone/board-studio-unified-selector.html` from the exact current multi-file editor source.
- Verification in this commit: source-level replacement and embed consistency checks only; automated browser/Android checks remain required.


## 0.4 Inspector shrink visibility and physical additive crop repair (2026-12-21)

- Moved **Shrink paths** out of the crop field into its own Inspector control group so it cannot be visually coupled to the crop slider/input. The action has a prominent touch-sized button, explicit On/Off state, and is hidden only in seamless mode where physical-board shrink is not applicable.
- Rebuilt the crop mask in board millimetres with independent X/Y viewport transforms. The cache key now includes the actual board viewport bounds, so zoom and pan cannot reuse a stale mask or change the requested physical inset.
- Board contours and hole-cutter contours are processed as independent crop contributors in separate passes. Overlapping and nested boundaries are no longer collapsed into one compound stroke; each boundary contributes its own crop band.
- The standalone review file is synchronised with the authoritative multi-file editor. Backup archives are excluded from source inspection and modification.
- Verification required: source consistency, syntax, geometry tests, browser smoke, and manual Android web-server validation. No physical-device result is claimed until the user tests it.


## 2026-12-21 — Hole Cutter Layer foundation pass

- Added concentric screw-cutter objects with separate inner/outer physical diameter metadata, board cut preview, guide outlines, project persistence and basic placement controls.
- Added one Corner Screws modifier with two placement options: four corner positions or four side-centre positions. Added a preliminary node-corner target placer that excludes Bézier nodes and rejects crowded/closely-spaced corners.
- Added negative-polarity preview for board base shapes. Positive shapes add to the temporary board region; negative shapes subtract without merging the source objects. Export-time mesh Boolean integration remains pending.
- This is a foundation, not feature-complete. Per-object diameter editing, snap enforcement, exact offset against the inner-padding contour, robust modifier regeneration, groups, polygon cutter creation and final export Boolean processing remain outstanding. Keep Board Layer Beta geometry protected.


## Stabilisation priority — Board Boolean and Hole Cutter regression

- Do not add new Hole Cutter features until Board Layer Boolean and renderer regressions are verified.
- Board rendering treats positive contours as additive contributions and negative contours as subtractive cutouts. Texture/grid drawing must preserve the same subtractive mask.
- Board Boolean operations reject mixed positive/negative polarity selections until a defined polarity-aware Boolean model is implemented; same-polarity results retain polarity.
- Browser smoke uses the unified Select/Edit workflow; the retired `[data-tool="edit"]` selector is not a current UI control.
- Required validation: `npm test`, `npm run lint`, standalone inline-script validation, desktop/mobile browser smoke. Do not claim physical Android validation without a device test.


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
