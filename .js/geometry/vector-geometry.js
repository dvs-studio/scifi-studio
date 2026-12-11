(function(global){
'use strict';
function uid(prefix){return (prefix||'shape')+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);}
function point(x,y,corner){return {x:Number(x),y:Number(y),corner:corner||'bevel'};}
function ringArea(r){var a=0;for(var i=0;i<r.length;i++){var p=r[i],q=r[(i+1)%r.length];a+=p.x*q.y-q.x*p.y;}return a/2;}
function cleanRing(r){var out=[];(r||[]).forEach(function(p){if(!out.length||Math.hypot(p.x-out[out.length-1].x,p.y-out[out.length-1].y)>1e-7)out.push(point(p.x,p.y,p.corner));});if(out.length>2&&Math.hypot(out[0].x-out[out.length-1].x,out[0].y-out[out.length-1].y)<1e-7)out.pop();return out;}
function primitive(type,bounds,options){
 options=options||{};var x1=Math.min(bounds.x1,bounds.x2),x2=Math.max(bounds.x1,bounds.x2),y1=Math.min(bounds.y1,bounds.y2),y2=Math.max(bounds.y1,bounds.y2),pts=[];
 if(type==='rectangle')pts=[point(x1,y1),point(x2,y1),point(x2,y2),point(x1,y2)];
 else if(type==='circle'||type==='ellipse'){var cx=(x1+x2)/2,cy=(y1+y2)/2,rx=(x2-x1)/2,ry=(y2-y1)/2,n=Math.max(16,Math.min(128,options.segments||64));for(var i=0;i<n;i++){var a=i*Math.PI*2/n;pts.push(point(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry));}}
 else if(type==='polygon'){var n=Math.max(3,Math.min(64,Math.floor(options.sides||6))),cx=(x1+x2)/2,cy=(y1+y2)/2,rx=(x2-x1)/2,ry=(y2-y1)/2,rot=(Number(options.rotation)||-90)*Math.PI/180;for(var j=0;j<n;j++){var ang=rot+j*Math.PI*2/n;pts.push(point(cx+Math.cos(ang)*rx,cy+Math.sin(ang)*ry));}}
 return {id:options.id||uid(type),type:type,closed:true,points:cleanRing(pts),name:options.name||type};
}
function inside(p,ring){var hit=false;for(var i=0,j=ring.length-1;i<ring.length;j=i++){var a=ring[i],b=ring[j];if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))hit=!hit;}return hit;}
function cross(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function intersection(a,b,c,d){var rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y,den=rx*sy-ry*sx;if(Math.abs(den)<1e-10)return null;var t=((c.x-a.x)*sy-(c.y-a.y)*sx)/den,u=((c.x-a.x)*ry-(c.y-a.y)*rx)/den;if(t<-1e-9||t>1+1e-9||u<-1e-9||u>1+1e-9)return null;return {t:Math.max(0,Math.min(1,t)),u:Math.max(0,Math.min(1,u)),p:point(a.x+t*rx,a.y+t*ry)};}
function splitEdges(ring,other){var edges=[];for(var i=0;i<ring.length;i++){var a=ring[i],b=ring[(i+1)%ring.length],ts=[0,1];for(var j=0;j<other.length;j++){var hit=intersection(a,b,other[j],other[(j+1)%other.length]);if(hit)ts.push(hit.t);}ts.sort(function(x,y){return x-y;});for(var k=0;k<ts.length-1;k++){if(ts[k+1]-ts[k]<1e-8)continue;var t=ts[k],u=ts[k+1];edges.push({a:point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),b:point(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u)});}}return edges;}
function booleanRings(a,b,operation){
 a=cleanRing(a);b=cleanRing(b);if(a.length<3||b.length<3)throw new Error('Boolean operations need two closed shapes.');
 var segments=[];
 function collect(source,other,fromA){splitEdges(source,other).forEach(function(edge){var mid=point((edge.a.x+edge.b.x)/2,(edge.a.y+edge.b.y)/2),isInside=inside(mid,other),keep=operation==='union'?!isInside:operation==='intersect'?isInside:fromA?!isInside:isInside;if(!keep)return;segments.push(fromA||operation!=='subtract'?edge:{a:edge.b,b:edge.a});});}
 collect(a,b,true);collect(b,a,false);
 // Remove duplicate coincident segments, which otherwise create ambiguous rings.
 var key=function(e){return [e.a.x.toFixed(7),e.a.y.toFixed(7),e.b.x.toFixed(7),e.b.y.toFixed(7)].join(',');},seen=Object.create(null);
 segments=segments.filter(function(e){var k=key(e);if(seen[k])return false;seen[k]=true;return true;});
 var rings=[],guard=0;
 while(segments.length&&guard++<10000){var first=segments.shift(),ring=[first.a,first.b],end=first.b;while(segments.length){var idx=-1;for(var q=0;q<segments.length;q++){if(Math.hypot(segments[q].a.x-end.x,segments[q].a.y-end.y)<1e-6){idx=q;break;}}if(idx<0)break;var next=segments.splice(idx,1)[0];end=next.b;if(Math.hypot(end.x-ring[0].x,end.y-ring[0].y)<1e-6)break;ring.push(end);}if(ring.length>=3&&Math.hypot(end.x-ring[0].x,end.y-ring[0].y)<1e-5)rings.push(cleanRing(ring));}
 return rings.filter(function(r){return Math.abs(ringArea(r))>1e-8;});
}
function combine(shapes,operation){if(!shapes||shapes.length<2)throw new Error('Select a base shape and another shape first.');var result=cleanRing(shapes[0].points);for(var i=1;i<shapes.length;i++){var rings=booleanRings(result,shapes[i].points,operation);if(!rings.length){result=[];break;}rings.sort(function(x,y){return Math.abs(ringArea(y))-Math.abs(ringArea(x));});result=rings[0];}return result;}
function cloneShape(shape){return {id:shape.id||uid('shape'),type:shape.type||'custom',closed:true,points:cleanRing(shape.points),name:shape.name||'Shape'};}
global.StudioVectorGeometry={uid:uid,point:point,primitive:primitive,cleanRing:cleanRing,ringArea:ringArea,inside:inside,booleanRings:booleanRings,combine:combine,cloneShape:cloneShape};
})(typeof window!=='undefined'?window:globalThis);
