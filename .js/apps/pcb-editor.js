/**
 * Sci-Fi Designer Studio — PCB Editor & MPCB Studio (pcb-editor.js)
 * Precision 2D CAD workstation:
 * - Top Toolbar Pan Lock toggle (Spacebar bypass)
 * - Floating Confirmation HUD (✓ / ✕) for line & bus drawing
 * - Precision Vector Polyline Bus Engine (45°/90° chamfers, not spline)
 * - Predefined Bus Stamping Gallery & Custom SVG Bus Importer (auto-naming bus_*_suffix)
 * - Decoupled Custom Bus Width, Multi-Color Gradient & Inline Core Glow
 * - Hardware Connector Heads (Start/Finish) & Independent Scatter Heads
 * - Interactive Bus Node Vertex Editor & Procedural Bus Randomizer
 * - Accordion tool shelf, top-down component thumbnails, Photoshop bezier pen,
 *   geometrical hole cutter, trace snapping, touch gestures, undo/redo,
 *   and Blender MPCB vertex group separation.
 */

(function () {
  'use strict';

  // State Model
  var lifecycle = new AbortController();
  var renderFrame = 0;
  window.addEventListener('studio:appwillchange', function () { lifecycle.abort(, { signal: lifecycle.signal }); if (renderFrame) cancelAnimationFrame(renderFrame); }, { once: true });

  var state = {
    board: {
      width: 160.0, // mm
      height: 100.0, // mm
      thickness: 1.6,
      outline: [
        { x: 10, y: 10, cp1: null, cp2: null },
        { x: 150, y: 10, cp1: null, cp2: null },
        { x: 150, y: 90, cp1: null, cp2: null },
        { x: 10, y: 90, cp1: null, cp2: null }
      ]
    },
    holes: [], // Geometrical screw holes and cutouts
    colors: {
      substrate: '#101622',
      outline: '#d97706',
      traces: '#d97706',
      silkscreen: '#f8fafc'
    },
    isSeamlessMode: false,
    panLock: true, // Pan Lock defaults to ON to prevent canvas sliding during vector editing
    spaceHeld: false,
    view: {
      zoom: 3.5, // pixels per mm
      panX: 80,
      panY: 60,
      showGrid: true,
      snapToGrid: true,
      gridSize: 2.54
    },
    activeLayer: 'components',
    activeTool: 'select', // 'select', 'pen', 'hole', 'bus', 'trace', 'scatter'
    penSubMode: 'corner', // 'corner', 'bezier', 'fillet'
    filletRadius: 4.0,
    traceSnap: true,
    tracePairs: 2,
    traceRouteMode: 'ortho45',
    layers: {
      reference: { visible: true, opacity: 0.4, image: null },
      outline: { visible: true, locked: false },
      traces: { visible: true, locked: false },
      components: { visible: true, locked: false },
      silkscreen: { visible: true, locked: false }
    },
    components: [],
    traces: [],
    buses: [], // Vector Polyline Bus Networks
    scatterHeads: [], // Independent unattached terminal heads
    vias: [],
    selectedItem: null,
    selectedItemType: null, // 'component', 'trace', 'bus', 'anchor', 'hole', 'bezier_handle', 'scatter_head'
    selectedAnchorIndex: -1,
    selectedHandleType: null, // 'cp1' or 'cp2'
    selectedBus: null,
    selectedBusNodeIndex: -1,
    isBusNodeEditActive: false,
    isScatterHeadsActive: false,
    activeBusStampPreset: null,
    busStampCounters: {
      straight: 1,
      chamfer: 1,
      zstep: 1,
      fanout: 1,
      dualdogleg: 1,
      custom: 1
    },
    componentLibrary: [],
    flocks: {
      flock1: { name: 'Compute Array', count: 18, radius: 45, compIds: ['mcu_qfp64', 'bga_neural_core'] },
      flock2: { name: 'Power Decoupling', count: 12, radius: 35, compIds: ['cap_radial_100uf', 'cap_smd_0805'] },
      flock3: { name: 'Peripheral Diodes', count: 14, radius: 40, compIds: ['diode_sod123', 'res_smd_0603'] }
    },
    busConfig: {
      count: 8,
      spacing: 1.2,
      width: 0.5,
      customWidth: 1.6, // Decoupled custom bus width (mm)
      capMode: 'merged_rect', // 'merged_rect', 'individual_vias', 'individual_heads', 'center_only'
      mergeEndCaps: true, // option to merge terminals together into rectangle covering all track ends
      gradientStart: '#f59e0b',
      gradientFinish: '#06b6d4',
      glowColor: '#38bdf8',
      glowRadius: 8,
      startHead: 'via',
      endHead: 'pin',
      headSize: 2.8
    },
    holeConfig: {
      preset: 'circle_m3',
      radius: 1.6, // Ø 3.2mm
      shape: 'circle',
      edgeMargin: 4.0
    },
    // Active Drawing Vector Route
    activeRoute: {
      isRouting: false,
      type: 'trace', // 'trace' or 'bus'
      points: [],
      currentCursorMm: { x: 0, y: 0 }
    },
    dragStartPos: null,
    isPanning: false,
    panStart: { x: 0, y: 0 },
    // Touch tracking
    touchDistStart: 0,
    touchZoomStart: 3.5
  };

  // Undo / Redo Command History Stack
  var historyStack = [];
  var historyIndex = -1;
  var maxHistory = 35;

  var canvas, ctx;
  var spatialIndex = typeof RBush !== 'undefined' ? new RBush(9) : null;

  function init() {
    canvas = document.getElementById('pcb-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { signal: lifecycle.signal });

    loadComponentLibrary();
    setupPanLockToggle();
    setupFloatingTraceHUD();
    setupAccordionShelf();
    setupColorPickers();
    setupHoleCutterControls();
    setupPenControls();
    setupBusControls();
    setupTraceRouterControls();
    setupCanvasEvents();
    setupTouchGestures();
    setupUndoRedo();
    setupExportEvents();

    seedInitialDemoBoard();
    saveHistoryState('Initial State');

    requestAnimationFrame(renderLoop);
  }

  function resizeCanvas() {
    var container = document.getElementById('canvas-container');
    if (!container || !canvas) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
  }

  // Millimeter to Screen Canvas conversion
  function mmToScreen(x, y) {
    return {
      x: canvas.width * 0.5 + (x - state.board.width * 0.5) * state.view.zoom + state.view.panX,
      y: canvas.height * 0.5 + (y - state.board.height * 0.5) * state.view.zoom + state.view.panY
    };
  }

  // Screen to Millimeter conversion
  function screenToMm(sx, sy) {
    var mmX = (sx - canvas.width * 0.5 - state.view.panX) / state.view.zoom + state.board.width * 0.5;
    var mmY = (sy - canvas.height * 0.5 - state.view.panY) / state.view.zoom + state.board.height * 0.5;

    if (state.view.snapToGrid) {
      var g = state.view.gridSize;
      mmX = Math.round(mmX / g) * g;
      mmY = Math.round(mmY / g) * g;
    }
    return { x: mmX, y: mmY };
  }

  // Setup Pan Lock Toggle
  function setupPanLockToggle() {
    var btnPanLock = document.getElementById('btn-pan-lock');
    var labelPanLock = document.getElementById('label-pan-lock');

    if (btnPanLock) {
      btnPanLock.addEventListener('click', function () {
        state.panLock = !state.panLock;
        updatePanLockUI();
        if (window.showStudioToast) {
          window.showStudioToast(state.panLock ? 'Pan LOCKED (Hold Spacebar to pan view)' : 'Pan UNLOCKED (Free canvas dragging)');
        }
      });
    }

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && !state.spaceHeld) {
        state.spaceHeld = true;
        if (canvas) canvas.style.cursor = 'grab';
      }
    });

    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space') {
        state.spaceHeld = false;
        if (canvas) canvas.style.cursor = 'default';
      }
    });

    updatePanLockUI();
  }

  function updatePanLockUI() {
    var btnPanLock = document.getElementById('btn-pan-lock');
    var labelPanLock = document.getElementById('label-pan-lock');
    if (!btnPanLock || !labelPanLock) return;

    if (state.panLock) {
      btnPanLock.classList.add('pan-locked');
      labelPanLock.textContent = 'Pan: LOCKED';
      btnPanLock.title = 'Pan is LOCKED: dragging on canvas will edit lines and outlines without sliding. Hold Spacebar to bypass.';
    } else {
      btnPanLock.classList.remove('pan-locked');
      labelPanLock.textContent = 'Pan: UNLOCKED';
      btnPanLock.title = 'Pan is UNLOCKED: dragging on canvas will pan the viewport.';
    }
  }

  // Floating Confirmation HUD (✓ / ✕)
  function setupFloatingTraceHUD() {
    var hud = document.getElementById('floating-trace-hud');
    var btnConfirm = document.getElementById('hud-btn-confirm');
    var btnCancel = document.getElementById('hud-btn-cancel');

    if (btnConfirm) {
      btnConfirm.addEventListener('click', commitActiveRoute);
    }
    if (btnCancel) {
      btnCancel.addEventListener('click', cancelActiveRoute);
    }

    window.addEventListener('keydown', function (e) {
      if (state.activeRoute.isRouting) {
        if (e.key === 'Enter') {
          e.preventDefault(, { signal: lifecycle.signal });
          commitActiveRoute();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelActiveRoute();
        }
      }
    });
  }

  function showFloatingHUD(sx, sy) {
    var hud = document.getElementById('floating-trace-hud');
    if (!hud) return;
    hud.style.left = Math.max(10, Math.min(window.innerWidth - 180, sx + 15)) + 'px';
    hud.style.top = Math.max(60, sy - 36) + 'px';
    hud.style.display = 'flex';
  }

  function hideFloatingHUD() {
    var hud = document.getElementById('floating-trace-hud');
    if (hud) hud.style.display = 'none';
  }

  function commitActiveRoute() {
    if (!state.activeRoute.isRouting || state.activeRoute.points.length < 2) {
      cancelActiveRoute();
      return;
    }

    var pts = state.activeRoute.points.slice();

    if (state.activeRoute.type === 'bus') {
      var newBus = {
        id: 'bus_manual_' + Date.now(),
        name: 'bus_manual_' + (state.buses.length + 1),
        type: 'vector_bus',
        points: pts,
        linesCount: state.busConfig.count,
        spacing: state.busConfig.spacing,
        width: state.busConfig.customWidth,
        gradientStart: state.busConfig.gradientStart,
        gradientFinish: state.busConfig.gradientFinish,
        glowColor: state.busConfig.glowColor,
        glowRadius: state.busConfig.glowRadius,
        startHead: state.busConfig.startHead,
        endHead: state.busConfig.endHead,
        headSize: state.busConfig.headSize,
        capMode: state.busConfig.capMode || 'merged_rect',
        mergeEndCaps: state.busConfig.mergeEndCaps !== false
      };
      state.buses.push(newBus);
      selectItem(newBus, 'bus');
      saveHistoryState('Commit Vector Bus');
      if (window.showStudioToast) window.showStudioToast('Committed vector bus with ' + newBus.linesCount + ' lines & connector heads');
    } else {
      var newTrace = {
        id: 'trace_' + Date.now(),
        points: pts,
        width: state.busConfig.width,
        style: state.traceRouteMode
      };
      state.traces.push(newTrace);
      selectItem(newTrace, 'trace');
      saveHistoryState('Commit Route Trace');
      if (window.showStudioToast) window.showStudioToast('Committed trace path');
    }

    state.activeRoute.isRouting = false;
    state.activeRoute.points = [];
    hideFloatingHUD();
  }

  function cancelActiveRoute() {
    state.activeRoute.isRouting = false;
    state.activeRoute.points = [];
    hideFloatingHUD();
    if (window.showStudioToast) window.showStudioToast('Cancelled route');
  }

  // Load Component Library JSON with thumbnail mapping
  function loadComponentLibrary() {
    window.StudioDBBridge.getComponents()
      .then(function (components) {
        state.componentLibrary = Array.isArray(components) ? components : [];
        populateComponentDrawer();
      })
      .catch(function () {
        StudioCommon.scanAssets(null, function (res) {
          state.componentLibrary = res.assets || [];
          populateComponentDrawer();
        });
      });
  }

  // Populate component library drawer with top-down image thumbnails
  function populateComponentDrawer() {
    var drawer = document.getElementById('component-drawer');
    if (!drawer) return;
    drawer.innerHTML = '';

    state.componentLibrary.forEach(function (comp) {
      var card = document.createElement('div');
      card.className = 'component-thumb-card';
      card.setAttribute('draggable', 'true');
      card.setAttribute('data-id', comp.id);
      card.title = comp.name + ' (' + comp.packageType + ' ' + (comp.pinCount || '') + ' pins) - Click or Drag to place';

      var img = document.createElement('img');
      img.className = 'component-thumb-img';
      img.src = (window.parent !== window ? '../contents/' : 'contents/') + comp.id + '.png';
      img.alt = comp.name;
      img.onerror = function () {
        img.style.display = 'none';
        card.insertAdjacentHTML('afterbegin', '<div style="width:100%; height:48px; background:#1e293b; border-radius:3px; display:flex; align-items:center; justify-content:center; font-size:10px; color:#94a3b8;">' + comp.packageType + '</div>');
      };

      var title = document.createElement('div');
      title.className = 'component-thumb-title';
      title.textContent = comp.name;

      var meta = document.createElement('div');
      meta.className = 'component-thumb-meta';
      var fp = comp.footprint || { width: 10, height: 10 };
      meta.textContent = fp.width + '×' + fp.height + ' mm · ' + (comp.pinCount || 2) + 'P';

      card.appendChild(img);
      card.appendChild(title);
      card.appendChild(meta);

      // Drag and drop onto canvas
      card.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', comp.id);
      });

      // Direct click to place at board center
      card.addEventListener('click', function () {
        var compDef = comp;
        var newComp = {
          id: 'comp_' + Date.now(),
          defId: compDef.id,
          name: compDef.name,
          designator: getNextDesignator(compDef.packageType),
          x: state.board.width * 0.5 + (Math.random() - 0.5) * 20,
          y: state.board.height * 0.5 + (Math.random() - 0.5) * 20,
          rotation: 0,
          width: fp.width,
          height: fp.height,
          color: compDef.color || '#1e2430',
          pinCount: compDef.pinCount || 2,
          packageType: compDef.packageType || 'SMD'
        };
        state.components.push(newComp);
        reindexSpatial();
        selectItem(newComp, 'component');
        saveHistoryState('Add Component ' + newComp.designator);
        if (window.showStudioToast) window.showStudioToast('Placed ' + newComp.designator + ' (' + newComp.name + ')');
      });

      drawer.appendChild(card);
    });
  }

  function getNextDesignator(pkg) {
    var prefix = 'U';
    if (pkg === 'CAN' || pkg === 'SMD_CAP') prefix = 'C';
    else if (pkg === 'SOD' || pkg === 'LED') prefix = 'D';
    else if (pkg === 'RES') prefix = 'R';
    else if (pkg === 'HEADER' || pkg === 'TERM') prefix = 'J';
    else if (pkg === 'IND') prefix = 'L';

    var count = state.components.filter(function (c) {
      return c.designator && c.designator.indexOf(prefix) === 0;
    }).length;
    return prefix + (count + 1);
  }

  // Accordion Tool Shelf System
  function setupAccordionShelf() {
    var tools = [
      { id: 'select', btn: 'tool-btn-select', pane: 'pane-select' },
      { id: 'pen', btn: 'tool-btn-pen', pane: 'pane-pen' },
      { id: 'hole', btn: 'tool-btn-hole', pane: 'pane-hole' },
      { id: 'bus', btn: 'tool-btn-bus', pane: 'pane-bus' },
      { id: 'trace', btn: 'tool-btn-trace', pane: 'pane-trace' },
      { id: 'scatter', btn: 'tool-btn-scatter', pane: 'pane-scatter' }
    ];

    tools.forEach(function (t) {
      var btnEl = document.getElementById(t.btn);
      if (!btnEl) return;
      btnEl.addEventListener('click', function () {
        setActiveTool(t.id);
      });
    });

    // Layer buttons
    var layerBtns = document.querySelectorAll('#layer-list button[data-layer]');
    layerBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var layerKey = b.getAttribute('data-layer');
        setActiveLayer(layerKey);
        // Automatically switch and expand matching tool accordion pane!
        if (layerKey === 'components') setActiveTool('select');
        else if (layerKey === 'traces') setActiveTool('bus');
        else if (layerKey === 'outline') setActiveTool('pen');
      });
    });

    // Viewport toolbar buttons
    var btnResetView = document.getElementById('btn-reset-view');
    if (btnResetView) {
      btnResetView.addEventListener('click', function () {
        state.view.zoom = 3.5;
        state.view.panX = 80;
        state.view.panY = 60;
        document.getElementById('hud-zoom').textContent = '100%';
      });
    }

    var btnGrid = document.getElementById('btn-grid-toggle');
    if (btnGrid) {
      btnGrid.addEventListener('click', function () {
        state.view.showGrid = !state.view.showGrid;
        btnGrid.textContent = state.view.showGrid ? 'Grid: ON' : 'Grid: OFF';
      });
    }

    var btnSnap = document.getElementById('btn-snap-toggle');
    if (btnSnap) {
      btnSnap.addEventListener('click', function () {
        state.view.snapToGrid = !state.view.snapToGrid;
        btnSnap.textContent = state.view.snapToGrid ? 'Snap: ON' : 'Snap: OFF';
      });
    }
  }

  function setActiveTool(toolId) {
    state.activeTool = toolId;
    cancelActiveRoute();
    state.activeBusStampPreset = null;
    state.isScatterHeadsActive = false;
    updateScatterHeadsButtonUI();

    var toolMap = {
      'select': { btn: 'tool-btn-select', pane: 'pane-select', layer: 'components' },
      'pen': { btn: 'tool-btn-pen', pane: 'pane-pen', layer: 'outline' },
      'hole': { btn: 'tool-btn-hole', pane: 'pane-hole', layer: 'outline' },
      'bus': { btn: 'tool-btn-bus', pane: 'pane-bus', layer: 'traces' },
      'trace': { btn: 'tool-btn-trace', pane: 'pane-trace', layer: 'traces' },
      'scatter': { btn: 'tool-btn-scatter', pane: 'pane-scatter', layer: 'components' }
    };

    if (!toolMap[toolId]) return;

    // Update active icon
    document.querySelectorAll('.tool-icon-btn').forEach(function (b) { b.classList.remove('active'); });
    var activeBtn = document.getElementById(toolMap[toolId].btn);
    if (activeBtn) activeBtn.classList.add('active');

    // Update accordion pane: remove both active and open, then add active and open
    document.querySelectorAll('.tool-accordion-pane').forEach(function (p) {
      p.classList.remove('active');
      p.classList.remove('open');
      p.style.display = 'none';
    });
    var targetPane = document.getElementById(toolMap[toolId].pane);
    if (targetPane) {
      targetPane.classList.add('active');
      targetPane.classList.add('open');
      targetPane.style.display = 'flex';
      targetPane.style.flexDirection = 'column';
    }

    // Synchronize active layer
    if (toolMap[toolId].layer) {
      setActiveLayer(toolMap[toolId].layer);
    }
  }

  function setActiveLayer(layerKey) {
    state.activeLayer = layerKey;
    var nameEl = document.getElementById('layer-active-name');
    if (nameEl) {
      nameEl.textContent = layerKey.charAt(0).toUpperCase() + layerKey.slice(1);
    }

    var layerBtns = document.querySelectorAll('#layer-list button[data-layer]');
    layerBtns.forEach(function (b) {
      if (b.getAttribute('data-layer') === layerKey) {
        b.classList.add('active', 'btn-primary');
      } else {
        b.classList.remove('active', 'btn-primary');
      }
    });

    var modeInd = document.getElementById('mode-indicator');
    if (modeInd) {
      modeInd.textContent = 'Active Layer: ' + layerKey.toUpperCase() + ' (Selector Focus: ' + layerKey + ')';
    }
  }

  // Setup Board & Trace Color Pickers
  function setupColorPickers() {
    var colSub = document.getElementById('col-substrate');
    var colOut = document.getElementById('col-outline');
    var colTr = document.getElementById('col-traces');
    var colSilk = document.getElementById('col-silkscreen');

    if (colSub) colSub.addEventListener('input', function (e) { state.colors.substrate = e.target.value; });
    if (colOut) colOut.addEventListener('input', function (e) { state.colors.outline = e.target.value; });
    if (colTr) colTr.addEventListener('input', function (e) { state.colors.traces = e.target.value; });
    if (colSilk) colSilk.addEventListener('input', function (e) { state.colors.silkscreen = e.target.value; });

    var btnSeamless = document.getElementById('btn-toggle-seamless-board');
    if (btnSeamless) {
      btnSeamless.addEventListener('click', function () {
        state.isSeamlessMode = !state.isSeamlessMode;
        btnSeamless.textContent = state.isSeamlessMode ? 'Mode: Toroidal Seamless' : 'Mode: Bounded Board';
        var modeInd = document.getElementById('mode-indicator');
        if (modeInd) modeInd.textContent = state.isSeamlessMode ? 'Mode: Seamless Toroidal' : 'Mode: Bounded Board';
        if (window.showStudioToast) {
          window.showStudioToast(state.isSeamlessMode ? 'Seamless Mode: Traces and components wrap toroidally' : 'Bounded Board: Outlines constrain geometry');
        }
      });
    }

    var bwInput = document.getElementById('board-width');
    var bhInput = document.getElementById('board-height');
    if (bwInput) bwInput.addEventListener('change', function (e) {
      state.board.width = parseFloat(e.target.value) || 160;
    });
    if (bhInput) bhInput.addEventListener('change', function (e) {
      state.board.height = parseFloat(e.target.value) || 100;
    });
  }

  // Geometrical Hole Cutter Controls
  function setupHoleCutterControls() {
    var presetSelect = document.getElementById('select-hole-preset');
    if (presetSelect) {
      presetSelect.addEventListener('change', function (e) {
        state.holeConfig.preset = e.target.value;
        var r = 1.6;
        if (e.target.value === 'circle_m2') r = 1.1;
        else if (e.target.value === 'circle_m25') r = 1.35;
        else if (e.target.value === 'circle_m3') r = 1.6;
        else if (e.target.value === 'circle_m4') r = 2.15;
        else if (e.target.value === 'square_slot') r = 2.5;
        else r = 4.0;
        state.holeConfig.radius = r;
        document.getElementById('val-hole-size').textContent = (r * 2).toFixed(1) + ' mm';
        document.getElementById('param-hole-size').value = (r * 2).toFixed(1);
      });
    }

    var sizeInput = document.getElementById('param-hole-size');
    if (sizeInput) {
      sizeInput.addEventListener('input', function (e) {
        var diam = parseFloat(e.target.value);
        state.holeConfig.radius = diam * 0.5;
        document.getElementById('val-hole-size').textContent = diam.toFixed(1) + ' mm';
      });
    }

    var marginInput = document.getElementById('param-edge-margin');
    if (marginInput) {
      marginInput.addEventListener('input', function (e) {
        state.holeConfig.edgeMargin = parseFloat(e.target.value);
        document.getElementById('val-edge-margin').textContent = state.holeConfig.edgeMargin.toFixed(1) + ' mm';
      });
    }

    var btn4Corners = document.getElementById('btn-add-4corner-screws');
    if (btn4Corners) {
      btn4Corners.addEventListener('click', add4CornerMountingHoles);
    }

    var btnClearHoles = document.getElementById('btn-clear-holes');
    if (btnClearHoles) {
      btnClearHoles.addEventListener('click', function () {
        state.holes = [];
        saveHistoryState('Clear Holes');
        if (window.showStudioToast) window.showStudioToast('Removed all screw holes');
      });
    }
  }

  function add4CornerMountingHoles() {
    var m = state.holeConfig.edgeMargin;
    var r = state.holeConfig.radius;
    var w = state.board.width;
    var h = state.board.height;

    state.holes = [
      { id: 'hole_tl', x: m, y: m, radius: r, shape: 'circle' },
      { id: 'hole_tr', x: w - m, y: m, radius: r, shape: 'circle' },
      { id: 'hole_br', x: w - m, y: h - m, radius: r, shape: 'circle' },
      { id: 'hole_bl', x: m, y: h - m, radius: r, shape: 'circle' }
    ];
    saveHistoryState('Add 4-Corner Mounting Screws');
    if (window.showStudioToast) window.showStudioToast('Generated 4-corner mounting screw array');
  }

  // Photoshop Pen Tool Controls
  function setupPenControls() {
    var subModes = ['corner', 'bezier', 'fillet'];
    subModes.forEach(function (mode) {
      var btn = document.getElementById('pen-submode-' + mode);
      if (!btn) return;
      btn.addEventListener('click', function () {
        subModes.forEach(function (m) {
          var b = document.getElementById('pen-submode-' + m);
          if (b) b.classList.remove('active');
        });
        btn.classList.add('active');
        state.penSubMode = mode;
      });
    });

    var filletInput = document.getElementById('param-fillet-radius');
    if (filletInput) {
      filletInput.addEventListener('input', function (e) {
        state.filletRadius = parseFloat(e.target.value);
        document.getElementById('val-fillet-radius').textContent = state.filletRadius.toFixed(1) + ' mm';
      });
    }

    var btnClosePath = document.getElementById('btn-close-path');
    if (btnClosePath) {
      btnClosePath.addEventListener('click', function () {
        if (state.board.outline.length >= 3) {
          saveHistoryState('Close Board Outline');
          if (window.showStudioToast) window.showStudioToast('Board outline path closed');
        }
      });
    }

    var btnClearPath = document.getElementById('btn-clear-path');
    if (btnClearPath) {
      btnClearPath.addEventListener('click', function () {
        state.board.outline = [];
        saveHistoryState('Reset Outline');
      });
    }
  }

  // Precision Vector Bus Engine & Stamping Controls
  function setupBusControls() {
    var busCount = document.getElementById('bus-count');
    var busSpacing = document.getElementById('bus-spacing');
    var customWidthInput = document.getElementById('param-custom-bus-width');

    if (busCount) {
      busCount.addEventListener('input', function (e) {
        state.busConfig.count = parseInt(e.target.value, 10);
        document.getElementById('val-bus-count').textContent = state.busConfig.count + ' Lines';
      });
    }
    if (busSpacing) {
      busSpacing.addEventListener('input', function (e) {
        state.busConfig.spacing = parseFloat(e.target.value);
        document.getElementById('val-bus-spacing').textContent = state.busConfig.spacing.toFixed(1) + ' mm';
      });
    }
    if (customWidthInput) {
      customWidthInput.addEventListener('input', function (e) {
        state.busConfig.customWidth = parseFloat(e.target.value);
        document.getElementById('val-custom-bus-width').textContent = state.busConfig.customWidth.toFixed(1) + ' mm';
        // If a bus is selected, update it directly
        if (state.selectedBus) {
          state.selectedBus.width = state.busConfig.customWidth;
        }
      });
    }

    // Bus Engineering Standards
    var busStandardSelect = document.getElementById('select-bus-standard');
    if (busStandardSelect) {
      busStandardSelect.addEventListener('change', function (e) {
        var std = e.target.value;
        if (std === 'signal') {
          state.busConfig.customWidth = 0.3;
          state.busConfig.linesCount = 8;
          state.busConfig.spacing = 0.6;
        } else if (std === 'data') {
          state.busConfig.customWidth = 0.5;
          state.busConfig.linesCount = 16;
          state.busConfig.spacing = 0.8;
        } else if (std === 'power') {
          state.busConfig.customWidth = 1.6;
          state.busConfig.linesCount = 4;
          state.busConfig.spacing = 1.5;
        } else if (std === 'ground') {
          state.busConfig.customWidth = 2.5;
          state.busConfig.linesCount = 2;
          state.busConfig.spacing = 2.0;
        }
        var wInput = document.getElementById('param-custom-bus-width');
        if (wInput) wInput.value = state.busConfig.customWidth;
        var wLbl = document.getElementById('val-custom-bus-width');
        if (wLbl) wLbl.textContent = state.busConfig.customWidth.toFixed(1) + ' mm';

        var cInput = document.getElementById('bus-count');
        if (cInput) cInput.value = state.busConfig.linesCount;
        var cLbl = document.getElementById('val-bus-count');
        if (cLbl) cLbl.textContent = state.busConfig.linesCount + ' Lines';

        var sInput = document.getElementById('bus-spacing');
        if (sInput) sInput.value = state.busConfig.spacing;
        var sLbl = document.getElementById('val-bus-spacing');
        if (sLbl) sLbl.textContent = state.busConfig.spacing.toFixed(1) + ' mm';

        render();
      });
    }

    // Connector Heads
    var startHeadSelect = document.getElementById('select-bus-start-head');
    var endHeadSelect = document.getElementById('select-bus-end-head');
    if (startHeadSelect) startHeadSelect.addEventListener('change', function (e) {
      state.busConfig.startHead = e.target.value;
      if (state.selectedBus) state.selectedBus.startHead = e.target.value;
    });
    if (endHeadSelect) endHeadSelect.addEventListener('change', function (e) {
      state.busConfig.endHead = e.target.value;
      if (state.selectedBus) state.selectedBus.endHead = e.target.value;
      render();
    });

    // Bus Terminal End Cap Coverage (Merged Rectangle vs Individual Vias)
    var capModeSelect = document.getElementById('select-bus-cap-mode');
    var chkMergeEndCaps = document.getElementById('chk-merge-end-caps');
    if (capModeSelect) {
      capModeSelect.addEventListener('change', function (e) {
        state.busConfig.capMode = e.target.value;
        var isMerged = (e.target.value === 'merged_rect');
        if (chkMergeEndCaps) chkMergeEndCaps.checked = isMerged;
        state.busConfig.mergeEndCaps = isMerged;
        if (state.selectedBus) {
          state.selectedBus.capMode = e.target.value;
          state.selectedBus.mergeEndCaps = isMerged;
        }
        render();
      });
    }
    if (chkMergeEndCaps) {
      chkMergeEndCaps.addEventListener('change', function (e) {
        state.busConfig.mergeEndCaps = e.target.checked;
        var newMode = e.target.checked ? 'merged_rect' : 'individual_vias';
        state.busConfig.capMode = newMode;
        if (capModeSelect) capModeSelect.value = newMode;
        if (state.selectedBus) {
          state.selectedBus.mergeEndCaps = e.target.checked;
          state.selectedBus.capMode = newMode;
        }
        render();
      });
    }

    // Preset Stamping Cards
    var stampPresets = ['straight', 'chamfer', 'zstep', 'fanout', 'dualdogleg'];
    stampPresets.forEach(function (preset) {
      var btn = document.getElementById('btn-stamp-' + preset);
      if (!btn) return;
      btn.addEventListener('click', function () {
        stampPresets.forEach(function (p) {
          var b = document.getElementById('btn-stamp-' + p);
          if (b) b.classList.remove('active');
        });
        if (state.activeBusStampPreset === preset) {
          state.activeBusStampPreset = null;
        } else {
          state.activeBusStampPreset = preset;
          btn.classList.add('active');
          if (window.showStudioToast) window.showStudioToast('Stamp Mode: Click canvas to stamp ' + preset + ' bus');
        }
      });
    });

    // Custom SVG Importer
    var svgInput = document.getElementById('input-custom-bus-svg');
    if (svgInput) {
      svgInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (evt) {
          importCustomSVGBus(evt.target.result, file.name);
        };
        reader.readAsText(file);
      });
    }

    // Toggle Scatter Heads Mode
    var btnScatterHeads = document.getElementById('btn-toggle-scatter-heads');
    if (btnScatterHeads) {
      btnScatterHeads.addEventListener('click', function () {
        state.isScatterHeadsActive = !state.isScatterHeadsActive;
        updateScatterHeadsButtonUI();
        if (window.showStudioToast) {
          window.showStudioToast(state.isScatterHeadsActive ? 'Scatter Heads Mode: Click canvas to place unattached terminal heads' : 'Scatter Heads Mode: Deactivated');
        }
      });
    }

    // Toggle Bus Node Edit Mode
    var btnNodeEdit = document.getElementById('btn-toggle-bus-node-edit');
    if (btnNodeEdit) {
      btnNodeEdit.addEventListener('click', function () {
        state.isBusNodeEditActive = !state.isBusNodeEditActive;
        btnNodeEdit.classList.toggle('active', state.isBusNodeEditActive);
        var label = document.getElementById('label-bus-node-edit');
        if (label) {
          label.textContent = state.isBusNodeEditActive ? 'Done Editing Nodes (Active)' : 'Edit Bus Path Nodes (Vector)';
        }
        if (window.showStudioToast) {
          window.showStudioToast(state.isBusNodeEditActive ? 'Bus Node Editing: Click bus to adjust vertices or click midpoints to add bends' : 'Bus Node Editing: Closed');
        }
      });
    }

    // Randomize & Draw Bus
    var btnRandomBus = document.getElementById('btn-bus-randomize');
    if (btnRandomBus) {
      btnRandomBus.addEventListener('click', randomizeAndDrawBus);
    }
  }

  function updateScatterHeadsButtonUI() {
    var btn = document.getElementById('btn-toggle-scatter-heads');
    var label = document.getElementById('label-scatter-heads');
    if (!btn || !label) return;

    if (state.isScatterHeadsActive) {
      btn.classList.add('active', 'btn-primary');
      label.textContent = 'Scatter Heads: ACTIVE (Click to place)';
    } else {
      btn.classList.remove('active', 'btn-primary');
      label.textContent = 'Scatter Terminal Heads (Unsnapped)';
    }
  }

  // Stamp a predefined vector bus at mm coordinates
  function stampBusPreset(preset, centerMm) {
    var cx = centerMm.x;
    var cy = centerMm.y;
    var pts = [];

    if (preset === 'straight') {
      pts = [{ x: cx - 25, y: cy }, { x: cx + 25, y: cy }];
    } else if (preset === 'chamfer') {
      pts = [
        { x: cx - 28, y: cy + 15 },
        { x: cx - 6, y: cy + 15 },
        { x: cx + 10, y: cy - 12 },
        { x: cx + 28, y: cy - 12 }
      ];
    } else if (preset === 'zstep') {
      pts = [
        { x: cx - 30, y: cy + 18 },
        { x: cx - 12, y: cy + 18 },
        { x: cx - 2, y: cy + 4 },
        { x: cx + 14, y: cy + 4 },
        { x: cx + 24, y: cy - 12 },
        { x: cx + 34, y: cy - 12 }
      ];
    } else if (preset === 'fanout') {
      pts = [
        { x: cx - 20, y: cy },
        { x: cx - 4, y: cy },
        { x: cx + 16, y: cy - 18 },
        { x: cx + 30, y: cy - 18 }
      ];
    } else {
      // dualdogleg
      pts = [
        { x: cx - 26, y: cy },
        { x: cx - 10, y: cy },
        { x: cx, y: cy - 14 },
        { x: cx + 16, y: cy - 14 },
        { x: cx + 26, y: cy }
      ];
    }

    var counter = (state.busStampCounters[preset] || 1);
    state.busStampCounters[preset] = counter + 1;
    var suffix = (counter < 10 ? '00' : (counter < 100 ? '0' : '')) + counter;
    var busName = 'bus_' + preset + '_' + suffix;

    var newBus = {
      id: busName,
      name: busName,
      type: 'vector_bus',
      points: pts,
      linesCount: state.busConfig.count,
      spacing: state.busConfig.spacing,
      width: state.busConfig.customWidth,
      gradientStart: state.busConfig.gradientStart,
      gradientFinish: state.busConfig.gradientFinish,
      glowColor: state.busConfig.glowColor,
      glowRadius: state.busConfig.glowRadius,
      startHead: state.busConfig.startHead,
      endHead: state.busConfig.endHead,
      headSize: state.busConfig.headSize,
      capMode: state.busConfig.capMode || 'merged_rect',
      mergeEndCaps: state.busConfig.mergeEndCaps !== false
    };

    state.buses.push(newBus);
    selectItem(newBus, 'bus');
    saveHistoryState('Stamp ' + busName);
    if (window.showStudioToast) window.showStudioToast('Stamped ' + busName + ' with ' + newBus.linesCount + ' lines');
  }

  // Import custom SVG bus file
  function importCustomSVGBus(svgText, filename) {
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(svgText, 'image/svg+xml');
      var pathElements = doc.querySelectorAll('path, polyline, line');

      if (pathElements.length === 0) {
        alert('No path, polyline, or line elements found in the SVG file.');
        return;
      }

      var importedCount = 0;
      var cx = state.board.width * 0.5;
      var cy = state.board.height * 0.5;

      pathElements.forEach(function (el, idx) {
        var id = el.getAttribute('id') || (filename.replace(/\.svg$/i, '') + '_' + idx);
        var pts = [];

        if (el.tagName === 'line') {
          var x1 = parseFloat(el.getAttribute('x1')) || 0;
          var y1 = parseFloat(el.getAttribute('y1')) || 0;
          var x2 = parseFloat(el.getAttribute('x2')) || 40;
          var y2 = parseFloat(el.getAttribute('y2')) || 0;
          pts = [{ x: cx - 20 + x1 * 0.5, y: cy + y1 * 0.5 }, { x: cx - 20 + x2 * 0.5, y: cy + y2 * 0.5 }];
        } else if (el.tagName === 'polyline') {
          var rawPts = el.getAttribute('points') || '';
          var pairs = rawPts.trim().split(/[\s,]+/);
          for (var p = 0; p < pairs.length; p += 2) {
            pts.push({
              x: cx - 30 + (parseFloat(pairs[p]) || 0) * 0.5,
              y: cy - 15 + (parseFloat(pairs[p + 1]) || 0) * 0.5
            });
          }
        } else {
          // Default fallback polyline from path
          pts = [
            { x: cx - 25, y: cy + 10 * idx },
            { x: cx - 5, y: cy + 10 * idx },
            { x: cx + 15, y: cy + 10 * idx - 15 },
            { x: cx + 35, y: cy + 10 * idx - 15 }
          ];
        }

        if (pts.length >= 2) {
          var busId = 'bus_custom_' + Date.now() + '_' + idx;
          var busName = id.indexOf('bus_') === 0 ? id : ('bus_' + id);
          state.buses.push({
            id: busId,
            name: busName,
            type: 'vector_bus',
            points: pts,
            linesCount: state.busConfig.count,
            spacing: state.busConfig.spacing,
            width: state.busConfig.customWidth,
            gradientStart: state.busConfig.gradientStart,
            gradientFinish: state.busConfig.gradientFinish,
            glowColor: state.busConfig.glowColor,
            glowRadius: state.busConfig.glowRadius,
            startHead: state.busConfig.startHead,
            endHead: state.busConfig.endHead,
            headSize: state.busConfig.headSize,
            capMode: state.busConfig.capMode || 'merged_rect',
            mergeEndCaps: state.busConfig.mergeEndCaps !== false
          });
          importedCount++;
        }
      });

      if (importedCount > 0) {
        saveHistoryState('Import SVG Bus');
        if (window.showStudioToast) window.showStudioToast('Imported ' + importedCount + ' custom SVG bus paths');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to parse SVG file: ' + err.message);
    }
  }

  // Procedural Randomizer for Vector Bus
  function randomizeAndDrawBus() {
    var bw = state.board.width;
    var bh = state.board.height;
    var margin = 15;

    var sx = margin + Math.random() * (bw - margin * 2 - 50);
    var sy = margin + Math.random() * (bh - margin * 2);

    var len1 = 20 + Math.random() * 30;
    var chamferLen = 15 + Math.random() * 20;
    var len2 = 25 + Math.random() * 35;
    var dir = Math.random() > 0.5 ? 1 : -1;

    var pts = [
      { x: sx, y: sy },
      { x: sx + len1, y: sy },
      { x: sx + len1 + chamferLen * 0.707, y: sy + dir * chamferLen * 0.707 },
      { x: sx + len1 + chamferLen * 0.707 + len2, y: sy + dir * chamferLen * 0.707 }
    ];

    var counter = (state.busStampCounters.straight || 1);
    state.busStampCounters.straight = counter + 1;
    var busName = 'bus_random_' + counter;

    var bus = {
      id: 'bus_rand_' + Date.now(),
      name: busName,
      type: 'vector_bus',
      points: pts,
      linesCount: state.busConfig.count,
      spacing: state.busConfig.spacing,
      width: state.busConfig.customWidth,
      gradientStart: state.busConfig.gradientStart,
      gradientFinish: state.busConfig.gradientFinish,
      glowColor: state.busConfig.glowColor,
      glowRadius: state.busConfig.glowRadius,
      startHead: state.busConfig.startHead,
      endHead: state.busConfig.endHead,
      headSize: state.busConfig.headSize,
      capMode: state.busConfig.capMode || 'merged_rect',
      mergeEndCaps: state.busConfig.mergeEndCaps !== false
    };

    state.buses.push(bus);
    selectItem(bus, 'bus');
    saveHistoryState('Randomize Bus');
    if (window.showStudioToast) window.showStudioToast('Procedurally generated ' + busName);
  }

  // Trace Router Controls
  function setupTraceRouterControls() {
    var snapOn = document.getElementById('btn-snap-trace-on');
    var snapOff = document.getElementById('btn-snap-trace-off');
    if (snapOn && snapOff) {
      snapOn.addEventListener('click', function () {
        snapOn.classList.add('active'); snapOff.classList.remove('active');
        state.traceSnap = true;
      });
      snapOff.addEventListener('click', function () {
        snapOff.classList.add('active'); snapOn.classList.remove('active');
        state.traceSnap = false;
      });
    }

    var routeMode = document.getElementById('trace-route-mode');
    if (routeMode) {
      routeMode.addEventListener('change', function (e) {
        state.traceRouteMode = e.target.value;
      });
    }

    var tracePairs = document.getElementById('param-trace-pairs');
    if (tracePairs) {
      tracePairs.addEventListener('input', function (e) {
        state.tracePairs = parseInt(e.target.value, 10);
        document.getElementById('val-trace-pairs').textContent = state.tracePairs + ' Pairs';
      });
    }

    var btnRandomize = document.getElementById('btn-trace-randomize');
    if (btnRandomize) {
      btnRandomize.addEventListener('click', generateSciFiTraces);
    }

    var btnScatter = document.getElementById('btn-run-scatter');
    if (btnScatter) btnScatter.addEventListener('click', runCollisionScatter);

    var btnClearScatter = document.getElementById('btn-clear-scatter');
    if (btnClearScatter) {
      btnClearScatter.addEventListener('click', function () {
        state.components = state.components.filter(function (c) {
          return c.designator === 'U1' || c.designator === 'Q1';
        });
        reindexSpatial();
        selectItem(null);
        saveHistoryState('Clear Scatter');
      });
    }
  }

  // Trace Snapping calculation
  function getSnappedTracePoint(rawMm) {
    if (!state.traceSnap) return rawMm;
    var snapDist = 3.5; // mm threshold

    // Check traces
    for (var i = 0; i < state.traces.length; i++) {
      var tr = state.traces[i];
      for (var p = 0; p < tr.points.length; p++) {
        var pt = tr.points[p];
        if (StudioCommon.dist(rawMm, pt) < snapDist) {
          return { x: pt.x, y: pt.y };
        }
      }
    }

    // Check buses
    for (var b = 0; b < state.buses.length; b++) {
      var bus = state.buses[b];
      for (var bp = 0; bp < bus.points.length; bp++) {
        var bpt = bus.points[bp];
        if (StudioCommon.dist(rawMm, bpt) < snapDist) {
          return { x: bpt.x, y: bpt.y };
        }
      }
    }

    return rawMm;
  }

  // Setup Canvas Mouse & Drag Events
  function setupCanvasEvents() {
    canvas.addEventListener('mousedown', function (e) {
      var rect = canvas.getBoundingClientRect();
      var sx = e.clientX - rect.left;
      var sy = e.clientY - rect.top;

      // Pan view: Spacebar held OR Middle mouse click OR (Pan unlocked AND empty space)
      if (e.spaceKey || state.spaceHeld || e.button === 1) {
        state.isPanning = true;
        state.panStart = { x: sx - state.view.panX, y: sy - state.view.panY };
        return;
      }

      var mm = screenToMm(sx, sy);

      // Handle Preset Stamping first if active
      if (state.activeBusStampPreset) {
        stampBusPreset(state.activeBusStampPreset, mm);
        return;
      }

      // Handle Scatter Terminal Heads if active
      if (state.isScatterHeadsActive) {
        var newHead = {
          id: 'head_' + Date.now(),
          x: mm.x,
          y: mm.y,
          type: state.busConfig.startHead !== 'none' ? state.busConfig.startHead : 'via',
          size: state.busConfig.headSize || 2.8,
          color: state.colors.traces,
          label: 'TP' + (state.scatterHeads.length + 1)
        };
        state.scatterHeads.push(newHead);
        selectItem(newHead, 'scatter_head');
        saveHistoryState('Place Scatter Head');
        if (window.showStudioToast) window.showStudioToast('Placed unattached ' + newHead.type + ' terminal head');
        return;
      }

      // Handle Bus Node Editing if active
      if (state.isBusNodeEditActive) {
        // Check if clicking near any bus node
        for (var bi = 0; bi < state.buses.length; bi++) {
          var busObj = state.buses[bi];
          for (var ni = 0; ni < busObj.points.length; ni++) {
            if (StudioCommon.dist(mm, busObj.points[ni]) < 3.5) {
              selectItem(busObj, 'bus');
              state.selectedBus = busObj;
              state.selectedBusNodeIndex = ni;
              state.dragStartPos = { nodeX: busObj.points[ni].x, nodeY: busObj.points[ni].y, clickMmX: mm.x, clickMmY: mm.y };
              return;
            }
          }

          // Check if clicking near segment midpoint to insert node
          for (var seg = 0; seg < busObj.points.length - 1; seg++) {
            var midX = (busObj.points[seg].x + busObj.points[seg + 1].x) * 0.5;
            var midY = (busObj.points[seg].y + busObj.points[seg + 1].y) * 0.5;
            if (StudioCommon.dist(mm, { x: midX, y: midY }) < 3.0) {
              busObj.points.splice(seg + 1, 0, { x: midX, y: midY });
              selectItem(busObj, 'bus');
              state.selectedBus = busObj;
              state.selectedBusNodeIndex = seg + 1;
              state.dragStartPos = { nodeX: midX, nodeY: midY, clickMmX: mm.x, clickMmY: mm.y };
              saveHistoryState('Insert Bus Vertex Node');
              if (window.showStudioToast) window.showStudioToast('Inserted new vertex node on bus path');
              return;
            }
          }
        }
      }

      // 1. Tool: Select / Move (FILTERED BY ACTIVE BOARD LAYER)
      if (state.activeTool === 'select') {
        var found = false;

        // A. If Active Layer is 'components', prioritize selecting components
        if (state.activeLayer === 'components') {
          var clickedComp = findComponentAt(mm.x, mm.y);
          if (clickedComp) {
            selectItem(clickedComp, 'component');
            state.dragStartPos = { compX: clickedComp.x, compY: clickedComp.y, clickMmX: mm.x, clickMmY: mm.y };
            found = true;
          }
        }
        // B. If Active Layer is 'traces', prioritize selecting vector buses, scatter heads, and traces
        else if (state.activeLayer === 'traces') {
          // Check buses
          for (var b = state.buses.length - 1; b >= 0; b--) {
            var busObj = state.buses[b];
            if (distToPolyline(mm, busObj.points) < ((busObj.width || 1.6) * 0.5 + 3.0)) {
              selectItem(busObj, 'bus');
              state.selectedBus = busObj;
              state.dragStartPos = {
                bus: busObj,
                origPoints: busObj.points.map(function (p) { return { x: p.x, y: p.y }; }),
                clickMmX: mm.x,
                clickMmY: mm.y
              };
              found = true;
              break;
            }
          }
          // Check scatter terminal heads
          if (!found) {
            for (var sh = state.scatterHeads.length - 1; sh >= 0; sh--) {
              var head = state.scatterHeads[sh];
              if (StudioCommon.dist(mm, head) < 4.0) {
                selectItem(head, 'scatter_head');
                state.dragStartPos = { headX: head.x, headY: head.y, clickMmX: mm.x, clickMmY: mm.y };
                found = true;
                break;
              }
            }
          }
        }
        // C. If Active Layer is 'outline', prioritize selecting screw holes and outline anchors
        else if (state.activeLayer === 'outline') {
          // Check screw holes
          for (var h = state.holes.length - 1; h >= 0; h--) {
            var hole = state.holes[h];
            if (StudioCommon.dist(mm, hole) < hole.radius + 3.0) {
              selectItem(hole, 'hole');
              state.dragStartPos = { holeX: hole.x, holeY: hole.y, clickMmX: mm.x, clickMmY: mm.y };
              found = true;
              break;
            }
          }
          // Check outline anchors
          if (!found) {
            for (var a = 0; a < state.board.outline.length; a++) {
              var pt = state.board.outline[a];
              if (StudioCommon.dist(mm, pt) < 4.0) {
                selectItem(pt, 'anchor');
                state.selectedAnchorIndex = a;
                state.dragStartPos = { ptX: pt.x, ptY: pt.y, clickMmX: mm.x, clickMmY: mm.y };
                found = true;
                break;
              }
            }
          }
        }
        // D. If Active Layer is 'silkscreen', select component designators
        else if (state.activeLayer === 'silkscreen') {
          var cSilk = findComponentAt(mm.x, mm.y);
          if (cSilk) {
            selectItem(cSilk, 'component');
            state.dragStartPos = { compX: cSilk.x, compY: cSilk.y, clickMmX: mm.x, clickMmY: mm.y };
            found = true;
          }
        }

        // Secondary fallback across all visible layers if nothing on active layer was hit
        if (!found) {
          if (state.layers.components.visible) {
            var fallbackComp = findComponentAt(mm.x, mm.y);
            if (fallbackComp) {
              selectItem(fallbackComp, 'component');
              state.dragStartPos = { compX: fallbackComp.x, compY: fallbackComp.y, clickMmX: mm.x, clickMmY: mm.y };
              found = true;
            }
          }
          if (!found && state.layers.traces.visible) {
            for (var fb = state.buses.length - 1; fb >= 0; fb--) {
              var fBus = state.buses[fb];
              if (distToPolyline(mm, fBus.points) < ((fBus.width || 1.6) * 0.5 + 3.0)) {
                selectItem(fBus, 'bus');
                state.selectedBus = fBus;
                state.dragStartPos = {
                  bus: fBus,
                  origPoints: fBus.points.map(function (p) { return { x: p.x, y: p.y }; }),
                  clickMmX: mm.x,
                  clickMmY: mm.y
                };
                found = true;
                break;
              }
            }
          }
          if (!found && state.layers.outline.visible) {
            for (var fh = state.holes.length - 1; fh >= 0; fh--) {
              var fHole = state.holes[fh];
              if (StudioCommon.dist(mm, fHole) < fHole.radius + 3.0) {
                selectItem(fHole, 'hole');
                state.dragStartPos = { holeX: fHole.x, holeY: fHole.y, clickMmX: mm.x, clickMmY: mm.y };
                found = true;
                break;
              }
            }
          }
        }

        if (found) {
          if (window.showStudioToast && state.selectedItem) {
            var itemDesc = state.selectedItem.name || state.selectedItem.designator || state.selectedItem.id || state.selectedItemType;
            window.showStudioToast('Selected ' + state.selectedItemType.toUpperCase() + ': ' + itemDesc + ' (' + state.activeLayer + ' layer)');
          }
          return;
        }

        // If Pan is not locked, allow panning in empty space, else deselect
        if (!state.panLock) {
          state.isPanning = true;
          state.panStart = { x: sx - state.view.panX, y: sy - state.view.panY };
          return;
        }

        selectItem(null);
      }

      // 2. Tool: Pen (Photoshop-like bezier handles)
      if (state.activeTool === 'pen') {
        // If clicking near existing anchor, select it
        for (var pa = 0; pa < state.board.outline.length; pa++) {
          if (StudioCommon.dist(mm, state.board.outline[pa]) < 3.5) {
            state.selectedAnchorIndex = pa;
            selectItem(state.board.outline[pa], 'anchor');
            state.dragStartPos = { ptX: state.board.outline[pa].x, ptY: state.board.outline[pa].y, clickMmX: mm.x, clickMmY: mm.y };
            return;
          }
        }

        var newPt = { x: mm.x, y: mm.y, cp1: null, cp2: null };
        if (state.penSubMode === 'bezier') {
          newPt.cp1 = { x: mm.x - 4, y: mm.y };
          newPt.cp2 = { x: mm.x + 4, y: mm.y };
        }
        state.board.outline.push(newPt);
        state.selectedAnchorIndex = state.board.outline.length - 1;
        saveHistoryState('Add Outline Point');
        return;
      }

      // 3. Tool: Geometrical Hole Cutter
      if (state.activeTool === 'hole') {
        var finalPos = { x: mm.x, y: mm.y };
        // Edge magnet snap
        var m = state.holeConfig.edgeMargin;
        if (Math.abs(mm.x - m) < 6) finalPos.x = m;
        if (Math.abs(mm.x - (state.board.width - m)) < 6) finalPos.x = state.board.width - m;
        if (Math.abs(mm.y - m) < 6) finalPos.y = m;
        if (Math.abs(mm.y - (state.board.height - m)) < 6) finalPos.y = state.board.height - m;

        var newHole = {
          id: 'hole_' + Date.now(),
          x: finalPos.x,
          y: finalPos.y,
          radius: state.holeConfig.radius,
          shape: state.holeConfig.preset.indexOf('square') !== -1 ? 'square' : 'circle'
        };
        state.holes.push(newHole);
        selectItem(newHole, 'hole');
        saveHistoryState('Cut Screw Hole');
        if (window.showStudioToast) window.showStudioToast('Added hole cutout at (' + finalPos.x.toFixed(1) + ', ' + finalPos.y.toFixed(1) + ')');
        return;
      }

      // 4. Tool: Bus Routing (Precision Vector Polyline)
      if (state.activeTool === 'bus') {
        var snappedB = getSnappedTracePoint(mm);
        if (!state.activeRoute.isRouting || state.activeRoute.type !== 'bus') {
          state.activeRoute.isRouting = true;
          state.activeRoute.type = 'bus';
          state.activeRoute.points = [snappedB];
          showFloatingHUD(sx, sy);
        } else {
          // Orthogonal 45/90 vector line continuation
          var lastPt = state.activeRoute.points[state.activeRoute.points.length - 1];
          var intermediatePts = StudioCommon.routeOrtho45(lastPt, snappedB);
          for (var ip = 1; ip < intermediatePts.length; ip++) {
            state.activeRoute.points.push(intermediatePts[ip]);
          }
          showFloatingHUD(sx, sy);
        }
        return;
      }

      // 5. Tool: Trace Route
      if (state.activeTool === 'trace') {
        var snappedT = getSnappedTracePoint(mm);
        if (!state.activeRoute.isRouting || state.activeRoute.type !== 'trace') {
          state.activeRoute.isRouting = true;
          state.activeRoute.type = 'trace';
          state.activeRoute.points = [snappedT];
          showFloatingHUD(sx, sy);
        } else {
          var lastTPt = state.activeRoute.points[state.activeRoute.points.length - 1];
          var routePts = StudioCommon.routeOrtho45(lastTPt, snappedT);
          for (var rp = 1; rp < routePts.length; rp++) {
            state.activeRoute.points.push(routePts[rp]);
          }
          showFloatingHUD(sx, sy);
        }
        return;
      }

      // If Pan is not locked and no tool consumed click, allow panning
      if (!state.panLock) {
        state.isPanning = true;
        state.panStart = { x: sx - state.view.panX, y: sy - state.view.panY };
      }
    });

    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var sx = e.clientX - rect.left;
      var sy = e.clientY - rect.top;

      if (state.isPanning) {
        state.view.panX = sx - state.panStart.x;
        state.view.panY = sy - state.panStart.y;
        return;
      }

      var mm = screenToMm(sx, sy);
      document.getElementById('hud-x').textContent = mm.x.toFixed(2);
      document.getElementById('hud-y').textContent = mm.y.toFixed(2);

      // Track cursor for active vector routing
      if (state.activeRoute.isRouting) {
        state.activeRoute.currentCursorMm = mm;
        showFloatingHUD(sx, sy);
      }

      // Drag component
      if (state.dragStartPos && state.selectedItem && state.selectedItemType === 'component') {
        var dx = mm.x - state.dragStartPos.clickMmX;
        var dy = mm.y - state.dragStartPos.clickMmY;
        state.selectedItem.x = state.dragStartPos.compX + dx;
        state.selectedItem.y = state.dragStartPos.compY + dy;
      }

      // Drag hole
      if (state.dragStartPos && state.selectedItem && state.selectedItemType === 'hole') {
        var hdx = mm.x - state.dragStartPos.clickMmX;
        var hdy = mm.y - state.dragStartPos.clickMmY;
        state.selectedItem.x = state.dragStartPos.holeX + hdx;
        state.selectedItem.y = state.dragStartPos.holeY + hdy;
      }

      // Drag anchor
      if (state.dragStartPos && state.selectedItem && state.selectedItemType === 'anchor' && state.selectedAnchorIndex !== -1) {
        var adx = mm.x - state.dragStartPos.clickMmX;
        var ady = mm.y - state.dragStartPos.clickMmY;
        state.board.outline[state.selectedAnchorIndex].x = state.dragStartPos.ptX + adx;
        state.board.outline[state.selectedAnchorIndex].y = state.dragStartPos.ptY + ady;
      }

      // Drag scatter head
      if (state.dragStartPos && state.selectedItem && state.selectedItemType === 'scatter_head') {
        var shdx = mm.x - state.dragStartPos.clickMmX;
        var shdy = mm.y - state.dragStartPos.clickMmY;
        state.selectedItem.x = state.dragStartPos.headX + shdx;
        state.selectedItem.y = state.dragStartPos.headY + shdy;
      }

      // Drag bus node vertex
      if (state.dragStartPos && state.selectedBus && state.selectedBusNodeIndex !== -1) {
        var bndx = mm.x - state.dragStartPos.clickMmX;
        var bndy = mm.y - state.dragStartPos.clickMmY;
        state.selectedBus.points[state.selectedBusNodeIndex].x = state.dragStartPos.nodeX + bndx;
        state.selectedBus.points[state.selectedBusNodeIndex].y = state.dragStartPos.nodeY + bndy;
      }

      // Drag entire bus (when moving the whole bus polyline)
      if (state.dragStartPos && state.selectedItem && state.selectedItemType === 'bus' && state.dragStartPos.origPoints) {
        var busDx = mm.x - state.dragStartPos.clickMmX;
        var busDy = mm.y - state.dragStartPos.clickMmY;
        for (var bpi = 0; bpi < state.selectedItem.points.length; bpi++) {
          state.selectedItem.points[bpi].x = state.dragStartPos.origPoints[bpi].x + busDx;
          state.selectedItem.points[bpi].y = state.dragStartPos.origPoints[bpi].y + busDy;
        }
      }
    });

    window.addEventListener('mouseup', function () {
      state.isPanning = false;
      if (state.dragStartPos) {
        state.dragStartPos = null;
        reindexSpatial();
        saveHistoryState('Move Element');
      }
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
      state.view.zoom = Math.max(1.0, Math.min(25.0, state.view.zoom * zoomFactor));
      document.getElementById('hud-zoom').textContent = Math.round((state.view.zoom / 3.5) * 100) + '%';
    }, { passive: false });
  }

  // Touch Gesture Navigation (Pinch Zoom & Drag Pan)
  function setupTouchGestures() {
    canvas.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) {
        var t = e.touches[0];
        var rect = canvas.getBoundingClientRect();
        var sx = t.clientX - rect.left;
        var sy = t.clientY - rect.top;
        var mm = screenToMm(sx, sy);

        // When Pan is locked, touch strictly interacts with components/anchors without panning
        var comp = findComponentAt(mm.x, mm.y);
        if (comp) {
          selectItem(comp, 'component');
          state.dragStartPos = { compX: comp.x, compY: comp.y, clickMmX: mm.x, clickMmY: mm.y };
        } else if (!state.panLock) {
          state.isPanning = true;
          state.panStart = { x: sx - state.view.panX, y: sy - state.view.panY };
        }
      } else if (e.touches.length === 2) {
        var t1 = e.touches[0];
        var t2 = e.touches[1];
        state.touchDistStart = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        state.touchZoomStart = state.view.zoom;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', function (e) {
      if (e.touches.length === 1) {
        var t = e.touches[0];
        var rect = canvas.getBoundingClientRect();
        var sx = t.clientX - rect.left;
        var sy = t.clientY - rect.top;

        if (state.isPanning) {
          e.preventDefault();
          state.view.panX = sx - state.panStart.x;
          state.view.panY = sy - state.panStart.y;
        } else if (state.dragStartPos && state.selectedItem) {
          e.preventDefault();
          var mm = screenToMm(sx, sy);
          state.selectedItem.x = state.dragStartPos.compX + (mm.x - state.dragStartPos.clickMmX);
          state.selectedItem.y = state.dragStartPos.compY + (mm.y - state.dragStartPos.clickMmY);
        }
      } else if (e.touches.length === 2) {
        e.preventDefault();
        var t1 = e.touches[0];
        var t2 = e.touches[1];
        var dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        var ratio = dist / (state.touchDistStart || 1);
        state.view.zoom = Math.max(1.0, Math.min(25.0, state.touchZoomStart * ratio));
      }
    }, { passive: false });

    canvas.addEventListener('touchend', function () {
      state.isPanning = false;
      state.dragStartPos = null;
    });
  }

  // Undo / Redo Command History Stack
  function setupUndoRedo() {
    var btnUndo = document.getElementById('btn-undo');
    var btnRedo = document.getElementById('btn-redo');

    if (btnUndo) btnUndo.addEventListener('click', undo);
    if (btnRedo) btnRedo.addEventListener('click', redo);

    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault(, { signal: lifecycle.signal });
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        deleteSelectedItem();
      }
    });
  }

  function saveHistoryState(desc) {
    if (historyIndex < historyStack.length - 1) {
      historyStack = historyStack.slice(0, historyIndex + 1);
    }
    var snapshot = JSON.stringify({
      board: state.board,
      holes: state.holes,
      components: state.components,
      traces: state.traces,
      buses: state.buses,
      scatterHeads: state.scatterHeads,
      colors: state.colors
    });
    historyStack.push({ desc: desc, snapshot: snapshot });
    if (historyStack.length > maxHistory) historyStack.shift();
    historyIndex = historyStack.length - 1;
  }

  function undo() {
    if (historyIndex > 0) {
      historyIndex--;
      applyHistoryState(historyStack[historyIndex]);
      if (window.showStudioToast) window.showStudioToast('Undo: ' + historyStack[historyIndex].desc);
    }
  }

  function redo() {
    if (historyIndex < historyStack.length - 1) {
      historyIndex++;
      applyHistoryState(historyStack[historyIndex]);
      if (window.showStudioToast) window.showStudioToast('Redo: ' + historyStack[historyIndex].desc);
    }
  }

  function applyHistoryState(entry) {
    if (!entry || !entry.snapshot) return;
    var data = JSON.parse(entry.snapshot);
    state.board = data.board;
    state.holes = data.holes || [];
    state.components = data.components || [];
    state.traces = data.traces || [];
    state.buses = data.buses || [];
    state.scatterHeads = data.scatterHeads || [];
    state.colors = data.colors || state.colors;
    reindexSpatial();
    selectItem(null);
  }

  function deleteSelectedItem() {
    if (!state.selectedItem) return;

    if (state.selectedItemType === 'component') {
      state.components = state.components.filter(function (c) { return c !== state.selectedItem; });
      saveHistoryState('Delete Component');
    } else if (state.selectedItemType === 'hole') {
      state.holes = state.holes.filter(function (h) { return h !== state.selectedItem; });
      saveHistoryState('Delete Hole');
    } else if (state.selectedItemType === 'bus') {
      state.buses = state.buses.filter(function (b) { return b !== state.selectedItem; });
      saveHistoryState('Delete Bus');
    } else if (state.selectedItemType === 'scatter_head') {
      state.scatterHeads = state.scatterHeads.filter(function (sh) { return sh !== state.selectedItem; });
      saveHistoryState('Delete Scatter Head');
    } else if (state.selectedItemType === 'anchor' && state.selectedAnchorIndex !== -1) {
      if (state.board.outline.length > 3) {
        state.board.outline.splice(state.selectedAnchorIndex, 1);
        state.selectedAnchorIndex = -1;
        saveHistoryState('Delete Outline Vertex');
      }
    }
    selectItem(null);
  }

  function selectItem(item, type) {
    state.selectedItem = item;
    state.selectedItemType = type;
    if (type !== 'anchor') state.selectedAnchorIndex = -1;
    if (type === 'bus') {
      state.selectedBus = item;
      var capModeSelect = document.getElementById('select-bus-cap-mode');
      var chkMergeEndCaps = document.getElementById('chk-merge-end-caps');
      if (item.capMode && capModeSelect) capModeSelect.value = item.capMode;
      if (chkMergeEndCaps) chkMergeEndCaps.checked = (item.mergeEndCaps !== false);
    } else {
      state.selectedBus = null;
    }
  }

  function findComponentAt(x, y) {
    for (var i = state.components.length - 1; i >= 0; i--) {
      var c = state.components[i];
      var halfW = c.width * 0.5;
      var halfH = c.height * 0.5;
      if (x >= c.x - halfW && x <= c.x + halfW && y >= c.y - halfH && y <= c.y + halfH) {
        return c;
      }
    }
    return null;
  }

  function reindexSpatial() {
    if (!spatialIndex) return;
    spatialIndex.clear();
    var items = state.components.map(function (c) {
      var hw = c.width * 0.5 + 1.0;
      var hh = c.height * 0.5 + 1.0;
      return { minX: c.x - hw, minY: c.y - hh, maxX: c.x + hw, maxY: c.y + hh, item: c };
    });
    spatialIndex.load(items);
  }

  // Seed default demonstration board with pre-placed components and screw holes
  function seedInitialDemoBoard() {
    state.board.width = 160;
    state.board.height = 100;
    state.board.outline = [
      { x: 10, y: 10, cp1: null, cp2: null },
      { x: 150, y: 10, cp1: null, cp2: null },
      { x: 150, y: 90, cp1: null, cp2: null },
      { x: 10, y: 90, cp1: null, cp2: null }
    ];

    state.holes = [
      { id: 's1', x: 14, y: 14, radius: 1.6, shape: 'circle' },
      { id: 's2', x: 146, y: 14, radius: 1.6, shape: 'circle' },
      { id: 's3', x: 146, y: 86, radius: 1.6, shape: 'circle' },
      { id: 's4', x: 14, y: 86, radius: 1.6, shape: 'circle' }
    ];

    state.components = [
      { id: 'mcu1', defId: 'mcu_qfp64', name: 'STM32 Cortex-M4', designator: 'U1', x: 80, y: 50, rotation: 0, width: 12, height: 12, color: '#1e2430', pinCount: 64, packageType: 'QFP' },
      { id: 'core1', defId: 'quantum_core', name: 'Cryo-Quantum Core', designator: 'Q1', x: 35, y: 40, rotation: 45, width: 24, height: 24, color: '#091a28', pinCount: 8, packageType: 'CORE' },
      { id: 'mux1', defId: 'soic16_mux', name: '74HC Mux Array', designator: 'U2', x: 125, y: 35, rotation: 0, width: 10, height: 6.2, color: '#232b3a', pinCount: 16, packageType: 'SOIC' },
      { id: 'hdr1', defId: 'header_40pin', name: 'Expansion Bus', designator: 'J1', x: 80, y: 80, rotation: 0, width: 51, height: 5.2, color: '#1e293b', pinCount: 40, packageType: 'HEADER' },
      { id: 'c1', defId: 'cap_radial_100uf', name: 'Filter Cap', designator: 'C1', x: 30, y: 75, rotation: 0, width: 6.5, height: 6.5, color: '#0284c7', pinCount: 2, packageType: 'CAN' }
    ];

    // Default Vector Bus
    state.buses = [
      {
        id: 'bus_demo_01',
        name: 'bus_trunk_001',
        type: 'vector_bus',
        points: [
          { x: 45, y: 62 },
          { x: 65, y: 62 },
          { x: 75, y: 72 },
          { x: 115, y: 72 }
        ],
        linesCount: 6,
        spacing: 1.2,
        width: 1.4,
        gradientStart: '#f59e0b',
        gradientFinish: '#06b6d4',
        glowColor: '#38bdf8',
        glowRadius: 6,
        startHead: 'via',
        endHead: 'pin',
        headSize: 2.6
      }
    ];

    // Default Scatter Heads
    state.scatterHeads = [
      { id: 'sh1', x: 135, y: 15, type: 'test_point', size: 3.2, color: '#f59e0b', label: 'TP1' },
      { id: 'sh2', x: 142, y: 15, type: 'test_point', size: 3.2, color: '#06b6d4', label: 'TP2' }
    ];

    generateSciFiTraces();
    reindexSpatial();
  }

  // Sci-Fi Trace Randomizer with multi-line pairing arrays
  function generateSciFiTraces() {
    state.traces = [];
    var u1 = state.components.find(function (c) { return c.designator === 'U1'; }) || { x: 80, y: 50 };
    var j1 = state.components.find(function (c) { return c.designator === 'J1'; }) || { x: 80, y: 80 };

    var pairs = state.tracePairs || 2;
    var bus1 = StudioCommon.generateBusArray(
      { x: u1.x - 4, y: u1.y + 7 },
      { x: u1.x - 4, y: j1.y - 4 },
      pairs * 4, 1.0, 0.4
    );
    bus1.forEach(function (b) {
      state.traces.push({
        id: 'trace_' + Math.random(),
        points: [b.start, b.end],
        width: b.width,
        style: 'ortho_45'
      });
    });

    for (var i = 0; i < 10; i++) {
      var sx = 18 + Math.random() * 124;
      var sy = 18 + Math.random() * 64;
      var ex = sx + (Math.random() > 0.5 ? 1 : -1) * (15 + Math.random() * 20);
      var ey = sy + (Math.random() > 0.5 ? 1 : -1) * (15 + Math.random() * 20);
      var pts = StudioCommon.routeOrtho45({ x: sx, y: sy }, { x: ex, y: ey });
      state.traces.push({
        id: 'dec_trace_' + i,
        points: pts,
        width: 0.4 + Math.random() * 0.4,
        style: 'ortho_45'
      });
    }

    saveHistoryState('Generate Trace Randomizer');
    if (window.showStudioToast) window.showStudioToast('Generated paired Sci-Fi trace networks');
  }

  function runCollisionScatter() {
    var density = parseInt(document.getElementById('flock-density').value, 10) || 16;
    var radius = parseFloat(document.getElementById('flock-radius').value) || 45;
    var flockKey = document.getElementById('flock-select').value || 'flock1';
    var flock = state.flocks[flockKey] || state.flocks.flock1;

    var candidates = state.componentLibrary.filter(function (c) {
      return flock.compIds.indexOf(c.id) !== -1;
    });
    if (candidates.length === 0) candidates = state.componentLibrary;

    var centerX = state.board.width * 0.5 + (Math.random() - 0.5) * 30;
    var centerY = state.board.height * 0.5 + (Math.random() - 0.5) * 20;

    var placed = 0;
    var attempts = 0;
    var maxAttempts = density * 12;

    while (placed < density && attempts < maxAttempts) {
      attempts++;
      var r = Math.sqrt(Math.random()) * radius;
      var theta = Math.random() * Math.PI * 2;
      var candX = centerX + Math.cos(theta) * r;
      var candY = centerY + Math.sin(theta) * r;

      var compDef = candidates[Math.floor(Math.random() * candidates.length)];
      var halfW = compDef.footprint.width * 0.5 + 1.0;
      var halfH = compDef.footprint.height * 0.5 + 1.0;

      // Board boundary constraint
      if (!state.isSeamlessMode) {
        if (candX - halfW < 12 || candX + halfW > state.board.width - 12 ||
            candY - halfH < 12 || candY + halfH > state.board.height - 12) {
          continue;
        }
      }

      var bbox = { minX: candX - halfW, minY: candY - halfH, maxX: candX + halfW, maxY: candY + halfH };
      if (spatialIndex && spatialIndex.collides(bbox)) continue;

      var inst = {
        id: 'scatter_' + Date.now() + '_' + placed,
        defId: compDef.id,
        name: compDef.name,
        designator: getNextDesignator(compDef.packageType),
        x: candX,
        y: candY,
        rotation: (Math.random() > 0.5 ? 90 : 0),
        width: compDef.footprint.width,
        height: compDef.footprint.height,
        color: compDef.color || '#1e2430',
        pinCount: compDef.pinCount || 2,
        packageType: compDef.packageType || 'SMD'
      };
      state.components.push(inst);
      if (spatialIndex) spatialIndex.insert({ minX: bbox.minX, minY: bbox.minY, maxX: bbox.maxX, maxY: bbox.maxY, item: inst });
      placed++;
    }

    saveHistoryState('Scatter Components');
    if (window.showStudioToast) window.showStudioToast('Scattered ' + placed + ' editable components with clearance');
  }

  // ==========================================================================
  // RENDER PIPELINE
  // ==========================================================================
  function renderLoop() {
    if (!canvas || !canvas.isConnected || lifecycle.signal.aborted) return;
    renderCanvas();
    renderFrame = requestAnimationFrame(renderLoop);
  }

  function render() {
    renderCanvas();
  }

  function renderCanvas() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.view.showGrid) drawGrid();

    // 1. Reference Image
    if (state.layers.reference.visible && state.layers.reference.image) {
      ctx.save();
      ctx.globalAlpha = state.layers.reference.opacity;
      var origin = mmToScreen(0, 0);
      var end = mmToScreen(state.board.width, state.board.height);
      ctx.drawImage(state.layers.reference.image, origin.x, origin.y, end.x - origin.x, end.y - origin.y);
      ctx.restore();
    }

    // 2. Board Outline & Hole Cutouts
    if (state.layers.outline.visible) {
      drawBoardOutlineAndHoles();
    }

    // 3. Traces & Precision Vector Buses
    if (state.layers.traces.visible) {
      drawTraces();
      drawVectorBuses();
      drawScatterHeads();
    }

    // 4. Components
    if (state.layers.components.visible) {
      drawComponents();
    }

    // 5. Silkscreen
    if (state.layers.silkscreen.visible) {
      drawSilkscreen();
    }

    // 6. Active Drawing Vector Route & Floating Ghost Preview
    drawActiveRoutingPreview();

    // 7. Layer-Based Selection Visuals & Feedback HUD
    drawSelectionVisuals();
  }

  function drawGrid() {
    var g = state.view.gridSize;
    var startMm = screenToMm(0, 0);
    var endMm = screenToMm(canvas.width, canvas.height);

    ctx.save();
    ctx.strokeStyle = '#151c28';
    ctx.lineWidth = 1;

    for (var x = Math.floor(startMm.x / g) * g; x <= Math.ceil(endMm.x / g) * g; x += g) {
      var s = mmToScreen(x, 0);
      ctx.beginPath();
      ctx.moveTo(s.x, 0); ctx.lineTo(s.x, canvas.height);
      ctx.stroke();
    }
    for (var y = Math.floor(startMm.y / g) * g; y <= Math.ceil(endMm.y / g) * g; y += g) {
      var s2 = mmToScreen(0, y);
      ctx.beginPath();
      ctx.moveTo(0, s2.y); ctx.lineTo(canvas.width, s2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoardOutlineAndHoles() {
    ctx.save();

    // 1. Board Substrate Polygon
    ctx.beginPath();
    if (state.board.outline.length >= 3) {
      var first = mmToScreen(state.board.outline[0].x, state.board.outline[0].y);
      ctx.moveTo(first.x, first.y);
      for (var i = 1; i < state.board.outline.length; i++) {
        var pt = mmToScreen(state.board.outline[i].x, state.board.outline[i].y);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
    } else {
      var o = mmToScreen(0, 0);
      var e = mmToScreen(state.board.width, state.board.height);
      ctx.rect(o.x, o.y, e.x - o.x, e.y - o.y);
    }
    ctx.fillStyle = state.colors.substrate;
    ctx.fill();
    ctx.strokeStyle = state.colors.outline;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 2. Cutout Holes (Screw mount voids)
    state.holes.forEach(function (h) {
      var scr = mmToScreen(h.x, h.y);
      var r = h.radius * state.view.zoom;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      if (h.shape === 'square') ctx.rect(scr.x - r, scr.y - r, r * 2, r * 2);
      else ctx.arc(scr.x, scr.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Outer copper pad ring around screw
      ctx.beginPath();
      if (h.shape === 'square') ctx.strokeRect(scr.x - r - 2, scr.y - r - 2, (r + 2) * 2, (r + 2) * 2);
      else ctx.arc(scr.x, scr.y, r + 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Interactive crosshairs: ONLY visible when active layer is 'outline'
      if (state.activeLayer === 'outline') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(scr.x - r - 4, scr.y); ctx.lineTo(scr.x + r + 4, scr.y);
        ctx.moveTo(scr.x, scr.y - r - 4); ctx.lineTo(scr.x, scr.y + r + 4);
        ctx.stroke();
      }
    });

    // 3. Anchors & Bezier Handles
    if (state.activeLayer === 'outline' || state.activeTool === 'pen') {
      state.board.outline.forEach(function (pt, idx) {
        var scrPt = mmToScreen(pt.x, pt.y);
        ctx.beginPath();
        ctx.arc(scrPt.x, scrPt.y, state.selectedAnchorIndex === idx ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = state.selectedAnchorIndex === idx ? '#f59e0b' : '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Bezier tangent handles
        if (pt.cp1 && pt.cp2) {
          var cp1Scr = mmToScreen(pt.cp1.x, pt.cp1.y);
          var cp2Scr = mmToScreen(pt.cp2.x, pt.cp2.y);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
          ctx.beginPath();
          ctx.moveTo(cp1Scr.x, cp1Scr.y); ctx.lineTo(cp2Scr.x, cp2Scr.y);
          ctx.stroke();

          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(cp1Scr.x - 3, cp1Scr.y - 3, 6, 6);
          ctx.fillRect(cp2Scr.x - 3, cp2Scr.y - 3, 6, 6);
        }
      });
    }

    ctx.restore();
  }

  function drawTraces() {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    state.traces.forEach(function (trace) {
      if (trace.points.length < 2) return;
      ctx.beginPath();
      var p0 = mmToScreen(trace.points[0].x, trace.points[0].y);
      ctx.moveTo(p0.x, p0.y);
      for (var i = 1; i < trace.points.length; i++) {
        var p = mmToScreen(trace.points[i].x, trace.points[i].y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = state.colors.traces;
      ctx.lineWidth = Math.max(1.5, trace.width * state.view.zoom);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Draw Precision Vector Polyline Buses with Gradients, Glow & Connector Heads
  function drawVectorBuses() {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    state.buses.forEach(function (bus) {
      if (!bus.points || bus.points.length < 2) return;

      var isSelected = (state.selectedBus === bus || state.selectedItem === bus);
      var copperColor = isSelected ? '#38bdf8' : (state.colors.traces || '#f59e0b');
      var linesCount = bus.linesCount || 8;
      var spacingMm = bus.spacing || 1.2;
      var halfSpan = (linesCount - 1) * spacingMm * 0.5;

      // 1. Draw multi-line bundle along offset-aware vector polylines (no overlapping at bends)
      var bundleLinePoints = [];
      for (var l = 0; l < linesCount; l++) {
        var offsetMm = -halfSpan + l * spacingMm;
        var offsetPts = StudioCommon.computeOffsetPolyline(bus.points, offsetMm);
        bundleLinePoints.push(offsetPts);

        if (offsetPts.length >= 2) {
          ctx.beginPath();
          var p0Scr = mmToScreen(offsetPts[0].x, offsetPts[0].y);
          ctx.moveTo(p0Scr.x, p0Scr.y);
          for (var i = 1; i < offsetPts.length; i++) {
            var piScr = mmToScreen(offsetPts[i].x, offsetPts[i].y);
            ctx.lineTo(piScr.x, piScr.y);
          }
          // Clean Solid Copper Stroke
          ctx.strokeStyle = copperColor;
          ctx.lineWidth = Math.max(1.5, (bus.width || 1.6) * state.view.zoom);
          ctx.stroke();
        }
      }

      // 2. Hardware Connector End Caps (Merged Rectangle covering entire track OR Individual Vias)
      var startPt = bus.points[0];
      var nextPt = bus.points[1];
      var startAngle = Math.atan2(startPt.y - nextPt.y, startPt.x - nextPt.x);
      var headSizePx = (bus.headSize || 2.8) * state.view.zoom;
      var startScr = mmToScreen(startPt.x, startPt.y);

      var endPt = bus.points[bus.points.length - 1];
      var prevPt = bus.points[bus.points.length - 2];
      var endAngle = Math.atan2(endPt.y - prevPt.y, endPt.x - prevPt.x);
      var endScr = mmToScreen(endPt.x, endPt.y);

      var capMode = bus.capMode || (bus.mergeEndCaps !== false ? 'merged_rect' : 'individual_vias');
      var totalSpanMm = (linesCount - 1) * spacingMm;
      var depthMm = Math.max(2.5, spacingMm * 1.5);
      var accentBorder = isSelected ? '#38bdf8' : '#ffffff';

      if (capMode === 'merged_rect' || bus.mergeEndCaps === true) {
        // Option A: Merged Header Bar covering the ENTIRE track width with individual pin slots
        StudioCommon.drawMergedBusHeader(
          ctx,
          startScr,
          startAngle,
          totalSpanMm,
          depthMm,
          state.view.zoom,
          linesCount,
          spacingMm,
          copperColor,
          accentBorder
        );

        StudioCommon.drawMergedBusHeader(
          ctx,
          endScr,
          endAngle,
          totalSpanMm,
          depthMm,
          state.view.zoom,
          linesCount,
          spacingMm,
          copperColor,
          accentBorder
        );
      } else if (capMode === 'individual_vias') {
        // Option B: Each trace line has its own individual circular via pad
        var viaRadPx = Math.max(3.0, (spacingMm * 0.42) * state.view.zoom);
        for (var vl = 0; vl < bundleLinePoints.length; vl++) {
          var linePts = bundleLinePoints[vl];
          if (linePts.length > 0) {
            var stPScr = mmToScreen(linePts[0].x, linePts[0].y);
            StudioCommon.drawIndividualVia(ctx, stPScr, viaRadPx, copperColor, accentBorder);

            var enPScr = mmToScreen(linePts[linePts.length - 1].x, linePts[linePts.length - 1].y);
            StudioCommon.drawIndividualVia(ctx, enPScr, viaRadPx, copperColor, accentBorder);
          }
        }
      } else if (capMode === 'individual_heads') {
        // Option C: Individual selected connector heads per trace
        for (var hl = 0; hl < bundleLinePoints.length; hl++) {
          var hLinePts = bundleLinePoints[hl];
          if (hLinePts.length > 0) {
            var hStScr = mmToScreen(hLinePts[0].x, hLinePts[0].y);
            StudioCommon.drawConnectorHead(
              ctx,
              hStScr,
              startAngle,
              bus.startHead || state.busConfig.startHead,
              headSizePx * 0.75,
              copperColor,
              accentBorder
            );

            var hEnScr = mmToScreen(hLinePts[hLinePts.length - 1].x, hLinePts[hLinePts.length - 1].y);
            StudioCommon.drawConnectorHead(
              ctx,
              hEnScr,
              endAngle,
              bus.endHead || state.busConfig.endHead,
              headSizePx * 0.75,
              copperColor,
              accentBorder
            );
          }
        }
      } else {
        // Option D: Single Center Head (Legacy)
        StudioCommon.drawConnectorHead(
          ctx,
          startScr,
          startAngle,
          bus.startHead || state.busConfig.startHead,
          headSizePx,
          copperColor,
          accentBorder
        );

        StudioCommon.drawConnectorHead(
          ctx,
          endScr,
          endAngle,
          bus.endHead || state.busConfig.endHead,
          headSizePx,
          copperColor,
          accentBorder
        );
      }

      // Node Handles (when Bus Node Edit is Active)
      if (state.isBusNodeEditActive && isSelected) {
        // Vertex handles
        bus.points.forEach(function (v, vIdx) {
          var vScr = mmToScreen(v.x, v.y);
          ctx.fillStyle = state.selectedBusNodeIndex === vIdx ? '#f59e0b' : '#06b6d4';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.fillRect(vScr.x - 4, vScr.y - 4, 8, 8);
          ctx.strokeRect(vScr.x - 4, vScr.y - 4, 8, 8);
        });

        // Midpoint insert '+' indicators
        for (var s = 0; s < bus.points.length - 1; s++) {
          var mx = (bus.points[s].x + bus.points[s + 1].x) * 0.5;
          var my = (bus.points[s].y + bus.points[s + 1].y) * 0.5;
          var mScr = mmToScreen(mx, my);
          ctx.beginPath();
          ctx.arc(mScr.x, mScr.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(6, 182, 212, 0.4)';
          ctx.fill();
          ctx.strokeStyle = '#06b6d4';
          ctx.stroke();
        }
      }
    });

    ctx.restore();
  }

  // Draw Independent Scatter Terminal Heads
  function drawScatterHeads() {
    ctx.save();
    state.scatterHeads.forEach(function (head) {
      var scr = mmToScreen(head.x, head.y);
      var s = (head.size || 2.8) * state.view.zoom;
      var isSelected = state.selectedItem === head;

      StudioCommon.drawConnectorHead(
        ctx,
        scr,
        0,
        head.type || 'via',
        s,
        head.color || state.colors.traces,
        isSelected ? '#f59e0b' : '#ffffff'
      );

      // Label
      if (head.label) {
        ctx.font = '9px monospace';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(head.label, scr.x + s * 0.6, scr.y - s * 0.4);
      }
    });
    ctx.restore();
  }

  // Draw active drawing route preview and ghost preset stamp
  function drawActiveRoutingPreview() {
    ctx.save();

    // 1. Ghost Preset Stamp under cursor
    if (state.activeBusStampPreset && state.activeRoute.currentCursorMm) {
      var mm = state.activeRoute.currentCursorMm;
      var scr = mmToScreen(mm.x, mm.y);

      ctx.save();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;

      // Draw faint ghost of preset
      var halfW = 25 * (state.view.zoom / 3.5);
      ctx.strokeRect(scr.x - halfW, scr.y - 15, halfW * 2, 30);
      ctx.font = '10px monospace';
      ctx.fillStyle = '#06b6d4';
      ctx.fillText('STAMP: ' + state.activeBusStampPreset, scr.x - halfW, scr.y - 20);
      ctx.restore();
    }

    // 2. Active Vector Route Line Preview
    if (state.activeRoute.isRouting && state.activeRoute.points.length > 0) {
      ctx.beginPath();
      var firstScr = mmToScreen(state.activeRoute.points[0].x, state.activeRoute.points[0].y);
      ctx.moveTo(firstScr.x, firstScr.y);

      for (var i = 1; i < state.activeRoute.points.length; i++) {
        var pScr = mmToScreen(state.activeRoute.points[i].x, state.activeRoute.points[i].y);
        ctx.lineTo(pScr.x, pScr.y);
      }

      // Draw preview line to current mouse position
      if (state.activeRoute.currentCursorMm) {
        var lastP = state.activeRoute.points[state.activeRoute.points.length - 1];
        var intermediate = StudioCommon.routeOrtho45(lastP, state.activeRoute.currentCursorMm);
        for (var k = 1; k < intermediate.length; k++) {
          var kScr = mmToScreen(intermediate[k].x, intermediate[k].y);
          ctx.lineTo(kScr.x, kScr.y);
        }
      }

      ctx.strokeStyle = state.activeRoute.type === 'bus' ? '#06b6d4' : '#f59e0b';
      ctx.lineWidth = state.activeRoute.type === 'bus' ? (state.busConfig.customWidth * state.view.zoom) : 2.5;
      ctx.setLineDash([6, 3]);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawComponents() {
    ctx.save();
    state.components.forEach(function (c) {
      var scr = mmToScreen(c.x, c.y);
      var w = c.width * state.view.zoom;
      var h = c.height * state.view.zoom;

      ctx.save();
      ctx.translate(scr.x, scr.y);
      ctx.rotate((c.rotation * Math.PI) / 180);

      // Solder pads
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-w * 0.5 - 2, -h * 0.5 - 2, w + 4, h + 4);

      // Package body
      ctx.fillStyle = c.color;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

      var isSelected = state.selectedItem === c;
      ctx.strokeStyle = isSelected ? '#f59e0b' : '#334155';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);

      // Pin 1 indicator
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(-w * 0.5 + 3, -h * 0.5 + 3, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
    ctx.restore();
  }

  function drawSilkscreen() {
    ctx.save();
    ctx.font = '10px monospace';
    ctx.fillStyle = state.colors.silkscreen;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    state.components.forEach(function (c) {
      var scr = mmToScreen(c.x, c.y);
      ctx.fillText(c.designator, scr.x, scr.y);
    });

    ctx.restore();
  }

  // Distance from point to polyline
  function distToPolyline(pt, points) {
    if (!points || points.length < 2) return Infinity;
    var minDist = Infinity;
    for (var i = 0; i < points.length - 1; i++) {
      var d = distToSegment(pt, points[i], points[i + 1]);
      if (d < minDist) minDist = d;
    }
    return minDist;
  }

  // Distance from point p to segment v-w
  function distToSegment(p, v, w) {
    var l2 = (v.x - w.x) * (v.x - w.x) + (v.y - w.y) * (v.y - w.y);
    if (l2 === 0) return StudioCommon.dist(p, v);
    var t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    var proj = { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) };
    return StudioCommon.dist(p, proj);
  }

  // Draw rich interactive selection visuals & feedback badges based on active layer
  function drawSelectionVisuals() {
    if (!state.selectedItem) return;

    ctx.save();

    // 1. Component Selection Visuals
    if (state.selectedItemType === 'component') {
      var c = state.selectedItem;
      var scr = mmToScreen(c.x, c.y);
      var w = c.width * state.view.zoom;
      var h = c.height * state.view.zoom;

      ctx.save();
      ctx.translate(scr.x, scr.y);
      ctx.rotate((c.rotation * Math.PI) / 180);

      // Glowing Cyan Bounding Box
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 6;
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      var pad = 6;
      ctx.strokeRect(-w * 0.5 - pad, -h * 0.5 - pad, w + pad * 2, h + pad * 2);

      // Corner Drag Handles
      ctx.shadowBlur = 0;
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1.5;
      var hs = 6;
      [
        [-w * 0.5 - pad, -h * 0.5 - pad],
        [w * 0.5 + pad, -h * 0.5 - pad],
        [w * 0.5 + pad, h * 0.5 + pad],
        [-w * 0.5 - pad, h * 0.5 + pad]
      ].forEach(function (pt) {
        ctx.fillRect(pt[0] - hs * 0.5, pt[1] - hs * 0.5, hs, hs);
        ctx.strokeRect(pt[0] - hs * 0.5, pt[1] - hs * 0.5, hs, hs);
      });

      // Rotation Handle Stalk & Ring
      ctx.beginPath();
      ctx.moveTo(0, -h * 0.5 - pad);
      ctx.lineTo(0, -h * 0.5 - pad - 16);
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -h * 0.5 - pad - 16, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#06b6d4';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Center Crosshair
      ctx.beginPath();
      ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
      ctx.moveTo(0, -6); ctx.lineTo(0, 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      ctx.restore();

      // Floating Info Badge HUD above component (unrotated for clean reading)
      var badgeText = (c.designator || 'U?') + ' · ' + (c.name || 'Component') + ' (' + c.width.toFixed(1) + '×' + c.height.toFixed(1) + 'mm · ' + (c.rotation || 0) + '°)';
      ctx.font = 'bold 11px monospace';
      var textW = ctx.measureText(badgeText).width;
      var badgeX = scr.x - textW * 0.5 - 8;
      var badgeY = scr.y - (h * 0.5) - 36;

      ctx.fillStyle = 'rgba(7, 10, 18, 0.94)';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1;
      ctx.fillRect(badgeX, badgeY, textW + 16, 22);
      ctx.strokeRect(badgeX, badgeY, textW + 16, 22);

      ctx.fillStyle = '#22d3ee';
      ctx.fillText(badgeText, badgeX + 8, badgeY + 15);
    }

    // 2. Bus Selection Visuals
    else if (state.selectedItemType === 'bus' || state.selectedBus) {
      var bus = state.selectedBus || state.selectedItem;
      if (bus && bus.points && bus.points.length >= 2) {
        // Glowing Outline Aura
        ctx.save();
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(3, (bus.width || 1.6) * state.view.zoom + 4);
        ctx.beginPath();
        var p0 = mmToScreen(bus.points[0].x, bus.points[0].y);
        ctx.moveTo(p0.x, p0.y);
        for (var i = 1; i < bus.points.length; i++) {
          var pi = mmToScreen(bus.points[i].x, bus.points[i].y);
          ctx.lineTo(pi.x, pi.y);
        }
        ctx.stroke();
        ctx.restore();

        // Node vertex diamond handles along the polyline
        bus.points.forEach(function (pt, idx) {
          var scrP = mmToScreen(pt.x, pt.y);
          ctx.fillStyle = (state.selectedBusNodeIndex === idx) ? '#f59e0b' : '#ffffff';
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(scrP.x, scrP.y - 6);
          ctx.lineTo(scrP.x + 6, scrP.y);
          ctx.lineTo(scrP.x, scrP.y + 6);
          ctx.lineTo(scrP.x - 6, scrP.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });

        // Floating HUD tag at midpoint
        var midIdx = Math.floor(bus.points.length / 2);
        var midPt = bus.points[midIdx];
        var midScr = mmToScreen(midPt.x, midPt.y);
        var busBadge = (bus.name || 'Vector Bus') + ' · ' + (bus.linesCount || 8) + ' Lines · Width: ' + (bus.width || 1.6).toFixed(1) + 'mm';
        ctx.font = 'bold 11px monospace';
        var bW = ctx.measureText(busBadge).width;
        ctx.fillStyle = 'rgba(7, 10, 18, 0.94)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.fillRect(midScr.x - bW * 0.5 - 8, midScr.y - 30, bW + 16, 22);
        ctx.strokeRect(midScr.x - bW * 0.5 - 8, midScr.y - 30, bW + 16, 22);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(busBadge, midScr.x - bW * 0.5, midScr.y - 15);
      }
    }

    // 3. Hole Selection Visuals
    else if (state.selectedItemType === 'hole') {
      var h = state.selectedItem;
      var scrH = mmToScreen(h.x, h.y);
      var rPx = h.radius * state.view.zoom;

      // Concentric selection halo
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(scrH.x, scrH.y, rPx + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Alignment Crosshairs extending across canvas bounds
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, scrH.y); ctx.lineTo(canvas.width, scrH.y);
      ctx.moveTo(scrH.x, 0); ctx.lineTo(scrH.x, canvas.height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Floating Badge
      var holeBadge = (h.id || 'Hole') + ' · Ø' + (h.radius * 2).toFixed(1) + 'mm · Pos: (' + h.x.toFixed(1) + ', ' + h.y.toFixed(1) + ')';
      ctx.font = 'bold 11px monospace';
      var hW = ctx.measureText(holeBadge).width;
      ctx.fillStyle = 'rgba(7, 10, 18, 0.94)';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1;
      ctx.fillRect(scrH.x - hW * 0.5 - 8, scrH.y - rPx - 28, hW + 16, 22);
      ctx.strokeRect(scrH.x - hW * 0.5 - 8, scrH.y - rPx - 28, hW + 16, 22);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText(holeBadge, scrH.x - hW * 0.5, scrH.y - rPx - 13);
    }

    // 4. Anchor Vertex Selection Visuals
    else if (state.selectedItemType === 'anchor' && state.selectedAnchorIndex !== -1) {
      var ptA = state.board.outline[state.selectedAnchorIndex];
      if (ptA) {
        var scrA = mmToScreen(ptA.x, ptA.y);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(scrA.x, scrA.y, 9, 0, Math.PI * 2);
        ctx.stroke();

        var anchorBadge = 'Vertex #' + (state.selectedAnchorIndex + 1) + ' · (' + ptA.x.toFixed(1) + ', ' + ptA.y.toFixed(1) + ' mm)';
        ctx.font = 'bold 11px monospace';
        var aW = ctx.measureText(anchorBadge).width;
        ctx.fillStyle = 'rgba(7, 10, 18, 0.94)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.fillRect(scrA.x - aW * 0.5 - 8, scrA.y - 30, aW + 16, 22);
        ctx.strokeRect(scrA.x - aW * 0.5 - 8, scrA.y - 30, aW + 16, 22);
        ctx.fillStyle = '#f59e0b';
        ctx.fillText(anchorBadge, scrA.x - aW * 0.5, scrA.y - 15);
      }
    }

    // 5. Scatter Head Selection Visuals
    else if (state.selectedItemType === 'scatter_head') {
      var sh = state.selectedItem;
      var scrSH = mmToScreen(sh.x, sh.y);
      var rSH = (sh.size || 2.8) * state.view.zoom;

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(scrSH.x, scrSH.y, rSH + 6, 0, Math.PI * 2);
      ctx.stroke();

      var shBadge = (sh.label || 'Terminal') + ' · ' + (sh.type || 'via') + ' · (' + sh.x.toFixed(1) + ', ' + sh.y.toFixed(1) + ')';
      ctx.font = 'bold 11px monospace';
      var shW = ctx.measureText(shBadge).width;
      ctx.fillStyle = 'rgba(7, 10, 18, 0.94)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.fillRect(scrSH.x - shW * 0.5 - 8, scrSH.y - rSH - 26, shW + 16, 22);
      ctx.strokeRect(scrSH.x - shW * 0.5 - 8, scrSH.y - rSH - 26, shW + 16, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(shBadge, scrSH.x - shW * 0.5, scrSH.y - rSH - 11);
    }

    ctx.restore();
  }
  function setupExportEvents() {
    var btnExport = document.getElementById('btn-export-mpcb');
    if (btnExport) btnExport.addEventListener('click', exportMPCBArchive);

    var importInput = document.getElementById('import-mpcb-input');
    if (importInput) {
      importInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (file) importMPCBArchive(file);
      });
    }

    var refInput = document.getElementById('ref-image-input');
    if (refInput) {
      refInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (evt) {
          var img = new Image();
          img.onload = function () {
            state.layers.reference.image = img;
            if (window.showStudioToast) window.showStudioToast('Loaded reference image for board outline tracing');
          };
          img.src = evt.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
  }

  function exportMPCBArchive() {
    if (typeof JSZip === 'undefined') {
      alert('JSZip library is not loaded.');
      return;
    }

    var zip = new JSZip();

    // 1. Manifest (strictly excludes reference background)
    var manifest = {
      formatVersion: '1.1.0',
      generator: 'Sci-Fi Designer Studio v1.1.0',
      timestamp: new Date().toISOString(),
      board: {
        width: state.board.width,
        height: state.board.height,
        thickness: state.board.thickness,
        units: 'mm',
        origin: [0, 0],
        outline: state.board.outline,
        holes: state.holes
      },
      layers: [
        { id: 'board', name: 'Board Outline', visible: state.layers.outline.visible },
        { id: 'traces', name: 'Connector / Traces', visible: state.layers.traces.visible },
        { id: 'components', name: 'Components', visible: state.layers.components.visible }
      ],
      components: state.components.map(function (c) {
        return {
          id: c.id,
          defId: c.defId,
          name: c.name,
          designator: c.designator,
          position: { x: c.x, y: c.y, z: 0 },
          rotation: c.rotation,
          scale: { x: 1, y: 1, z: 1 },
          footprint: { width: c.width, height: c.height },
          packageType: c.packageType,
          modelRef: 'assets/components/' + c.defId + '.obj'
        };
      }),
      traces: state.traces.map(function (t) {
        return {
          id: t.id,
          width: t.width,
          style: t.style,
          points: t.points
        };
      }),
      buses: state.buses.map(function (b) {
        return {
          id: b.id,
          name: b.name,
          width: b.width,
          linesCount: b.linesCount,
          spacing: b.spacing,
          gradientStart: b.gradientStart,
          gradientFinish: b.gradientFinish,
          glowColor: b.glowColor,
          startHead: b.startHead,
          endHead: b.endHead,
          points: b.points
        };
      }),
      scatterHeads: state.scatterHeads
    };
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));

    // 2. Wavefront OBJ with distinct groups for Board, Traces & Terminals
    var objLines = [
      '# Wavefront OBJ generated by Sci-Fi Designer Studio',
      '# Discrete Vertex Groups for Blender Interchange',
      'mtllib board.mtl',
      '',
      'o Board_Substrate',
      'g Board_Polygon',
      'usemtl Substrate_Material'
    ];

    var vertOffset = 1;
    // Board outline vertices
    state.board.outline.forEach(function (pt) {
      objLines.push('v ' + (pt.x * 0.001).toFixed(6) + ' 0.000000 ' + (-pt.y * 0.001).toFixed(6));
    });
    var boardFace = [];
    for (var f = 0; f < state.board.outline.length; f++) boardFace.push(vertOffset + f);
    objLines.push('f ' + boardFace.join(' '));
    vertOffset += state.board.outline.length;

    // Traces Vertex Group (Separated for Blender handling)
    objLines.push('');
    objLines.push('o Traces_Network');
    objLines.push('g Connector_Traces');
    objLines.push('usemtl Traces_Copper');

    state.traces.forEach(function (tr) {
      if (tr.points.length < 2) return;
      var lineIndices = [];
      for (var p = 0; p < tr.points.length; p++) {
        var pt = tr.points[p];
        objLines.push('v ' + (pt.x * 0.001).toFixed(6) + ' 0.000200 ' + (-pt.y * 0.001).toFixed(6));
        lineIndices.push(vertOffset++);
      }
      objLines.push('l ' + lineIndices.join(' '));
    });

    // Vector Buses in Traces Group
    state.buses.forEach(function (bus) {
      if (!bus.points || bus.points.length < 2) return;
      var busIndices = [];
      for (var bp = 0; bp < bus.points.length; bp++) {
        var bpt = bus.points[bp];
        objLines.push('v ' + (bpt.x * 0.001).toFixed(6) + ' 0.000250 ' + (-bpt.y * 0.001).toFixed(6));
        busIndices.push(vertOffset++);
      }
      objLines.push('l ' + busIndices.join(' '));
    });

    // Terminal Heads & Scatter Pads Group
    objLines.push('');
    objLines.push('o Terminal_Pads');
    objLines.push('g Cutouts_And_Pads');
    objLines.push('usemtl Terminal_Gold');

    state.scatterHeads.forEach(function (sh) {
      objLines.push('v ' + (sh.x * 0.001).toFixed(6) + ' 0.000300 ' + (-sh.y * 0.001).toFixed(6));
      objLines.push('p ' + (vertOffset++));
    });

    zip.file('board.obj', objLines.join('\n'));

    // 3. MTL Material
    var mtlContent = [
      'newmtl Substrate_Material',
      'Ka 0.05 0.07 0.10',
      'Kd 0.08 0.11 0.16',
      'Ks 0.20 0.20 0.20',
      'map_Kd texture_board.png',
      '',
      'newmtl Traces_Copper',
      'Ka 0.60 0.35 0.05',
      'Kd 0.95 0.60 0.10',
      'Ks 0.80 0.70 0.40',
      'Ns 64.0',
      '',
      'newmtl Terminal_Gold',
      'Ka 0.70 0.50 0.10',
      'Kd 0.98 0.75 0.15',
      'Ks 0.90 0.85 0.50',
      'Ns 96.0'
    ].join('\n');
    zip.file('board.mtl', mtlContent);

    // 4. Render Board Surface Texture for export (strictly excluding background image)
    var exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1024;
    exportCanvas.height = 1024;
    var exCtx = exportCanvas.getContext('2d');

    // Fill substrate
    exCtx.fillStyle = state.colors.substrate;
    exCtx.fillRect(0, 0, 1024, 1024);

    // Draw board outline
    exCtx.strokeStyle = state.colors.outline;
    exCtx.lineWidth = 4;
    exCtx.strokeRect(40, 40, 944, 944);

    // Draw Traces
    exCtx.strokeStyle = state.colors.traces;
    exCtx.lineWidth = 3;
    state.traces.forEach(function (tr) {
      if (tr.points.length < 2) return;
      exCtx.beginPath();
      var p0 = tr.points[0];
      exCtx.moveTo((p0.x / state.board.width) * 1024, (p0.y / state.board.height) * 1024);
      for (var i = 1; i < tr.points.length; i++) {
        var p = tr.points[i];
        exCtx.lineTo((p.x / state.board.width) * 1024, (p.y / state.board.height) * 1024);
      }
      exCtx.stroke();
    });

    // Draw Vector Buses
    state.buses.forEach(function (bus) {
      if (!bus.points || bus.points.length < 2) return;
      exCtx.strokeStyle = bus.gradientFinish || '#06b6d4';
      exCtx.lineWidth = (bus.width || 1.6) * 4;
      exCtx.beginPath();
      var bp0 = bus.points[0];
      exCtx.moveTo((bp0.x / state.board.width) * 1024, (bp0.y / state.board.height) * 1024);
      for (var bi = 1; bi < bus.points.length; bi++) {
        var bp = bus.points[bi];
        exCtx.lineTo((bp.x / state.board.width) * 1024, (bp.y / state.board.height) * 1024);
      }
      exCtx.stroke();
    });

    // Draw Components
    exCtx.fillStyle = '#1e2430';
    state.components.forEach(function (c) {
      var cx = (c.x / state.board.width) * 1024;
      var cy = (c.y / state.board.height) * 1024;
      var cw = (c.width / state.board.width) * 1024;
      var ch = (c.height / state.board.height) * 1024;
      exCtx.fillRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
    });

    var texData = exportCanvas.toDataURL('image/png').split(',')[1];
    zip.file('texture_board.png', texData, { base64: true });

    // Generate and trigger download
    zip.generateAsync({ type: 'blob' }).then(function (content) {
      var url = URL.createObjectURL(content);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'sci_fi_board_project.mpcb.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (window.showStudioToast) window.showStudioToast('Exported sci_fi_board_project.mpcb.zip with separate OBJ groups');
    });
  }

  function importMPCBArchive(file) {
    if (typeof JSZip === 'undefined') return;
    JSZip.loadAsync(file).then(function (zip) {
      var manifestFile = zip.file('manifest.json');
      if (manifestFile) {
        manifestFile.async('string').then(function (text) {
          var data = JSON.parse(text);
          if (data.board) {
            state.board.width = data.board.width || 160;
            state.board.height = data.board.height || 100;
            if (data.board.outline) state.board.outline = data.board.outline;
            if (data.board.holes) state.holes = data.board.holes;
          }
          if (data.components) state.components = data.components;
          if (data.traces) state.traces = data.traces;
          if (data.buses) state.buses = data.buses;
          if (data.scatterHeads) state.scatterHeads = data.scatterHeads;
          reindexSpatial();
          saveHistoryState('Import MPCB Project');
          if (window.showStudioToast) window.showStudioToast('Successfully imported ' + file.name);
        });
      }
    }).catch(function (err) {
      console.error(err);
      alert('Could not parse .mpcb archive: ' + err.message);
    });
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init, { once: true }); } else { init(); }
})();
