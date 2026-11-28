# SCI-FI DESIGNER STUDIO — CENTRAL AGENTIC HANDOVER

**Status:** Consolidation baseline; rebuild direction not yet approved.  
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
