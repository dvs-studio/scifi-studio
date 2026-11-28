# Sci-fi Designer API

One line per function or message. `name(args) -> return | purpose`.

## shared/shared.js

- `rootUrl(path) -> | rootUrl`
- `parseFragment(name, raw) -> | parseFragment`
- `toast(message) -> | toast`
- `setTitle(text) -> | setTitle`
- `injectChrome() -> | injectChrome`
- `goHome() -> | goHome`
- `typingTarget(el) -> | typingTarget`
- `bindGlobalKeys() -> | bindGlobalKeys`
- `startWorker(url) -> | startWorker`
- `onWorkerMessage(ev) -> | onWorkerMessage`
- `bootWorkers() -> | bootWorkers`
- `fallbackApps() -> | fallbackApps`
- `scanApps() -> | scanApps`
- `fragmentsFromTemplates(app, names) -> | fragmentsFromTemplates`
- `fragmentsFromBundle(app, names) -> | fragmentsFromBundle`
- `loadFragments(app, names) -> | loadFragments`
- `applyFragments(list, slots) -> | applyFragments`
- `renderGallery(apps) -> | renderGallery`
- `escapeHtml(value) -> | escapeHtml`
- `openApp(app) -> | openApp`
- `injectAppHtml(html) -> | injectAppHtml`
- `mountGallery() -> | mountGallery`
- `createHistory() -> | createHistory`
- `downloadBlob(blob, filename) -> | downloadBlob`
- `normHex(value) -> | normHex`
- `message:ready -> | worker or main-thread message`
- `message:error -> | worker or main-thread message`
- `message:apps -> | worker or main-thread message`
- `message:error -> | worker or main-thread message`

## shared/geometry.js

- `mulberry32(seed) -> | mulberry32`
- `rng() -> | rng`
- `wrap(v, n) -> | wrap`
- `toroidalDist(ax, ay, bx, by, w, h, seamless) -> | toroidalDist`
- `overlaps(x, y, r, placed, w, h, seamless) -> | overlaps`
- `cross(p, q, r) -> | cross`
- `segmentsIntersect(a, b, c, d) -> | segmentsIntersect`
- `blockedByCut(origin, x, y, cuts, w, h, seamless) -> | blockedByCut`
- `pointInShape(x, y, hole) -> | pointInShape`
- `sign(a, b, c) -> | sign`
- `shapeFullyInside(hole, insideFn, samples) -> | shapeFullyInside`
- `samplePlacements(opts) -> | samplePlacements`
- `chamferDistance(mask, w, h, algo) -> | chamferDistance`
- `relax(x, y, nx, ny, cost) -> | relax`
- `distanceToBytes(dist, strength) -> | distanceToBytes`
- `roundedRectMask(w, h, inset, radius) -> | roundedRectMask`
- `solidMask(w, h) -> | solidMask`

## shared/mpcb.js

- `crc32(data) -> | crc32`
- `concat(parts) -> | concat`
- `dosStamp(date) -> | dosStamp`
- `asBytes(data) -> | asBytes`
- `zipStore(files, date) -> | zipStore`
- `unzipStore(input) -> | unzipStore`
- `hexToRgb(hex) -> | hexToRgb`
- `kd(hex) -> | kd`
- `buildMtl(colors) -> | buildMtl`
- `buildObj(objects) -> | buildObj`
- `num(n) -> | num`
- `toMesh(px, py, w, h) -> | toMesh`
- `pushCell(part, x0, y0, x1, y1, w, h) -> | pushCell`
- `boardFromMask(mask, w, h, pitch) -> | boardFromMask`
- `ribbonFromPoints(name, points, width, w, h, gap) -> | ribbonFromPoints`
- `ringPart(name, hole, w, h, segments) -> | ringPart`
- `perimeter(hole, ang, radius) -> | perimeter`
- `quadAt(name, x, y, size, w, h) -> | quadAt`
- `u8ToB64(u8) -> | u8ToB64`
- `b64ToU8(b64) -> | b64ToU8`
- `packMpcb(parts) -> | packMpcb`
- `unpackMpcb(input) -> | unpackMpcb`

