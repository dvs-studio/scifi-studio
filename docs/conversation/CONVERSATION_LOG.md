# Conversation Log

**Last updated: 2026-12-19T20:20:00Z**
**Timezone:** UTC  
**Scope note:** This is a chronological project record reconstructed from the conversation history and project context currently available to the assistant. It is not a verbatim export of every message from every past chat. Entries labelled “summary” preserve decisions and outcomes without inventing unavailable wording. Future sessions must append dated entries and update the timestamp.

## 2026-11-09 — Project identity and preservation context
- **User direction (summary):** Sci-Fi Designer is a static browser-based PCB/layout application. The PCB generators precede the later JS Placement phase. MPCB supports Blender-oriented output.
- **Project constraint:** Preserve the earlier versions, prompts, and agent handovers so the project can be reviewed and rebuilt without losing historical context.

## 2026-11-28 — Consolidation and redesign decisions

### 01:14:58 UTC — Consolidation plan (retrieved conversation summary)
- **User direction (summary):** Consolidate project versions under `backup/`, preserving the GitHub original, assistant-generated source, user-provided source bundle, and historical agentic handovers.
- **Working branch:** `project-consolidation/backup-and-handover` was used during consolidation.
- **Preservation rule:** Do not begin the redesign until the source material has been preserved and reviewed.

### 01:15:19 UTC — Prior consolidation status (retrieved assistant summary)
- GitHub original source was preserved under `backup/github-original/`.
- The combined source archive was prepared for repository upload; extraction had not yet been verified at that point.

### 03:02:40 UTC — Redesign requirements (retrieved conversation summary)
- **Board modes:** Support physical PCB board and seamless canvas workflows; seamless mode wraps around edges.
- **Layer direction:** Board, Holes, Procedural buses, Line cutter, Hand-drawn bus, Line stamps, Connector items, Scatter, Component text, Manual labels.
- **Vector editing:** Replace visible Bezier anchors/tangents with draggable handles using Curve, Inverted, and Bevel modes.
- **Bus systems:** Procedural and hand-drawn buses share geometry foundations but remain separate editing systems.
- **Cutters:** Behave as erasers/Boolean modifiers for procedural buses only; preserve source geometry.
- **Components:** PNG assets with normalized contact-point definitions; independent connector terminals; editable generated footprints.
- **Persistence/export:** MPCB retains editable vectors and project metadata; Blender receives resolved flat 2D geometry plus component JSON; basic selected-layer PNG export first; no standalone SVG export for this stage.
- **AI handoff:** Use Markdown prompts/instructions and structured project summary assets.

### 07:34:41 UTC — Appearance and procedural-engine clarifications (retrieved conversation summary)
- **Gradient:** Optional CorelDRAW-style visual gradient editor for bus lines only; editable colour stops/positions, angle, and shifting; applies to bus lines and can be disabled for export.
- **Embossing:** The intended effect is embossing, not glow. Embossing is separate from gradient and glow controls.
- **Textures:** Independent seamless texture inputs for board/background and bus lines; controls should function in the initial PNG export.
- **Unified engine:** Combine useful procedural capabilities from both original seamless generation methods. Physical board mode uses configurable inner padding and board boundaries; seamless mode uses toroidal wrapping and no physical-board padding.
- **Pattern quality:** Preserve useful straight/curved paths and repeating contours; avoid tangled noodle-like paths, overlaps, and unintended intersections.
- **Texture Mode boundary:** Texture Mode is not part of the PCB procedural engine rebuild. Its chromium circuit-trace technique is a reference only.

## 2026-11-28 — Repository extraction and documentation request

### 07:46:28 UTC — Nested archive extraction workflow (GitHub Actions run)
- Updated the extraction workflow to unpack the supplied outer archive and nested ZIP archives recursively into separate `*-extracted` directories under `backup/`.
- First extraction pass revealed incorrect nested `backup/backup/` paths and incomplete recursive extraction. The workflow was corrected to strip the archive's `backup/` prefix and recursively process nested ZIP files.
- **Verified outcome:** GitHub tree inspection showed 1,171 extracted paths containing files under the backup extraction folders, with no remaining `backup/backup/` prefix. Original ZIPs remain preserved.
- **Workflow run:** https://github.com/dvs-studio/scifi-studio/actions/runs/46122781754
- **Repository:** https://github.com/dvs-studio/scifi-studio/tree/main/backup

### 07:53:33 UTC — Living documentation and AI entry points
- **User request:** Create a continuously updated conversation log with the latest timestamp, keep it synchronized with the agentic handover and an implementation document, make all three accessible from the main repository, update the main README with a brief project goal/overview, and provide an AI-friendly repository entry point.
- **Action in progress:** Create/update the root overview, conversation log, agentic handover, implementation plan, and cross-agent instruction files.
- **Important limitation:** This log cannot claim to contain verbatim messages from historical chats that are not available in the current conversation context. It records the retrieved chronology and decisions, and must be appended to in future sessions.

## Ongoing append format

### YYYY-MM-DDTHH:MM:SSZ — Short session title
- **User request / decision:**
- **Assistant action / repository changes:**
- **Verification:**
- **Open items / next step:**


## 2026-11-28T08:10:00Z — New application shell and runtime architecture

- **User direction (summary):** Begin implementation in the main repository. Keep the active root minimal: a logo asset and `index.html`; place shared general UI styling in the shared `header.html` fragment, with a separate `footer.html`. Put JavaScript in `.js/`; keep the gallery's dedicated stylesheet at `gallery/style.css`; place replaceable application body documents under `app/`; store PNG assets under `contents/`.
- **Application loading:** Selecting the PCB Editor should load `app/pcb-editor.html` and replace the active application body while retaining the shared shell. The same shell should work from `file://`, a local HTTP server, and a hosted website.
- **Database direction:** Design one shared browser-side asset/catalogue database that can be accessed by both the editor and gallery, with a stable schema, shared module, and persistence fallback suitable for local-file restrictions.
- **Implementation plan:** Audit the preserved PCB Editor markup/controller and shared shell; build the minimal shell and shared fragments; add the application-body loader and navigation; implement a same-document shared database module; then adapt and integrate the preserved editor in controlled steps.
- **Compatibility constraint discovered:** Standard browser security does not guarantee `fetch(file://...)` access to local HTML documents. HTTP mode can fetch and inject the HTML body. Local-file mode must use a browser-safe fallback (same-document embedded template or an isolated local document/iframe fallback) rather than claiming unrestricted local fetch works.
- **Conversation completeness:** This entry records the requirements available in this conversation and the project context. It is not a verbatim export of unavailable historical chat messages; the prior reconstructed log remains explicitly labelled as such.
- **Verification:** Preserved source files were fetched from `backup/github-original/`; no new application code or browser test has been run yet.
- **Next:** Commit this architecture and implementation plan before creating the new shell files.


## 2026-11-28T08:18:00Z — Initial shell implementation

- **User request / decision:** Begin the rebuild using a minimal root, shared header/footer, JavaScript under `.js/`, replaceable app documents under `app/`, gallery-only `gallery/style.css`, PNG destination `contents/`, and one database shared by the PCB Editor and gallery. The editor app document should replace the body mount when selected and support `file://`, local HTTP, and hosted use.
- **Plan committed first:** Updated the handover and implementation plan before creating application files. The plan specifies the HTTP fetch/injection route and a local-file iframe fallback because strict browser file-origin rules do not guarantee local HTML fetch.
- **Files created:** `index.html`, `logo.svg`, `header.html`, `footer.html`, `.js/app-loader.js`, `.js/database.js`, `.js/database-seed.js`, `.js/database-bridge.js`, `.js/shared-shell.js`, `.js/app-common.js`, `.js/apps/pcb-editor.js`, `.js/apps/gallery.js`, `.js/vendor/jszip.min.js`, `.js/vendor/rbush.min.js`, `app/pcb-editor.html`, `app/gallery.html`, `gallery/style.css`, and `contents/database.json`.
- **Source used:** PCB Editor markup/controller, shared CSS/header/footer/shell, common utilities, JSZip, RBush, and the component catalogue were copied from the preserved `backup/github-original/` snapshot. The legacy controller's catalogue loading was redirected to the shared database API; its render loop now stops when its body is removed.
- **Database:** Shared version-1 API with IndexedDB preference, guarded localStorage/memory fallback, soft-delete/restore, and JSON import/export. The initial catalogue seed contains 12 component metadata records. PNG records are currently empty; binary PNG migration into `contents/` remains outstanding.
- **Checks:** JavaScript syntax parsing passed for the loader, database, bridge, shared shell, common utilities, PCB controller, gallery controller, and both vendor scripts. The database JSON parsed and contains 12 component records. Static checks confirmed the PCB body document has its workspace and six migrated script references, no legacy root script references, and the header embeds CSS and has top-level local navigation.
- **Not tested:** No real browser session, mobile/touch check, local-file browser check, HTTP server run, IndexedDB persistence test, MPCB round-trip, or visual regression has been performed. Static syntax checks are not runtime verification.
- **Next:** Verify loader behaviour in browsers; migrate referenced PNGs into `contents/`; test the component drawer and gallery against the shared DB; then adapt the PCB controller to the approved new layer/geometry design.


## 2026-11-28T13:28:00Z — Corrective rebuild: original application, not legacy port

