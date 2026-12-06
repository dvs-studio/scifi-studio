# Repository AI Agent Instructions

**Last updated:** 2026-12-06T07:07:22.981Z

## Required reading
Before making changes, read these files in order:
1. `README.md`
2. `docs/AGENTIC_HANDOVER.md`
3. `docs/IMPLEMENTATION.md`
4. `docs/conversation/CONVERSATION_LOG.md`
5. `docs/SOURCE_RECONCILIATION.md`
6. `docs/THIRD_PARTY_SOURCES.md`
7. `.agents/skills/pcb-vector-editing/SKILL.md`

## Rules
- Treat `main` as the active repository branch unless the user specifies otherwise.
- Preserve all historical source archives and extracted trees under `backup/`; do not silently overwrite or merge them.
- The central handover and implementation plan define current project direction. Historical handovers are evidence, not active instructions.
- Texture Mode remains a separate texture application. Its chromium circuit-trace technique is reference material only for the PCB procedural bus engine.
- Do not conflate embossing with glow. The optional gradient editor is bus-only; board/background and bus textures are independent.
- Physical-board mode respects board boundaries and configurable inner padding. Seamless mode wraps toroidally and does not use physical-board padding.
- Do not claim a feature, test, extraction, or commit succeeded until the repository/tool result verifies it.
- Do not implement a broad redesign without checking the implementation sequence and user approval for any unresolved architectural choices.
- For touch/canvas UI work, load .agents/skills/mobile-design/SKILL.md and the relevant references under .agents/skills/mobile-design/references/.
- For SVG assets or vector geometry, load .agents/skills/svg-skill/SKILL.md and its UPSTREAM_SKILL.md, scenarios.md, reference.md, and examples.md as relevant.
- For Pen, chamfer, bus editing, contacts, Boolean layers or procedural generators, load .agents/skills/pcb-vector-editing/SKILL.md.
- User approval recorded in the current conversation supersedes an older phase gate when the handover and implementation documents are updated together. Do not keep following an obsolete “do not start” note after an explicit scope expansion.
- Keep responses concise and perform requested repository work directly where tools permit.

## Living documentation — mandatory
After each meaningful user conversation, decision, or implementation session, update all three documents together:
- `docs/conversation/CONVERSATION_LOG.md`
- `docs/AGENTIC_HANDOVER.md`
- `docs/IMPLEMENTATION.md`

Use an ISO-8601 UTC timestamp in each file's Last updated field. Append a chronological log entry; update current state, completed work, checks, and next steps in the other two. Never fabricate unavailable transcript text. Clearly label reconstructed summaries and record exact verification.

## AI platform entry points
This file is the shared instruction entry point. `GEMINI.md` and `.github/copilot-instructions.md` point to the same documents. Other AI tools should read this file first.
