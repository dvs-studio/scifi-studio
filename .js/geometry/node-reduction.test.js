(function(root){'use strict';var api=root.StudioNodeReduction,vg=root.StudioVectorGeometry,corners=root.StudioPathCorners;if(!api||!vg||!corners)throw new Error('node reduction dependencies missing');var checks=0;function assert(ok,message){if(!ok)throw new Error(message);checks++;}
var dense=[];for(var i=0;i<128;i++){var a=i*Math.PI*2/128;dense.push({x:.5+Math.cos(a)*.3,y:.5+Math.sin(a)*.3,corner:'sharp'});}var reduced=api.simplifyRing(dense,.002);assert(reduced.length>=3&&reduced.length<dense.length,'closed ring reduction should reduce redundant vertices and preserve a valid ring');
var open=[{x:0,y:0},{x:.25,y:.002},{x:.5,y:0},{x:.75,y:-.002},{x:1,y:0}];var openReduced=api.simplifyOpen(open,.01);assert(openReduced.length===2&&openReduced[0].x===0&&openReduced[1].x===1,'open path reduction must preserve both endpoints');
var bezier=vg.primitive('circle',{x1:.1,y1:.1,x2:.9,y2:.9});assert(bezier.points.length===4&&bezier.points.every(function(p){return p.handleIn&&p.handleOut;}),'circles should use four cubic Bezier anchors with independent handles');
var commands=corners.expandCorners(bezier.points,true);assert(commands.filter(function(c){return c.type==='C';}).length===4,'four-node circle should trace four cubic Bezier segments');
var flattened=vg.flattenPath(bezier.points,10);assert(flattened.length>4,'Boolean preparation should flatten cubic segments without changing the editable source');
var protectedRing=[{x:0,y:0},{x:.5,y:.01,corner:'bevel'},{x:1,y:0},{x:1,y:1},{x:0,y:1}];var protectedReduced=api.simplifyRing(protectedRing,.2);assert(protectedReduced.some(function(p){return p.corner==='bevel';}),'non-default corner modifiers must survive reduction');
root.StudioNodeReductionTests={passed:true,checks:checks};
})(typeof globalThis!=='undefined'?globalThis:this);
