# Changelog — Consolidation Workspace

## 2026-11-28 — Project preservation and handover reset
- Created `backup/github-original/` as a snapshot of the original GitHub project tree.
- Established one central `docs/AGENTIC_HANDOVER.md`.
- Added source reconciliation, architecture, feature status, roadmap, and original-document indexing.
- Separated conversation-origin material from historical agentic instructions.
- Catalogued assistant-generated and user-provided source archives; binary archives still need to be mirrored into GitHub.
- No application implementation changes were made.
- No full browser regression tests were run.


## 2026-12-06 — Persistent component library and testing package

- Removed the Signal Lanes seeded lane-and-jitter generator; retained Uniform Matrix and the seven-engine Nexus Hybrid composition.
- Added IndexedDB schema v4 with persistent-storage request, stable component records, contact pads, vector footprints, revision snapshots, recycle bin and recoverable history entries.
- Added portable `.sfdlib.json` file creation/connection, auto-write and focus-time merge, JSON import/export, conflict snapshots and explicit Keep Local / Keep Remote resolution.
- Restricted online library exports to explicitly public components and linked vector data; added startup/online-event sync against a configurable API endpoint.
- Rebuilt the Gallery component authoring and recovery views, wired PNG placement and contact-pad rendering/snapping into Board Studio, and added WebWorker missing-reference checks.
- Added shared contact-pad/manual-path overlap rules and a manual `Package Testing Build` workflow with seven-day default artifact retention.
- Isolated engine and collision tests, syntax checks and worker-state simulation passed; real browser, file-permission and hosted-server testing remain outstanding.

- Component snapping refined to align contact pad to contact pad (not component centre); recycled gallery entries are no longer draggable into a board.

- Hardened online merge so only explicitly public assets/components and their linked vector records are imported; private project/settings/history stores and orphaned records are ignored. Fixed public sync acknowledgement scope and retained unique conflict snapshots.
