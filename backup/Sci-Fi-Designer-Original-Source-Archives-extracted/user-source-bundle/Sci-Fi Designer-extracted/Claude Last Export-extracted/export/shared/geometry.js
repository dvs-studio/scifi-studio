(function (root) {
  "use strict";

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function rng() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function wrap(v, n) {
    if (n <= 0) return 0;
    return ((v % n) + n) % n;
  }

  function toroidalDist(ax, ay, bx, by, w, h, seamless) {
    let dx = Math.abs(ax - bx);
    let dy = Math.abs(ay - by);
    if (seamless) {
      if (w > 0) dx = Math.min(dx, w - dx);
      if (h > 0) dy = Math.min(dy, h - dy);
    }
    return Math.hypot(dx, dy);
  }

  function overlaps(x, y, r, placed, w, h, seamless) {
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (toroidalDist(x, y, p.x, p.y, w, h, seamless) < r + p.r) return true;
    }
    return false;
  }

  function cross(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  function segmentsIntersect(a, b, c, d) {
    const c1 = cross(a, b, c);
    const c2 = cross(a, b, d);
    const c3 = cross(c, d, a);
    const c4 = cross(c, d, b);
    return ((c1 > 0 && c2 < 0) || (c1 < 0 && c2 > 0)) && ((c3 > 0 && c4 < 0) || (c3 < 0 && c4 > 0));
  }

  function blockedByCut(origin, x, y, cuts, w, h, seamless) {
    if (!cuts || !cuts.length) return false;
    const shifts = seamless
      ? [
          [0, 0],
          [w, 0],
          [-w, 0],
          [0, h],
          [0, -h],
          [w, h],
          [-w, -h],
          [w, -h],
          [-w, h],
        ]
      : [[0, 0]];
    for (let s = 0; s < shifts.length; s++) {
      const b = { x: x + shifts[s][0], y: y + shifts[s][1] };
      for (let i = 0; i < cuts.length; i++) {
        if (segmentsIntersect(origin, b, cuts[i].a, cuts[i].b)) return true;
      }
    }
    return false;
  }

  function pointInShape(x, y, hole) {
    const dx = x - hole.x;
    const dy = y - hole.y;
    const s = hole.size / 2;
    if (!(s > 0)) return false;
    switch (hole.shape) {
      case "square":
        return Math.abs(dx) <= s && Math.abs(dy) <= s;
      case "roundrect": {
        const r = Math.min(s * 0.4, s);
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (ax > s || ay > s) return false;
        const ix = s - r;
        const iy = s - r;
        if (ax <= ix || ay <= iy) return true;
        const cx = ax - ix;
        const cy = ay - iy;
        return cx * cx + cy * cy <= r * r;
      }
      case "hex": {
        const px = Math.abs(dx);
        const py = Math.abs(dy);
        const h = s * Math.sqrt(3) / 2;
        if (py > h || px > s) return false;
        return h * (s - px) >= py * (s * 0.5);
      }
      case "triangle": {
        const v0 = { x: 0, y: -s };
        const v1 = { x: -s * 0.866, y: s * 0.5 };
        const v2 = { x: s * 0.866, y: s * 0.5 };
        const p = { x: dx, y: dy };
        function sign(a, b, c) {
          return (a.x - c.x) * (b.y - c.y) - (b.x - c.x) * (a.y - c.y);
        }
        const b1 = sign(p, v0, v1) < 0;
        const b2 = sign(p, v1, v2) < 0;
        const b3 = sign(p, v2, v0) < 0;
        return b1 === b2 && b2 === b3;
      }
      case "circle":
      default:
        return dx * dx + dy * dy <= s * s;
    }
  }

  function shapeFullyInside(hole, insideFn, samples) {
    const n = samples || 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = hole.size / 2;
      let x = hole.x + Math.cos(a) * s;
      let y = hole.y + Math.sin(a) * s;
      if (hole.shape === "square" || hole.shape === "roundrect") {
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const m = Math.max(Math.abs(c), Math.abs(sn)) || 1;
        x = hole.x + (c / m) * s;
        y = hole.y + (sn / m) * s;
      }
      if (!insideFn(x, y)) return false;
    }
    return insideFn(hole.x, hole.y);
  }

  function samplePlacements(opts) {
    const rng = opts.rng || Math.random;
    const placed = (opts.occupied || []).slice();
    const made = [];
    const count = opts.count | 0;
    const tries = Math.max(count * 80, 80);
    const flock = opts.flock;
    for (let t = 0; t < tries && made.length < count; t++) {
      let x;
      let y;
      if (flock && flock.enabled) {
        const ang = rng() * Math.PI * 2;
        const fall = Math.max(0.15, flock.falloff || 1);
        const rad = (flock.radius || 1) * Math.pow(rng(), fall);
        x = flock.x + Math.cos(ang) * rad;
        y = flock.y + Math.sin(ang) * rad;
        if (opts.seamless) {
          x = wrap(x, opts.w);
          y = wrap(y, opts.h);
        } else if (x < 0 || y < 0 || x >= opts.w || y >= opts.h) {
          continue;
        }
      } else {
        x = rng() * opts.w;
        y = rng() * opts.h;
      }
      if (opts.snap) {
        x = opts.snap(x);
        y = opts.snap(y);
      }
      if (opts.inside && !opts.inside(x, y)) continue;
      if (flock && flock.enabled && blockedByCut({ x: flock.x, y: flock.y }, x, y, opts.cuts, opts.w, opts.h, opts.seamless)) {
        continue;
      }
      const r = opts.radius;
      if (opts.noOverlap !== false && overlaps(x, y, r, placed, opts.w, opts.h, opts.seamless)) continue;
      const item = { x: x, y: y, r: r };
      placed.push(item);
      made.push(item);
    }
    return made;
  }

  function chamferDistance(mask, w, h, algo) {
    const n = w * h;
    const dist = new Float32Array(n);
    const INF = 1e6;
    for (let i = 0; i < n; i++) dist[i] = mask[i] ? INF : 0;
    const diag = algo === "chebyshev" ? 1 : algo === "manhattan" ? 2 : Math.SQRT2;
    function relax(x, y, nx, ny, cost) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
      const a = y * w + x;
      const b = ny * w + nx;
      const nd = dist[b] + cost;
      if (nd < dist[a]) dist[a] = nd;
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        relax(x, y, x - 1, y, 1);
        relax(x, y, x, y - 1, 1);
        relax(x, y, x - 1, y - 1, diag);
        relax(x, y, x + 1, y - 1, diag);
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        relax(x, y, x + 1, y, 1);
        relax(x, y, x, y + 1, 1);
        relax(x, y, x + 1, y + 1, diag);
        relax(x, y, x - 1, y + 1, diag);
      }
    }
    return dist;
  }

  function distanceToBytes(dist, strength) {
    let max = 0;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < 1e5 && dist[i] > max) max = dist[i];
    }
    const out = new Uint8Array(dist.length);
    const s = Math.max(0, strength);
    const denom = max || 1;
    for (let i = 0; i < dist.length; i++) {
      let v = dist[i] >= 1e5 ? 0 : dist[i] / denom;
      v = Math.min(1, v * s);
      out[i] = Math.round(v * 255);
    }
    return out;
  }

  function roundedRectMask(w, h, inset, radius) {
    const mask = new Uint8Array(w * h);
    const x0 = inset;
    const y0 = inset;
    const x1 = w - inset;
    const y1 = h - inset;
    const r = Math.max(0, radius);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < x0 || y < y0 || x >= x1 || y >= y1) continue;
        let ok = true;
        if (r > 0) {
          let cx = x;
          let cy = y;
          if (x < x0 + r && y < y0 + r) {
            cx = x0 + r;
            cy = y0 + r;
          } else if (x >= x1 - r && y < y0 + r) {
            cx = x1 - r;
            cy = y0 + r;
          } else if (x < x0 + r && y >= y1 - r) {
            cx = x0 + r;
            cy = y1 - r;
          } else if (x >= x1 - r && y >= y1 - r) {
            cx = x1 - r;
            cy = y1 - r;
          } else {
            cx = -1;
          }
          if (cx >= 0) {
            const dx = x - cx;
            const dy = y - cy;
            if (dx * dx + dy * dy > r * r) ok = false;
          }
        }
        if (ok) mask[y * w + x] = 1;
      }
    }
    return mask;
  }

  function solidMask(w, h) {
    const mask = new Uint8Array(w * h);
    mask.fill(1);
    return mask;
  }

  root.SFDGeo = {
    mulberry32: mulberry32,
    wrap: wrap,
    toroidalDist: toroidalDist,
    overlaps: overlaps,
    segmentsIntersect: segmentsIntersect,
    blockedByCut: blockedByCut,
    pointInShape: pointInShape,
    shapeFullyInside: shapeFullyInside,
    samplePlacements: samplePlacements,
    chamferDistance: chamferDistance,
    distanceToBytes: distanceToBytes,
    roundedRectMask: roundedRectMask,
    solidMask: solidMask,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
