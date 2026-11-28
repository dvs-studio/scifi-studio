# SCI-FI DESIGNER STUDIO — CENTRAL AGENTIC HANDOVER

**Status:** Approved redesign; new minimal shell architecture and implementation underway.
**Owner:** Victory Ukpong.  
**Repository:** `dvs-studio/scifi-studio`.  
**This is the single authoritative handover for future AI agents and human contributors.**

## 1. Mandatory first-read protocol

Before changing any project file:

1. Read this document completely.
2. Read `docs/SOURCE_RECONCILIATION.md`, `docs/PROJECT_ARCHITECTURE.md`, `docs/FEATURE_STATUS.md`, `docs/FUTURE_ROADMAP.md`, and `docs/ORIGINAL_DOCUMENTS_INDEX.md`.
3. Inspect the actual source files for the area being discussed. Documentation is historical evidence, not proof that a feature works.
4. Identify which source version a claim refers to: GitHub original, assistant-generated package, Claude-era export, or Grok-era export.
5. Do not silently merge incompatible designs, schemas, algorithms, or file layouts.
6. Do not start the redesign or implementation until Victory has discussed and approved the new direction.

After every meaningful work session, update this handover, feature status, roadmap, and consolidation/change log. Record exact files changed, checks actually run, results, known limitations, and remaining work. Never mark a feature verified merely because an older Markdown file says it passed.

## 2. Current phase and intent

The immediate task is to consolidate and preserve the existing project versions in GitHub, understand the complete history and current code, and then discuss a new direction.

Victory has said that the existing work is limited and has drifted out of proportion. The intention is to rebuild and redesign the application after the project has been understood. This is not permission to choose a new architecture or begin coding the redesign now.

## 3. Existing GitHub project — observed structure

The pre-consolidation GitHub repository contains five root HTML pages:
- `index.html`: Studio Hub and application launcher.
- `pcb-editor.html`: PCB Editor and MPCB workflow.
- `line-generator.html`: procedural circuit line generator.
- `texture-generator.html`: asset-driven fake PCB texture generator.
- `texture-mode.html`: image/PBR/3D texture workflow.

The main JavaScript controllers are separate root files: `pcb-editor.js`, `line-generator.js`, `texture-generator.js`, and `texture-mode.js`. Shared code is in `app-common.js`, `shared-shell.js`, and `shared.css`. Header/footer source fragments are `shared-header.html` and `shared-footer.html`. Other important directories are `vendor/`, `workers/`, `assets/`, `data/`, `scripts/`, `public/`, and `docs/`.

The current package also contains Vite/React/Tailwind scaffolding (`package.json`, `vite.config.ts`, `src/`, `tsconfig.json`, and `bun.lock`). Do not assume this scaffold is the runtime architecture of the standalone HTML applications.

## 4. Existing application purposes

- **PCB Editor:** 2D board composition with a millimetre-based coordinate model, outline, reference image, holes, traces/buses, components, silkscreen, scatter/flocking controls, and MPCB import/export code.
- **Line Generator:** standalone seeded procedural circuit-line artwork with several path styles, branches/pairs, seamless wrapping, tiling preview, styling, and PNG export.
- **Texture Generator:** independent asset-driven procedural PCB-like surface generator with draggable component assets, themes, traces/vias, tiling preview, and PNG export.
- **Texture Mode:** image blending and seamless processing, chromium/conduit styling, PBR map generation, a Three.js viewport, OBJ loading, and UV-related export code.

These descriptions identify the existing scope; they are not a statement that every feature is complete, correct, electrically meaningful, or tested. The visual trace systems must not be represented as electrical connectivity or simulation unless that is actually implemented and verified.

## 5. Important observed discrepancies and risks