- **User correction:** The first implementation copied the preserved PCB Editor's existing markup and controller into the new folder layout. This was not the requested new application and wrongly treated the old source as the product design. The user asked for a completely new web app using earlier functionality only as conceptual guidance.
- **Correction / decision:** Replace the active editor UI and all active app controllers with original code and a new interaction model. Do not reuse the legacy PCB page markup, styling, shell, or controller. Keep every historical source intact under `backup/`.
- **Keep folder contract:** Minimal root shell (`index.html`, logo, `header.html`, `footer.html`); shared general UI CSS embedded in `header.html`; JavaScript under `.js/`; replaceable app documents under `app/`; gallery-only stylesheet at `gallery/style.css`; PNG content under `contents/`.
- **New product experience:** Design a fresh, touch-friendly PCB artwork workspace with its own toolbar, layer dock, central canvas, and context inspector. The approved layer concepts and physical/seamless board modes remain requirements, but the interface and implementation are newly authored.
- **Runtime contract:** HTTP/local/hosted mode fetches an app HTML document and replaces the application mount. Strict `file://` mode uses a local iframe fallback rather than assuming local-file fetch is permitted.
- **Shared database:** One versioned browser database serves the editor and gallery. It stores asset PNG data, metadata, tags, contact-pad definitions, projects, and settings, with JSON import/export.
- **Source handling:** Legacy copied active files must be removed or replaced; original reference implementations remain in `backup/github-original/` and the other archive folders.
- **Verification rule:** Static JavaScript checks do not establish browser/runtime compatibility. Record file-mode, HTTP-mode, app-switching, persistence, touch, and export checks separately.
- **Next:** Replace the migrated app with the new interface/controller and update the README, handover, plan, and this log as implementation progresses.


## 2026-11-28T13:38:50Z — Original application rebuild and correction verification

- **Correction carried out:** Replaced the legacy editor transplant with an independently designed canvas-first workspace. Replaced the active gallery and runtime modules too; original code remains intact under backup/.
- **New editor:** New HTML/CSS layout, layer dock, canvas renderer, seeded trace paths, physical/seamless switching, editable bus drawing, hole/component placement, selection, palette/board controls, grid, pan/zoom, project persistence, and PNG export.
- **New gallery:** New responsive asset gallery with PNG import, category filters, search, metadata editing, soft deletion, and library JSON import/export.
- **New architecture:** Shared versioned IndexedDB-first database with guarded localStorage/memory fallback. Stores cover assets, projects, tags, contact pads, footprints, and settings. The loader uses fetch-and-replace in HTTP mode and local document frames plus a restricted message bridge in file mode.
- **Active legacy files removed:** .js/shared-shell.js, .js/app-common.js, .js/database-seed.js, .js/vendor/jszip.min.js, and .js/vendor/rbush.min.js.
- **Static verification:** JavaScript syntax checks passed for all five active JS modules. Checked all active page script/style references, embedded header CSS, app navigation links, and parsed the database schema JSON.
- **Browser verification:** Not completed. HTTP operation, strict local-file behaviour, IndexedDB persistence, UI interactions, touch, PNG export, and project round-trip still need browser tests.
- **Remaining product work:** Advanced seam-safe geometry/collision prevention, dedicated editable handle modes, cutters, stamps, normalized pad/terminal snapping, full emboss/gradient/texture controls, and MPCB compatibility.


## 2026-11-28T14:50:37Z — Add missing Tool Shelf and object editing controls

- **User report:** The editor exposed only a few top-bar buttons and lacked a real shelf of tools to modify and manage objects.
- **UI change:** Added a dedicated grouped Tool Shelf above the Layer Stack in the left dock, with 14 distinct tools: Select, Move, Edit handles, Board, Procedural bus, Hand bus, Line cutter, Line stamp, Hole, Component, Connector, Scatter, Component text, and Manual label.
- **Interaction change:** Added object/segment hit testing; drag-to-move for object types; per-vertex path handles; Curve, Inverted, and Bevel node modes; point insertion/removal; procedural-only non-destructive cutter masks; stamps; connectors; scatter points; and label placement.
- **Inspector change:** Added contextual controls for selected paths, holes, components, connectors, cutters, stamps, scatter points, and labels. Added cutter width/height controls; fixed tool-level settings so they work even when no object is selected.
- **Layer integration:** All 10 layer visibility keys have corresponding render conditions/collections. Duplicate and Delete act on the selected object collection.
- **Performance detail:** The offscreen procedural mask canvas is reused between redraws.
- **Static verification:** Parser checks passed for the editor controller, database, bridge, and loader. Confirmed all 14 shelf tool names, matching handlers, node-mode choices, cutter destination-out masking, object edit field bindings, and layer visibility keys.
- **Not tested:** Real browser pointer/touch interactions, cutter appearance, file-mode/HTTP app switching, responsive viewport behaviour, and project save/load round-trip have not been run.
- **Remaining:** Full boolean geometry, collision-aware routing, seam-wrapped cutters, PNG-backed component placement and contact-pad snapping, richer transforms, and undo/redo.


## 2026-11-28T15:12:46.352Z — Detailed requirements restatement for independent AI review

- **User request:** Expand the Markdown documentation with a detailed explanation of the intended product and all requirements so the user can cross-check it with another AI engine. The user expressed loss of confidence in the implementation and intends to try another agent to fix the programme.
- **Response approach:** Documentation-only correction in this pass. No application source or UI code was changed.
- **Documentation correction:** Replaced the handover's contradictory historic phase statements with one authoritative current specification. Expanded the implementation plan into a detailed product specification, workspace/interaction description, board modes, shared geometry, hand-drawn handles, layer order, cutters/stamps, appearance controls, components/contact pads/terminals/footprints, scatter, shared database, export formats, roadmap, acceptance criteria, and explicit current status.
- **Important accuracy rule:** Distinguished the requested final behaviour from the starter implementation. Specifically documented that the current cutter is a raster preview mask rather than final vector Boolean geometry; current components are markers rather than PNG-backed assets; current procedural generation is not yet the final toroidal/collision-aware engine; and browser/runtime checks remain outstanding.
- **README:** Updated the project overview and made the implementation gaps visible to external reviewers.
- **Verification:** Fetched the existing documents from main before editing and updated each with its current blob SHA. The GitHub update operations returned commit identifiers. No application tests were run because no application code was changed.
- **Next:** User may compare the specification with another AI agent. Any implementation agent should read the three living documents first, inspect the active source, and preserve the distinction between required final behaviour and current starter features.

## 2026-12-02T07:01:09Z — Pen-first programming contract, no application code

- **User request / decision:** Continue from the starter editor, but do not widen scope. The immediate subject is the pen/path tool: it must behave like a normal straight-line path pen with editable corners; corners are arranged by dragging; each selected corner has a sub-handle that triggers Curve, Inverted, or Bevel; a toggle is available on single select. Any vertex that joins exactly two segments is chamfered by default. Procedural buses are a later phase: they are not point-editable; a boolean cutter crops them and drops a contact pad on each cut; pad click offers outline circle, filled circle (click again for filled square), or off; a universal on/off applies to the procedural layer only; procedural and hand-drawn buses merge visually on export. Old line-generator algorithms may be studied only for that later procedural phase. Do not port the historical PCB editor.
- **This session:** Documentation only. No application source was changed. The three living documents now contain an executable programming contract. The next agent is authorized to implement the pen/path phase only, then stop.
- **Inspection recorded before writing the contract:** Active editor is `.js/apps/pcb-editor.js` (462 lines) and `app/pcb-editor.html`. `selectObject` and `openProject` call `renderObjectOptions`, which is not defined (`renderToolOptions` is the real function), so selection throws. `setTool` is declared twice; the second declaration replaces the first and regenerates procedural paths whenever that tool is activated. The hand bus is a two-click orthogonal/diagonal stroke, not a continuing straight-line pen. Corner modes are inspector labels on a middle-vertex quadratic/bevel approximation, with no sub-handle and no single-select toggle. Procedural paths are ordinary editable polylines. The cutter is still a raster `destination-out` preview. Historical algorithms worth reading later, and only for the procedural generator, are `routedField` in `backup/assistant-original/Sci-Fi_Designer_Development_01-extracted/shared/line-engine.js` and `generate` in `backup/github-original/line-generator.js`. Their UI and the legacy `pcb-editor.js` stay out of the active app.
- **Verification:** Documents were edited from the inspected `main` tree. No JavaScript, browser, save/load, or PNG test was run, because no application code changed.
- **Commit:** `1aaf9bd671b4d6e74227285e50596250c3a8b928` recorded the handover, implementation plan, and README. This log entry is the follow-up commit.
- **Next:** Another agent implements section 18 of `docs/AGENTIC_HANDOVER.md` and section 18 of `docs/IMPLEMENTATION.md` only.



## 2026-12-02T09:15:51.716Z — Section 18 straight-line Pen implementation

