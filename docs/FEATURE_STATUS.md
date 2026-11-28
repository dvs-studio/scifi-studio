# Feature Status — Consolidation Baseline

This is a cautious inventory of code observed in the pre-consolidation GitHub snapshot. It deliberately separates source presence from verified behaviour.

| Area | Source evidence | Current assessment |
|---|---|---|
| Studio Hub | `index.html`, `app-common.js`, scanner worker | Present; component catalogue uses runtime fetch; browser behaviour not retested in this pass |
| PCB Editor | `pcb-editor.html`, `pcb-editor.js`, JSZip, RBush | Extensive editor code present; component-library data-shape mismatch identified; continuous full-canvas redraw needs performance review |
| Line Generator | `line-generator.html`, `line-generator.js` | Independent seeded generator, path styles, wrap/tiling, PNG export code present; preserve algorithm pending redesign discussion |
| Texture Generator | `texture-generator.html`, `texture-generator.js` | Asset-driven procedural texture code and sample fallback list present |
| Texture Mode | `texture-mode.html`, `texture-mode.js`, Three.js | Image/PBR/3D/OBJ/UV-related code present; UV baking requires deeper validation |
| Shared utilities | `app-common.js`, `shared-shell.js`, `shared.css` | Shared geometry, routing helpers, PBR filters, shell and styles present |
| Local libraries | `vendor/` | JSZip, RBush, Three.js files present |
| Future JS Placement editors | historical prompts and roadmap references | Deferred; preserve and do not begin during consolidation |

## Verification status

No full browser/device regression suite was run as part of this consolidation review. Historical PASS claims in archived documentation remain historical. Do not convert them into current verification status.

Before any feature is labelled verified, test the actual current branch and record the exact environment, steps, and result.
