(function (global) {
  'use strict';
  var DEFAULT_BCI_DISTANCE = 0.022;
  function dist(a,b){return Math.hypot(b.x-a.x,b.y-a.y);}
  function bciReference(point){return point&&point.bciOrigin?{x:point.bciOrigin.x,y:point.bciOrigin.y}:point;}
  function unit(x,y){var n=Math.hypot(x,y);return n>1e-9?{x:x/n,y:y/n}:{x:0,y:0};}
  function neighbours(points,index,closed){
    var count=points?points.length:0;
    if(count<3||index<0||index>=count)return null;
    var prevNode=closed?points[(index-1+count)%count]:(index>0?points[index-1]:null);
    var nextNode=closed?points[(index+1)%count]:(index<count-1?points[index+1]:null);
    if(!prevNode||!nextNode)return null;
    var prev=bciReference(prevNode),next=bciReference(nextNode),current=points[index],ab=dist(prev,current),bc=dist(current,next);
    if(ab<1e-7||bc<1e-7)return null;
    return {prev:prev,current:current,next:next,prevNode:prevNode,nextNode:nextNode,ab:ab,bc:bc,toPrev:unit(prev.x-current.x,prev.y-current.y),toNext:unit(next.x-current.x,next.y-current.y)};
  }
  function signedArea(points){var area=0;for(var i=0;i<points.length;i++){var a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return area*.5;}
  function bciData(points,index,closed){
    var n=neighbours(points,index,closed);if(!n)return null;
    var bx=n.toPrev.x+n.toNext.x,by=n.toPrev.y+n.toNext.y;
    var cross=(n.current.x-n.prev.x)*(n.next.y-n.current.y)-(n.current.y-n.prev.y)*(n.next.x-n.current.x);
    if(Math.hypot(bx,by)<1e-7){
      if(closed){var orientation=signedArea(points)>=0?1:-1;bx=n.toPrev.y*orientation;by=-n.toPrev.x*orientation;}
      else {bx=-n.toPrev.y;by=n.toPrev.x;}
    } else if(closed&&cross*signedArea(points)<0){bx=-bx;by=-by;}
    var direction=unit(bx,by),maxDistance=Math.max(.002,Math.min(n.ab,n.bc)*.45),point=n.current;
    var weight=Number.isFinite(Number(point.bciWeight))?Number(point.bciWeight):(Number.isFinite(Number(point.cornerInfluence))?Number(point.cornerInfluence):1);
    var requested=Number(point.cornerPinDistance)>0?Number(point.cornerPinDistance):DEFAULT_BCI_DISTANCE*Math.max(.2,weight||1);
    var distance=Math.max(.002,Math.min(maxDistance,requested));
    return {x:point.x+direction.x*distance,y:point.y+direction.y*distance,direction:direction,distance:distance,maxDistance:maxDistance,prev:n.prev,current:point,next:n.next,toPrev:n.toPrev,toNext:n.toNext,ab:n.ab,bc:n.bc};
  }
  function frame(prev,B,next){
    var ab=dist(prev,B),bc=dist(B,next);if(ab<1e-4||bc<1e-4)return {skip:true,B:B};
    var mode=B.corner||B.mode||'bevel',d=mode==='chamfer'?Math.min(.48*Math.min(ab,bc),.12):Math.min(.35*Math.min(ab,bc),.08);
    if(Number(B.cornerPinDistance)>0)d=Number(B.cornerPinDistance);
    else {var influence=Number(B.cornerInfluence);if(Number.isFinite(influence))d*=Math.max(.15,Math.min(2.5,influence));}
    d=Math.min(d,.45*Math.min(ab,bc));
    var Ux=(B.x-prev.x)/ab,Uy=(B.y-prev.y)/ab,Vx=(next.x-B.x)/bc,Vy=(next.y-B.y)/bc;
    return {skip:false,B:B,P1:{x:B.x-Ux*d,y:B.y-Uy*d},P2:{x:B.x+Vx*d,y:B.y+Vy*d},mode:mode,distance:d};
  }
  function cornerAt(points,index,closed){
    var n=points.length,prev=closed?points[(index-1+n)%n]:(index>0?points[index-1]:null),next=closed?points[(index+1)%n]:(index<n-1?points[index+1]:null);
    return !prev||!next?null:frame(prev,points[index],next);
  }
  function emit(cmds,c,B){
    if(!c||c.skip){cmds.push({type:'L',x:B.x,y:B.y});return;}
    cmds.push({type:'L',x:c.P1.x,y:c.P1.y});
    if(c.mode==='sharp')cmds.push({type:'L',x:c.B.x,y:c.B.y});
    else if(c.mode==='curve')cmds.push({type:'Q',cx:c.B.x,cy:c.B.y,x:c.P2.x,y:c.P2.y});
    else if(c.mode==='inverted')cmds.push({type:'Q',cx:c.P1.x+c.P2.x-c.B.x,cy:c.P1.y+c.P2.y-c.B.y,x:c.P2.x,y:c.P2.y});
    else cmds.push({type:'L',x:c.P2.x,y:c.P2.y});
  }
  function isBezierNode(point){return !!(point&&point.bezierMode&&point.bezierMode!=='sharp');}
  function expandCorners(points,closed){
    var cmds=[];if(!points||!points.length)return cmds;
    var n=points.length,hasBezier=points.some(isBezierNode);
    if(!hasBezier){
      if(n===1){cmds.push({type:'M',x:points[0].x,y:points[0].y});return cmds;}
      if(!closed){cmds.push({type:'M',x:points[0].x,y:points[0].y});for(var j=1;j<n-1;j++)emit(cmds,cornerAt(points,j,false),points[j]);cmds.push({type:'L',x:points[n-1].x,y:points[n-1].y});return cmds;}
      var c0=cornerAt(points,0,true);if(!c0||c0.skip)cmds.push({type:'M',x:points[0].x,y:points[0].y});else cmds.push({type:'M',x:c0.P2.x,y:c0.P2.y});
      for(var k=1;k<n;k++)emit(cmds,cornerAt(points,k,true),points[k]);
      if(!c0||c0.skip)cmds.push({type:'L',x:points[0].x,y:points[0].y});else emit(cmds,c0,points[0]);cmds.push({type:'Z'});return cmds;
    }
    function transition(index){if(isBezierNode(points[index]))return null;var c=cornerAt(points,index,closed);return c&&!c.skip?c:null;}
    function entry(index){var c=transition(index);return c?c.P1:points[index];}
    function exit(index){var c=transition(index);return c?c.P2:points[index];}
    function appendCorner(index){
      var c=transition(index);if(!c)return;
      if(c.mode==='sharp')cmds.push({type:'L',x:c.B.x,y:c.B.y},{type:'L',x:c.P2.x,y:c.P2.y});
      else if(c.mode==='curve')cmds.push({type:'Q',cx:c.B.x,cy:c.B.y,x:c.P2.x,y:c.P2.y});
      else if(c.mode==='inverted')cmds.push({type:'Q',cx:c.P1.x+c.P2.x-c.B.x,cy:c.P1.y+c.P2.y-c.B.y,x:c.P2.x,y:c.P2.y});
      else cmds.push({type:'L',x:c.P2.x,y:c.P2.y});
    }
    function appendEdge(fromIndex,toIndex){
      var from=points[fromIndex],to=points[toIndex],start=exit(fromIndex),end=entry(toIndex);
      if(isBezierNode(from)||isBezierNode(to)){
        var c1=isBezierNode(from)&&from.handleOut?from.handleOut:start;
        var c2=isBezierNode(to)&&to.handleIn?to.handleIn:end;
        cmds.push({type:'C',c1x:c1.x,c1y:c1.y,c2x:c2.x,c2y:c2.y,x:end.x,y:end.y});
      }else cmds.push({type:'L',x:end.x,y:end.y});
      appendCorner(toIndex);
    }
    if(n===1){cmds.push({type:'M',x:points[0].x,y:points[0].y});return cmds;}
    if(!closed){cmds.push({type:'M',x:points[0].x,y:points[0].y});for(var i=1;i<n;i++)appendEdge(i-1,i);return cmds;}
    cmds.push({type:'M',x:exit(0).x,y:exit(0).y});
    for(var e=1;e<n;e++)appendEdge(e-1,e);
    appendEdge(n-1,0);cmds.push({type:'Z'});return cmds;
  }
  function cloneNode(point){var copy=Object.assign({},point);if(point.handleIn)copy.handleIn={x:point.handleIn.x,y:point.handleIn.y};if(point.handleOut)copy.handleOut={x:point.handleOut.x,y:point.handleOut.y};if(point.bciOrigin)copy.bciOrigin=Object.assign({},point.bciOrigin);return copy;}
  function initialSymmetricHandles(points,index,closed){
    var n=neighbours(points,index,closed);if(!n)return null;
    var tangent=unit(n.next.x-n.prev.x,n.next.y-n.prev.y);
    if(Math.hypot(tangent.x,tangent.y)<1e-8)tangent=unit(n.toNext.x-n.toPrev.x,n.toNext.y-n.toPrev.y);
    if(Math.hypot(tangent.x,tangent.y)<1e-8)return null;
    var length=Math.min(DEFAULT_BCI_DISTANCE,Math.min(n.ab,n.bc)*.3);
    if(length<.001)return null;
    return {handleIn:{x:n.current.x-tangent.x*length,y:n.current.y-tangent.y*length},handleOut:{x:n.current.x+tangent.x*length,y:n.current.y+tangent.y*length},length:length};
  }
  function convertCornerToBezier(points,index,mode,closed){
    if(!Array.isArray(points)||!points[index]||mode==='sharp')return {converted:false,reason:'inactive'};
    var source=points[index];
    if(source.bciSplitId){source.bezierMode=mode;return {converted:true,alreadySplit:true,index:index};}
    var activeCornerEffect=!!source.corner&&['bevel','curve','inverted'].indexOf(source.corner)>=0;
    var existingBezier=(source.handleIn||source.handleOut)&&source.bezierMode!=='sharp';
    if(existingBezier&&!activeCornerEffect){
      if(mode==='angled'){source.bezierMode=mode;source.bciMode=mode;return {converted:true,existing:true,split:false,index:index,nodes:[source]};}
      var neighboursNow=neighbours(points,index,closed),outVector=source.handleOut?unit(source.handleOut.x-source.x,source.handleOut.y-source.y):null,inVector=source.handleIn?unit(source.x-source.handleIn.x,source.y-source.handleIn.y):null;
      var tangent=unit((outVector?outVector.x:0)+(inVector?inVector.x:0),(outVector?outVector.y:0)+(inVector?inVector.y:0));
      if(Math.hypot(tangent.x,tangent.y)<1e-8&&neighboursNow)tangent=unit(neighboursNow.toNext.x-neighboursNow.toPrev.x,neighboursNow.toNext.y-neighboursNow.toPrev.y);
      if(Math.hypot(tangent.x,tangent.y)<1e-8)tangent=outVector||inVector||{x:1,y:0};
      var currentIn=source.handleIn?dist(source,source.handleIn):0,currentOut=source.handleOut?dist(source,source.handleOut):0;
      if(mode==='symmetric-distance'||mode==='symmetric'){
        var fallback=initialSymmetricHandles(points,index,closed),defaultLength=fallback?fallback.length:.012;
        if(mode==='symmetric-distance'){var equalLength=(currentIn+currentOut)/2||defaultLength;currentIn=equalLength;currentOut=equalLength;}
        else {if(!currentIn)currentIn=currentOut||defaultLength;if(!currentOut)currentOut=currentIn||defaultLength;}
      }else {if(!currentIn)currentIn=0;if(!currentOut)currentOut=0;}
      source.handleIn={x:source.x-tangent.x*currentIn,y:source.y-tangent.y*currentIn};source.handleOut={x:source.x+tangent.x*currentOut,y:source.y+tangent.y*currentOut};source.bezierMode=mode;
      return {converted:true,existing:true,split:false,index:index,nodes:[source]};
    }
    if(!activeCornerEffect){
      source.bezierMode=mode;
      var initialHandles=(mode==='symmetric-distance'||mode==='symmetric')?initialSymmetricHandles(points,index,closed):null;
      source.handleIn=initialHandles?initialHandles.handleIn:{x:source.x,y:source.y};
      source.handleOut=initialHandles?initialHandles.handleOut:{x:source.x,y:source.y};
      return {converted:true,split:false,index:index,nodes:[source],distance:initialHandles?initialHandles.length:0};
    }
    var transition=cornerAt(points,index,closed);if(!transition||transition.skip)return {converted:false,reason:'missing-transition'};
    var distance=transition.distance,weight=distance/DEFAULT_BCI_DISTANCE,splitId='bci-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
    var p1={x:transition.P1.x,y:transition.P1.y},p2={x:transition.P2.x,y:transition.P2.y};
    var origin={x:source.x,y:source.y,cornerPinDistance:distance,bciWeight:weight,corner:source.corner};
    var first=cloneNode(source),second=cloneNode(source);
    [first,second].forEach(function(node,side){
      node.x=side?p2.x:p1.x;node.y=side?p2.y:p1.y;node.corner='sharp';node.nodeType='bci';node.bciNode=true;node.bciSplitId=splitId;node.bciSide=side?'outgoing':'incoming';node.bciRole=node.bciSide;node.bciOrigin=Object.assign({},origin);node.bciCornerMode=source.corner;node.bciMode=source.bciMode||source.corner||'sharp';node.bezierMode=mode;node.cornerPinDistance=distance;node.bciWeight=weight;delete node.cornerInfluence;delete node.handleIn;delete node.handleOut;
    });
    if(source.corner==='curve'||source.corner==='inverted'){
      var control=source.corner==='inverted'?{x:p1.x+p2.x-source.x,y:p1.y+p2.y-source.y}:{x:source.x,y:source.y};
      first.handleOut={x:p1.x+(control.x-p1.x)*2/3,y:p1.y+(control.y-p1.y)*2/3};
      second.handleIn={x:p2.x+(control.x-p2.x)*2/3,y:p2.y+(control.y-p2.y)*2/3};
    }
    points.splice(index,1,first,second);
    if(mode==='symmetric-distance'||mode==='symmetric'){
      [first,second].forEach(function(node){var nodeIndex=points.indexOf(node),handles=initialSymmetricHandles(points,nodeIndex,closed);if(handles){node.handleIn=handles.handleIn;node.handleOut=handles.handleOut;}});
    }
    return {converted:true,split:true,index:index,secondIndex:index+1,splitId:splitId,nodes:[first,second],distance:distance,cornerMode:source.corner};
  }
  global.StudioPathCorners={expandCorners:expandCorners,frameCorner:frame,DEFAULT_BCI_DISTANCE:DEFAULT_BCI_DISTANCE,cornerControlPoint:function(points,index,closed){return bciData(points,index,closed!==false);},maxInfluenceDistance:function(points,index,closed){var data=bciData(points,index,closed!==false);return data?data.maxDistance:0;},convertCornerToBezier:convertCornerToBezier};
})(typeof window !== 'undefined' ? window : globalThis);
