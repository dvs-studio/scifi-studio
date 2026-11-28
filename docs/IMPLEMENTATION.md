# Implementation Plan

**Last updated:** 2026-11-28T14:50:37Z
**Status:** Dedicated 14-tool shelf and object-level editing controls added; static checks pass; browser verification outstanding.
**Repository:** `dvs-studio/scifi-studio`

## 1. Goal

Create a coherent, touch-friendly browser-based design studio for PCB-inspired artwork, physical PCB layouts, and seamless circuit surfaces. Reconcile the preserved historical projects before replacing fragmented generators with a shared, deterministic geometry foundation.

## 2. Non-negotiable architecture decisions

- Physical board and seamless canvas are two modes of the Board layer.
- Physical mode respects the board outline and configurable inner padding.
- Seamless mode wraps geometry across opposite edges (toroidal topology), without physical-board padding or mirror wrapping.
- Procedural buses and hand-drawn buses share core geometry services but have separate creation/editing workflows.
- Texture Mode is a separate general-purpose texture tool. Its chromium circuit traces are a reference for procedural bus appearance/technique only.
- Line cutters are non-destructive shape modifiers and affect procedural buses only.
- MPCB is the authoritative editable project package. Do not finalize its schema until legacy packages are inspected and reconciled.
- PNG is the first basic export. Standalone SVG export is out of scope for this stage.

## 3. Editor model

### Layer order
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

Keep visual stack order separate from internal dependency/processing order.

### Geometry and handles
- Replace visible Bezier anchors/tangents with draggable handles.
- Each handle supports Curve, Inverted, and Bevel modes.
- Use a common geometry model for board outlines and hand-drawn bus paths.
- Keep interaction usable with both mouse and touch.

### Procedural buses
- Seeded/deterministic generation.
- Straight, curved, branching, and repeating contour patterns.
- Seam-safe path splitting and wrap continuity.
- Correct offset curves and companion contours.
- Collision/intersection prevention, except at explicitly designed junctions.
- Avoid tangled noodle paths, accidental overlaps, and non-repeating decorative shapes.

### Physical vs seamless constraints
| Concern | Physical board | Seamless canvas |
|---|---|---|
| Boundary | Board outline | Canvas edge wraps |
| Inner padding | Configurable | Not applied |
| Edge crossing | Clipped/respected | Continues at opposite edge |
| Preview | Board composition | Optional 3×3 tile preview |
| Holes | Cut through board | Cut through seamless background |

## 4. Appearance and export controls

- Optional bus-only gradient editor: colour stops, stop positions, stop add/remove, angle, and shifting.
- Gradient applies to bus lines consistently and can be disabled for export.
- Embossing is its own effect and must not be conflated with glow.
- Independent seamless texture inputs for board/background and bus lines.
- These controls must work in the initial PNG-export version, not be decorative placeholders.
- Imported PNG component artwork retains its own appearance.

## 5. Components and connection model

- Components are PNG assets.
- Store named contact-pad definitions in the shared gallery database, with normalized positions relative to each component image.
- Contact points follow component translation, rotation, and scale and are snap targets.
- Connector Items represent independent terminals only.
- Terminal is a logical connection point; pad is a physical conductive region. They may coincide but remain distinct concepts.
- Generate editable footprint boundaries from component contact-pad arrangements. Link footprint identity/name to the component symbol/text and regenerate when contact definitions change.

## 6. Other systems

- **Line cutters:** editable, non-destructive Boolean modifiers on procedural buses only; retain original paths.
- **Line stamps:** reusable geometric shapes positioned on buses and resolved into bus geometry during export.
- **Scatter:** independent seeded scatter points; regeneration of one point must not change others; respect board padding in physical mode and wrap in seamless mode.
- **Gallery:** shared modular database for PNG assets, metadata, tags, contact pads, and footprint definitions; soft-delete/restore; never delete a source asset still referenced elsewhere.
- **Settings:** contextual tool/object/group/layer settings, organized by Geometry, Appearance, Behaviour, and Advanced where applicable.

## 7. Export and persistence

### PNG first
Render selected design layers in a deliberate 2D composition. Board/base is underneath; buses sit below components; footprints and component text are visible near their components; soldering/contact details are represented where applicable. Keep controls functional but avoid prematurely building complex material export.

### MPCB
Preserve editable layers, vector paths, geometry, cutter/stamp modifiers, component/gallery identity, contact definitions, footprints, scatter seeds/settings, and project configuration. Inspect current and historical manifests/geometry before designing migration or compatibility rules.

### Blender and AI package
Blender receives resolved flat 2D geometry plus JSON component identity and transforms. AI generation export should include:
- `AI-Generation-Prompt.md`
- `Material-Map-Instructions.md`
- `Project-Summary.json`
- `Component-Reference-Collage.png`
- `PCB-Reference.png` or seamless texture reference

