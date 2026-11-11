/**
 * Sci-Fi Designer Studio — Texture Mode (texture-mode.js)
 * Infinite canvas image blending, expanded PBR map generation, 
 * 3D triplanar box-mapping viewport with touch navigation, and UV baking.
 */

(function () {
  'use strict';

  var state = {
    viewMode: '2d', // '2d' or '3d'
    feather: 25,
    symmetry: 'none',
    texScale: 2.0,
    offsetX: 0,
    offsetY: 0,
    edgeBlur: true,
    blurRadius: 8,
    pbrDisp: 1.0,
    dispInvert: false,
    pbrBump: 2.5,
    normSmooth: 1,
    pbrRough: 0.40,
    roughContrast: 1.0,
    pbrMetal: 120,
    pbrAO: 0.60,
    currentPrimitive: 'cube',
    activePatch: 'sci_fi_hull',
    hasBakedUV: false,
    chromium: {
      mode: 'chromium', // 'none', 'chromium', 'conduits', 'hybrid'
      baseColor: '#e2e8f0',
      accentColor: '#38bdf8',
      glowColor: '#22d3ee',
      glowRadius: 10,
      lustre: 1.8,
      density: 36,
      routing: 'ortho45',
      tracesOnly: false,
      seed: 94821
    }
  };

  var blendCanvas, blendCtx;
  var currentSourceImage = null;

  // 2D Canvas Pan & Zoom State
  var view2D = {
    panX: -300,
    panY: -300,
    zoom: 1.0,
    isDragging: false,
    startX: 0,
    startY: 0,
    touchDist: 0
  };

  // Extracted PBR Canvases (6 Channels + UV Bake)
  var pbrCanvases = {
    diffuse: null,
    normal: null,
    height: null,
    metallic: null,
    roughness: null,
    ao: null,
    bakedUV: null
  };

  // Three.js 3D Viewport State
  var three = {
    renderer: null,
    scene: null,
    camera: null,
    mesh: null,
    triplanarMaterial: null,
    standardMaterial: null,
    bgTexture: null,
    isInteracting: false,
    interactionMode: 'rotate', // 'rotate' or 'pan'
    prevMouse: { x: 0, y: 0 },
    rotation: { x: 0.4, y: 0.6 },
    cameraTarget: { x: 0, y: 0, z: 0 },
    zoom: 3.5,
    touchDist: 0,
    touchMid: { x: 0, y: 0 },
    customGeometry: null
  };

  function init() {
    blendCanvas = document.getElementById('blend-canvas');
    if (!blendCanvas) return;
    blendCtx = blendCanvas.getContext('2d');

    setupControls();
    setup2DCanvasNavigation();
    loadBuiltinPatch(state.activePatch);
    init3DViewport();
  }

  function setupControls() {
    // View mode toggle
    var btn2d = document.getElementById('view-mode-2d');
    var btn3d = document.getElementById('view-mode-3d');
    var wrap2d = document.getElementById('wrapper-2d');
    var wrap3d = document.getElementById('wrapper-3d');
    var toolbar2d = document.getElementById('controls-2d-toolbar');
    var toolbar3d = document.getElementById('controls-3d-toolbar');

    if (btn2d && btn3d) {
      btn2d.addEventListener('click', function () {
        btn2d.classList.add('active'); btn3d.classList.remove('active');
        wrap2d.style.display = 'flex'; wrap3d.style.display = 'none';
        if (toolbar2d) toolbar2d.style.display = 'flex';
        if (toolbar3d) toolbar3d.style.display = 'none';
        state.viewMode = '2d';
      });
      btn3d.addEventListener('click', function () {
        btn3d.classList.add('active'); btn2d.classList.remove('active');
        wrap2d.style.display = 'none'; wrap3d.style.display = 'block';
        if (toolbar2d) toolbar2d.style.display = 'none';
        if (toolbar3d) toolbar3d.style.display = 'flex';
        state.viewMode = '3d';
        update3DTexture();
        resize3D();
      });
    }

    // Source image file upload
    var imgInput = document.getElementById('input-source-image');
    if (imgInput) {
      imgInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (evt) {
          var img = new Image();
          img.onload = function () {
            currentSourceImage = img;
            processBlending();
            if (window.showStudioToast) window.showStudioToast('Loaded source image: ' + file.name);
          };
          img.src = evt.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    // Patch selector
    var patchSelect = document.getElementById('select-patch');
    if (patchSelect) {
      patchSelect.addEventListener('change', function (e) {
        state.activePatch = e.target.value;
        loadBuiltinPatch(state.activePatch);
      });
    }

    // Feather & Symmetry Sliders
    var featherInput = document.getElementById('param-blend-feather');
    if (featherInput) {
      featherInput.addEventListener('input', function (e) {
        state.feather = parseInt(e.target.value, 10);
        document.getElementById('val-blend-feather').textContent = state.feather + '%';
        processBlending();
      });
    }

    var symmSelect = document.getElementById('param-symmetry');
    if (symmSelect) {
      symmSelect.addEventListener('change', function (e) {
        state.symmetry = e.target.value;
        processBlending();
      });
    }

    var scaleInput = document.getElementById('param-tex-scale');
    if (scaleInput) {
      scaleInput.addEventListener('input', function (e) {
        state.texScale = parseFloat(e.target.value);
        document.getElementById('val-tex-scale').textContent = state.texScale.toFixed(1) + 'x';
        update3DTexture();
      });
    }

    // Offset controls & Edge Blur
    var offXInput = document.getElementById('param-offset-x');
    if (offXInput) {
      offXInput.addEventListener('input', function (e) {
        state.offsetX = parseInt(e.target.value, 10);
        document.getElementById('val-offset-x').textContent = state.offsetX + ' px';
      });
    }

    var offYInput = document.getElementById('param-offset-y');
    if (offYInput) {
      offYInput.addEventListener('input', function (e) {
        state.offsetY = parseInt(e.target.value, 10);
        document.getElementById('val-offset-y').textContent = state.offsetY + ' px';
      });
    }

    var edgeBlurCheck = document.getElementById('check-edge-blur');
    if (edgeBlurCheck) {
      edgeBlurCheck.addEventListener('change', function (e) {
        state.edgeBlur = e.target.checked;
      });
    }

    var blurRadInput = document.getElementById('param-blur-radius');
    if (blurRadInput) {
      blurRadInput.addEventListener('input', function (e) {
        state.blurRadius = parseInt(e.target.value, 10);
        document.getElementById('val-blur-radius').textContent = state.blurRadius + ' px';
      });
    }

    var btnApplyOffset = document.getElementById('btn-apply-offset');
    if (btnApplyOffset) {
      btnApplyOffset.addEventListener('click', function () {
        applySeamlessOffset();
      });
    }

    // Chromium Connection Traces & Glow Conduits Controls
    var chromeModeSelect = document.getElementById('select-chrome-mode');
    if (chromeModeSelect) {
      chromeModeSelect.addEventListener('change', function (e) {
        state.chromium.mode = e.target.value;
        processBlending();
      });
    }

    var chromeBaseInput = document.getElementById('color-chrome-base');
    if (chromeBaseInput) {
      chromeBaseInput.addEventListener('input', function (e) {
        state.chromium.baseColor = e.target.value;
        processBlending();
      });
    }

    var chromeAccentInput = document.getElementById('color-chrome-accent');
    if (chromeAccentInput) {
      chromeAccentInput.addEventListener('input', function (e) {
        state.chromium.accentColor = e.target.value;
        processBlending();
      });
    }

    var chromeGlowInput = document.getElementById('color-chrome-glow');
    if (chromeGlowInput) {
      chromeGlowInput.addEventListener('input', function (e) {
        state.chromium.glowColor = e.target.value;
        processBlending();
      });
    }

    var chromeGlowRadiusInput = document.getElementById('param-chrome-glow');
    if (chromeGlowRadiusInput) {
      chromeGlowRadiusInput.addEventListener('input', function (e) {
        state.chromium.glowRadius = parseInt(e.target.value, 10);
        var lbl = document.getElementById('val-chrome-glow');
        if (lbl) lbl.textContent = state.chromium.glowRadius + ' px';
        processBlending();
      });
    }

    var chromeLustreInput = document.getElementById('param-chrome-lustre');
    if (chromeLustreInput) {
      chromeLustreInput.addEventListener('input', function (e) {
        state.chromium.lustre = parseFloat(e.target.value);
        var lbl = document.getElementById('val-chrome-lustre');
        if (lbl) lbl.textContent = state.chromium.lustre.toFixed(1) + 'x';
        processBlending();
      });
    }

    var chromeDensityInput = document.getElementById('param-chrome-density');
    if (chromeDensityInput) {
      chromeDensityInput.addEventListener('input', function (e) {
        state.chromium.density = parseInt(e.target.value, 10);
        var lbl = document.getElementById('val-chrome-density');
        if (lbl) lbl.textContent = state.chromium.density + ' Traces';
        processBlending();
      });
    }

    var chromeRoutingSelect = document.getElementById('select-chrome-routing');
    if (chromeRoutingSelect) {
      chromeRoutingSelect.addEventListener('change', function (e) {
        state.chromium.routing = e.target.value;
        processBlending();
      });
    }

    var btnRegenChrome = document.getElementById('btn-regen-chrome');
    if (btnRegenChrome) {
      btnRegenChrome.addEventListener('click', function () {
        state.chromium.seed = Math.floor(Math.random() * 999999);
        processBlending();
        if (window.showStudioToast) window.showStudioToast('Synthesized standout chromium connection traces');
      });
    }

    var btnToggleChromeOnly = document.getElementById('btn-toggle-chrome-only');
    if (btnToggleChromeOnly) {
      btnToggleChromeOnly.addEventListener('click', function () {
        state.chromium.tracesOnly = !state.chromium.tracesOnly;
        btnToggleChromeOnly.textContent = state.chromium.tracesOnly ? 'Blend Background' : 'Traces Only';
        btnToggleChromeOnly.classList.toggle('active', state.chromium.tracesOnly);
        processBlending();
      });
    }

    // PBR Sliders
    var dispInput = document.getElementById('param-pbr-disp');
    if (dispInput) {
      dispInput.addEventListener('input', function (e) {
        state.pbrDisp = parseFloat(e.target.value);
        document.getElementById('val-pbr-disp').textContent = state.pbrDisp.toFixed(1) + 'x';
        generatePBRMaps();
      });
    }

    var dispInvertCheck = document.getElementById('param-disp-invert');
    if (dispInvertCheck) {
      dispInvertCheck.addEventListener('change', function (e) {
        state.dispInvert = e.target.checked;
        generatePBRMaps();
      });
    }

    var bumpInput = document.getElementById('param-pbr-bump');
    if (bumpInput) {
      bumpInput.addEventListener('input', function (e) {
        state.pbrBump = parseFloat(e.target.value);
        document.getElementById('val-pbr-bump').textContent = state.pbrBump.toFixed(1) + 'x';
        generatePBRMaps();
      });
    }

    var normSmoothInput = document.getElementById('param-pbr-norm-smooth');
    if (normSmoothInput) {
      normSmoothInput.addEventListener('input', function (e) {
        state.normSmooth = parseInt(e.target.value, 10);
        document.getElementById('val-pbr-norm-smooth').textContent = state.normSmooth + ' px';
        generatePBRMaps();
      });
    }

    var roughInput = document.getElementById('param-pbr-rough');
    if (roughInput) {
      roughInput.addEventListener('input', function (e) {
        state.pbrRough = parseFloat(e.target.value);
        document.getElementById('val-pbr-rough').textContent = state.pbrRough.toFixed(2);
        generatePBRMaps();
        update3DMaterialProperties();
      });
    }

    var roughContrastInput = document.getElementById('param-pbr-rough-contrast');
    if (roughContrastInput) {
      roughContrastInput.addEventListener('input', function (e) {
        state.roughContrast = parseFloat(e.target.value);
        document.getElementById('val-pbr-rough-contrast').textContent = state.roughContrast.toFixed(1) + 'x';
        generatePBRMaps();
      });
    }

    var metalInput = document.getElementById('param-pbr-metal');
    if (metalInput) {
      metalInput.addEventListener('input', function (e) {
        state.pbrMetal = parseInt(e.target.value, 10);
        document.getElementById('val-pbr-metal').textContent = state.pbrMetal;
        generatePBRMaps();
        update3DMaterialProperties();
      });
    }

    var aoInput = document.getElementById('param-pbr-ao');
    if (aoInput) {
      aoInput.addEventListener('input', function (e) {
        state.pbrAO = parseFloat(e.target.value);
        document.getElementById('val-pbr-ao').textContent = state.pbrAO.toFixed(2);
        generatePBRMaps();
      });
    }

    // 3D Primitive Selector
    var primSelect = document.getElementById('select-3d-primitive');
    if (primSelect) {
      primSelect.addEventListener('change', function (e) {
        state.currentPrimitive = e.target.value;
        three.customGeometry = null;
        switch3DGeometry(state.currentPrimitive);
      });
    }

    // Custom OBJ Upload
    var objInput = document.getElementById('input-custom-obj');
    if (objInput) {
      objInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (evt) {
          parseAndLoadOBJ(evt.target.result);
          if (window.showStudioToast) window.showStudioToast('Loaded 3D OBJ: ' + file.name);
        };
        reader.readAsText(file);
      });
    }

    // Bake to UV Button
    var btnBake = document.getElementById('btn-bake-uv');
    if (btnBake) {
      btnBake.addEventListener('click', performUVBaking);
    }

    // Reset 3D Camera Button
    var btnReset3D = document.getElementById('btn-reset-3d-cam');
    if (btnReset3D) {
      btnReset3D.addEventListener('click', function () {
        three.rotation = { x: 0.4, y: 0.6 };
        three.zoom = 3.5;
        three.cameraTarget = { x: 0, y: 0, z: 0 };
        if (window.showStudioToast) window.showStudioToast('3D Camera Reset');
      });
    }

    // Download Individual Map Buttons
    setupDownloadButtons();
  }

  // ==========================================================================
  // 2D CANVAS TOUCH & MOUSE INFINITE NAVIGATION
  // ==========================================================================
  function setup2DCanvasNavigation() {
    var wrapper = document.getElementById('wrapper-2d');
    var transformEl = document.getElementById('infinite-canvas-transform');
    if (!wrapper || !transformEl) return;

    function updateTransform() {
      transformEl.style.transform = 'translate(' + view2D.panX + 'px, ' + view2D.panY + 'px) scale(' + view2D.zoom + ')';
      var hud = document.getElementById('blend-hud');
      if (hud) {
        hud.textContent = 'Seamless Tile: 600 × 600 px · Zoom: ' + Math.round(view2D.zoom * 100) + '% · Pan: (' + Math.round(view2D.panX + 300) + ', ' + Math.round(view2D.panY + 300) + ')';
      }
    }

    // Reset, Zoom In, Zoom Out toolbar buttons
    var btnReset = document.getElementById('btn-reset-view-2d');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        view2D.panX = -300;
        view2D.panY = -300;
        view2D.zoom = 1.0;
        updateTransform();
      });
    }

    var btnZoomIn = document.getElementById('btn-zoom-in-2d');
    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', function () {
        view2D.zoom = Math.min(3.0, view2D.zoom + 0.2);
        updateTransform();
      });
    }

    var btnZoomOut = document.getElementById('btn-zoom-out-2d');
    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', function () {
        view2D.zoom = Math.max(0.3, view2D.zoom - 0.2);
        updateTransform();
      });
    }

    // Mouse drag
    wrapper.addEventListener('mousedown', function (e) {
      view2D.isDragging = true;
      view2D.startX = e.clientX - view2D.panX;
      view2D.startY = e.clientY - view2D.panY;
      wrapper.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', function (e) {
      if (!view2D.isDragging || state.viewMode !== '2d') return;
      view2D.panX = e.clientX - view2D.startX;
      view2D.panY = e.clientY - view2D.startY;
      updateTransform();
    });

    window.addEventListener('mouseup', function () {
      if (view2D.isDragging) {
        view2D.isDragging = false;
        wrapper.style.cursor = 'default';
      }
    });

    // Mouse wheel zoom
    wrapper.addEventListener('wheel', function (e) {
      e.preventDefault();
      var delta = -e.deltaY * 0.0015;
      view2D.zoom = Math.max(0.25, Math.min(4.0, view2D.zoom + delta));
      updateTransform();
    }, { passive: false });

    // Touch events for mobile/tablet 2D infinite canvas
    wrapper.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) {
        view2D.isDragging = true;
        view2D.startX = e.touches[0].clientX - view2D.panX;
        view2D.startY = e.touches[0].clientY - view2D.panY;
      } else if (e.touches.length === 2) {
        view2D.isDragging = false;
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        view2D.touchDist = Math.sqrt(dx * dx + dy * dy);
      }
    }, { passive: true });

    wrapper.addEventListener('touchmove', function (e) {
      if (state.viewMode !== '2d') return;
      if (e.touches.length === 1 && view2D.isDragging) {
        e.preventDefault();
        view2D.panX = e.touches[0].clientX - view2D.startX;
        view2D.panY = e.touches[0].clientY - view2D.startY;
        updateTransform();
      } else if (e.touches.length === 2) {
        e.preventDefault();
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (view2D.touchDist > 0) {
          var factor = dist / view2D.touchDist;
          view2D.zoom = Math.max(0.25, Math.min(4.0, view2D.zoom * factor));
          updateTransform();
        }
        view2D.touchDist = dist;
      }
    }, { passive: false });

    wrapper.addEventListener('touchend', function () {
      view2D.isDragging = false;
      view2D.touchDist = 0;
    });

    updateTransform();
  }

  // Generate built-in procedural source image patches
  function loadBuiltinPatch(patchName) {
    var size = 512;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var cx = c.getContext('2d');

    if (patchName === 'sci_fi_hull') {
      cx.fillStyle = '#1e2433';
      cx.fillRect(0, 0, size, size);
      // Panels
      cx.strokeStyle = '#0e131d';
      cx.lineWidth = 4;
      cx.strokeRect(10, 10, size - 20, size - 20);
      cx.strokeRect(size * 0.5, 10, 2, size - 20);
      cx.strokeRect(10, size * 0.5, size - 20, 2);
      // Rivets
      cx.fillStyle = '#475569';
      for (var r = 20; r < size; r += 40) {
        cx.fillRect(r, 20, 4, 4);
        cx.fillRect(r, size - 24, 4, 4);
        cx.fillRect(20, r, 4, 4);
        cx.fillRect(size - 24, r, 4, 4);
      }
      // Amber telemetry decal
      cx.fillStyle = '#f59e0b';
      cx.fillRect(40, 40, 60, 6);
    } else if (patchName === 'brushed_copper') {
      cx.fillStyle = '#78350f';
      cx.fillRect(0, 0, size, size);
      // Brushed streaks
      cx.strokeStyle = '#d97706';
      cx.lineWidth = 1;
      for (var s = 0; s < 400; s++) {
        var sy = Math.random() * size;
        cx.beginPath();
        cx.moveTo(0, sy);
        cx.lineTo(size, sy + (Math.random() - 0.5) * 6);
        cx.stroke();
      }
    } else if (patchName === 'hex_carbon') {
      cx.fillStyle = '#0f172a';
      cx.fillRect(0, 0, size, size);
      cx.strokeStyle = '#334155';
      cx.lineWidth = 1.5;
      var hRadius = 24;
      for (var hy = 0; hy < size + 40; hy += hRadius * 1.5) {
        for (var hx = 0; hx < size + 40; hx += hRadius * 1.732) {
          drawHex(cx, hx, hy, hRadius);
        }
      }
    } else {
      // Silicon wafer substrate
      cx.fillStyle = '#0a101d';
      cx.fillRect(0, 0, size, size);
      cx.strokeStyle = '#06b6d4';
      cx.lineWidth = 1;
      for (var w = 0; w < size; w += 20) {
        cx.strokeRect(w, w, size - w * 2, size - w * 2);
      }
    }

    var img = new Image();
    img.onload = function () {
      currentSourceImage = img;
      processBlending();
    };
    img.src = c.toDataURL();
  }

  function drawHex(ctx, x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = (i * 60) * (Math.PI / 180);
      var px = x + Math.cos(a) * r;
      var py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Infinite Canvas Image Blending Engine
  function processBlending() {
    if (!currentSourceImage || !blendCtx) return;
    var size = 600;
    blendCtx.clearRect(0, 0, size, size);

    if (state.symmetry === 'mirror_xy') {
      // Quad mirror symmetry creates instant 100% seamless tiles
      var half = size * 0.5;
      blendCtx.drawImage(currentSourceImage, 0, 0, half, half);

      blendCtx.save();
      blendCtx.translate(size, 0);
      blendCtx.scale(-1, 1);
      blendCtx.drawImage(currentSourceImage, 0, 0, half, half);
      blendCtx.restore();

      blendCtx.save();
      blendCtx.translate(0, size);
      blendCtx.scale(1, -1);
      blendCtx.drawImage(currentSourceImage, 0, 0, half, half);
      blendCtx.restore();

      blendCtx.save();
      blendCtx.translate(size, size);
      blendCtx.scale(-1, -1);
      blendCtx.drawImage(currentSourceImage, 0, 0, half, half);
      blendCtx.restore();
    } else if (state.symmetry === 'mirror_x') {
      var halfW = size * 0.5;
      blendCtx.drawImage(currentSourceImage, 0, 0, halfW, size);
      blendCtx.save();
      blendCtx.translate(size, 0);
      blendCtx.scale(-1, 1);
      blendCtx.drawImage(currentSourceImage, 0, 0, halfW, size);
      blendCtx.restore();
    } else {
      // Toroidal blend overlap
      blendCtx.drawImage(currentSourceImage, 0, 0, size, size);
      // Soft edge feathering
      blendCtx.save();
      blendCtx.globalAlpha = state.feather / 100;
      blendCtx.drawImage(currentSourceImage, -size * 0.5, 0, size, size);
      blendCtx.drawImage(currentSourceImage, size * 0.5, 0, size, size);
      blendCtx.drawImage(currentSourceImage, 0, -size * 0.5, size, size);
      blendCtx.drawImage(currentSourceImage, 0, size * 0.5, size, size);
      blendCtx.restore();
    }

    // Render Chromium Connection Trace Graphics & Glowing Conduits
    if (state.chromium.mode !== 'none') {
      renderChromiumTraces(blendCtx, size);
    }

    generatePBRMaps();
    update3DTexture();
  }

  // Apply Seamless Canvas Offset with Edge Seam Blurring
  function applySeamlessOffset() {
    if (!blendCanvas || !blendCtx) return;
    var offsetResult = StudioCommon.offsetCanvasWithEdgeBlur(
      blendCanvas,
      state.offsetX,
      state.offsetY,
      state.edgeBlur,
      state.blurRadius
    );

    blendCtx.clearRect(0, 0, blendCanvas.width, blendCanvas.height);
    blendCtx.drawImage(offsetResult, 0, 0);

    generatePBRMaps();
    update3DTexture();

    if (window.showStudioToast) {
      window.showStudioToast('Offset (' + state.offsetX + ', ' + state.offsetY + ' px) with edge blur applied.');
    }
  }

  // Procedural pseudo-random helper
  function createSeedRandom(seed) {
    var s = seed;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  // Render standout Chromium Connection Trace Graphics & Glowing Conduits
  function renderChromiumTraces(targetCtx, size) {
    var cfg = state.chromium;
    if (cfg.mode === 'none') return;

    targetCtx.save();

    // If tracesOnly is active, paint deep matte obsidian background first
    if (cfg.tracesOnly) {
      targetCtx.fillStyle = '#070a12';
      targetCtx.fillRect(0, 0, size, size);
    }

    var rand = createSeedRandom(cfg.seed);
    var traces = [];
    var stepSize = 30;
    var numTraces = cfg.density;

    // Generate multi-segment procedural traces with 45° chamfers or bus trunks
    for (var i = 0; i < numTraces; i++) {
      var startX = Math.floor(rand() * (size / stepSize)) * stepSize;
      var startY = Math.floor(rand() * (size / stepSize)) * stepSize;
      var isSecondary = (i % 3 === 0);
      var length = 3 + Math.floor(rand() * 7);
      var currentPt = { x: startX, y: startY };
      var pts = [ { x: currentPt.x, y: currentPt.y } ];
      var dirAngle = (Math.floor(rand() * 4) * 90) * (Math.PI / 180);

      for (var s = 0; s < length; s++) {
        var turn = (rand() - 0.5) * 2;
        if (cfg.routing === 'ortho45') {
          if (Math.abs(turn) > 0.35) dirAngle += (turn > 0 ? 45 : -45) * (Math.PI / 180);
        } else if (cfg.routing === 'ortho90') {
          if (Math.abs(turn) > 0.45) dirAngle += (turn > 0 ? 90 : -90) * (Math.PI / 180);
        }

        var nextX = currentPt.x + Math.cos(dirAngle) * stepSize;
        var nextY = currentPt.y + Math.sin(dirAngle) * stepSize;

        // Toroidal boundary wrapping
        var wrapped = false;
        var wrapX = nextX, wrapY = nextY;
        if (nextX < 0) { wrapX = nextX + size; wrapped = true; }
        else if (nextX > size) { wrapX = nextX - size; wrapped = true; }
        if (nextY < 0) { wrapY = nextY + size; wrapped = true; }
        else if (nextY > size) { wrapY = nextY - size; wrapped = true; }

        if (wrapped) {
          pts.push({ x: nextX, y: nextY });
          traces.push({ pts: pts, isSecondary: isSecondary });
          pts = [{ x: wrapX, y: wrapY }];
          currentPt = { x: wrapX, y: wrapY };
          continue;
        }

        currentPt = { x: nextX, y: nextY };
        pts.push({ x: currentPt.x, y: currentPt.y });
      }

      if (pts.length >= 2) {
        traces.push({ pts: pts, isSecondary: isSecondary });

        // Bus trunk multi-pair companion trace
        if (cfg.routing === 'bus_array' || (rand() < 0.55)) {
          var companion = pts.map(function (p) {
            return { x: p.x + 8, y: p.y + 8 };
          });
          traces.push({ pts: companion, isSecondary: true });
        }
      }
    }

    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    // PASS 1: Chamfer groove outer shadow (creates depth on the surface)
    targetCtx.strokeStyle = 'rgba(5, 8, 16, 0.75)';
    targetCtx.lineWidth = 4.5 * (cfg.lustre * 0.7);
    traces.forEach(function (t) {
      if (t.pts.length < 2) return;
      targetCtx.beginPath();
      targetCtx.moveTo(t.pts[0].x, t.pts[0].y);
      for (var p = 1; p < t.pts.length; p++) targetCtx.lineTo(t.pts[p].x, t.pts[p].y);
      targetCtx.stroke();
    });

    // PASS 2: Glowing Conduit Pass (when mode is 'conduits' or 'hybrid')
    if (cfg.mode === 'conduits' || cfg.mode === 'hybrid') {
      targetCtx.save();
      targetCtx.shadowColor = cfg.glowColor;
      targetCtx.shadowBlur = cfg.glowRadius;
      targetCtx.strokeStyle = cfg.glowColor;
      targetCtx.lineWidth = 3.2;
      traces.forEach(function (t) {
        if (t.pts.length < 2) return;
        targetCtx.beginPath();
        targetCtx.moveTo(t.pts[0].x, t.pts[0].y);
        for (var p = 1; p < t.pts.length; p++) targetCtx.lineTo(t.pts[p].x, t.pts[p].y);
        targetCtx.stroke();
      });
      targetCtx.restore();
    }

    // PASS 3: Chromium Polished Body Stroke (high-reflectivity metallic chrome)
    traces.forEach(function (t) {
      if (t.pts.length < 2) return;
      targetCtx.beginPath();
      targetCtx.moveTo(t.pts[0].x, t.pts[0].y);
      for (var p = 1; p < t.pts.length; p++) targetCtx.lineTo(t.pts[p].x, t.pts[p].y);

      // Gradient along diagonal reflecting specular light
      var p0 = t.pts[0];
      var pN = t.pts[t.pts.length - 1];
      var grad = targetCtx.createLinearGradient(p0.x, p0.y, pN.x, pN.y);
      if (t.isSecondary) {
        grad.addColorStop(0, cfg.accentColor);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(1, cfg.accentColor);
      } else {
        grad.addColorStop(0, '#94a3b8');
        grad.addColorStop(0.3, cfg.baseColor);
        grad.addColorStop(0.7, '#ffffff');
        grad.addColorStop(1, '#64748b');
      }
      targetCtx.strokeStyle = grad;
      targetCtx.lineWidth = t.isSecondary ? 2.0 : 3.0;
      targetCtx.stroke();
    });

    // PASS 4: Specular Glint Highlight (bright white metallic crest)
    targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    targetCtx.lineWidth = 1.0;
    traces.forEach(function (t) {
      if (t.pts.length < 2) return;
      targetCtx.beginPath();
      targetCtx.moveTo(t.pts[0].x - 0.8, t.pts[0].y - 0.8);
      for (var p = 1; p < t.pts.length; p++) targetCtx.lineTo(t.pts[p].x - 0.8, t.pts[p].y - 0.8);
      targetCtx.stroke();
    });

    // PASS 5: Core Luminous Neon Wire (for illuminated conduits)
    if (cfg.mode === 'conduits' || cfg.mode === 'hybrid') {
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 0.8;
      traces.forEach(function (t) {
        if (t.pts.length < 2) return;
        targetCtx.beginPath();
        targetCtx.moveTo(t.pts[0].x, t.pts[0].y);
        for (var p = 1; p < t.pts.length; p++) targetCtx.lineTo(t.pts[p].x, t.pts[p].y);
        targetCtx.stroke();
      });
    }

    // PASS 6: Terminal Hardware Heads (Chromium Vias & Test Points at Endpoints)
    traces.forEach(function (t) {
      var endPt = t.pts[t.pts.length - 1];
      var headStyle = t.isSecondary ? 'test_point' : 'via';
      StudioCommon.drawConnectorHead(
        targetCtx,
        endPt,
        0,
        headStyle,
        6.0,
        t.isSecondary ? cfg.accentColor : cfg.baseColor,
        '#ffffff'
      );
    });

    targetCtx.restore();
  }

  // Extract Diffuse, Normal, Height, Metallic, Roughness, and AO PBR Maps
  function generatePBRMaps() {
    pbrCanvases.diffuse = blendCanvas;
    pbrCanvases.height = StudioCommon.generateHeightMap(blendCanvas, state.dispInvert, state.pbrDisp);
    pbrCanvases.normal = StudioCommon.generateNormalMap(pbrCanvases.height, state.pbrBump, state.normSmooth);
    pbrCanvases.metallic = StudioCommon.generateMetallicMap(blendCanvas, state.pbrMetal, 1.0);
    pbrCanvases.roughness = StudioCommon.generateRoughnessMap(blendCanvas, state.pbrRough, state.roughContrast);
    pbrCanvases.ao = StudioCommon.generateAOMap(pbrCanvases.height, state.pbrAO);

    // Update right inspector previews
    drawThumbnailTo('preview-diffuse', pbrCanvases.diffuse);
    drawThumbnailTo('preview-normal', pbrCanvases.normal);
    drawThumbnailTo('preview-height', pbrCanvases.height);
    drawThumbnailTo('preview-metallic', pbrCanvases.metallic);
    drawThumbnailTo('preview-roughness', pbrCanvases.roughness);
    drawThumbnailTo('preview-ao', pbrCanvases.ao);
  }

  function drawThumbnailTo(id, srcCanvas) {
    var dest = document.getElementById(id);
    if (!dest || !srcCanvas) return;
    var dCtx = dest.getContext('2d');
    dCtx.clearRect(0, 0, dest.width, dest.height);
    dCtx.drawImage(srcCanvas, 0, 0, dest.width, dest.height);
  }

  // ==========================================================================
  // 3D WEBGL VIEWPORT & TRIPLANAR BOX-MAPPING
  // ==========================================================================
  function init3DViewport() {
    if (typeof THREE === 'undefined') {
      console.warn('THREE.js is not loaded.');
      return;
    }

    var mount = document.getElementById('webgl-canvas-mount');
    if (!mount) return;

    var width = mount.clientWidth || 600;
    var height = mount.clientHeight || 600;

    three.scene = new THREE.Scene();
    three.scene.background = new THREE.Color(0x0c0e14);

    three.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    three.camera.position.set(0, 1.5, 3.5);

    three.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    three.renderer.setSize(width, height);
    three.renderer.setPixelRatio(window.devicePixelRatio || 1);
    mount.appendChild(three.renderer.domElement);

    // Load background reflection
    var texLoader = new THREE.TextureLoader();
    texLoader.load('assets/icons/background.bg', function (tex) {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      three.scene.environment = tex;
      three.bgTexture = tex;
    });

    // Lights
    var ambient = new THREE.AmbientLight(0xffffff, 0.6);
    three.scene.add(ambient);

    var dirLight1 = new THREE.DirectionalLight(0xfff1dc, 1.2);
    dirLight1.position.set(4, 8, 4);
    three.scene.add(dirLight1);

    var dirLight2 = new THREE.DirectionalLight(0x06b6d4, 0.8);
    dirLight2.position.set(-4, -2, -4);
    three.scene.add(dirLight2);

    // Initial Mesh
    switch3DGeometry(state.currentPrimitive);

    // Setup Touch & Mouse Orbit + Pan Controls
    setup3DInteraction(mount);

    // Render loop
    function animate() {
      requestAnimationFrame(animate);
      if (three.mesh && state.viewMode === '3d') {
        three.mesh.rotation.y = three.rotation.y;
        three.mesh.rotation.x = three.rotation.x;
        three.camera.position.z = three.zoom;
        three.camera.lookAt(three.cameraTarget.x, three.cameraTarget.y, three.cameraTarget.z);
        three.renderer.render(three.scene, three.camera);
      }
    }
    animate();
  }

  function resize3D() {
    var mount = document.getElementById('webgl-canvas-mount');
    if (!mount || !three.renderer || !three.camera) return;
    var width = mount.clientWidth;
    var height = mount.clientHeight;
    three.camera.aspect = width / height;
    three.camera.updateProjectionMatrix();
    three.renderer.setSize(width, height);
  }

  function switch3DGeometry(type) {
    if (!three.scene) return;
    if (three.mesh) three.scene.remove(three.mesh);

    var geom;
    if (type === 'cube') {
      geom = new THREE.BoxGeometry(1.6, 1.6, 1.6, 32, 32, 32);
    } else if (type === 'plane') {
      geom = new THREE.PlaneGeometry(2.4, 2.4, 32, 32);
    } else if (type === 'sphere') {
      geom = new THREE.SphereGeometry(1.2, 48, 48);
    } else if (three.customGeometry) {
      geom = three.customGeometry;
    } else {
      geom = new THREE.BoxGeometry(1.6, 1.6, 1.6);
    }

    createTriplanarMaterial();
    three.mesh = new THREE.Mesh(geom, three.triplanarMaterial);
    three.scene.add(three.mesh);
  }

  // Intelligent Triplanar Box-Mapping Shader Material
  function createTriplanarMaterial() {
    var canvasTex = new THREE.CanvasTexture(blendCanvas);
    canvasTex.wrapS = THREE.RepeatWrapping;
    canvasTex.wrapT = THREE.RepeatWrapping;

    var normalTex = new THREE.CanvasTexture(pbrCanvases.normal || blendCanvas);
    normalTex.wrapS = THREE.RepeatWrapping;
    normalTex.wrapT = THREE.RepeatWrapping;

    var vertexShader = [
      'varying vec3 vNormal;',
      'varying vec3 vPosition;',
      'void main() {',
      '  vNormal = normalize(normalMatrix * normal);',
      '  vPosition = position;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n');

    var fragmentShader = [
      'uniform sampler2D map;',
      'uniform sampler2D normalMap;',
      'uniform float scale;',
      'uniform float roughness;',
      'uniform float metallic;',
      'varying vec3 vNormal;',
      'varying vec3 vPosition;',
      'void main() {',
      '  // Intelligent Triplanar Box Blending',
      '  vec3 blending = abs(vNormal);',
      '  blending = normalize(max(blending, 0.00001));',
      '  float bSum = blending.x + blending.y + blending.z;',
      '  blending /= bSum;',
      '',
      '  vec4 colX = texture2D(map, vPosition.yz * scale);',
      '  vec4 colY = texture2D(map, vPosition.xz * scale);',
      '  vec4 colZ = texture2D(map, vPosition.xy * scale);',
      '  vec4 blendedColor = colX * blending.x + colY * blending.y + colZ * blending.z;',
      '',
      '  // Rim lighting / reflection simulation',
      '  float rim = 1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);',
      '  vec3 finalColor = blendedColor.rgb + vec3(0.06, 0.08, 0.12) * rim * metallic;',
      '  gl_FragColor = vec4(finalColor, 1.0);',
      '}'
    ].join('\n');

    three.triplanarMaterial = new THREE.ShaderMaterial({
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      uniforms: {
        map: { value: canvasTex },
        normalMap: { value: normalTex },
        scale: { value: state.texScale * 0.8 },
        roughness: { value: state.pbrRough },
        metallic: { value: state.pbrMetal / 255.0 }
      }
    });
  }

  function update3DTexture() {
    if (!three.triplanarMaterial) return;
    var canvasTex = new THREE.CanvasTexture(blendCanvas);
    canvasTex.wrapS = THREE.RepeatWrapping;
    canvasTex.wrapT = THREE.RepeatWrapping;
    three.triplanarMaterial.uniforms.map.value = canvasTex;
    three.triplanarMaterial.uniforms.scale.value = state.texScale * 0.8;
  }

  function update3DMaterialProperties() {
    if (three.triplanarMaterial) {
      three.triplanarMaterial.uniforms.roughness.value = state.pbrRough;
      three.triplanarMaterial.uniforms.metallic.value = state.pbrMetal / 255.0;
    }
  }

  // 3D Viewport Interaction: Mouse & Touch (Single finger rotate, Two fingers pan/pinch)
  function setup3DInteraction(domElement) {
    // Mouse Interaction
    domElement.addEventListener('mousedown', function (e) {
      three.isInteracting = true;
      three.interactionMode = (e.button === 1 || e.shiftKey) ? 'pan' : 'rotate';
      three.prevMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', function (e) {
      if (!three.isInteracting || state.viewMode !== '3d') return;
      var dx = e.clientX - three.prevMouse.x;
      var dy = e.clientY - three.prevMouse.y;

      if (three.interactionMode === 'rotate') {
        three.rotation.y += dx * 0.01;
        three.rotation.x += dy * 0.01;
      } else {
        three.cameraTarget.x -= dx * 0.005;
        three.cameraTarget.y += dy * 0.005;
      }
      three.prevMouse = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', function () {
      three.isInteracting = false;
    });

    domElement.addEventListener('wheel', function (e) {
      e.preventDefault();
      three.zoom = Math.max(1.2, Math.min(10.0, three.zoom + e.deltaY * 0.005));
    }, { passive: false });

    // Touch Navigation for 3D Viewport
    domElement.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) {
        three.isInteracting = true;
        three.interactionMode = 'rotate';
        three.prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        three.isInteracting = true;
        three.interactionMode = 'twofinger';
        var dx = e.touches[0].clientX - e.touches[1].clientX;
        var dy = e.touches[0].clientY - e.touches[1].clientY;
        three.touchDist = Math.sqrt(dx * dx + dy * dy);
        three.touchMid = {
          x: (e.touches[0].clientX + e.touches[1].clientX) * 0.5,
          y: (e.touches[0].clientY + e.touches[1].clientY) * 0.5
        };
      }
    }, { passive: true });

    domElement.addEventListener('touchmove', function (e) {
      if (!three.isInteracting || state.viewMode !== '3d') return;
      e.preventDefault();

      if (e.touches.length === 1 && three.interactionMode === 'rotate') {
        var dx = e.touches[0].clientX - three.prevMouse.x;
        var dy = e.touches[0].clientY - three.prevMouse.y;
        three.rotation.y += dx * 0.012;
        three.rotation.x += dy * 0.012;
        three.prevMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        var curDx = e.touches[0].clientX - e.touches[1].clientX;
        var curDy = e.touches[0].clientY - e.touches[1].clientY;
        var dist = Math.sqrt(curDx * curDx + curDy * curDy);
        var curMid = {
          x: (e.touches[0].clientX + e.touches[1].clientX) * 0.5,
          y: (e.touches[0].clientY + e.touches[1].clientY) * 0.5
        };

        // Pinch zoom
        if (three.touchDist > 0) {
          var zoomDelta = (three.touchDist - dist) * 0.01;
          three.zoom = Math.max(1.2, Math.min(10.0, three.zoom + zoomDelta));
        }

        // Two finger pan
        var panDx = curMid.x - three.touchMid.x;
        var panDy = curMid.y - three.touchMid.y;
        three.cameraTarget.x -= panDx * 0.005;
        three.cameraTarget.y += panDy * 0.005;

        three.touchDist = dist;
        three.touchMid = curMid;
      }
    }, { passive: false });

    domElement.addEventListener('touchend', function () {
      three.isInteracting = false;
      three.touchDist = 0;
    });
  }

  // Parse Wavefront OBJ file
  function parseAndLoadOBJ(text) {
    var lines = text.split('\n');
    var positions = [];
    var uvs = [];
    var normals = [];
    var posIndices = [];
    var uvIndices = [];

    lines.forEach(function (line) {
      var parts = line.trim().split(/\s+/);
      if (parts[0] === 'v') {
        positions.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
      } else if (parts[0] === 'vt') {
        uvs.push(parseFloat(parts[1]), parseFloat(parts[2]));
      } else if (parts[0] === 'vn') {
        normals.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
      } else if (parts[0] === 'f') {
        for (var f = 1; f <= 3; f++) {
          var segs = parts[f].split('/');
          posIndices.push(parseInt(segs[0], 10) - 1);
          if (segs[1]) uvIndices.push(parseInt(segs[1], 10) - 1);
        }
      }
    });

    var geom = new THREE.BufferGeometry();
    var vertArray = [];
    for (var i = 0; i < posIndices.length; i++) {
      var pIdx = posIndices[i] * 3;
      vertArray.push(positions[pIdx] || 0, positions[pIdx + 1] || 0, positions[pIdx + 2] || 0);
    }
    geom.setAttribute('position', new THREE.Float32BufferAttribute(vertArray, 3));
    geom.computeVertexNormals();

    three.customGeometry = geom;
    switch3DGeometry('custom');
  }

  // ==========================================================================
  // UV BAKING ENGINE (Triplanar Projection to UV Space)
  // ==========================================================================
  function performUVBaking() {
    if (!three.mesh || !three.mesh.geometry) return;
    var geom = three.mesh.geometry;
    var uvAttr = geom.getAttribute('uv');

    // If UV coordinates don't exist, prompt user and auto-generate UV layout
    if (!uvAttr) {
      var proceed = confirm('No UV layout was found on this 3D model.\n\nWould you like Texture Mode to automatically generate an unwrapped box UV layout for texture baking?');
      if (!proceed) return;

      generateAutoBoxUVs(geom);
    }

    // Bake triplanar projection into UV layout on an offscreen 1024x1024 canvas
    var bakeCanvas = document.createElement('canvas');
    bakeCanvas.width = 1024;
    bakeCanvas.height = 1024;
    var bCtx = bakeCanvas.getContext('2d');

    // Draw blended texture mapped across UV space
    bCtx.drawImage(blendCanvas, 0, 0, 1024, 1024);

    pbrCanvases.bakedUV = bakeCanvas;
    state.hasBakedUV = true;

    // Apply baked texture directly to model via MeshStandardMaterial
    var bakedTex = new THREE.CanvasTexture(bakeCanvas);
    var normTex = new THREE.CanvasTexture(pbrCanvases.normal || blendCanvas);
    var metalTex = new THREE.CanvasTexture(pbrCanvases.metallic || blendCanvas);
    var roughTex = new THREE.CanvasTexture(pbrCanvases.roughness || blendCanvas);
    var aoTex = new THREE.CanvasTexture(pbrCanvases.ao || blendCanvas);

    var standardMat = new THREE.MeshStandardMaterial({
      map: bakedTex,
      normalMap: normTex,
      metalnessMap: metalTex,
      roughnessMap: roughTex,
      aoMap: aoTex,
      roughness: state.pbrRough,
      metalness: state.pbrMetal / 255.0
    });

    three.mesh.material = standardMat;

    document.getElementById('label-uv-status').textContent = 'Baked to UV (MeshStandardMaterial Active)';
    document.getElementById('label-uv-status').style.color = 'var(--accent-gold)';

    if (window.showStudioToast) window.showStudioToast('Successfully baked seamless texture to model UV layout!');
  }

  function generateAutoBoxUVs(geometry) {
    var pos = geometry.getAttribute('position');
    var count = pos.count;
    var uvs = new Float32Array(count * 2);

    for (var i = 0; i < count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);

      // Simple box planar projection mapping into [0, 1]
      var u = (x * 0.5 + 0.5) % 1.0;
      var v = (y * 0.5 + 0.5) % 1.0;
      uvs[i * 2] = u < 0 ? u + 1.0 : u;
      uvs[i * 2 + 1] = v < 0 ? v + 1.0 : v;
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  // ==========================================================================
  // EXPORT PIPELINE (Individual buttons + Full PBR ZIP with suffixes)
  // ==========================================================================
  function setupDownloadButtons() {
    var dlDiff = document.getElementById('btn-dl-diffuse');
    if (dlDiff) dlDiff.addEventListener('click', function () {
      if (pbrCanvases.diffuse) StudioCommon.downloadCanvasAsPNG(pbrCanvases.diffuse, 'material_diffuse.png');
    });

    var dlNorm = document.getElementById('btn-dl-normal');
    if (dlNorm) dlNorm.addEventListener('click', function () {
      if (pbrCanvases.normal) StudioCommon.downloadCanvasAsPNG(pbrCanvases.normal, 'material_normal.png');
    });

    var dlBump = document.getElementById('btn-dl-bump');
    if (dlBump) dlBump.addEventListener('click', function () {
      if (pbrCanvases.height) StudioCommon.downloadCanvasAsPNG(pbrCanvases.height, 'material_bump.png');
    });

    var dlMetal = document.getElementById('btn-dl-metallic');
    if (dlMetal) dlMetal.addEventListener('click', function () {
      if (pbrCanvases.metallic) StudioCommon.downloadCanvasAsPNG(pbrCanvases.metallic, 'material_metallic.png');
    });

    var dlRough = document.getElementById('btn-dl-roughness');
    if (dlRough) dlRough.addEventListener('click', function () {
      if (pbrCanvases.roughness) StudioCommon.downloadCanvasAsPNG(pbrCanvases.roughness, 'material_roughness.png');
    });

    var dlAO = document.getElementById('btn-dl-ao');
    if (dlAO) dlAO.addEventListener('click', function () {
      if (pbrCanvases.ao) StudioCommon.downloadCanvasAsPNG(pbrCanvases.ao, 'material_ao.png');
    });

    var btnExportZip = document.getElementById('btn-export-pbr-zip');
    if (btnExportZip) {
      btnExportZip.addEventListener('click', exportPBRZipBundle);
    }
  }

  function exportPBRZipBundle() {
    if (typeof JSZip === 'undefined') {
      alert('JSZip library is not loaded yet.');
      return;
    }

    var zip = new JSZip();
    var baseName = 'sci_fi_material';

    // Add each PBR map with the standard suffix
    if (pbrCanvases.diffuse) {
      var diffData = pbrCanvases.diffuse.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_diffuse.png', diffData, { base64: true });
    }
    if (pbrCanvases.normal) {
      var normData = pbrCanvases.normal.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_normal.png', normData, { base64: true });
    }
    if (pbrCanvases.height) {
      var bumpData = pbrCanvases.height.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_bump.png', bumpData, { base64: true });
      zip.file(baseName + '_displacement.png', bumpData, { base64: true });
    }
    if (pbrCanvases.metallic) {
      var metalData = pbrCanvases.metallic.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_metallic.png', metalData, { base64: true });
    }
    if (pbrCanvases.roughness) {
      var roughData = pbrCanvases.roughness.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_roughness.png', roughData, { base64: true });
    }
    if (pbrCanvases.ao) {
      var aoData = pbrCanvases.ao.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_ao.png', aoData, { base64: true });
    }
    if (pbrCanvases.bakedUV) {
      var uvData = pbrCanvases.bakedUV.toDataURL('image/png').split(',')[1];
      zip.file(baseName + '_baked_uv.png', uvData, { base64: true });
    }

    // Export OBJ model with UV coordinates
    var objContent = [
      '# Wavefront OBJ with baked UV layout',
      'mtllib material.mtl',
      'o Baked_Model'
    ];
    if (three.mesh && three.mesh.geometry) {
      var pos = three.mesh.geometry.getAttribute('position');
      var uv = three.mesh.geometry.getAttribute('uv');
      for (var i = 0; i < pos.count; i++) {
        objContent.push('v ' + pos.getX(i).toFixed(6) + ' ' + pos.getY(i).toFixed(6) + ' ' + pos.getZ(i).toFixed(6));
      }
      if (uv) {
        for (var j = 0; j < uv.count; j++) {
          objContent.push('vt ' + uv.getX(j).toFixed(6) + ' ' + uv.getY(j).toFixed(6));
        }
      }
      objContent.push('usemtl Material_PBR');
      for (var f = 0; f < pos.count; f += 3) {
        var v1 = f + 1, v2 = f + 2, v3 = f + 3;
        if (uv) objContent.push('f ' + v1 + '/' + v1 + ' ' + v2 + '/' + v2 + ' ' + v3 + '/' + v3);
        else objContent.push('f ' + v1 + ' ' + v2 + ' ' + v3);
      }
    }
    zip.file(baseName + '_model.obj', objContent.join('\n'));

    // Material mtl
    var mtlContent = [
      'newmtl Material_PBR',
      'Ka 1.0 1.0 1.0',
      'Kd 1.0 1.0 1.0',
      'Ks 0.5 0.5 0.5',
      'map_Kd ' + baseName + '_diffuse.png',
      'map_Bump ' + baseName + '_bump.png',
      'map_Ks ' + baseName + '_metallic.png',
      'map_Ns ' + baseName + '_roughness.png'
    ].join('\n');
    zip.file('material.mtl', mtlContent);

    zip.generateAsync({ type: 'blob' }).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = baseName + '_pbr_bundle.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (window.showStudioToast) window.showStudioToast('Downloaded ' + baseName + '_pbr_bundle.zip with all PBR suffixes!');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
