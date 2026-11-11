# Technical Architecture Decisions — Sci-Fi Designer Studio

This document records the architectural decisions, trade-offs, and design rationales made during the development of Sci-Fi Designer Studio.

---

## Decision 1: Single Flat Root Directory for All Applications
- **Context**: The suite consists of 4 standalone tools plus an index hub.
- **Decision**: Keep all five HTML files in the project root directory (`/index.html`, `/pcb-editor.html`, etc.) rather than inside subdirectories.
- **Rationale**: Ensures relative file paths (`shared.css`, `vendor/`, `assets/`, `data/`) remain identical whether opened via `file://`, a static file server, or an iframe preview.
- **Rule for Future Agents**: Do not relocate application HTML files into subdirectories.

---

## Decision 2: Build-Time Injection of Shared Header & Footer (`build.js`)
- **Context**: Code duplication must be minimized across shared headers and footers while avoiding runtime `fetch()` failures under `file://`.
- **Decision**: Maintain canonical fragments `shared-header.html` and `shared-footer.html`, and inject them at build time using `node build.js`.
- **Rationale**: Browsers enforce strict cross-origin policies that prevent JavaScript `fetch()` calls on local `file://` URIs. Build-time injection guarantees 100% offline out-of-the-box operation.
- **Rule for Future Agents**: Always update `shared-header.html` and `shared-footer.html` as the source of truth, then re-run `node build.js`.

---

## Decision 3: WebWorkers with Synchronous Main-Thread Fallback
- **Context**: Background indexing of application files and component catalog icons.
- **Decision**: Instantiate WebWorkers within a `try/catch` block; upon failure (SecurityError on `file://`), run the scanning function synchronously on the main thread.
- **Rationale**: Satisfies the requirement for worker-driven indexing under HTTP while preventing fatal errors when opened directly from the filesystem.

---

## Decision 4: Intelligent Triplanar Mapping for 3D Viewport in Texture Mode
- **Context**: Testing seamless textures on 3D meshes without requiring manual UV unwrapping beforehand.
- **Decision**: Implement a custom triplanar box-projection shader in WebGL/Three.js.
- **Rationale**: Artists and engineers can instantly evaluate seamless materials on any imported 3D model regardless of UV quality, with an optional UV baking engine to bake the projection down when desired.
