# Sci-Fi Designer Studio

A new local-first, browser-based PCB artwork and board-layout studio. The active application is now a newly authored canvas-first workspace. Earlier implementations remain preserved as references and are not used as active interface or controller code.

## Active project layout

- `index.html`, `logo.svg` — minimal root host and brand mark.
- `header.html` — shared header with embedded general UI CSS.
- `footer.html` — shared footer.
- `.js/` — original app loader, database, and application modules.
- `app/` — replaceable editor and gallery body documents.
- `gallery/style.css` — gallery-only styles.
- `contents/` — PNG assets and portable database export/seed data.

HTTP/local-server/hosted mode fetches the selected HTML page and replaces the app mount. Strict `file://` mode uses local document frames rather than relying on restricted local-file fetch.

## New editor direction

The new workspace has a dedicated grouped tool shelf, layer dock, central canvas, and contextual inspector. The tool shelf includes Select, Move, Edit handles, Board, Procedural bus, Hand bus, Line cutter, Line stamp, Hole, Component, Connector, Scatter, Component text, and Manual label. The editor supports physical and seamless modes, deterministic bus generation, hand-drawn bus creation, draggable path handles with Curve/Inverted/Bevel modes, non-destructive procedural-bus cutter masks, stamps, holes, component markers, independent connectors, scatter points, labels, object movement, visibility controls, project save/load, and PNG export. Further approved geometry and material capabilities are staged for later implementation.

## Preserved source

All old implementations and historical archives remain under [backup/](backup/). They are conceptual and technical references only. **Do not transplant their interface markup, styles, or controllers into the active application.**

## Documentation

1. [Agent handover](docs/AGENTIC_HANDOVER.md)
2. [Implementation plan](docs/IMPLEMENTATION.md)
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md)
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md)
5. [Documentation index](docs/README.md)

## Running

Open `index.html` directly for the local-file fallback, or serve the repository root using any static HTTP server for fetch-and-inject app switching. JavaScript syntax and static reference checks have passed. Browser-specific file-mode storage, HTTP app switching, visual layout, and IndexedDB persistence still require real browser validation; use JSON export/import for portable backups.

## Working rule

Build the active app from original source. Update the conversation log, handover, and implementation plan after meaningful changes. Record actual static, browser, and persistence checks separately.