## 8. Implementation sequence

### Phase 0 — Source audit and baseline
- [ ] Inventory every extracted source archive and identify the most complete baseline for each app.
- [ ] Compare generator algorithms, geometry utilities, layer schemas, MPCB manifests, and export implementations.
- [ ] Inspect actual source for Texture Mode chromium traces and record reusable technical patterns without importing Texture Mode into PCB.
- [ ] Establish reproducible baseline screenshots/tests and record known defects.
- [ ] Produce a source/schema compatibility matrix before choosing files to carry forward.

### Phase 1 — Shared data model and geometry core
- [ ] Define board/canvas coordinate system and physical/seamless boundary modes.
- [ ] Define path, contour, junction, endpoint, pad, terminal, and modifier data structures.
- [ ] Implement deterministic seeded geometry generation.
- [ ] Implement seam-safe toroidal path splitting and rejoining.
- [ ] Implement robust offset contours, junction handling, and collision/intersection validation.
- [ ] Add geometry tests for boundaries, offsets, branching, and tile continuity.

### Phase 2 — Board and vector editing
- [ ] Implement Board layer with physical/seamless toggle, boundary, padding, holes, and 3×3 preview.
- [ ] Implement draggable Curve/Inverted/Bevel handles.
- [ ] Add board outline and hand-drawn bus editing on shared geometry core.
- [ ] Validate mouse and touch interactions.

### Phase 3 — Procedural bus engine and modifiers
- [ ] Implement straight, curved, branching, and repeating contour generation.
- [ ] Validate contour spacing, collision avoidance, and designed junctions.
- [ ] Implement procedural-bus-only non-destructive cutters.
- [ ] Implement line stamps and endpoint/contact-pad styles.
- [ ] Compare generated patterns against reference source and chromium-trace visual technique.

### Phase 4 — Components, gallery, connectors, and scatter
- [ ] Implement shared gallery data and asset lifecycle.
- [ ] Add normalized component contact-pad definitions.
- [ ] Add independent terminal objects and snap targets.
- [ ] Generate editable footprints and component labels.
- [ ] Implement deterministic independent scatter points and exclusion zones.

### Phase 5 — Appearance, preview, and PNG export
- [ ] Add independent board/background and bus texture inputs.
- [ ] Add optional bus-only gradient editor.
- [ ] Implement embossing as a separate effect.
- [ ] Implement selected-layer PNG export and 3×3 seamless preview.
- [ ] Verify all initial-version controls affect rendered output.

### Phase 6 — MPCB and downstream integrations
- [ ] Finalize MPCB schema only after legacy schema review.
- [ ] Implement save/load round-trip tests for editable vectors and modifiers.
- [ ] Resolve 2D/3D geometry during save/export rather than continuously during editing.
- [ ] Implement Blender flat geometry plus component metadata export.
- [ ] Implement the AI generation package.

## 9. Acceptance criteria

- Same seed and settings produce the same procedural result.
- Physical mode never leaks generated geometry outside the configured board boundary/padding.
- Seamless mode has no visible discontinuity at any canvas edge in a 3×3 tile test.
- No unintended contour overlaps/intersections; intentional junctions are explicit.
- Companion/offset contours remain valid around bends and seams.
- Changing a single scatter point does not perturb other points.
- Cutters affect procedural buses only and preserve editable source geometry.
- Contact points remain correctly aligned through component transforms.
- Gradient, texture, and emboss controls visibly and independently affect the PNG result.
- MPCB save/load preserves editable project state.
- Tests and manual checks are recorded with exact commands, environment, and outcome.

## 10. Current status and next action

No new engine implementation is claimed complete by this document. The immediate next task is Phase 0: audit the now-extracted archives, identify the strongest source candidates, compare the actual code and project schemas, and update the source reconciliation before selecting the implementation baseline.

## 11. Session update format

For every meaningful session, record:
- UTC timestamp;
- user request / design decision;
- files created or changed;
- source/version used;
- tests or checks actually run and their results;
- unresolved issues and next action.

Update this file, `docs/AGENTIC_HANDOVER.md`, and `docs/conversation/CONVERSATION_LOG.md` together.


## 12. Minimal shell implementation milestone

### User-approved target structure

```text
/
├── index.html
├── logo.svg
├── header.html              # shared header + embedded general UI CSS
├── footer.html              # shared footer fragment
├── .js/
│   ├── app-loader.js
│   ├── navigation.js
│   ├── database.js
│   └── apps/
│       └── pcb-editor.js
├── app/
│   └── pcb-editor.html      # replaceable application body content
├── gallery/
│   └── style.css            # gallery-only styles
└── contents/
    ├── database.json        # portable seed/export format
    └── ...                  # PNG assets
```