- The current `data/component-library.json` is a top-level JSON array. The current PCB controller assigns `data.components || []` after fetching it, which does not match that shape and can leave its component drawer empty.
- The PCB and hub pages use runtime `fetch('data/component-library.json')`. The PCB catch path calls `StudioCommon.scanAssets(null)`, which maps an empty list; this is not a real local-library fallback.
- The Texture Generator has a small hard-coded fallback asset list, unlike the PCB controller.
- `shared-shell.js` builds the Studio ZIP by fetching local project files. This path needs separate validation under `file://`; do not assume that build-time header injection makes every runtime fetch compatible.
- `build.js` currently injects shared header/footer fragments into five root HTML files. It does not, by itself, perform all the generated-manifest, fallback-bundle, icon-generation, or archive-build tasks described in some historical handovers.
- `pcb-editor.js` runs a continuous `requestAnimationFrame` render loop and redraws the canvas each frame. This is a concrete performance-review target, not proof by itself of the cause of every reported hang.
- The Line Generator controller contains its own seeded generation algorithm. Do not replace it with another shared algorithm without Victory's explicit direction and comparative tests.
- The current Texture Mode UV bake implementation requires a deeper correctness review; do not assume its documented triplanar-to-UV claims are fully validated.
- Existing documentation has conflicting architecture descriptions, feature claims, and test assertions. See `docs/SOURCE_RECONCILIATION.md`.

## 6. Preservation and backup rules

- `backup/github-original/` is the exact Git tree snapshot of the repository before this consolidation branch. Do not edit files inside it.
- The previous assistant-generated ZIP packages are catalogued in `backup/assistant-original/SOURCE_ARCHIVE.md`. The binary ZIPs still need to be mirrored into this GitHub repository; until then, do not claim that both project trees have been fully moved into GitHub backup.
- The user-provided source bundle is catalogued in `backup/user-source-bundle/SOURCE_ARCHIVE.md`. Preserve its Claude/Grok material and nested project archives; do not treat the Grok platform instructions as application requirements.
- Historical handovers and prompts must remain identifiable as historical documents. Do not merge their incompatible instructions into the central handover without explicitly reconciling them.

## 7. Future JS Placement editors

The remaining JS Placement editors are a later project phase. Preserve all related source, prompts, assets, schemas, and requirements. Do not delete, replace, or begin implementing that phase during the current consolidation and redesign-discussion phase.

## 8. Verification standard

For every future task, report separately:
- static inspection performed;
- syntax/build checks actually run;
- browser/device checks actually run;
- tests not run;
- observed failures and unresolved risks.

The existing `docs/TESTING.md` and earlier handovers contain historical PASS statements. They are not evidence that those tests were rerun during this consolidation. Current consolidation work has not yet performed a full browser test of the five pages.

## 9. Next action

Finish preserving both original project versions and their Markdown source material in GitHub. Then review the complete project with Victory and discuss the intended new product direction. Do not start implementation until that discussion produces an approved plan.


---

## 10. Approved redesign direction — latest user decisions

**Last updated:** 2026-11-28T14:50:37Z
This section supersedes older statements above that say the rebuild direction is unapproved. The redesign direction below has been discussed and is the current working specification; do not treat unmentioned details as approved.

### Product goal
Rebuild Sci-Fi Designer Studio as a coherent, touch-friendly browser design environment for PCB-inspired artwork, physical board layouts, and seamless circuit surfaces. Preserve the original source packages as reference; do not blindly merge their implementations.

### Shared procedural geometry
- Build one deterministic geometry engine for procedural buses in both physical-board and seamless modes.
- Physical-board mode uses configurable inner padding and respects the board boundary.
- Seamless mode uses true wrap-around/toroidal edges and does not apply physical-board padding.
- Preserve useful straight, curved, branch, and repeating-contour patterns while preventing noodle-like paths, overlapping contours, and unintended intersections.
- Use the procedural chromium circuit-trace technique from Texture Mode as a reference only. Texture Mode itself remains a separate general-purpose texture system and is outside the PCB engine rebuild.
- Geometry, seam splitting, offsets, junctions, and collision checks must be shared rather than reimplemented inconsistently in each generator.

### Bus appearance and export
- Optional CorelDRAW-style gradient editor for bus lines only, with add/remove colour stops, per-stop colour and position, gradient angle, and shifting. It applies consistently to bus lines and can be disabled for export.
- Embossing is a distinct effect. Do not substitute glow for embossing or combine their controls.
- Allow independent seamless texture inputs for the board/background and bus lines.
- PNG export is the first basic output, but the above controls must be functional in the initial implementation.

### Editor and layers
The agreed visual layer order is: Board; Holes; Procedural buses; Line cutter; Hand-drawn bus; Line stamps; Connector items; Scatter; Component text; Manual labels. Visual stack order is distinct from internal processing order.

