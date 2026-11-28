# Future Roadmap — Rebuild Preparation

## Phase 0 — Preserve and reconcile originals (current)
- Preserve the pre-consolidation GitHub tree under `backup/github-original/`.
- Mirror the assistant-generated ZIP snapshots and user-provided source bundle into their own backup folders.
- Preserve historical conversation-origin Markdown, agentic handovers, prompts, and technical references without silently rewriting them.
- Maintain one central agentic handover and an explicit source index.

## Phase 1 — Understand the existing project
- Review all four apps, shared utilities, workers, assets, vendor libraries, build scripts, data formats, and historical requirements.
- Identify actual capabilities, duplicated systems, dead scaffolding, bugs, and unverified claims.
- Do not begin implementation or choose a new framework during this phase.

## Phase 2 — Discuss the new product direction with Victory
- Establish the new purpose and boundaries of the application.
- Discuss each app's role, whether tools remain separate or become one workspace, and what should be retained, simplified, replaced, or retired.
- Confirm user workflows, target devices, project data, file formats, and export needs.
- Record decisions only after Victory approves them.

## Phase 3 — Produce an approved implementation plan
- Define the architecture, app boundaries, shared systems, rendering strategy, data model, library choices, testing plan, and migration strategy.
- Identify dependencies and performance budgets before implementation.
- Keep the remaining JS Placement editors as a separate deferred workstream unless Victory explicitly changes that scope.

## Phase 4 — Rebuild in approved increments
- Implement only the agreed plan, one coherent milestone at a time.
- Maintain full handover, feature status, changelog, and testing records after each milestone.

## Deferred work
The remaining JS Placement editors and their related source, prompts, assets, schemas, and requirements must be preserved. They are not part of the current consolidation or redesign-discussion phase.
