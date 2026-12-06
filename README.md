# Sci-Fi Designer Studio

A new, local-first browser-based PCB artwork and board-layout studio for two related workflows: bounded physical-board composition and genuinely seamless circuit-surface design.

## Product direction

Sci-Fi Designer Studio is a local-first browser-based visual design studio for PCB-inspired artwork, physical substrate composition and seamless mechanical/circuit-surface texturing. It is designed primarily for artists and visual designers, with predictable geometry and clear controls that are useful to technically minded users as well.

The current Procedural Bus inspector has nine interchangeable deterministic engines: Signal Lanes, Uniform Matrix, Routed Field, Toroidal Drift, Chrome Conduit, Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt and Nexus Hybrid. The selector replaces generated bus artwork without replacing hand-drawn paths or the other design objects. A project stores its chosen engine and generator settings.

The new engine family is source-implemented and has passed isolated deterministic/coordinate-bound checks in physical and seamless configurations. Real browser, mobile-touch, visual-quality, project round-trip and export QA remain outstanding. Its generated paths are decorative artwork, not validated electrical routing: the app does not currently provide DRC, netlist validation, circuit simulation or manufacturing checks.

The PCB Board surface is the substrate that houses components and artwork; it is not a bus-contour target. Infinite/seamless surface mode also supports mechanical design and texturing. The Breadboard PCB layer is intended to share the vector editing engine while keeping independent layer semantics.

The separate Seamless Image Editor is already built as a standalone web app. Its integration into Sci-Fi Designer Studio is deferred; do not rebuild or merge its editor engine here. Blender-created animated path curves are also deferred until the current editor, vector interaction, procedural geometry and Boolean workflows are stable.

Earlier source versions are preserved under backup/ for algorithm and compatibility reference only. Do not transplant their page markup, styles, or controllers into the active application.

## Active project layout

- `index.html`, `logo.svg` — root host and brand mark.
- `header.html` — shared header and embedded general UI CSS.
- `footer.html` — shared footer.
- `.js/` — app loader, shared database/bridge, and application modules.
- `app/` — replaceable application body documents.
- `gallery/style.css` — gallery-specific styles.
- `contents/` — PNG assets and portable database/catalogue data.
- `backup/` — preserved historical source versions; reference only.

HTTP/hosted mode loads the selected app into the shared body mount. Strict `file://` mode uses a local document/frame fallback because browser security does not guarantee local-file fetch access.

## Read before contributing

1. [Agent handover](docs/AGENTIC_HANDOVER.md) — authoritative requirements, architecture, constraints, and agent rules.
2. [Implementation plan](docs/IMPLEMENTATION.md) — full feature specification, roadmap, acceptance criteria, and verified status.
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md) — dated user decisions and repository actions.
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md) — historical source comparisons.
5. [Documentation index](docs/README.md).

## Verification

Static JavaScript syntax and source-wiring checks have been recorded as passing for the latest starter editor milestone. This is not evidence of browser correctness. HTTP loading, strict file-mode operation, IndexedDB persistence, responsive/touch interactions, project round-trip, and PNG output must be tested in a real browser before being described as verified.