- **User request / scope:** Implement section 18 only from the Sci-Fi Designer Studio pen contract. No procedural generator, Boolean cutter resolution, procedural contact-pad popover, appearance, gallery PNG placement, MPCB, Blender export, or AI package work was authorized.
- **Repository baseline:** The user supplied contract commit d63911a, but main had already advanced to 9afb3cd9de065fa9bc7035d6ca0ed83fda1fe155 when inspected. That commit had already fixed the selection crash and duplicate setTool, and added the pure corner helper and its Node test. This continuation preserved that work and built on the current branch.
- **Files changed relative to d63911a:** .js/apps/pcb-editor.js, .js/geometry/path-corners.js, .js/geometry/path-corners.test.js, and app/pcb-editor.html. The helper and test were already introduced in the initial 9afb3cd branch advance; this continuation wired them into the editor. No files under backup/ were changed.
- **Implementation:** Replaced the two-click orthogonal bus workflow with a multi-click straight-line Pen. Added rubber-band preview, double-click/Enter completion, first-point closure, Escape cancellation, Backspace point removal, minimum path-length rejection, and continuation from selected open endpoints. Added per-corner bevel defaults, shared StudioPathCorners.expandCorners rendering, corner sub-handle cycling, Bevel/Curve/Inverted chip and inspector controls, corner dragging, Select-tool whole-path dragging, selected-segment/cursor-nearest point insertion, and safe point removal. Procedural paths are read-only in Edit mode. The helper is loaded before the editor controller in the app document.
- **Code commits:** 1915dc9cab7b673baa8fb7237f3c2fb8ca865f4f, 9e1994eb0fb6b87040ce14e29627666aeeea9b05, efb9806c306dc5fa6507100a3ca26b91d8b41267, ffa09197b3bad0d2f710884d9ea5f63bf427d452, and final code commit 5b5fb3f40adf499d9d0309158c99e0c07faea671. The earlier branch-advance commit 9afb3cd9de065fa9bc7035d6ca0ed83fda1fe155 is also part of the delivered phase.
- **Verification actually run:** Parsed the final editor controller and the Node test source with the JavaScript parser available in the tool runtime. Evaluated the actual corner helper and ran assertions for deterministic expansion, line-only Bevel, quadratic Curve/Inverted, reflected Inverted control, and collinear Bevel. Static checks confirmed no pendingStart or renderObjectOptions, one setTool, no tool-bus-routing, no procedural regeneration in tool activation, and helper-before-editor script order. These are source-level checks, not Node CLI or browser tests.
- **Not run:** node --check .js/geometry/path-corners.js, node --check .js/apps/pcb-editor.js, and node .js/geometry/path-corners.test.js were not run. No real browser session was available, so gestures, procedural selection, save/reload, console output, and 390px layout remain unverified.
- **Still unfinished:** Section 18 is not verified complete until those Node and browser checks pass. All later phases remain untouched and unauthorized in this session.
- **Next:** Run the outstanding section 18 Node and browser checks. Do not start section 19.


## 2026-12-06T05:56:00Z — Repository audit and Pen verification follow-up

- **User request:** Check the latest AI work, finish its outstanding work, and continue from the actual repository state. Also remove the standalone seamless image editor engine from the active Sci-Fi Designer Studio task list because a separate web app has already been built and will be integrated later.
- **Repository audit:** `main` remains at `4922267085b78d2fbfeef7fd948bff9b6859cfdb`. No newer application-code commit or open pull request was found. The only other branch, `project-consolidation/backup-and-handover`, points to an archive-upload commit, not newer editor code.
- **Files checked:** `.js/geometry/path-corners.js`, `.js/geometry/path-corners.test.js`, `.js/apps/pcb-editor.js`, `app/pcb-editor.html`, and the three living project documents.
- **Verification performed:** Helper, editor, and test sources parsed successfully in an isolated JavaScript runtime. The existing corner-helper assertion suite was executed against the current helper through a compatible shim and passed. Helper-before-editor script order passed.
- **Limitations:** The literal `node --check` commands were not run. No real browser/automation runtime was available, so pointer gestures, all three sub-handle modes, DOM chip positioning, procedural path read-only behaviour, save/reload, narrow viewport, and console checks remain outstanding. Do not claim Section 18 is complete.
- **Scope correction:** The standalone Seamless Image Editor is already built separately. Its standalone engine is crossed off the active task list for this repository. Integration is deferred to a later planned phase; do not rebuild or merge it now.
- **Next:** Complete Section 18.12 browser tests, fix any observed failures, and update all three living documents with the real results. Section 19 remains blocked until Section 18 is verified.

## 2026-12-06T07:07:00Z — Procedural engine family, selector and agent skills

- **User direction (summary):** Proceed with the next development work in one pass. Keep the existing randomised procedural bus generator and recover useful generator algorithms from older source versions, including the former Texture Mode trace geometry. Give each engine a unique selector name; add three further algorithmic approaches researched online; add a separate intelligent combination engine. Preserve both the procedural bus Boolean/cutter workflow and the separate manual Boolean-layer requirement. Add UI and SVG/vector agent skills to the repository. Scope remains artistic PCB-inspired design for artists, with engineering-minded clarity but no false claim of professional electrical validation. Defer custom animated line curves constructed in Blender.
- **Repository/context read:** Read README, AGENTS.md, AGENTIC_HANDOVER.md, IMPLEMENTATION.md, CONVERSATION_LOG.md, SOURCE_RECONCILIATION.md, and the archived Grok AGENTS guide. The archived Grok guide targets a React/TanStack/Vercel sandbox and is not the active static-app architecture; only applicable quality principles were carried forward.
- **Historical algorithm review:** Inspected the preserved shared line engine, the original line generator and the old texture-mode trace renderer. Reused only concepts: occupancy-aware grid routing, seeded random walks, toroidal wrap splitting, and 45°/90° trace walks. No legacy application page, UI, PBR editor, or controller was copied.
- **New generator module:** Added .js/geometry/procedural-engines.js with nine unique engines: Signal Lanes, Uniform Matrix, Routed Field, Toroidal Drift, Chrome Conduit, Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt and Nexus Hybrid. The Hybrid engine derives independent seeds for all eight base engines, then filters/selects their path contributions as a separate output.
- **Editor integration:** Updated .js/apps/pcb-editor.js and app/pcb-editor.html for a mutually exclusive engine selector. Changing the engine replaces generated kind:'procedural' paths only; other objects remain in their separate collections. Generator settings and selected engine ID are persisted in project snapshot version 3, with older snapshots defaulting to Signal Lanes.
- **Research:** Three clean-room algorithmic approaches were added: Poisson-disk sampling, randomized Prim spanning-tree corridors and Wave Function Collapse directional-port constraints. See docs/THIRD_PARTY_SOURCES.md.
- **Agent skills:** Vendored the MIT mobile-design skill and touch/adaptivity references; vendored the MIT SVG skill, examples, scenario/reference documents and validator; added a project-specific PCB vector editing skill. Original licenses are retained. The local project skills prohibit introducing a new runtime vector framework or misrepresenting this application's Canvas/normalized-path architecture.
- **Layer and scope clarification:** Board surface is the substrate that houses components/artwork and receives no bus contours. Infinite/seamless surface also supports mechanical design and texturing. Breadboard PCB must use the shared vector engine. Bus-layer cutters and a future Manual Boolean layer remain distinct; the existing cutter is still only a raster preview mask. Standalone Seamless Image Editor integration remains deferred. Blender-generated animated curves are deferred.
- **Verification run:** In an isolated JavaScript runtime, all nine engines were evaluated under three configurations (physical board, seamless mode, and a compact physical board with minimum count/high padding). All 24 combinations produced non-empty, deterministic output with finite normalized coordinates. Nexus Hybrid listed contributions from all eight base engines. The updated editor source parsed in the isolated JavaScript parser.
- **Not run:** Node CLI syntax/test commands and real-browser tests were not run in this session. Selector interaction, visible output quality, seamless 3×3 continuity, touch controls, project save/reload, export, browser console and narrow viewport behaviour remain unverified. Section 18 Pen browser QA also remains open.
- **Initial implementation commit:** 06e976ec32d627abdb94308ef7420f79af11a61f. A follow-up added the separate Uniform Matrix engine from the archived uniformField concept, bringing the catalogue to eight base generators plus Nexus Hybrid.
- **Next:** Run literal Node CLI checks, then browser QA. Tune generator visual density and quality based on the user's testing. Continue the approved touch/vector/chamfer/Boolean/Breadboard requirements; do not start Blender animation work.

- **Follow-up refinement:** Added Uniform Matrix as a distinct selector entry, rather than folding the historical uniformField algorithm into another option. Executed the actual procedural-engines.test.js source through a compatible module/assertion shim in the isolated JS runtime; it passed all 9 engines × 3 configurations (27 deterministic, finite, normalized, non-empty results), including the eight Hybrid contributors. This is not a literal Node CLI run.

- **Physical padding refinement:** The engine now derives separate X and Y normalized padding ratios from physical board width and height. The test suite also asserts those margins and confirms that seamless-mode outputs are identical with or without a physical padding value. Re-ran the complete 9 × 3 test matrix with the added assertions; it passed in the isolated JS runtime.

- **Committed development chain:** 06e976ec32d627abdb94308ef7420f79af11a61f (procedural selector and skill packs), b74bbbefa5b8cfbd99150b65d2e2f5f2b5e8ce7e (Uniform Matrix option), and 02647a28a430f8d7c3dc744c2e3dc816434d1955 (axis-aware physical padding and test updates). All changes were made directly on main without creating extra working branches.


## 2026-12-06T10:28:17.805Z — Component library, recovery, engine removal and testing package

The user authorized implementing the consolidated task set on `main` in one pass. The implementation adds IndexedDB schema version 4 with no TTL, a persistent-storage request, versioned library export/import, user-created/connected `.sfdlib.json` file support, debounced file writes and focus-time merge, timestamp/revision-aware record merge, conflict snapshots and Keep Local / Keep Remote resolution. Online sync attempts on Gallery startup and the browser `online` event after an endpoint is saved. The online payload is restricted to public assets/components and their linked contact pads/footprints; private projects/history are not uploaded. The sync endpoint must be a secured API whose POST operation replaces the public snapshot; no hosted server was created.

Gallery source now supports component metadata (name, category, tags, description, intended use), hover tooltips, image-relative contact-pad creation/dragging, path and merged-square metadata, initial rectangle/square vector footprints with dimensions/origin/label coordinates, recycle/history views, and library file create/connect/export/import controls. Board Studio now supports gallery component selection, queue handoff, HTML drag/drop, PNG and contact-pad rendering under translation/scale/rotation, pad snapping under the snap toggle, canvas hover descriptions, manual bus self/other-path overlap validation, and missing-component status checks. A WebWorker classifies active, recycled, archived, missing and legacy marker-only component references; missing/recycled/history items show a named warning and are excluded from hit-testing. Permanent purge keeps a recoverable snapshot with artwork icon and related vector records.

