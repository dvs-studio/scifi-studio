# SCI-FI DESIGNER STUDIO — AUTHORITATIVE AGENT HANDOVER

**Last updated:** 2026-11-28T15:12:46.352Z
**Repository:** dvs-studio/scifi-studio (main)
**Purpose:** This document is the current product and engineering source of truth. Read it, docs/IMPLEMENTATION.md, and docs/conversation/CONVERSATION_LOG.md before changing the active application.

## 1. Important correction: build the product the user described

The user has repeatedly corrected work that merely ports or decorates the old PCB editor. The active application must be an independently designed application. Historical projects are references for capabilities, algorithms, formats, and assets only. Do not transplant their page markup, styling, controllers, or shell into the active app. Preserve all historical sources under backup/ and do not modify them.

Do not mistake a starter implementation for the finished product. Report what is actually present and what remains incomplete. Static source checks are not browser verification.

## 2. Product purpose

Sci-Fi Designer Studio is a local-first, browser-based 2D PCB artwork and board-layout studio. It serves two related but distinct workflows:

1. **Physical PCB artwork/layout:** compose artwork within a configurable board boundary, with inner safety padding and board-aware placement.
2. **Seamless circuit-surface artwork:** create tileable circuit patterns on a canvas whose opposite edges connect continuously using true wrap-around topology.

The project is for visual design and editable artwork. Do not imply electrical rule checking, circuit simulation, manufacturability, or electrical connectivity unless those capabilities are separately implemented and validated.

Texture Mode remains a separate general-purpose texture application. Its chromium/conduit trace appearance and techniques may be studied as visual/technical references, but Texture Mode is not to be merged into the PCB editor or its geometry engine.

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

The procedural chromium circuit-trace technique in the separate Texture Mode may be used as a reference for appearance, not as permission to merge that separate app into this editor.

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
- Current shelf includes 14 tools: Select, Move, Edit handles, Board, Procedural bus, Hand bus, Line cutter, Line stamp, Hole, Component, Connector, Scatter, Component text, Manual label.
- Starter interactions include object selection/movement, path point handles and Curve/Inverted/Bevel modes, point insertion/removal, procedural bus generation, two-click hand bus creation, cutter preview masks, stamps, holes, component marker placeholders, connector markers, scatter points, text/labels, duplicate/delete, layer visibility, board/seamless toggle, zoom/pan, project save/load, and PNG export.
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
