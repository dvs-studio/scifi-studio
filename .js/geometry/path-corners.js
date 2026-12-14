(function (global) {
  'use strict';
  var DEFAULT_BCI_DISTANCE = 0.022;
  function dist(a,b){return Math.hypot(b.x-a.x,b.y-a.y);}
  function unit(x,y){var n=Math.hypot(x,y);return n>1e-9?{x:x/n,y:y/n}:{x:0,y:0};}
  function neighbours(points,index,closed){
    var count=points?points.length:0;
    if(count<3||index<0||index>=count)return null;
    var prev=closed?points[(index-1+count)%count]:(index>0?points[index-1]:null);
    var next=closed?points[(index+1)%count]:(index<count-1?points[index+1]:null);
    if(!prev||!next)return null;
    var current=points[index],ab=dist(prev,current),bc=dist(current,next);
    if(ab<1e-7||bc<1e-7)return null;
    return {prev:prev,current:current,next:next,ab:ab,bc:bc,toPrev:unit(prev.x-current.x,prev.y-current.y),toNext:unit(next.x-current.x,next.y-current.y)};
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
  function expandCorners(points,closed){
    var cmds=[];if(!points||!points.length)return cmds;
    if(points.some(function(p){return p&&(p.handleIn||p.handleOut);})){
      var count=points.length;cmds.push({type:'M',x:points[0].x,y:points[0].y});
      for(var i=0;i<(closed?count:count-1);i++){
        var from=points[i],to=points[(i+1)%count];
        if(from.handleOut||to.handleIn){var h1=from.handleOut||from,h2=to.handleIn||to;cmds.push({type:'C',c1x:h1.x,c1y:h1.y,c2x:h2.x,c2y:h2.y,x:to.x,y:to.y});}
        else cmds.push({type:'L',x:to.x,y:to.y});
      }
      if(closed)cmds.push({type:'Z'});return cmds;
    }
    var n=points.length;if(n===1){cmds.push({type:'M',x:points[0].x,y:points[0].y});return cmds;}
    if(!closed){cmds.push({type:'M',x:points[0].x,y:points[0].y});for(var j=1;j<n-1;j++)emit(cmds,cornerAt(points,j,false),points[j]);cmds.push({type:'L',x:points[n-1].x,y:points[n-1].y});return cmds;}
    var c0=cornerAt(points,0,true);if(!c0||c0.skip)cmds.push({type:'M',x:points[0].x,y:points[0].y});else cmds.push({type:'M',x:c0.P2.x,y:c0.P2.y});
    for(var k=1;k<n;k++)emit(cmds,cornerAt(points,k,true),points[k]);
    if(!c0||c0.skip)cmds.push({type:'L',x:points[0].x,y:points[0].y});else emit(cmds,c0,points[0]);cmds.push({type:'Z'});return cmds;
  }
  function cloneNode(point){var copy=Object.assign({},point);if(point.handleIn)copy.handleIn={x:point.handleIn.x,y:point.handleIn.y};if(point.handleOut)copy.handleOut={x:point.handleOut.x,y:point.handleOut.y};if(point.bciOrigin)copy.bciOrigin=Object.assign({},point.bciOrigin);return copy;}
  function convertCornerToBezier(points,index,mode,closed){
    if(!Array.isArray(points)||!points[index]||mode==='sharp')return {converted:false,reason:'inactive'};
    var source=points[index];
    if(source.bciSplitId){source.bciMode=mode;source.bezierMode=mode;return {converted:true,alreadySplit:true,index:index};}
    var existingBezier=(source.handleIn||source.handleOut)&&source.bezierMode!=='sharp';
    if(existingBezier){
      if(mode==='angled'){source.bezierMode=mode;source.bciMode=mode;return {converted:true,existing:true,split:false,index:index,nodes:[source]};}
      var neighboursNow=neighbours(points,index,closed),outVector=source.handleOut?unit(source.handleOut.x-source.x,source.handleOut.y-source.y):null,inVector=source.handleIn?unit(source.x-source.handleIn.x,source.y-source.handleIn.y):null;
      var tangent=unit((outVector?outVector.x:0)+(inVector?inVector.x:0),(outVector?outVector.y:0)+(inVector?inVector.y:0));
      if(Math.hypot(tangent.x,tangent.y)<1e-8&&neighboursNow)tangent=unit(neighboursNow.toNext.x-neighboursNow.toPrev.x,neighboursNow.toNext.y-neighboursNow.toPrev.y);
      if(Math.hypot(tangent.x,tangent.y)<1e-8)tangent=outVector||inVector||{x:1,y:0};
      var currentIn=source.handleIn?dist(source,source.handleIn):0,currentOut=source.handleOut?dist(source,source.handleOut):0;
      if(mode==='symmetric-distance'){var equalLength=(currentIn+currentOut)/2||Math.min(.022,(neighboursNow?Math.min(neighboursNow.ab,neighboursNow.bc):.04)*.3);currentIn=equalLength;currentOut=equalLength;}
      else {if(!currentIn)currentIn=currentOut||.012;if(!currentOut)currentOut=currentIn||.012;}
      source.handleIn={x:source.x-tangent.x*currentIn,y:source.y-tangent.y*currentIn};source.handleOut={x:source.x+tangent.x*currentOut,y:source.y+tangent.y*currentOut};source.bezierMode=mode;source.bciMode=mode;
      return {converted:true,existing:true,split:false,index:index,nodes:[source]};
    }
    var data=bciData(points,index,closed);if(!data)return {converted:false,reason:'missing-neighbour'};
    var distance=data.distance,weight=distance/DEFAULT_BCI_DISTANCE;
    var activeCornerEffect=!!source.corner&&source.corner!=='sharp'&&['bevel','curve','inverted'].indexOf(source.corner)>=0;
    if(distance>DEFAULT_BCI_DISTANCE+1e-6||activeCornerEffect){
      var splitId='bci-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
      var p1={x:source.x+data.toPrev.x*distance,y:source.y+data.toPrev.y*distance},p2={x:source.x+data.toNext.x*distance,y:source.y+data.toNext.y*distance};
      var c1={x:p1.x+(source.x-p1.x)*2/3,y:p1.y+(source.y-p1.y)*2/3},c2={x:p2.x+(source.x-p2.x)*2/3,y:p2.y+(source.y-p2.y)*2/3};
      var origin={x:source.x,y:source.y,cornerPinDistance:distance,bciWeight:weight,corner:source.corner||'sharp'};
      var first=cloneNode(source),second=cloneNode(source);
      [first,second].forEach(function(node,side){
        node.x=side?p2.x:p1.x;node.y=side?p2.y:p1.y;node.corner='sharp';node.nodeType='bci';node.bciNode=true;node.bciSplitId=splitId;node.bciSide=side?'outgoing':'incoming';node.bciRole=node.bciSide;node.bciOrigin=Object.assign({},origin);node.bciMode=mode;node.bezierMode='angled';node.cornerPinDistance=distance;node.bciWeight=weight;delete node.cornerInfluence;
      });
      delete first.handleIn;first.handleOut=c1;second.handleIn=c2;delete second.handleOut;
      points.splice(index,1,first,second);return {converted:true,split:true,index:index,secondIndex:index+1,splitId:splitId,nodes:[first,second],distance:distance};
    }
    var tangent=unit(data.toNext.x-data.toPrev.x,data.toNext.y-data.toPrev.y),inLength=Math.min(distance*.58,data.ab*.42),outLength=Math.min(distance*.58,data.bc*.42),handleIn,handleOut;
    if(mode==='angled'){handleIn={x:source.x+data.toPrev.x*inLength,y:source.y+data.toPrev.y*inLength};handleOut={x:source.x+data.toNext.x*outLength,y:source.y+data.toNext.y*outLength};}
    else {if(Math.hypot(tangent.x,tangent.y)<1e-8)tangent=unit(data.toNext.x,data.toNext.y);if(mode==='symmetric'){inLength=distance*.42;outLength=distance*.72;}else inLength=outLength=Math.min(distance*.58,Math.min(data.ab,data.bc)*.42);handleIn={x:source.x-tangent.x*inLength,y:source.y-tangent.y*inLength};handleOut={x:source.x+tangent.x*outLength,y:source.y+tangent.y*outLength};}
    source.bezierMode=mode;source.bciMode=mode;source.cornerPinDistance=distance;source.bciWeight=weight;source.handleIn=handleIn;source.handleOut=handleOut;
    return {converted:true,split:false,index:index,nodes:[source],distance:distance};
  }
  global.StudioPathCorners={expandCorners:expandCorners,frameCorner:frame,DEFAULT_BCI_DISTANCE:DEFAULT_BCI_DISTANCE,cornerControlPoint:function(points,index,closed){return bciData(points,index,closed!==false);},maxInfluenceDistance:function(points,index,closed){var data=bciData(points,index,closed!==false);return data?data.maxDistance:0;},convertCornerToBezier:convertCornerToBezier};
})(typeof window !== 'undefined' ? window : globalThis);