Removed the Signal Lanes generator and selector entry, retained Uniform Matrix and the other procedural engines, updated Nexus Hybrid to seven base contributors, and changed unknown/legacy engine fallbacks to Routed Field. Added a separate manual `Package Testing Build` workflow with runtime-only packaging and configurable 1–90 day artifact retention (default 7).

Verification in an isolated JavaScript runtime: modified JavaScript modules parsed; procedural engine tests passed (8 choices × 3 configurations); component pad/path collision tests passed; simulated WebWorker checks returned available, recycled, history, missing and legacy statuses. A real browser/device session, Node CLI commands, GitHub Actions run/artifact, IndexedDB migration, file permission persistence, online API and project/export regression remain unverified.


## 2026-12-06T10:39:47.842Z — Pad-to-pad alignment and gallery recycle drag control

Component placement and movement now use a source-pad-to-target-pad alignment helper instead of aligning the component centre to the target pin. The general snap toggle still applies grid fallback; bus/point placement snaps directly to target pins. Added collision tests for genuine merged-square joins versus same-ray overlapping segments. Recycled Gallery cards are no longer draggable onto the board.


## 2026-12-06 — Final online synchronisation hardening

A branch-level smoke test exposed and fixed a `publicBundle` scoping issue in the post-POST acknowledgement stage. A further simulated remote payload verified that public assets/components and linked pads are imported, while private assets, private projects, private components and orphaned public-component records are rejected. Local post-edit GET/POST sync passed with a browser-like `window.setTimeout` harness; the earlier no-fetch result came from a Node timer binding mismatch in the isolated mock, not from the browser implementation.


## 2026-12-11 — Breadboard base and Hole Cutter module rework

- **User correction / specification:** The Board / Breadboard is an empty vector document. When it has no closed shapes, the full fixed canvas is the PCB base. When one or more closed base shapes exist, those shapes define the PCB and the remaining canvas becomes an independent decorative background. The canvas texture and PCB-base texture must be independent.
- **Vector tools:** Put all drawing/pen tools in a centred, horizontally scrollable menu directly above the canvas, not in the left layer dock. Support rectangle, circle/ellipse, editable-side polygon, shared closed-vector pen, Bézier, bevel and chamfer drawing modes. Node dragging requires an explicit Node Edit trigger; selected joints retain a special Bevel / Curve / Inverted corner handle outside node-edit mode. All authoring modes must share one vector representation and Boolean results remain editable.
- **Board Boolean:** Add Merge, Intersect and Subtract for closed Board / Breadboard shapes. Preserve inner rings for contained subtraction. Bézier corners are sampled into polygon points before Boolean computation.
- **Hole Cutter:** Add a separate secondary editable Boolean layer between Board / Breadboard and Holes. Rectangle, circle/ellipse and polygon cutters affect only the board base. The existing Line Cutter remains procedural-bus-only. Seamless cutouts show a checker transparency preview; physical cutouts reveal the independent canvas background texture.
- **Source changes committed to main:** Added `.js/geometry/vector-geometry.js` and `.js/geometry/vector-geometry.test.js`; extended `.js/geometry/path-corners.js`; updated `.js/apps/pcb-editor.js` and `app/pcb-editor.html`; added Breadboard / Hole Cutter specifications and status to the handover, implementation plan, feature status, README and this log.
- **Project format:** Board project version advanced to 5. Snapshot stores base shapes, hole cutters, background texture data and base texture data; loader accepts older root-level shape arrays.
- **Verification:** Isolated V8 syntax compilation passed for the editor, path-corners, vector geometry and test modules. Ten geometry assertions passed: overlapping union/intersection/subtraction, contained subtraction with an inner ring, disjoint intersection, polygon side count and Bézier flattening. This is not a Node CLI run and does not establish browser/device behaviour.
- **Follow-up hardening:** Added ring-specific node selection/editing for Boolean results, multi-ring move/duplicate, a Sharp reset alongside Bevel / Curve / Inverted, board-outline and hole-cutout clipping for design layers, and export behaviour that omits the seamless checker preview while preserving the real transparent cutout/background texture. Existing Bus Pen continuation retains the original path object rather than a temporary wrapper.
- **Known limitations:** Boolean geometry is currently aimed at simple polygon boundaries; self-intersections, coincident/collinear edges and complex nested multi-ring operations need stronger handling and more tests. No real browser, desktop, mobile/touch, project round-trip, texture persistence or PNG export test was performed.
- **Next acceptance tests:** User to test a new project with no closed shapes, then with closed base shapes; reshape nodes and corner effects; test base and Hole Cutter Boolean operations; confirm cutouts reveal the correct texture/checker; repeat on desktop and touch. Preserve the functional Bus Pen and wait for the user's test report before beginning another unrelated module.

## 2026-12-12 — Touch-first layer toolbar and pen subtool pass

- User requested a touchscreen-first PCB editor, with centre toolbar tools corresponding to the active layer; Pen subtools for Edit Handle, Add Point, Delete Point and Select Point; Board-only tool visibility while Board is active; and Square plus aspect-ratio lock for Hole Cutters.
- Added layer metadata to centre-toolbar tools and scoped Board Boolean buttons. Layer selection now updates the active layer, toolbar visibility, and inspector context. Common Select / Node Edit / Move tools remain available.
- Added a secondary pen subtool strip beneath the main toolbar. It exposes Select Point, Edit Handle, Add Point and Delete Point for Board, Hole Cutter and Hand-drawn vector contexts. Add Point inserts on the nearest segment; Delete Point protects the minimum node count for closed and open paths.
- Added Square to Hole Cutter shape options and a Lock aspect ratio (1:1) checkbox. Square forces a true visual 1:1 ratio. The drag constraint is applied during preview and on release, using displayed board dimensions and preserving the ratio at board edges.
- Touch responsiveness: pointer-move redraws are coalesced through requestAnimationFrame; gesture previews use 1x rendering; coarse-pointer idle rendering uses a 1.25x cap; desktop remains capped at 2x. Enlarged touch targets and added close controls to mobile layer/inspector drawers.
- Preserved the existing Bus Pen as a separate Hand-drawn Bus layer tool.
- Verification: syntax compilation passed for PCB editor and geometry modules; existing 10-assertion vector geometry suite passed; static checks passed for tool-to-layer mapping, pen subtools, Boolean scoping, Square/ratio controls, preview/release constraint, redraw scheduling and responsive touch controls.
- Limit: no live browser or physical touchscreen test was run. Actual touch ergonomics, mobile performance and rendered square aspect accuracy remain to be tested on the user's devices. If frame latency remains, implement static-layer caching and dirty-region redraw based on profiling.


- **Follow-up:** Added a separate Hole Cutter Merge / Intersect / Subtract trio, visible only while the Hole Cutters layer is active. The Board Boolean trio remains Board-only; both sets use the existing layer-specific Boolean target selection.


## 2026-12-13 — Touch-first selection/navigation pass

- User clarified that current priority is touch-friendly design. Canvas resizing directions, intelligent crop rearrangement and component restoration remain on hold; do not mix them into current selection fixes.
- Corrected the bus-line requirement: circuit/bus lines are exported onto 3D models. They are not the only content type that retains scale in the deferred crop design.
- Added Square/Lasso selection region controls and Replace/Add/Subtract selection modes below the canvas tool shelf. Region selection supports nodes in Node Edit and objects in Select mode, with a visible gesture preview.
- Added node multi-selection visuals, group movement and resize grip. Added shape multi-selection highlighting, group movement, duplicate/delete and same-layer two-shape Boolean targeting.
- Moved node corner modifiers into a contextual strip below the shelf for a single selected node; disabled the old floating corner modifier popup.
- Added double-tap outside the document boundary to clear selection.
- Added independent Undo/Redo buttons and Ctrl/Cmd+Z/Y shortcuts. History currently snapshots editable object collections (maximum 60); broader inspector edit coverage remains to be tested.
- Added independently collapsible left/right side navigation with reveal handles centred vertically at the screen edges.
- Icon treatment currently uses native glyphs; no remote icon font CDN was introduced. Contribution and third-party source documentation records the vendoring/licensing rule.
- **Not tested:** real browser, phone/tablet touch, selection accuracy, node group resizing, full undo/redo coverage, Boolean ordering, side-panel layout, or 3D model export. Do not claim these verified.

## 2026-12-13 — Audit-first tool shelf and selection repair

- **User correction:** Tap-by-tap additive/subtractive selection was missing. Select must operate on whole shapes; Node Edit must operate on vertices. Square/Lasso needed visible feedback. Duplicate/Delete needed direct shelf buttons. Undo/Redo needed a floating bottom-right placement. The entire shelf required an SVG/CAD/mobile UI audit and redesign. Side-mounted collapsible/reveal buttons were not wanted.
- **Audit before edits:** Inspected the main branch's shelf markup/CSS, editor tool definitions and pointer events, selection sets and hit testing, Boolean operations, action placement, history snapshots and pointer lifecycle. Read the bundled mobile-design, SVG and PCB-vector-editing skills. The audit found selection Add/Subtract only supported region gestures, whole-object and vertex selection were mixed, marquee hit-testing relied heavily on object centres/vertices and ignored layer filtering, direct actions were buried in the Inspector, Undo/Redo were poorly placed, and the previous side reveal buttons contradicted the user's correction.
- **Selection repair:** Added a dedicated selection helper and tests. Select uses whole-object IDs; Node Edit uses vertex indices. Tap Add appends one object/vertex, tap Subtract removes only the tapped object/vertex, and Replace replaces the set. Square/Lasso use visible selection overlays and geometry intersection constrained to the active visible layer. Compound Board/Hole Cutter rings respect holes.
- **Tool shelf redesign:** Grouped the shelf into Selection, Board drawing, Board Boolean, Hole Cutters, Buses and Objects. Added inline SVG symbol icons authored in the app markup. Duplicate/Delete are direct shelf actions. Active tools open contextual flyouts below the active button with relevant selection, drawing and placement settings. Node corner modifiers remain contextual and require a single eligible node.
- **Undo/Redo and navigation:** Undo/Redo moved into a floating bottom-right canvas group and use bounded begin/commit/rollback history transactions. Added explicit Pan and Zoom navigation modes and pointer-capture/cancellation recovery.
- **Side panels:** Removed side-edge reveal handles and in-panel Close buttons. Existing command-bar buttons remain the mobile way to open the two drawers; desktop panels are not collapsible in this pass.
- **Icon provenance:** Current icon set is authored inline SVG; no remote font or CDN is loaded. Contribution/third-party docs state the vendoring, version, URL and license recording requirement for any future third-party icon asset.
- **Verification:** JavaScript syntax parsing passed for the editor and touched geometry/helper/test files. Selection helper assertions passed (14); vector geometry assertions passed (10). Path-corner and procedural tests were syntax-checked but not run in this JS harness because they use Node require. No live browser or physical phone/tablet QA was performed.
- **Scope hold repeated:** Nine-direction canvas resize, crop-time component rearrangement and component restoration after expansion remain ON HOLD. Circuit/bus lines are intended for 3D model export; export was not part of this pass.
## 2026-12-13 — Final shelf interaction and history refinements

