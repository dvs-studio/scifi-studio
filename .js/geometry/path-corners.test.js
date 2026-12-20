'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var sandbox = { console: console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'path-corners.js'), 'utf8'), sandbox, { filename: 'path-corners.js' });
var api = sandbox.StudioPathCorners;
var expand = api.expandCorners;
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

var api=sandbox.StudioPathCorners;
var testPath=[{x:0,y:0},{x:1,y:0,cornerPinDistance:.06,bciWeight:.06/api.DEFAULT_BCI_DISTANCE},{x:1,y:1}];
var standardCount=testPath.length,pin=api.cornerControlPoint(testPath,1,false);
assert(testPath.length===standardCount,'standard BCI remains one logical anchor before conversion');
assert(pin&&Number.isFinite(pin.x)&&Number.isFinite(pin.y)&&Math.abs(pin.distance-.06)<1e-8,'BCI pin uses stored extended distance');
assert(Number.isFinite(pin.handleDistance)&&pin.handleDistance>0&&pin.handleDistance<=pin.distance,'BCI pin uses a finite radial midpoint distance distinct from edge influence distance');
assert(pin.maxDistance>.06,'BCI pin has geometry-aware movement range');
var conversion=api.convertCornerToBezier(testPath,1,'angled',false);
assert(conversion.split===true&&testPath.length===4,'extended BCI conversion creates exactly two split nodes');
var splitNodes=testPath.filter(function(p){return p.bciSplitId===conversion.splitId;});
assert(splitNodes.length===2&&splitNodes[0].bciNode&&splitNodes[0].nodeType==='bci'&&splitNodes[0].handleOut&&splitNodes[1].bciNode&&splitNodes[1].nodeType==='bci'&&splitNodes[1].handleIn,'both split points are independent BCI nodes with curve controls');
assert(splitNodes[0].bciSide==='incoming'&&splitNodes[1].bciSide==='outgoing','split points retain their respective path-side identities');
assert(Math.hypot(splitNodes[0].x-splitNodes[1].x,splitNodes[0].y-splitNodes[1].y)>0,'split points occupy distinct positions');
var normal=[{x:0,y:0},{x:.5,y:0},{x:.5,y:.5}],normalResult=api.convertCornerToBezier(normal,1,'symmetric-distance',false);
assert(normalResult.split===false&&normal.length===3&&normal[1].handleIn&&normal[1].handleOut,'default-distance conversion remains one Bézier anchor');
var acute=[{x:0,y:0},{x:1,y:0},{x:.8,y:.3}],obtuse=[{x:0,y:0},{x:1,y:0},{x:.2,y:.8}],straight=[{x:0,y:0},{x:1,y:0},{x:2,y:0}];
[acute,obtuse].forEach(function(points){var control=api.cornerControlPoint(points,1,false);assert(control&&Number.isFinite(control.x)&&Number.isFinite(control.y),'BCI control remains finite for valid acute and obtuse corners');});
assert(api.cornerControlPoint(straight,1,false)===null,'straight-through corners must not expose an invalid BCI pin');
console.log('path-corners tests passed');


/* Regression: invalid straight-through BCI pins stay hidden; split BCI/Bézier state is losslessly reversible until edited. */
var straightThrough=[{x:0,y:0},{x:.5,y:0},{x:1,y:0}];
assert(api.cornerControlPoint(straightThrough,1,false)===null,'collinear straight-through nodes must not expose a BCI pin');
var modePoints=[{x:0,y:0},{x:.5,y:0,corner:'curve',bezierMode:'angled',controlMode:'bci',handleIn:{x:.4,y:0},handleOut:{x:.6,y:0}},{x:.5,y:.5}];
assert(api.expandCorners(modePoints,false).some(function(command){return command.type==='Q';})&&!api.expandCorners(modePoints,false).some(function(command){return command.type==='C';}),'BCI mode evaluates the BCI curve while retaining hidden Bézier handles');
modePoints[1].controlMode='bezier';
assert(api.expandCorners(modePoints,false).some(function(command){return command.type==='C';}),'Bézier mode evaluates tangent handles without displaying BCI geometry');
var reversible=[{x:0,y:0,nodeId:'a'},{x:.5,y:0,nodeId:'b',corner:'curve',cornerPinDistance:.02,bciWeight:1},{x:.5,y:.5,nodeId:'c'}];
var toBezier=api.convertCornerToBezier(reversible,1,'angled',false);
assert(toBezier.converted&&toBezier.split,'active BCI curve converts to a Bézier split pair');
assert(reversible[toBezier.index].nodeId!==reversible[toBezier.secondIndex].nodeId&&reversible[toBezier.index].sourceNodeId==='b','split nodes receive stable distinct identities and retain their source identity');
var back=api.restoreCornerFromBezier(reversible,toBezier.index,false);
assert(back.restored&&reversible.length===3&&reversible[1].nodeId==='b'&&reversible[1].corner==='curve','untouched split pair restores original BCI node and identity');
var edited=[{x:0,y:0},{x:.5,y:0,corner:'curve',cornerPinDistance:.02},{x:.5,y:.5}];
var editConversion=api.convertCornerToBezier(edited,1,'angled',false);edited[editConversion.index].handleOut.x+=.01;
var refused=api.restoreCornerFromBezier(edited,editConversion.index,false);
assert(!refused.restored&&edited.length===4,'edited split cubic is preserved rather than silently discarded');
var crossing=[{x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}];
assert(api.selfIntersectionCount(crossing,true)>0,'self-intersection detector identifies crossing polygon edges');

