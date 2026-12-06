# Component Library Storage and Synchronisation Protocol

**Schema:** 4  
**Portable file:** `sci-fi-designer-library.sfdlib.json`  
**Local authority:** IndexedDB database `sfd-studio-library`

## 1. Storage layers

- IndexedDB is the browser's working source of truth. It stores artwork assets, component records, normalized contact pads, vector footprints, projects, settings, revisions, historical snapshots, conflict records and a synchronisation queue.
- The application requests persistent browser storage through `navigator.storage.persist()` where supported. There is no time-to-live or automatic expiry logic. Browser/site-data clearing, storage pressure and user actions can still remove browser storage; persistent storage is not a guarantee of eternal retention.
- The portable JSON library file is an explicit user-selected file. On browsers with the File System Access API, users can create/connect it in the project folder or a subfolder. Mutations schedule an automatic write. When the application regains focus, it rereads the file and merges external edits.
- When direct file access is unavailable, the Gallery's JSON export/import is the portability and backup path. Users must explicitly keep backups somewhere safe.

The file handle is stored in IndexedDB as a browser permission-bearing handle. Permission may need to be granted again. The application cannot silently write arbitrary files or choose a folder without the user's action.

## 2. Store responsibilities

| Store | Contents |
|---|---|
| `assets` | PNG data, dimensions, file identity, visibility, description, intended use and category |
| `components` | Component identity and community publication metadata |
| `contactPads` | Normalized image-relative connection markers, path ID, shape, connection style and merge group |
| `footprints` | Physical dimensions and editable vector geometry/labels |
| `projects` | Board project snapshots and component instances |
| `tags` | Reusable library tags |
| `settings` | Application settings and per-project missing-reference reports |
| `revisions` | Before-edit snapshots for recoverable records |
| `history` | Recoverable permanent-removal snapshots, including artwork icon and related pads/footprints |
| `syncQueue` | Local changes waiting for a file or server synchronisation |
| `conflicts` | Local and remote record snapshots that need an explicit choice |
| `fileBindings` | The connected portable file handle and metadata |

Records use stable string IDs, `createdAt`, `updatedAt`, `revision` and `syncStatus` fields where appropriate. Older databases are upgraded by creating any missing stores; existing records are retained.

## 3. Component coordinate rules

Contact-pad positions are normalized to the source PNG: `x` and `y` each range from 0 to 1. The board component instance transforms the artwork and its pads together when moved, resized or rotated. New or moved components align the closest source contact pad to a target component pad; bus/point placement snaps directly to the target pin. Contact pads in the same `assetId + pathId` cannot overlap. The explicit exception is a pair or group using `connectionStyle: "merged-square"` and the same non-empty `mergeGroupId`.

The first footprint editor stores rectangle/square vector primitives in physical units (millimetres), with independent shape origin and label coordinates. The vector record remains separate from the PNG asset.

Manual Pen paths are checked for self-crossing and overlap with other manual paths on commit and while moving paths/nodes. A shared connection at a merged-square contact point is the intentional exception. This is a geometric artwork safeguard, not an electrical-net compatibility check.

## 4. Delete, hide and recovery

- Making a component private removes it from the public export but keeps the local asset.
- Moving an asset to the recycle bin marks it deleted, preserves its previous visibility and stores a revision.
- Permanently purging an already recycled asset removes its active asset/component/pad/footprint records and places a recoverable snapshot in `history`, including a thumbnail/icon.
- A project instance keeps its stable asset ID. The component worker reports whether that ID is active, recycled, in history, truly missing, or a legacy marker with no gallery asset ID.
- Missing/recycled/history instances display a named warning under the board instance and are excluded from normal hit-testing. Recovering the history entry restores the same asset ID so existing project references can resolve again.

## 5. Merge and conflict behaviour

Connected-file imports and JSON library imports use a version-aware merge, rather than blindly replacing every local record. Remote records are compared using revision/timestamp metadata. A newer remote record can update a clean local record. A locally dirty record that differs from its incoming counterpart becomes a conflict record containing both snapshots. The Gallery lets the user choose **Keep local** or **Keep remote**.

This is record-level conflict handling, not a fully field-aware three-way merge. No automatic decision should silently discard a dirty local edit.

## 6. Online public-library API contract

Online sync is an optional client adapter; this repository does **not** contain a hosted library backend.

The configured endpoint must support:

1. `GET <endpoint>` returning JSON with `schemaVersion: 4` and a `stores` object.
2. `POST <endpoint>` accepting a `sfd-studio-public-library` JSON snapshot and returning a successful HTTP status (a JSON response is preferred, but an empty successful response is accepted).

The client merges the returned public records, then posts a full current public snapshot. The payload includes only explicitly public assets/components and their linked contact pads/footprints; private components, projects, local revisions and personal history are not uploaded.

**Important server requirement:** treat POST as an atomic replacement of the current public-library snapshot, or implement equivalent authoritative reconciliation. An append-only server will fail to reflect unpublishing, recycle-bin moves and deletion. The server must also enforce write authorization and validate payload size/schema. Do not expose an unauthenticated write endpoint to a public community. Same-origin cookie/session handling is the safest deployment shape for this current client; cross-origin deployments need correct CORS and credential policy.

The database debounces online sync after user-facing library edits and shares one in-flight request to avoid duplicate calls. It also checks for an endpoint on startup and after the browser emits its `online` event, including while Board Studio is open. Manual Sync remains available. Remote online merges accept only public stores and reject private, deleted, orphaned or unlinked records. Failed sync leaves local records intact. Public/private and conflict states are visible in the Gallery.

## 7. Verification status

The following source-level checks passed in an isolated JavaScript runtime: procedural engine tests (eight choices across three configurations), component pad/path collision tests, syntax compilation of the modified database/gallery/editor/loader/bridge/worker modules, and a simulated worker response for available/recycled/history/missing/legacy states.

Not yet verified in a real browser: IndexedDB v1-to-v4 migration, storage-persistence grants, File System Access API permission persistence, file auto-write/focus merge, online API behaviour and authorization, conflict resolution UI, cross-tab drag/drop, touch interactions, project round-trip and image export.
