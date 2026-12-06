---
name: scifi-studio-touch-canvas
description: Use when designing or implementing Sci-Fi Designer Studio touch interactions, canvas navigation, tool shelves, inspectors, gestures, responsive layouts, and accessibility.
---

# Sci-Fi Designer Studio — Touch Canvas UI

Use the vendored upstream mobile-design references in this folder, but translate their platform-neutral advice into the existing static HTML/CSS/JavaScript canvas application. Preserve the Graphite-style dark visual language and current application architecture.

## Interaction contract

- Never make drawing, selecting, panning, zooming, and node manipulation compete for the same unlabelled gesture.
- Provide explicit, independently visible Pan and Zoom toggles in the canvas workspace. They are modes, not accidental side effects of a pointer gesture.
- In Edit mode, a single pointer performs the active tool's operation. In Pan mode, a single pointer pans. In Zoom mode, taps/drag gestures control zoom. Pinch zoom and two-finger pan may remain available as explicit navigation gestures if they do not steal an active one-finger edit.
- The Space key can remain a desktop pan modifier, but it is not the only navigation route and must not be required on touch devices.
- Use pointer capture and a clear pointer-state machine. Track pointerId, pointerType, active tool, navigation mode, and cancellation. Handle pointercancel, lost capture, window blur, and tool changes without leaving a stuck drag.
- A tap must never create a Pen node while navigation is active. A pan must never mutate vector geometry. A pinch must not place two stray nodes.
- Keep a visible navigation state label and clear indication when editing is locked by navigation mode.
- Put Undo and Redo together in a floating control group at the bottom-right of the PCB canvas window. Give both controls 48px minimum hit areas, disabled states, accessible names, and keyboard shortcuts. They must not be positioned relative to the whole browser page.
- Touch controls and vector handles must be reachable without hover. Hover may enrich desktop feedback, never reveal the only way to activate a feature.

## Sizing and layout

- Design frequent touch controls at 48×48 CSS px where layout permits; keep at least 8px between adjacent hit regions. The visible icon may be smaller than its hit region.
- Do not let neighbouring small controls have overlapping hit areas.
- Keep floating controls inside the canvas safe area and clear of board selection handles, coordinate readouts, system gesture edges, and the on-screen keyboard.
- Compact windows: use one-column settings, a collapsible tool shelf/inspector, and preserve the canvas as the primary surface. Medium/expanded windows may use persistent side panels.
- Adapt structure to available width; do not simply stretch phone controls across a tablet.
- Text labels, selected states, focus outlines and disabled states must remain understandable without colour alone.

## Gesture rules

- Every drag operation has a non-drag alternative where practical (stepper buttons for bevel amount, numeric input for a value, click-to-select an edge, etc.).
- Long-press is a secondary action only; do not hide a primary route-edit function behind it.
- Double-tap completion must have an Enter/button alternative and must suppress the second pointer click from creating a duplicate node.
- Do not put pan gestures on top of active handles. Hit testing resolves handles and nodes before segments, segments before blank-canvas navigation.
- Do not hijack browser pinch/scroll outside the canvas. Scope touch-action to the actual workspace and preserve page scrolling in panels.

## Feedback and accessibility

- All icon-only controls use aria-label, title, visible focus, and a state attribute such as aria-pressed.
- Sliders expose their current numeric value and have a keyboard-operable alternative.
- Announce generation, replacement, undo/redo, failed selection, and cancelled operations through the existing status/announcement region.
- Respect prefers-reduced-motion; do not use animation as the only evidence of a state change.
- Verify compact phone width, tablet landscape, desktop, keyboard-only navigation, and at least one coarse-pointer interaction. Record any environment not actually tested.

## Product boundaries

- Board surface is the substrate that houses components and artwork; it is not a procedural bus contour surface.
- Infinite/seamless surface mode supports mechanical layout and texturing as well as artwork. Do not equate it with electrical simulation.
- The Breadboard PCB layer must reuse the vector interaction engine without inheriting inappropriate substrate or bus-only controls.
- Procedural bus arrangements are artistic geometry, not DRC, electrical simulation, or manufacturing validation.
- Blender-constructed animated line curves are deferred and must not consume this phase.
