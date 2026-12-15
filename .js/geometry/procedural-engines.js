/* Sci-Fi Designer Studio — deterministic procedural bus engines.
 * Pure geometry: no DOM, Canvas, fetch, or editor state mutation.
 * Output paths use normalized 0..1 coordinates and the editor's path schema.
 */
(function (root) {
  'use strict';

  var ENGINE_LIST = [
    { id: 'blue-noise', name: 'Blue-Noise Mesh', group: 'Sampling', description: 'Poisson-disk seeds build a minimum-spanning route mesh; density controls seed coverage.' },
    { id: 'prim-maze', name: 'Prim Maze Circuit', group: 'Maze', description: 'Randomized Prim grows a connected corridor tree whose grid resolution follows density.' },
    { id: 'entropy-quilt', name: 'Entropy Quilt', group: 'Tile constraints', description: 'Weighted directional ports collapse into a neighbour-matched route lattice.' },
    { id: 'voronoi-circuit', name: 'Delaunay Circuit Mesh', group: 'Spatial graph', description: 'A clean-room Delaunay triangulation connects evenly distributed route sites.' },
    { id: 'hilbert-cascade', name: 'Hilbert Trace Cascade', group: 'Space-filling curve', description: 'A Hilbert space-filling path increases recursive coverage as density rises.' },
    { id: 'wilson-circuit', name: 'Wilson Loop-Erased Circuit', group: 'Maze', description: 'Loop-erased random walks create an unbiased spanning-tree route network.' },
    { id: 'astar-waypoint', name: 'A-Star Waypoint Bus', group: 'Pathfinding', description: 'Weighted A-star searches connect seeded boundary waypoints while preferring unused corridors.' },
    { id: 'resonant-weave', name: 'Resonant Weave', group: 'Studio original', description: 'Phase-shifted harmonic lanes form a calm, repeatable woven circuit surface.' },
    { id: 'isoline-field', name: 'Isoline Field Bus', group: 'Studio original', description: 'Periodic scalar-field contours create flowing, density-layered route families.' },
    { id: 'nexus-hybrid', name: 'Nexus Hybrid', group: 'Hybrid', description: 'A deterministic composition of all nine modern route engines, balanced by density and filtered for excessive proximity.' }
  ];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function stableHash(value){var text=String(value),hash=2166136261;for(var i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}return hash>>>0;}
  function stableUnit(value){return stableHash(value)/4294967296;}
  function endpointPad(style,cfg,routeId,terminal){if(!style||style==='off')return 'off';var chance=stableUnit(cfg.seed+'|'+routeId+'|'+terminal+'|chance');if(cfg.padRandomize&&chance>cfg.padProbability)return 'off';var allowed=(cfg.padStyleSet||['outline-circle','filled-circle','square']).filter(function(v){return ['outline-circle','filled-circle','square'].indexOf(v)>=0;});if(cfg.padRandomize&&allowed.length){return allowed[Math.floor(stableUnit(cfg.seed+'|'+routeId+'|'+terminal)*allowed.length)];}return style||'off';}
  function logicalEdgeWeight(cfg,engineId,a,b){var left=Math.round(a.x*1e6)+','+Math.round(a.y*1e6),right=Math.round(b.x*1e6)+','+Math.round(b.y*1e6);var key=left<right?left+'|'+right:right+'|'+left;return cfg.edgeWeightRandomization?stableUnit(cfg.seed+'|'+engineId+'|'+key):.5;}
  function mod(v, n) { return ((v % n) + n) % n; }
  function rng(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, random) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)), t = out[i];
      out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function cleanPoints(points, cfg) {
    var out = [], minX = cfg.mode === 'physical' ? cfg.paddingRatioX : 0, minY = cfg.mode === 'physical' ? cfg.paddingRatioY : 0;
    var maxX = 1 - minX, maxY = 1 - minY;
    (points || []).forEach(function (p) {
      var q = { x: clamp(Number(p.x) || 0, minX, maxX), y: clamp(Number(p.y) || 0, minY, maxY), corner: 'bevel' };
      var last = out[out.length - 1];
      if (!last || Math.hypot(q.x - last.x, q.y - last.y) > 0.002) out.push(q);
    });
    return out.length >= 2 ? out : null;
  }
  function splitWrap(points) {
    if (!points || points.length < 2) return [];
    var runs = [], current = [{ x: points[0].x, y: points[0].y }], offsetX = 0, offsetY = 0;
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i], t0 = 0, guard = 0;
      while (t0 < 1 - 1e-9 && guard++ < 16) {
        var rawA = { x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 };
        var localA = { x: rawA.x - offsetX, y: rawA.y - offsetY };
        var localB = { x: b.x - offsetX, y: b.y - offsetY };
        var dx = localB.x - localA.x, dy = localB.y - localA.y, events = [];
        if (dx > 1e-9 && localB.x > 1 + 1e-9) events.push({ t: (1 - localA.x) / dx, axis: 'x', side: 1 });
        if (dx < -1e-9 && localB.x < -1e-9) events.push({ t: (0 - localA.x) / dx, axis: 'x', side: -1 });
        if (dy > 1e-9 && localB.y > 1 + 1e-9) events.push({ t: (1 - localA.y) / dy, axis: 'y', side: 1 });
        if (dy < -1e-9 && localB.y < -1e-9) events.push({ t: (0 - localA.y) / dy, axis: 'y', side: -1 });
        events = events.filter(function (e) { return e.t >= -1e-9 && e.t <= 1 + 1e-9; }).sort(function (x, y) { return x.t - y.t; });
        if (!events.length) {
          current.push(localB);
          break;
        }
        var localT = clamp(events[0].t, 0, 1);
        var q = { x: localA.x + dx * localT, y: localA.y + dy * localT };
        current.push(q);
        if (current.length >= 2 && polylineLength(current) > 1e-8) runs.push(current);
        var shiftX = 0, shiftY = 0;
        events.forEach(function (event) {
          if (Math.abs(event.t - events[0].t) < 1e-7) {
            if (event.axis === 'x') shiftX = event.side;
            else shiftY = event.side;
          }
        });
        offsetX += shiftX;
        offsetY += shiftY;
        current = [{ x: q.x - shiftX, y: q.y - shiftY }];
        t0 += (1 - t0) * localT;
        if (localT <= 1e-9 && !shiftX && !shiftY) break;
      }
    }
    if (current.length >= 2 && polylineLength(current) > 1e-8) runs.push(current);
    return runs;
  }
  function wrapOrBound(points, cfg) {
    if (cfg.mode === 'seamless') return splitWrap(points);
    var insetX = cfg.paddingRatioX, insetY = cfg.paddingRatioY;
    return [points.map(function (p) {
      return { x: clamp(p.x, insetX, 1 - insetX), y: clamp(p.y, insetY, 1 - insetY) };
    })];
  }
  function logicalNodeKey(point,cfg){var x=cfg.mode==='seamless'?mod(point.x,1):point.x,y=cfg.mode==='seamless'?mod(point.y,1):point.y;return Math.round(x*1e6)+','+Math.round(y*1e6);}
  function makePath(points, cfg, name, engineId) {
    var runs=wrapOrBound(points,cfg),out=[],closed=points.length>2&&Math.hypot(points[0].x-points[points.length-1].x,points[0].y-points[points.length-1].y)<1e-7;
    var forward=(points||[]).map(function(v){return logicalNodeKey(v,cfg);}).join(';'),reverse=(points||[]).slice().reverse().map(function(v){return logicalNodeKey(v,cfg);}).join(';'),routeKey=forward<reverse?forward:reverse,routeId='route-'+stableHash(cfg.seed+'|'+engineId+'|'+routeKey).toString(36);
    var baseScale=cfg.strokeWeight==='light'?.72:cfg.strokeWeight==='heavy'?1.35:1,variation=cfg.strokeVariation?.82+stableUnit(cfg.seed+'|'+routeId+'|stroke')*.36:1;
    var edgeWeights=[];for(var ei=1;ei<points.length;ei++)edgeWeights.push(logicalEdgeWeight(cfg,engineId,points[ei-1],points[ei]));var graphWeight=edgeWeights.length?edgeWeights.reduce(function(a,b){return a+b;},0)/edgeWeights.length:.5;
    runs.forEach(function(run,runIndex){var clean=cleanPoints(run,cfg);if(!clean)return;var isStart=runIndex===0&&!closed,isEnd=runIndex===runs.length-1&&!closed;out.push({points:clean,name:name,engineId:engineId,logicalPathId:routeId,logicalEdgeWeights:edgeWeights.slice(),graphWeight:graphWeight,strokeScale:baseScale*variation,terminalStart:isStart,terminalEnd:isEnd,startTerminalId:isStart?'terminal-'+stableHash(cfg.seed+'|'+engineId+'|'+logicalNodeKey(points[0],cfg)).toString(36):null,endTerminalId:isEnd?'terminal-'+stableHash(cfg.seed+'|'+engineId+'|'+logicalNodeKey(points[points.length-1],cfg)).toString(36):null,startPad:isStart?endpointPad(cfg.startPad,cfg,routeId,'terminal:'+logicalNodeKey(points[0],cfg)):'off',endPad:isEnd?endpointPad(cfg.endPad,cfg,routeId,'terminal:'+logicalNodeKey(points[points.length-1],cfg)):'off'});});return out;
  }
  function restrictTerminals(paths,startAllowed,endAllowed){paths.forEach(function(path){if(!startAllowed){path.terminalStart=false;path.startPad='off';path.startTerminalId=null;}if(!endAllowed){path.terminalEnd=false;path.endPad='off';path.endTerminalId=null;}});return paths;}
  function normalizeConfig(input) {
    var c = input || {};
    var mode = c.mode === 'seamless' ? 'seamless' : 'physical';
    var count = clamp(Math.round(Number(c.count) || 12), 1, 80);
    var width = Math.max(1, Number(c.width) || 160), height = Math.max(1, Number(c.height) || 100);
    var padding = Math.max(0, Number(c.padding) || 0);
    var paddingRatioX = mode === 'physical' ? clamp(padding / width, 0, 0.45) : 0;
    var paddingRatioY = mode === 'physical' ? clamp(padding / height, 0, 0.45) : 0;
    return {
      mode: mode, count: count, seed: (Number(c.seed) >>> 0) || 1, width: width, height: height,
      padding: padding, paddingRatioX: paddingRatioX, paddingRatioY: paddingRatioY,
      spacing: clamp(Number(c.spacing) || 0.085, 0.025, 0.22),
      branching: clamp(Number(c.branching) || 35, 0, 100),
      companions: clamp(Math.round(Number(c.companions) || 0), 0, 3),
      irregularity: clamp(Number(c.irregularity) || 48, 0, 100),
      density: clamp(Number.isFinite(Number(c.density)) ? Number(c.density) : ((count - 1) / 79 * 100), 1, 100),
      edgeWeightRandomization:c.edgeWeightRandomization===true,edgeWeightStrength:clamp(Number.isFinite(Number(c.edgeWeightStrength))?Number(c.edgeWeightStrength):.35,0,1),strokeWeight:['light','standard','heavy'].indexOf(c.strokeWeight)>=0?c.strokeWeight:'standard',strokeVariation:c.strokeVariation===true,
      startPad:['off','outline-circle','filled-circle','square'].indexOf(c.startPad)>=0?c.startPad:'off',endPad:['off','outline-circle','filled-circle','square'].indexOf(c.endPad)>=0?c.endPad:'off',padRandomize:c.padRandomize===true,padProbability:clamp(Number.isFinite(Number(c.padProbability))?Number(c.padProbability):.75,0,1),padStyleSet:Array.isArray(c.padStyleSet)?c.padStyleSet.filter(function(v){return ['outline-circle','filled-circle','square'].indexOf(v)>=0;}):['outline-circle','filled-circle','square']
    };
  }
  function line(a, b) { return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }]; }
  function polylineLength(points) {
    var n = 0;
    for (var i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    return n;
  }
  function offsetPolyline(points, amount) {
    if (points.length < 2) return [];
    return points.map(function (p, i) {
      var before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
      var dx = after.x - before.x, dy = after.y - before.y, len = Math.hypot(dx, dy) || 1;
      return { x: p.x - dy / len * amount, y: p.y + dx / len * amount };
    });
  }

  function legacyUniformMatrix(cfg) {
    var random = rng(cfg.seed), out = [], padX = cfg.paddingRatioX, padY = cfg.paddingRatioY;
    var left = cfg.mode === 'physical' ? padX : 0, right = 1 - left;
    var top = cfg.mode === 'physical' ? padY : 0, bottom = 1 - top;
    var laneCount = clamp(Math.ceil(Math.sqrt(cfg.count * 1.8)), 3, 12);
    for (var row = 0; row < laneCount; row++) {
      if (random() < 0.16 && row !== 0 && row !== laneCount - 1) continue;
      var y = top + (row + 1) / (laneCount + 1) * (bottom - top);
      var pts = [{ x: left, y: y }, { x: right, y: y }];
      out = out.concat(makePath(pts, cfg, 'Uniform Matrix Row ' + (row + 1), 'uniform-matrix'));
    }
    for (var col = 0; col < laneCount; col++) {
      if (random() < 0.16 && col !== 0 && col !== laneCount - 1) continue;
      var x = left + (col + 1) / (laneCount + 1) * (right - left);
      var vpts = [{ x: x, y: top }, { x: x, y: bottom }];
      out = out.concat(makePath(vpts, cfg, 'Uniform Matrix Column ' + (col + 1), 'uniform-matrix'));
    }
    return out;
  }

  var DIRS = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  function legacyRoutedField(cfg) {
    var random = rng(cfg.seed), out = [], n = clamp(Math.round(5 + 2.4 / cfg.spacing), 7, 24);
    var occupied = Object.create(null), tracks = [];
    function key(x, y) { return (cfg.mode === 'seamless' ? mod(x, n) : x) + ':' + (cfg.mode === 'seamless' ? mod(y, n) : y); }
    function inside(x, y) { return cfg.mode === 'seamless' || (x >= 0 && y >= 0 && x < n && y < n); }
    function grow(startX, startY, direction, steps, owner) {
      var cells = [{ x: startX, y: startY }], x = startX, y = startY, dir = direction;
      for (var s = 0; s < steps; s++) {
        var order = shuffle([0, -2, 2, -1, 1], random), moved = false;
        for (var k = 0; k < order.length; k++) {
          var nd = mod(dir + order[k], 8), nx = x + DIRS[nd][0], ny = y + DIRS[nd][1], ky = key(nx, ny);
          if (!inside(nx, ny) || occupied[ky]) continue;
          if (DIRS[nd][0] && DIRS[nd][1]) {
            var cell = key(Math.min(x, nx), Math.min(y, ny)), orient = DIRS[nd][0] * DIRS[nd][1] > 0 ? 1 : 2;
            if (occupied['diag:' + cell] && occupied['diag:' + cell] !== orient) continue;
            occupied['diag:' + cell] = orient;
          }
          occupied[ky] = owner; cells.push({ x: nx, y: ny }); x = nx; y = ny; dir = nd; moved = true; break;
        }
        if (!moved) break;
      }
      return cells;
    }
    for (var i = 0; i < cfg.count; i++) {
      var sx, sy, tries = 0;
      do {
        var side = Math.floor(random() * 4), along = Math.floor(random() * n);
        sx = side === 1 ? n - 1 : (side === 3 ? 0 : along);
        sy = side === 2 ? n - 1 : (side === 0 ? 0 : along);
        tries++;
      } while (occupied[key(sx, sy)] && tries < 12);
      if (occupied[key(sx, sy)]) continue;
      var track = grow(sx, sy, Math.floor(random() * 8), 3 + Math.floor(random() * n * 1.15), i);
      occupied[key(sx, sy)] = i;
      if (track.length > 1) tracks.push(track);
    }
    var branchCount = Math.round(cfg.count * cfg.branching / 100 * 0.45);
    for (var b = 0; b < branchCount && tracks.length; b++) {
      var parent = tracks[Math.floor(random() * tracks.length)];
      if (parent.length < 4) continue;
      var at = parent[1 + Math.floor(random() * (parent.length - 2))], branch = grow(at.x, at.y, Math.floor(random() * 8), 2 + Math.floor(random() * n * 0.6), tracks.length + b);
      if (branch.length > 1) tracks.push(branch);
    }
    tracks.forEach(function (track, index) {
      var pts = track.map(function (p) { return { x: cfg.paddingRatioX + ((p.x + 0.5) / n) * (1 - 2 * cfg.paddingRatioX), y: cfg.paddingRatioY + ((p.y + 0.5) / n) * (1 - 2 * cfg.paddingRatioY) }; });
      out = out.concat(makePath(pts, cfg, 'Routed Field ' + (index + 1), 'routed-field'));
    });
    return out;
  }

  function walkEngine(cfg, kind) {
    var random = rng(cfg.seed), out = [], spacing = cfg.spacing * 0.82;
    var insetX = cfg.mode === 'physical' ? cfg.paddingRatioX + 0.02 : 0.08, insetY = cfg.mode === 'physical' ? cfg.paddingRatioY + 0.02 : 0.08;
    var spanX = Math.max(0.02, 1 - insetX * 2), spanY = Math.max(0.02, 1 - insetY * 2);
    for (var i = 0; i < cfg.count; i++) {
      var x = insetX + random() * spanX, y = insetY + random() * spanY, pts = [{ x: x, y: y }];
      var angle = Math.floor(random() * 8) * Math.PI / 4;
      var steps = 4 + Math.floor(random() * (4 + cfg.irregularity / 6));
      for (var j = 0; j < steps; j++) {
        var turn;
        if (kind === 'chrome-conduit') {
          var choices = [0,0,0,0,1,-1,2,-2];
          turn = choices[Math.floor(random() * choices.length)] * Math.PI / 4;
        } else {
          var choices2 = [0,0,1,-1,2,-2,3,-3];
          turn = choices2[Math.floor(random() * choices2.length)] * Math.PI / 4;
        }
        angle += turn;
        var step = spacing * (0.55 + random() * 0.5);
        var nx = x + Math.cos(angle) * step, ny = y + Math.sin(angle) * step;
        if (cfg.mode === 'physical') {
          var edgeX = cfg.paddingRatioX + 0.012, edgeY = cfg.paddingRatioY + 0.012;
          if (nx < edgeX || nx > 1 - edgeX || ny < edgeY || ny > 1 - edgeY) {
            angle += Math.PI * (0.5 + random() * 0.5);
            continue;
          }
        }
        x = nx; y = ny; pts.push({ x: x, y: y });
      }
      if (pts.length > 1) {
        out = out.concat(makePath(pts, cfg, (kind === 'chrome-conduit' ? 'Chrome Conduit ' : 'Toroidal Drift ') + (i + 1), kind));
        if (kind === 'chrome-conduit') {
          for (var c = 1; c <= cfg.companions; c++) {
            var off = offsetPolyline(pts, c * spacing * 0.18);
            out = out.concat(makePath(off, cfg, 'Chrome Companion ' + i + '.' + c, kind));
          }
        }
      }
    }
    return out;
  }

  function poissonSamples(cfg, random, target) {
    var radius = clamp(cfg.spacing * 0.76, 0.04, 0.15), points = [], active = [];
    function valid(p) {
      if (cfg.mode === 'physical') {
        var minX = cfg.paddingRatioX, minY = cfg.paddingRatioY;
        if (p.x < minX || p.x > 1 - minX || p.y < minY || p.y > 1 - minY) return false;
      }
      for (var i = 0; i < points.length; i++) {
        var q = points[i], dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y);
        if (cfg.mode === 'seamless') { dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); }
        if (Math.hypot(dx, dy) < radius) return false;
      }
      return true;
    }
    var insetX = cfg.mode === 'physical' ? cfg.paddingRatioX : 0.05, insetY = cfg.mode === 'physical' ? cfg.paddingRatioY : 0.05;
    var spanX = Math.max(0.01, 1 - insetX * 2), spanY = Math.max(0.01, 1 - insetY * 2);
    var first = { x: insetX + spanX * (0.15 + random() * 0.7), y: insetY + spanY * (0.15 + random() * 0.7) };
    points.push(first); active.push(first);
    while (active.length && points.length < target) {
      var ai = Math.floor(random() * active.length), origin = active[ai], found = false;
      for (var attempt = 0; attempt < 28; attempt++) {
        var angle = random() * Math.PI * 2, dist = radius * (1 + random()), p = { x: origin.x + Math.cos(angle) * dist, y: origin.y + Math.sin(angle) * dist };
        if (cfg.mode === 'seamless') { p.x = mod(p.x, 1); p.y = mod(p.y, 1); }
        if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && valid(p)) {
          points.push(p); active.push(p); found = true; break;
        }
      }
      if (!found) active.splice(ai, 1);
    }
    return points;
  }
  function legacyBlueNoise(cfg) {
    var random = rng(cfg.seed), target = Math.min(90, Math.max(14, cfg.count * 3)), samples = poissonSamples(cfg, random, target), visited = [], remaining = samples.slice(), out = [];
    if (!remaining.length) return out;
    visited.push(remaining.shift());
    while (remaining.length) {
      var best = Infinity, bi = -1, nearest = null;
      remaining.forEach(function (p, i) {
        visited.forEach(function (q) {
          var dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y);
          if (cfg.mode === 'seamless') { dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); }
          var d = dx * dx + dy * dy;
          if (d < best) { best = d; bi = i; nearest = q; }
        });
      });
      var point = remaining.splice(bi, 1)[0], bend;
      if (random() < 0.5) bend = { x: point.x, y: nearest.y };
      else bend = { x: nearest.x, y: point.y };
      out = out.concat(makePath([nearest, bend, point], cfg, 'Blue-Noise Link ' + (out.length + 1), 'blue-noise'));
      visited.push(point);
    }
    return out;
  }

  function legacyPrimMaze(cfg) {
    var random = rng(cfg.seed), out = [], cols = clamp(Math.round(6 + cfg.count * 0.65), 8, 24), rows = clamp(Math.round(cols * cfg.height / cfg.width), 5, 16);
    var total = cols * rows, visited = Object.create(null), edges = [], adj = Object.create(null), frontier = [];
    function id(x, y) { return mod(y, rows) * cols + mod(x, cols); }
    function coord(v) { return { x: cfg.paddingRatioX + (((v % cols) + 0.5) / cols) * (1 - 2 * cfg.paddingRatioX), y: cfg.paddingRatioY + ((Math.floor(v / cols) + 0.5) / rows) * (1 - 2 * cfg.paddingRatioY) }; }
    function addFrontier(v) {
      var x = v % cols, y = Math.floor(v / cols), dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      dirs.forEach(function (d) {
        var nx = x + d[0], ny = y + d[1];
        if (cfg.mode !== 'seamless' && (nx < 0 || nx >= cols || ny < 0 || ny >= rows)) return;
        var to = id(nx, ny);
        if (!visited[to]) frontier.push({ a: v, b: to, dx: d[0], dy: d[1] });
      });
    }
    var start = Math.floor(random() * total);
    visited[start] = true; addFrontier(start);
    while (frontier.length) {
      var fi = Math.floor(random() * frontier.length), edge = frontier.splice(fi, 1)[0];
      if (visited[edge.b]) continue;
      visited[edge.b] = true; edges.push(edge); addFrontier(edge.b);
    }
    for (var i = 0; i < total; i++) adj[i] = [];
    edges.forEach(function (e, k) { adj[e.a].push({ edge: k, sign: 1 }); adj[e.b].push({ edge: k, sign: -1 }); });
    var used = Object.create(null);
    function edgeDelta(e, sign) { return { x: sign * e.dx * (1 - 2 * cfg.paddingRatioX) / cols, y: sign * e.dy * (1 - 2 * cfg.paddingRatioY) / rows }; }
    function trace(startNode, firstIncidence) {
      var pts = [coord(startNode)], node = startNode, inc = firstIncidence, guard = 0;
      while (inc && !used[inc.edge] && guard++ < total * 2) {
        used[inc.edge] = true;
        var e = edges[inc.edge], delta = edgeDelta(e, inc.sign), last = pts[pts.length - 1];
        var next = { x: last.x + delta.x, y: last.y + delta.y };
        pts.push(next);
        node = inc.sign === 1 ? e.b : e.a;
        if (adj[node].length !== 2) break;
        inc = adj[node][0].edge === inc.edge ? adj[node][1] : adj[node][0];
      }
      return pts;
    }
    for (var n = 0; n < total; n++) {
      if (adj[n].length === 2) continue;
      adj[n].forEach(function (inc) {
        if (!used[inc.edge]) out = out.concat(makePath(trace(n, inc), cfg, 'Prim Maze Route ' + (out.length + 1), 'prim-maze'));
      });
    }
    edges.forEach(function (e) {
      if (!used[edges.indexOf(e)]) out = out.concat(makePath([coord(e.a), { x: coord(e.a).x + e.dx / cols, y: coord(e.a).y + e.dy / rows }], cfg, 'Prim Maze Edge', 'prim-maze'));
    });
    return out;
  }

  function legacyEntropyQuilt(cfg) {
    var random = rng(cfg.seed), cols = clamp(Math.round(5 + cfg.count * 0.85), 8, 22), rows = clamp(Math.round(cols * cfg.height / cfg.width), 5, 15);
    var size = cols * rows, full = [];
    for (var m = 0; m < 16; m++) full.push(m);
    var domains = new Array(size), weights = [5,1.3,1.3,4,1.3,0.8,4,1.2,1.3,4,0.8,1.1,4,1.2,1.1,0.25];
    function cell(x, y) { return cfg.mode === 'seamless' ? mod(y, rows) * cols + mod(x, cols) : y * cols + x; }
    function inside(x, y) { return cfg.mode === 'seamless' || (x >= 0 && y >= 0 && x < cols && y < rows); }
    var dirs = [{ dx:0, dy:-1, bit:1, opposite:4 },{ dx:1, dy:0, bit:2, opposite:8 },{ dx:0, dy:1, bit:4, opposite:1 },{ dx:-1, dy:0, bit:8, opposite:2 }];
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      domains[cell(x, y)] = full.filter(function (mask) {
        if (cfg.mode === 'physical') {
          if (y === 0 && (mask & 1)) return false;
          if (x === cols - 1 && (mask & 2)) return false;
          if (y === rows - 1 && (mask & 4)) return false;
          if (x === 0 && (mask & 8)) return false;
        }
        return true;
      });
    }
    function weightedPick(options) {
      var sum = 0; options.forEach(function (v) { sum += weights[v]; });
      var t = random() * sum;
      for (var i = 0; i < options.length; i++) { t -= weights[options[i]]; if (t <= 0) return options[i]; }
      return options[options.length - 1];
    }
    function propagate(seedCell) {
      var queue = [seedCell], guard = 0;
      while (queue.length && guard++ < size * 30) {
        var current = queue.shift(), cx = current % cols, cy = Math.floor(current / cols);
        dirs.forEach(function (d) {
          var nx = cx + d.dx, ny = cy + d.dy;
          if (!inside(nx, ny)) return;
          var ni = cell(nx, ny), old = domains[ni], revised = old.filter(function (candidate) {
            return domains[current].some(function (source) { return !!(source & d.bit) === !!(candidate & d.opposite); });
          });
          if (revised.length !== old.length) { domains[ni] = revised; if (revised.length) queue.push(ni); }
        });
      }
      return domains.every(function (d) { return d.length > 0; });
    }
    var collapsed = 0, failed = false;
    while (collapsed < size) {
      var bestEntropy = Infinity, choices = [];
      for (var i = 0; i < size; i++) {
        var domain = domains[i];
        if (domain.length > 1 && domain.length < bestEntropy) { bestEntropy = domain.length; choices = [i]; }
        else if (domain.length > 1 && domain.length === bestEntropy) choices.push(i);
      }
      if (!choices.length) break;
      var pick = choices[Math.floor(random() * choices.length)], value = weightedPick(domains[pick]);
      domains[pick] = [value]; collapsed++;
      if (!propagate(pick)) { failed = true; break; }
    }
    if (failed || domains.some(function (d) { return !d.length; })) return legacyRoutedField(cfg);
    var out = [], seen = Object.create(null);
    for (var y2 = 0; y2 < rows; y2++) for (var x2 = 0; x2 < cols; x2++) {
      var at = cell(x2, y2), mask = domains[at][0], a = { x: cfg.paddingRatioX + ((x2 + 0.5) / cols) * (1 - 2 * cfg.paddingRatioX), y: cfg.paddingRatioY + ((y2 + 0.5) / rows) * (1 - 2 * cfg.paddingRatioY) };
      [{ bit:2, dx:1, dy:0 },{ bit:4, dx:0, dy:1 }].forEach(function (d) {
        if (!(mask & d.bit)) return;
        var nx = x2 + d.dx, ny = y2 + d.dy;
        if (cfg.mode !== 'seamless' && (nx >= cols || ny >= rows)) return;
        var key = at + ':' + d.bit;
        if (seen[key]) return;
        seen[key] = true;
        var b = { x: a.x + d.dx * (1 - 2 * cfg.paddingRatioX) / cols, y: a.y + d.dy * (1 - 2 * cfg.paddingRatioY) / rows };
        out = out.concat(makePath([a, b], cfg, 'Entropy Tile Link ' + (out.length + 1), 'entropy-quilt'));
      });
    }
    return out;
  }

  function densityRatio(cfg) { return clamp(cfg.density / 100, 0.01, 1); }
  function gridDimensions(cfg, minimum, maximum) {
    var ratio = densityRatio(cfg), cols = Math.round(minimum + ratio * (maximum - minimum));
    var rows = clamp(Math.round(cols * cfg.height / cfg.width), 4, maximum);
    return { cols: cols, rows: rows };
  }
  function latticePoint(x, y, cols, rows, cfg) {
    var padX = cfg.mode === 'physical' ? cfg.paddingRatioX : 0;
    var padY = cfg.mode === 'physical' ? cfg.paddingRatioY : 0;
    return {
      x: padX + (x / cols) * (1 - 2 * padX),
      y: padY + (y / rows) * (1 - 2 * padY)
    };
  }
  function edgePath(a, b, cfg, name, engineId) {
    return makePath([a, b], cfg, name, engineId);
  }
  function gridEdgesToPaths(edges, cols, rows, cfg, name, engineId) {
    var adjacency = new Array(cols * rows), used = Object.create(null), paths = [];
    for (var i = 0; i < adjacency.length; i++) adjacency[i] = [];
    function nodeId(x, y) { return cfg.mode === 'seamless' ? mod(y, rows) * cols + mod(x, cols) : y * cols + x; }
    edges.forEach(function (edge, index) {
      var a = nodeId(edge.x, edge.y), b = nodeId(edge.x + edge.dx, edge.y + edge.dy);
      edge.a = a; edge.b = b;
      adjacency[a].push({ edge: index, sign: 1 });
      adjacency[b].push({ edge: index, sign: -1 });
    });
    function coordinate(node) {
      return latticePoint(node % cols + 0.5, Math.floor(node / cols) + 0.5, cols, rows, cfg);
    }
    function trace(start, incidence) {
      var point = coordinate(start), points = [point], current = start, link = incidence, guard = 0;
      while (link && !used[link.edge] && guard++ <= edges.length) {
        var edge = edges[link.edge], direction = link.sign;
        used[link.edge] = true;
        point = {
          x: point.x + direction * edge.dx * (1 - 2 * (cfg.mode === 'physical' ? cfg.paddingRatioX : 0)) / cols,
          y: point.y + direction * edge.dy * (1 - 2 * (cfg.mode === 'physical' ? cfg.paddingRatioY : 0)) / rows
        };
        points.push(point);
        current = direction === 1 ? edge.b : edge.a;
        if (adjacency[current].length !== 2) break;
        link = adjacency[current][0].edge === link.edge ? adjacency[current][1] : adjacency[current][0];
      }
      points.startNode=start;points.endNode=current;return points;
    }
    function addPath(start, incidence) {
      var traced=trace(start,incidence),startLeaf=adjacency[traced.startNode].length===1,endLeaf=adjacency[traced.endNode].length===1;
      paths=paths.concat(restrictTerminals(makePath(traced,cfg,name+' '+(paths.length+1),engineId),startLeaf,endLeaf));
    }
    for (var node = 0; node < adjacency.length; node++) {
      if (adjacency[node].length === 2) continue;
      adjacency[node].forEach(function (incidence) {
        if (!used[incidence.edge]) addPath(node, incidence);
      });
    }
    edges.forEach(function (edge, index) {
      if (!used[index]) addPath(edge.a, adjacency[edge.a].filter(function (incidence) { return incidence.edge === index; })[0]);
    });
    return paths;
  }

  function blueNoise(cfg){var random=rng(cfg.seed),density=densityRatio(cfg),target=8+Math.round(density*88),samplingConfig=Object.assign({},cfg,{spacing:clamp(.19-density*.13,.055,.19)}),samples=poissonSamples(samplingConfig,random,target),visited=[],remaining=samples.slice(),edges=[],degree=Object.create(null),out=[];if(!remaining.length)return out;function nodeKey(p){return Math.round(p.x*1e6)+':'+Math.round(p.y*1e6);}visited.push(remaining.shift());while(remaining.length){var best=Infinity,bi=-1,nearest=null;remaining.forEach(function(point,index){visited.forEach(function(known){var dx=point.x-known.x,dy=point.y-known.y;if(cfg.mode==='seamless'){dx-=Math.round(dx);dy-=Math.round(dy);}var distance=dx*dx+dy*dy;if(cfg.edgeWeightRandomization){var weight=logicalEdgeWeight(cfg,'blue-noise',point,known);distance*=1+(weight-.5)*cfg.edgeWeightStrength*1.2;}if(distance<best){best=distance;bi=index;nearest=known;}});});var next=remaining.splice(bi,1)[0],end={x:nearest.x+(next.x-nearest.x),y:nearest.y+(next.y-nearest.y)};if(cfg.mode==='seamless'){end.x=nearest.x+((next.x-nearest.x)-Math.round(next.x-nearest.x));end.y=nearest.y+((next.y-nearest.y)-Math.round(next.y-nearest.y));}edges.push({a:nearest,b:next,paths:edgePath(nearest,end,cfg,'Blue-Noise Link '+(edges.length+1),'blue-noise')});degree[nodeKey(nearest)]=(degree[nodeKey(nearest)]||0)+1;degree[nodeKey(next)]=(degree[nodeKey(next)]||0)+1;visited.push(next);}edges.forEach(function(edge){var startLeaf=degree[nodeKey(edge.a)]===1,endLeaf=degree[nodeKey(edge.b)]===1;out=out.concat(restrictTerminals(edge.paths,startLeaf,endLeaf));});return out;}

  function primMaze(cfg) {
    var random = rng(cfg.seed), size = gridDimensions(cfg, 5, 21), cols = size.cols, rows = size.rows;
    var total = cols * rows, visited = Object.create(null), edges = [], frontier = [];
    function id(x, y) { return cfg.mode === 'seamless' ? mod(y, rows) * cols + mod(x, cols) : y * cols + x; }
    function addFrontier(node) {
      var x = node % cols, y = Math.floor(node / cols);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
        var nx = x + d[0], ny = y + d[1];
        if (cfg.mode !== 'seamless' && (nx < 0 || nx >= cols || ny < 0 || ny >= rows)) return;
        var next = id(nx, ny);
        if (!visited[next] && next !== node) frontier.push({ a: node, b: next, x: x, y: y, dx: d[0], dy: d[1] });
      });
    }
    var start = Math.floor(random() * total);
    visited[start] = true;
    addFrontier(start);
    while (frontier.length) {
      var index;if(cfg.edgeWeightRandomization){var totalWeight=0,weights=frontier.map(function(edge){var w=1+(logicalEdgeWeight(cfg,'prim-maze',latticePoint((edge.a%cols)+.5,Math.floor(edge.a/cols)+.5,cols,rows,cfg),latticePoint((edge.b%cols)+.5,Math.floor(edge.b/cols)+.5,cols,rows,cfg))-.5)*cfg.edgeWeightStrength*1.5;totalWeight+=Math.max(.05,w);return Math.max(.05,w);});var pick=random()*totalWeight;index=0;for(;index<weights.length-1;index++){pick-=weights[index];if(pick<=0)break;}}else index=Math.floor(random()*frontier.length);var edge = frontier.splice(index, 1)[0];
      if (visited[edge.b]) continue;
      visited[edge.b] = true;
      edges.push(edge);
      addFrontier(edge.b);
    }
    return gridEdgesToPaths(edges, cols, rows, cfg, 'Prim Maze Corridor', 'prim-maze');
  }

  function entropyQuilt(cfg) {
    var size = gridDimensions(cfg, 5, 19), cols = size.cols, rows = size.rows, count = cols * rows;
    var density = densityRatio(cfg), full = [];
    for (var mask = 0; mask < 16; mask++) full.push(mask);
    var dirs = [
      { dx: 0, dy: -1, bit: 1, opposite: 4 },
      { dx: 1, dy: 0, bit: 2, opposite: 8 },
      { dx: 0, dy: 1, bit: 4, opposite: 1 },
      { dx: -1, dy: 0, bit: 8, opposite: 2 }
    ];
    function cell(x, y) { return cfg.mode === 'seamless' ? mod(y, rows) * cols + mod(x, cols) : y * cols + x; }
    function inside(x, y) { return cfg.mode === 'seamless' || (x >= 0 && x < cols && y >= 0 && y < rows); }
    function solve(attempt) {
      var random = rng((cfg.seed + Math.imul(attempt, 0x9e3779b9)) >>> 0);
      var weights = full.map(function (value) {
        var exits = ((value & 1) ? 1 : 0) + ((value & 2) ? 1 : 0) + ((value & 4) ? 1 : 0) + ((value & 8) ? 1 : 0);
        if (!exits) return 1.8 - density * 0.9;
        return Math.pow(0.35 + density * 2.8, exits) * (exits === 2 ? 1.5 : 1);
      });
      var domains = new Array(count);
      for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
        domains[cell(x, y)] = full.filter(function (value) {
          if (cfg.mode !== 'physical') return true;
          return !(y === 0 && (value & 1) || x === cols - 1 && (value & 2) || y === rows - 1 && (value & 4) || x === 0 && (value & 8));
        });
      }
      function weightedPick(options,cellIndex) {
        var weighted=options.map(function(value){var factor=cfg.edgeWeightRandomization?1+(stableUnit(cfg.seed+'|entropy-quilt|cell:'+cellIndex+'|mask:'+value)-.5)*cfg.edgeWeightStrength*1.5:1;return weights[value]*Math.max(.05,factor);}),total=weighted.reduce(function(a,b){return a+b;},0);
        var choice = random() * total;
        for (var i = 0; i < options.length; i++) {
          choice -= weighted[i];
          if (choice <= 0) return options[i];
        }
        return options[options.length - 1];
      }
      function propagate(queue) {
        var cursor = 0;
        while (cursor < queue.length) {
          var current = queue[cursor++], cx = current % cols, cy = Math.floor(current / cols);
          for (var di = 0; di < dirs.length; di++) {
            var dir = dirs[di], nx = cx + dir.dx, ny = cy + dir.dy;
            if (!inside(nx, ny)) continue;
            var neighbor = cell(nx, ny), oldDomain = domains[neighbor];
            var revised = oldDomain.filter(function (candidate) {
              return domains[current].some(function (source) {
                return !!(source & dir.bit) === !!(candidate & dir.opposite);
              });
            });
            if (!revised.length) return false;
            if (revised.length !== oldDomain.length) {
              domains[neighbor] = revised;
              queue.push(neighbor);
            }
          }
        }
        return true;
      }
      var collapsed = 0;
      while (collapsed < count) {
        var minimum = Infinity, choices = [];
        for (var index = 0; index < count; index++) {
          var domain = domains[index];
          if (domain.length > 1 && domain.length < minimum) { minimum = domain.length; choices = [index]; }
          else if (domain.length > 1 && domain.length === minimum) choices.push(index);
        }
        if (!choices.length) break;
        var selected = choices[Math.floor(random() * choices.length)];
        domains[selected] = [weightedPick(domains[selected],selected)];
        collapsed++;
        if (!propagate([selected])) return null;
      }
      return domains.some(function (domain) { return domain.length !== 1; }) ? null : domains;
    }
    var domains = null;
    for (var attempt = 0; attempt < 32 && !domains; attempt++) domains = solve(attempt);
    if (!domains) throw new Error('Entropy Quilt could not resolve a consistent tile layout for this seed.');
    var edges = [];
    for (var row = 0; row < rows; row++) for (var col = 0; col < cols; col++) {
      var tile = domains[cell(col, row)][0];
      if (tile & 2 && (cfg.mode === 'seamless' || col < cols - 1)) edges.push({ x: col, y: row, dx: 1, dy: 0 });
      if (tile & 4 && (cfg.mode === 'seamless' || row < rows - 1)) edges.push({ x: col, y: row, dx: 0, dy: 1 });
    }
    return gridEdgesToPaths(edges, cols, rows, cfg, 'Entropy Port Link', 'entropy-quilt');
  }

  function circumcircle(a, b, c) {
    var d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-12) return null;
    var aa = a.x * a.x + a.y * a.y, bb = b.x * b.x + b.y * b.y, cc = c.x * c.x + c.y * c.y;
    var x = (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d;
    var y = (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d;
    return { x: x, y: y, r2: (x - a.x) * (x - a.x) + (y - a.y) * (y - a.y) };
  }
  function delaunayEdges(points) {
    if (points.length < 3) return [];
    var all = points.slice(), count = all.length;
    all.push({ x: -8, y: -4 }, { x: 8, y: -4 }, { x: 0, y: 8 });
    var triangles = [{ a: count, b: count + 1, c: count + 2 }];
    for (var pi = 0; pi < count; pi++) {
      var point = all[pi], bad = [], boundary = Object.create(null);
      triangles.forEach(function (triangle, index) {
        var circle = circumcircle(all[triangle.a], all[triangle.b], all[triangle.c]);
        if (circle && (point.x - circle.x) * (point.x - circle.x) + (point.y - circle.y) * (point.y - circle.y) <= circle.r2 + 1e-10) bad.push(index);
      });
      bad.forEach(function (index) {
        var triangle = triangles[index];
        [[triangle.a, triangle.b], [triangle.b, triangle.c], [triangle.c, triangle.a]].forEach(function (edge) {
          var key = Math.min(edge[0], edge[1]) + ':' + Math.max(edge[0], edge[1]);
          if (boundary[key]) boundary[key].count++;
          else boundary[key] = { a: edge[0], b: edge[1], count: 1 };
        });
      });
      triangles = triangles.filter(function (_, index) { return bad.indexOf(index) < 0; });
      Object.keys(boundary).forEach(function (key) {
        var edge = boundary[key];
        if (edge.count === 1) triangles.push({ a: edge.a, b: edge.b, c: pi });
      });
    }
    var seen = Object.create(null), result = [];
    triangles.forEach(function (triangle) {
      if (triangle.a >= count || triangle.b >= count || triangle.c >= count) return;
      [[triangle.a, triangle.b], [triangle.b, triangle.c], [triangle.c, triangle.a]].forEach(function (edge) {
        var lo = Math.min(edge[0], edge[1]), hi = Math.max(edge[0], edge[1]), key = lo + ':' + hi;
        if (!seen[key]) { seen[key] = true; result.push({ a: points[lo], b: points[hi] }); }
      });
    });
    return result;
  }
  function voronoiCircuit(cfg){var random=rng(cfg.seed),ratio=densityRatio(cfg),sites=[],siteCount=8+Math.round(ratio*42);for(var i=0;i<siteCount;i++){var point={x:random(),y:random()};if(cfg.mode==='seamless'){for(var oy=-1;oy<=1;oy++)for(var ox=-1;ox<=1;ox++)sites.push({x:point.x+ox,y:point.y+oy});}else{point.x=cfg.paddingRatioX+point.x*(1-2*cfg.paddingRatioX);point.y=cfg.paddingRatioY+point.y*(1-2*cfg.paddingRatioY);sites.push(point);}}var edges=delaunayEdges(sites),eligible=[],used=Object.create(null),degree=Object.create(null),paths=[];function nodeKey(p){return (cfg.mode==='seamless'?Math.round(mod(p.x,1)*1e6):Math.round(p.x*1e6))+':'+(cfg.mode==='seamless'?Math.round(mod(p.y,1)*1e6):Math.round(p.y*1e6));}edges.forEach(function(edge,index){var mx=(edge.a.x+edge.b.x)/2,my=(edge.a.y+edge.b.y)/2;if(cfg.mode==='seamless'&&(mx<0||mx>1||my<0||my>1))return;var key=[edge.a.x,edge.a.y,edge.b.x,edge.b.y].map(function(v){return Math.round(v*1e6);}).join(':');if(used[key])return;used[key]=true;eligible.push({edge:edge,index:index});degree[nodeKey(edge.a)]=(degree[nodeKey(edge.a)]||0)+1;degree[nodeKey(edge.b)]=(degree[nodeKey(edge.b)]||0)+1;});eligible.forEach(function(item){var edge=item.edge,made=edgePath(edge.a,edge.b,cfg,'Voronoi Dual Route '+(item.index+1),'voronoi-circuit');paths=paths.concat(restrictTerminals(made,degree[nodeKey(edge.a)]===1,degree[nodeKey(edge.b)]===1));});return paths;}

  function hilbertPoint(distance, order) {
    var size = 1 << order, x = 0, y = 0, t = distance;
    for (var scale = 1; scale < size; scale *= 2) {
      var rx = 1 & (t >> 1), ry = 1 & (t ^ rx);
      if (!ry) {
        if (rx) { x = scale - 1 - x; y = scale - 1 - y; }
        var swap = x; x = y; y = swap;
      }
      x += scale * rx;
      y += scale * ry;
      t >>= 2;
    }
    return { x: (x + 0.5) / size, y: (y + 0.5) / size };
  }
  function hilbertCascade(cfg) {
    var order = 2 + Math.floor((cfg.density - 1) / 25), size = 1 << order, points = [];
    for (var distance = 0; distance < size * size; distance++) points.push(hilbertPoint(distance, order));
    return makePath(points, cfg, 'Hilbert Trace Cascade - order ' + order, 'hilbert-cascade');
  }

  function wilsonCircuit(cfg) {
    var random = rng(cfg.seed), size = gridDimensions(cfg, 4, 16), cols = size.cols, rows = size.rows;
    var total = cols * rows, tree = Object.create(null), edges = [], start = Math.floor(random() * total);
    tree[start] = true;
    function id(x, y) { return cfg.mode === 'seamless' ? mod(y, rows) * cols + mod(x, cols) : y * cols + x; }
    function neighbors(node) {
      var x = node % cols, y = Math.floor(node / cols), list = [];
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
        var nx = x + d[0], ny = y + d[1];
        if (cfg.mode !== 'seamless' && (nx < 0 || nx >= cols || ny < 0 || ny >= rows)) return;
        var next = id(nx, ny);
        if (next !== node) list.push({ id: next, x: x, y: y, dx: d[0], dy: d[1] });
      });
      return list;
    }
    var order = [];
    for (var node = 0; node < total; node++) if (!tree[node]) order.push(node);
    order = shuffle(order, random);
    for (var oi = 0; oi < order.length; oi++) {
      var origin = order[oi];
      if (tree[origin]) continue;
      var walk = [origin], positions = Object.create(null), current = origin, guard = 0;
      positions[current] = 0;
      while (!tree[current] && guard++ < total * 80) {
        var choices = neighbors(current);
        if (!choices.length) break;
        var step = choices[Math.floor(random() * choices.length)], next = step.id;
        if (positions[next] !== undefined) {
          walk = walk.slice(0, positions[next] + 1);
          positions = Object.create(null);
          walk.forEach(function (item, index) { positions[item] = index; });
        } else {
          walk.push(next);
          positions[next] = walk.length - 1;
        }
        current = next;
      }
      if (!tree[current]) continue;
      for (var wi = 0; wi < walk.length - 1; wi++) {
        var a = walk[wi], b = walk[wi + 1], ax = a % cols, ay = Math.floor(a / cols);
        var dx = b % cols - ax, dy = Math.floor(b / cols) - ay;
        if (cfg.mode === 'seamless') {
          if (dx > 1) dx = -1; else if (dx < -1) dx = 1;
          if (dy > 1) dy = -1; else if (dy < -1) dy = 1;
        }
        edges.push({ x: ax, y: ay, dx: dx, dy: dy });
        tree[a] = true;
      }
      walk.forEach(function (item) { tree[item] = true; });
    }
    return gridEdgesToPaths(edges, cols, rows, cfg, 'Wilson Loop Route', 'wilson-circuit');
  }

  function aStarRoute(start, goal, cols, rows, blocked, occupied, cfg) {
    var total = cols * rows, startId = start.y * cols + start.x, goalId = goal.y * cols + goal.x;
    var open = [startId], inOpen = Object.create(null), came = Object.create(null), g = Object.create(null), f = Object.create(null), closed = Object.create(null);
    function heuristic(id) {
      var x = id % cols, y = Math.floor(id / cols), dx = Math.abs(x - goal.x), dy = Math.abs(y - goal.y);
      if (cfg.mode === 'seamless') { dx = Math.min(dx, cols - dx); dy = Math.min(dy, rows - dy); }
      return dx + dy;
    }
    g[startId] = 0; f[startId] = heuristic(startId); inOpen[startId] = true;
    while (open.length) {
      open.sort(function (a, b) { return f[a] - f[b]; });
      var current = open.shift(); delete inOpen[current];
      if (current === goalId) {
        var path = [current];
        while (came[path[0]] !== undefined) path.unshift(came[path[0]]);
        return path;
      }
      closed[current] = true;
      var x = current % cols, y = Math.floor(current / cols);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
        var nx = x + d[0], ny = y + d[1];
        if (cfg.mode === 'seamless') { nx = mod(nx, cols); ny = mod(ny, rows); }
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return;
        var next = ny * cols + nx;
        if (blocked[next] && next !== goalId || closed[next]) return;
        var tentative = g[current] + 1 + (occupied[next] ? 4 : 0);
        if (g[next] === undefined || tentative < g[next]) {
          came[next] = current; g[next] = tentative; f[next] = tentative + heuristic(next);
          if (!inOpen[next]) { open.push(next); inOpen[next] = true; }
        }
      });
    }
    return [];
  }
  function astarWaypoint(cfg) {
    var random = rng(cfg.seed), size = gridDimensions(cfg, 8, 24), cols = size.cols, rows = size.rows;
    var total = cols * rows, blocked = Object.create(null), occupied = Object.create(null), routes = [];
    for (var i = 0; i < total; i++) blocked[i] = random() < 0.12;
    function boundaryPoint(side) {
      if (side === 0) return { x: Math.floor(random() * cols), y: 0 };
      if (side === 1) return { x: cols - 1, y: Math.floor(random() * rows) };
      if (side === 2) return { x: Math.floor(random() * cols), y: rows - 1 };
      return { x: 0, y: Math.floor(random() * rows) };
    }
    var routeCount = 1 + Math.floor(densityRatio(cfg) * 7);
    for (var route = 0; route < routeCount; route++) {
      var side = Math.floor(random() * 4), start = boundaryPoint(side), goal = boundaryPoint((side + 2) % 4);
      var path = aStarRoute(start, goal, cols, rows, blocked, occupied, cfg);
      if (!path.length) path = aStarRoute(start, goal, cols, rows, Object.create(null), occupied, cfg);
      if (path.length < 2) continue;
      var points = path.map(function (cell, index) {
        var x = cell % cols, y = Math.floor(cell / cols);
        if (cfg.mode === 'seamless' && index) {
          var dx = x - (path[index - 1] % cols), dy = y - Math.floor(path[index - 1] / cols);
          if (dx > 1) x -= cols; else if (dx < -1) x += cols;
          if (dy > 1) y -= rows; else if (dy < -1) y += rows;
          return latticePoint(x + 0.5, y + 0.5, cols, rows, cfg);
        }
        return latticePoint(x + 0.5, y + 0.5, cols, rows, cfg);
      });
      path.forEach(function (cell) { occupied[cell] = true; blocked[cell] = false; });
      routes = routes.concat(makePath(points, cfg, 'A-Star Waypoint ' + (route + 1), 'astar-waypoint'));
    }
    return routes;
  }

  function resonantWeave(cfg) {
    var random = rng(cfg.seed), density = densityRatio(cfg);
    var lanes = 2 + Math.floor(density * 17), pointsPerLane = 36, out = [];
    for (var lane = 0; lane < lanes; lane++) {
      var phase = random() * Math.PI * 2, cycles = 1 + Math.floor(random() * (2 + density * 5));
      var amplitude = Math.min(0.025, 0.006 + density * 0.014), points = [];
      for (var i = 0; i <= pointsPerLane; i++) {
        var x = i / pointsPerLane, baseY = (lane + 1) / (lanes + 1);
        var y = baseY + Math.sin(x * Math.PI * 2 * cycles + phase) * amplitude;
        points.push({ x: x, y: y });
      }
      out = out.concat(makePath(points, cfg, 'Resonant Weave Lane ' + (lane + 1), 'resonant-weave'));
    }
    return out;
  }

  function stitchSegments(segments, cfg, name, engineId) {
    var adjacency = Object.create(null), vertices = Object.create(null), edgeVertices = [], used = Object.create(null), paths = [];
    function key(point) { return Math.round(point.x * 1e7) + ':' + Math.round(point.y * 1e7); }
    segments.forEach(function (segment, index) {
      var a = key(segment.a), b = key(segment.b);
      vertices[a] = segment.a; vertices[b] = segment.b;
      edgeVertices[index] = [a, b];
      (adjacency[a] || (adjacency[a] = [])).push({ index: index, other: b });
      (adjacency[b] || (adjacency[b] = [])).push({ index: index, other: a });
    });
    function trace(start, firstEdge) {
      var points = [vertices[start]], at = start, edge = firstEdge, guard = 0;
      while (edge && !used[edge.index] && guard++ < segments.length + 2) {
        used[edge.index] = true;
        at = edge.other;
        points.push(vertices[at]);
        var nextEdges = adjacency[at] || [];
        edge = nextEdges.length === 2 ? nextEdges.filter(function (candidate) { return !used[candidate.index]; })[0] : null;
      }
      points.startVertex=start;points.endVertex=at;return points;
    }
    function addStitched(start,edge){var traced=trace(start,edge),startLeaf=(adjacency[traced.startVertex]||[]).length===1,endLeaf=(adjacency[traced.endVertex]||[]).length===1;paths=paths.concat(restrictTerminals(makePath(traced,cfg,name+' '+(paths.length+1),engineId),startLeaf,endLeaf));}
    Object.keys(adjacency).forEach(function (vertex) {
      if (adjacency[vertex].length === 2) return;
      adjacency[vertex].forEach(function (edge) {
        if (!used[edge.index]) addStitched(vertex,edge);
      });
    });
    segments.forEach(function (_, index) {
      if (!used[index]) {
        var first = edgeVertices[index][0];
        addStitched(first,adjacency[first].filter(function (edge) { return edge.index === index; })[0]);
      }
    });
    return paths;
  }
  function isolineField(cfg) {
    var random = rng(cfg.seed), cols = 48, rows = Math.max(32, Math.round(cols * cfg.height / cfg.width));
    var phases = [random() * Math.PI * 2, random() * Math.PI * 2, random() * Math.PI * 2];
    function randomSeedFrom(value) { var r = rng(value); return r(); }
    var ax = 2 + Math.floor(randomSeedFrom(cfg.seed) * 3), ay = 2 + Math.floor(randomSeedFrom(cfg.seed + 7) * 3);
    function field(x, y) {
      return Math.sin(2 * Math.PI * ax * x + phases[0]) + Math.cos(2 * Math.PI * ay * y + phases[1]) + 0.4 * Math.sin(2 * Math.PI * (x + y) + phases[2]);
    }
    var values = [];
    for (var y = 0; y <= rows; y++) for (var x = 0; x <= cols; x++) values.push(field(x / cols, y / rows));
    var density = densityRatio(cfg), levels = 2 + Math.floor(density * 10), segments = [];
    for (var levelIndex = 0; levelIndex < levels; levelIndex++) {
      var level = -1.7 + 3.4 * (levelIndex + 0.5) / levels;
      for (var cy = 0; cy < rows; cy++) for (var cx = 0; cx < cols; cx++) {
        var corners = [
          { x: cx / cols, y: cy / rows, v: values[cy * (cols + 1) + cx] },
          { x: (cx + 1) / cols, y: cy / rows, v: values[cy * (cols + 1) + cx + 1] },
          { x: (cx + 1) / cols, y: (cy + 1) / rows, v: values[(cy + 1) * (cols + 1) + cx + 1] },
          { x: cx / cols, y: (cy + 1) / rows, v: values[(cy + 1) * (cols + 1) + cx] }
        ];
        var crossings = [];
        for (var side = 0; side < 4; side++) {
          var a = corners[side], b = corners[(side + 1) % 4];
          if ((a.v < level) === (b.v < level)) continue;
          var t = (level - a.v) / (b.v - a.v);
          crossings.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
        if (crossings.length >= 2) {
          for (var pair = 0; pair + 1 < crossings.length; pair += 2) segments.push({ a: crossings[pair], b: crossings[pair + 1] });
        }
      }
    }
    return stitchSegments(segments, cfg, 'Isoline Route', 'isoline-field');
  }

  function pathDistance(a, b) {
    var best = Infinity;
    for (var i = 0; i < a.points.length; i++) {
      for (var j = 0; j < b.points.length; j++) {
        var dx = a.points[i].x - b.points[j].x, dy = a.points[i].y - b.points[j].y;
        best = Math.min(best, Math.hypot(dx, dy));
      }
    }
    return best;
  }
  function pathsTooClose(a,b,gap){
    if(pathDistance(a,b)<gap){var shared=a.points.some(function(p){return b.points.some(function(q){return Math.hypot(p.x-q.x,p.y-q.y)<1e-5;});});if(!shared)return true;}
    for(var i=1;i<a.points.length;i++)for(var j=1;j<b.points.length;j++){var p=a.points[i-1],q=a.points[i],r=b.points[j-1],s=b.points[j];var cross=function(u,v,w){return (v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);};if(cross(p,q,r)*cross(p,q,s)<-1e-12&&cross(r,s,p)*cross(r,s,q)<-1e-12)return true;}return false;
  }
  function nexusHybrid(cfg){var ids=['blue-noise','prim-maze','entropy-quilt','voronoi-circuit','hilbert-cascade','wilson-circuit','astar-waypoint','resonant-weave','isoline-field'],all=[],contributors=ids.slice();ids.forEach(function(id,index){var offset=(index%3-1)*7,sub=Object.assign({},cfg,{seed:(cfg.seed+Math.imul(index+1,0x45d9f3b))>>>0,density:clamp(cfg.density+offset,1,100),count:clamp(Math.round(cfg.count*1.35),2,80)});generateEngine(id,sub).forEach(function(path){path.hybridSource=id;path.name=id+' · '+path.name;all.push(path);});});var chosen=[],limit=clamp(Math.round(12+cfg.density*.9),12,100),minGap=Math.max(.002,cfg.spacing*.045);ids.forEach(function(id){var options=all.filter(function(path){return path.hybridSource===id;}).sort(function(a,b){return polylineLength(b.points)-polylineLength(a.points);});if(options.length){var candidate=options.find(function(path){return !chosen.some(function(existing){return pathsTooClose(path,existing,minGap);});})||options[0];if(candidate)chosen.push(candidate);}});all.sort(function(a,b){return polylineLength(b.points)-polylineLength(a.points);});all.forEach(function(candidate){if(chosen.length>=limit||chosen.indexOf(candidate)>=0)return;if(!chosen.some(function(existing){return pathsTooClose(candidate,existing,minGap);}))chosen.push(candidate);});chosen.forEach(function(path){path.engineId='nexus-hybrid';});chosen.contributors=contributors;return chosen;}

  function generateBase(id, cfg) {
    if (id === 'uniform-matrix') return legacyUniformMatrix(cfg);
    if (id === 'routed-field') return legacyRoutedField(cfg);
    if (id === 'toroidal-drift') return walkEngine(cfg, 'toroidal-drift');
    if (id === 'chrome-conduit') return walkEngine(cfg, 'chrome-conduit');
    if (id === 'blue-noise') return legacyBlueNoise(cfg);
    if (id === 'prim-maze') return legacyPrimMaze(cfg);
    if (id === 'entropy-quilt') return legacyEntropyQuilt(cfg);
    return legacyRoutedField(cfg);
  }
  function generateEngine(id, cfg) {
    if (id === 'blue-noise') return blueNoise(cfg);
    if (id === 'prim-maze') return primMaze(cfg);
    if (id === 'entropy-quilt') return entropyQuilt(cfg);
    if (id === 'voronoi-circuit') return voronoiCircuit(cfg);
    if (id === 'hilbert-cascade') return hilbertCascade(cfg);
    if (id === 'wilson-circuit') return wilsonCircuit(cfg);
    if (id === 'astar-waypoint') return astarWaypoint(cfg);
    if (id === 'resonant-weave') return resonantWeave(cfg);
    if (id === 'isoline-field') return isolineField(cfg);
    if (id === 'nexus-hybrid') return nexusHybrid(cfg);
    return blueNoise(cfg);
  }
  function densityMetrics(id,cfg,paths){var ratio=densityRatio(cfg);if(id==='blue-noise')return {sampleTarget:8+Math.round(ratio*88),samplingRadius:clamp(.19-ratio*.13,.055,.19)};if(id==='prim-maze'){var p=gridDimensions(cfg,5,21);return {gridColumns:p.cols,gridRows:p.rows,gridCells:p.cols*p.rows};}if(id==='entropy-quilt'){var q=gridDimensions(cfg,5,19);return {gridColumns:q.cols,gridRows:q.rows,gridCells:q.cols*q.rows,connectedRouteCount:paths.length};}if(id==='nexus-hybrid')return {densityTier:cfg.density,targetPathCount:clamp(Math.round(12+cfg.density*.9),12,100),contributors:9};return {densityTier:cfg.density,pathCount:paths.length};}
  function generate(engineId, input) {var cfg=normalizeConfig(input),id=ENGINE_LIST.some(function(e){return e.id===engineId;})?engineId:'blue-noise',paths=generateEngine(id,cfg);return {engineId:id,engineName:ENGINE_LIST.filter(function(e){return e.id===id;})[0].name,seed:cfg.seed,paths:paths,contributors:paths.contributors||[id],metrics:densityMetrics(id,cfg,paths)};}
  function describe(id) {
    for (var i = 0; i < ENGINE_LIST.length; i++) if (ENGINE_LIST[i].id === id) return ENGINE_LIST[i];
    return ENGINE_LIST[0];
  }
  root.StudioProceduralEngines = { list: function () { return ENGINE_LIST.slice(); }, describe: describe, generate: generate };
})(typeof globalThis !== 'undefined' ? globalThis : this);
