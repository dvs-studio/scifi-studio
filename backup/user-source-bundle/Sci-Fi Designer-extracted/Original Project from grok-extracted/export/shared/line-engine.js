(function (root) {
  "use strict";

  const FRAGMENTS = ["tools", "stage", "export-dialog"];

  function $(id) {
    return document.getElementById(id);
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
      colors: { a: "#e08a3c", b: "#7d8b9a" },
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
    ["a", "b"].forEach(function (key) {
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
    ctx.fillStyle = "#0c0d10";
    ctx.fillRect(0, 0, res, res);
    const scale = res / 512;
    const field = generate(state, res, scale);
    if (state.types.trunk !== "scrap") {
      field.lines.forEach(function (line, index) {
        ctx.strokeStyle = index % 2 === 0 ? state.colors.a : state.colors.b;
        ctx.lineWidth = state.width * scale;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        line.forEach(function (run) {
          if (run.length < 2) return;
          ctx.beginPath();
          ctx.moveTo(run[0].x, run[0].y);
          for (let i = 1; i < run.length; i++) ctx.lineTo(run[i].x, run[i].y);
          ctx.stroke();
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
        ctx.lineWidth = Math.max(1, state.width * scale * 0.65);
        traceShape(ctx, shape);
        ctx.stroke();
      });
    }
    if (state.types.join !== "scrap") {
      field.joins.forEach(function (pt, index) {
        ctx.strokeStyle = index % 2 === 0 ? state.colors.b : state.colors.a;
        ctx.lineWidth = Math.max(1, state.width * scale * 0.5);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, state.width * scale), 0, Math.PI * 2);
        if (state.thinning) ctx.stroke();
        else ctx.fill();
      });
    }
    if (state.types.cojoin !== "scrap") {
      field.cojoins.forEach(function (seg) {
        ctx.strokeStyle = state.colors.a;
        ctx.lineWidth = Math.max(1, state.width * scale);
        ctx.beginPath();
        ctx.moveTo(seg.a.x, seg.a.y);
        ctx.lineTo(seg.b.x, seg.b.y);
        ctx.stroke();
      });
    }
    return canvas;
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
    const lines = [];
    const joins = [];
    const shapes = [];
    const distance = Math.max(6, state.distance * scale);
    if (state.spacingMode === "uniform") {
      const cols = Math.max(2, Math.round(res / distance));
      const rows = Math.max(2, Math.round((res / distance) * (state.density / 16)));
      const gapX = res / cols;
      const gapY = res / rows;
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
    } else {
      const weights = [state.sides.top, state.sides.right, state.sides.bottom, state.sides.left];
      for (let n = 0; n < state.density; n++) {
        const side = pickSide(weights, rng);
        let x = rng() * res;
        let y = rng() * res;
        let ang = 0;
        if (side === 0) { y = 0; ang = Math.PI / 2 + (rng() - 0.5); }
        if (side === 1) { x = res - 1; ang = Math.PI + (rng() - 0.5); }
        if (side === 2) { y = res - 1; ang = -Math.PI / 2 + (rng() - 0.5); }
        if (side === 3) { x = 0; ang = 0 + (rng() - 0.5); }
        let current = [];
        const runs = [current];
        const step = Math.max(4, distance * 0.45);
        const limit = Math.round(res * 0.85);
        for (let s = 0; s < limit; s++) {
          current.push({ x: x, y: y });
          if (s % 7 === 6) joins.push({ x: x, y: y });
          if (s % 11 === 10) {
            const kinds = ["circle", "diamond", "notch"];
            shapes.push({ kind: kinds[s % 3], x: x, y: y, r: Math.max(4, state.width * scale * 2.2) });
          }
          ang += (rng() - 0.5) * 0.55;
          const nx = x + Math.cos(ang) * step;
          const ny = y + Math.sin(ang) * step;
          if (nx < 0 || ny < 0 || nx >= res || ny >= res) {
            const hit = borderHit(x, y, nx, ny, res);
            current.push({ x: hit.x, y: hit.y });
            if (!state.wrap) break;
            current = [];
            runs.push(current);
            x = hit.wx;
            y = hit.wy;
            continue;
          }
          x = nx;
          y = ny;
        }
        lines.push(runs.filter(function (item) { return item.length > 1; }));
      }
    }
    const cojoins = [];
    const points = [];
    lines.forEach(function (runs, li) {
      runs.forEach(function (run) {
        if (run[0]) points.push({ p: run[0], i: li });
      });
    });
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        if (points[i].i === points[j].i) continue;
        const d = Math.hypot(points[i].p.x - points[j].p.x, points[i].p.y - points[j].p.y);
        if (d > 0 && d < distance * 0.65) cojoins.push({ a: points[i].p, b: points[j].p });
        if (cojoins.length > 40) break;
      }
    }
    return { lines: lines, joins: joins, shapes: shapes, cojoins: cojoins };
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

  function borderHit(x, y, nx, ny, res) {
    let t = 1;
    let wx = nx;
    let wy = ny;
    if (nx < 0) {
      const tt = (0 - x) / (nx - x);
      if (tt < t) { t = tt; wx = res - 0.01; wy = y + (ny - y) * tt; }
    } else if (nx >= res) {
      const tt = (res - x) / (nx - x);
      if (tt < t) { t = tt; wx = 0.01; wy = y + (ny - y) * tt; }
    }
    if (ny < 0) {
      const tt = (0 - y) / (ny - y);
      if (tt < t) { t = tt; wy = res - 0.01; wx = x + (nx - x) * tt; }
    } else if (ny >= res) {
      const tt = (res - y) / (ny - y);
      if (tt < t) { t = tt; wy = 0.01; wx = x + (nx - x) * tt; }
    }
    return { x: x + (nx - x) * t, y: y + (ny - y) * t, wx: wx, wy: wy };
  }

  root.SFDLine = { mount: mount, generate: generate, renderCanvas: renderCanvas };
})(typeof globalThis !== "undefined" ? globalThis : this);