var mixedHandles=[{x:0,y:0},{x:.5,y:0,nodeId:'mixed',corner:'curve',bezierMode:'angled',controlMode:'bci',handleIn:{x:.42,y:-.03},handleOut:{x:.58,y:.04},cornerPinDistance:.02},{x:.5,y:.5}];
var savedIn={x:mixedHandles[1].handleIn.x,y:mixedHandles[1].handleIn.y},savedOut={x:mixedHandles[1].handleOut.x,y:mixedHandles[1].handleOut.y};
var mixedConversion=api.convertCornerToBezier(mixedHandles,1,'angled',false);
assert(mixedConversion.split&&mixedHandles[mixedConversion.index].handleIn&&mixedHandles[mixedConversion.secondIndex].handleOut,'existing inactive Bézier outer handles are carried to the split pair');
var mixedRestore=api.restoreCornerFromBezier(mixedHandles,mixedConversion.index,false);
assert(mixedRestore.restored&&Math.hypot(mixedHandles[mixedRestore.index].handleIn.x-savedIn.x,mixedHandles[mixedRestore.index].handleIn.y-savedIn.y)<1e-8&&Math.hypot(mixedHandles[mixedRestore.index].handleOut.x-savedOut.x,mixedHandles[mixedRestore.index].handleOut.y-savedOut.y)<1e-8,'BCI round-trip preserves the alternate Bézier handles exactly');

console.log('path-corners safety regressions passed');

var rightAngle=[{x:0,y:0},{x:.5,y:0},{x:.5,y:.5}];
var rightPin=api.cornerControlPoint(rightAngle,1,false);
assert(rightPin&&Math.abs(rightPin.handleDistance-rightPin.distance*Math.SQRT1_2)<1e-8,'BCI pin radius is the midpoint radius for equal 90-degree edge offsets');
var rightFrame=api.frameCorner(rightAngle[0],rightAngle[1],rightAngle[2]);
assert(Math.abs(Math.hypot(rightFrame.P1.x-rightAngle[1].x,rightFrame.P1.y-rightAngle[1].y)-Math.hypot(rightFrame.P2.x-rightAngle[1].x,rightFrame.P2.y-rightAngle[1].y))<1e-10,'BCI bevel endpoints use equal distances along both edges');