## shared/pcb-engine.js

- `geo() -> | geo`
- `mpcb() -> | mpcb`
- `uid() -> | uid`
- `defaultState(opts) -> | defaultState`
- `mount(opts) -> | mount`
- `loadLibrary(state) -> | loadLibrary`
- `libById(boot, id) -> | libById`
- `resizeCanvas(state) -> | resizeCanvas`
- `maskAt(state, x, y) -> | maskAt`
- `recomputeMask(state) -> | recomputeMask`
- `setWorkRes(state, next) -> | setWorkRes`
- `scaleMask(src, prev, next) -> | scaleMask`
- `snapValue(state, v) -> | snapValue`
- `snapshot(boot) -> | snapshot`
- `applySnap(boot, raw) -> | applySnap`
- `undo(boot) -> | undo`
- `redo(boot) -> | redo`
- `mini(s) -> | mini`
- `bindTabs() -> | bindTabs`
- `bindAll(boot) -> | bindAll`
- `on(id, ev, fn) -> | on`
- `bindRange(id, fn, immediateSnap) -> | bindRange`
- `bindCheck(id, fn) -> | bindCheck`
- `syncControls(s) -> | syncControls`
- `setVal(id, value) -> | setVal`
- `setCheck(id, on) -> | setCheck`
- `openDialog(id) -> | openDialog`
- `closeDialog(id) -> | closeDialog`
- `buildLibraryGrid(boot) -> | buildLibraryGrid`
- `drawLibPreview(boot) -> | drawLibPreview`
- `scatterComponents(boot) -> | scatterComponents`
- `baseSample(s, radius) -> | baseSample`
- `placeable(s, x, y) -> | placeable`
- `scatterHoles(boot) -> | scatterHoles`
- `scatterText(boot) -> | scatterText`
- `addComponent(boot, x, y) -> | addComponent`
- `holeContained(s, hole) -> | holeContained`
- `holeHits(hole, x, y) -> | holeHits`
- `svgHits(hole, x, y) -> | svgHits`
- `cutSegments(s) -> | cutSegments`
- `samplePath(path, steps) -> | samplePath`
- `cubic(p0, p1, p2, p3, t) -> | cubic`
- `status(text) -> | status`
- `canvasPos(ev, canvas) -> | canvasPos`
- `pointerDown(boot, ev) -> | pointerDown`
- `pointerMove(boot, ev) -> | pointerMove`
- `pointerUp(boot) -> | pointerUp`
- `byId(list, id) -> | byId`
- `hitTest(boot, pos) -> | hitTest`
- `hitPen(s, pos) -> | hitPen`
- `penDown(boot, pos) -> | penDown`
- `penMove(boot, pos) -> | penMove`
- `movePoint(s, drag, pos) -> | movePoint`
- `deleteSelection(boot) -> | deleteSelection`
- `insertPenPoint(boot) -> | insertPenPoint`
- `convertPenPoint(boot) -> | convertPenPoint`
- `showSelection(boot) -> | showSelection`
- `selectedComp(boot) -> | selectedComp`
- `bindLive(id, fn) -> | bindLive`
- `refreshLayers(boot) -> | refreshLayers`
- `render(boot) -> | render`
- `paint(ctx, state, res, editor) -> | paint`
- `paintMode(state, res, mode) -> | paintMode`
- `boardCanvas(state) -> | boardCanvas`
- `withWrap(ctx, seamless, w, fn) -> | withWrap`
- `drawTraces(ctx, state, role) -> | drawTraces`
- `strokePath(ctx, path, color) -> | strokePath`
- `drawPads(ctx, state) -> | drawPads`
- `drawComponents(ctx, state) -> | drawComponents`
- `drawLabels(ctx, state) -> | drawLabels`
- `punch(ctx, state) -> | punch`
- `traceVector(ctx, hole) -> | traceVector`
- `roundedPath(ctx, x, y, w, h, r) -> | roundedPath`
- `polygon(ctx, x, y, radius, sides, rot) -> | polygon`
- `drawGrid(ctx, state) -> | drawGrid`
- `drawFlock(ctx, state) -> | drawFlock`
- `drawPenChrome(ctx, state) -> | drawPenChrome`
- `drawSymbol(ctx, id, size, colors, outline) -> | drawSymbol`
- `importImage(boot, file) -> | importImage`
- `exportPng(boot, mode) -> | exportPng`
- `rasterSolid(state, res) -> | rasterSolid`
- `occupiedCut(state, x, y) -> | occupiedCut`
- `exportDisplacement(boot) -> | exportDisplacement`
- `buildManifest(state) -> | buildManifest`
- `round4(n) -> | round4`
- `buildMesh(state, res) -> | buildMesh`
- `exportMpcb(boot) -> | exportMpcb`
- `canvasPngBytes(canvas) -> | canvasPngBytes`
- `importMpcb(boot, file) -> | importMpcb`