Replace visible Bezier anchor/tangent editing with draggable handles whose modes are Curve, Inverted, and Bevel. Keep touch interaction straightforward. Procedural and hand-drawn buses share the geometry foundation but retain separate generation/editing controls. Line cutters are editable, non-destructive Boolean modifiers affecting procedural buses only; preserve source bus data. Line stamps are reusable geometry merged into the appropriate bus geometry during export.

### Board and seamless behaviour
Both modes are configured through the Board layer. Disabling the physical boundary enables canvas-sized seamless output; seamless edges wrap, not mirror. A 3×3 preview can be enabled in seamless mode. Holes continue to cut through the board/background. Physical-board mode respects board boundaries and inner padding.

### Components and connectivity
Components are placed PNG assets with individually defined named contact points stored in the shared gallery database using normalized image-relative coordinates. Contact points follow component transforms and act as snap targets. Connector Items represent independent terminals, not whole component footprints. A generated editable footprint boundary is derived from the component contact-pad arrangement and follows component identity/text. Distinguish physical pads from logical terminals even where they coincide.

### Export and project preservation
- PNG export initially renders selected design layers in the intended 2D composition.
- Do not offer standalone SVG export at this stage. Preserve editable vector paths and modifiers in MPCB.
- MPCB remains the authoritative editable project package. Inspect and reconcile existing schemas before finalizing a new schema.
- Blender export receives resolved flat 2D geometry plus component identity/transform metadata.
- AI generation package should contain Markdown instructions, material-map instructions, project summary JSON, numbered component reference collage, and PCB/seamless reference image.

## 11. Required living-document update protocol

After every meaningful project conversation, design decision, implementation session, or repository operation, update these three files together in the same logical change:
1. `docs/conversation/CONVERSATION_LOG.md` — dated chronological record of the user request, decisions, assistant/repository action, and outcome.
2. `docs/AGENTIC_HANDOVER.md` — current instructions, constraints, verified repository state, and next action.
3. `docs/IMPLEMENTATION.md` — implementation status, task sequence, acceptance criteria, checks, and unresolved items.

Use ISO-8601 UTC timestamps. Update each file's **Last updated** field. Never invent missing conversation text or claim a complete verbatim transcript when only summaries are available. Label reconstructed historical entries as summaries. Keep the three files consistent; update the root README if the project goal or entry points change.

## 12. AI agent access

Root `AGENTS.md` is the cross-agent entry point. `GEMINI.md` and `.github/copilot-instructions.md` point other assistants to the same source of truth. Any agent must read those instructions and the three living documents before making changes. Do not create a tracked root `.git` file: Git reserves that name for repository metadata and does not permit it as a normal tracked file.


## 12. New shell architecture — approved 2026-11-28

The latest user direction authorizes implementation of a minimal active application shell. This section supersedes older consolidation-only statements and older next-action instructions that prohibit implementation.

### Active project layout

- Root: `index.html` and the project logo asset. Keep the root free of duplicate application pages and unnecessary stylesheets.
- `header.html`: shared header fragment and embedded general UI CSS. This is the canonical shared shell styling location.
- `footer.html`: shared footer fragment.
- `.js/`: application loader, navigation, shared database module, and application controllers/modules.
- `app/`: replaceable application body documents, beginning with `pcb-editor.html`.
- `gallery/`: gallery-specific `style.css`; gallery UI/content is mounted into the shared application body.
- `contents/`: PNG assets and the local asset catalogue/database seed data.
- Preserve all original and extracted source trees under `backup/`; do not edit them in place.

### Runtime contract

- The shell owns the persistent document, header, footer, navigation, and shared runtime.
- Selecting an app loads its HTML document and replaces only the app-body mount, then initializes the corresponding controller.
- HTTP/local-server/hosted mode uses same-origin fetch to retrieve the selected HTML and its modules.
- Strict `file://` mode must not assume HTML fetch works. Provide a local fallback that remains functional in browsers with file-origin restrictions; clearly isolate this fallback and keep the same body-mount contract where technically possible.
- Avoid inline event-handler attributes. Keep controller startup/teardown explicit so repeated app switches do not duplicate listeners or animation loops.
- Use relative URLs resolved from the repository root and a single URL/path resolver for local and hosted operation.