var conversionPath=[
 {x:0,y:0,nodeId:'a',handleOut:{x:.16,y:-.04}},
 {x:.5,y:.15,nodeId:'b',controlMode:'bezier',bezierMode:'angled',handleIn:{x:.35,y:.20},handleOut:{x:.65,y:.10}},
 {x:1,y:0,nodeId:'c',handleIn:{x:.84,y:-.04}}
];
var oneSubdivision=api.convertBezierNodesToBci(JSON.parse(JSON.stringify(conversionPath)),[1],1,false);
assert(oneSubdivision.converted&&oneSubdivision.points.length===3&&oneSubdivision.inserted===0,'one subdivision resets selected Bézier anchors without adding intermediate nodes');
assert(oneSubdivision.points[1].controlMode==='bci'&&oneSubdivision.points[1].bezierMode==='sharp'&&!oneSubdivision.points[1].handleIn&&!oneSubdivision.points[1].handleOut,'one subdivision discards selected Bézier handles and returns sharp BCI nodes');
assert(!oneSubdivision.points[0].handleOut&&!oneSubdivision.points[2].handleIn,'one subdivision clears adjacent handles that would otherwise alter the converted curve');
var fourSubdivisions=api.convertBezierNodesToBci(JSON.parse(JSON.stringify(conversionPath)),[1],4,false);
assert(fourSubdivisions.converted&&fourSubdivisions.inserted===6&&fourSubdivisions.points.length===9,'four subdivisions sample both adjacent cubic segments with six intermediate BCI nodes');
assert(fourSubdivisions.selectedIndices.length===1&&fourSubdivisions.selectedIndices[0]===fourSubdivisions.indexMap[1],'subdivision conversion returns the updated selected-node index');
assert(fourSubdivisions.points.slice(1,4).every(function(point){return point.controlMode==='bci'&&point.bezierMode==='sharp'&&!point.handleIn&&!point.handleOut;}),'sampled intermediate points are sharp BCI nodes without Bézier handles');
var multiSubdivisionPath=[
 {x:0,y:0,handleOut:{x:.1,y:.15}},
 {x:.3,y:.3,controlMode:'bezier',bezierMode:'angled',handleIn:{x:.2,y:.25},handleOut:{x:.4,y:.35}},
 {x:.7,y:.3,controlMode:'bezier',bezierMode:'angled',handleIn:{x:.6,y:.35},handleOut:{x:.8,y:.25}},
 {x:1,y:0,handleIn:{x:.9,y:.15}}
];
var multiSubdivision=api.convertBezierNodesToBci(multiSubdivisionPath,[1,2],3,false);
assert(multiSubdivision.converted&&multiSubdivision.inserted===6&&multiSubdivision.points.length===10,'multiple selected Bézier nodes subdivide each adjacent original segment exactly once');
assert(multiSubdivision.selectedIndices.length===2&&multiSubdivision.selectedIndices[0]!==multiSubdivision.selectedIndices[1],'multi-node conversion preserves both selected anchor identities after insertion');


/* Regression: explicit zero BCI influence stays at zero; angled conversion starts with collapsed handles. */
var zeroBci=[{x:0,y:0},{x:.5,y:0,corner:'sharp',cornerPinDistance:0,bciWeight:0,cornerInfluence:0},{x:.5,y:.5}];
var zeroPin=api.cornerControlPoint(zeroBci,1,false);
assert(zeroPin&&zeroPin.distance===0&&zeroPin.handleDistance===0,'explicit zero BCI distance remains absolute zero');
var zeroConversion=api.convertCornerToBezier(zeroBci,1,'angled',false);
assert(zeroConversion.converted,'zero-distance BCI node can convert to Bézier');
assert(zeroBci[1].controlMode==='bezier'&&zeroBci[1].bezierMode==='angled'&&zeroBci[1].handleIn.x===zeroBci[1].x&&zeroBci[1].handleOut.x===zeroBci[1].x,'zero-distance conversion starts with both angled handles collapsed');


/* Regression: only the active Bézier handle side curves its adjacent edge; collapsed and dormant handles stay straight. */
var oneSidedBezier=[{x:0,y:0},{x:.5,y:0,controlMode:'bezier',bezierMode:'angled',handleIn:{x:.5,y:0},handleOut:{x:.65,y:-.18}},{x:1,y:0}];
var oneSidedCommands=api.expandCorners(oneSidedBezier,false);
assert(oneSidedCommands.filter(function(command){return command.type==='C';}).length===1,'only the outgoing side with an active Bézier handle is curved');
assert(oneSidedCommands.filter(function(command){return command.type==='L';}).length===1,'the opposite side of a one-sided Bézier anchor stays a straight line');
var collapsedBezier=[{x:0,y:0},{x:.5,y:0,controlMode:'bezier',bezierMode:'angled',handleIn:{x:.5,y:0},handleOut:{x:.5,y:0}},{x:1,y:0}];
assert(!api.expandCorners(collapsedBezier,false).some(function(command){return command.type==='C';}),'collapsed Bézier handles do not create a spurious cubic segment');
var dormantBci=[{x:0,y:0},{x:.5,y:0,controlMode:'bci',bezierMode:'angled',handleIn:{x:.35,y:-.2},handleOut:{x:.65,y:-.2}},{x:1,y:0}];
assert(!api.expandCorners(dormantBci,false).some(function(command){return command.type==='C';}),'dormant Bézier handles on a BCI node never curve its path');
console.log('one-sided Bézier path regressions passed');
