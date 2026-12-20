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
    var turn=Math.abs(cross)/(n.ab*n.bc);
    var alignment=n.toPrev.x*n.toNext.x+n.toPrev.y*n.toNext.y;
    /* A BCI pin is meaningful only for a genuine, non-collinear corner. */
    if(turn<1e-6||alignment>0.999999||alignment< -0.999999)return null;
    if(Math.hypot(bx,by)<1e-7)return null;
    var direction=unit(bx,by),maxDistance=Math.max(.002,Math.min(n.ab,n.bc)*.45),point=n.current,dot=Math.max(-1,Math.min(1,alignment));
    var weight=Number.isFinite(Number(point.bciWeight))?Number(point.bciWeight):(Number.isFinite(Number(point.cornerInfluence))?Number(point.cornerInfluence):1);
    var requested=Number.isFinite(Number(point.cornerPinDistance))?Math.max(0,Number(point.cornerPinDistance)):DEFAULT_BCI_DISTANCE*Math.max(.2,weight||1);
    var distance=Math.max(0,Math.min(maxDistance,requested)),handleDistance=distance*Math.cos(Math.acos(dot)/2);
    return {x:point.x+direction.x*handleDistance,y:point.y+direction.y*handleDistance,direction:direction,distance:distance,handleDistance:handleDistance,maxDistance:maxDistance,prev:n.prev,current:point,next:n.next,toPrev:n.toPrev,toNext:n.toNext,ab:n.ab,bc:n.bc};
  }
  function frame(prev,B,next){
    var ab=dist(prev,B),bc=dist(B,next);if(ab<1e-4||bc<1e-4)return {skip:true,B:B};
    var mode=B.corner||B.mode||'sharp',d=mode==='chamfer'?Math.min(.48*Math.min(ab,bc),.12):Math.min(.35*Math.min(ab,bc),.08);
    if(Number.isFinite(Number(B.cornerPinDistance)))d=Math.max(0,Number(B.cornerPinDistance));
    else {var influence=Number(B.cornerInfluence);if(Number.isFinite(influence))d*=Math.max(0,Math.min(2.5,influence));}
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
  function isBezierNode(point){return !!(point&&point.controlMode!=='bci'&&point.bezierMode&&point.bezierMode!=='sharp');}
  function activeBezierHandle(point,side){if(!isBezierNode(point))return null;var handle=point[side];if(!handle||!Number.isFinite(handle.x)||!Number.isFinite(handle.y)||Math.hypot(handle.x-point.x,handle.y-point.y)<1e-8)return null;return handle;}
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
      var outgoingHandle=activeBezierHandle(from,'handleOut'),incomingHandle=activeBezierHandle(to,'handleIn');
      var usesCurveOut=!!outgoingHandle||!!from.booleanCurveOut,usesCurveIn=!!incomingHandle||!!to.booleanCurveIn;
      if(usesCurveOut||usesCurveIn){
        var c1=usesCurveOut?(outgoingHandle||from.handleOut||start):start;
        var c2=usesCurveIn?(incomingHandle||to.handleIn||end):end;
        if(Math.hypot(c1.x-start.x,c1.y-start.y)<1e-8&&Math.hypot(c2.x-end.x,c2.y-end.y)<1e-8)cmds.push({type:'L',x:end.x,y:end.y});
        else cmds.push({type:'C',c1x:c1.x,c1y:c1.y,c2x:c2.x,c2y:c2.y,x:end.x,y:end.y});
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
    if(source.bciSplitId){source.bezierMode=mode;source.controlMode='bezier';return {converted:true,alreadySplit:true,index:index};}
    if(source.bezierRepresentation&&Array.isArray(source.bezierRepresentation)&&source.bezierRepresentation.length===2){var restoredPair=source.bezierRepresentation.map(cloneNode);restoredPair.forEach(function(node){node.controlMode='bezier';node.bciSourceNode=cloneNode(source);delete node.bciSourceNode.bezierRepresentation;});points.splice(index,1,restoredPair[0],restoredPair[1]);return {converted:true,split:true,index:index,secondIndex:index+1,splitId:restoredPair[0].bciSplitId,nodes:restoredPair,restored:true};}
    var extendedInfluence=Number(source.cornerPinDistance)>DEFAULT_BCI_DISTANCE+1e-8,effectiveCornerMode=source.corner||source.mode||(extendedInfluence?'bevel':'sharp'),transition=cornerAt(points,index,closed),activeCornerEffect=['bevel','curve','inverted'].indexOf(effectiveCornerMode)>=0&&(!!source.corner||!!source.mode||extendedInfluence);
    var existingBezier=(source.handleIn||source.handleOut)&&source.bezierMode!=='sharp';
    if(existingBezier&&!activeCornerEffect){
      if(mode==='angled'){source.bezierMode=mode;source.controlMode='bezier';return {converted:true,existing:true,split:false,index:index,nodes:[source]};}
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
      source.handleIn={x:source.x-tangent.x*currentIn,y:source.y-tangent.y*currentIn};source.handleOut={x:source.x+tangent.x*currentOut,y:source.y+tangent.y*currentOut};source.bezierMode=mode;source.controlMode='bezier';
      return {converted:true,existing:true,split:false,index:index,nodes:[source]};
    }
    if(!activeCornerEffect){
      source.bezierMode=mode;source.controlMode='bezier';
      var initialHandles=(mode==='symmetric-distance'||mode==='symmetric')?initialSymmetricHandles(points,index,closed):null;
      source.handleIn=initialHandles?initialHandles.handleIn:{x:source.x,y:source.y};
      source.handleOut=initialHandles?initialHandles.handleOut:{x:source.x,y:source.y};
      return {converted:true,split:false,index:index,nodes:[source],distance:initialHandles?initialHandles.length:0};
    }
    if(!transition||transition.skip)return {converted:false,reason:'missing-transition'};
    var distance=transition.distance,weight=distance/DEFAULT_BCI_DISTANCE,splitId='bci-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
    var p1={x:transition.P1.x,y:transition.P1.y},p2={x:transition.P2.x,y:transition.P2.y};
    source.corner=effectiveCornerMode;
    var origin={x:source.x,y:source.y,cornerPinDistance:distance,bciWeight:weight,corner:effectiveCornerMode};
    var sourceSnapshot=cloneNode(source),first=cloneNode(source),second=cloneNode(source);sourceSnapshot.nodeId=sourceSnapshot.nodeId||('node-'+splitId+'-source');
    var originalHandleIn=source.handleIn?cloneNode(source.handleIn):null,originalHandleOut=source.handleOut?cloneNode(source.handleOut):null;
    [first,second].forEach(function(node,side){
      node.sourceNodeId=sourceSnapshot.nodeId;node.nodeId=sourceSnapshot.nodeId+':'+(side?'outgoing':'incoming');node.x=side?p2.x:p1.x;node.y=side?p2.y:p1.y;node.corner='sharp';node.nodeType='bci';node.bciNode=true;node.bciSplitId=splitId;node.bciSide=side?'outgoing':'incoming';node.bciRole=node.bciSide;node.bciOrigin=Object.assign({},origin);node.bciCornerMode=source.corner;node.bciMode=source.bciMode||source.corner||'sharp';node.bezierMode=mode;node.controlMode='bezier';node.cornerPinDistance=distance;node.bciWeight=weight;node.bciSourceNode=cloneNode(sourceSnapshot);delete node.cornerInfluence;delete node.handleIn;delete node.handleOut;
      if(side===0&&originalHandleIn)node.handleIn={x:originalHandleIn.x+(p1.x-source.x),y:originalHandleIn.y+(p1.y-source.y)};
      if(side===1&&originalHandleOut)node.handleOut={x:originalHandleOut.x+(p2.x-source.x),y:originalHandleOut.y+(p2.y-source.y)};
    });
    if(source.corner==='curve'||source.corner==='inverted'){
      var control=source.corner==='inverted'?{x:p1.x+p2.x-source.x,y:p1.y+p2.y-source.y}:{x:source.x,y:source.y};
      first.handleOut={x:p1.x+(control.x-p1.x)*2/3,y:p1.y+(control.y-p1.y)*2/3};
      second.handleIn={x:p2.x+(control.x-p2.x)*2/3,y:p2.y+(control.y-p2.y)*2/3};
    }else if(source.corner==='bevel'){first.handleOut={x:p1.x,y:p1.y};second.handleIn={x:p2.x,y:p2.y};}
    points.splice(index,1,first,second);
    if(mode==='symmetric-distance'||mode==='symmetric'){
      [first,second].forEach(function(node){var nodeIndex=points.indexOf(node),handles=initialSymmetricHandles(points,nodeIndex,closed);if(handles){node.handleIn=handles.handleIn;node.handleOut=handles.handleOut;}});
    }
    var pairBackup=[cloneNode(first),cloneNode(second)];pairBackup.forEach(function(node){delete node.bciSourceNode;});sourceSnapshot.bezierRepresentation=pairBackup;
    first.bciSourceNode=cloneNode(sourceSnapshot);second.bciSourceNode=cloneNode(sourceSnapshot);
    return {converted:true,split:true,index:index,secondIndex:index+1,splitId:splitId,nodes:[first,second],distance:distance,cornerMode:source.corner};
  }
  function restoreCornerFromBezier(points,index,closed){
    if(!Array.isArray(points)||!points[index])return {restored:false,reason:'missing-node'};
    var point=points[index];if(!point.bciSplitId){point.controlMode='bci';return {restored:true,split:false,index:index};}
    var pairIndex=-1,first=null,second=null;
    if(point.bciSide==='incoming'&&points[index+1]&&points[index+1].bciSplitId===point.bciSplitId){pairIndex=index;first=point;second=points[index+1];}
    else if(point.bciSide==='outgoing'&&points[index-1]&&points[index-1].bciSplitId===point.bciSplitId){pairIndex=index-1;first=points[index-1];second=point;}
    if(pairIndex<0||!first||!second||first.bciSide!=='incoming'||second.bciSide!=='outgoing')return {restored:false,reason:'split-pair-not-adjacent'};
    var source=first.bciSourceNode||second.bciSourceNode;if(!source)return {restored:false,reason:'missing-bci-source'};
    var backup=source.bezierRepresentation||[],savedFirst=backup[0],savedSecond=backup[1],tolerance=.0005;
    function samePoint(a,b){return !!a&&!!b&&Math.hypot(a.x-b.x,a.y-b.y)<1e-7;}
    function sameHandle(a,b){return (!a&&!b)||(samePoint(a,b));}
    var untouched=savedFirst&&savedSecond&&samePoint(first,savedFirst)&&samePoint(second,savedSecond)&&sameHandle(first.handleIn,savedFirst.handleIn)&&sameHandle(first.handleOut,savedFirst.handleOut)&&sameHandle(second.handleIn,savedSecond.handleIn)&&sameHandle(second.handleOut,savedSecond.handleOut);
    var restored=cloneNode(source);
    if(!untouched){
      if(['curve','inverted'].indexOf(source.corner)<0||!first.handleOut||!second.handleIn||!sameHandle(first.handleIn,savedFirst&&savedFirst.handleIn)||!sameHandle(second.handleOut,savedSecond&&savedSecond.handleOut))return {restored:false,reason:'edited-bezier-preserved',message:'The edited cubic is not a compatible single BCI corner; its Bézier geometry was preserved.'};
      var q1={x:first.x+1.5*(first.handleOut.x-first.x),y:first.y+1.5*(first.handleOut.y-first.y)},q2={x:second.x+1.5*(second.handleIn.x-second.x),y:second.y+1.5*(second.handleIn.y-second.y)};
      if(Math.hypot(q1.x-q2.x,q1.y-q2.y)>tolerance)return {restored:false,reason:'cubic-not-quadratic',message:'The edited cubic cannot be reduced to one quadratic BCI corner within the 0.0005 normalized-unit tolerance; the Bézier geometry was preserved.'};
      var q={x:(q1.x+q2.x)/2,y:(q1.y+q2.y)/2};
      if(source.corner==='curve'){restored.x=q.x;restored.y=q.y;}else{restored.x=first.x+second.x-q.x;restored.y=first.y+second.y-q.y;}
      var candidate=points.slice();candidate.splice(pairIndex,2,restored);var frameNow=cornerAt(candidate,pairIndex,closed!==false);
      if(!frameNow||frameNow.skip||Math.hypot(frameNow.P1.x-first.x,frameNow.P1.y-first.y)>tolerance||Math.hypot(frameNow.P2.x-second.x,frameNow.P2.y-second.y)>tolerance)return {restored:false,reason:'bci-frame-mismatch',message:'The reduced quadratic does not preserve the current BCI transition endpoints; the Bézier geometry was preserved.'};
    }
    restored.controlMode='bci';delete restored.bezierRepresentation;points.splice(pairIndex,2,restored);
    return {restored:true,split:true,index:pairIndex,node:restored,exact:untouched};
  }
  function flattenCommands(commands,tolerance){
    var result=[],current=null,subStart=null,tol=tolerance||0.001;
    function add(p){if(current)result.push({a:current,b:p});current=p;}
    function mid(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
    function flatEnough(p0,p1,p2,p3){var dx=p3.x-p0.x,dy=p3.y-p0.y,len=Math.hypot(dx,dy)||1;return Math.max(Math.abs(dy*p1.x-dx*p1.y+p3.x*p0.y-p3.y*p0.x)/len,Math.abs(dy*p2.x-dx*p2.y+p3.x*p0.y-p3.y*p0.x)/len)<=tol;}
    function cubic(p0,p1,p2,p3,depth){if(depth>=12||flatEnough(p0,p1,p2,p3)){add(p3);return;}var a=mid(p0,p1),b=mid(p1,p2),c=mid(p2,p3),d=mid(a,b),e=mid(b,c),m=mid(d,e);cubic(p0,a,d,m,depth+1);cubic(m,e,c,p3,depth+1);}
    function quad(p0,p1,p2,depth){if(depth>=12){add(p2);return;}var d=mid(p0,p1),e=mid(p1,p2),m=mid(d,e);var chord=mid(p0,p2);if(Math.hypot(m.x-chord.x,m.y-chord.y)<=tol){add(p2);return;}quad(p0,d,m,depth+1);quad(m,e,p2,depth+1);}
    commands.forEach(function(c){if(c.type==='M'){current={x:c.x,y:c.y};subStart=current;}else if(c.type==='L'){add({x:c.x,y:c.y});}else if(c.type==='Q'&&current){quad(current,{x:c.cx,y:c.cy},{x:c.x,y:c.y},0);}else if(c.type==='C'&&current){cubic(current,{x:c.c1x,y:c.c1y},{x:c.c2x,y:c.c2y},{x:c.x,y:c.y},0);}else if(c.type==='Z'&&current&&subStart){add(subStart);current=subStart;}});
    return result;
  }
  function segmentCross(a,b,c,d){var cross=function(p,q,r){return (q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);};var ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);return ab1*ab2< -1e-12&&cd1*cd2< -1e-12;}
  function selfIntersectionCount(points,closed){var commands=expandCorners(points,closed),segments=flattenCommands(commands,.001),count=0;for(var i=0;i<segments.length;i++)for(var j=i+1;j<segments.length;j++){if(j===i+1||(closed&&i===0&&j===segments.length-1))continue;if(segmentCross(segments[i].a,segments[i].b,segments[j].a,segments[j].b))count++;}return count;}
  function cubicPoint(a,b,c,d,t){var mt=1-t,mt2=mt*mt,t2=t*t;return {x:mt2*mt*a.x+3*mt2*t*b.x+3*mt*t2*c.x+t2*t*d.x,y:mt2*mt*a.y+3*mt2*t*b.y+3*mt*t2*c.y+t2*t*d.y};}
  function sampleCubicByLength(a,b,c,d,subdivisions){
    var steps=64,table=[{t:0,p:{x:a.x,y:a.y},length:0}],total=0,previous=table[0].p;
    for(var i=1;i<=steps;i++){var t=i/steps,p=cubicPoint(a,b,c,d,t);total+=dist(previous,p);table.push({t:t,p:p,length:total});previous=p;}
    var samples=[];for(var k=1;k<subdivisions;k++){var target=total*k/subdivisions,lo=1;while(lo<table.length-1&&table[lo].length<target)lo++;var left=table[lo-1],right=table[lo],span=right.length-left.length,ratio=span>1e-12?(target-left.length)/span:0,t=left.t+(right.t-left.t)*ratio;samples.push(cubicPoint(a,b,c,d,t));}
    return samples;
  }
  function convertBezierNodesToBci(points,indices,subdivisions,closed){
    if(!Array.isArray(points)||!points.length)return {converted:false,reason:'empty-path'};
    var selected=new Set((indices||[]).filter(function(i){return Number.isInteger(i)&&i>=0&&i<points.length;}));
    if(!selected.size)return {converted:false,reason:'no-selected-nodes'};
    var count=Math.max(1,Math.min(64,Math.floor(Number(subdivisions)||1))),segmentSamples=new Map(),n=points.length,segmentCount=closed?n:n-1;
    for(var i=0;i<segmentCount;i++){
      var j=(i+1)%n;if(!selected.has(i)&&!selected.has(j))continue;
      var start=points[i],end=points[j],p0={x:start.x,y:start.y},p1=start.handleOut?{x:start.handleOut.x,y:start.handleOut.y}:p0,p3={x:end.x,y:end.y},p2=end.handleIn?{x:end.handleIn.x,y:end.handleIn.y}:p3;
      segmentSamples.set(i,count>1?sampleCubicByLength(p0,p1,p2,p3,count):[]);
      delete start.handleOut;delete end.handleIn;
    }
    var converted=[],mapped=new Map(),inserted=0;
    for(var index=0;index<n;index++){
      var original=cloneNode(points[index]);
      if(selected.has(index)){delete original.handleIn;delete original.handleOut;delete original.bciSplitId;delete original.bciSide;delete original.bciSourceNode;original.controlMode='bci';original.bezierMode='sharp';original.corner='sharp';original.bciMode='sharp';original.cornerPinDistance=0;original.bciWeight=1;original.cornerInfluence=1;}
      mapped.set(index,converted.length);converted.push(original);
      var samples=segmentSamples.get(index)||[];
      samples.forEach(function(sample){converted.push({x:sample.x,y:sample.y,nodeId:'bci-subdivision-'+Date.now().toString(36)+'-'+index+'-'+inserted++,corner:'sharp',bciMode:'sharp',controlMode:'bci',bezierMode:'sharp',cornerPinDistance:0,bciWeight:1,cornerInfluence:1});});
    }
    return {converted:true,points:converted,indexMap:Array.from({length:n},function(_,index){return mapped.get(index);}),selectedIndices:Array.from(selected).map(function(index){return mapped.get(index);}),inserted:inserted,subdivisions:count};
  }
  global.StudioPathCorners={expandCorners:expandCorners,frameCorner:frame,DEFAULT_BCI_DISTANCE:DEFAULT_BCI_DISTANCE,cornerControlPoint:function(points,index,closed){return bciData(points,index,closed!==false);},maxInfluenceDistance:function(points,index,closed){var data=bciData(points,index,closed!==false);return data?data.maxDistance:0;},convertCornerToBezier:convertCornerToBezier,restoreCornerFromBezier:restoreCornerFromBezier,convertBezierNodesToBci:convertBezierNodesToBci,selfIntersectionCount:selfIntersectionCount};
})(typeof window !== 'undefined' ? window : globalThis);
