/* Shared collision rules for gallery contact points and manual vector paths. */
(function(root){
'use strict';
function distance(a,b){return Math.hypot(Number(a.x)-Number(b.x),Number(a.y)-Number(b.y));}
function radius(point){return Math.max(.001,Number(point.radius||point.size||.016)/2);}
function overlapsPad(a,b){return distance(a,b)<radius(a)+radius(b)-1e-5;}
function allowMergedSquare(a,b,tolerance){return a.connectionStyle==='merged-square'&&b.connectionStyle==='merged-square'&&!!a.mergeGroupId&&a.mergeGroupId===b.mergeGroupId&&distance(a,b)<=(tolerance||.004);}
function pointSegmentDistance(p,a,b){
 var dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(!len)return distance(p,a);
 var t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len));
 return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function orientation(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function segmentsIntersect(a,b,c,d){
 var o1=orientation(a,b,c),o2=orientation(a,b,d),o3=orientation(c,d,a),o4=orientation(c,d,b),eps=1e-8;
 return ((o1>eps&&o2< -eps)||(o1< -eps&&o2>eps))&&((o3>eps&&o4< -eps)||(o3< -eps&&o4>eps));
}
function segmentGap(a,b,c,d){
 if(segmentsIntersect(a,b,c,d))return 0;
 return Math.min(pointSegmentDistance(a,c,d),pointSegmentDistance(b,c,d),pointSegmentDistance(c,a,b),pointSegmentDistance(d,a,b));
}
function sharesMergedSquare(a,b,c,d,pads,tolerance){
 var tol=tolerance||.004,endpointsA=[{point:a,other:b},{point:b,other:a}],endpointsB=[{point:c,other:d},{point:d,other:c}];
 return (pads||[]).some(function(pad){
  if(pad.connectionStyle!=='merged-square')return false;
  return endpointsA.some(function(first){
   if(distance(first.point,pad)>tol)return false;
   return endpointsB.some(function(second){
    if(distance(second.point,pad)>tol||distance(first.point,second.point)>tol)return false;
    var ax=first.other.x-first.point.x,ay=first.other.y-first.point.y,bx=second.other.x-second.point.x,by=second.other.y-second.point.y;
    var cross=ax*by-ay*bx,dot=ax*bx+ay*by;
    return !(Math.abs(cross)<1e-8&&dot>0);
   });
  });
 });
}
function validatePath(paths,otherPaths,pads,minGap){
 var gap=Number(minGap)||.003,issues=[],list=paths||[];
 for(var i=1;i<list.length;i++){
  for(var j=1;j<i-1;j++){
   if(segmentGap(list[i-1],list[i],list[j-1],list[j])<gap)issues.push({kind:'self-overlap',segmentA:j-1,segmentB:i-1});
  }
 }
 (otherPaths||[]).forEach(function(path){
  var pts=path.points||[];
  for(var a=1;a<list.length;a++)for(var b=1;b<pts.length;b++){
   if(segmentGap(list[a-1],list[a],pts[b-1],pts[b])<gap&&!sharesMergedSquare(list[a-1],list[a],pts[b-1],pts[b],pads,gap))
    issues.push({kind:'path-overlap',otherPathId:path.id,segmentA:a-1,segmentB:b-1});
  }
 });
 return {valid:issues.length===0,issues:issues};
}
function transformContactPad(component,pad){
 var width=Number(component.width)||.075,height=Number(component.height)||.05,angle=(Number(component.rotation)||0)*Math.PI/180;
 var lx=(Number(pad.x)-.5)*width,ly=(Number(pad.y)-.5)*height;
 return {x:Number(component.x)+lx*Math.cos(angle)-ly*Math.sin(angle),y:Number(component.y)+lx*Math.sin(angle)+ly*Math.cos(angle)};
}
function snapComponentToContactPads(assetId,width,height,rotation,x,y,components,padsByAsset,excludeId,gridSize,threshold){
 var step=Number(gridSize)||.025,nx=Math.round(Number(x)/step)*step,ny=Math.round(Number(y)/step)*step;
 var source={assetId:assetId,width:width,height:height,rotation:rotation,x:nx,y:ny},sourcePads=(padsByAsset||{})[assetId]||[];
 var best=null,bestDistance=Number(threshold)||.024;
 (components||[]).forEach(function(target){
  if(target.id===excludeId||target.missingComponent)return;
  ((padsByAsset||{})[target.assetId]||[]).forEach(function(targetPad){
   var targetPoint=transformContactPad(target,targetPad);
   sourcePads.forEach(function(sourcePad){
    var sourcePoint=transformContactPad(source,sourcePad),gap=distance(sourcePoint,targetPoint);
    if(gap<bestDistance){bestDistance=gap;best={x:nx+(targetPoint.x-sourcePoint.x),y:ny+(targetPoint.y-sourcePoint.y),distance:gap,targetComponentId:target.id,targetPadId:targetPad.id,sourcePadId:sourcePad.id};}
   });
  });
 });
 return best||{x:nx,y:ny,snapped:false};
}
root.StudioComponentRules={distance:distance,overlapsPad:overlapsPad,allowMergedSquare:allowMergedSquare,validatePath:validatePath,transformContactPad:transformContactPad,snapComponentToContactPads:snapComponentToContactPads};
})(typeof globalThis!=='undefined'?globalThis:self);
