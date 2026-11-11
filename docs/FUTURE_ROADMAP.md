# Future Development Roadmap — Sci-Fi Designer Studio

This document defines planned upcoming development phases for subsequent engineering agents.

---

## Current Status: Phase 1 (Completed)
- **Application 1**: PCB Editor & MPCB Studio (`pcb-editor.html`)
- **Application 2**: Circuit Line Generator (`line-generator.html`)
- **Application 3**: Texture Generator (`texture-generator.html`)
- **Application 4**: Texture Mode (`texture-mode.html`)
- **Studio Hub**: Application Launcher & Workspace (`index.html`)
- **Shared Foundation**: `shared.css`, `shared-shell.js`, `app-common.js`, `build.js`

---

## Phase 2 — Remaining JS Placement Editors

> [!IMPORTANT]
> This phase is reserved for the future integration, repair, completion, and improvement of the remaining JS Placement editors. Future coding agents MUST NOT discard, overwrite, or replace existing JS Placement work or the Phase 1 applications when executing this phase.

### Objectives of Phase 2
1. **Integration of Specialized Placement Tools**:
   - Integrate modular placement tools for high-density surface-mount packaging, cable harness wire-routing, and multi-board panelization arrays.
   - Preserve existing placement algorithms, pad definitions, and geometry calculators.
2. **Shared Foundation Compatibility**:
   - Adapt each incoming JS Placement editor to use `shared.css` design tokens and the canonical shared header and footer.
   - Expose each editor as an independent standalone HTML application in the root folder.
   - Register new editors in `workers/app-scanner.worker.js` and provide root `[name].png` thumbnail previews.
3. **Unified Component & MPCB Interoperability**:
   - Ensure all placement editors share `data/component-library.json` so footprints, pinouts, and 3D Blender asset references remain synchronized across tools.
   - Maintain compatibility with the MPCB project archive format (`manifest.json` and 2D `.obj` meshes).

### Guidelines for Future Agents Executing Phase 2
- Review `docs/AGENTIC_HANDOVER.md` and `docs/DATA_FORMATS.md` before making architectural modifications.
- Do not introduce external CDN dependencies; bundle all required scripts in `/vendor`.
- Update `docs/FEATURE_STATUS.md` and `docs/CHANGELOG.md` upon completing each editor.
