# Sci-Fi Designer Studio

A browser-based design studio for creating futuristic PCB-inspired artwork, seamless circuit surfaces, and editable board layouts. The project is entering a deliberate redesign: preserve and reconcile the original tools, then build a unified procedural geometry system and a clearer layered editor.

## Project direction

- Physical PCB-board and seamless-texture workflows share a configurable procedural bus engine.
- Editable board geometry, holes, procedural and hand-drawn buses, cutters, stamps, components, connectors, and scatter remain distinct layers.
- Seamless mode wraps across canvas edges; physical-board mode respects board boundaries and inner padding.
- Export begins with selected-layer PNG output; editable project data remains in the MPCB package for later workflows.
- Texture Mode remains a separate general-purpose texture tool. Its procedural chromium traces are a visual/technical reference only, not a PCB subsystem to merge.

## Start here

1. [Agent handover](docs/AGENTIC_HANDOVER.md) — mandatory instructions for people and AI agents.
2. [Implementation plan](docs/IMPLEMENTATION.md) — approved direction, sequencing, and acceptance criteria.
3. [Conversation log](docs/conversation/CONVERSATION_LOG.md) — dated decisions and project discussion record.
4. [Source reconciliation](docs/SOURCE_RECONCILIATION.md) — differences and risks across preserved versions.
5. [Documentation index](docs/README.md).

## Preserved source

Original GitHub, assistant-generated, and user-provided archives are retained under [backup/](backup/). The extracted source trees are historical reference material; do not overwrite or silently merge them into the active implementation.

## Working rule

Do not begin broad redesign implementation without first reading the handover and implementation plan. After each meaningful conversation or repository work session, update the conversation log, this handover, and the implementation record with a UTC timestamp, exact changes, checks actually run, and remaining work.
