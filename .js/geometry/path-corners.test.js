'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var sandbox = { console: console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'path-corners.js'), 'utf8'), sandbox, { filename: 'path-corners.js' });
var expand = sandbox.StudioPathCorners.expandCorners;
function assert(cond, msg) { if (!cond) { console.error('FAIL', msg); process.exit(1); } }
function nums(cmds) { return JSON.stringify(cmds); }

var A = { x: 0, y: 0 }, B = { x: 1, y: 0 }, C = { x: 1, y: 1 };
var bevel = expand([A, Object.assign({ corner: 'bevel' }, B), C], false);
var again = expand([A, Object.assign({ corner: 'bevel' }, B), C], false);
assert(nums(bevel) === nums(again), 'stable expansion');
assert(bevel.every(function (c) { return c.type === 'M' || c.type === 'L'; }), 'bevel is lines only');
assert(!bevel.some(function (c) { return c.type === 'Q'; }), 'bevel has no quadratic');

var d = 0.08;
var P1 = { x: 1 - d, y: 0 }, P2 = { x: 1, y: d };
function near(a, b) { return Math.abs(a - b) < 1e-9; }
assert(bevel.some(function (c) { return c.type === 'L' && near(c.x, P1.x) && near(c.y, P1.y); }), 'chamfer reaches P1');
assert(bevel.some(function (c) { return c.type === 'L' && near(c.x, P2.x) && near(c.y, P2.y); }), 'chamfer reaches P2');

var curve = expand([A, Object.assign({ corner: 'curve' }, B), C], false);
var q = curve.filter(function (c) { return c.type === 'Q'; });
assert(q.length === 1, 'curve emits one quadratic');
assert(near(q[0].cx, B.x) && near(q[0].cy, B.y), 'curve control is the corner');

var inverted = expand([A, Object.assign({ corner: 'inverted' }, B), C], false);
var iq = inverted.filter(function (c) { return c.type === 'Q'; });
assert(iq.length === 1, 'inverted emits one quadratic');
assert(near(iq[0].cx, P1.x + P2.x - B.x) && near(iq[0].cy, P1.y + P2.y - B.y), 'inverted control is the reflection');

var col = expand([{ x: 0, y: 0 }, { x: 0.5, y: 0, corner: 'bevel' }, { x: 1, y: 0 }], false);
col.filter(function (c) { return c.type !== 'M'; }).forEach(function (c) { assert(near(c.y, 0), 'colinear bevel stays on the line'); });

var degenerate = expand([{ x: 0, y: 0 }, { x: 0, y: 0, corner: 'curve' }, { x: 1, y: 0 }], false);
assert(degenerate.every(function (c) { return Number.isFinite(c.x) && Number.isFinite(c.y); }), 'no NaN on zero-length neighbour');

console.log('path-corners tests passed');
