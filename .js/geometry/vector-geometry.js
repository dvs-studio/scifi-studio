(function(global){'use strict';
function uid(prefix){return (prefix||'shape')+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);}
function point(x,y,corner,meta){var p={x:Number(x),y:Number(y),corner:corner||'sharp',nodeType:'standard'};if(meta){if(meta.handleIn)p.handleIn={x:Number(meta.handleIn.x),y:Number(meta.handleIn.y)};if(meta.handleOut)p.handleOut={x:Number(meta.handleOut.x),y:Number(meta.handleOut.y)};['cornerInfluence','bezierMode','cornerPinDistance','bciWeight','bciMode','nodeType','controlMode','nodeId','bciNode','bciSplitId','bciSide','bciRole','booleanCurveIn','booleanCurveOut','booleanFitError','booleanIntersection'].forEach(function(key){if(meta[key]!==undefined)p[key]=meta[key];});if(meta.bciOrigin)p.bciOrigin=Object.assign({},meta.bciOrigin);}return p;}
function copyPoint(p){return point(p.x,p.y,p.corner||'sharp',p);}
function ringArea(r){var a=0;for(var i=0;i<r.length;i++){var p=r[i],q=r[(i+1)%r.length];a+=p.x*q.y-q.x*p.y;}return a/2;}
function cleanRing(r){var out=[];(r||[]).forEach(function(p){if(!out.length||Math.hypot(p.x-out[out.length-1].x,p.y-out[out.length-1].y)>1e-7)out.push(copyPoint(p));});if(out.length>2&&Math.hypot(out[0].x-out[out.length-1].x,out[0].y-out[out.length-1].y)<1e-7)out.pop();return out;}
function primitive(type,bounds,options){options=options||{};var x1=Math.min(bounds.x1,bounds.x2),x2=Math.max(bounds.x1,bounds.x2),y1=Math.min(bounds.y1,bounds.y2),y2=Math.max(bounds.y1,bounds.y2),pts=[];
if(type==='rectangle')pts=[point(x1,y1),point(x2,y1),point(x2,y2),point(x1,y2)];
else if(type==='circle'||type==='ellipse'){var cx=(x1+x2)/2,cy=(y1+y2)/2,rx=(x2-x1)/2,ry=(y2-y1)/2,k=.5522847498307936;pts=[point(cx,cy-ry,'sharp',{nodeType:'bezier',bezierMode:'symmetric-distance',handleIn:{x:cx-k*rx,y:cy-ry},handleOut:{x:cx+k*rx,y:cy-ry}}),point(cx+rx,cy,'sharp',{nodeType:'bezier',bezierMode:'symmetric-distance',handleIn:{x:cx+rx,y:cy-k*ry},handleOut:{x:cx+rx,y:cy+k*ry}}),point(cx,cy+ry,'sharp',{nodeType:'bezier',bezierMode:'symmetric-distance',handleIn:{x:cx+k*rx,y:cy+ry},handleOut:{x:cx-k*rx,y:cy+ry}}),point(cx-rx,cy,'sharp',{nodeType:'bezier',bezierMode:'symmetric-distance',handleIn:{x:cx-rx,y:cy+k*ry},handleOut:{x:cx-rx,y:cy-k*ry}})];}
else if(type==='polygon'){var n=Math.max(3,Math.min(64,Math.floor(options.sides||6))),cx=(x1+x2)/2,cy=(y1+y2)/2,rx=(x2-x1)/2,ry=(y2-y1)/2,rot=(Number(options.rotation)||-90)*Math.PI/180;for(var j=0;j<n;j++){var ang=rot+j*Math.PI*2/n;pts.push(point(cx+Math.cos(ang)*rx,cy+Math.sin(ang)*ry));}}
var ring=cleanRing(pts);return {id:options.id||uid(type),type:type,closed:true,points:ring,rings:[ring],name:options.name||type};}
function inside(p,ring){var hit=false;for(var i=0,j=ring.length-1;i<ring.length;j=i++){var a=ring[i],b=ring[j];if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))hit=!hit;}return hit;}
function intersection(a,b,c,d){var rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y,den=rx*sy-ry*sx;if(Math.abs(den)<1e-10)return null;var t=((c.x-a.x)*sy-(c.y-a.y)*sx)/den,u=((c.x-a.x)*ry-(c.y-a.y)*rx)/den;if(t<-1e-9||t>1+1e-9||u<-1e-9||u>1+1e-9)return null;return {t:Math.max(0,Math.min(1,t)),u:Math.max(0,Math.min(1,u))};}
function splitEdges(ring,other){var edges=[];for(var i=0;i<ring.length;i++){var a=ring[i],b=ring[(i+1)%ring.length],ts=[0,1];for(var j=0;j<other.length;j++){var hit=intersection(a,b,other[j],other[(j+1)%other.length]);if(hit)ts.push(hit.t);}ts.sort(function(x,y){return x-y;});for(var k=0;k<ts.length-1;k++){if(ts[k+1]-ts[k]<1e-8)continue;var t=ts[k],u=ts[k+1],start=point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),end=point(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u);if(t>1e-8&&t<1-1e-8)start.booleanIntersection=true;if(u>1e-8&&u<1-1e-8)end.booleanIntersection=true;edges.push({a:start,b:end});}}return edges;}
function booleanRings(a,b,operation){a=cleanRing(a);b=cleanRing(b);if(a.length<3||b.length<3)throw new Error('Boolean operations need two closed shapes.');var segments=[];
function collect(source,other,fromA){splitEdges(source,other).forEach(function(edge){var mid=point((edge.a.x+edge.b.x)/2,(edge.a.y+edge.b.y)/2),isInside=inside(mid,other),keep=operation==='union'?!isInside:operation==='intersect'?isInside:fromA?!isInside:isInside;if(!keep)return;segments.push(fromA||operation!=='subtract'?edge:{a:edge.b,b:edge.a});});}
collect(a,b,true);collect(b,a,false);
var key=function(e){return [e.a.x.toFixed(7),e.a.y.toFixed(7),e.b.x.toFixed(7),e.b.y.toFixed(7)].join(',');},seen=Object.create(null);segments=segments.filter(function(e){var k=key(e);if(seen[k])return false;seen[k]=true;return true;});
var rings=[],guard=0;while(segments.length&&guard++<10000){var first=segments.shift(),ring=[first.a,first.b],end=first.b;while(segments.length){var idx=-1;for(var q=0;q<segments.length;q++){if(Math.hypot(segments[q].a.x-end.x,segments[q].a.y-end.y)<1e-6){idx=q;break;}}if(idx<0)break;var next=segments.splice(idx,1)[0];end=next.b;if(Math.hypot(end.x-ring[0].x,end.y-ring[0].y)<1e-6)break;ring.push(end);}if(ring.length>=3&&Math.hypot(end.x-ring[0].x,end.y-ring[0].y)<1e-5)rings.push(cleanRing(ring));}
return rings.filter(function(r){return Math.abs(ringArea(r))>1e-8;});}
function flattenPath(ring,steps){ring=cleanRing(ring);var api=global.StudioPathCorners;if(!api||!api.expandCorners||ring.length<3)return ring;var commands=api.expandCorners(ring,true),out=[],current=null,segments=Math.max(4,Math.min(64,steps||16));commands.forEach(function(command){if(command.type==='M'){current=point(command.x,command.y,'sharp');out.push(current);}else if(command.type==='L'){current=point(command.x,command.y,'sharp');out.push(current);}else if(command.type==='Q'&&current){var start=current,control=point(command.cx,command.cy),end=point(command.x,command.y);for(var i=1;i<=segments;i++){var t=i/segments,u=1-t;out.push(point(u*u*start.x+2*u*t*control.x+t*t*end.x,u*u*start.y+2*u*t*control.y+t*t*end.y,'sharp'));}current=end;}else if(command.type==='C'&&current){var start=current,c1=point(command.c1x,command.c1y),c2=point(command.c2x,command.c2y),end=point(command.x,command.y);for(var ci=1;ci<=segments;ci++){var ct=ci/segments,cu=1-ct;out.push(point(cu*cu*cu*start.x+3*cu*cu*ct*c1.x+3*cu*ct*ct*c2.x+ct*ct*ct*end.x,cu*cu*cu*start.y+3*cu*cu*ct*c1.y+3*cu*ct*ct*c2.y+ct*ct*ct*end.y,'sharp'));}current=end;}});return cleanRing(out);}
function cubicPoint(p0,p1,p2,p3,t){
 var u=1-t,u2=u*u,t2=t*t;
 return {x:u2*u*p0.x+3*u2*t*p1.x+3*u*t2*p2.x+t2*t*p3.x,y:u2*u*p0.y+3*u2*t*p1.y+3*u*t2*p2.y+t2*t*p3.y};
}
function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
function normalizedDirection(a,b){var x=b.x-a.x,y=b.y-a.y,length=Math.hypot(x,y);return length>1e-10?{x:x/length,y:y/length}:null;}
function fitCubicOnce(samples){
 if(!samples||samples.length<3)return null;
 var lengths=[0],total=0;
 for(var i=1;i<samples.length;i++){total+=Math.hypot(samples[i].x-samples[i-1].x,samples[i].y-samples[i-1].y);lengths.push(total);}
 if(total<1e-9)return null;
 var tValues=lengths.map(function(v){return v/total;}),t0=normalizedDirection(samples[0],samples[1]),t1=normalizedDirection(samples[samples.length-2],samples[samples.length-1]);
 if(!t0||!t1)return null;
 var a00=0,a01=0,a11=0,b0=0,b1=0;
 for(var j=1;j<samples.length-1;j++){
  var t=tValues[j],u=1-t,c0=3*u*u*t,c1=-3*u*t*t,p0=samples[0],p3=samples[samples.length-1];
  var baseX=(u*u*u+3*u*u*t)*p0.x+(3*u*t*t+t*t*t)*p3.x,baseY=(u*u*u+3*u*u*t)*p0.y+(3*u*t*t+t*t*t)*p3.y;
  var vx=samples[j].x-baseX,vy=samples[j].y-baseY,ax=c0*t0.x,ay=c0*t0.y,bx=c1*t1.x,by=c1*t1.y;
  a00+=ax*ax+ay*ay;a01+=ax*bx+ay*by;a11+=bx*bx+by*by;b0+=ax*vx+ay*vy;b1+=bx*vx+by*vy;
 }
 var determinant=a00*a11-a01*a01,alpha,beta,chord=Math.hypot(samples[samples.length-1].x-samples[0].x,samples[samples.length-1].y-samples[0].y),tangentCross=t0.x*t1.y-t0.y*t1.x,tangentDot=t0.x*t1.x+t0.y*t1.y;
 if(Math.abs(tangentCross)<1e-7&&tangentDot>0){alpha=chord/3;beta=chord/3;}
 else if(Math.abs(determinant)>Math.max(1e-12,a00*a11*1e-8)){alpha=(b0*a11-b1*a01)/determinant;beta=(a00*b1-a01*b0)/determinant;}
 else{alpha=chord/3;beta=chord/3;}
 alpha=clamp(Number.isFinite(alpha)?alpha:chord/3,0,chord*1.5);
 beta=clamp(Number.isFinite(beta)?beta:chord/3,0,chord*1.5);
 var p0=samples[0],p3=samples[samples.length-1],p1={x:p0.x+t0.x*alpha,y:p0.y+t0.y*alpha},p2={x:p3.x-t1.x*beta,y:p3.y-t1.y*beta},maxError=0,maxIndex=-1;
 for(var k=1;k<samples.length-1;k++){var predicted=cubicPoint(p0,p1,p2,p3,tValues[k]),error=Math.hypot(predicted.x-samples[k].x,predicted.y-samples[k].y);if(error>maxError){maxError=error;maxIndex=k;}}
 return {p0:p0,p1:p1,p2:p2,p3:p3,error:maxError,splitIndex:maxIndex};
}
function fitCubicRun(samples,tolerance,depth){
 var fit=fitCubicOnce(samples);
 if(fit&&fit.error<=tolerance)return {segments:[fit],fallback:[]};
 if(depth<8&&fit&&fit.splitIndex>1&&fit.splitIndex<samples.length-2){
  var left=fitCubicRun(samples.slice(0,fit.splitIndex+1),tolerance,depth+1),right=fitCubicRun(samples.slice(fit.splitIndex),tolerance,depth+1);
  return {segments:left.segments.concat(right.segments),fallback:left.fallback.concat(right.fallback)};
 }
 return {segments:[],fallback:samples.slice()};
}
function ringCornerIndices(ring){
 var corners=[],n=ring.length;
 for(var i=0;i<n;i++){
  var previous=ring[(i-1+n)%n],current=ring[i],next=ring[(i+1)%n],ax=previous.x-current.x,ay=previous.y-current.y,bx=next.x-current.x,by=next.y-current.y,la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);
  if(la<1e-8||lb<1e-8)continue;
  var angle=Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by)/(la*lb))))*180/Math.PI;
  // A tagged split point is only a hard corner when its incoming/outgoing
  // tangents actually form a corner. Collinear overlap splits can be refit.
  if(angle<150||angle>210)corners.push(i);
 }
 return corners;
}
function restoreBooleanCurves(ring,tolerance){
 if(!ring||ring.length<4)return ring||[];
 tolerance=Number.isFinite(tolerance)?tolerance:.0012;
 var n=ring.length,corners=ringCornerIndices(ring),runs=[];
 if(corners.length>=2){
  for(var c=0;c<corners.length;c++){
   var start=corners[c],end=corners[(c+1)%corners.length],indices=[start],index=start,guard=0;
   while(index!==end&&guard++<=n){index=(index+1)%n;indices.push(index);}
   if(indices.length>=3)runs.push(indices);
  }
 }else{
  var partitions=[0,Math.round(n*.25),Math.round(n*.5),Math.round(n*.75),n];
  for(var q=0;q<4;q++){
   var runIndices=[];for(var ix=partitions[q];ix<=partitions[q+1];ix++)runIndices.push(ix%n);
   if(runIndices.length>=3)runs.push(runIndices);
  }
 }
 var nodeMap=Object.create(null),fallbackMap=Object.create(null);
 function ensureNode(index){if(!nodeMap[index]){nodeMap[index]=Object.assign({},ring[index]);delete nodeMap[index].handleIn;delete nodeMap[index].handleOut;nodeMap[index].nodeType='standard';nodeMap[index].controlMode='bci';nodeMap[index].bezierMode='sharp';nodeMap[index].corner='sharp';nodeMap[index].booleanIntersection=!!ring[index].booleanIntersection;nodeMap[index].cornerPinDistance=0;nodeMap[index].bciWeight=1;nodeMap[index].bciMode='sharp';if(!nodeMap[index].nodeId)nodeMap[index].nodeId='bool-node-'+index;}return nodeMap[index];}
 function addFallback(indices){indices.forEach(function(index){if(fallbackMap[index])return;fallbackMap[index]=true;ensureNode(index);});}
 runs.forEach(function(indices){
  var samples=indices.map(function(index){return ring[index];}),fit=fitCubicRun(samples,tolerance,0);
  addFallback(fit.fallback.map(function(point){return ring.indexOf(point);}).filter(function(index){return index>=0;}));
  fit.segments.forEach(function(segment){
   var startIndex=ring.indexOf(segment.p0),endIndex=ring.indexOf(segment.p3);
   if(startIndex<0||endIndex<0)return;
   var start=ensureNode(startIndex),end=ensureNode(endIndex),startIsCorner=corners.indexOf(startIndex)>=0,endIsCorner=corners.indexOf(endIndex)>=0;
   if(startIsCorner){start.booleanCurveOut=true;start.booleanIntersection=!!ring[startIndex].booleanIntersection;start.handleOut={x:segment.p1.x,y:segment.p1.y};}
   else{start.nodeType='bezier';start.controlMode='bezier';start.bezierMode='angled';start.handleOut={x:segment.p1.x,y:segment.p1.y};}
   if(endIsCorner){end.booleanCurveIn=true;end.booleanIntersection=!!ring[endIndex].booleanIntersection;end.handleIn={x:segment.p2.x,y:segment.p2.y};}
   else{end.nodeType='bezier';end.controlMode='bezier';end.bezierMode='angled';end.handleIn={x:segment.p2.x,y:segment.p2.y};}
   start.booleanFitError=Math.max(start.booleanFitError||0,segment.error);end.booleanFitError=Math.max(end.booleanFitError||0,segment.error);
  });
 });
 if(!Object.keys(nodeMap).length)return ring;
 // Keep every hard intersection and every failed-fit sample; collapse only samples represented by validated cubic runs.
 var result=[];for(var i=0;i<n;i++)if(nodeMap[i])result.push(nodeMap[i]);
 return result.length>=3?result:ring;
}
function shapeRings(shape){return (shape.rings||[shape.points||[]]).filter(function(ring){return Array.isArray(ring)&&ring.length>=3;});}
function shapeContainedBy(innerShape,outerShape){
 var innerRings=shapeRings(innerShape),outerRings=shapeRings(outerShape);
 if(innerRings.length!==1||outerRings.length!==1)return false;
 return innerRings[0].every(function(point){return inside(point,outerRings[0]);});
}
function combine(shapes,operation){
 if(!shapes||shapes.length<2)throw new Error('Select a base shape and another shape first.');
 if(shapes.length===2&&operation==='intersect'){
  if(shapeContainedBy(shapes[0],shapes[1]))return shapeRings(shapes[0]).map(cleanRing);
  if(shapeContainedBy(shapes[1],shapes[0]))return shapeRings(shapes[1]).map(cleanRing);
 }
 var rings=shapeRings(shapes[0]).map(function(r){return flattenPath(r,16);});
 for(var i=1;i<shapes.length;i++){
  var next=shapeRings(shapes[i]).map(function(r){return flattenPath(r,16);}),updated=[];
  rings.forEach(function(a){next.forEach(function(b){updated=updated.concat(booleanRings(a,b,operation));});});
  rings=updated;
 }
 return rings.map(function(ring){return restoreBooleanCurves(ring);});
}
function cloneShape(shape){var rings=(shape.rings||[shape.points]).map(cleanRing);return {id:shape.id||uid('shape'),type:shape.type||'custom',closed:true,points:rings[0]||[],rings:rings,name:shape.name||'Shape'};}
global.StudioVectorGeometry={uid:uid,point:point,primitive:primitive,cleanRing:cleanRing,ringArea:ringArea,inside:inside,booleanRings:booleanRings,flattenPath:flattenPath,combine:combine,cloneShape:cloneShape};
})(typeof window!=='undefined'?window:globalThis);