- Added live Square/Lasso candidate feedback: previewed objects/vertices are highlighted before release, with candidate counts and Add/Subtract-aware visual states.
- Removed the legacy on-canvas corner handle and the duplicated Inspector corner buttons. Corner modes are only exposed in the Node Edit flyout for one eligible selected node.
- Removed duplicate Inspector point Add/Remove controls. Add Point now finds the nearest segment and inserts at the pointer projection on the segment.
- Refined hit-test footprints for circular/elliptical objects and labels.
- Made active flyout open/closed state stable while selection changes and repositions it on layout changes.
- Fixed hand-drawn Bus Pen continuation so the original path is reinserted after a successful continuation. The entire multi-tap stroke is one undoable transaction; pointer cancellation restores the original path. Keyboard Delete now participates in history.
- Node multi-selection remains scoped to one vector/ring at a time; cross-vector node selections are not implemented.
- Re-ran source checks: all touched JS modules parsed, 14 selection-helper assertions passed, 10 vector-geometry assertions passed. Still no browser or physical touchscreen QA.

## 2026-12-13 — Independent Canvas/Board styling and vector control update

User authorized development and clarified that Canvas and Board/Breadboard must each have independent fill and border colours as well as independent textures. The workspace checkerboard remains a separate default background with its own two colours and scale; seamless mode switches away from that checkerboard. User also confirmed that the sharp-corner influence handle is distinct from Bézier tangent handles: it is only for sharp corners and must not be confused with the blue Bézier controls.

Implemented independent Canvas and Board palette controls and kept their texture channels separate. Added checkerboard controls and seamless-mode workspace styling, a millimetre ruler toggle, and independent panel collapse via the Layer/Inspector headings with centred vertical headings and fade animation. Standardized tool shelf button height and moved Board Constructor/Pen family beside selection and transform tools, leaving the shape selector group in place.

Replaced polygon-heavy circle/ellipse primitives with four cubic Bézier anchors and editable incoming/outgoing tangent handles. Added cubic rendering and Boolean flattening support. Added a tolerance-based Node Reduction modifier for open paths and closed rings; modified corners and Bézier anchors are preserved. Added separate sharp-corner influence handles. Added Resize/Rotate tools for vector shapes and selected node sets, preserving Bézier handles.

Verification in isolated V8: JavaScript syntax parsing passed; vector geometry tests 10/10, node reduction/Bezier tests 8/8, selection-set tests 14/14; static integration checks passed. Browser rendering, physical touch testing, project persistence and PNG export remain unverified.


## 2026-12-13 — Vector node workflow and interface scaling follow-up

- **User direction:** Keep Bézier Sharp as the untouched default; selecting a node must not itself convert the node. Move ruler activation into the new settings dialog only; the ruler itself belongs underneath the workspace rather than around the canvas. Add separate overall UI, button, text, and border-weight scaling settings. Border weight is a multiplier where 1 is the current baseline, 0 removes borders, and values above 1 increase the baseline proportionally. Theme controls are deferred for later.
- **Implementation:** Added Standard/Bézier node tool-set toggling on a short node tap without drag; Bézier Sharp default; selected-node-only tangent rendering; four Bézier mode controls; per-node corner/BCI metadata initialization on explicit mode activation; Node Reduction moved to Node Edit flyout; Board Constructor point markers; straight-segment Bevel Pen; inward corner influence handle; Interface Settings dialog with persistent multipliers; ruler-on default and collapsed Inspector ruler control.
- **Verification:** JavaScript syntax parsing passed in V8 and HTML div balance passed. Static checks confirm key UI wiring. No browser/device testing was performed.
- **Remaining:** Complete curve-preserving Bézier deactivation/reconversion, exact BCI corner geometry conversion, enforce and test tangent symmetry during dragging, validate tap delay and panel switching on touchscreen, and test UI scaling/border appearance at range extremes.


## 2026-12-13 — Vector-node, BCI and workspace interface correction

The user approved development after clarifying the collapsed panel appearance and the dual Standard/Bézier BCI node system. The Layer and Inspector headers now use matching checker-visible expansion buttons with a theme-coloured static box shadow and an approximately 80%-opaque gradient fading into the checkerboard. Only the text label has a blinking glow. Both panels retain animated hide/reveal transitions.

The ruler now lives in a separate horizontal canvas strip below the workspace. Its only toggle is in Interface Settings. The collapsed Inspector ruler button and old canvas-edge rulers have been removed.

The old tap-delay switch was removed. Manual Standard/Bézier selection remains in the Node Edit flyout; optional same-vertex double-tap switching is exposed as an Interface Settings checkbox and defaults off.

The Standard corner remains a single anchor while its BCI distance is increased. The shared pin geometry uses a robust interior angle-bisector and powers both the drawing and hit-test. Explicit conversion above the default distance creates two BCI Bézier nodes, one for each side of the arc, with split identity and cubic controls; conversion at default distance keeps one Bézier anchor. The pair is independently selectable/editable. BCI metadata is preserved across Board creation, project loading, geometry copies and node reduction.

Circle/Ellipse continues to use exactly four cubic anchors; tangent directions follow the axes and their distances follow independent width and height radii, allowing an oval when aspect ratio is unlocked.

Verification in the current source harness: vector geometry 15 assertions passed; five additional BCI/circle/reduction checks passed; JavaScript syntax and static integration checks passed. No real browser/physical touchscreen test, save/reload round-trip, or PNG export test was run.


## 2026-12-14 — temporary desktop mouse and workspace ruler correction

- Canvas input remains on the shared Pointer Events pipeline for mouse, pen and touch. Desktop mouse behaviour now has explicit hover cursor feedback, primary-button-only editing, middle-button/Space panning, and cursor-anchored wheel zoom. Canvas context menus are suppressed so right-click does not interrupt drawing gestures.
- Replaced the single bottom ruler with a four-sided workspace ruler frame: top and bottom horizontal scales, left and right vertical scales, surrounding the central canvas between the Layer and Inspector docks and below the tool shelf/above the footer.
- Interface Settings now presents an explicit visible checkbox labelled “Show workspace rulers”. It controls all four rulers together through the existing ruler preference.
- Rulers measure the central workspace, not the board boundary. Panel collapse/expand changes the central grid width, so the ruler frame follows the available workspace.
- This is a temporary desktop-input pass, not a replacement of touch interactions. Live browser and physical mouse/touch QA remain outstanding.


## 2026-12-14 — temporary mouse input and ruler layout

The temporary mouse pass adds cursor-anchored wheel zoom and desktop cursor feedback to the shared Pointer Events pipeline. The workspace ruler is now four-sided, and Interface Settings contains an explicit “Show workspace rulers” checkbox. Runtime browser and physical device testing remain pending.


## 2026-12-14 — PCB editor startup repair

- Root cause: the four-sided ruler change accidentally replaced the code between `drawRulers()` and `setNavigationMode()`. This removed `scheduleRender()`, resize/observer wiring, and the complete `renderToolOptions()` function, while leaving a dangling `else if` after `drawRulers()`. The JavaScript parser therefore rejected the editor bundle before any controls could initialize.
- Restored the missing helper and tool-options section from the immediately preceding known-good revision, while retaining the current four-sided ruler renderer and mouse/pointer input changes.
- Corrected two malformed collapsed-panel CSS selectors in the editor HTML.
- Verification: `new Function(editorSource)` syntax parse passed; static checks confirm `renderToolOptions`, `scheduleRender`, resize handling, four-sided ruler rendering, pointer input, mouse-wheel handling, and the ruler settings control are present.
- Not verified: no live browser session or physical mouse/touch QA was available in this repair pass. Do not mark runtime responsiveness as browser-tested until opened and exercised in a browser.


## 2026-12-14T18:00:00Z — Infinite rulers, SI units and collapsed sub-tool menu

- **User direction:** Continue the active vector/BCI and edge-selection correction work. Add ruler scales through the surrounding workspace; brighter marks for the finite document canvas and dimmer marks for the workspace; selectable SI measurement units in Interface Settings; and a collapsed sub-tool flyout on startup.
- **Implementation:** Rulers calculate visible negative and positive document coordinates from the live zoom/pan transform and span all four ruler edges. Adaptive 1/2/5 × powers-of-ten intervals keep tick spacing readable. Canvas-range ticks/labels are brighter than workspace-range ticks/labels. SI units µm, mm, cm and m are selectable; mm is the default and preferences persist. Geometry remains stored in millimetres. The active-tool flyout starts collapsed; Select remains the neutral base tool.
- **Verification:** JavaScript syntax parsing and static wiring checks performed in the implementation session. Browser visual QA, zoom/pan edge cases, device layout and touch interaction remain unverified.
- **Open work:** Complete BCI-to-Bézier conversion/reverse-conversion edge cases and add visible target-edge highlighting for node insertion; verify ruler appearance and menu behaviour in a real browser.


