# Working baseline comparison

## Version choices

The current source uses the newer Claude export for the PCB page's placement and line-generation logic, but it does not treat Claude's monolithic visual design as the reference. The original Grok UI structure and shared styling conventions are the visual baseline.

## Restored UI decisions

- A shared master stylesheet: `shared/shared.css`.
- Three-part PCB Editor workspace on desktop: toolbox, board stage, contextual inspector.
- Mobile preview-first layout, with toolbox and inspector in two columns below.
- Texture Generator's one-off inline stylesheet was moved into `shared/shared.css` under `body.texture-generator-page` so the app remains visually isolated.
- Static inline style attributes were replaced by shared CSS classes.

## Preserved newer behaviour

- The current PCB Editor placement / flock / image mask logic.
- The newer shared `shared/line-engine.js`, used by both PCB Editor decorative traces and the standalone Line Generator.
- A PCB-specific trace randomisation control with an independent seed.

## Scope reminder

The current revision is a UI and trace-field improvement, not full completion of the PCB Editor redesign. Named flock management, multi-component selection, PNG-to-editable-SVG board tracing, manual connector editing, final layer-stack workflow and MPCB integration still require implementation and verification.
