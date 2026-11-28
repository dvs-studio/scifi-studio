(function (root) {
  "use strict";

  const FRAGMENTS = ["tools", "stage", "side", "library-dialog", "export-dialog"];
  const COLOR_KEYS = ["board", "trace", "pad", "hole", "text", "silk"];
  const DEFAULT_SVG = "M12 2 L15 9 L22 9 L16.5 14 L18.5 22 L12 17.5 L5.5 22 L7.5 14 L2 9 L9 9 Z";
  let seq = 1;
  let booted = null;

  function geo() {
    return root.SFDGeo;
  }
  function mpcb() {
    return root.MPCB;
  }
  function uid() {
    seq += 1;
    return "p" + seq.toString(36);
  }
  function $(id) {
    return document.getElementById(id);
  }

  function defaultState(opts) {
    const mobile = window.matchMedia && window.matchMedia("(max-width: 800px)").matches;
    const work = mobile ? 384 : 512;
    const baseShape = opts.baseShape !== false;
    const mask = baseShape ? geo().roundedRectMask(work, work, Math.round(work * 0.06), Math.round(work * 0.08)) : geo().solidMask(work, work);
    return {
      appId: opts.id,
      seamless: !!opts.seamless,
      baseShape: baseShape,
      lockSeamless: !!opts.lockSeamless,
      lockBase: !!opts.lockBase,
      pngOnly: !!opts.pngOnly,
      view: "combined",
      tool: "select",
      workRes: work,
      exportRes: 1024,
      author: "Victory Ukpong",
      colors: {
        board: "#14382f",
        trace: "#e08a3c",
        pad: "#e6d3b3",
        hole: "#070808",
        text: "#eeeae3",
        silk: "#b7c4bc",
      },
      grid: { visible: true, snap: true, major: 32, minor: 4 },
      scatter: { spacing: 48, rotation: 20, density: 12, noOverlap: true, outline: 1.5, boundary: 1 },
      flock: { x: work / 2, y: work / 2, radius: Math.round(work * 0.28), density: 0.85, falloff: 1.7, enabled: true },
      holes: [],
      components: [],
      labels: [],
      paths: [],
      textScatter: { text: "VCC GND CLK RST", count: 8, size: 13 },
      disp: { strength: 1, algorithm: "euclidean" },
      sideCurve: false,
      holeShape: "circle",
      holeSize: 28,
      holeCount: 4,
      holeCutOutside: true,
      holePath: DEFAULT_SVG,
      penRole: "trace",
      penWidth: 3,
      libraryId: "resistor",
      customName: "",
      mask: mask,
      imageMask: null,
      activePathId: null,
      selection: null,
    };
  }

  function mount(opts) {
    const SFD = root.SFD;
    SFD.setTitle(opts.id === "texture-mode" ? "Texture Mode" : "PCB Placement");
    const main = $("sfd-main");
    main.innerHTML =
      '<div class="workbench" id="workbench"><div class="mob-tabs" id="mob-tabs"><button type="button" class="tab" data-tab="stage">Board</button><button type="button" class="tab" data-tab="tools">Tools</button><button type="button" class="tab" data-tab="side">Colour</button></div><aside id="slot-tools" class="tools"></aside><section id="slot-stage" class="stage"></section><aside id="slot-side" class="side"></aside></div><div id="slot-overlay"></div>';
    const slots = {
      tools: $("slot-tools"),
      stage: $("slot-stage"),
      side: $("slot-side"),
      overlay: $("slot-overlay"),
    };
    return SFD.injectChrome().then(function () {
      return SFD.bootWorkers();
    }).then(function () {
      return SFD.loadFragments(opts.id, FRAGMENTS);
    }).then(function (frags) {
      SFD.applyFragments(frags, slots);
      const state = defaultState(opts);
      if (opts.seamless) state.seamless = true;
      if (opts.baseShape === false) state.baseShape = false;
      const history = SFD.createHistory();
      booted = { state: state, history: history, library: [], opts: opts, dirty: true };
      bindTabs();
      return loadLibrary(state).then(function (lib) {
        booted.library = lib;
        bindAll(booted);
        resizeCanvas(state);
        syncControls(state);
        render(booted);
        SFD.onUndo = function () {
          undo(booted);
        };
        SFD.onRedo = function () {
          redo(booted);
        };
        SFD.onAdd = function () {
          openDialog("library-dialog");
        };
      });
    }).catch(function (err) {
      SFD.toast(err.message || "PCB mount failed");
      console.error(err);
    });
  }

  function loadLibrary(state) {
    const fallback = function () {
      const pack = root.SFD_FALLBACK && root.SFD_FALLBACK.library;
      return (pack && pack.components) || [];
    };
    if (location.protocol === "file:") return Promise.resolve(fallback());
    return fetch(root.SFD.rootUrl("library/library.json"))
      .then(function (res) {
        if (!res.ok) throw new Error("library");
        return res.json();
      })
      .then(function (json) {
        return json.components || [];
      })
      .catch(function () {
        return fallback();
      });
  }

  function libById(boot, id) {
    return (
      boot.library.find(function (item) {
        return item.id === id;
      }) || { id: id, name: id, w: 28, h: 28, collision: 16, pads: [], mesh_hint: "generic" }
    );
  }

  function resizeCanvas(state) {
    const canvas = $("board");
    if (!canvas) return;
    canvas.width = state.workRes;
    canvas.height = state.workRes;
  }

  function maskAt(state, x, y) {
    const w = state.workRes;
    if (x < 0 || y < 0 || x >= w || y >= w) return false;
    return state.mask[Math.floor(y) * w + Math.floor(x)] === 1;
  }

  function recomputeMask(state) {
    const n = state.workRes;
    if (!state.baseShape) state.mask = geo().solidMask(n, n);
    else if (state.imageMask && state.imageMask.length === n * n) state.mask = state.imageMask;
    else state.mask = geo().roundedRectMask(n, n, Math.round(n * 0.06), Math.round(n * 0.08));
    booted.dirty = true;
  }

  function setWorkRes(state, next) {
    const prev = state.workRes;
    if (next === prev) return;
    const k = next / prev;
    ["components", "holes", "labels"].forEach(function (key) {
      state[key].forEach(function (item) {
        item.x *= k;
        item.y *= k;
        if (item.size) item.size *= k;
      });
    });
    state.paths.forEach(function (path) {
      path.points.forEach(function (p) {
        p.x *= k;
        p.y *= k;
        p.hx1 *= k;
        p.hy1 *= k;
        p.hx2 *= k;
        p.hy2 *= k;
      });
      path.width *= k;
    });
    state.flock.x *= k;
    state.flock.y *= k;
    state.flock.radius *= k;
    state.scatter.spacing *= k;
    state.holeSize *= k;
    state.textScatter.size *= k;
    if (state.imageMask && state.imageMask.length === prev * prev) state.imageMask = scaleMask(state.imageMask, prev, next);
    state.workRes = next;
    recomputeMask(state);
    resizeCanvas(state);
  }

  function scaleMask(src, prev, next) {
    const out = new Uint8Array(next * next);
    for (let y = 0; y < next; y++) {
      for (let x = 0; x < next; x++) {
        const sx = Math.min(prev - 1, Math.floor((x * prev) / next));
        const sy = Math.min(prev - 1, Math.floor((y * prev) / next));
        out[y * next + x] = src[sy * prev + sx];
      }
    }
    return out;
  }

  function snapValue(state, v) {
    if (!state.grid.snap) return v;
    const step = state.grid.major / Math.max(1, state.grid.minor);
    return Math.round(v / step) * step;
  }

  function snapshot(boot) {
    const s = boot.state;
    boot.history.push(
      JSON.stringify({
        workRes: s.workRes,
        exportRes: s.exportRes,
        author: s.author,
        colors: s.colors,
        grid: s.grid,
        scatter: s.scatter,
        flock: s.flock,
        holes: s.holes,
        components: s.components,
        labels: s.labels,
        paths: s.paths,
        seamless: s.seamless,
        baseShape: s.baseShape,
        textScatter: s.textScatter,
        disp: s.disp,
        sideCurve: s.sideCurve,
        libraryId: s.libraryId,
        activePathId: s.activePathId,
        mask: mpcb().u8ToB64(s.mask),
        imageMask: s.imageMask ? mpcb().u8ToB64(s.imageMask) : null,
      })
    );
  }

  function applySnap(boot, raw) {
    const next = JSON.parse(raw);
    const s = boot.state;
    s.workRes = next.workRes;
    s.exportRes = next.exportRes;
    s.author = next.author;
    s.colors = next.colors;
    s.grid = next.grid;
    s.scatter = next.scatter;
    s.flock = next.flock;
    s.holes = next.holes;
    s.components = next.components;
    s.labels = next.labels;
    s.paths = next.paths;
    s.seamless = s.lockSeamless ? true : next.seamless;
    s.baseShape = s.lockBase ? false : next.baseShape;
    s.textScatter = next.textScatter;
    s.disp = next.disp;
    s.sideCurve = next.sideCurve;
    s.libraryId = next.libraryId;
    s.activePathId = next.activePathId;
    s.mask = mpcb().b64ToU8(next.mask);
    s.imageMask = next.imageMask ? mpcb().b64ToU8(next.imageMask) : null;
    resizeCanvas(s);
    syncControls(s);
    boot.dirty = true;
    render(boot);
  }

  function undo(boot) {
    const raw = boot.history.undo(JSON.stringify(mini(boot.state)));
    if (!raw) return;
    const current = boot.history;
    applySnap(boot, raw);
    boot.history = current;
  }

  function redo(boot) {
    const raw = boot.history.redo(JSON.stringify(mini(boot.state)));
    if (!raw) return;
    const current = boot.history;
    applySnap(boot, raw);
    boot.history = current;
  }

  function mini(s) {
    return {
      workRes: s.workRes,
      exportRes: s.exportRes,
      author: s.author,
      colors: s.colors,
      grid: s.grid,
      scatter: s.scatter,
      flock: s.flock,
      holes: s.holes,
      components: s.components,
      labels: s.labels,
      paths: s.paths,
      seamless: s.seamless,
      baseShape: s.baseShape,
      textScatter: s.textScatter,
      disp: s.disp,
      sideCurve: s.sideCurve,
      libraryId: s.libraryId,
      activePathId: s.activePathId,
      mask: mpcb().u8ToB64(s.mask),
      imageMask: s.imageMask ? mpcb().u8ToB64(s.imageMask) : null,
    };
  }

  function bindTabs() {
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const bench = $("workbench");
        bench.classList.remove("show-tools", "show-side");
        if (btn.dataset.tab === "tools") bench.classList.add("show-tools");
        if (btn.dataset.tab === "side") bench.classList.add("show-side");
        document.querySelectorAll("[data-tab]").forEach(function (el) {
          el.setAttribute("aria-pressed", el === btn ? "true" : "false");
        });
      });
    });
  }

  function bindAll(boot) {
    const s = boot.state;
    document.querySelectorAll("[data-tool]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        s.tool = btn.dataset.tool;
        document.querySelectorAll("[data-tool]").forEach(function (el) {
          el.setAttribute("aria-pressed", el === btn ? "true" : "false");
        });
      });
    });
    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        s.view = btn.dataset.view;
        document.querySelectorAll("[data-view]").forEach(function (el) {
          el.setAttribute("aria-pressed", el.dataset.view === s.view ? "true" : "false");
        });
        render(boot);
      });
    });
    bindRange("scatter-spacing", function (v) { s.scatter.spacing = v; });
    bindRange("scatter-rotation", function (v) { s.scatter.rotation = v; });
    bindRange("scatter-density", function (v) { s.scatter.density = v; });
    bindRange("scatter-outline", function (v) { s.scatter.outline = v; });
    bindRange("scatter-boundary", function (v) { s.scatter.boundary = v; });
    bindRange("flock-radius", function (v) { s.flock.radius = v; render(boot); });
    bindRange("flock-density", function (v) { s.flock.density = v; });
    bindRange("flock-falloff", function (v) { s.flock.falloff = v; });
    bindRange("grid-major", function (v) { s.grid.major = v; render(boot); });
    bindRange("grid-minor", function (v) { s.grid.minor = v; render(boot); });
    bindRange("hole-size", function (v) { s.holeSize = v; });
    bindRange("hole-count", function (v) { s.holeCount = v; });
    bindRange("pen-width", function (v) { s.penWidth = v; });
    bindRange("text-count", function (v) { s.textScatter.count = v; });
    bindRange("text-size", function (v) { s.textScatter.size = v; });
    bindRange("work-res", function (v) {
      setWorkRes(s, v);
      render(boot);
    });
    bindRange("export-res", function (v) { s.exportRes = v; });
    bindRange("disp-strength", function (v) { s.disp.strength = v; });
    bindCheck("scatter-overlap", function (on) { s.scatter.noOverlap = on; });
    bindCheck("toggle-grid", function (on) { s.grid.visible = on; render(boot); });
    bindCheck("toggle-snap", function (on) { s.grid.snap = on; });
    bindCheck("toggle-seamless", function (on) {
      if (s.lockSeamless) return;
      snapshot(boot);
      s.seamless = on;
      render(boot);
    });
    bindCheck("toggle-base", function (on) {
      if (s.lockBase) return;
      snapshot(boot);
      s.baseShape = on;
      recomputeMask(s);
      render(boot);
    });
    bindCheck("flock-enabled", function (on) { s.flock.enabled = on; render(boot); });
    bindCheck("hole-cut-outside", function (on) { s.holeCutOutside = on; });
    bindCheck("side-curve", function (on) { s.sideCurve = on; });
    on("hole-shape", "change", function (el) { s.holeShape = el.value; });
    on("pen-role", "change", function (el) { s.penRole = el.value; });
    on("disp-algo", "change", function (el) { s.disp.algorithm = el.value; });
    on("text-string", "input", function (el) { s.textScatter.text = el.value; });
    on("hole-svg", "input", function (el) { s.holePath = el.value; });
    on("author-name", "input", function (el) { s.author = el.value; });
    on("lib-custom", "input", function (el) { s.customName = el.value; });
    on("btn-scatter", "click", function () { scatterComponents(boot); });
    on("btn-scatter-holes", "click", function () { scatterHoles(boot); });
    on("btn-scatter-text", "click", function () { scatterText(boot); });
    on("btn-undo", "click", function () { undo(boot); });
    on("btn-redo", "click", function () { redo(boot); });
    on("btn-export", "click", function () { openDialog("export-dialog"); });
    on("btn-add", "click", function () { openDialog("library-dialog"); });
    on("btn-lib-close", "click", function () { closeDialog("library-dialog"); });
    on("btn-export-close", "click", function () { closeDialog("export-dialog"); });
    on("btn-lib-refresh", "click", function () {
      loadLibrary(s).then(function (lib) {
        boot.library = lib;
        buildLibraryGrid(boot);
        root.SFD.toast("Library refreshed");
      });
    });
    on("btn-lib-add", "click", function () {
      addComponent(boot, s.flock.x, s.flock.y);
      closeDialog("library-dialog");
    });
    on("btn-pen-delete", "click", function () { deleteSelection(boot); });
    on("btn-pen-add", "click", function () { insertPenPoint(boot); });
    on("btn-pen-convert", "click", function () { convertPenPoint(boot); });
    on("btn-pen-finish", "click", function () { s.activePathId = null; render(boot); });
    on("btn-clear", "click", function () {
      snapshot(boot);
      s.components = [];
      s.holes = [];
      s.labels = [];
      s.paths = [];
      s.selection = null;
      render(boot);
    });
    on("import-image", "change", function (el) {
      const file = el.files && el.files[0];
      if (file) importImage(boot, file);
      el.value = "";
    });
    on("import-mpcb", "change", function (el) {
      const file = el.files && el.files[0];
      if (file) importMpcb(boot, file);
      el.value = "";
    });
    on("btn-png-front", "click", function () { exportPng(boot, "front"); });
    on("btn-png-back", "click", function () { exportPng(boot, "back"); });
    on("btn-png-combined", "click", function () { exportPng(boot, "combined"); });
    on("btn-png-disp", "click", function () { exportDisplacement(boot); });
    on("btn-mpcb", "click", function () { exportMpcb(boot); });
    COLOR_KEYS.forEach(function (key) {
      const color = $("color-" + key);
      const hex = $("hex-" + key);
      if (!color || !hex) return;
      color.addEventListener("input", function () {
        s.colors[key] = color.value;
        hex.value = color.value;
        boot.dirty = true;
        render(boot);
      });
      hex.addEventListener("change", function () {
        const next = root.SFD.normHex(hex.value);
        if (!next) {
          hex.value = s.colors[key];
          return;
        }
        snapshot(boot);
        s.colors[key] = next;
        color.value = next;
        hex.value = next;
        boot.dirty = true;
        render(boot);
      });
    });
    const canvas = $("board");
    if (canvas) {
      canvas.addEventListener("pointerdown", function (ev) { pointerDown(boot, ev); });
      canvas.addEventListener("pointermove", function (ev) { pointerMove(boot, ev); });
      window.addEventListener("pointerup", function (ev) { pointerUp(boot, ev); });
    }
    if (root.__sfdPcbKey) document.removeEventListener("keydown", root.__sfdPcbKey);
    root.__sfdPcbKey = function (ev) {
      if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA" || ev.target.tagName === "SELECT")) return;
      if (ev.key === "Delete" || ev.key === "Backspace") {
        ev.preventDefault();
        deleteSelection(boot);
      }
    };
    document.addEventListener("keydown", root.__sfdPcbKey);
    buildLibraryGrid(boot);
    if (s.lockSeamless && $("toggle-seamless")) $("toggle-seamless").disabled = true;
    if (s.lockBase && $("base-row")) $("base-row").hidden = true;
    if (s.pngOnly) {
      document.querySelectorAll("[data-mpcb]").forEach(function (el) {
        el.hidden = true;
      });
    }
    ["library-dialog", "export-dialog"].forEach(function (id) {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", function (ev) {
        if (ev.target === el) closeDialog(id);
      });
    });
  }

  function on(id, ev, fn) {
    const el = $(id);
    if (el) el.addEventListener(ev, function () { fn(el); });
  }

  function bindRange(id, fn, immediateSnap) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("pointerdown", function () {
      if (!immediateSnap && booted) snapshot(booted);
    });
    el.addEventListener("input", function () {
      const v = Number(el.value);
      const out = document.querySelector('[data-for="' + id + '"]');
      if (out) out.textContent = String(v);
      fn(v);
    });
  }

  function bindCheck(id, fn) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("change", function () { fn(el.checked); });
  }

  function syncControls(s) {
    setVal("scatter-spacing", s.scatter.spacing);
    setVal("scatter-rotation", s.scatter.rotation);
    setVal("scatter-density", s.scatter.density);
    setVal("scatter-outline", s.scatter.outline);
    setVal("scatter-boundary", s.scatter.boundary);
    setVal("flock-radius", s.flock.radius);
    setVal("flock-density", s.flock.density);
    setVal("flock-falloff", s.flock.falloff);
    setVal("grid-major", s.grid.major);
    setVal("grid-minor", s.grid.minor);
    setVal("hole-size", s.holeSize);
    setVal("hole-count", s.holeCount);
    setVal("pen-width", s.penWidth);
    setVal("text-count", s.textScatter.count);
    setVal("text-size", s.textScatter.size);
    setVal("work-res", s.workRes);
    setVal("export-res", s.exportRes);
    setVal("disp-strength", s.disp.strength);
    setCheck("scatter-overlap", s.scatter.noOverlap);
    setCheck("toggle-grid", s.grid.visible);
    setCheck("toggle-snap", s.grid.snap);
    setCheck("toggle-seamless", s.seamless);
    setCheck("toggle-base", s.baseShape);
    setCheck("flock-enabled", s.flock.enabled);
    setCheck("hole-cut-outside", s.holeCutOutside);
    setCheck("side-curve", s.sideCurve);
    if ($("hole-shape")) $("hole-shape").value = s.holeShape;
    if ($("pen-role")) $("pen-role").value = s.penRole;
    if ($("disp-algo")) $("disp-algo").value = s.disp.algorithm;
    if ($("text-string")) $("text-string").value = s.textScatter.text;
    if ($("hole-svg")) $("hole-svg").value = s.holePath;
    if ($("author-name")) $("author-name").value = s.author;
    COLOR_KEYS.forEach(function (key) {
      if ($("color-" + key)) $("color-" + key).value = s.colors[key];
      if ($("hex-" + key)) $("hex-" + key).value = s.colors[key];
    });
    document.querySelectorAll("[data-view]").forEach(function (el) {
      el.setAttribute("aria-pressed", el.dataset.view === s.view ? "true" : "false");
    });
    document.querySelectorAll("[data-tool]").forEach(function (el) {
      el.setAttribute("aria-pressed", el.dataset.tool === s.tool ? "true" : "false");
    });
  }

  function setVal(id, value) {
    const el = $(id);
    if (!el) return;
    const n = Math.round(Number(value) * 100) / 100;
    el.value = String(n);
    const out = document.querySelector('[data-for="' + id + '"]');
    if (out) out.textContent = String(n);
  }
  function setCheck(id, on) {
    if ($(id)) $(id).checked = !!on;
  }

  function openDialog(id) {
    const el = $(id);
    if (el) el.classList.add("open");
    if (id === "library-dialog" && booted) drawLibPreview(booted);
  }
  function closeDialog(id) {
    const el = $(id);
    if (el) el.classList.remove("open");
  }

  function buildLibraryGrid(boot) {
    const host = $("lib-grid");
    if (!host) return;
    host.innerHTML = "";
    const scatterSel = $("scatter-part");
    if (scatterSel) scatterSel.innerHTML = "";
    boot.library.forEach(function (item) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-pressed", item.id === boot.state.libraryId ? "true" : "false");
      const img = document.createElement("img");
      img.alt = "";
      img.src = root.SFD.rootUrl("library/icons/" + item.icon).href;
      const label = document.createElement("span");
      label.textContent = item.name;
      btn.appendChild(img);
      btn.appendChild(label);
      btn.addEventListener("click", function () {
        boot.state.libraryId = item.id;
        buildLibraryGrid(boot);
        drawLibPreview(boot);
      });
      host.appendChild(btn);
      if (scatterSel) {
        const opt = document.createElement("option");
        opt.value = item.id;
        opt.textContent = item.name;
        if (item.id === boot.state.libraryId) opt.selected = true;
        scatterSel.appendChild(opt);
      }
    });
    if (scatterSel && !scatterSel.dataset.bound) {
      scatterSel.dataset.bound = "1";
      scatterSel.addEventListener("change", function () {
        boot.state.libraryId = scatterSel.value;
        buildLibraryGrid(boot);
      });
    }
  }

  function drawLibPreview(boot) {
    const canvas = $("lib-preview");
    if (!canvas) return;
    const item = libById(boot, boot.state.libraryId);
    canvas.width = 180;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 180, 180);
    ctx.translate(90, 90);
    drawSymbol(ctx, item.id, 72, boot.state.colors, 2);
  }

  function scatterComponents(boot) {
    const s = boot.state;
    snapshot(boot);
    const item = libById(boot, s.libraryId);
    const radius = Math.max(s.scatter.spacing / 2, (item.collision || 16) * s.scatter.boundary);
    const flockCount = s.flock.enabled ? Math.round(s.scatter.density * s.flock.density) : 0;
    const opts = baseSample(s, radius);
    const clustered = geo().samplePlacements(Object.assign({}, opts, { count: flockCount, flock: s.flock.enabled ? s.flock : null }));
    const rest = geo().samplePlacements(Object.assign({}, opts, {
      count: Math.max(0, s.scatter.density - clustered.length),
      flock: null,
      occupied: (opts.occupied || []).concat(clustered),
    }));
    const made = clustered.concat(rest);
    made.forEach(function (p) {
      s.components.push({
        id: uid(),
        libraryId: item.id,
        name: s.customName || item.name,
        x: p.x,
        y: p.y,
        rotation: (Math.random() * 2 - 1) * s.scatter.rotation,
        scale: 1,
        outline: s.scatter.outline,
        boundary: s.scatter.boundary,
      });
    });
    status("Scattered " + made.length + " / " + s.scatter.density);
    render(boot);
  }

  function baseSample(s, radius) {
    return {
      w: s.workRes,
      h: s.workRes,
      seamless: s.seamless,
      radius: radius,
      noOverlap: s.scatter.noOverlap,
      rng: Math.random,
      inside: function (x, y) { return placeable(s, x, y); },
      cuts: cutSegments(s),
      snap: function (v) { return snapValue(s, v); },
      occupied: s.components.map(function (c) {
        const lib = libById(booted, c.libraryId);
        return { x: c.x, y: c.y, r: (lib.collision || 16) * c.scale * (c.boundary || 1) };
      }).concat(s.holes.map(function (h) { return { x: h.x, y: h.y, r: h.size / 2 }; })),
    };
  }

  function placeable(s, x, y) {
    if (!maskAt(s, x, y)) return false;
    for (let i = 0; i < s.holes.length; i++) {
      if (holeHits(s.holes[i], x, y)) return false;
    }
    return true;
  }

  function scatterHoles(boot) {
    const s = boot.state;
    snapshot(boot);
    const radius = s.holeSize / 2 + 6;
    const made = geo().samplePlacements(Object.assign({}, baseSample(s, radius), { count: s.holeCount, flock: s.flock.enabled ? s.flock : null }));
    let kept = 0;
    made.forEach(function (p) {
      const hole = {
        id: uid(),
        shape: s.holeShape,
        x: p.x,
        y: p.y,
        size: s.holeSize,
        cutOutside: s.holeCutOutside,
        pathD: s.holePath,
      };
      if (!s.holeCutOutside && !holeContained(s, hole)) return;
      s.holes.push(hole);
      kept += 1;
    });
    status("Notched " + kept + " holes");
    render(boot);
  }

  function scatterText(boot) {
    const s = boot.state;
    snapshot(boot);
    const words = s.textScatter.text.split(/\s+/).filter(Boolean);
    if (!words.length) return;
    const made = geo().samplePlacements(Object.assign({}, baseSample(s, s.textScatter.size), { count: s.textScatter.count, flock: null }));
    made.forEach(function (p, i) {
      s.labels.push({
        id: uid(),
        text: words[i % words.length],
        x: p.x,
        y: p.y,
        rotation: (Math.random() * 2 - 1) * s.scatter.rotation,
        size: s.textScatter.size,
        color: s.colors.text,
      });
    });
    status("Text scatter " + made.length);
    render(boot);
  }

  function addComponent(boot, x, y) {
    const s = boot.state;
    const item = libById(boot, s.libraryId);
    snapshot(boot);
    s.components.push({
      id: uid(),
      libraryId: item.id,
      name: s.customName || item.name,
      x: snapValue(s, x),
      y: snapValue(s, y),
      rotation: 0,
      scale: 1,
      outline: s.scatter.outline,
      boundary: s.scatter.boundary,
    });
    render(boot);
  }

  function holeContained(s, hole) {
    return geo().shapeFullyInside(hole, function (x, y) { return maskAt(s, x, y); }, 20);
  }

  function holeHits(hole, x, y) {
    if (hole.shape === "svg") return svgHits(hole, x, y);
    return geo().pointInShape(x, y, hole);
  }

  const svgCache = new Map();
  function svgHits(hole, x, y) {
    const size = Math.max(8, Math.ceil(hole.size));
    const key = (hole.pathD || DEFAULT_SVG) + "@" + size;
    let canvas = svgCache.get(key);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.translate(size / 2, size / 2);
      ctx.scale(size / 24, size / 24);
      ctx.translate(-12, -12);
      ctx.fill(new Path2D(hole.pathD || DEFAULT_SVG));
      svgCache.set(key, canvas);
    }
    const lx = Math.floor(x - (hole.x - size / 2));
    const ly = Math.floor(y - (hole.y - size / 2));
    if (lx < 0 || ly < 0 || lx >= size || ly >= size) return false;
    return canvas.getContext("2d").getImageData(lx, ly, 1, 1).data[3] > 16;
  }

  function cutSegments(s) {
    const segs = [];
    s.paths.forEach(function (path) {
      if (path.role !== "cut") return;
      const pts = samplePath(path, 6);
      for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1] });
    });
    return segs;
  }

  function samplePath(path, steps) {
    const pts = [];
    const n = path.points.length;
    if (!n) return pts;
    const segCount = path.closed ? n : Math.max(0, n - 1);
    for (let i = 0; i < segCount; i++) {
      const a = path.points[i];
      const b = path.points[(i + 1) % n];
      const p0 = { x: a.x, y: a.y };
      const p1 = { x: a.x + a.hx2, y: a.y + a.hy2 };
      const p2 = { x: b.x + b.hx1, y: b.y + b.hy1 };
      const p3 = { x: b.x, y: b.y };
      for (let s = 0; s < steps; s++) pts.push(cubic(p0, p1, p2, p3, s / steps));
    }
    if (!path.closed) pts.push({ x: path.points[n - 1].x, y: path.points[n - 1].y });
    return pts;
  }

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
  }

  function status(text) {
    const el = $("status-readout");
    if (el) el.textContent = text;
  }

  function canvasPos(ev, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) * canvas.width) / rect.width,
      y: ((ev.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function pointerDown(boot, ev) {
    const canvas = $("board");
    canvas.setPointerCapture(ev.pointerId);
    const pos = canvasPos(ev, canvas);
    const s = boot.state;
    const read = $("coord-readout");
    if (read) read.textContent = Math.round(pos.x) + ", " + Math.round(pos.y);
    if (s.tool === "pen") {
      penDown(boot, pos);
      return;
    }
    if (s.tool === "flock") {
      snapshot(boot);
      s.flock.x = snapValue(s, pos.x);
      s.flock.y = snapValue(s, pos.y);
      boot.drag = { kind: "flock" };
      render(boot);
      return;
    }
    if (s.tool === "hole" || s.tool === "circle") {
      snapshot(boot);
      const hole = {
        id: uid(),
        shape: s.tool === "circle" ? "circle" : s.holeShape,
        x: snapValue(s, pos.x),
        y: snapValue(s, pos.y),
        size: s.holeSize,
        cutOutside: s.holeCutOutside,
        pathD: s.holePath,
      };
      s.holes.push(hole);
      s.selection = { kind: "hole", id: hole.id };
      boot.drag = { kind: "hole", id: hole.id };
      render(boot);
      return;
    }
    if (s.tool === "text") {
      const words = s.textScatter.text.split(/\s+/).filter(Boolean);
      snapshot(boot);
      const label = {
        id: uid(),
        text: words[0] || "NET",
        x: snapValue(s, pos.x),
        y: snapValue(s, pos.y),
        rotation: 0,
        size: s.textScatter.size,
        color: s.colors.text,
      };
      s.labels.push(label);
      s.selection = { kind: "label", id: label.id };
      boot.drag = { kind: "label", id: label.id };
      render(boot);
      return;
    }
    const hit = hitTest(boot, pos);
    if (hit) {
      snapshot(boot);
      s.selection = hit;
      boot.drag = hit;
      render(boot);
      showSelection(boot);
      return;
    }
    s.selection = null;
    showSelection(boot);
    render(boot);
  }

  function pointerMove(boot, ev) {
    const canvas = $("board");
    if (!canvas) return;
    const pos = canvasPos(ev, canvas);
    const read = $("coord-readout");
    if (read) read.textContent = Math.round(pos.x) + ", " + Math.round(pos.y);
    const s = boot.state;
    if (!boot.drag) {
      if (s.tool === "pen" && boot.penDrag) penMove(boot, pos);
      return;
    }
    if (s.tool === "pen" && boot.penDrag) {
      penMove(boot, pos);
      return;
    }
    const x = snapValue(s, pos.x);
    const y = snapValue(s, pos.y);
    if (boot.drag.kind === "flock") {
      s.flock.x = x;
      s.flock.y = y;
    } else if (boot.drag.kind === "component") {
      const item = byId(s.components, boot.drag.id);
      if (item) { item.x = x; item.y = y; }
    } else if (boot.drag.kind === "hole") {
      const item = byId(s.holes, boot.drag.id);
      if (item) { item.x = x; item.y = y; }
    } else if (boot.drag.kind === "label") {
      const item = byId(s.labels, boot.drag.id);
      if (item) { item.x = x; item.y = y; }
    } else if (boot.drag.kind === "point") {
      movePoint(s, boot.drag, pos);
    }
    render(boot);
  }

  function pointerUp(boot) {
    boot.drag = null;
    boot.penDrag = null;
    showSelection(boot);
  }

  function byId(list, id) {
    return list.find(function (item) { return item.id === id; });
  }

  function hitTest(boot, pos) {
    const s = boot.state;
    if (s.tool === "pen") {
      const pt = hitPen(s, pos);
      if (pt) return pt;
    }
    for (let i = s.components.length - 1; i >= 0; i--) {
      const c = s.components[i];
      const lib = libById(boot, c.libraryId);
      const r = (lib.collision || 16) * c.scale * (c.boundary || 1);
      if (geo().toroidalDist(pos.x, pos.y, c.x, c.y, s.workRes, s.workRes, s.seamless) <= r) return { kind: "component", id: c.id };
    }
    for (let i = s.holes.length - 1; i >= 0; i--) {
      if (holeHits(s.holes[i], pos.x, pos.y)) return { kind: "hole", id: s.holes[i].id };
    }
    for (let i = s.labels.length - 1; i >= 0; i--) {
      const lab = s.labels[i];
      if (Math.hypot(pos.x - lab.x, pos.y - lab.y) <= lab.size) return { kind: "label", id: lab.id };
    }
    if (Math.hypot(pos.x - s.flock.x, pos.y - s.flock.y) < 12) return { kind: "flock" };
    return null;
  }

  function hitPen(s, pos) {
    for (let p = 0; p < s.paths.length; p++) {
      const path = s.paths[p];
      for (let i = 0; i < path.points.length; i++) {
        const pt = path.points[i];
        if (Math.hypot(pos.x - (pt.x + pt.hx2), pos.y - (pt.y + pt.hy2)) < 8) return { kind: "point", id: path.id, index: i, handle: "out" };
        if (Math.hypot(pos.x - (pt.x + pt.hx1), pos.y - (pt.y + pt.hy1)) < 8) return { kind: "point", id: path.id, index: i, handle: "in" };
        if (Math.hypot(pos.x - pt.x, pos.y - pt.y) < 8) return { kind: "point", id: path.id, index: i, handle: null };
      }
    }
    return null;
  }

  function penDown(boot, pos) {
    const s = boot.state;
    const hit = hitPen(s, pos);
    if (hit) {
      snapshot(boot);
      s.selection = hit;
      boot.drag = hit;
      render(boot);
      return;
    }
    let path = byId(s.paths, s.activePathId);
    if (path && path.closed) path = null;
    if (path && path.points.length >= 3) {
      const first = path.points[0];
      if (Math.hypot(first.x - pos.x, first.y - pos.y) < 10) {
        snapshot(boot);
        path.closed = true;
        s.activePathId = null;
        render(boot);
        return;
      }
    }
    snapshot(boot);
    if (!path) {
      path = { id: uid(), role: s.penRole, width: s.penWidth, closed: false, points: [] };
      s.paths.push(path);
      s.activePathId = path.id;
    }
    const p = { x: snapValue(s, pos.x), y: snapValue(s, pos.y), hx1: 0, hy1: 0, hx2: 0, hy2: 0, corner: true };
    path.points.push(p);
    path.role = s.penRole;
    path.width = s.penWidth;
    s.selection = { kind: "point", id: path.id, index: path.points.length - 1, handle: null };
    boot.penDrag = { pathId: path.id, index: path.points.length - 1, x: p.x, y: p.y };
    render(boot);
  }

  function penMove(boot, pos) {
    const drag = boot.penDrag;
    if (!drag) return;
    const path = byId(boot.state.paths, drag.pathId);
    if (!path) return;
    const pt = path.points[drag.index];
    const dx = pos.x - pt.x;
    const dy = pos.y - pt.y;
    if (Math.hypot(dx, dy) < 3) return;
    pt.corner = false;
    pt.hx2 = dx;
    pt.hy2 = dy;
    pt.hx1 = -dx;
    pt.hy1 = -dy;
    render(boot);
  }

  function movePoint(s, drag, pos) {
    const path = byId(s.paths, drag.id);
    if (!path) return;
    const pt = path.points[drag.index];
    if (!pt) return;
    if (drag.handle === "out") {
      pt.hx2 = pos.x - pt.x;
      pt.hy2 = pos.y - pt.y;
      if (!pt.corner) { pt.hx1 = -pt.hx2; pt.hy1 = -pt.hy2; }
    } else if (drag.handle === "in") {
      pt.hx1 = pos.x - pt.x;
      pt.hy1 = pos.y - pt.y;
      if (!pt.corner) { pt.hx2 = -pt.hx1; pt.hy2 = -pt.hy1; }
    } else {
      pt.x = snapValue(s, pos.x);
      pt.y = snapValue(s, pos.y);
    }
  }

  function deleteSelection(boot) {
    const s = boot.state;
    const sel = s.selection;
    if (!sel) return;
    snapshot(boot);
    if (sel.kind === "component") s.components = s.components.filter(function (c) { return c.id !== sel.id; });
    if (sel.kind === "hole") s.holes = s.holes.filter(function (c) { return c.id !== sel.id; });
    if (sel.kind === "label") s.labels = s.labels.filter(function (c) { return c.id !== sel.id; });
    if (sel.kind === "point") {
      const path = byId(s.paths, sel.id);
      if (path) {
        path.points.splice(sel.index, 1);
        if (path.points.length < 2) s.paths = s.paths.filter(function (p) { return p.id !== path.id; });
      }
    }
    s.selection = null;
    showSelection(boot);
    render(boot);
  }

  function insertPenPoint(boot) {
    const s = boot.state;
    const sel = s.selection;
    if (!sel || sel.kind !== "point") return;
    const path = byId(s.paths, sel.id);
    if (!path || path.points.length < 2) return;
    snapshot(boot);
    const i = sel.index;
    const a = path.points[i];
    const b = path.points[(i + 1) % path.points.length];
    const mid = cubic(
      { x: a.x, y: a.y },
      { x: a.x + a.hx2, y: a.y + a.hy2 },
      { x: b.x + b.hx1, y: b.y + b.hy1 },
      { x: b.x, y: b.y },
      0.5
    );
    path.points.splice(i + 1, 0, { x: mid.x, y: mid.y, hx1: 0, hy1: 0, hx2: 0, hy2: 0, corner: true });
    render(boot);
  }

  function convertPenPoint(boot) {
    const sel = boot.state.selection;
    if (!sel || sel.kind !== "point") return;
    const path = byId(boot.state.paths, sel.id);
    if (!path) return;
    snapshot(boot);
    const pt = path.points[sel.index];
    pt.corner = !pt.corner;
    if (pt.corner) { pt.hx1 = pt.hy1 = pt.hx2 = pt.hy2 = 0; }
    else {
      const prev = path.points[(sel.index - 1 + path.points.length) % path.points.length];
      const next = path.points[(sel.index + 1) % path.points.length];
      pt.hx2 = (next.x - prev.x) * 0.2;
      pt.hy2 = (next.y - prev.y) * 0.2;
      pt.hx1 = -pt.hx2;
      pt.hy1 = -pt.hy2;
    }
    render(boot);
  }

  function showSelection(boot) {
    const panel = $("sel-panel");
    if (!panel) return;
    const sel = boot.state.selection;
    const comp = sel && sel.kind === "component" ? byId(boot.state.components, sel.id) : null;
    panel.hidden = !comp;
    if (!comp) {
      refreshLayers(boot);
      return;
    }
    $("sel-name").value = comp.name;
    setVal("sel-rot", comp.rotation);
    setVal("sel-scale", comp.scale);
    setVal("sel-outline", comp.outline);
    setVal("sel-boundary", comp.boundary);
    if (!panel.dataset.bound) {
      panel.dataset.bound = "1";
      $("sel-name").addEventListener("change", function () {
        const c = selectedComp(boot);
        if (!c) return;
        snapshot(boot);
        c.name = $("sel-name").value || c.name;
        refreshLayers(boot);
      });
      bindLive("sel-rot", function (v) { const c = selectedComp(boot); if (c) c.rotation = v; render(boot); });
      bindLive("sel-scale", function (v) { const c = selectedComp(boot); if (c) c.scale = v; render(boot); });
      bindLive("sel-outline", function (v) { const c = selectedComp(boot); if (c) { c.outline = v; boot.dirty = true; } render(boot); });
      bindLive("sel-boundary", function (v) { const c = selectedComp(boot); if (c) c.boundary = v; });
      $("sel-delete").addEventListener("click", function () { deleteSelection(boot); });
    }
    refreshLayers(boot);
  }

  function selectedComp(boot) {
    const sel = boot.state.selection;
    if (!sel || sel.kind !== "component") return null;
    return byId(boot.state.components, sel.id);
  }

  function bindLive(id, fn) {
    const el = $(id);
    if (!el || el.dataset.live) return;
    el.dataset.live = "1";
    el.addEventListener("pointerdown", function () { if (booted) snapshot(booted); });
    el.addEventListener("input", function () {
      const out = document.querySelector('[data-for="' + id + '"]');
      if (out) out.textContent = el.value;
      fn(Number(el.value));
    });
  }

  function refreshLayers(boot) {
    const list = $("layer-list");
    if (!list) return;
    const s = boot.state;
    const rows = [];
    s.components.forEach(function (c) { rows.push({ kind: "component", id: c.id, label: c.name }); });
    s.holes.forEach(function (c) { rows.push({ kind: "hole", id: c.id, label: c.shape + " hole" }); });
    s.paths.forEach(function (c) { rows.push({ kind: "path", id: c.id, label: c.role + " path" }); });
    s.labels.forEach(function (c) { rows.push({ kind: "label", id: c.id, label: c.text }); });
    list.innerHTML = "";
    rows.forEach(function (row) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = row.label;
      const current = s.selection && s.selection.id === row.id;
      btn.setAttribute("aria-current", current ? "true" : "false");
      btn.addEventListener("click", function () {
        s.selection = { kind: row.kind === "path" ? "point" : row.kind, id: row.id, index: 0 };
        showSelection(boot);
        render(boot);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function render(boot) {
    const canvas = $("board");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    paint(ctx, boot.state, boot.state.workRes, true);
    refreshLayers(boot);
  }

  function paint(ctx, state, res, editor) {
    const k = res / state.workRes;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, res, res);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const board = boardCanvas(state);
    ctx.drawImage(board, 0, 0);
    withWrap(ctx, state.seamless, state.workRes, function () {
      if (state.view !== "front") drawTraces(ctx, state, "trace");
      if (state.view !== "back") {
        drawPads(ctx, state);
        drawComponents(ctx, state);
        drawLabels(ctx, state);
      }
    });
    withWrap(ctx, state.seamless, state.workRes, function () {
      punch(ctx, state);
    });
    if (editor) {
      drawGrid(ctx, state);
      drawFlock(ctx, state);
      drawPenChrome(ctx, state);
    }
  }

  function paintMode(state, res, mode) {
    const canvas = document.createElement("canvas");
    canvas.width = res;
    canvas.height = res;
    const prev = state.view;
    state.view = mode;
    paint(canvas.getContext("2d"), state, res, false);
    state.view = prev;
    return canvas;
  }

  let boardCacheKey = "";
  let boardCacheCanvas = null;
  function boardCanvas(state) {
    const key = state.workRes + ":" + state.colors.board + ":" + state.colors.silk + ":" + mpcb().crc32(state.mask);
    if (key === boardCacheKey && boardCacheCanvas) return boardCacheCanvas;
    const w = state.workRes;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = w;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(w, w);
    const rgb = mpcb().hexToRgb(state.colors.board);
    const silk = mpcb().hexToRgb(state.colors.silk);
    const mask = state.mask;
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const o = i * 4;
        const edge = x === 0 || y === 0 || x === w - 1 || y === w - 1 || !mask[i - 1] || !mask[i + 1] || !mask[i - w] || !mask[i + w];
        img.data[o] = edge ? silk.r : rgb.r;
        img.data[o + 1] = edge ? silk.g : rgb.g;
        img.data[o + 2] = edge ? silk.b : rgb.b;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    boardCacheKey = key;
    boardCacheCanvas = canvas;
    return canvas;
  }

  function withWrap(ctx, seamless, w, fn) {
    const shifts = seamless ? [-1, 0, 1] : [0];
    for (let y = 0; y < shifts.length; y++) {
      for (let x = 0; x < shifts.length; x++) {
        ctx.save();
        ctx.translate(shifts[x] * w, shifts[y] * w);
        fn();
        ctx.restore();
      }
    }
  }

  function drawTraces(ctx, state, role) {
    state.paths.forEach(function (path) {
      if (path.role !== role || path.points.length < 2) return;
      strokePath(ctx, path, state.colors.trace);
    });
  }

  function strokePath(ctx, path, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = path.width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    const pts = path.points;
    ctx.moveTo(pts[0].x, pts[0].y);
    const n = path.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      ctx.bezierCurveTo(a.x + a.hx2, a.y + a.hy2, b.x + b.hx1, b.y + b.hy1, b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPads(ctx, state) {
    ctx.fillStyle = state.colors.pad;
    state.components.forEach(function (comp) {
      const lib = libById(booted, comp.libraryId);
      const pads = lib.pads || [];
      ctx.save();
      ctx.translate(comp.x, comp.y);
      ctx.rotate((comp.rotation * Math.PI) / 180);
      ctx.scale(comp.scale, comp.scale);
      pads.forEach(function (pad) {
        ctx.fillRect(pad[0] - 3, pad[1] - 2, 6, 4);
      });
      ctx.restore();
    });
  }

  function drawComponents(ctx, state) {
    state.components.forEach(function (comp) {
      ctx.save();
      ctx.translate(comp.x, comp.y);
      ctx.rotate((comp.rotation * Math.PI) / 180);
      ctx.scale(comp.scale, comp.scale);
      drawSymbol(ctx, comp.libraryId, libById(booted, comp.libraryId).w || 28, state.colors, comp.outline || 1.5);
      ctx.restore();
    });
  }

  function drawLabels(ctx, state) {
    state.labels.forEach(function (lab) {
      ctx.save();
      ctx.translate(lab.x, lab.y);
      ctx.rotate((lab.rotation * Math.PI) / 180);
      ctx.fillStyle = lab.color || state.colors.text;
      ctx.font = lab.size + "px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lab.text, 0, 0);
      ctx.restore();
    });
  }

  function punch(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    state.holes.forEach(function (hole) {
      if (!hole.cutOutside && !holeContained(state, hole)) return;
      if (hole.shape === "svg") {
        ctx.save();
        ctx.translate(hole.x, hole.y);
        ctx.scale(hole.size / 24, hole.size / 24);
        ctx.translate(-12, -12);
        ctx.fill(new Path2D(hole.pathD || DEFAULT_SVG));
        ctx.restore();
        return;
      }
      traceVector(ctx, hole);
      ctx.fill();
    });
    state.paths.forEach(function (path) {
      if (path.role !== "cut" || path.points.length < 2) return;
      strokePath(ctx, path, "#000");
    });
    ctx.restore();
  }

  function traceVector(ctx, hole) {
    const s = hole.size / 2;
    ctx.beginPath();
    if (hole.shape === "square") ctx.rect(hole.x - s, hole.y - s, hole.size, hole.size);
    else if (hole.shape === "roundrect") roundedPath(ctx, hole.x - s, hole.y - s, hole.size, hole.size, s * 0.4);
    else if (hole.shape === "hex") polygon(ctx, hole.x, hole.y, s, 6, -Math.PI / 2);
    else if (hole.shape === "triangle") polygon(ctx, hole.x, hole.y, s, 3, -Math.PI / 2);
    else ctx.arc(hole.x, hole.y, s, 0, Math.PI * 2);
  }

  function roundedPath(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function polygon(ctx, x, y, radius, sides, rot) {
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * radius;
      const py = y + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawGrid(ctx, state) {
    if (!state.grid.visible) return;
    const step = state.grid.major / Math.max(1, state.grid.minor);
    ctx.save();
    ctx.lineWidth = 1;
    for (let x = 0; x <= state.workRes; x += step) {
      ctx.strokeStyle = Math.round(x / state.grid.major) * state.grid.major === Math.round(x) ? "rgba(125,139,154,0.55)" : "rgba(125,139,154,0.2)";
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, state.workRes);
      ctx.stroke();
    }
    for (let y = 0; y <= state.workRes; y += step) {
      ctx.strokeStyle = Math.round(y / state.grid.major) * state.grid.major === Math.round(y) ? "rgba(125,139,154,0.55)" : "rgba(125,139,154,0.2)";
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(state.workRes, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlock(ctx, state) {
    ctx.save();
    ctx.strokeStyle = "#e08a3c";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(state.flock.x, state.flock.y, state.flock.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(state.flock.x - 8, state.flock.y);
    ctx.lineTo(state.flock.x + 8, state.flock.y);
    ctx.moveTo(state.flock.x, state.flock.y - 8);
    ctx.lineTo(state.flock.x, state.flock.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawPenChrome(ctx, state) {
    ctx.save();
    ctx.strokeStyle = "#eeeae3";
    ctx.fillStyle = "#e08a3c";
    state.paths.forEach(function (path) {
      path.points.forEach(function (pt) {
        ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        if (!pt.corner) {
          ctx.beginPath();
          ctx.moveTo(pt.x + pt.hx1, pt.y + pt.hy1);
          ctx.lineTo(pt.x + pt.hx2, pt.y + pt.hy2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pt.x + pt.hx2, pt.y + pt.hy2, 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
    });
    ctx.restore();
  }

  function drawSymbol(ctx, id, size, colors, outline) {
    const s = size / 2;
    ctx.save();
    ctx.lineWidth = outline || 1.5;
    ctx.strokeStyle = colors.silk;
    ctx.fillStyle = colors.trace;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (id === "capacitor") {
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.7); ctx.lineTo(-s, s * 0.7);
      ctx.moveTo(-s * 0.45, -s * 0.7); ctx.lineTo(-s * 0.45, s * 0.7);
      ctx.moveTo(s * 0.45, -s * 0.7); ctx.lineTo(s * 0.45, s * 0.7);
      ctx.moveTo(s, -s * 0.7); ctx.lineTo(s, s * 0.7);
      ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.45, 0);
      ctx.moveTo(s * 0.45, 0); ctx.lineTo(s, 0);
      ctx.stroke();
    } else if (id === "bulb" || id === "led") {
      ctx.beginPath();
      ctx.arc(0, -2, s * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, s * 0.35); ctx.lineTo(-4, s);
      ctx.moveTo(4, s * 0.35); ctx.lineTo(4, s);
      ctx.moveTo(-s * 0.3, 0); ctx.lineTo(s * 0.3, 0);
      ctx.stroke();
    } else if (id === "ic") {
      ctx.strokeRect(-s * 0.7, -s * 0.55, s * 1.4, s * 1.1);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.7, i * 4); ctx.lineTo(-s, i * 4);
        ctx.moveTo(s * 0.7, i * 4); ctx.lineTo(s, i * 4);
        ctx.stroke();
      }
    } else if (id === "connector") {
      ctx.strokeRect(-s, -s * 0.45, s * 1.4, s * 0.9);
      for (let i = 0; i < 4; i++) ctx.strokeRect(-s * 0.7 + i * 8, -3, 5, 6);
    } else if (id === "crystal") {
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.55, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.55, 0); ctx.closePath();
      ctx.stroke();
    } else if (id === "transistor") {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      ctx.moveTo(0, s * 0.55); ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.4, -s * 0.2); ctx.lineTo(-s, -s * 0.55);
      ctx.moveTo(s * 0.4, -s * 0.2); ctx.lineTo(s, -s * 0.55);
      ctx.stroke();
    } else if (id === "via") {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (id === "diode") {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.45); ctx.lineTo(s * 0.35, 0); ctx.lineTo(-s * 0.4, s * 0.45); ctx.closePath();
      ctx.moveTo(s * 0.45, -s * 0.45); ctx.lineTo(s * 0.45, s * 0.45);
      ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.4, 0);
      ctx.moveTo(s * 0.45, 0); ctx.lineTo(s, 0);
      ctx.stroke();
    } else if (id === "inductor") {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      for (let i = 0; i < 4; i++) ctx.arc(-s + 6 + i * 8, 0, 4, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.strokeRect(-s * 0.8, -s * 0.35, s * 1.6, s * 0.7);
      ctx.beginPath();
      ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.8, 0);
      ctx.moveTo(s * 0.8, 0); ctx.lineTo(s, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function importImage(boot, file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      const s = boot.state;
      snapshot(boot);
      const canvas = document.createElement("canvas");
      canvas.width = s.workRes;
      canvas.height = s.workRes;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const mask = new Uint8Array(canvas.width * canvas.height);
      for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 16 ? 1 : 0;
      s.imageMask = mask;
      if (!s.lockBase) s.baseShape = true;
      recomputeMask(s);
      if ($("toggle-base")) $("toggle-base").checked = true;
      URL.revokeObjectURL(url);
      status("Alpha mask from " + file.name);
      render(boot);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      root.SFD.toast("Could not read image");
    };
    img.src = url;
  }

  async function exportPng(boot, mode) {
    const canvas = paintMode(boot.state, boot.state.exportRes, mode);
    const blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/png"); });
    root.SFD.downloadBlob(blob, boot.state.appId + "-" + mode + ".png");
  }

  function rasterSolid(state, res) {
    const mask = new Uint8Array(res * res);
    const sw = state.workRes;
    for (let y = 0; y < res; y++) {
      const wy = ((y + 0.5) * sw) / res;
      for (let x = 0; x < res; x++) {
        const wx = ((x + 0.5) * sw) / res;
        if (!maskAt(state, wx, wy)) continue;
        if (occupiedCut(state, wx, wy)) continue;
        mask[y * res + x] = 1;
      }
    }
    return mask;
  }

  function occupiedCut(state, x, y) {
    for (let i = 0; i < state.holes.length; i++) {
      const hole = state.holes[i];
      if (!hole.cutOutside && !holeContained(state, hole)) continue;
      if (holeHits(hole, x, y)) return true;
    }
    const cuts = state.paths.filter(function (p) { return p.role === "cut"; });
    for (let i = 0; i < cuts.length; i++) {
      const pts = samplePath(cuts[i], 8);
      for (let p = 0; p < pts.length; p++) {
        if (Math.hypot(pts[p].x - x, pts[p].y - y) <= cuts[i].width / 2) return true;
      }
    }
    return false;
  }

  async function exportDisplacement(boot) {
    const res = boot.state.exportRes;
    const solid = rasterSolid(boot.state, res);
    const dist = geo().chamferDistance(solid, res, res, boot.state.disp.algorithm);
    const bytes = geo().distanceToBytes(dist, boot.state.disp.strength);
    const canvas = document.createElement("canvas");
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(res, res);
    for (let i = 0; i < bytes.length; i++) {
      const v = bytes[i];
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/png"); });
    root.SFD.downloadBlob(blob, boot.state.appId + "-displacement.png");
  }

  function buildManifest(state) {
    const nets = [];
    const hooks = [];
    state.paths.forEach(function (path, index) {
      if (path.role !== "trace" || path.points.length < 2) return;
      const pts = samplePath(path, 8);
      const mid = Math.floor(pts.length / 2);
      const dive = pts[mid] || pts[0];
      const net = {
        id: "N" + (index + 1),
        controls: pts.map(function (p) { return [round4(p.x), round4(p.y), 0]; }),
        jump: { from: Math.max(0, mid - 1), to: Math.min(pts.length - 1, mid + 1), point: [round4(dive.x), round4(dive.y), -1] },
        side_curve: !!state.sideCurve,
      };
      nets.push(net);
      [0.25, 0.5, 0.75].forEach(function (t, hook) {
        hooks.push({ net: net.id, hook_index: hook, position_t: t, keyframable: true, driver_ready: true, point_light: true });
      });
    });
    return {
      format: "mpcb",
      version: "1.0",
      author: state.author,
      app: state.appId,
      colors: {
        board: state.colors.board,
        trace: state.colors.trace,
        pad: state.colors.pad,
        hole: state.colors.hole,
        text: state.colors.text,
        label: state.colors.silk,
        silk: state.colors.silk,
      },
      export_settings: {
        resolution: state.exportRes,
        seamless: state.seamless,
        base_shape: state.baseShape,
        work_resolution: state.workRes,
        grid: state.grid,
        scatter: state.scatter,
      },
      components: state.components.map(function (c) {
        const lib = libById(booted, c.libraryId);
        return {
          name: c.name,
          library_mesh: c.libraryId,
          position: [round4(c.x), round4(c.y), 0],
          rotation: round4(c.rotation),
          scale: [c.scale, c.scale, 1],
          mesh_hint: lib.mesh_hint || "generic",
          outline: c.outline,
          boundary: c.boundary,
          id: c.id,
        };
      }),
      labels: state.labels.map(function (lab) {
        return {
          text: lab.text,
          position: [round4(lab.x), round4(lab.y)],
          font: "Segoe UI",
          colour: lab.color,
          rotation: lab.rotation,
          size: lab.size,
          texture_only: true,
          id: lab.id,
        };
      }),
      holes: state.holes,
      paths: state.paths,
      nets: nets,
      simulator_hooks: hooks,
      mask: { width: state.workRes, height: state.workRes, b64: mpcb().u8ToB64(state.mask) },
      image_mask: state.imageMask ? mpcb().u8ToB64(state.imageMask) : null,
      text_scatter: state.textScatter,
    };
  }

  function round4(n) {
    return Math.round(n * 10000) / 10000;
  }

  function buildMesh(state, res) {
    const solid = rasterSolid(state, res);
    const pitch = res >= 1024 ? 8 : 4;
    const objects = [mpcb().boardFromMask(solid, res, res, pitch)];
    const trace = { name: "trace", verts: [], faces: [] };
    const k = res / state.workRes;
    state.paths.forEach(function (path) {
      if (path.role !== "trace") return;
      const pts = samplePath(path, 10).map(function (p) { return { x: p.x * k, y: p.y * k }; });
      const gap = Math.max(1, Math.floor(pts.length * 0.08));
      const ribbon = mpcb().ribbonFromPoints("trace", pts, path.width * k, res, res, gap);
      trace.verts = trace.verts.concat(ribbon.verts);
      const shift = trace.faces.length ? trace.verts.length - ribbon.verts.length : 0;
      ribbon.faces.forEach(function (face) {
        trace.faces.push(face.map(function (idx) { return idx + (trace.verts.length - ribbon.verts.length); }));
      });
      void shift;
    });
    objects.push(trace);
    const pad = { name: "pad", verts: [], faces: [] };
    state.components.forEach(function (comp) {
      const lib = libById(booted, comp.libraryId);
      (lib.pads || []).forEach(function (p) {
        const ang = (comp.rotation * Math.PI) / 180;
        const px = (comp.x + (p[0] * Math.cos(ang) - p[1] * Math.sin(ang)) * comp.scale) * k;
        const py = (comp.y + (p[0] * Math.sin(ang) + p[1] * Math.cos(ang)) * comp.scale) * k;
        const cell = mpcb().quadAt("pad", px, py, 8 * k * comp.scale, res, res);
        const base = pad.verts.length;
        pad.verts = pad.verts.concat(cell.verts);
        cell.faces.forEach(function (face) {
          pad.faces.push(face.map(function (idx) { return idx + base; }));
        });
      });
    });
    objects.push(pad);
    const hole = { name: "hole", verts: [], faces: [] };
    state.holes.forEach(function (h) {
      const scaled = { x: h.x * k, y: h.y * k, size: h.size * k, shape: h.shape };
      const ring = mpcb().ringPart("hole", scaled, res, res, 14);
      const base = hole.verts.length;
      hole.verts = hole.verts.concat(ring.verts);
      ring.faces.forEach(function (face) {
        hole.faces.push(face.map(function (idx) { return idx + base; }));
      });
    });
    objects.push(hole);
    const text = { name: "text", verts: [], faces: [] };
    const label = { name: "label", verts: [], faces: [] };
    state.labels.forEach(function (lab) {
      const tq = mpcb().quadAt("text", lab.x * k, lab.y * k, lab.size * k, res, res);
      const base = text.verts.length;
      text.verts = text.verts.concat(tq.verts);
      tq.faces.forEach(function (face) { text.faces.push(face.map(function (idx) { return idx + base; })); });
      const lq = mpcb().quadAt("label", lab.x * k, lab.y * k + lab.size * k, Math.max(2, lab.size * 0.25 * k), res, res);
      const lb = label.verts.length;
      label.verts = label.verts.concat(lq.verts);
      lq.faces.forEach(function (face) { label.faces.push(face.map(function (idx) { return idx + lb; })); });
    });
    objects.push(text, label);
    return objects;
  }

  async function exportMpcb(boot) {
    const state = boot.state;
    const res = state.exportRes;
    const manifest = buildManifest(state);
    const obj = mpcb().buildObj(buildMesh(state, res));
    const mtl = mpcb().buildMtl(manifest.colors);
    const texture = await canvasPngBytes(paintMode(state, res, "back"));
    const thumbCanvas = paintMode(state, res, "combined");
    const thumbnail = await canvasPngBytes(thumbCanvas);
    const blob = mpcb().packMpcb({ manifest: manifest, obj: obj, mtl: mtl, texture: texture, thumbnail: thumbnail });
    root.SFD.downloadBlob(blob, state.appId + ".mpcb");
    status("Exported .mpcb");
  }

  function canvasPngBytes(canvas) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        blob.arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); });
      }, "image/png");
    });
  }

  function importMpcb(boot, file) {
    file.arrayBuffer().then(function (buf) {
      return mpcb().unpackMpcb(buf);
    }).then(function (pack) {
      const m = pack.manifest;
      if (!m || m.format !== "mpcb") throw new Error("Not an mpcb archive");
      snapshot(boot);
      const s = boot.state;
      s.author = m.author || s.author;
      if (m.colors) {
        COLOR_KEYS.forEach(function (key) {
          if (m.colors[key]) s.colors[key] = m.colors[key];
        });
        if (m.colors.label && !m.colors.silk) s.colors.silk = m.colors.label;
      }
      if (m.export_settings) {
        s.exportRes = m.export_settings.resolution || s.exportRes;
        s.seamless = s.lockSeamless ? true : !!m.export_settings.seamless;
        s.baseShape = s.lockBase ? false : m.export_settings.base_shape !== false;
        if (m.export_settings.grid) s.grid = m.export_settings.grid;
        if (m.export_settings.scatter) s.scatter = m.export_settings.scatter;
        if (m.export_settings.work_resolution && m.export_settings.work_resolution !== s.workRes) {
          s.workRes = m.export_settings.work_resolution;
        }
      }
      s.components = (m.components || []).map(function (c) {
        return {
          id: c.id || uid(),
          libraryId: c.library_mesh,
          name: c.name,
          x: c.position[0],
          y: c.position[1],
          rotation: c.rotation || 0,
          scale: (c.scale && c.scale[0]) || 1,
          outline: c.outline != null ? c.outline : s.scatter.outline,
          boundary: c.boundary != null ? c.boundary : s.scatter.boundary,
        };
      });
      s.labels = (m.labels || []).map(function (lab) {
        return {
          id: lab.id || uid(),
          text: lab.text,
          x: lab.position[0],
          y: lab.position[1],
          rotation: lab.rotation || 0,
          size: lab.size || 13,
          color: lab.colour || s.colors.text,
        };
      });
      s.holes = m.holes || [];
      s.paths = m.paths || [];
      if (m.mask && m.mask.b64) {
        s.mask = mpcb().b64ToU8(m.mask.b64);
        s.workRes = m.mask.width || s.workRes;
      }
      s.imageMask = m.image_mask ? mpcb().b64ToU8(m.image_mask) : null;
      if (m.text_scatter) s.textScatter = m.text_scatter;
      s.flock.x = s.workRes / 2;
      s.flock.y = s.workRes / 2;
      resizeCanvas(s);
      syncControls(s);
      boot.dirty = true;
      boardCacheKey = "";
      status("Imported " + file.name);
      render(boot);
    }).catch(function (err) {
      root.SFD.toast(err.message || "Import failed");
    });
  }

  root.SFDPcb = {
    mount: mount,
    drawSymbol: drawSymbol,
    buildManifest: buildManifest,
    rasterSolid: rasterSolid,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
