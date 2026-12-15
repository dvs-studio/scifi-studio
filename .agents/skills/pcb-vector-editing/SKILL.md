---
name: scifi-studio-pcb-vector-editing
description: Project-specific engineering skill for Sci-Fi Designer Studio vector paths, Pen tools, chamfered routing, bus generators, Boolean layers, component contacts, and substrate boundaries.
---

# PCB Vector Editing — Project Contract

Read AGENTS.md, docs/AGENTIC_HANDOVER.md, docs/IMPLEMENTATION.md, and the chronological conversation log before changing the PCB editor. Use the vendored mobile-design and svg-skill packs for the relevant UI or SVG work.

## Separate object responsibilities

- Board surface is the substrate/silicon artwork surface that houses components. It has dimensions, padding, appearance and texture. It does not receive bus contour generation.
- Infinite/seamless surface is an unbounded-looking/toroidal design surface for mechanical layout, texturing and artwork. Seamless wrapping is a geometry rule, not an electrical simulation.
- Procedural bus layer is a beautification layer with interchangeable deterministic generators. It must not move hand-drawn routes or the substrate.
- Hand-drawn bus layer owns user-authored Pen paths and future node/edge editing.
- Line cutters / procedural Boolean modifiers affect generated bus art only and remain editable modifiers.
- Manual Boolean layer is a separate user-authored Boolean geometry workflow. Do not conflate it with procedural cutters; if absent from the active source, record that it remains to be implemented instead of claiming it exists.
- Breadboard PCB layer must be able to use the shared vector editing engine, but it has independent layer semantics and object state.

## Pen and routing interaction targets

- Normal Pen: successive clicks create straight segments. Select a two-segment corner to expose Bevel, Curve, and Inverted controls. The requested separate curve handles and adjustable bevel value are future explicit editable properties, not implicit renderer tweaks.
- Chamfered Pen: separate temporary construction mode. Preserve the incoming/outgoing straight-line headings. At right-angle intersections, cut a 45-degree diagonal bevel. Expose minimum and maximum influence, live preview, and an Absolute Straight option. Tap adds a connected node; double-tap/Enter confirms with an alternative completion control.
- On confirmation, convert the temporary result into a normal editable vector path, preserving its nodes and corner data.
- Bus-route editing: tap path to select; tap segment to add node; select node to remove; use explicit double-node/range selection to fill a bounded region; select an individual edge to delete only that edge. Keep node-triggered manual contact-pad controls independent from automatic component snapping.
- Component contact positions come from normalized gallery metadata; automatic snapping must be optional and visibly indicated.
- Undo and Redo are a paired floating group at the bottom-right of the PCB canvas window.

## Generator contract

- Engine choices are mutually exclusive. Changing the engine replaces generated kind='procedural' records only; it does not alter hand-drawn paths or the substrate.
- Standalone choices are Blue-Noise Mesh, Prim Maze Circuit, Entropy Quilt, Delaunay Circuit Mesh, Hilbert Trace Cascade, Wilson Loop-Erased Circuit, A-Star Waypoint Bus, Resonant Weave, and Isoline Field Bus.
- Use one shared density control plus seed across standalone engines; density maps to each algorithm's own sampling/layout scale. Nexus Hybrid preserves its prior composition and disables density.
- Save the chosen engine ID, seed, and density in the project snapshot. Retired/unknown IDs fall back to Blue-Noise Mesh on regeneration without deleting saved generated paths.
- Nexus Hybrid remains a separate preserved generator. Legacy helpers required for its exact output stay private; retired standalone engines must not return to the selector.
- The next generator task refines only Blue-Noise Mesh, Prim Maze Circuit and Entropy Quilt for sparse-to-dense coverage; add no engine choices and do not alter Nexus Hybrid.
- Add a dedicated deterministic graph-edge weight randomizer; keep graph cost separate from visual line stroke weight. Provide explicit lighter/standard/heavier appearance and seeded optional variation.
- Add independently configurable, optionally deterministic-randomized start/end contact-pad styles for logical procedural route terminals. Do not create pads at seamless wrap fragments or conflate these with cutter pads, component pads or Connector Items.
- Node control selection and geometry conversion are separate: BCI influence and Bézier tangent handles should coexist; switching the active editing representation must not delete or hide the alternate data.
- Support BCI ↔ Bézier conversion. Preserve source geometry and split provenance; use exact degree elevation where possible and tolerance-check reverse reduction. Never silently flatten or merge incompatible edited geometry.
- External algorithm references are recorded in docs/THIRD_PARTY_SOURCES.md; no external runtime dependency is required.
- The procedural generator is for visual artwork. Keep professional-minded layout clarity, stable geometry and predictable settings, but clearly state that it does not perform electrical rule checking, circuit simulation, netlist validation, or manufacturing verification.

## Change discipline

- Keep Boolean cutters and the manual Boolean layer independent.
- Preserve backup archives unchanged.
- Prefer pure testable helpers over adding new behaviours to the editor's large IIFE.
- Do not add the separate Seamless Image Editor to this app; its integration is deferred.
- Do not implement Blender-created animated path curves in this phase.