### Shared local database

- One shared database API is used by the editor and gallery; neither app owns a separate asset catalogue.
- Store versioned records for assets, tags, contact-pad definitions, footprint metadata, and soft-delete state. PNG files remain under `contents/`; records reference stable relative asset paths.
- Prefer IndexedDB when available, use a guarded localStorage fallback where supported, and provide JSON export/import as a portable recovery/transfer path. Do not claim browser storage is guaranteed for every `file://` implementation.
- The shell loads the database module once; body replacement does not create a second database instance.
- Keep the database schema migration-aware and validate records before writes.

### Implementation order

1. Add the architecture plan and log entry before code changes.
2. Create the shell, logo, shared header/footer, and navigation.
3. Create a loader with HTTP injection and a tested/explicit local-file fallback.
4. Add the shared database API and sample schema.
5. Extract/trim the preserved PCB Editor markup into `app/pcb-editor.html` and adapt controller dependencies incrementally.
6. Add gallery body UI and its isolated stylesheet.
7. Run syntax checks and verify HTTP/local-file behaviour where a browser runtime is available; record unrun checks honestly.

### Source preservation and scope

The baseline source is the preserved GitHub original at `backup/github-original/`. Historical archives remain reference-only. The first implementation target is the PCB Editor; do not silently port the other generators or Texture Mode into this shell.


## 13. Initial implementation status — 2026-11-28T08:18:00Z

### Created active files
The minimal shell, logo, shared header/footer, loader, shared database and bridge, migrated PCB Editor document/controller, gallery document/controller/style, local JSZip/RBush dependencies, and database seed/export JSON have been committed on `main`.

### Runtime behaviour implemented
- HTTP mode fetches shared header/footer fragments and the selected app HTML, transfers app styles, replaces the app mount, then loads its scripts in order.
- Strict `file://` mode opens the header, app, and footer as local frames; the editor/gallery communicate with the parent database through a restricted `postMessage` bridge.
- App switching dispatches a lifecycle event; the PCB render loop stops when its canvas is detached.
- The shared database exposes component reads, asset listing/writes, soft-delete/restore, and JSON import/export.

### Known limitations
- Binary PNG files have not yet been migrated into `contents/`; the 12-record catalogue currently falls back to its package-type thumbnail when images are absent.
- The IndexedDB/localStorage fallback has only been statically inspected; storage persistence under individual `file://` browser implementations is not verified.
- No browser, touch, visual, or project import/export test has been run.
- The original controller remains a transitional baseline. The approved redesigned layer stack and shared procedural geometry engine are not yet implemented.

### Next action
Run the shell in a browser through both local HTTP and `file://`, fix observed integration issues, migrate PNGs, then continue with the editor redesign. Do not claim runtime compatibility until those checks pass.


## 14. Corrective rebuild direction — 2026-11-28T13:28:00Z

The initial active PCB Editor was a port of the legacy implementation. That was the wrong interpretation of the request. It is not the new app. The approved correction is to author a new application using the old projects only as conceptual references for capabilities and data requirements.

**Hard rule:** Do not transplant the legacy PCB page HTML, its CSS, its controller, or its shared shell into the new active application. Preserve them under `backup/` only. New application markup, styles, modules, interaction flow, and rendering code must be original.

The user-approved file layout remains:
- root `index.html`, logo asset, `header.html`, `footer.html`;
- shared general UI CSS embedded in `header.html`;
- JavaScript modules under `.js/`;
- replaceable page/body documents under `app/`;
- gallery-specific `gallery/style.css`;
- PNG and other image content under `contents/`.

The new editor starts as a fresh responsive design workspace: a compact tool shelf, layer dock, central board/canvas stage, and contextual inspector. Board and seamless modes, the agreed layer concepts, procedural artwork, shared component/gallery database, and PNG/project export are product requirements; they are not reasons to reproduce the old layout.

The runtime remains dual-mode: HTTP/local/hosted uses fetched HTML to replace the app mount; `file://` uses a local-frame fallback because local-file fetching is browser-restricted. Database access must be shared between the shell, editor, and gallery, including the frame bridge.

