# Sci-Fi Designer Studio

A new, local-first browser-based PCB artwork and board-layout studio for two related workflows: bounded physical-board composition and genuinely seamless circuit-surface design.

## Product direction

The application is being authored as a new product, not as a port or reskin of the historical PCB editor. Earlier source versions are preserved under backup/ for technical and conceptual reference only. Do not transplant their page markup, styles, or controllers into the active application.

The intended product includes a touch-friendly canvas workspace, contextual tool shelf and inspector, ordered editable layers, a shared component/gallery database, deterministic procedural and hand-drawn bus workflows, true seamless/toroidal geometry, editable cutters and stamps, PNG component assets with normalized contact pads, independent terminals and derived footprints, material/appearance controls, MPCB project preservation, PNG export, Blender handoff, and an AI-generation package.

The current editor is a starter implementation, not the completed specification. As of 2026-12-02 the next authorized code change is the straight-line pen only: click-to-place corners, default chamfer wherever two segments meet, a sub-handle plus a single-select toggle for Curve / Inverted / Bevel, and drag-to-arrange. Procedural generation, cutter pads, and the rest of the product are specified in the handover and are not part of that pass. Selection in the starter currently throws because `renderObjectOptions` is undefined; that fix belongs to the pen pass.
 In particular, true toroidal geometry, collision-aware routing, vector Boolean cutters, PNG-backed components/contact-pad snapping, complete material controls, and downstream exports remain unfinished. Browser/runtime verification also remains outstanding.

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
