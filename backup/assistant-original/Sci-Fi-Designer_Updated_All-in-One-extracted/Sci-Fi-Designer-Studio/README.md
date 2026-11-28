# Sci-fi Designer

Static multi-tool web application. Open `index.html` to browse the generators. The pages use a single shared visual stylesheet at `shared/shared.css`; page-specific additions are namespaced there.

## Apps

- **PCB Editor** — board composition, component placement, flocking and decorative connector fields.
- **Line Generator** — seamless lines-only generator.
- **Seamless Texture Generator** — independent texture workbench.
- **Texture Mode** — legacy seamless PCB-like texture workflow; not an MPCB editor.

## Build

The project has no dependency-install step. With Node.js available, run `node build.js` from this folder. It regenerates the app manifest, offline fallback bundle, built-in icon data and `app.zip`.

## Styling

`shared/shared.css` is the master stylesheet for the gallery and application pages. Page-specific rules use page classes such as `.pcb-editor-page` and `.texture-generator-page` to avoid unintended style leakage.

## Current status

See `docs/AGENT_HANDOVER.md` for implementation details, current limitations and the next development milestones.
