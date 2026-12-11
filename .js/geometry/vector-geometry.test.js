(function(root){'use strict';var api=root.StudioVectorGeometry;if(!api)throw new Error('vector geometry module missing');
function assert(ok,message){if(!ok)throw new Error(message);}
function rect(x1,y1,x2,y2){return api.primitive('rectangle',{x1:x1,y1:y1,x2:x2,y2:y2});}
var a=rect(0,0,.6,.6),b=rect(.4,.4,1,1);
var union=api.booleanRings(a.points,b.points,'union'),intersection=api.booleanRings(a.points,b.points,'intersect'),difference=api.booleanRings(a.points,b.points,'subtract');
assert(union.length===1&&union[0].length>=4,'overlapping union should produce one closed ring');
assert(intersection.length===1&&intersection[0].length===4,'overlapping intersection should produce a rectangle ring');
assert(difference.length===1&&difference[0].length>=4,'overlapping subtraction should produce one closed ring');
var inner=rect(.2,.2,.4,.4),hole=api.booleanRings(a.points,inner.points,'subtract');
assert(hole.length===2,'contained subtraction must preserve the inner hole ring');
var disjoint=rect(.8,.8,1,1),none=api.booleanRings(a.points,disjoint.points,'intersect');
assert(none.length===0,'disjoint intersection must be empty');
var polygon=api.primitive('polygon',{x1:0,y1:0,x2:1,y2:1},{sides:7});
assert(polygon.points.length===7&&polygon.closed,'editable polygon side count must be respected');
var curved={points:[{x:0,y:0,corner:'curve'},{x:1,y:0,corner:'sharp'},{x:1,y:1,corner:'sharp'},{x:0,y:1,corner:'sharp'}],rings:[[{x:0,y:0,corner:'curve'},{x:1,y:0,corner:'sharp'},{x:1,y:1,corner:'sharp'},{x:0,y:1,corner:'sharp'}]]};
assert(api.flattenPath(curved.points,8).length>4,'Boolean preparation must flatten Bézier corners into vector points');
var merged=api.combine([a,b],'union');assert(merged.length===1&&merged[0].every(function(p){return p.corner==='sharp';}),'Boolean results must bake into editable sharp vector nodes');
var corners=root.StudioPathCorners;if(!corners)throw new Error('path-corners helper missing');var curvedCommands=corners.expandCorners(curved.points,true);assert(curvedCommands.some(function(c){return c.type==='Q';}),'Bézier tool mode must produce curve commands');
var bevelFrame=corners.frameCorner({x:0,y:0},{x:1,y:0,corner:'bevel'},{x:1,y:1}),chamferFrame=corners.frameCorner({x:0,y:0},{x:1,y:0,corner:'chamfer'},{x:1,y:1});assert(Math.hypot(chamferFrame.P1.x-1,chamferFrame.P1.y)>Math.hypot(bevelFrame.P1.x-1,bevelFrame.P1.y),'Chamfer mode must have a distinct larger bevel influence');
root.StudioVectorGeometryTests={passed:true,checks:10};
})(typeof globalThis!=='undefined'?globalThis:this);