# Sci-Fi Designer Studio

A new local-first, browser-based PCB artwork and board-layout studio. The active application is being authored as a new product experience; earlier implementations are preserved as reference material, not copied into the new UI.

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

The new workspace uses a tool shelf, layer dock, central board canvas, and contextual inspector. It will support physical board and seamless canvas modes, procedural and hand-drawn bus workflows, components, connectors, gallery assets, and editable project data in stages.

## Preserved source

All old implementations and historical archives remain under [backup/](backup/). They are conceptual and technical references only. **Do not transplant their interface markup, styles, or controllers into the active application.**

## Documentation

1. [Agent handover](docs/AGENTIC_HANDOVER.md)
2. [Implementation plan](docs/IMPLEMENTATION.md)
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md)
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md)
5. [Documentation index](docs/README.md)

## Running

Open `index.html` directly for the local-file fallback, or serve the repository root using any static HTTP server for fetch-and-inject app switching. Browser-specific `file://` storage behaviour must be tested; use JSON export/import for portable backups.

## Working rule

Build the active app from original source. Update the conversation log, handover, and implementation plan after meaningful changes. Record actual static, browser, and persistence checks separately.