## 2026-12-14T18:12:00Z — BCI conversion and target-edge selection feedback

- **Implementation:** Active Bevel/Curve/Inverted corner effects force two-node BCI-to-Bézier conversion at transition boundaries, even at default influence distance. The default sharp/no-effect corner retains one zero-distance Bézier anchor. BCI handles remain separate from tangent handles and are available on selected active-effect and split nodes. Split points are not merged when switching node tool sets.
- **Edge feedback:** Add Point mode previews the selected edge with a bright line and a distinct amber point marker. After insertion, both new edge segments remain highlighted around the new node. Hover preview is available on pointer devices; tap computes the same target on touch. The coordinate readout follows the selected SI unit.
- **Verification:** JavaScript syntax parsing and isolated conversion assertions passed; static integration checks passed. Live browser, physical mouse/touch and visual contrast QA remain pending.


## 2026-12-14T18:24:00Z — BCI transition fidelity and zero-distance default

- **Correction from source-level test:** The first BCI pass correctly split active corner effects, but the default no-effect conversion still produced non-zero tangent lengths, and the split points used a separate pin-distance approximation. Both were corrected before declaring the conversion complete.
- **Final conversion rule:** no active Bevel/Curve/Inverted effect = one Bézier anchor with zero incoming/outgoing handle distance. Active Bevel/Curve/Inverted effect = two independent Bézier BCI nodes placed at the actual P1/P2 transition boundaries. Curve and Inverted preserve their rendered curvature as cubic handles; Bevel remains straight.
- **Input hardening:** edge-hover preview only updates while the pointer is uncaptured, preserving the post-insertion edge highlight during pointer/touch capture.
- **Verification:** isolated tests assert the default handles are zero-length, active effect modes split into two nodes, split positions equal the corner frame endpoints, and each node carries a shared split identity with independent data. JavaScript syntax parsing passed. Browser/physical QA remains pending.


## 2026-12-14 — Repair mixed BCI and Bézier node interaction

- **User report:** Converting one BCI node to Bézier caused other unconverted BCI nodes to become disabled or stop behaving correctly.
- **Root causes found:** The editor gated BCI visibility and pointer handling with the global `nodeControlSet`; `expandCorners()` also switched the entire ring to Bézier evaluation whenever any node had handles. Converting a corner into two split nodes also changed the neighbour coordinates used by adjacent BCI calculations.
- **Changes:** Per-node control visibility and hit testing; mixed path evaluation that preserves BCI corner transitions alongside Bézier cubic segments; stable `bciOrigin` neighbour references for converted split nodes; transform propagation for that metadata.
- **Verification:** JavaScript syntax compilation passed for the editor and geometry module. Isolated tests confirmed mixed cubic/quadratic output and unchanged adjacent BCI influence position/direction after a neighbouring BCI corner is converted. Browser/touch runtime QA has not yet been performed.


## 2026-12-15 — Investigate blank PCB canvas / browser freezing

- User reported that the interface loaded but the canvas remained blank and the application had recently frozen.
- Inspected the latest `main` startup chain: `index.html` → `.js/app-loader.js` → `app/pcb-editor.html` → ordered database/geometry/editor scripts. The expected root, canvas, stage and helper scripts are present in the HTML.
- Parsed the active editor and all geometry helper scripts successfully. Isolated procedural generation produced 13 paths / 192 nodes in about 1 ms; expanding those paths generated 358 path commands without hanging.
- Added a Playwright smoke workflow that checks uncaught browser errors, canvas dimensions and an actual painted centre pixel at desktop and mobile sizes. First clean-profile HTTP run passed at both sizes.
- The first browser workflow attempt failed at dependency installation because Playwright did not support the Ubuntu 26.04 `ubuntu-latest` runner; corrected to `ubuntu-24.04` and reran successfully.
- Expanded the suite to include `file://` mode. No source-level canvas bug has yet been isolated, so the user's exact browser state/device issue remains open pending this run and a reproduction using affected profile data.


- **Follow-up result:** the expanded Playwright smoke test passed for HTTP desktop, HTTP mobile and `file://` mode. No uncaught page errors or console errors were reported, and the canvas dimensions and painted centre pixel were valid. The issue is not reproduced in a clean browser profile.


## 2026-12-15 — Investigate and harden canvas startup freeze

- **User report:** editor interface appears, but the canvas does not load and the app recently freezes.
- **Investigation:** clean-profile browser smoke tests had passed, but they did not exercise the user's saved browser profile or large project data. The startup path synchronously generated procedural paths before the first full render, and rendering assumed both the primary and offscreen 2D contexts remained available. Backing canvas size also scaled directly with display DPR without a total pixel budget.
- **Changes:** initial base-canvas render now occurs before default procedural generation (deferred to the next animation frame); viewport backing resolution is capped at six megapixels; render failures are caught and produce a visible fallback canvas plus `data-render-state` diagnostics; missing offscreen context uses direct procedural rendering; context restoration triggers redraw. Browser smoke test checks explicit renderer readiness, painted pixel and pixel budget for HTTP desktop/mobile and local-file mode.
- **Verification so far:** editor and smoke-test JavaScript syntax checks passed. GitHub browser workflow result is pending. The affected browser profile and saved project remain unavailable for direct reproduction.

- **Verification update:** GitHub Actions browser smoke run #5 passed against the canvas hardening changes. It exercised HTTP desktop, HTTP mobile and local-file mode; the canvas rendered and painted a centre pixel without reported page or console errors. A second run is checking the corrected explicit timeout handling in the test itself.


## 2026-12-15T13:04:36Z — Rebuild active procedural bus generators

- **User direction (summary):** Continue the active generator rebuild locally, keep the later Blue-Noise / Prim / Entropy trio, preserve Nexus Hybrid unchanged, replace retired standalone engines with six additions (four algorithm-inspired and two original), unify controls around density, and document the catalogue and sources.
- **Active source changes:** The selector now has nine standalone engines: Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave and Isoline Field Bus. The retired legacy engines remain private only as dependencies of Nexus Hybrid. Nexus's original physical baseline still returns 48 paths and SHA-256 `5705e0bf0d175bc42b33c1c2fbc415884a618f5243f4023f4dd40d7d49c63e3a`.
- **Controls and compatibility:** Replaced route-count and algorithm-specific controls with one shared density slider plus seed. Density maps to each standalone engine's native sampling/layout scale; density is disabled for Nexus to retain its prior output. Density persists in existing procedural project settings. Retired/unknown IDs fall back to Blue-Noise Mesh on regeneration; saved paths remain preserved.
- **Documentation:** Added `docs/PROCEDURAL_BUS_GENERATORS.md`, updated third-party attribution, README, feature status, roadmap, handover and implementation plan. No runtime dependency or upstream application code was added.
- **Verification:** `node --check .js/geometry/procedural-engines.js`, `node --check .js/apps/pcb-editor.js` and `node .js/geometry/procedural-engines.test.js` pass. Tests cover all ten selector choices in physical, seamless and compact-board configurations; determinism, finite normalized bounds, physical padding, seamless padding independence, density response and exact Nexus baseline compatibility.
- **Browser smoke test:** Local HTTP desktop Playwright verified engine selection, Blue-Noise density regeneration (50% to 85%, 51 to 82 paths), and Nexus's density-disabled state with its original 48-path output. The only browser console error was the local test server's missing `/favicon.ico` response; no generator/editor JavaScript error appeared.
- **Not verified:** No mobile/physical-device interaction, generator visual-quality review, seamless 3×3 continuity review or project save/reload was performed in this pass.
- **Repository state:** Generator refresh was pushed to `main` as `f2c416c`; local `main` is synchronized.


## 2026-12-15T13:32:39Z — Prepare vector and procedural refinement handoff

- **User direction (summary):** Prepare Markdown instructions for the next AI to improve the node selector and BCI/Bézier editing with both handles available and bidirectional conversion; refine the retained existing algorithms for sparse/dense output without adding algorithms; add a dedicated procedural edge-weight randomizer, a visual thicker/lighter option, and configurable/randomized contact pads at both ends of procedural lines.
- **Repository research:** Reviewed the current node selection/gesture logic in `.js/apps/pcb-editor.js`, the BCI transition and one-way split conversion implementation in `.js/geometry/path-corners.js`, and `.js/geometry/path-corners.test.js`. The current `nodeControlSet` is an editing preference, selection scope and Replace/Add/Subtract remain separate, BCI split pairs carry partial provenance, and arbitrary reverse conversion is not yet a safe complete inverse.
- **Technical recommendation:** Use a stable identity-based node selection model; keep BCI and Bézier controls/data side-by-side; make the selector change active editing representation rather than destroy geometry; preserve BCI source/split metadata; use exact quadratic-to-cubic degree elevation and tolerance-check any cubic-to-quadratic reduction. Retain the cubic and explain when reverse conversion would exceed the allowed approximation error.
- **Procedural follow-on:** Scope changes to Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt only, with measurable sparse-to-dense response. Add no engines and do not alter Nexus Hybrid. Separate deterministic graph-edge cost randomization from visual stroke thickness. Add logical start/end contact-pad settings with stable seeded randomization; never create endpoint pads at artificial seamless split fragments.
- **Documentation:** Added the bounded next-agent work order and acceptance criteria to `docs/AGENTIC_HANDOVER.md`, `docs/IMPLEMENTATION.md`, `docs/FEATURE_STATUS.md`, `docs/FUTURE_ROADMAP.md`, `docs/PROCEDURAL_BUS_GENERATORS.md`, `docs/THIRD_PARTY_SOURCES.md`, `.agents/skills/pcb-vector-editing/SKILL.md`, and README.
- **Research limit:** Local code/math research was completed. External reference retrieval for W3C SVG 2 Paths and Pomax's Bézier primer failed because network DNS was unavailable; these are marked as follow-up pointers for the next agent to verify, not as sources newly checked during this pass.
- **Implementation status:** Documentation/handoff only. No generator or editor code was modified for this follow-on request. The generator refresh remains pushed on `main` at `f2c416c`.

