/* Sci-Fi Designer Studio — deterministic procedural bus engines.
 * Pure geometry: no DOM, Canvas, fetch, or editor state mutation.
 * Output paths use normalized 0..1 coordinates and the editor's path schema.
 */
(function (root) {
  'use strict';

  var ENGINE_LIST = [
    { id: 'signal-lanes', name: 'Signal Lanes', group: 'Original', description: 'The current seeded lane-and-jitter generator, retained as a baseline.' },
    { id: 'uniform-matrix', name: 'Uniform Matrix', group: 'Recovered', description: 'Recovered regular horizontal and vertical field generator with deterministic lane selection.' },
    { id: 'routed-field', name: 'Routed Field', group: 'Recovered', description: 'Grid-routed 8-direction channels with occupancy, explicit branches and wrap splitting.' },
    { id: 'toroidal-drift', name: 'Toroidal Drift', group: 'Recovered', description: 'Seeded random-walk traces with explicit edge continuation and branch opportunities.' },
    { id: 'chrome-conduit', name: 'Chrome Conduit', group: 'Recovered', description: '45°/90° conduit walks inspired by the former texture-mode trace generator; geometry only.' },
    { id: 'blue-noise', name: 'Blue-Noise Mesh', group: 'Research', description: 'Poisson-disk point spacing followed by a restrained nearest-neighbour route network.' },
    { id: 'prim-maze', name: 'Prim Maze Circuit', group: 'Research', description: 'Randomized Prim spanning-tree corridors traced as a connected circuit-like network.' },
    { id: 'entropy-quilt', name: 'Entropy Quilt', group: 'Research', description: 'Wave Function Collapse with matching directional ports between neighbouring cells.' },
    { id: 'nexus-hybrid', name: 'Nexus Hybrid', group: 'Hybrid', description: 'A controlled composition of all seven base generators, filtered to reduce visual crowding.' }
  ];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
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
  function makePath(points, cfg, name, engineId) {
    var runs = wrapOrBound(points, cfg), out = [];
    runs.forEach(function (run) {
      var clean = cleanPoints(run, cfg);
      if (clean) out.push({ points: clean, name: name, engineId: engineId });
    });
    return out;
  }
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
      irregularity: clamp(Number(c.irregularity) || 48, 0, 100)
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

  function signalLanes(cfg) {
    var random = rng(cfg.seed), out = [], padX = cfg.paddingRatioX, padY = cfg.paddingRatioY;
    var top = padY, bottom = 1 - padY, left = padX, right = 1 - padX;
    for (var i = 0; i < cfg.count; i++) {
      var y = top + (i + 1) / (cfg.count + 1) * (bottom - top);
      var amp = (bottom - top) / (cfg.count + 1) * (0.12 + cfg.irregularity / 250);
      var pts = [{ x: left, y: y }];
      var steps = 4 + Math.floor(random() * 4);
      for (var j = 1; j < steps; j++) {
        pts.push({ x: left + (right - left) * j / steps, y: clamp(y + (random() - 0.5) * amp, top, bottom) });
      }
      pts.push({ x: right, y: y });
      out = out.concat(makePath(pts, cfg, 'Signal Lane ' + (i + 1), 'signal-lanes'));
    }
    return out;
  }

  function uniformMatrix(cfg) {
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
  function routedField(cfg) {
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
  function blueNoise(cfg) {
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

  function primMaze(cfg) {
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

  function entropyQuilt(cfg) {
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
    if (failed || domains.some(function (d) { return !d.length; })) return signalLanes(cfg);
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
  function nexusHybrid(cfg) {
    var ids = ['signal-lanes','uniform-matrix','routed-field','toroidal-drift','chrome-conduit','blue-noise','prim-maze','entropy-quilt'];
    var all = [], contributors = [];
    ids.forEach(function (id, index) {
      var sub = Object.assign({}, cfg, { count: Math.max(2, Math.ceil(cfg.count / 3)), seed: (cfg.seed + (index + 1) * 7919) >>> 0, companions: Math.min(1, cfg.companions) });
      var made = generateBase(id, sub);
      contributors.push(id);
      made.forEach(function (p) { p.hybridSource = id; all.push(p); });
    });
    var chosen = [], minGap = Math.max(0.004, cfg.spacing * 0.12);
    ids.forEach(function (id) {
      var candidate = all.find(function (p) { return p.hybridSource === id && p.points.length >= 2; });
      if (candidate) chosen.push(candidate);
    });
    all.sort(function (a, b) {
      var scoreA = polylineLength(a.points) + (a.points.length - 2) * 0.012;
      var scoreB = polylineLength(b.points) + (b.points.length - 2) * 0.012;
      return scoreB - scoreA;
    });
    all.forEach(function (candidate) {
      if (chosen.indexOf(candidate) >= 0 || chosen.length >= cfg.count * 5) return;
      var tooClose = chosen.some(function (p) { return pathDistance(candidate, p) < minGap; });
      if (!tooClose) chosen.push(candidate);
    });
    chosen.forEach(function (p) { delete p.hybridSource; });
    chosen.contributors = contributors;
    return chosen;
  }

  function generateBase(id, cfg) {
    if (id === 'signal-lanes') return signalLanes(cfg);
    if (id === 'uniform-matrix') return uniformMatrix(cfg);
    if (id === 'routed-field') return routedField(cfg);
    if (id === 'toroidal-drift') return walkEngine(cfg, 'toroidal-drift');
    if (id === 'chrome-conduit') return walkEngine(cfg, 'chrome-conduit');
    if (id === 'blue-noise') return blueNoise(cfg);
    if (id === 'prim-maze') return primMaze(cfg);
    if (id === 'entropy-quilt') return entropyQuilt(cfg);
    return signalLanes(cfg);
  }
  function generate(engineId, input) {
    var cfg = normalizeConfig(input), id = ENGINE_LIST.some(function (e) { return e.id === engineId; }) ? engineId : 'signal-lanes';
    var paths = id === 'nexus-hybrid' ? nexusHybrid(cfg) : generateBase(id, cfg);
    return { engineId: id, engineName: ENGINE_LIST.filter(function (e) { return e.id === id; })[0].name, seed: cfg.seed, paths: paths, contributors: paths.contributors || [id] };
  }
  function describe(id) {
    for (var i = 0; i < ENGINE_LIST.length; i++) if (ENGINE_LIST[i].id === id) return ENGINE_LIST[i];
    return ENGINE_LIST[0];
  }
  root.StudioProceduralEngines = { list: function () { return ENGINE_LIST.slice(); }, describe: describe, generate: generate };
})(typeof globalThis !== 'undefined' ? globalThis : this);
