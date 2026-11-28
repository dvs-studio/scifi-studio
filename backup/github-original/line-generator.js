/**
 * Sci-Fi Designer Studio — Circuit Line Generator (line-generator.js)
 * Procedural circuit trace algorithms, seamless toroidal edge wrapping, and 2x2 tile inspection.
 */

(function () {
  'use strict';

  var config = {
    density: 48,
    lineWidth: 2.5,
    style: 'ortho45', // 'ortho45', 'ortho90', 'curved', 'mixed'
    branchFreq: 0.65,
    maxPairs: 3,
    pairChance: 0.50,
    enableVias: true,
    seamlessWrap: true,
    colorPrimary: '#06b6d4',
    colorGradEnd: '#a855f7',
    colorGlow: '#22d3ee',
    glowBlur: 4,
    colorMode: 'grad', // 'solid' or 'grad'
    colorSecondary: '#f59e0b',
    colorBg: '#090d15',
    resolution: 1024,
    showTilingGrid: false,
    seed: 88419
  };

  var canvas, ctx;
  var lines = [];
  var vias = [];
  var totalWraps = 0;

  function init() {
    canvas = document.getElementById('line-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');

    setupControls();
    generate();
  }

  function setupControls() {
    var densityInput = document.getElementById('param-density');
    if (densityInput) {
      densityInput.addEventListener('input', function (e) {
        config.density = parseInt(e.target.value, 10);
        document.getElementById('val-density').textContent = config.density;
        generate();
      });
    }

    var widthInput = document.getElementById('param-width');
    if (widthInput) {
      widthInput.addEventListener('input', function (e) {
        config.lineWidth = parseFloat(e.target.value);
        document.getElementById('val-width').textContent = config.lineWidth.toFixed(1) + ' px';
        render();
      });
    }

    var styleSelect = document.getElementById('param-style');
    if (styleSelect) {
      styleSelect.addEventListener('change', function (e) {
        config.style = e.target.value;
        generate();
      });
    }

    var branchInput = document.getElementById('param-branch');
    if (branchInput) {
      branchInput.addEventListener('input', function (e) {
        config.branchFreq = parseInt(e.target.value, 10) / 100;
        document.getElementById('val-branch').textContent = Math.round(config.branchFreq * 100) + '%';
        generate();
      });
    }

    var maxPairsInput = document.getElementById('param-max-pairs');
    if (maxPairsInput) {
      maxPairsInput.addEventListener('input', function (e) {
        config.maxPairs = parseInt(e.target.value, 10);
        document.getElementById('val-max-pairs').textContent = config.maxPairs + ' Pairs';
        generate();
      });
    }

    var pairChanceInput = document.getElementById('param-pair-chance');
    if (pairChanceInput) {
      pairChanceInput.addEventListener('input', function (e) {
        config.pairChance = parseInt(e.target.value, 10) / 100;
        document.getElementById('val-pair-chance').textContent = Math.round(config.pairChance * 100) + '%';
        generate();
      });
    }

    // Vias
    var viasOn = document.getElementById('vias-on');
    var viasOff = document.getElementById('vias-off');
    if (viasOn && viasOff) {
      viasOn.addEventListener('click', function () {
        viasOn.classList.add('active'); viasOff.classList.remove('active');
        config.enableVias = true; render();
      });
      viasOff.addEventListener('click', function () {
        viasOff.classList.add('active'); viasOn.classList.remove('active');
        config.enableVias = false; render();
      });
    }

    // Seamless Wrap
    var wrapOn = document.getElementById('wrap-on');
    var wrapOff = document.getElementById('wrap-off');
    if (wrapOn && wrapOff) {
      wrapOn.addEventListener('click', function () {
        wrapOn.classList.add('active'); wrapOff.classList.remove('active');
        config.seamlessWrap = true; generate();
      });
      wrapOff.addEventListener('click', function () {
        wrapOff.classList.add('active'); wrapOn.classList.remove('active');
        config.seamlessWrap = false; generate();
      });
    }

    // Colors & Gradient Glow
    var colPrim = document.getElementById('color-primary');
    var colGradEnd = document.getElementById('color-grad-end');
    var colGlow = document.getElementById('color-glow');
    var colSec = document.getElementById('color-secondary');
    var colBg = document.getElementById('color-bg');
    var glowBlurInput = document.getElementById('param-glow-blur');
    var modeSolid = document.getElementById('col-mode-solid');
    var modeGrad = document.getElementById('col-mode-grad');

    if (colPrim) colPrim.addEventListener('input', function (e) { config.colorPrimary = e.target.value; render(); });
    if (colGradEnd) colGradEnd.addEventListener('input', function (e) { config.colorGradEnd = e.target.value; render(); });
    if (colGlow) colGlow.addEventListener('input', function (e) { config.colorGlow = e.target.value; render(); });
    if (colSec) colSec.addEventListener('input', function (e) { config.colorSecondary = e.target.value; render(); });
    if (colBg) colBg.addEventListener('input', function (e) { config.colorBg = e.target.value; render(); });

    if (glowBlurInput) {
      glowBlurInput.addEventListener('input', function (e) {
        config.glowBlur = parseInt(e.target.value, 10);
        var lbl = document.getElementById('val-glow-blur');
        if (lbl) lbl.textContent = config.glowBlur + ' px';
        render();
      });
    }

    if (modeSolid && modeGrad) {
      modeSolid.addEventListener('click', function () {
        modeSolid.classList.add('active'); modeGrad.classList.remove('active');
        config.colorMode = 'solid'; render();
      });
      modeGrad.addEventListener('click', function () {
        modeGrad.classList.add('active'); modeSolid.classList.remove('active');
        config.colorMode = 'grad'; render();
      });
    }

    // Buttons
    var btnRegen = document.getElementById('btn-regenerate');
    if (btnRegen) {
      btnRegen.addEventListener('click', function () {
        config.seed = Math.floor(Math.random() * 999999);
        generate();
      });
    }

    var btnTile = document.getElementById('btn-toggle-tiling-preview');
    if (btnTile) {
      btnTile.addEventListener('click', function () {
        config.showTilingGrid = !config.showTilingGrid;
        btnTile.textContent = config.showTilingGrid ? 'Single Tile Preview' : 'Preview 2x2 Tile Grid';
        render();
      });
    }

    // Presets
    var presets = {
      'preset-dense': { density: 80, lineWidth: 2.0, style: 'ortho45', branchFreq: 0.8 },
      'preset-cyber': { density: 50, lineWidth: 3.0, style: 'ortho90', branchFreq: 0.5 },
      'preset-minimal': { density: 24, lineWidth: 1.5, style: 'ortho45', branchFreq: 0.3 },
      'preset-organic': { density: 40, lineWidth: 2.5, style: 'curved', branchFreq: 0.6 }
    };
    Object.keys(presets).forEach(function (id) {
      var btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', function () {
          var p = presets[id];
          config.density = p.density;
          config.lineWidth = p.lineWidth;
          config.style = p.style;
          config.branchFreq = p.branchFreq;
          document.getElementById('param-density').value = p.density;
          document.getElementById('val-density').textContent = p.density;
          document.getElementById('param-width').value = p.lineWidth;
          document.getElementById('val-width').textContent = p.lineWidth.toFixed(1) + ' px';
          document.getElementById('param-style').value = p.style;
          document.getElementById('param-branch').value = Math.round(p.branchFreq * 100);
          document.getElementById('val-branch').textContent = Math.round(p.branchFreq * 100) + '%';
          generate();
        });
      }
    });

    // Export PNG
    var btnExport = document.getElementById('btn-export-png');
    if (btnExport) {
      btnExport.addEventListener('click', exportPNG);
    }
  }

  // Pseudo-random generator with seed
  function createRandom(seed) {
    var s = seed;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  // Generate Procedural Circuit Traces
  function generate() {
    var rand = createRandom(config.seed);
    var size = 600;
    lines = [];
    vias = [];
    totalWraps = 0;

    var numTraces = config.density;
    var stepSize = 30;

    for (var i = 0; i < numTraces; i++) {
      var startX = Math.floor(rand() * (size / stepSize)) * stepSize;
      var startY = Math.floor(rand() * (size / stepSize)) * stepSize;
      var isSecondary = rand() > 0.65;

      var currentPt = { x: startX, y: startY };
      var tracePts = [ { x: currentPt.x, y: currentPt.y } ];
      var length = 3 + Math.floor(rand() * 8);

      var dirAngle = (Math.floor(rand() * 4) * 90) * (Math.PI / 180);

      for (var step = 0; step < length; step++) {
        // Change direction according to style
        var turn = (rand() - 0.5) * 2;
        if (config.style === 'ortho45') {
          if (Math.abs(turn) > 0.4) dirAngle += (turn > 0 ? 45 : -45) * (Math.PI / 180);
        } else if (config.style === 'ortho90') {
          if (Math.abs(turn) > 0.5) dirAngle += (turn > 0 ? 90 : -90) * (Math.PI / 180);
        } else if (config.style === 'curved') {
          dirAngle += (turn * 30) * (Math.PI / 180);
        }

        var nextX = currentPt.x + Math.cos(dirAngle) * stepSize;
        var nextY = currentPt.y + Math.sin(dirAngle) * stepSize;

        // Toroidal wrapping check
        if (config.seamlessWrap) {
          var wrapped = false;
          var wrapStartX = nextX;
          var wrapStartY = nextY;

          if (nextX < 0) { wrapStartX = nextX + size; wrapped = true; }
          else if (nextX > size) { wrapStartX = nextX - size; wrapped = true; }

          if (nextY < 0) { wrapStartY = nextY + size; wrapped = true; }
          else if (nextY > size) { wrapStartY = nextY - size; wrapped = true; }

          if (wrapped) {
            totalWraps++;
            // End current line segment, start continuing wrapped line
            tracePts.push({ x: nextX, y: nextY });
            lines.push({ points: tracePts, isSecondary: isSecondary });
            tracePts = [{ x: wrapStartX, y: wrapStartY }];
            currentPt = { x: wrapStartX, y: wrapStartY };
            continue;
          }
        }

        currentPt = { x: nextX, y: nextY };
        tracePts.push({ x: currentPt.x, y: currentPt.y });

        // Potential branch
        if (rand() < config.branchFreq * 0.3) {
          var branchAngle = dirAngle + (rand() > 0.5 ? 90 : -90) * (Math.PI / 180);
          var bEnd = {
            x: currentPt.x + Math.cos(branchAngle) * stepSize * 1.5,
            y: currentPt.y + Math.sin(branchAngle) * stepSize * 1.5
          };
          lines.push({ points: [currentPt, bEnd], isSecondary: !isSecondary });
          if (config.enableVias) vias.push(bEnd);
        }
      }

      if (tracePts.length > 1) {
        lines.push({ points: tracePts, isSecondary: isSecondary });
        if (config.enableVias) vias.push(currentPt);

        // Generate parallel pairing arrays (e.g. 2, 3, or maxPairs lines together)
        if (rand() < config.pairChance && config.maxPairs > 1) {
          var pairCount = 1 + Math.floor(rand() * (config.maxPairs - 1));
          for (var p = 1; p <= pairCount; p++) {
            var offset = p * 8.0;
            var companionPts = tracePts.map(function (pt) {
              return { x: pt.x + offset, y: pt.y + offset };
            });
            lines.push({ points: companionPts, isSecondary: isSecondary });
          }
        }
      }
    }

    // Update stats
    document.getElementById('stat-segments').textContent = lines.length;
    document.getElementById('stat-nodes').textContent = vias.length;
    document.getElementById('stat-wraps').textContent = totalWraps;
    document.getElementById('stat-seed').textContent = '#' + config.seed;

    render();
  }

  // Render on canvas
  function render() {
    if (!ctx) return;
    var size = 600;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = config.colorBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (config.showTilingGrid) {
      // Draw 2x2 tiled version at 50% scale
      ctx.save();
      ctx.scale(0.5, 0.5);
      for (var tx = 0; tx < 2; tx++) {
        for (var ty = 0; ty < 2; ty++) {
          ctx.save();
          ctx.translate(tx * size, ty * size);
          drawTraceElements();
          // Tile divider
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.lineWidth = 1;
          ctx.strokeRect(0, 0, size, size);
          ctx.restore();
        }
      }
      ctx.restore();
    } else {
      drawTraceElements();
    }
  }

  function drawTraceElements() {
    drawTraceElementsToContext(ctx, 600);
  }

  function drawTraceElementsToContext(targetCtx, size) {
    targetCtx.save();
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    // 1. Inline Glow Pass (if glowBlur > 0)
    if (config.glowBlur > 0) {
      targetCtx.save();
      targetCtx.shadowColor = config.colorGlow;
      targetCtx.shadowBlur = config.glowBlur;
      targetCtx.strokeStyle = config.colorGlow;

      lines.forEach(function (l) {
        if (l.points.length < 2) return;
        targetCtx.beginPath();
        targetCtx.moveTo(l.points[0].x, l.points[0].y);
        for (var i = 1; i < l.points.length; i++) {
          targetCtx.lineTo(l.points[i].x, l.points[i].y);
        }
        targetCtx.lineWidth = (l.isSecondary ? config.lineWidth * 0.8 : config.lineWidth) + 1.0;
        targetCtx.stroke();
      });
      targetCtx.restore();
    }

    // 2. Primary & Secondary Traces with optional Linear Gradient
    lines.forEach(function (l) {
      if (l.points.length < 2) return;
      targetCtx.beginPath();
      targetCtx.moveTo(l.points[0].x, l.points[0].y);
      for (var i = 1; i < l.points.length; i++) {
        targetCtx.lineTo(l.points[i].x, l.points[i].y);
      }

      if (l.isSecondary) {
        targetCtx.strokeStyle = config.colorSecondary;
      } else if (config.colorMode === 'grad') {
        var p0 = l.points[0];
        var pN = l.points[l.points.length - 1];
        var grad = targetCtx.createLinearGradient(p0.x, p0.y, pN.x, pN.y);
        grad.addColorStop(0, config.colorPrimary);
        grad.addColorStop(1, config.colorGradEnd);
        targetCtx.strokeStyle = grad;
      } else {
        targetCtx.strokeStyle = config.colorPrimary;
      }

      targetCtx.lineWidth = l.isSecondary ? config.lineWidth * 0.8 : config.lineWidth;
      targetCtx.stroke();
    });

    // 3. Vias
    if (config.enableVias) {
      vias.forEach(function (v) {
        targetCtx.fillStyle = config.colorSecondary;
        targetCtx.beginPath();
        targetCtx.arc(v.x, v.y, config.lineWidth * 1.2, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.fillStyle = config.colorBg;
        targetCtx.beginPath();
        targetCtx.arc(v.x, v.y, config.lineWidth * 0.5, 0, Math.PI * 2);
        targetCtx.fill();
      });
    }

    targetCtx.restore();
  }

  // Export full resolution PNG
  function exportPNG() {
    var res = parseInt(document.getElementById('export-res').value, 10) || 1024;
    var outCanvas = document.createElement('canvas');
    outCanvas.width = res;
    outCanvas.height = res;
    var oCtx = outCanvas.getContext('2d');

    // Scale from 600x600 to target res
    var scale = res / 600;
    oCtx.scale(scale, scale);

    oCtx.fillStyle = config.colorBg;
    oCtx.fillRect(0, 0, 600, 600);

    drawTraceElementsToContext(oCtx, 600);

    StudioCommon.downloadCanvasAsPNG(outCanvas, 'circuit_lines_' + res + 'x' + res + '.png');
    if (window.showStudioToast) window.showStudioToast('Exported ' + res + 'x' + res + ' seamless PNG');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
