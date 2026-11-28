(function (root) {
  "use strict";

  const FRAGMENTS = ["tools", "stage", "export-dialog"];

  // Eight compass headings in angular order: E, SE, S, SW, W, NW, N, NE.
  const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

  function $(id) {
    return document.getElementById(id);
  }

  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  function mount(opts) {
    const SFD = root.SFD;
    SFD.setTitle("Line Generator");
    const main = $("sfd-main");
    main.innerHTML =
      '<div class="workbench two" id="workbench"><div class="mob-tabs"><button type="button" class="tab" data-tab="stage">Board</button><button type="button" class="tab" data-tab="tools">Tools</button></div><aside id="slot-tools" class="tools"></aside><section id="slot-stage" class="stage"></section></div><div id="slot-overlay"></div>';
    const slots = { tools: $("slot-tools"), stage: $("slot-stage"), side: $("slot-side"), overlay: $("slot-overlay") };
    const state = {
      appId: opts.id,
      workRes: window.matchMedia && window.matchMedia("(max-width: 800px)").matches ? 384 : 512,
      exportRes: 1024,
      density: 16,
      width: 2.5,
      spacingMode: "random",
      distance: 28,
      wrap: true,
      thinning: false,
      types: { trunk: "keep", join: "keep", cojoin: "keep", shape: "keep" },
      sides: { top: 1, right: 1, bottom: 1, left: 1 },
      colors: { a: "#e08a3c", b: "#7d8b9a", bg: "#0c0d10" },
      contour: "random",
      seed: 7,
      showTile: false,
    };
    return SFD.injectChrome().then(function () {
      return SFD.bootWorkers();
    }).then(function () {
      return SFD.loadFragments(opts.id, FRAGMENTS);
    }).then(function (frags) {
      SFD.applyFragments(frags, slots);
      bind(state);
      draw(state);
      document.querySelectorAll("[data-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const bench = $("workbench");
          bench.classList.remove("show-tools", "show-side");
          if (btn.dataset.tab === "tools") bench.classList.add("show-tools");
          if (btn.dataset.tab === "side") bench.classList.add("show-side");
        });
      });
    }).catch(function (err) {
      SFD.toast(err.message || "Line generator failed");
    });
  }

  function bind(state) {
    function range(id, key, nest) {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", function () {
        const v = Number(el.value);
        if (nest) state[nest][key] = v;
        else state[key] = v;
        const out = document.querySelector('[data-for="' + id + '"]');
        if (out) out.textContent = String(v);
        draw(state);
      });
    }
    range("line-density", "density");
    range("line-width", "width");
    range("line-distance", "distance");
    range("side-top", "top", "sides");
    range("side-right", "right", "sides");
    range("side-bottom", "bottom", "sides");
    range("side-left", "left", "sides");
    range("line-seed", "seed");
    range("line-export-res", "exportRes");
    const mode = $("spacing-mode");
    if (mode) mode.addEventListener("change", function () { state.spacingMode = mode.value; draw(state); });
    const wrap = $("toggle-wrap");
    if (wrap) wrap.addEventListener("change", function () { state.wrap = wrap.checked; draw(state); });
    const thin = $("toggle-thin");
    if (thin) thin.addEventListener("change", function () { state.thinning = thin.checked; draw(state); });
    ["trunk", "join", "cojoin", "shape"].forEach(function (type) {
      const el = $("type-" + type);
      if (!el) return;
      el.addEventListener("change", function () {
        state.types[type] = el.checked ? "keep" : "scrap";
        draw(state);
      });
    });
    const ct = $("contour");
    if (ct) ct.addEventListener("change", function () { state.contour = ct.value; draw(state); });
    const rc = $("btn-colours");
    if (rc) rc.addEventListener("click", function () {
      const pal = randomPalette();
      Object.keys(pal).forEach(function (key) {
        state.colors[key] = pal[key];
        const c = $("color-" + key), h = $("hex-" + key);
        if (c) c.value = pal[key];
        if (h) h.value = pal[key];
      });
      draw(state);
    });
    ["a", "b", "bg"].forEach(function (key) {
      const color = $("color-" + key);
      const hex = $("hex-" + key);
      if (!color) return;
      color.addEventListener("input", function () {
        state.colors[key] = color.value;
        if (hex) hex.value = color.value;
        draw(state);
      });
      if (hex) hex.addEventListener("change", function () {
        const next = root.SFD.normHex(hex.value);
        if (!next) { hex.value = state.colors[key]; return; }
        state.colors[key] = next;
        color.value = next;
        draw(state);
      });
    });
    const tile = $("btn-tile");
    if (tile) tile.addEventListener("click", function () {
      state.showTile = !state.showTile;
      const wrapEl = $("tile-wrap");
      if (wrapEl) wrapEl.classList.toggle("show", state.showTile);
      draw(state);
    });
    const regen = $("btn-generate");
    if (regen) regen.addEventListener("click", function () { draw(state); });
    const png = $("btn-line-png");
    if (png) png.addEventListener("click", function () {
      const canvas = renderCanvas(state, state.exportRes);
      canvas.toBlob(function (blob) {
        root.SFD.downloadBlob(blob, "line-generator.png");
      }, "image/png");
    });
    const open = $("btn-export");
    if (open) open.addEventListener("click", function () {
      const dlg = $("export-dialog");
      if (dlg) dlg.classList.add("open");
    });
    const close = $("btn-export-close");
    if (close) close.addEventListener("click", function () {
      $("export-dialog").classList.remove("open");
    });
  }

  function draw(state) {
    const canvas = $("board");
    if (!canvas) return;
    const src = renderCanvas(state, state.workRes);
    canvas.width = state.workRes;
    canvas.height = state.workRes;
    canvas.getContext("2d").drawImage(src, 0, 0);
    const tile = $("tile-preview");
    if (tile && state.showTile) {
      tile.width = state.workRes * 2;
      tile.height = state.workRes * 2;
      const ctx = tile.getContext("2d");
      ctx.drawImage(src, 0, 0);
      ctx.drawImage(src, state.workRes, 0);
      ctx.drawImage(src, 0, state.workRes);
      ctx.drawImage(src, state.workRes, state.workRes);
    }
    const note = $("status-readout");
    if (note) note.textContent = state.spacingMode + (state.wrap ? " · wrap" : " · clipped") + " · seed " + state.seed;
  }

  function renderCanvas(state, res) {
    const canvas = document.createElement("canvas");
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = state.colors.bg || "#0c0d10";
    ctx.fillRect(0, 0, res, res);
    const scale = res / 512;
    const field = generate(state, res, scale);
    // Conduits never get wider than the channel they run in.
    const lineWidth = Math.min(state.width * scale, field.pitch * 0.7);
    const corner = field.pitch * 0.35;
    if (state.types.trunk !== "scrap") {
      field.lines.forEach(function (runs, index) {
        ctx.strokeStyle = index % 2 === 0 ? state.colors.a : state.colors.b;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        runs.forEach(function (run) {
          strokeRun(ctx, run, corner);
        });
      });
    }
    if (!state.thinning && state.types.shape !== "scrap") {
      field.shapes.forEach(function (shape, index) {
        ctx.fillStyle = index % 2 === 0 ? state.colors.a : state.colors.b;
        traceShape(ctx, shape);
        ctx.fill();
      });
    } else if (state.types.shape !== "scrap") {
      field.shapes.forEach(function (shape, index) {
        ctx.strokeStyle = index % 2 === 0 ? state.colors.a : state.colors.b;
        ctx.lineWidth = Math.max(1, lineWidth * 0.65);
        traceShape(ctx, shape);
        ctx.stroke();
      });
    }
    if (state.types.join !== "scrap") {
      field.joins.forEach(function (pt, index) {
        ctx.fillStyle = index % 2 === 0 ? state.colors.b : state.colors.a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, lineWidth * 0.9), 0, Math.PI * 2);
        ctx.fill();
      });
    }
    if (state.types.cojoin !== "scrap") {
      field.cojoins.forEach(function (seg) {
        ctx.strokeStyle = state.colors.a;
        ctx.lineWidth = Math.max(1, lineWidth * 0.8);
        ctx.beginPath();
        ctx.moveTo(seg.a.x, seg.a.y);
        ctx.lineTo(seg.b.x, seg.b.y);
        ctx.stroke();
      });
    }
    return canvas;
  }

  // Strokes a polyline with each interior corner replaced by a quadratic curve of radius r.
  function strokeRun(ctx, run, r) {
    if (run.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(run[0].x, run[0].y);
    for (let i = 1; i < run.length - 1; i++) {
      const a = run[i - 1], b = run[i], c = run[i + 1];
      const d1 = Math.hypot(a.x - b.x, a.y - b.y);
      const d2 = Math.hypot(c.x - b.x, c.y - b.y);
      if (d1 < 1e-6 || d2 < 1e-6) {
        ctx.lineTo(b.x, b.y);
        continue;
      }
      const rr = Math.min(r, d1 / 2, d2 / 2);
      ctx.lineTo(b.x + (a.x - b.x) / d1 * rr, b.y + (a.y - b.y) / d1 * rr);
      ctx.quadraticCurveTo(b.x, b.y, b.x + (c.x - b.x) / d2 * rr, b.y + (c.y - b.y) / d2 * rr);
    }
    const last = run[run.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  // Random palette: a dark background, two contrasting accents from different hues.
  function randomPalette() {
    const hue = Math.random() * 360;
    const hsl = function (h, sa, l) {
      h = ((h % 360) + 360) % 360 / 360;
      const q = l < 0.5 ? l * (1 + sa) : l + sa - l * sa, pp = 2 * l - q;
      const f = function (t) {
        t = (t + 1) % 1;
        if (t < 1 / 6) return pp + (q - pp) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return pp + (q - pp) * (2 / 3 - t) * 6;
        return pp;
      };
      const toHex = function (v) { return Math.round(v * 255).toString(16).padStart(2, "0"); };
      return "#" + toHex(f(h + 1 / 3)) + toHex(f(h)) + toHex(f(h - 1 / 3));
    };
    return {
      a: hsl(hue, 0.75, 0.6),
      b: hsl(hue + 150 + Math.random() * 60, 0.35, 0.6),
      bg: hsl(hue + 200, 0.4, 0.08),
    };
  }

  function traceShape(ctx, shape) {
    ctx.beginPath();
    if (shape.kind === "diamond") {
      ctx.moveTo(shape.x, shape.y - shape.r);
      ctx.lineTo(shape.x + shape.r, shape.y);
      ctx.lineTo(shape.x, shape.y + shape.r);
      ctx.lineTo(shape.x - shape.r, shape.y);
      ctx.closePath();
    } else if (shape.kind === "notch") {
      ctx.moveTo(shape.x - shape.r, shape.y - shape.r * 0.4);
      ctx.lineTo(shape.x + shape.r, shape.y - shape.r * 0.4);
      ctx.lineTo(shape.x, shape.y + shape.r);
      ctx.closePath();
    } else {
      ctx.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2);
    }
  }

  function generate(state, res, scale) {
    const rng = root.SFDGeo.mulberry32(state.seed >>> 0);
    if (state.spacingMode === "uniform") return uniformField(state, res, scale, rng);
    return routedField(state, res, scale, rng);
  }

  /* ---------- randomised: grid-routed conduits ---------- */

  // Conduits run on a square grid of channels. Each step is 0, 45 or 90 degrees,
  // tracks never share a node, and diagonals never cross inside a cell.
  // The grid divides the tile exactly, so a track leaving one edge re-enters the opposite edge.
  function routedField(state, res, scale, rng) {
    const pitch = Math.max(6, state.distance * scale);
    const N = Math.max(3, Math.round(res / pitch));
    const p = res / N;
    const wrap = !!state.wrap;
    const owner = new Map();
    const diagCells = new Map();
    const tracks = [];
    const branchAt = [];

    const keyOf = function (i, j) { return wrap ? mod(i, N) + "," + mod(j, N) : i + "," + j; };
    const inside = function (i, j) { return wrap || (i >= 0 && j >= 0 && i < N && j < N); };
    const pix = function (n) { return { x: (n.i + 0.5) * p, y: (n.j + 0.5) * p }; };
    const tileOff = function (n) {
      return { x: Math.floor(n.i / N) * res, y: Math.floor(n.j / N) * res };
    };
    const localOf = function (n) {
      const q = pix(n), o = tileOff(n);
      return { x: q.x - o.x, y: q.y - o.y };
    };

    // Options in the order a conduit prefers them: straight, 90 degree, then 45 degree.
    function options(k) {
      const r = rng();
      let first = 0;
      if (r >= 0.55 && r < 0.9) first = rng() < 0.5 ? 2 : -2;
      else if (r >= 0.9) first = rng() < 0.5 ? 1 : -1;
      const list = [first, 0, 2, -2, 1, -1];
      const seen = [];
      list.forEach(function (d) {
        const idx = mod(k + d, 8);
        if (seen.indexOf(idx) < 0) seen.push(idx);
      });
      return seen;
    }

    // Walks one track from a start node already owned by trackId.
    function grow(trackId, si, sj, startDir, maxSteps) {
      const path = [{ i: si, j: sj }];
      let i = si, j = sj, k = startDir;
      for (let s = 0; s < maxSteps; s++) {
        let moved = false;
        const opts = options(k);
        for (let o = 0; o < opts.length && !moved; o++) {
          const idx = opts[o];
          const dx = DIRS8[idx][0], dy = DIRS8[idx][1];
          const ni = i + dx, nj = j + dy;
          if (!inside(ni, nj)) continue;
          if (owner.has(keyOf(ni, nj))) continue;
          if (dx && dy) {
            const cell = keyOf(Math.min(i, ni), Math.min(j, nj));
            const orient = dx === dy ? 1 : 2;
            if (diagCells.has(cell) && diagCells.get(cell) !== orient) continue;
            diagCells.set(cell, orient);
          }
          owner.set(keyOf(ni, nj), trackId);
          path.push({ i: ni, j: nj });
          i = ni; j = nj; k = idx;
          moved = true;
        }
        if (!moved) break;
      }
      return path;
    }

    // Splits a track at tile edges so each run stays inside one tile (for seamless tiling).
    function trackRuns(path) {
      const runs = [];
      const off = { x: Math.floor(path[0].i / N) * res, y: Math.floor(path[0].j / N) * res };
      let cur = [{ x: pix(path[0]).x - off.x, y: pix(path[0]).y - off.y }];
      runs.push(cur);
      for (let k = 1; k < path.length; k++) {
        const a = path[k - 1], b = path[k];
        const pa = pix(a), pb = pix(b);
        const events = [];
        const ax = Math.floor(a.i / N), bx = Math.floor(b.i / N);
        const ay = Math.floor(a.j / N), by = Math.floor(b.j / N);
        if (ax !== bx) events.push({ t: (Math.max(a.i, b.i) * p - pa.x) / (pb.x - pa.x), axis: "x", dt: bx - ax });
        if (ay !== by) events.push({ t: (Math.max(a.j, b.j) * p - pa.y) / (pb.y - pa.y), axis: "y", dt: by - ay });
        events.sort(function (u, v) { return u.t - v.t; });
        events.forEach(function (ev) {
          const qx = pa.x + (pb.x - pa.x) * ev.t;
          const qy = pa.y + (pb.y - pa.y) * ev.t;
          cur.push({ x: qx - off.x, y: qy - off.y });
          if (ev.axis === "x") off.x += ev.dt * res;
          else off.y += ev.dt * res;
          cur = [{ x: qx - off.x, y: qy - off.y }];
          runs.push(cur);
        });
        cur.push({ x: pb.x - off.x, y: pb.y - off.y });
      }
      return runs.filter(function (run) { return run.length > 1; });
    }

    // Randomised contours: each conduit is drawn in pieces of 2 to 4 segments.
    // Neighbouring pieces stop short of each other, leaving a small gap at the joint.
    function chunkRuns(runs, rng2, pitch, size) {
      const out = [];
      const gap = pitch * 0.16;
      const onEdge = function (q) {
        return q.x < 0.01 || q.y < 0.01 || q.x > size - 0.01 || q.y > size - 0.01;
      };
      const trim = function (from, to) {
        if (onEdge(from)) return { x: from.x, y: from.y };
        const d = Math.hypot(to.x - from.x, to.y - from.y);
        if (d <= gap * 2) return { x: from.x, y: from.y };
        return { x: from.x + (to.x - from.x) / d * gap, y: from.y + (to.y - from.y) / d * gap };
      };
      runs.forEach(function (run) {
        let i = 0;
        while (i < run.length - 1) {
          let len = 2 + Math.floor(rng2() * 3);
          const left = run.length - 1 - i;
          if (left - len < 2) len = left; // fold a short tail into this piece
          const piece = run.slice(i, Math.min(run.length, i + len + 1));
          i += len;
          if (piece.length < 2) continue;
          const last = piece.length - 1;
          const first = trim(piece[0], piece[1]);
          const end = trim(piece[last], piece[last - 1]);
          const shaped = piece.slice();
          shaped[0] = first;
          shaped[last] = end;
          out.push(shaped);
        }
      });
      return out;
    }

    const sideW = [state.sides.top, state.sides.right, state.sides.bottom, state.sides.left];
    const maxLen = Math.max(4, Math.round(N * 1.6));
    const target = Math.max(1, Math.round(state.density));

    for (let t = 0; t < target; t++) {
      let si = 0, sj = 0, tries = 0;
      do {
        if (rng() < 0.25) {
          si = Math.floor(rng() * N);
          sj = Math.floor(rng() * N);
        } else {
          const side = pickSide(sideW, rng);
          const along = Math.floor(rng() * N);
          if (side === 0) { si = along; sj = 0; }
          else if (side === 1) { si = N - 1; sj = along; }
          else if (side === 2) { si = along; sj = N - 1; }
          else { si = 0; sj = along; }
        }
        tries++;
      } while (owner.has(keyOf(si, sj)) && tries < 8);
      if (owner.has(keyOf(si, sj))) continue;
      const id = tracks.length;
      owner.set(keyOf(si, sj), id);
      const path = grow(id, si, sj, Math.floor(rng() * 8), 3 + Math.floor(rng() * maxLen));
      tracks.push({ id: id, path: path });
    }

    // Branches grow from the middle of existing conduits and become junctions.
    const branches = Math.round(target * 0.35);
    for (let b = 0; b < branches && tracks.length; b++) {
      const parent = tracks[Math.floor(rng() * tracks.length)];
      if (parent.path.length < 3) continue;
      const at = parent.path[1 + Math.floor(rng() * (parent.path.length - 2))];
      const id = tracks.length;
      const path = grow(id, at.i, at.j, Math.floor(rng() * 8), 2 + Math.floor(rng() * N * 0.6));
      if (path.length < 2) continue;
      tracks.push({ id: id, path: path });
      branchAt.push(at);
    }

    // Pads at track ends, vias at some corners.
    const shapes = [];
    const padR = Math.max(4, state.width * scale * 2.2);
    const lines = tracks.map(function (track) {
      let runs = trackRuns(track.path);
      if (state.contour !== "solid") runs = chunkRuns(runs, rng, p, res);
      if (rng() < 0.7) {
        const last = track.path[track.path.length - 1];
        const q = localOf(last);
        shapes.push({ kind: "circle", x: q.x, y: q.y, r: padR });
      }
      for (let k = 1; k < track.path.length - 1; k++) {
        if (rng() < 0.04) {
          const q = localOf(track.path[k]);
          shapes.push({ kind: rng() < 0.5 ? "diamond" : "circle", x: q.x, y: q.y, r: padR * 0.7 });
        }
      }
      return runs;
    });

    // Co-joins: short bridges between adjacent nodes that belong to different conduits.
    const cojoins = [];
    const seenPairs = new Set();
    tracks.forEach(function (track) {
      track.path.forEach(function (n) {
        [[1, 0], [0, 1]].forEach(function (d) {
          if (cojoins.length >= 60) return;
          const m = { i: n.i + d[0], j: n.j + d[1] };
          const idA = owner.get(keyOf(n.i, n.j));
          const idB = owner.get(keyOf(m.i, m.j));
          if (idB === undefined || idA === idB || rng() > 0.12) return;
          const a = mod(n.i, N), b = mod(m.i, N);
          if (Math.abs(a - b) > 1) return;
          const pk = keyOf(n.i, n.j) + "|" + keyOf(m.i, m.j);
          if (seenPairs.has(pk)) return;
          seenPairs.add(pk);
          cojoins.push({
            a: { x: (mod(n.i, N) + 0.5) * p, y: (mod(n.j, N) + 0.5) * p },
            b: { x: (mod(m.i, N) + 0.5) * p, y: (mod(m.j, N) + 0.5) * p },
          });
        });
      });
    });

    return {
      lines: lines,
      joins: branchAt.map(localOf),
      shapes: shapes,
      cojoins: cojoins,
      pitch: p,
    };
  }

  /* ---------- uniform: straight parallel bus lines ---------- */

  function uniformField(state, res, scale, rng) {
    const distance = Math.max(6, state.distance * scale);
    const cols = Math.max(2, Math.round(res / distance));
    const rows = Math.max(2, Math.round((res / distance) * (state.density / 16)));
    const gapX = res / cols;
    const gapY = res / rows;
    const lines = [];
    const joins = [];
    const shapes = [];
    for (let i = 0; i < rows; i++) {
      const y = gapY * (i + 0.5);
      if (rng() > (edgeWeight(state, "left") + edgeWeight(state, "right")) / 2) continue;
      lines.push([[{ x: 0, y: y }, { x: res, y: y }]]);
      if (state.types.shape !== "scrap" && i % 2 === 0) {
        shapes.push({ kind: i % 4 === 0 ? "diamond" : "circle", x: gapX, y: y, r: Math.min(gapY, gapX) * 0.22 });
      }
    }
    for (let i = 0; i < cols; i++) {
      const x = gapX * (i + 0.5);
      if (rng() > (edgeWeight(state, "top") + edgeWeight(state, "bottom")) / 2) continue;
      lines.push([[{ x: x, y: 0 }, { x: x, y: res }]]);
      joins.push({ x: x, y: gapY * 0.5 });
    }
    return { lines: lines, joins: joins, shapes: shapes, cojoins: [], pitch: Math.min(gapX, gapY) };
  }

  function edgeWeight(state, side) {
    return Math.max(0, Math.min(1, state.sides[side]));
  }

  function pickSide(weights, rng) {
    const sum = weights.reduce(function (a, b) { return a + Math.max(0, b); }, 0) || 1;
    let t = rng() * sum;
    for (let i = 0; i < weights.length; i++) {
      t -= Math.max(0, weights[i]);
      if (t <= 0) return i;
    }
    return 0;
  }

  root.SFDLine = { mount: mount, generate: generate, renderCanvas: renderCanvas };
})(typeof globalThis !== "undefined" ? globalThis : this);
