# Sci-Fi Designer Studio

A local-first browser design studio for PCB-inspired artwork and editable board layouts. The active application is being rebuilt around a small shared shell, replaceable app-body documents, and one catalogue database used by the editor and gallery.

## Active application structure

- `index.html` — minimal application host.
- `logo.svg` — studio mark.
- `header.html` — shared header and embedded general UI CSS.
- `footer.html` — shared footer.
- `.js/` — loader, shared database, gallery and PCB controllers, and local vendor scripts.
- `app/` — replaceable body documents, currently PCB Editor and Component Gallery.
- `gallery/style.css` — gallery-only styles.
- `contents/` — portable database seed/export file and PNG asset destination.

The HTTP/local-server/hosted loader fetches the selected app document and replaces the application mount while preserving the shared shell. Strict `file://` mode uses local document frames as a browser-security fallback; local HTML fetch is not assumed to work.

## Preserved source

Original GitHub, assistant-generated, and user-provided archives remain under [backup/](backup/). The active app is being migrated incrementally; preserved source is reference material and must not be overwritten.

## Project direction

Physical-board and seamless-canvas workflows will share a deterministic procedural bus geometry core. Physical mode respects board boundaries and padding; seamless mode wraps toroidally. Texture Mode remains a separate general-purpose tool and is not merged into the PCB engine.

## Documentation

1. [Agent handover](docs/AGENTIC_HANDOVER.md)
2. [Implementation plan](docs/IMPLEMENTATION.md)
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md)
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md)
5. [Documentation index](docs/README.md)

## Running

Open `index.html` directly for the local-file fallback, or serve the repository root with any static HTTP server for fetch-and-inject app switching. Browser-specific `file://` storage support varies; use the database JSON export/import path for portable backups.

## Working rule

Preserve historical source. Update the conversation log, handover, and implementation plan together after each meaningful work session. Report static checks, browser checks, and untested behaviour separately.