The prior initial-port implementation is superseded. Only features newly implemented and checked in this rebuild may be labelled active. Historical files stay preserved in backups.


## 15. Corrective rebuild results — 2026-11-28T13:38:50Z

### Original active application delivered
- Replaced the copied legacy PCB page with a newly designed canvas-first Board Studio: compact command bar, left layer stack, central drawing surface, contextual inspector, and status strip.
- Authored a new canvas renderer and seeded path generator. Added Select, Bus, Hole, and Component tools; board/seamless switching; inner padding; grid and palette controls; zoom and pan; deterministic path regeneration; project save/load; and PNG export.
- Added a new Asset Gallery with PNG import, search, category filters, metadata editing, soft-delete archive, and library JSON import/export.
- Rebuilt the shared header, footer, logo, application loader, database API, and frame bridge in original code.
- Extended the shared database to store assets (including PNG data), projects, tags, named contact-pad records, footprint metadata, and settings. Editor and gallery use the same API in HTTP injection mode and the frame bridge in file mode.
- Removed the copied legacy controller/common/shared-shell and vendor library files from the active JavaScript runtime. Their original source remains preserved under backup/github-original/.

### Verified statically
- JavaScript parser checks passed for app-loader.js, database.js, database-bridge.js, apps/pcb-editor.js, and apps/gallery.js.
- Root loader references only the new database and app loader.
- PCB Editor loads only the new database bridge and new PCB controller.
- Gallery uses gallery/style.css, the database bridge, and the new gallery controller.
- header.html contains its embedded shared CSS and links to both app destinations.
- The database schema file parses as JSON and declares assets, projects, tags, contactPads, footprints, and settings.
- Superseded legacy runtime dependencies are absent from the active JavaScript folder.

### Not verified in a browser
No interactive browser, touch-device, HTTP-server, strict file-mode, IndexedDB persistence, PNG export, or project round-trip test was completed. Do not describe those as passed.

### Current limitation
This is an original first working-stage interface, not the entire approved roadmap. Advanced geometry validation/collision handling, editable Curve/Inverted/Bevel handles, non-destructive cutters, line stamps, pad/terminal snapping, full material appearance controls, and MPCB migration remain future work.


## 16. Tool shelf and object editing — 2026-11-28T14:50:37Z

### User correction addressed
The previous editor did not expose the requested tool shelf or enough object-level controls. A dedicated Tool Shelf now sits above the layer stack in the left dock. The controls are functional canvas tools, not decorative placeholders.

### Available tools
- **Select:** pick paths and board objects by point/segment hit testing and open object-specific inspector controls.
- **Move:** drag selected buses, holes, component markers, cutters, stamps, terminals, scatter points, and labels.
- **Edit handles:** expose draggable path vertices; each selected vertex supports Curve, Inverted, and Bevel modes. Add/remove point actions are available for selected buses.
- **Board:** edit board dimensions and inner padding; physical and seamless modes remain selectable.
- **Procedural bus:** generate deterministic paths using seed and count controls; clear only the procedural layer.
- **Hand bus:** create editable two-point or orthogonal bus paths.
- **Line cutter:** drag rectangle or ellipse masks. Masks are rendered non-destructively against procedural paths; hand-drawn paths are not masked. Selected cutter shape and dimensions can be modified.
- **Line stamp:** place ring or square stamps and edit size/shape.
- **Hole, Component, Connector, Scatter, Component text, Manual label:** create individual objects and edit their available metadata/size/type/text controls.
- Duplicate and Delete actions apply to the selected object type.

### Responsive access
Desktop shows the Tool Shelf above the layer stack. Narrow layouts expose the left dock through the Layers/Tools toggle in the top bar; the right inspector remains separately toggleable.

### Verification
JavaScript parser checks passed for the editor controller, database, database bridge, and app loader. Static checks confirmed all 14 shelf tools have a handler path, the Curve/Inverted/Bevel options are present, cutter masks use a separate destination-out buffer, object editing fields are wired, and the 10 layer visibility keys match the editor model. No real browser interaction or responsive-device test has yet been run.

### Remaining work
More advanced work remains: full boolean geometry output, collision-aware shared routing, true seam-safe cutter wrapping, asset-backed component placement with contact-pad snapping, richer object transform controls, and undo/redo history. Do not claim these as complete.