2026-12-15 — User clarification and vector safety correction

- User clarified the node-mode presentation: BCI and Bézier data coexist, but the selected node exposes only the active system's controls. BCI/Standard mode shows only its angle-valid influence pin; Bézier mode shows only tangent handles. The prior simultaneous-handle recommendation is superseded.
- Source review found the BCI handle helper fell back to the anchor when its angle-bisector was undefined, causing a misleading pin on straight-through corners. BCI pin calculation now rejects collinear/degenerate corners instead of manufacturing a perpendicular pin.
- Added per-node `controlMode` handling so rendering and geometry evaluation can distinguish stored Bézier controls from the active BCI representation. Added conservative restoration for untouched BCI split pairs; edited split cubic geometry is retained and refuses a destructive merge.
- Added adaptive curve flattening and self-intersection counting. BCI influence and Bézier handle drags are rejected if they introduce additional self-crossings compared with the drag-start geometry.
- Added regression assertions for straight-through pin suppression, lossless untouched split-pair restoration, refusal to discard edited cubic geometry, and crossing detection.
- Verification is pending automated execution and browser QA. The pointer/handle behaviour must still be exercised on desktop and touchscreen before claiming full runtime completion.



2026-12-15 — User clarification, research and implementation

- User clarified that the node systems coexist in stored data, but the viewport must show only the active node mode: BCI/Standard shows only an angle-valid BCI influence pin; Bézier shows only tangent handles. The prior simultaneous-visible-handle proposal is superseded.
- Research checked the W3C SVG 2 path definitions, Farin & Hansford's exact quadratic-to-cubic degree-elevation derivation, and Pomax's Bézier primer. The reverse conversion is only accepted when the recovered quadratic controls agree within tolerance and the BCI transition endpoints still match.
- Fixed the invalid straight-through BCI pin fallback; introduced per-node `controlMode` and persistent `nodeId`; made split-pair restoration conservative so incompatible edited cubic data is retained rather than discarded; added adaptive self-crossing checks for BCI/tangent drags.
- User explicitly approved updating Nexus Hybrid, superseding the earlier instruction to preserve it unchanged. It now composes the nine modern engines and responds to density.
- Added deterministic graph-edge weighting for Blue-Noise, Prim and Entropy; independent light/standard/heavy stroke styling and seeded variation; independent start/end pad styles, user-enabled random style set and probability. Logical terminal pads are restricted to degree-one graph endpoints, not junctions, closed loops or wrap fragments.
- Added geometry regression steps to GitHub Actions. Isolated V8 test suites passed; Actions run #27 is in progress. Touchscreen, saved-project round-trip and live visual/export QA remain pending.


## 2026-12-16T19:05:51Z — Rebase and publish vector editing repair

- **User:** “Push the changes so I can test it out, remember to update the conversation MD file with both of our conversation so I can say least test out the software.”
- **Assistant:** The first push attempt was rejected because `origin/main` had advanced by 24 commits. Rebased the local repair onto the updated `main`, preserving the newer procedural controls and node-editing safeguards. During resolution, retained the newer upstream behavior and reapplied the capped-canvas coordinate mapping fix rather than replacing those newer changes.
- **Changes for this publish:** Map pointer, node/handle hit-test, wheel-zoom, and pan coordinates using the canvas's actual backing-store/CSS dimensions. This corrects offset when rendering is capped below `devicePixelRatio`. Keep the Boolean curve reconstruction and related docs/tests from the local repair.
- **Verification:** JavaScript syntax checks, path-corner regressions, and isolated vector-geometry/selection-set suites pass. Chromium loaded the local app with `devicePixelRatio=4`; the renderer remained ready at a 2× backing scale. The browser-startup CI test now sets desktop DPR to 4, draws a base rectangle and selects its corner to cover the capped-scale coordinate mapping. The complete Playwright script could not run locally because the `playwright` Node package is not installed; the CI workflow will exercise it after push. Chromium reported only the existing missing-favicon 404, with no editor JavaScript errors.
- **Publish status:** Pushed to `main` as `921f8d8` (`Align editor input with capped canvas scale`); `origin/main` matches the branch. GitHub Actions created the browser-smoke run, but it concluded `action_required` with no jobs, so CI did not execute the smoke test in this session.


## 2026-12-17 — Android web-server startup and workspace selection repair

- User report: the Android web-server build still showed no active response because the canvas did not appear. The user asked for a review against main, fixes for errors and a downloadable artefact. They reiterated that Square/Lasso selection must be able to start outside the canvas/workspace surface.
- Repository check: default branch was main at fd57e289029a1aa13f5111c3c09acb62bb3b4cad. The earlier draft repair PR #1 was still open and unmerged, so its node-tap and touch changes were not present in the user's main build.
- Startup finding: the HTTP loader injected app markup, CSS and scripts into the shell document, but the app database bridge sent requests to parent; the shell listener only accepted requests from a registered app frame. No app frame existed in HTTP injection mode. This left asynchronous project/library requests unanswered and made HTTP serving use a different execution path from file serving. The loader now uses isolated app iframes in both modes and provides a visible error panel if Board Studio, its canvas or renderer-ready state is missing.
- Selection changes: main contained a node-selection exception because applyNodeTapSelection used an undeclared ring. The helper now resolves/validates the ring and vertex. Added touch-specific 32 CSS-pixel node hit-testing, touch-independent pointerdown acceptance, and repeatable Node Edit activation. Added workspace-ruler pointer capture so Square/Lasso gestures may begin outside the canvas and move into it.
- Additional integrated changes: BCI influence pins now require a genuine corner below 100 degrees. Board Merge accepts two or more selected Board shapes; Intersect/Subtract still require exactly two. This merge extension is Board-only; Hole Cutter behaviour remains unchanged.
- Verification: ordered local geometry regression suites and JavaScript syntax checks passed. The sandbox browser could not launch because its Chromium environment is blocked, and no physical Android test is claimed. GitHub Actions browser/package runs are used to verify the committed main version.
- Testing package: the package workflow now runs automatically on relevant main pushes and creates sci-fi-designer-testing.zip, intended to be served from the project root with index.html as the entry point.

## 2026-12-17 — Board-first repair reconciled on main

- The user reiterated that development and testing must stay on the repository's normal `main` branch and requested a downloadable source package after substantial work. All new changes in this pass were committed directly to `main`.
- Live history check found draft PR #1 (`repair/board-vector-touch-first`) was 30 commits behind current main and divergent. Its useful deltas were reconciled into the current implementation; the PR was closed as superseded, not merged, to avoid replaying stale code over newer main.
- Corrected the Board selection status so a single active object is not reported as “Nothing selected”; retained safe Node Edit ring/vertex selection, touch hit testing and Node Edit activation; kept the BCI influence pin corner threshold under 100 degrees.
- Removed the tool flyout's obsolete absolute positioning so the contextual controls no longer obscure the canvas. Kept workspace-ruler-origin Square/Lasso selection support.
- Added Select and Node Edit transform controls, relocated Board Boolean actions into the Select flyout, and enabled multi-shape Board Merge while keeping Intersect/Subtract two-shape operations.
- Implemented distinct Board Bézier Pen handles and Bevel/Chamfer node data; added selectable edge feedback and BCI-edge drag behavior which moves both adjacent BCI anchors without rewriting dormant Bézier handles.
- Reworked Boolean contour restoration: preserve source cubic curves for fully-contained intersections; fit clipped sampled runs with bounded cubic approximation; keep true hard intersection corners Standard/BCI and refit collinear split points.
- Automated verification: commit `abc378b` passed the geometry regression suite, desktop and Android-style mobile Playwright smoke test (canvas render, database bridge, rectangle creation, node tap selection and ruler-origin marquee), Package Testing Build, and source archive extraction. These checks do not replace physical Android testing.
- Remaining manual QA: physical Android tap/drag feel, edge selection and drag, MRS transforms, Board Pen double-tap closure, multi-shape Boolean UX/order, project save/reopen, and export/visual fidelity.
- A main-branch testing artifact `sci-fi-designer-testing.zip` was produced from commit `abc378b` for direct local-server testing.

## 2026-12-18 — Contextual node interaction pass (main only)

- Committed every application change directly to `main`; no temporary branch was created.
- Square and Lasso workspace gestures now start on any non-canvas area inside the workspace frame, not only the ruler.
- Added a configurable hold delay for direct node movement (150–700 ms, 300 ms default). Selecting a node remains a tap; hold and then drag to move one node or the selected group. Edit Controls remains a distinct subtool for BCI pins and Bézier handles.
- Updated BCI corner detection to expose the pin on ordinary acute/obtuse turns including 45-degree turns while rejecting near-straight and degenerate cases.
- Replaced the always-visible mixed BCI/Bézier mode row with context-sensitive controls: Standard nodes show BCI corner modifiers and Convert to Bézier; Bézier nodes show the three tangent modes and Convert to BCI. These controls are disabled until Edit Controls is activated.
- Kept Move/Resize/Rotate mode local to Select or Node Edit; activating them no longer changes the main tool to the global MRS tool.
- Moved Pan, Zoom, and manual zoom controls into a compact row below Undo/Redo, with each button at approximately 75% of the history-button dimensions.
- Added Smooth beside Reduce when more than one node is selected. It uses an immutable neighbour snapshot, adjusts selected anchors and Bézier tangents or BCI influence, and reverts on self-intersection.
- Added browser coverage for BCI control gating, delayed node drag, contextual MRS retention, and workspace-origin selection. Geometry and browser smoke passed on `4d61a4d`; package build and source archive extraction passed on `36e5221`. Physical Android device testing remains pending.
- Repository currently still lists two historical branches besides main. The available GitHub integration exposes branch creation and ref updates but no branch-delete operation; all development stayed on main, and those historical refs were not modified. Remove them through GitHub branch settings when deletion access is available.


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


