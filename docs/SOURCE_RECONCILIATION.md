# Source Reconciliation — Existing Sci-Fi Designer Versions

## Purpose

This document distinguishes the project versions that must be preserved before a redesign. It prevents a future agent from combining files merely because they share similar names.

## A. GitHub repository before consolidation

Repository: `dvs-studio/scifi-studio`, default branch `main`.

Observed architecture:
- Flat root containing the hub and four standalone application HTML pages.
- Separate root JavaScript controllers for the four applications.
- Shared root CSS, shared header/footer fragments, shared shell controller, and common utilities.
- Local `vendor/` libraries (JSZip, RBush, Three.js).
- `data/component-library.json`, component assets, workers, scripts, and documentation.
- Additional Vite/React/Tailwind scaffold files coexist with the standalone pages.

This version is the current GitHub source snapshot, not automatically the chosen foundation for the rebuild.

## B. Previous assistant-generated package

The latest assistant-generated package available in the conversation is `Sci-Fi-Designer_Updated_All-in-One.zip` (166,127 bytes; SHA-256 `17b973fdb085b2ba106c1ef205b2b7ef6ad32261bcb90a001266a2f886c7ec5e`). It contains a different layout:
- root `index.html`;
- application pages under `apps/pcb-placement/`, `apps/line-generator/`, `apps/texture-generator/`, and `apps/texture-mode/`;
- a `shared/` folder with geometry, line engine, PCB engine, shared JS/CSS, header/footer, MPCB helpers, and a fallback bundle;
- `library/`, `workers/`, and its own documentation.

It is not the same project tree as the current GitHub repository. It includes older single-page/inline application code and a different shared shell. It must be preserved as its own original version, not overlaid onto the GitHub files.

An earlier assistant package, `Sci-Fi_Designer_Development_01.zip` (263,302 bytes; SHA-256 `95486f34007821f191fe269729d12e18e97fbdff44f6d198dd60b6e77854c8e2`), is another distinct snapshot and should also be preserved.

**Important:** These ZIP files are currently available in the conversation workspace but their binary contents have not yet been uploaded into this GitHub branch. The archive manifest is not a substitute for the source ZIPs or extracted source tree.

## C. User-provided historical source bundle

The uploaded `Sci-Fi Designer.zip` (658,223 bytes; SHA-256 `5d065063b6591a6560089aa6d7a2787fa050c57c47e142e53bc5ccd8499f088d`) contains:
- `Claude Handover.md`
- `Grok AGENTS.md`
- `Claude Last Export.zip`
- `Original Project from grok.zip`
- `Sci-fi_Designer_app.zip`
- `Sci-fi_Designer_Generators_Repaired.zip`

The nested archives contain multiple historical versions of the app and overlapping Markdown files. The Claude handover describes an older `apps/` + `shared/` architecture; the Grok AGENTS file is a platform-specific agent instruction set, not a product specification.

## D. Material documentation conflicts

1. The old Claude handover describes `apps/pcb-placement`, `shared/line-engine.js`, and a legacy `texture-mode` slated for removal. The GitHub version instead uses root `pcb-editor.html` and root app controllers.
2. The GitHub root `HANDOVER.md` and `docs/AGENTIC_HANDOVER.md` overlap but are not the same document. They both claim authority.
3. The assistant package's `docs/AGENT_HANDOVER.md` records a UI-restoration baseline and explicitly lists unfinished work (multi-selection, named flock management, editable PNG-to-SVG tracing, manual connector editing, final layer workflow, and MPCB integration). This is more cautious than the GitHub feature checklist.
4. GitHub `docs/FEATURE_STATUS.md` and `docs/TESTING.md` mark many items complete/verified, while source inspection identifies mismatches and historical notes say some browser tests were not completed.
5. Some architecture documents claim zero runtime fetch, but current source fetches the component library and the ZIP exporter fetches project files.
6. GitHub `build.js` only injects header/footer fragments; historical documents describe it as also generating manifests, fallback bundles, icons, and ZIP archives.

## E. Grounded observations from current source

- The current component library JSON begins as an array, while `pcb-editor.js` expects a `components` property on the fetched value.
- `line-generator.js` owns a local seeded PRNG and generator; its algorithm is not simply a call to `StudioCommon.generateProceduralTraces`.
- `pcb-editor.js` has an RBush spatial index and a continuous render loop.
- `texture-generator.js` has a fallback list of sample assets if the library fetch fails.
- `texture-mode.js` contains image blending, PBR map generation, Three.js viewport, OBJ import, and UV bake code; its UV bake correctness still needs independent validation.

## F. Reconciliation rule

Preserve all source versions first. After preservation, compare feature behaviour and implementation quality against Victory's new requirements. Only then select, combine, rewrite, or retire code. Similar filenames do not establish compatibility.