The root should remain minimal; the preserved legacy source stays under `backup/` and is not copied wholesale into the active root.

### Loader and compatibility design

- HTTP/local server/hosted: fetch `app/pcb-editor.html`, parse its body content, and replace the shell's app mount. Reinitialize the selected controller after replacement and clean up the previous app.
- `file://`: browsers may block fetch/XHR between local files. Do not rely on flags or browser-specific exceptions. Build a fallback that uses an isolated iframe/document navigation or an embedded build-time template for the initial app, depending on the verified browser behaviour. Keep the visual shell and app-switching contract consistent; document any unavoidable difference between injection and local fallback.
- Use root-relative-to-shell URL resolution rather than leading-slash paths, so deployments in subdirectories work.
- Treat app HTML as trusted first-party application content; do not use unsanitized external HTML.

### Shared database model

Versioned database API with stores/collections:
- `assets`: stable id, relative PNG path, display name, category, tags, dimensions, created/updated timestamps, deleted flag.
- `contactPads`: asset id, named pad id, normalized x/y, pad type and optional dimensions.
- `footprints`: asset id, boundary metadata and pad-derived geometry.
- `tags`: canonical tag id, label and optional grouping.
- `settings`: schema version and user preferences.

Use IndexedDB as primary storage where available, guarded localStorage fallback where permitted, and JSON import/export for portability. The editor and gallery call the same `.js/database.js` API in the same shell document. PNG binaries remain in `contents/`; database records store relative paths, not duplicate image bytes by default. Soft-delete assets and preserve any asset referenced by saved projects.

### Milestone tasks

- [x] Commit this plan and current conversation summary before implementation.
- [x] Create root shell, logo, header/footer fragments and navigation.
- [x] Implement app-body loader and strict local-file fallback (static implementation; browser test pending).
- [x] Implement shared database API and schema seed/export schema (runtime persistence test pending).
- [x] Create the PCB Editor body document from preserved source, removing duplicated shell markup.
- [x] Adapt the original controller to use shared catalogue data and stop its render loop on deactivation.
- [x] Add gallery styling and shared catalogue access (PNG migration pending).
- [ ] Run JavaScript syntax checks; validate local HTTP and `file://` in supported browsers when runtime access is available.

### Current progress and verification

- Preserved source located at `backup/github-original/pcb-editor.html`, `pcb-editor.js`, `shared-header.html`, `shared-footer.html`, `shared.css`, and `app-common.js`.
- No active shell files have been created yet.
- No browser verification has been performed.
- Key open technical point: strict `file://` HTML fetch is not portable; the fallback must be validated rather than represented as identical to HTTP injection.


## 13. Implementation session — 2026-11-28T08:18:00Z

### Completed
- Added the minimal root host and SVG logo.
- Added shared header/footer documents; general UI CSS is embedded in `header.html`.
- Added HTTP fetch-and-inject application switching and a `file://` iframe fallback.
- Added a shared version-1 database API with IndexedDB preference, localStorage/memory fallback, JSON import/export, and parent-frame message bridge.
- Migrated the preserved PCB Editor body markup and its JSZip/RBush/common/controller dependencies into the new layout.
- Added a gallery document and dedicated `gallery/style.css`; its controller reads the shared asset catalogue.
- Seeded 12 component metadata records from the preserved component library.

### Static checks performed
- Parsed all active JavaScript files with the JavaScript engine; all passed after correcting an intermediate controller-edit syntax error.
- Parsed `contents/database.json` and confirmed 12 component records.
- Checked the PCB document's six script references and confirmed the old root-relative script references were removed.
- Checked the shared header for embedded CSS and local top-level navigation links.

### Outstanding
- Browser runtime checks for `file://`, local HTTP, hosted subdirectory paths, app switching, and storage.
- Migrate the original component PNG binaries into `contents/`; current image records count is zero.
- Validate component drawer images and gallery asset previews.
- Rework legacy controller layers, geometry, and interactions to the approved redesign specification.
- Test MPCB save/load and PNG export after integration.

### Next milestone
Browser verification and PNG asset migration, followed by Phase 1 shared data/geometry model work.


## 14. Corrective rebuild milestone

### Cause of rework
The first active app copied legacy PCB Editor markup and controller code into the new directory structure. This violated the user's requirement to make a new web app, not clone the prior one. Treat that first implementation as superseded.