## 2026-12-19 — Canvas contrast and Bézier handle-only interaction

- **User request:** Darken the default canvas colour so the canvas mode is easier to distinguish from the normal-coloured PCB board when a PCB shape is drawn. Also ensure magnetic Bézier handle dragging affects handles only, not the middle/anchor node.
- **Implementation on `main`:** Changed all six default/fallback canvas colour occurrences in `.js/apps/pcb-editor.js` from `#202d30` to `#111b1d`; the PCB board default remains `#17302d`. Saved project appearance values are retained when loading. Increased Bézier handle hit radius from 15 to 23 scaled pixels and captured/restored the anchor coordinates on every handle drag update. Symmetric tangent modes continue to adjust the opposite handle where appropriate.
- **Commit:** `df452e000647e77668cfa5a8c9d772d5fc5169ea`.
- **Verification:** Code changes are committed; automated syntax, geometry, browser interaction and package checks are pending. Physical Android testing has not been performed.


## 2026-12-19 — Complete the seven earlier touch/vector fixes

- **User clarification:** The earlier seven-item list was not included in the previous change; user asked to finish all seven together with the canvas colour and Bézier handle fix.
- **Undo/Redo layout:** separated history and Pan/Zoom into compact, safe-area-aware vertical lanes; history buttons reduced to about 75% size.
- **BCI pin:** fixed the incorrect internal `kind` check that hid valid Board/Hole corner pins; procedural paths remain excluded. Angle threshold still only affects automatic pin visibility.
- **BCI slider:** added a manual Corner Pin influence slider under the BCI button row, independent of angle threshold and applicable to selected BCI nodes.
- **Magnetic handles:** expanded handle capture to 28 scaled pixels, kept the anchor node fixed during handle drags and guarded symmetric counterpart updates.
- **Square/Lasso:** workspace-frame capture-phase pointer handling supports starting a selection outside the canvas and dragging into it.
- **Bézier-to-BCI:** added a modal subdivision dialogue defaulting to 1. One resets to sharp BCI and discards handles; higher values sample affected Bézier segments by approximate arc length and insert intermediate sharp BCI nodes. Multi-node conversion processes each affected segment once and remaps selection indices.
- **Tests:** geometry assertions and browser smoke coverage added for conversion, pin threshold, slider, handle-only movement, selection origin and layout. Geometry regression passed; expanded browser smoke run #129 passed on desktop and Android-style mobile; package build run #119 passed; source archive backup run #560 passed; both nested ZIP archives passed integrity checks. Physical Android testing remains outstanding.


## 2026-12-19T20:20:00Z — Workspace selection and edge performance repair

- **User report:** Selection still could not start outside the canvas and pass through the workspace/canvas/board; outside-canvas deselection did not work; edge selection was slow.
- **Source changes on main:** Workspace capture now accepts gestures over the canvas as well as the surrounding workspace, and the canvas handler yields to the captured gesture. In Select/Node Edit tap mode, a workspace click outside the canvas clears selection. Selected-edge feedback is now a direct solid accent stroke. BCI edge dragging no longer runs the expensive full-vector self-intersection scan on every pointer move.
- **Performance trade-off:** The BCI edge-drag path no longer has the previous per-move self-intersection rollback check. This needs manual validation for acceptable geometry behaviour.
- **Source commit:** `4f9283788d15cac63a3912e5e110e8822dae4d12`.
- **Verification:** Edit-time source replacement assertions passed. No browser automation, touch testing, or physical Android test was run; this is not yet a verified acceptance of the Board layer.
- **Next:** Run desktop and Android browser checks for workspace-originated selection, click/double-tap deselection, edge selection/drag responsiveness, and geometry integrity before advancing layers.


## 2026-12-20T20:xx:00Z — Begin paired standalone Board Studio build

- **User direction:** Maintain two project versions until the Component layer stage: the existing multi-file web app and a single-file HTML5 standalone for direct review, with pictures/assets embedded so repeated testing does not require downloading and extracting the full package.
- **Initial implementation:** Added `standalone/board-studio.html` with the PCB editor markup/styles and the database, geometry and editor runtime scripts inlined. The database implementation is embedded directly, avoiding the parent-frame bridge used by the full application.
- **Repeatability:** Added `.tools/build-standalone.mjs`; regenerate the standalone after source changes using `node .tools/build-standalone.mjs`. The multi-file source remains authoritative.
- **Scope:** This initial standalone is the Board Studio page only, not the Asset Gallery. The active PCB page has no external image-file references; texture images are handled as runtime data URLs. Further verification is needed before treating this as a fully validated standalone build.


## 2026-12-20 — Unified selector, BCI conversion and edge timeout
- **User request:** Implement the combined Board-layer fixes and add automatic edge deselection after 4 seconds of inactivity, editable through settings. Support duration inputs such as `400 ms` and seconds; `0` disables the timeout. Provide an updated standalone HTML for direct review.
- **Changes:** Replaced the separate Select and Node Edit shelf buttons with Select / Edit; made node editing contextual after selecting an editable vector; retained independent shape creation and Boolean actions; removed workspace selection coordinate clamping; constrained BCI-to-Bézier conversion to explicitly selected nodes and reset converted angled handles to zero length; made explicit zero BCI distance valid; added a configurable 50 px initial visual pin offset and an editable edge auto-deselect timeout.
- **Verification status:** Static/source and geometry regression tests are prepared, but browser and physical Android testing remain required. Manual confirmation remains necessary for pointer/touch capture, edge dragging and selected-node conversion.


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


## 2026-12-21 — Inspector inner-edge crop and persistent path shrink

- Reworked Inspector inner padding into a live non-destructive inner-edge crop distance with a separate exact millimetre input beyond the slider range.
- The preview mask follows the board outline and active hole-cutter boundaries; it hides route artwork without adding pads or modifying stored path geometry. PNG export includes the crop.
- Added explicit persistent Shrink paths toggle. It stores original route geometry, scales path anchors and controls to the projected four-side board inset, and reapplies after regeneration. Slider changes only update cropping.
- Removed the generator's use of the padding distance so crop is not pre-baked into newly generated routes.
- Updated the standalone HTML with the exact editor JavaScript source. Source-level consistency checks passed; browser and physical Android testing remain outstanding.


## 2026-12-21 — Inspector shrink visibility and physical additive crop repair

- User reported that Shrink paths was missing and that Inner Edge Crop behaved like a zoom-dependent multiplier; overlapping shapes also needed additive boundary treatment.
- Source analysis found the control was nested inside the crop field, while the older standalone review file did not contain the latest Inspector markup. The crop mask cache key omitted current viewport bounds, and its pixel conversion averaged X/Y scales.
- Separated Shrink paths into its own Inspector group with a prominent touch-sized button. Physical crop now runs in millimetre coordinates with independent X/Y viewport transforms and a cache key containing board position and dimensions. Board and hole-cutter contours are processed independently as additive crop contributors.
- Updated the standalone review file with the exact current editor JavaScript and matching Inspector controls. Backup archives were not read or changed.
- Automated verification and browser smoke are pending; physical Android testing remains with the user.


## 2026-12-21 — Hole Cutter Layer started

- Added a first implementation pass for concentric screw cutter objects, one Corner Screws modifier with corner/side options, preliminary node-corner candidate placement, separate screw-outline visibility, project persistence, and positive/negative board-shape preview. A self-contained standalone page was rebuilt from the same active JS sources.
- Not complete: exact offset placement, modifier regeneration, individual screw editing, robust node count feedback, grouping, polygon cutters and export-time mesh Boolean operations remain on the handover list.


## 2026-12-22 — Board Boolean regression stabilisation

- User reported that Hole Cutter work was also affecting Board Layer Boolean behaviour. Feature expansion was paused while the shared renderer, Boolean dispatch and browser smoke flow were inspected.
- Fixed the Board renderer path-reset issue: the previous code began a new path for negative contours and then stroked only that path as though it were the complete board boundary. Positive and negative contours now render in separate passes, and negative contours remain cut out after texture/grid drawing.
- Same-polarity Board Boolean results retain additive/subtractive polarity. Mixed-polarity selections are rejected with a clear status message rather than silently combined.
- Updated browser smoke automation to use the unified Select/Edit workflow rather than the removed `[data-tool="edit"]` shelf control.
- Automated validation and physical Android testing remain pending.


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


## 2026-12-26 — Hole Cutter shelf, pin modifier and cut-surface repair

User reported that the layer-panel double-viewer enhancement was absent, corner pins did not track geometry, cutters did not visibly cut the board, and the Hole Cutters shelf was missing Pin Hole, Template Pin and Add Shape controls. Restored the three shelf controls; implemented standard/fine/mounting pin presets with individually editable circular pin objects; made pin snapping independent; replaced destructive shared-canvas clearing with clipped surface repainting (checkerboard for no custom board, canvas surface for custom board); and made BCI pin placement/travel geometry-relative. Updated standalone and app shell. Syntax and standalone embedded-source checks passed. Browser/touch verification remains pending. Double-viewer layout remains open pending its exact two-view behaviour.
