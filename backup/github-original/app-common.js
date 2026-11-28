/**
 * Sci-Fi Designer Studio - Application Common Utilities (app-common.js)
 * Geometry, Bus routing, Procedural line algorithms, PBR filters, WebWorkers with file:// fallbacks.
 */

var StudioCommon = (function () {
  'use strict';

  // Math & Geometry
  function dist(p1, p2) {
    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // Orthogonal 45-degree routing between two points
  function routeOrtho45(p1, p2) {
    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    var absX = Math.abs(dx);
    var absY = Math.abs(dy);

    if (absX < 1 || absY < 1) {
      return [p1, p2];
    }

    // 45-degree corner bend
    var minSpan = Math.min(absX, absY);
    var midX = p1.x + Math.sign(dx) * minSpan;
    var midY = p1.y + Math.sign(dy) * minSpan;

    return [
      p1,
      { x: midX, y: midY },
      p2
    ];
  }

  // Multi-trace Bus Array Generator for Engineers
  // Generates N parallel lines offset by spacing
  function generateBusArray(startPt, endPt, count, spacing, width) {
    var dx = endPt.x - startPt.x;
    var dy = endPt.y - startPt.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;

    // Normal unit vector perpendicular to line
    var nx = -dy / len;
    var ny = dx / len;

    var lines = [];
    var totalSpan = (count - 1) * spacing;
    var halfSpan = totalSpan * 0.5;

    for (var i = 0; i < count; i++) {
      var offset = -halfSpan + i * spacing;
      var s = {
        x: startPt.x + nx * offset,
        y: startPt.y + ny * offset
      };
      var e = {
        x: endPt.x + nx * offset,
        y: endPt.y + ny * offset
      };
      lines.push({
        id: 'bus_trace_' + i,
        start: s,
        end: e,
        width: width || 0.8
      });
    }

    return lines;
  }

  // Offset-Aware Polyline Generator with Miter Bisector and Overlap Prevention
  // Computes a parallel polyline at a given perpendicular offset, preventing inner tracks from crossing on acute turns
  function computeOffsetPolyline(points, offsetMm) {
    if (!points || points.length === 0) return [];
    if (points.length === 1) return [{ x: points[0].x, y: points[0].y }];
    if (Math.abs(offsetMm) < 1e-5) {
      return points.map(function (p) { return { x: p.x, y: p.y }; });
    }

    var n = points.length;
    var result = [];

    // Calculate unit segment directions and perpendicular normals
    var segVecs = [];
    var segNormals = [];
    var segLens = [];

    for (var s = 0; s < n - 1; s++) {
      var dx = points[s + 1].x - points[s].x;
      var dy = points[s + 1].y - points[s].y;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1e-4) {
        dx = 1; dy = 0; len = 1;
      }
      var ux = dx / len;
      var uy = dy / len;
      segVecs.push({ x: ux, y: uy });
      segNormals.push({ x: -uy, y: ux });
      segLens.push(len);
    }

    // Start vertex: perpendicular to first segment
    result.push({
      x: points[0].x + segNormals[0].x * offsetMm,
      y: points[0].y + segNormals[0].y * offsetMm
    });

    // Interior vertices: bisector normal with acute overlap prevention
    for (var i = 1; i < n - 1; i++) {
      var n1 = segNormals[i - 1];
      var n2 = segNormals[i];
      var sumX = n1.x + n2.x;
      var sumY = n1.y + n2.y;
      var sumLen = Math.sqrt(sumX * sumX + sumY * sumY);

      var bisectX, bisectY, miterScale;

      if (sumLen < 1e-4) {
        // Degenerate / 180-degree turn
        bisectX = n1.x;
        bisectY = n1.y;
        miterScale = 1.0;
      } else {
        bisectX = sumX / sumLen;
        bisectY = sumY / sumLen;
        var dot = bisectX * n1.x + bisectY * n1.y;
        miterScale = 1.0 / Math.max(dot, 0.25);
      }

      // Overlap prevention: clamp miter displacement on acute turns so it never exceeds 45% of adjacent segment lengths
      var maxDisp = Math.min(segLens[i - 1], segLens[i]) * 0.45;
      var desiredDisp = offsetMm * miterScale;
      if (Math.abs(desiredDisp) > maxDisp) {
        desiredDisp = Math.sign(desiredDisp) * maxDisp;
      }

      result.push({
        x: points[i].x + bisectX * desiredDisp,
        y: points[i].y + bisectY * desiredDisp
      });
    }

    // End vertex: perpendicular to last segment
    result.push({
      x: points[n - 1].x + segNormals[n - 2].x * offsetMm,
      y: points[n - 1].y + segNormals[n - 2].y * offsetMm
    });

    return result;
  }

  // Draw Merged Full-Width Rectangular Header Bar covering all bus track ends
  function drawMergedBusHeader(ctx, centerPt, angleRad, totalSpanMm, depthMm, zoom, linesCount, spacingMm, copperColor, accentColor) {
    var spanPx = (totalSpanMm + spacingMm * 1.2) * zoom;
    var depthPx = Math.max(8, depthMm * zoom);
    var col = copperColor || '#f59e0b';
    var strokeCol = accentColor || '#ffffff';

    ctx.save();
    ctx.translate(centerPt.x, centerPt.y);
    ctx.rotate(angleRad || 0);

    // 1. Shrouded IDC/Terminal Header Body
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;

    var x = -depthPx * 0.5;
    var y = -spanPx * 0.5;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, depthPx, spanPx, 3);
    } else {
      ctx.rect(x, y, depthPx, spanPx);
    }
    ctx.fill();
    ctx.stroke();

    // 2. Beveled Metallic Lip
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, depthPx - 3, spanPx - 3);

    // 3. Gold/Copper Contact Pins aligned with each track line
    var count = linesCount || 8;
    var spPx = spacingMm * zoom;
    var halfSpanPx = (count - 1) * spPx * 0.5;

    ctx.fillStyle = col;
    ctx.strokeStyle = strokeCol;
    for (var i = 0; i < count; i++) {
      var pinY = -halfSpanPx + i * spPx;
      // Rectangular gold contact finger
      ctx.fillRect(-depthPx * 0.3, pinY - 1.5, depthPx * 0.6, 3);
      ctx.strokeRect(-depthPx * 0.3, pinY - 1.5, depthPx * 0.6, 3);

      // Bright contact highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, pinY, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
    }

    ctx.restore();
  }

  // Draw Individual Circular Via Pad for a single track termination
  function drawIndividualVia(ctx, pt, radiusPx, copperColor, strokeColor) {
    var r = Math.max(2.5, radiusPx || 4);
    var col = copperColor || '#f59e0b';
    var strokeCol = strokeColor || '#ffffff';

    ctx.save();
    // Outer annular copper pad
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner dark drill void
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0d14';
    ctx.fill();
    ctx.restore();
  }

  // Draw hardware connector & terminal heads for bus ends and independent scatter
  function drawConnectorHead(ctx, pt, angleRad, type, size, color, strokeColor) {
    if (!type || type === 'none') return;
    var s = size || 8;
    var col = color || '#f59e0b';
    var strokeCol = strokeColor || '#ffffff';

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angleRad || 0);

    ctx.fillStyle = col;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;

    switch (type) {
      case 'via':
        // Concentric circular via pad with dark drill hole
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0a0d14';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'pin':
        // SMT rectangular copper pin pad
        ctx.beginPath();
        ctx.rect(-s * 0.4, -s * 0.7, s * 0.8, s * 1.4);
        ctx.fill();
        ctx.stroke();
        // Inner highlight
        ctx.fillStyle = strokeCol;
        ctx.fillRect(-s * 0.15, -s * 0.4, s * 0.3, s * 0.8);
        break;

      case 'solder':
        // Teardrop solder terminal pad
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s * 0.4, 0);
        ctx.lineTo(s * 0.8, -s * 0.2);
        ctx.lineTo(s * 0.8, s * 0.2);
        ctx.closePath();
        ctx.fill();
        break;

      case 'arrow':
        // Directional telemetry chevron
        ctx.beginPath();
        ctx.moveTo(s * 0.7, 0);
        ctx.lineTo(-s * 0.4, -s * 0.5);
        ctx.lineTo(-s * 0.1, 0);
        ctx.lineTo(-s * 0.4, s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;

      case 'male_header':
        // Male shrouded pin header
        ctx.strokeStyle = strokeCol;
        ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 'female_socket':
        // Female receptacle socket
        ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.7);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'test_point':
        // Diamond gold test point with crosshair probe
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.6);
        ctx.lineTo(s * 0.6, 0);
        ctx.lineTo(0, s * 0.6);
        ctx.lineTo(-s * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Crosshair
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, 0); ctx.lineTo(s * 0.3, 0);
        ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.3);
        ctx.stroke();
        break;

      default:
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  }

  // Unified Procedural Circuit Trace Generator with pairing and 45-degree chamfers
  function generateProceduralTraces(bounds, options) {
    var opts = options || {};
    var w = bounds.width || 600;
    var h = bounds.height || 600;
    var count = opts.count || 24;
    var maxPairs = opts.maxPairs || 3;
    var pairChance = opts.pairChance !== undefined ? opts.pairChance : 0.5;
    var seed = opts.seed || 12345;

    function pseudoRandom() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }

    var traces = [];
    for (var i = 0; i < count; i++) {
      var sx = pseudoRandom() * w;
      var sy = pseudoRandom() * h;
      var span = 80 + pseudoRandom() * 180;
      var dir = Math.floor(pseudoRandom() * 4); // 0: E, 1: S, 2: NE, 3: SE

      var ex = sx;
      var ey = sy;
      if (dir === 0) ex = sx + span;
      else if (dir === 1) ey = sy + span;
      else if (dir === 2) { ex = sx + span * 0.707; ey = sy - span * 0.707; }
      else { ex = sx + span * 0.707; ey = sy + span * 0.707; }

      var pts = routeOrtho45({ x: sx, y: sy }, { x: ex, y: ey });
      var numPairs = pseudoRandom() < pairChance ? 1 + Math.floor(pseudoRandom() * maxPairs) : 1;

      for (var p = 0; p < numPairs; p++) {
        var offset = (p - (numPairs - 1) * 0.5) * (opts.spacing || 3.5);
        var pPts = pts.map(function (pt) {
          return { x: pt.x + offset, y: pt.y + offset };
        });
        traces.push({
          id: 'proc_trace_' + i + '_' + p,
          points: pPts,
          width: opts.width || 1.6,
          isPair: numPairs > 1
        });
      }
    }

    return traces;
  }

  // Sobel Filter with smoothness & depth multiplier to generate Tangent-Space Normal Map
  function generateNormalMap(srcCanvas, strength, smoothness) {
    var s = strength || 2.5;
    var sm = smoothness || 1;
    var width = srcCanvas.width;
    var height = srcCanvas.height;
    var ctx = srcCanvas.getContext('2d');
    var srcData = ctx.getImageData(0, 0, width, height);
    var src = srcData.data;

    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');
    var outData = outCtx.createImageData(width, height);
    var dst = outData.data;

    function getLuminance(x, y) {
      var cx = ((x % width) + width) % width;
      var cy = ((y % height) + height) % height;
      var idx = (cy * width + cx) * 4;
      return (src[idx] * 0.299 + src[idx + 1] * 0.587 + src[idx + 2] * 0.114) / 255.0;
    }

    var step = Math.max(1, Math.round(sm));

    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var tl = getLuminance(x - step, y - step);
        var t  = getLuminance(x,        y - step);
        var tr = getLuminance(x + step, y - step);
        var l  = getLuminance(x - step, y);
        var r  = getLuminance(x + step, y);
        var bl = getLuminance(x - step, y + step);
        var b  = getLuminance(x,        y + step);
        var br = getLuminance(x + step, y + step);

        // Sobel kernels
        var dX = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
        var dY = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);

        var nX = -dX * s;
        var nY = -dY * s;
        var nZ = 1.0;

        var len = Math.sqrt(nX * nX + nY * nY + nZ * nZ);
        nX /= len;
        nY /= len;
        nZ /= len;

        var pIdx = (y * width + x) * 4;
        dst[pIdx]     = Math.round((nX * 0.5 + 0.5) * 255);
        dst[pIdx + 1] = Math.round((nY * 0.5 + 0.5) * 255);
        dst[pIdx + 2] = Math.round((nZ * 0.5 + 0.5) * 255);
        dst[pIdx + 3] = 255;
      }
    }

    outCtx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  // Generate Bump/Displacement map with contrast and invert
  function generateHeightMap(srcCanvas, invert, contrast) {
    var width = srcCanvas.width;
    var height = srcCanvas.height;
    var ctx = srcCanvas.getContext('2d');
    var srcData = ctx.getImageData(0, 0, width, height);
    var src = srcData.data;

    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');
    var outData = outCtx.createImageData(width, height);
    var dst = outData.data;

    var cFactor = contrast !== undefined ? contrast : 1.0;

    for (var i = 0; i < src.length; i += 4) {
      var lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114);
      if (invert) lum = 255 - lum;
      // Apply contrast curve centered at 128
      var cLum = ((lum / 255.0 - 0.5) * cFactor + 0.5) * 255.0;
      cLum = Math.max(0, Math.min(255, Math.round(cLum)));
      dst[i]     = cLum;
      dst[i + 1] = cLum;
      dst[i + 2] = cLum;
      dst[i + 3] = 255;
    }

    outCtx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  // Generate Roughness Map from luminance & base roughness
  function generateRoughnessMap(srcCanvas, baseRoughness, contrast) {
    var width = srcCanvas.width;
    var height = srcCanvas.height;
    var ctx = srcCanvas.getContext('2d');
    var srcData = ctx.getImageData(0, 0, width, height);
    var src = srcData.data;

    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');
    var outData = outCtx.createImageData(width, height);
    var dst = outData.data;

    var base = (baseRoughness !== undefined ? baseRoughness : 0.4) * 255;
    var cFactor = contrast !== undefined ? contrast : 1.0;

    for (var i = 0; i < src.length; i += 4) {
      var lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114);
      // Darker areas in diffuse generally represent recesses (rougher) while highlights represent smoother surfaces
      var invLum = 255 - lum;
      var roughVal = base + ((invLum - 128) * cFactor * 0.5);
      roughVal = Math.max(10, Math.min(250, Math.round(roughVal)));

      dst[i]     = roughVal;
      dst[i + 1] = roughVal;
      dst[i + 2] = roughVal;
      dst[i + 3] = 255;
    }

    outCtx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  // Generate Ambient Occlusion (AO) Map by sampling neighborhood occlusion in height
  function generateAOMap(heightCanvas, strength) {
    var width = heightCanvas.width;
    var height = heightCanvas.height;
    var ctx = heightCanvas.getContext('2d');
    var srcData = ctx.getImageData(0, 0, width, height);
    var src = srcData.data;

    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');
    var outData = outCtx.createImageData(width, height);
    var dst = outData.data;

    var aoStrength = strength !== undefined ? strength : 0.6;
    var sampleRadius = 4;

    function getH(x, y) {
      var cx = ((x % width) + width) % width;
      var cy = ((y % height) + height) % height;
      return src[(cy * width + cx) * 4] / 255.0;
    }

    for (var y = 0; y < height; y++) {
      for (var x = 0; x < width; x++) {
        var centerH = getH(x, y);
        var occlusion = 0;
        var samples = 0;

        for (var dy = -sampleRadius; dy <= sampleRadius; dy += 2) {
          for (var dx = -sampleRadius; dx <= sampleRadius; dx += 2) {
            if (dx === 0 && dy === 0) continue;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var neighborH = getH(x + dx, y + dy);
            if (neighborH > centerH) {
              occlusion += ((neighborH - centerH) / dist);
            }
            samples++;
          }
        }

        var aoFactor = 1.0 - (occlusion / samples) * aoStrength * 2.5;
        aoFactor = Math.max(0.15, Math.min(1.0, aoFactor));
        var aoVal = Math.round(aoFactor * 255);

        var idx = (y * width + x) * 4;
        dst[idx]     = aoVal;
        dst[idx + 1] = aoVal;
        dst[idx + 2] = aoVal;
        dst[idx + 3] = 255;
      }
    }

    outCtx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  // Seamless Canvas Offset with Edge Blur & Wrap
  function offsetCanvasWithEdgeBlur(srcCanvas, offsetX, offsetY, blurEdges, blurRadius) {
    var width = srcCanvas.width;
    var height = srcCanvas.height;
    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');

    var ox = ((offsetX % width) + width) % width;
    var oy = ((offsetY % height) + height) % height;

    // Draw in 4 wrapped quadrants
    // Top-Left (from bottom-right of source)
    outCtx.drawImage(srcCanvas, width - ox, height - oy, ox, oy, 0, 0, ox, oy);
    // Top-Right (from bottom-left of source)
    outCtx.drawImage(srcCanvas, 0, height - oy, width - ox, oy, ox, 0, width - ox, oy);
    // Bottom-Left (from top-right of source)
    outCtx.drawImage(srcCanvas, width - ox, 0, ox, height - oy, 0, oy, ox, height - oy);
    // Bottom-Right (from top-left of source)
    outCtx.drawImage(srcCanvas, 0, 0, width - ox, height - oy, ox, oy, width - ox, height - oy);

    if (blurEdges) {
      var radius = blurRadius || 8;
      var featherCanvas = document.createElement('canvas');
      featherCanvas.width = width;
      featherCanvas.height = height;
      var fCtx = featherCanvas.getContext('2d');

      // Blur the seam crosslines (x = ox, y = oy)
      fCtx.filter = 'blur(' + radius + 'px)';
      fCtx.drawImage(outCanvas, 0, 0);
      fCtx.filter = 'none';

      // Softly blend blurred seams across the seam coordinates
      outCtx.save();
      // Mask horizontal seam
      outCtx.globalAlpha = 0.6;
      outCtx.drawImage(featherCanvas, 0, Math.max(0, oy - radius * 2), width, radius * 4, 0, Math.max(0, oy - radius * 2), width, radius * 4);
      // Mask vertical seam
      outCtx.drawImage(featherCanvas, Math.max(0, ox - radius * 2), 0, radius * 4, height, Math.max(0, ox - radius * 2), 0, radius * 4, height);
      outCtx.restore();
    }

    return outCanvas;
  }

  // Generate Metallic Map from color canvas based on threshold & warmth
  function generateMetallicMap(srcCanvas, threshold, metallicStrength) {
    var width = srcCanvas.width;
    var height = srcCanvas.height;
    var ctx = srcCanvas.getContext('2d');
    var srcData = ctx.getImageData(0, 0, width, height);
    var src = srcData.data;

    var outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    var outCtx = outCanvas.getContext('2d');
    var outData = outCtx.createImageData(width, height);
    var dst = outData.data;

    var thresh = threshold !== undefined ? threshold : 120;
    var strength = metallicStrength !== undefined ? metallicStrength : 1.0;

    for (var i = 0; i < src.length; i += 4) {
      var r = src[i];
      var g = src[i + 1];
      var b = src[i + 2];
      var lum = (r * 0.299 + g * 0.587 + b * 0.114);

      // Gold/copper and high brightness areas are metallic
      var isWarmMetallic = (r > g && g > b && r > 90);
      var mVal = 0;
      if (isWarmMetallic || lum > thresh) {
        mVal = Math.min(255, Math.round((lum / 255) * strength * 255));
      }

      dst[i]     = mVal;
      dst[i + 1] = mVal;
      dst[i + 2] = mVal;
      dst[i + 3] = 255;
    }

    outCtx.putImageData(outData, 0, 0);
    return outCanvas;
  }

  // WebWorker: App Scanner Runner with automatic synchronous fallback for file://
  function scanApps(candidateApps, onComplete) {
    var fallbackRun = function () {
      var apps = candidateApps || [
        { id: 'pcb-editor', file: 'pcb-editor.html', name: 'PCB Editor & MPCB Studio', badge: 'Engineering & Art', category: '2D Layout & 3D Export', description: 'Interactive multi-layer PCB composition, engineer bus repetition arrays, vector bezier outlines, collision scatter, and Blender MPCB project packaging.' },
        { id: 'line-generator', file: 'line-generator.html', name: 'Circuit Line Generator', badge: 'Seamless Vectors', category: 'Procedural Traces', description: 'Dedicated circuit-like line pattern generator with straight, angled, and curved paths, co-joined buses, and seamless edge wrapping.' },
        { id: 'texture-generator', file: 'texture-generator.html', name: 'Texture Generator', badge: 'Asset-Driven', category: 'Fake PCB Surfaces', description: 'Procedural electronic surface designer with draggable component asset gallery, copper etching, vias, and tileable surface patterns.' },
        { id: 'texture-mode', file: 'texture-mode.html', name: 'Texture Mode', badge: 'Image & PBR 3D', category: 'Seamless Materials', description: 'Image-only infinite canvas blending with Displacement, Bump, and Metallic PBR generation, triplanar 3D model viewport, and UV baking.' }
      ];

      var valid = apps
        .filter(function (app) {
          var f = app.file.toLowerCase().trim();
          return f !== 'index.html' && f.endsWith('.html');
        })
        .map(function (app) {
          var base = app.file.replace(/\.html$/i, '');
          return {
            id: app.id || base,
            file: app.file,
            name: app.name || base,
            badge: app.badge || 'Standalone Tool',
            category: app.category || 'Visual Design',
            description: app.description || '',
            thumbnail: base + '.png'
          };
        });

      onComplete({ status: 'success', apps: valid });
    };

    try {
      var worker = new Worker('workers/app-scanner.worker.js');
      worker.onmessage = function (e) {
        onComplete(e.data);
        worker.terminate();
      };
      worker.onerror = function () {
        worker.terminate();
        fallbackRun();
      };
      worker.postMessage({ apps: candidateApps });
    } catch (e) {
      fallbackRun();
    }
  }

  // WebWorker: Asset Scanner Runner with automatic synchronous fallback for file://
  function scanAssets(components, onComplete) {
    var fallbackRun = function () {
      var list = (components || []).map(function (item) {
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          footprint: item.footprint,
          packageType: item.packageType,
          iconUrl: 'assets/components/' + item.id + '.png',
          modelUrl: item.blenderAsset ? item.blenderAsset.model : null,
          description: item.description
        };
      });
      onComplete({ status: 'success', assets: list, total: list.length });
    };

    try {
      var worker = new Worker('workers/asset-scanner.worker.js');
      worker.onmessage = function (e) {
        onComplete(e.data);
        worker.terminate();
      };
      worker.onerror = function () {
        worker.terminate();
        fallbackRun();
      };
      worker.postMessage({ components: components });
    } catch (e) {
      fallbackRun();
    }
  }

  // Download a Canvas as a PNG file
  function downloadCanvasAsPNG(canvas, filename) {
    var a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Download a text string as a file
  function downloadTextFile(text, filename, mimeType) {
    var blob = new Blob([text], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return {
    dist: dist,
    lerp: lerp,
    clamp: clamp,
    routeOrtho45: routeOrtho45,
    computeOffsetPolyline: computeOffsetPolyline,
    generateBusArray: generateBusArray,
    drawConnectorHead: drawConnectorHead,
    drawMergedBusHeader: drawMergedBusHeader,
    drawIndividualVia: drawIndividualVia,
    generateProceduralTraces: generateProceduralTraces,
    generateNormalMap: generateNormalMap,
    generateHeightMap: generateHeightMap,
    generateRoughnessMap: generateRoughnessMap,
    generateAOMap: generateAOMap,
    generateMetallicMap: generateMetallicMap,
    offsetCanvasWithEdgeBlur: offsetCanvasWithEdgeBlur,
    scanApps: scanApps,
    scanAssets: scanAssets,
    downloadCanvasAsPNG: downloadCanvasAsPNG,
    downloadTextFile: downloadTextFile
  };
})();
