(function (global) {
  'use strict';
  function dist(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
  function frame(prev, B, next) {
    var ab = dist(prev, B), bc = dist(B, next);
    if (ab < 1e-4 || bc < 1e-4) return { skip: true, B: B };
    var mode=B.corner||B.mode||'bevel';
    var d = mode==='chamfer'?Math.min(0.48*Math.min(ab,bc),0.12):Math.min(0.35*Math.min(ab,bc),0.08);var influence=Number(B.cornerInfluence);if(Number.isFinite(influence))d*=Math.max(.15,Math.min(2.5,influence));
    var Ux = (B.x - prev.x) / ab, Uy = (B.y - prev.y) / ab;
    var Vx = (next.x - B.x) / bc, Vy = (next.y - B.y) / bc;
    var P1 = { x: B.x - Ux * d, y: B.y - Uy * d };
    var P2 = { x: B.x + Vx * d, y: B.y + Vy * d };
    return { skip: false, B: B, P1: P1, P2: P2, mode: mode };
  }
  function cornerAt(points, index, closed) {
    var n = points.length;
    var prev = closed ? points[(index - 1 + n) % n] : (index > 0 ? points[index - 1] : null);
    var next = closed ? points[(index + 1) % n] : (index < n - 1 ? points[index + 1] : null);
    if (!prev || !next) return null;
    if (!closed && (index === 0 || index === n - 1)) return null;
    return frame(prev, points[index], next);
  }
  function emit(cmds, c, B) {
    if (!c || c.skip) { cmds.push({ type: 'L', x: B.x, y: B.y }); return; }
    cmds.push({ type: 'L', x: c.P1.x, y: c.P1.y });
    if (c.mode === 'sharp') cmds.push({ type: 'L', x: c.B.x, y: c.B.y });
    else if (c.mode === 'curve') cmds.push({ type: 'Q', cx: c.B.x, cy: c.B.y, x: c.P2.x, y: c.P2.y });
    else if (c.mode === 'inverted') cmds.push({ type: 'Q', cx: c.P1.x + c.P2.x - c.B.x, cy: c.P1.y + c.P2.y - c.B.y, x: c.P2.x, y: c.P2.y });
    else cmds.push({ type: 'L', x: c.P2.x, y: c.P2.y });
  }
  function expandCorners(points, closed) {
    var cmds = [];
    if(points&&points.some(function(p){return p&& (p.handleIn||p.handleOut);})){var nBezier=points.length;if(!nBezier)return cmds;cmds.push({type:'M',x:points[0].x,y:points[0].y});var edgeCount=closed?nBezier:nBezier-1;for(var bi=0;bi<edgeCount;bi++){var from=points[bi],to=points[(bi+1)%nBezier];if(from.handleOut||to.handleIn){var h1=from.handleOut||from,h2=to.handleIn||to;cmds.push({type:'C',c1x:h1.x,c1y:h1.y,c2x:h2.x,c2y:h2.y,x:to.x,y:to.y});}else cmds.push({type:'L',x:to.x,y:to.y});}if(closed)cmds.push({type:'Z'});return cmds;}
    if (!points || !points.length) return cmds;
    var n = points.length;
    if (n === 1) { cmds.push({ type: 'M', x: points[0].x, y: points[0].y }); return cmds; }
    if (!closed) {
      cmds.push({ type: 'M', x: points[0].x, y: points[0].y });
      for (var i = 1; i < n - 1; i++) emit(cmds, cornerAt(points, i, false), points[i]);
      cmds.push({ type: 'L', x: points[n - 1].x, y: points[n - 1].y });
      return cmds;
    }
    var c0 = cornerAt(points, 0, true);
    if (!c0 || c0.skip) cmds.push({ type: 'M', x: points[0].x, y: points[0].y });
    else cmds.push({ type: 'M', x: c0.P2.x, y: c0.P2.y });
    for (var j = 1; j < n; j++) emit(cmds, cornerAt(points, j, true), points[j]);
    if (!c0 || c0.skip) cmds.push({ type: 'L', x: points[0].x, y: points[0].y });
    else emit(cmds, c0, points[0]);
    cmds.push({ type: 'Z' });
    return cmds;
  }
  global.StudioPathCorners = { expandCorners: expandCorners, frameCorner: frame };
})(typeof window !== 'undefined' ? window : globalThis);