## shared/line-engine.js

- `mount(opts) -> | mount`
- `bind(state) -> | bind`
- `range(id, key, nest) -> | range`
- `draw(state) -> | draw`
- `renderCanvas(state, res) -> | renderCanvas`
- `traceShape(ctx, shape) -> | traceShape`
- `generate(state, res, scale) -> | generate`
- `edgeWeight(state, side) -> | edgeWeight`
- `pickSide(weights, rng) -> | pickSide`
- `borderHit(x, y, nx, ny, res) -> | borderHit`

## workers/directory-worker.js

- `readMeta(html, name) -> | readMeta`
- `scan() -> | scan`
- `message:ping -> | worker or main-thread message`
- `message:scan -> | worker or main-thread message`

## workers/component-worker.js

- `parseFragment(name, raw) -> | parseFragment`
- `load(msg) -> | load`
- `message:ping -> | worker or main-thread message`
- `message:load -> | worker or main-thread message`

## build.js

- `read(rel) -> | read`
- `meta(html, name) -> | meta`
- `parseFragment(name, raw) -> | parseFragment`
- `scanApps() -> | scanApps`
- `pngChunk(type, data) -> | pngChunk`
- `encodePng(w, h, rgba) -> | encodePng`
- `iconRgba(id) -> | iconRgba`
- `px(x, y, r, g, b, a = 255) -> | px`
- `disc(cx, cy, rad, col) -> | disc`
- `writeIcons() -> | writeIcons`
- `collectFragments(appId) -> | collectFragments`
- `templateBlock(appId, fragments) -> | templateBlock`
- `injectTemplates(rel, block) -> | injectTemplates`
- `walkFiles(dir, base, out) -> | walkFiles`

## Public surfaces

- `SFD.mountGallery() -> Promise | boot header, workers, and the index gallery`
- `SFD.mountApp({id, engine, seamless, baseShape, lockSeamless, lockBase, pngOnly}) -> Promise | open an app engine`
- `SFD.openApp(app) -> Promise | fetch an app index and inject its body`
- `SFD.loadFragments(app, names) -> Promise<fragments> | worker fetch or template fallback`
- `SFD.applyFragments(list, slots) -> | inject html, css, and js into slots`
- `SFD.createHistory() -> {push, undo, redo} | placement undo stack`
- `SFD.downloadBlob(blob, filename) -> | save a file`
- `SFD.normHex(value) -> string|null | normalise a colour to #rrggbb`
- `SFDPcb.mount(opts) -> Promise | PCB Placement and Texture Mode`
- `SFDLine.mount(opts) -> Promise | Line Generator`
- `MPCB.packMpcb({manifest, obj, mtl, texture, thumbnail}) -> Blob | zip .mpcb v1.0`
- `MPCB.unpackMpcb(buffer|blob) -> Promise<pack> | read .mpcb back`
- `keydown:Shift+A -> | open Add Component`
- `keydown:Home -> | return to the gallery`
- `keydown:Ctrl+Z -> | undo`
- `keydown:Ctrl+Y -> | redo`
- `keydown:Ctrl+Shift+Z -> | redo`
- `keydown:Delete -> | delete the selection`

