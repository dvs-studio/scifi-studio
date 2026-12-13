(function(root){
'use strict';
function identity(item){return item&&item.type+'::'+item.id;}
function applySelection(current,item,mode){
 var list=(current||[]).map(function(entry){return {type:entry.type,id:entry.id};}),key=identity(item);
 if(!item||!key)return list;
 if(mode==='replace')return [ {type:item.type,id:item.id} ];
 var index=list.findIndex(function(entry){return identity(entry)===key;});
 if(mode==='subtract'){if(index>=0)list.splice(index,1);return list;}
 if(index<0)list.push({type:item.type,id:item.id});
 return list;
}
function applyNodeSelection(current,index,mode){
 var list=(current||[]).filter(function(value){return Number.isInteger(value);});
 if(!Number.isInteger(index)||index<0)return list;
 if(mode==='replace')return [index];
 var at=list.indexOf(index);
 if(mode==='subtract'){if(at>=0)list.splice(at,1);return list;}
 if(at<0)list.push(index);
 return list.sort(function(a,b){return a-b;});
}
function pointOnSegment(p,a,b,epsilon){
 var dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 if(len===0)return Math.hypot(p.x-a.x,p.y-a.y)<=(epsilon||1e-8);
 var t=((p.x-a.x)*dx+(p.y-a.y)*dy)/len;
 if(t<0||t>1)return false;
 return Math.abs((p.x-a.x)*dy-(p.y-a.y)*dx)/Math.sqrt(len)<=(epsilon||1e-8);
}
function pointInPolygon(p,poly){
 if(!poly||poly.length<3)return false;
 var inside=false;
 for(var i=0,j=poly.length-1;i<poly.length;j=i++){
  var a=poly[i],b=poly[j];
  if(pointOnSegment(p,a,b,1e-8))return true;
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}
function orientation(a,b,c){var v=(b.y-a.y)*(c.x-b.x)-(b.x-a.x)*(c.y-b.y);return Math.abs(v)<1e-10?0:(v>0?1:2);}
function segmentsIntersect(a,b,c,d){
 var o1=orientation(a,b,c),o2=orientation(a,b,d),o3=orientation(c,d,a),o4=orientation(c,d,b);
 if(o1!==o2&&o3!==o4)return true;
 return (o1===0&&pointOnSegment(c,a,b))||(o2===0&&pointOnSegment(d,a,b))||(o3===0&&pointOnSegment(a,c,d))||(o4===0&&pointOnSegment(b,c,d));
}
function pathIntersectsRegion(rings,closed,region){
 if(!region||region.length<3)return false;
 var list=(rings||[]).filter(function(r){return r&&r.length;});
 for(var r=0;r<list.length;r++){
  var line=list[r];
  if(line.some(function(p){return pointInPolygon(p,region);}))return true;
  var lineSegments=closed?line.length:Math.max(0,line.length-1);
  for(var i=0;i<lineSegments;i++){
   var a=line[i],b=line[(i+1)%line.length];
   for(var j=0;j<region.length;j++)if(segmentsIntersect(a,b,region[j],region[(j+1)%region.length]))return true;
  }
  if(closed&&line.length>=3&&pointInPolygon(region[0],line))return true;
 }
 return false;
}
function pointInRings(point,rings){
 var inside=false;
 (rings||[]).forEach(function(ring){if(ring&&ring.length>=3&&pointInPolygon(point,ring))inside=!inside;});
 return inside;
}
function pointInPolygonRings(point,rings){return pointInRings(point,rings||[]);}
function polygonIntersectsRegion(rings,region){
 if(!region||region.length<3)return false;
 var list=(rings||[]).filter(function(ring){return ring&&ring.length>=3;});
 for(var r=0;r<list.length;r++){
  var ring=list[r];
  if(ring.some(function(point){return pointInPolygon(point,region);}))return true;
  for(var i=0;i<ring.length;i++){
   var a=ring[i],b=ring[(i+1)%ring.length];
   for(var j=0;j<region.length;j++)if(segmentsIntersect(a,b,region[j],region[(j+1)%region.length]))return true;
  }
 }
 return region.some(function(point){return pointInRings(point,list);});
}
function regionFromGesture(gesture){
 if(!gesture)return [];
 if(gesture.shape==='lasso')return (gesture.points||[]).slice();
 var x1=Math.min(gesture.start.x,gesture.end.x),x2=Math.max(gesture.start.x,gesture.end.x);
 var y1=Math.min(gesture.start.y,gesture.end.y),y2=Math.max(gesture.start.y,gesture.end.y);
 return [{x:x1,y:y1},{x:x2,y:y1},{x:x2,y:y2},{x:x1,y:y2}];
}
root.StudioSelectionSets={applySelection:applySelection,applyNodeSelection:applyNodeSelection,pointInPolygon:pointInPolygon,pointInPolygonRings:pointInPolygonRings,pathIntersectsRegion:pathIntersectsRegion,polygonIntersectsRegion:polygonIntersectsRegion,regionFromGesture:regionFromGesture};
})(typeof globalThis!=='undefined'?globalThis:this);
