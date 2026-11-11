/**
 * Sci-Fi Designer Studio — Texture Generator (texture-generator.js)
 * Asset-driven procedural fake PCB surface synthesizer with draggable components and seamless repeating tiles.
 */

(function () {
  'use strict';

  var state = {
    theme: 'obsidian_gold',
    traceDensity: 0.70,
    viaDensity: 0.60,
    groundPlane: 'hatched',
    showTilingGrid: false,
    maxPairs: 2,
    colorMode: 'theme', // 'theme' or 'grad'
    colorStart: '#f59e0b',
    colorFinish: '#06b6d4',
    colorGlow: '#fbbf24',
    glowBlur: 3,
    placedAssets: [],
    availableAssets: [],
    draggedAssetDef: null
  };

  var themes = {
    obsidian_gold: { bg: '#090d14', substrate: '#121724', trace: '#d97706', pad: '#f59e0b', silk: '#f8fafc', viaHole: '#05070a' },
    classic_green: { bg: '#081c15', substrate: '#133529', trace: '#b45309', pad: '#d97706', silk: '#ffffff', viaHole: '#040d0a' },
    cyber_cyan:    { bg: '#071018', substrate: '#0c1b29', trace: '#06b6d4', pad: '#38bdf8', silk: '#e2e8f0', viaHole: '#03080d' },
    industrial_amber: { bg: '#140e08', substrate: '#261b11', trace: '#f59e0b', pad: '#fbbf24', silk: '#fef3c7', viaHole: '#0a0704' }
  };

  var canvas, ctx;

  function init() {
    canvas = document.getElementById('texture-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');

    loadAssets();
    setupControls();
    seedDefaultTexture();
  }

  function loadAssets() {
    fetch('data/component-library.json')
      .then(function (res) { return res.json(); })
      .then(function (data) {
        state.availableAssets = data;
        renderAssetGallery();
      })
      .catch(function () {
        state.availableAssets = [
          { id: 'mcu_qfp64', name: 'Microchip QFP-64', category: 'ICs', footprint: { width: 12, height: 12 }, color: '#1e2430' },
          { id: 'bga_neural_core', name: 'Neural Core BGA', category: 'ICs', footprint: { width: 16, height: 16 }, color: '#121722' },
          { id: 'quantum_core', name: 'Quantum Core', category: 'Cores', footprint: { width: 24, height: 24 }, color: '#091a28' },
          { id: 'cap_radial_100uf', name: 'Radial Cap', category: 'Passives', footprint: { width: 8, height: 8 }, color: '#0284c7' },
          { id: 'cap_smd_0805', name: 'SMD Cap 0805', category: 'Passives', footprint: { width: 4, height: 3 }, color: '#b45309' }
        ];
        renderAssetGallery();
      });
  }

  function renderAssetGallery() {
    var gallery = document.getElementById('tex-asset-gallery');
    if (!gallery) return;
    gallery.innerHTML = '';

    state.availableAssets.forEach(function (asset) {
      var card = document.createElement('div');
      card.className = 'btn btn-sm';
      card.draggable = true;
      card.style.justifyContent = 'space-between';
      card.style.padding = '6px 8px';
      card.style.backgroundColor = 'var(--bg-input)';
      card.style.border = '1px solid var(--border-subtle)';
      var thumbPath = 'assets/components/' + asset.id + '.png';
      card.innerHTML = [
        '<div style="display: flex; align-items: center; gap: 8px;">',
        '  <img src="' + thumbPath + '" alt="' + asset.name + '" style="width: 24px; height: 24px; border-radius: 2px; object-fit: contain; background: #0c1018;" onerror="this.style.display=\'none\'">',
        '  <span style="font-size: 11px; color: var(--text-primary);">' + asset.name + '</span>',
        '</div>',
        '<span style="font-size: 10px; color: var(--accent-copper);">+DROP</span>'
      ].join('');

      card.addEventListener('click', function () {
        var x = 80 + Math.random() * 440;
        var y = 80 + Math.random() * 440;
        addPlacedAsset(asset, x, y);
      });

      card.addEventListener('dragstart', function () {
        state.draggedAssetDef = asset;
      });

      gallery.appendChild(card);
    });
  }

  function addPlacedAsset(assetDef, x, y) {
    state.placedAssets.push({
      id: 'tex_inst_' + Date.now() + '_' + Math.random(),
      defId: assetDef.id,
      name: assetDef.name,
      x: x,
      y: y,
      width: (assetDef.footprint ? assetDef.footprint.width : 12) * 3.5,
      height: (assetDef.footprint ? assetDef.footprint.height : 12) * 3.5,
      color: assetDef.color || '#1e2430'
    });
    updatePlacedList();
    synthesize();
    if (window.showStudioToast) window.showStudioToast('Added ' + assetDef.name + ' to texture anchors');
  }

  function updatePlacedList() {
    var container = document.getElementById('placed-assets-list');
    var stat = document.getElementById('stat-tex-assets');
    if (stat) stat.textContent = state.placedAssets.length + ' Placed';
    if (!container) return;

    if (state.placedAssets.length === 0) {
      container.innerHTML = '<p style="font-size: 11px; color: var(--text-muted);">No assets placed yet. Click items in the gallery on the left to add anchors.</p>';
      return;
    }

    container.innerHTML = '';
    state.placedAssets.forEach(function (inst, idx) {
      var row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.alignItems = 'center';
      row.style.padding = '3px 6px';
      row.style.backgroundColor = 'var(--bg-input)';
      row.style.borderRadius = '3px';
      row.style.fontSize = '11px';
      row.innerHTML = [
        '<span>' + inst.name + '</span>',
        '<button style="background:none; border:none; color: var(--accent-rose); cursor:pointer;">✕</button>'
      ].join('');
      row.querySelector('button').addEventListener('click', function () {
        state.placedAssets.splice(idx, 1);
        updatePlacedList();
        synthesize();
      });
      container.appendChild(row);
    });
  }

  function setupControls() {
    var themeSelect = document.getElementById('tex-theme');
    if (themeSelect) {
      themeSelect.addEventListener('change', function (e) {
        state.theme = e.target.value;
        synthesize();
      });
    }

    var traceInput = document.getElementById('param-trace-density');
    if (traceInput) {
      traceInput.addEventListener('input', function (e) {
        state.traceDensity = parseInt(e.target.value, 10) / 100;
        document.getElementById('val-trace-density').textContent = Math.round(state.traceDensity * 100) + '%';
        synthesize();
      });
    }

    var viaInput = document.getElementById('param-via-density');
    if (viaInput) {
      viaInput.addEventListener('input', function (e) {
        state.viaDensity = parseInt(e.target.value, 10) / 100;
        document.getElementById('val-via-density').textContent = Math.round(state.viaDensity * 100) + '%';
        synthesize();
      });
    }

    var groundSelect = document.getElementById('param-ground-plane');
    if (groundSelect) {
      groundSelect.addEventListener('change', function (e) {
        state.groundPlane = e.target.value;
        synthesize();
      });
    }

    var pairsInput = document.getElementById('param-tex-pairs');
    if (pairsInput) {
      pairsInput.addEventListener('input', function (e) {
        state.maxPairs = parseInt(e.target.value, 10);
        var lbl = document.getElementById('val-tex-pairs');
        if (lbl) lbl.textContent = state.maxPairs + ' Pairs';
        synthesize();
      });
    }

    var colThemeBtn = document.getElementById('tex-col-theme');
    var colGradBtn = document.getElementById('tex-col-grad');
    if (colThemeBtn && colGradBtn) {
      colThemeBtn.addEventListener('click', function () {
        colThemeBtn.classList.add('active'); colGradBtn.classList.remove('active');
        state.colorMode = 'theme'; synthesize();
      });
      colGradBtn.addEventListener('click', function () {
        colGradBtn.classList.add('active'); colThemeBtn.classList.remove('active');
        state.colorMode = 'grad'; synthesize();
      });
    }

    var colStart = document.getElementById('tex-color-start');
    var colFinish = document.getElementById('tex-color-finish');
    var colGlow = document.getElementById('tex-color-glow');
    var glowBlur = document.getElementById('param-tex-glow');

    if (colStart) colStart.addEventListener('input', function (e) { state.colorStart = e.target.value; synthesize(); });
    if (colFinish) colFinish.addEventListener('input', function (e) { state.colorFinish = e.target.value; synthesize(); });
    if (colGlow) colGlow.addEventListener('input', function (e) { state.colorGlow = e.target.value; synthesize(); });
    if (glowBlur) {
      glowBlur.addEventListener('input', function (e) {
        state.glowBlur = parseInt(e.target.value, 10);
        var lbl = document.getElementById('val-tex-glow');
        if (lbl) lbl.textContent = state.glowBlur + ' px';
        synthesize();
      });
    }

    // Drag and drop onto canvas
    canvas.addEventListener('dragover', function (e) {
      e.preventDefault();
    });

    canvas.addEventListener('drop', function (e) {
      e.preventDefault();
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      if (state.draggedAssetDef) {
        addPlacedAsset(state.draggedAssetDef, x, y);
        state.draggedAssetDef = null;
      }
    });

    var btnRegen = document.getElementById('btn-tex-regen');
    if (btnRegen) btnRegen.addEventListener('click', synthesize);

    var btnClear = document.getElementById('btn-tex-clear');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        state.placedAssets = [];
        updatePlacedList();
        synthesize();
      });
    }

    var btnRandom = document.getElementById('btn-tex-random-distrib');
    if (btnRandom) {
      btnRandom.addEventListener('click', function () {
        seedRandomAssets();
      });
    }

    var btnTile = document.getElementById('btn-tex-tile-preview');
    if (btnTile) {
      btnTile.addEventListener('click', function () {
        state.showTilingGrid = !state.showTilingGrid;
        btnTile.textContent = state.showTilingGrid ? 'Single Tile Preview' : 'Toggle 2x2 Tiling';
        render();
      });
    }

    var btnExport = document.getElementById('btn-export-tex-png');
    if (btnExport) btnExport.addEventListener('click', exportPNG);
  }

  function seedDefaultTexture() {
    state.placedAssets = [
      { id: '1', defId: 'mcu_qfp64', name: 'Microchip QFP-64', x: 200, y: 200, width: 60, height: 60, color: '#182030' },
      { id: '2', defId: 'quantum_core', name: 'Quantum Core', x: 420, y: 380, width: 70, height: 70, color: '#091a28' },
      { id: '3', defId: 'cap_radial_100uf', name: 'Radial Cap', x: 380, y: 150, width: 30, height: 30, color: '#0284c7' },
      { id: '4', defId: 'bga_neural_core', name: 'Neural Core', x: 160, y: 440, width: 45, height: 45, color: '#121722' }
    ];
    updatePlacedList();
    synthesize();
  }

  function seedRandomAssets() {
    state.placedAssets = [];
    var count = 5 + Math.floor(Math.random() * 4);
    for (var i = 0; i < count; i++) {
      var asset = state.availableAssets[Math.floor(Math.random() * state.availableAssets.length)] || {
        name: 'Chip', footprint: { width: 12, height: 12 }, color: '#1e2430'
      };
      var x = 60 + Math.random() * 480;
      var y = 60 + Math.random() * 480;
      state.placedAssets.push({
        id: 'rand_' + i,
        name: asset.name,
        x: x,
        y: y,
        width: (asset.footprint ? asset.footprint.width : 12) * 3.5,
        height: (asset.footprint ? asset.footprint.height : 12) * 3.5,
        color: asset.color || '#1e2430'
      });
    }
    updatePlacedList();
    synthesize();
    if (window.showStudioToast) window.showStudioToast('Distributed random components across texture plane');
  }

  // Synthesize procedural fake PCB artwork
  function synthesize() {
    render();
  }

  function render() {
    if (!ctx) return;
    var size = 600;
    var theme = themes[state.theme] || themes.obsidian_gold;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.showTilingGrid) {
      ctx.save();
      ctx.scale(0.5, 0.5);
      for (var tx = 0; tx < 2; tx++) {
        for (var ty = 0; ty < 2; ty++) {
          ctx.save();
          ctx.translate(tx * size, ty * size);
          drawTextureElements(size, theme);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.lineWidth = 1;
          ctx.strokeRect(0, 0, size, size);
          ctx.restore();
        }
      }
      ctx.restore();
    } else {
      drawTextureElements(size, theme);
    }
  }

  function drawTextureElements(size, theme) {
    // 1. Base Substrate
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, size, size);

    // 2. Copper Pour / Ground Plane
    if (state.groundPlane === 'hatched') {
      ctx.strokeStyle = theme.substrate;
      ctx.lineWidth = 1;
      var step = 15;
      for (var x = 0; x < size; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x, size);
        ctx.moveTo(0, x); ctx.lineTo(size, x);
        ctx.stroke();
      }
    } else if (state.groundPlane === 'solid') {
      ctx.fillStyle = theme.substrate;
      ctx.fillRect(0, 0, size, size);
    }

    // 3. Procedural Circuit Traces interconnecting placed assets with paired arrays & glow
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var traceCount = Math.floor(state.traceDensity * 40);
    var allRouteBundles = [];

    for (var t = 0; t < traceCount; t++) {
      var sIdx = t % (state.placedAssets.length || 1);
      var eIdx = (t + 1) % (state.placedAssets.length || 1);
      var start = state.placedAssets[sIdx] || { x: 50 + (t * 23) % (size - 100), y: 50 };
      var end = state.placedAssets[eIdx] || { x: size - 50, y: 50 + (t * 29) % (size - 100) };

      var pts = StudioCommon.routeOrtho45(start, end);
      var bundle = [pts];

      // Add parallel paired companion traces (up to state.maxPairs)
      if (state.maxPairs > 1 && (t % 2 === 0)) {
        var pairsToAdd = Math.min(state.maxPairs - 1, (t % 3) + 1);
        for (var p = 1; p <= pairsToAdd; p++) {
          var offset = p * 6;
          var companion = pts.map(function (pt) {
            return { x: pt.x + offset, y: pt.y + offset };
          });
          bundle.push(companion);
        }
      }
      allRouteBundles.push(bundle);
    }

    // Glow pass
    if (state.glowBlur > 0) {
      ctx.save();
      ctx.shadowColor = state.colorGlow;
      ctx.shadowBlur = state.glowBlur;
      ctx.strokeStyle = state.colorGlow;
      allRouteBundles.forEach(function (bundle) {
        bundle.forEach(function (pts) {
          if (pts.length < 2) return;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y);
          ctx.lineWidth = 2.4;
          ctx.stroke();
        });
      });
      ctx.restore();
    }

    // Main Trace stroke pass (gradient or theme)
    allRouteBundles.forEach(function (bundle, bIdx) {
      bundle.forEach(function (pts, subIdx) {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y);

        if (state.colorMode === 'grad') {
          var p0 = pts[0];
          var pN = pts[pts.length - 1];
          var grad = ctx.createLinearGradient(p0.x, p0.y, pN.x, pN.y);
          grad.addColorStop(0, state.colorStart);
          grad.addColorStop(1, state.colorFinish);
          ctx.strokeStyle = grad;
        } else {
          ctx.strokeStyle = (subIdx > 0) ? theme.pad : theme.trace;
        }

        ctx.lineWidth = (subIdx === 0 && bIdx % 3 === 0) ? 3.0 : 1.8;
        ctx.stroke();

        // Trace terminal head
        if (pts.length >= 2) {
          StudioCommon.drawConnectorHead(ctx, pts[pts.length - 1], 0, 'via', 5, theme.pad, theme.viaHole);
        }
      });
    });

    // 4. Vias Array
    var viaCount = Math.floor(state.viaDensity * 60);
    for (var v = 0; v < viaCount; v++) {
      var vx = (v * 37) % size;
      var vy = (v * 67) % size;
      ctx.fillStyle = theme.pad;
      ctx.beginPath();
      ctx.arc(vx, vy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.viaHole;
      ctx.beginPath();
      ctx.arc(vx, vy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Placed Component Assets Graphics with BGA Solder Ball Arrays
    state.placedAssets.forEach(function (comp) {
      ctx.save();
      ctx.translate(comp.x, comp.y);

      // Solder pads around component
      ctx.fillStyle = theme.pad;
      var padW = comp.width + 12;
      var padH = comp.height + 12;
      ctx.fillRect(-padW * 0.5, -padH * 0.5, padW, padH);

      // Component body
      ctx.fillStyle = comp.color;
      ctx.fillRect(-comp.width * 0.5, -comp.height * 0.5, comp.width, comp.height);

      // BGA Solder Ball Array / Cluster
      ctx.fillStyle = '#f59e0b';
      var ballStep = 7;
      for (var bx = -comp.width * 0.5 + 6; bx <= comp.width * 0.5 - 6; bx += ballStep) {
        for (var by = -comp.height * 0.5 + 6; by <= comp.height * 0.5 - 6; by += ballStep) {
          ctx.beginPath();
          ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Border and silkscreen
      ctx.strokeStyle = theme.silk;
      ctx.lineWidth = 1;
      ctx.strokeRect(-comp.width * 0.5 - 2, -comp.height * 0.5 - 2, comp.width + 4, comp.height + 4);

      // Pin 1 indicator
      ctx.fillStyle = theme.pad;
      ctx.beginPath();
      ctx.arc(-comp.width * 0.5 + 4, -comp.height * 0.5 + 4, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  // Export full-res PNG
  function exportPNG() {
    var res = parseInt(document.getElementById('tex-res-select').value, 10) || 1024;
    var outCanvas = document.createElement('canvas');
    outCanvas.width = res;
    outCanvas.height = res;
    var oCtx = outCanvas.getContext('2d');

    var scale = res / 600;
    oCtx.scale(scale, scale);

    var theme = themes[state.theme] || themes.obsidian_gold;
    var prevCtx = ctx;
    ctx = oCtx;
    drawTextureElements(600, theme);
    ctx = prevCtx;

    StudioCommon.downloadCanvasAsPNG(outCanvas, 'fake_pcb_texture_' + res + 'x' + res + '.png');
    if (window.showStudioToast) window.showStudioToast('Exported seamless ' + res + 'x' + res + ' PCB texture PNG');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