### New implementation constraints
- Author fresh HTML, CSS, UI structure, render loop, controls, data operations, and app controllers.
- Do not copy source code or styling from the legacy editor into active files. Legacy projects remain under `backup/`.
- Keep the minimal shell and requested folder layout unchanged.
- New UI: compact application toolbar, layer dock, central board canvas, contextual inspector and a responsive touch-friendly arrangement.
- Preserve the approved physical-board/seamless modes, layer semantics, shared gallery/catalogue concept, and later geometry/emboss/gradient requirements as a roadmap. Do not claim later capabilities before implementation.
- Preserve app-body replacement for fetched HTTP pages and the `file://` local-frame fallback.

### Corrective tasks
- [ ] Replace the active PCB Editor HTML with original workspace markup and styles.
- [ ] Replace all copied legacy controllers/shared modules/vendor files with original JavaScript modules.
- [ ] Implement the new canvas renderer and starter drawing interactions.
- [ ] Implement shared database access for assets/projects/tags/pads/settings.
- [ ] Implement gallery PNG import, search/filter, previews, and metadata.
- [ ] Verify app switching, local file and HTTP modes, data persistence and PNG export.
- [ ] Update all living documentation with exact test outcomes.

### Scope honesty
This is a staged original rebuild. The first corrective pass should establish the new application structure and a usable starter editor, not pretend the entire geometry engine or full MPCB compatibility is complete.


## 15. Original-app rebuild implementation record

### Completed in this pass
- [x] Replace legacy editor page with original workspace markup and styles.
- [x] Replace copied active controllers, shared modules, and vendor dependencies with newly authored runtime modules.
- [x] Implement original canvas rendering and starter drawing interactions.
- [x] Implement shared database API for assets, projects, tags, contact pads, footprints, and settings.
- [x] Implement gallery PNG import, search/filter, previews, metadata editing, soft archive, and library JSON import/export.
- [x] Preserve the requested shared header/footer, app-body loading, .js/, app/, gallery/, and contents/ locations.

### Static verification completed
- [x] JavaScript syntax checks passed for all five active JavaScript modules.
- [x] Verified root/app/gallery script and stylesheet references.
- [x] Parsed contents/database.json.
- [x] Verified superseded copied runtime modules and vendor libraries are absent from active .js/.

### Browser verification outstanding
- [ ] Confirm HTTP fetch-and-body replacement in a browser.
- [ ] Confirm file-mode frame fallback and parent database bridge in supported browsers.
- [ ] Confirm IndexedDB persistence and JSON import/export.
- [ ] Exercise app switching, touch tools, zoom/pan, PNG export, and project save/load.

### Feature boundary
The starter editor has basic seeded route generation, simple hand-drawn paths, holes, and component markers. It is not yet the final topology/collision engine and does not yet implement the full approved layer-modifier and pad/terminal workflow.


## 16. Tool shelf and object editing milestone

### Completed in this pass
- [x] Add a visible Tool Shelf above the layer stack, grouped into Select & Edit, Geometry & Routing, and Board Elements.
- [x] Add Select, Move, Edit handles, Board, Procedural bus, Hand bus, Line cutter, Line stamp, Hole, Component, Connector, Scatter, Component text, and Manual label tools.
- [x] Add path segment selection and draggable vertex handles.
- [x] Add Curve, Inverted, and Bevel handle modes with corresponding path rendering behaviour.
- [x] Add non-destructive rectangle/ellipse masks that cut only procedural-bus rendering, preserving source paths and leaving hand-drawn buses unaffected.
- [x] Add object-specific inspector controls for path width/colour/name, hole radius, component label/size, connector kind/label/size, cutter shape/dimensions, stamp shape/size, scatter size, and label text/size/colour.
- [x] Wire duplicate/delete to selected object collections; retain project save/load and PNG export.
- [x] Reuse the procedural offscreen canvas for cutter masking instead of creating a fresh bitmap on every redraw.

### Static checks performed
- [x] JavaScript syntax passed for `.js/apps/pcb-editor.js`, `.js/database.js`, `.js/database-bridge.js`, and `.js/app-loader.js`.
- [x] Confirmed all 14 distinct shelf tool types are represented in markup and handled by the controller.
- [x] Confirmed node modes, cutter masking, object field bindings, and all 10 layer visibility keys are present.

### Outstanding browser checks
- [ ] Click through all shelf tools and verify the relevant canvas action.
- [ ] Drag buses and individual handles on mouse and touch.
- [ ] Create, resize, move, duplicate, and delete cutters; confirm only procedural paths are masked.
- [ ] Verify responsive dock opening and inspector controls at phone/tablet widths.
- [ ] Verify save/load round-trip preserves all new object collections.

### Remaining implementation items
Full boolean geometry resolution, collision-aware routing, seamless wrap-aware cutter topology, asset-backed component placement/contact-pad snapping, advanced transform handles, and undo/redo remain open.
