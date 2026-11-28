(function(global){
'use strict';
var root=document.getElementById('board-studio');if(!root)return;
var canvas=root.querySelector('#board-canvas'),ctx=canvas.getContext('2d'),stage=root.querySelector('#canvas-stage');
var aborter=new AbortController(),observer=null,nextId=1;
var procedureCanvas=document.createElement('canvas'),procedureContext=procedureCanvas.getContext('2d');
var state={
 name:'Untitled circuit study',mode:'physical',width:160,height:100,padding:6,seed:48271,count:12,
 colors:{board:'#17302d',bus:'#d5a05e',accent:'#78d9ba'},
 tool:'select',nodeMode:'curve',grid:true,snap:true,wrapGuides:false,zoom:1,panX:0,panY:0,spaceHeld:false,panning:null,
 paths:[],holes:[],components:[],cutters:[],stamps:[],connectors:[],scatter:[],labels:[],
 layers:{board:true,holes:true,procedural:true,cutters:true,handdrawn:true,stamps:true,connectors:true,scatter:true,componentText:true,labels:true},
 selectedId:null,selectedType:null,selectedVertex:-1,pendingStart:null,drawingCutter:null,drag:null,projectId:null,
 busWidth:1.8,cutterShape:'rectangle',stampShape:'ring',stampSize:.018,terminalKind:'pad',scatterSize:.006,labelText:'LABEL',labelSize:12
};
function uid(prefix){return prefix+'-'+Date.now().toString(36)+'-'+(nextId++).toString(36);}
function rng(seed){var n=seed>>>0;return function(){n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function announce(message){var el=root.querySelector('#status-message');if(el)el.textContent=message;}
function setText(selector,value){var el=root.querySelector(selector);if(el)el.textContent=value;}
function selected(){
 if(!state.selectedId)return null;
 var lists={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels};
 var list=lists[state.selectedType]||[];
 var object=list.find(function(item){return item.id===state.selectedId;});
 return object?{type:state.selectedType,object:object}:null;
}
function updateStatus(){
 setText('#status-mode',state.mode.toUpperCase());setText('#status-paths',state.paths.length);
 setText('#status-seed',state.seed);setText('#canvas-mode-label',state.mode==='physical'?'PHYSICAL BOARD':'SEAMLESS CANVAS');
 setText('#canvas-tool-label',state.tool.toUpperCase()+' TOOL');
 setText('#canvas-subtitle',state.mode==='physical'?state.width+' × '+state.height+' mm · physical board':'Seamless canvas · toroidal edge mode');
 var pad=root.querySelector('#padding-field');if(pad)pad.hidden=state.mode==='seamless';
 setText('#padding-value',state.padding);setText('#trace-count-value',state.count);
 setText('#zoom-value',Math.round(state.zoom*100)+'%');
}
function clearSelection(){state.selectedId=null;state.selectedType=null;state.selectedVertex=-1;state.drag=null;}
function selectObject(type,object,vertex){
 state.selectedType=object?type:null;state.selectedId=object?object.id:null;
 state.selectedVertex=typeof vertex==='number'?vertex:-1;
 root.querySelector('#selection-info').textContent=object?objectTitle(type,object):'Nothing selected. Choose a tool or select an object on the board.';
 renderObjectOptions();render();
}
function objectTitle(type,obj){
 var names={path:obj.kind==='handdrawn'?'Hand-drawn bus':'Procedural bus',hole:'Board hole',component:'Component marker',cutter:'Line cutter',stamp:'Line stamp',connector:'Connector terminal',scatter:'Scatter point',label:obj.kind==='componentText'?'Component text':'Manual label'};
 return names[type]+' · '+(obj.name||obj.label||obj.text||obj.id);
}
function buildPattern(){
 var random=rng(state.seed),paths=state.paths.filter(function(p){return p.kind!=='procedural';});
 var ix=state.mode==='physical'?clamp(state.padding/state.width,.015,.22):0;
 var iy=state.mode==='physical'?clamp(state.padding/state.height,.015,.22):0;
 var top=iy,bottom=1-iy,left=ix,right=1-ix;
 for(var i=0;i<state.count;i++){
  var lane=(i+1)/(state.count+1),y=top+lane*(bottom-top),amp=(bottom-top)/(state.count+1)*.30;
  var points=[{x:left,y:y,mode:'bevel'}];
  var segments=5+Math.floor(random()*3);
  for(var j=1;j<segments;j++){
   var x=left+(right-left)*(j/segments);
   points.push({x:x,y:clamp(y+(random()-.5)*amp,top+(bottom-top)*.10,bottom-(bottom-top)*.10),mode:'bevel'});
  }
  points.push({x:right,y:y,mode:'bevel'});
  paths.push({id:uid('bus'),kind:'procedural',name:'Trace '+String(i+1).padStart(2,'0'),points:points,width:.8+random()*1.15,color:state.colors.bus});
 }
 state.paths=paths;clearSelection();updateStatus();render();announce('Generated '+state.count+' procedural bus paths.');
}
function roundRect(c,x,y,w,h,r){
 c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function geometry(){
 var w=canvas.width,h=canvas.height,dpr=global.devicePixelRatio||1,pad=state.mode==='physical'?Math.min(w,h)*.105:12*dpr;
 var aw=Math.max(20,w-pad*2),ah=Math.max(20,h-pad*2),ratio=state.width/state.height,bw,bh;
 bw=aw;bh=bw/ratio;if(bh>ah){bh=ah;bw=bh*ratio;}bw*=state.zoom;bh*=state.zoom;
 return {x:(w-bw)/2+state.panX,y:(h-bh)/2+state.panY,w:bw,h:bh};
}
function toPixel(p,box){return {x:box.x+p.x*box.w,y:box.y+p.y*box.h};}
function toNormal(event,applySnap){
 var rect=canvas.getBoundingClientRect(),box=geometry(),dpr=global.devicePixelRatio||1;
 var x=(event.clientX-rect.left)*dpr,y=(event.clientY-rect.top)*dpr,nx=(x-box.x)/box.w,ny=(y-box.y)/box.h;
 if(state.snap&&applySnap!==false){nx=Math.round(nx/.025)*.025;ny=Math.round(ny/.025)*.025;}
 var padX=state.mode==='physical'?clamp(state.padding/state.width,.015,.22):0;
 var padY=state.mode==='physical'?clamp(state.padding/state.height,.015,.22):0;
 return {x:clamp(nx,padX,1-padX),y:clamp(ny,padY,1-padY)};
}
function distPointSegment(p,a,b){
 var dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
 if(!l)return Math.hypot(p.x-a.x,p.y-a.y);
 var t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/l,0,1);
 return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function findHit(point){
 var best=.032,hit=null;
 function consider(type,obj,d){if(d<best){best=d;hit={type:type,object:obj};}}
 state.paths.forEach(function(path){for(var i=0;i<path.points.length-1;i++)consider('path',path,distPointSegment(point,path.points[i],path.points[i+1]));});
 state.holes.forEach(function(o){consider('hole',o,Math.abs(Math.hypot(o.x-point.x,o.y-point.y)-(o.radius||.014)));});
 state.components.forEach(function(o){consider('component',o,Math.hypot(o.x-point.x,o.y-point.y));});
 state.cutters.forEach(function(o){var cx=(o.x1+o.x2)/2,cy=(o.y1+o.y2)/2;consider('cutter',o,Math.hypot(cx-point.x,cy-point.y));});
 state.stamps.forEach(function(o){consider('stamp',o,Math.hypot(o.x-point.x,o.y-point.y));});
 state.connectors.forEach(function(o){consider('connector',o,Math.hypot(o.x-point.x,o.y-point.y));});
 state.scatter.forEach(function(o){consider('scatter',o,Math.hypot(o.x-point.x,o.y-point.y));});
 state.labels.forEach(function(o){consider('label',o,Math.hypot(o.x-point.x,o.y-point.y));});
 return hit;
}
function nearestVertex(point,path){
 var index=-1,best=.05;
 path.points.forEach(function(p,i){var d=Math.hypot(p.x-point.x,p.y-point.y);if(d<best){best=d;index=i;}});
 return index;
}
function drawGrid(c,box){
 var unit=Math.max(12,(global.devicePixelRatio||1)*22),x0=box?box.x:0,y0=box?box.y:0,x1=box?box.x+box.w:canvas.width,y1=box?box.y+box.h:canvas.height;
 c.save();c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip();c.strokeStyle='rgba(130,174,157,.10)';c.lineWidth=1;
 for(var x=Math.floor(x0/unit)*unit;x<x1;x+=unit){c.beginPath();c.moveTo(x,y0);c.lineTo(x,y1);c.stroke();}
 for(var y=Math.floor(y0/unit)*unit;y<y1;y+=unit){c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.stroke();}
 c.restore();
}
function drawBoard(box){
 if(!state.layers.board)return;
 ctx.save();roundRect(ctx,box.x,box.y,box.w,box.h,Math.min(16,box.w*.025));ctx.fillStyle=state.colors.board;ctx.fill();
 ctx.strokeStyle='#56786c';ctx.lineWidth=2*(global.devicePixelRatio||1);ctx.stroke();
 ctx.strokeStyle='rgba(196,226,208,.20)';ctx.lineWidth=1;ctx.strokeRect(box.x+5,box.y+5,box.w-10,box.h-10);
 if(state.grid)drawGrid(ctx,box);
 if(state.mode==='physical'){[[box.x+13,box.y+13],[box.x+box.w-13,box.y+13],[box.x+13,box.y+box.h-13],[box.x+box.w-13,box.y+box.h-13]].forEach(function(p){ctx.beginPath();ctx.arc(p[0],p[1],4*(global.devicePixelRatio||1),0,Math.PI*2);ctx.fillStyle='#d8b477';ctx.fill();});}
 ctx.restore();
}
function drawPath(target,path,box,isSelected){
 if(!path.points||path.points.length<2)return;
 target.save();target.lineJoin='round';target.lineCap='round';target.beginPath();
 var first=toPixel(path.points[0],box);target.moveTo(first.x,first.y);
 for(var i=1;i<path.points.length-1;i++){
  var prev=path.points[i-1],p=path.points[i],next=path.points[i+1],mode=p.mode||'bevel';
  if(mode==='curve'||mode==='inverted'){
   var end={x:(p.x+next.x)/2,y:(p.y+next.y)/2};
   var cx=p.x,cy=p.y;
   if(mode==='inverted'){var mx=(prev.x+next.x)/2,my=(prev.y+next.y)/2;cx=p.x+(p.x-mx)*.45;cy=p.y+(p.y-my)*.45;}
   var cp=toPixel({x:cx,y:cy},box),ep=toPixel(end,box);target.quadraticCurveTo(cp.x,cp.y,ep.x,ep.y);
  }else if(mode==='bevel'){
   var a=toPixel({x:prev.x+(p.x-prev.x)*.82,y:prev.y+(p.y-prev.y)*.82},box);
   var b=toPixel({x:p.x+(next.x-p.x)*.18,y:p.y+(next.y-p.y)*.18},box);
   target.lineTo(a.x,a.y);target.lineTo(b.x,b.y);
  }else{var pt=toPixel(p,box);target.lineTo(pt.x,pt.y);}
 }
 var last=toPixel(path.points[path.points.length-1],box);target.lineTo(last.x,last.y);
 target.strokeStyle=isSelected?state.colors.accent:(path.color||state.colors.bus);
 target.lineWidth=(path.width||1.2)*(global.devicePixelRatio||1)*state.zoom;target.stroke();
 if(isSelected&&state.tool==='edit'){
  path.points.forEach(function(point,index){var p=toPixel(point,box),r=state.selectedVertex===index?6:4;
   target.beginPath();target.rect(p.x-r,p.y-r,r*2,r*2);target.fillStyle=state.selectedVertex===index?'#f0b86e':'#e5fff1';target.fill();target.strokeStyle='#24463e';target.lineWidth=1.2;target.stroke();
  });
 }else if(isSelected){
  [first,last].forEach(function(p){target.beginPath();target.arc(p.x,p.y,4*(global.devicePixelRatio||1),0,Math.PI*2);target.fillStyle='#e5fff1';target.fill();});
 }
 target.restore();
}
function drawProceduralLayer(box){
 if(procedureCanvas.width!==canvas.width||procedureCanvas.height!==canvas.height){procedureCanvas.width=canvas.width;procedureCanvas.height=canvas.height;}
 var off=procedureCanvas,oc=procedureContext;oc.clearRect(0,0,off.width,off.height);
 state.paths.filter(function(p){return p.kind==='procedural'&&state.layers.procedural;}).forEach(function(p){drawPath(oc,p,box,p.id===state.selectedId&&state.selectedType==='path');});
 if(state.layers.cutters&&state.cutters.length){
  oc.save();oc.globalCompositeOperation='destination-out';
  state.cutters.forEach(function(cut){oc.beginPath();if(cut.shape==='circle'){var center=toPixel({x:(cut.x1+cut.x2)/2,y:(cut.y1+cut.y2)/2},box),rx=Math.abs(cut.x2-cut.x1)*box.w/2,ry=Math.abs(cut.y2-cut.y1)*box.h/2;oc.ellipse(center.x,center.y,Math.max(2,rx),Math.max(2,ry),0,0,Math.PI*2);}else{var a=toPixel({x:Math.min(cut.x1,cut.x2),y:Math.min(cut.y1,cut.y2)},box),b=toPixel({x:Math.max(cut.x1,cut.x2),y:Math.max(cut.y1,cut.y2)},box);oc.rect(a.x,a.y,Math.max(3,b.x-a.x),Math.max(3,b.y-a.y));}oc.fill();});
  oc.restore();
 }
 ctx.drawImage(off,0,0);
}
function drawCutters(box){
 if(!state.layers.cutters)return;
 state.cutters.forEach(function(cut){var a=toPixel({x:cut.x1,y:cut.y1},box),b=toPixel({x:cut.x2,y:cut.y2},box);ctx.save();ctx.setLineDash([5,4]);ctx.lineWidth=1.2*(global.devicePixelRatio||1);ctx.strokeStyle=cut.id===state.selectedId?'#f0b86e':'rgba(223,128,120,.8)';
 if(cut.shape==='circle'){ctx.beginPath();ctx.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.max(2,Math.abs(b.x-a.x)/2),Math.max(2,Math.abs(b.y-a.y)/2),0,0,Math.PI*2);ctx.stroke();}
 else{ctx.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(3,Math.abs(b.x-a.x)),Math.max(3,Math.abs(b.y-a.y)));}
 ctx.restore();});
 if(state.drawingCutter){var a=toPixel(state.drawingCutter.start,box),b=toPixel(state.drawingCutter.end,box);ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle='#f0b86e';if(state.cutterShape==='circle'){ctx.beginPath();ctx.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.max(2,Math.abs(b.x-a.x)/2),Math.max(2,Math.abs(b.y-a.y)/2),0,0,Math.PI*2);ctx.stroke();}else ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.restore();}
}
function drawSimpleObjects(box){
 var dpr=global.devicePixelRatio||1;
 if(state.layers.holes)state.holes.forEach(function(o){var p=toPixel(o,box),r=(o.radius||.014)*Math.min(box.w,box.h);ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle='#081012';ctx.fill();ctx.strokeStyle=o.id===state.selectedId?'#78d9ba':'#e7bd7d';ctx.lineWidth=2*dpr;ctx.stroke();ctx.restore();});
 if(state.layers.stamps)state.stamps.forEach(function(o){var p=toPixel(o,box),r=(o.size||.018)*Math.min(box.w,box.h);ctx.save();ctx.strokeStyle=o.id===state.selectedId?'#78d9ba':'#d1b5ea';ctx.lineWidth=1.6*dpr;ctx.beginPath();if(o.shape==='square')ctx.rect(p.x-r,p.y-r,r*2,r*2);else ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();ctx.restore();});
 if(state.layers.connectors){
  state.components.forEach(function(o){var p=toPixel(o,box),w=(o.size||.045)*box.w,h=w*.72;ctx.save();ctx.fillStyle='#1a292c';ctx.strokeStyle=o.id===state.selectedId?'#78d9ba':'#b7c8be';ctx.lineWidth=1.4*dpr;roundRect(ctx,p.x-w/2,p.y-h/2,w,h,4);ctx.fill();ctx.stroke();ctx.fillStyle='#d3aa70';for(var k=-1;k<=1;k++){ctx.fillRect(p.x-w/2-3,p.y+k*h/3-1,4,2);ctx.fillRect(p.x+w/2-1,p.y+k*h/3-1,4,2);}ctx.fillStyle='#dce8df';ctx.font=(9*dpr)+'px ui-monospace';ctx.textAlign='center';ctx.fillText(o.label||'U?',p.x,p.y+h/2+12);ctx.restore();});
  state.connectors.forEach(function(o){var p=toPixel(o,box),r=(o.size||.012)*Math.min(box.w,box.h);ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle='#091113';ctx.fill();ctx.strokeStyle=o.id===state.selectedId?'#78d9ba':'#f0b86e';ctx.lineWidth=2*dpr;ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r*.42,0,Math.PI*2);ctx.strokeStyle='#f0b86e';ctx.stroke();ctx.restore();});
 }
 if(state.layers.scatter)state.scatter.forEach(function(o){var p=toPixel(o,box),r=(o.size||.006)*Math.min(box.w,box.h);ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.5,r),0,Math.PI*2);ctx.fillStyle=o.id===state.selectedId?'#78d9ba':'#8daaa2';ctx.fill();});
 if(state.layers.componentText||state.layers.labels)state.labels.forEach(function(o){if(o.kind==='componentText'&&!state.layers.componentText)return;if(o.kind!=='componentText'&&!state.layers.labels)return;var p=toPixel(o,box);ctx.save();ctx.fillStyle=o.color||'#e2e9e2';ctx.font=(o.size||12)*dpr+'px ui-monospace';ctx.textAlign='left';ctx.fillText(o.text||'LABEL',p.x,p.y);if(o.id===state.selectedId){ctx.strokeStyle='#78d9ba';ctx.strokeRect(p.x-3,p.y-(o.size||12)*dpr,p.x+String(o.text||'').length*7*dpr-p.x+6,(o.size||12)*dpr+5);}ctx.restore();});
}
function render(){
 if(!canvas||!canvas.isConnected)return;
 var rect=canvas.getBoundingClientRect(),dpr=Math.min(global.devicePixelRatio||1,2),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#0b1215';ctx.fillRect(0,0,w,h);
 var box=geometry();if(state.mode==='seamless'&&state.grid)drawGrid(ctx,null);
 drawBoard(box);drawProceduralLayer(box);
 if(state.layers.handdrawn)state.paths.filter(function(p){return p.kind==='handdrawn';}).forEach(function(p){drawPath(ctx,p,box,p.id===state.selectedId&&state.selectedType==='path');});
 drawCutters(box);drawSimpleObjects(box);
 if(state.wrapGuides&&state.mode==='seamless'){ctx.save();ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(120,217,186,.5)';ctx.strokeRect(box.x,box.y,box.w,box.h);ctx.restore();}
 if(state.pendingStart){var p=toPixel(state.pendingStart,box);ctx.beginPath();ctx.arc(p.x,p.y,6*dpr,0,Math.PI*2);ctx.strokeStyle=state.colors.accent;ctx.lineWidth=2*dpr;ctx.stroke();}
}
function resize(){render();}
if(global.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(stage);aborter.signal.addEventListener('abort',function(){if(observer)observer.disconnect();},{once:true});}else global.addEventListener('resize',resize,{signal:aborter.signal});
function setTool(tool){
 state.tool=tool;state.pendingStart=null;state.drawingCutter=null;state.drag=null;
 root.querySelectorAll('[data-tool]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-tool')===tool);});
 setText('#canvas-tool-label',tool.toUpperCase()+' TOOL');
 var help={
 select:'Select any path, hole, component, cutter, stamp, connector, scatter point, or label to inspect it.',
 move:'Drag an object to reposition it. Hold Space or middle-drag to pan the board.',
 edit:'Select a bus vertex and drag its handle. Set each handle to Curve, Inverted, or Bevel.',
 board:'Edit board dimensions, boundary padding, and the physical/seamless mode.',
 procedural:'Generate a deterministic procedural bus network. Change seed and path count in Tool Options.',
 bus:'Click a start point and an end point to draw a new hand-drawn bus. Press Escape to cancel.',
 cutter:'Drag a rectangle or ellipse across procedural buses. The cutter remains editable and does not alter source paths.',
 stamp:'Click the board to place a reusable ring or square line stamp.',
 hole:'Click to place a circular board cutout.',
 component:'Click to place a component marker. Replace the marker with a gallery PNG in a later placement workflow.',
 connector:'Click to place an independent terminal/pad. Change its name and type in Tool Options.',
 scatter:'Click to place an individual scatter point.',
 text:'Click to place component text.',
 label:'Click to place a manual label.'
 };
 setText('#shelf-help',help[tool]||'Choose a tool to create or modify a board element.');
 setText('#object-options-title',tool==='edit'?'Handle editor':tool==='procedural'?'Procedural bus controls':tool+' tool options');
 renderToolOptions();updateStatus();
}
function renderToolOptions(){
 var host=root.querySelector('#tool-options-content'),title=root.querySelector('#object-options-title'),picked=selected();
 title.textContent=picked?'Selected object · '+picked.type:'Tool options · '+state.tool;
 var html='';
 function field(label,id,value,type,extra){return '<div class="option-row"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+(type||'text')+'" value="'+String(value==null?'':value).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" '+(extra||'')+'></div>';}
 function selectField(label,id,value,options){return '<div class="option-row"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options.map(function(o){return '<option value="'+o[0]+'" '+(o[0]===value?'selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>';}
 function buttonGroup(label,values,active,attr){return '<div class="option-row"><label>'+label+'</label><div class="option-actions">'+values.map(function(v){return '<button type="button" data-'+attr+'="'+v[0]+'" class="'+(v[0]===active?'active':'')+'">'+v[1]+'</button>';}).join('')+'</div></div>';}
 if(picked){
  var o=picked.object,t=picked.type;
  if(t==='path'){
   html+=field('Object name','object-name',o.name||'Bus');
   html+=field('Line width · mm','object-width',o.width||1,'number','min="0.1" max="20" step="0.1"');
   html+=field('Line colour','object-color',o.color||state.colors.bus,'color');
   if(state.tool==='edit'||state.selectedVertex>=0){html+=buttonGroup('Selected handle mode',[['curve','Curve'],['inverted','Inverted'],['bevel','Bevel']],(o.points[state.selectedVertex]||{}).mode||state.nodeMode,'node-mode');html+='<p class="option-hint">Choose Edit handles, then drag an individual square handle on the selected bus.</p>';}
   html+='<div class="option-actions"><button type="button" data-object-action="add-node">Add point</button><button type="button" data-object-action="remove-node">Remove point</button></div>';
  }else if(t==='hole'){html+=field('Hole radius · board units','object-radius',o.radius||.014,'number','min="0.002" max="0.1" step="0.002"');}
  else if(t==='component'){html+=field('Reference / name','object-label',o.label||'U1');html+=field('Relative size','object-size',o.size||.045,'number','min="0.01" max="0.2" step="0.005');}
  else if(t==='connector'){html+=field('Terminal name','object-label',o.label||'PAD');html+=selectField('Terminal type','object-kind',o.kind||'pad',[['pad','Physical pad'],['terminal','Logical terminal']]);html+=field('Pad size','object-size',o.size||.012,'number','min="0.003" max="0.06" step="0.001"');}
  else if(t==='cutter'){html+=selectField('Cutter shape','object-shape',o.shape||'rectangle',[['rectangle','Rectangle'],['circle','Ellipse']]);html+='<div class="option-pair">'+field('Width · %','object-cutter-width',Math.abs(o.x2-o.x1)*100,'number','min="0.5" max="100" step="0.5"')+field('Height · %','object-cutter-height',Math.abs(o.y2-o.y1)*100,'number','min="0.5" max="100" step="0.5"')+'</div><p class="option-hint">This non-destructive mask affects procedural bus artwork only. Move it with the Move tool or edit its size here.</p>';}
  else if(t==='stamp'){html+=selectField('Stamp shape','object-shape',o.shape||'ring',[['ring','Ring'],['square','Square']]);html+=field('Stamp size','object-size',o.size||.018,'number','min="0.004" max="0.12" step="0.002"');}
  else if(t==='scatter'){html+=field('Point size','object-size',o.size||.006,'number','min="0.001" max="0.03" step="0.001"');}
  else if(t==='label'){html+=field('Text content','object-text',o.text||'LABEL');html+=field('Text size · px','object-size',o.size||12,'number','min="6" max="48" step="1');html+=field('Text colour','object-color',o.color||'#e2e9e2','color');}
 }else if(state.tool==='board'){
  html+='<p class="option-hint">Board settings are available in the Geometry and Appearance tabs. Select physical board or seamless canvas above.</p>';
  html+=field('Width · mm','board-width-tool',state.width,'number','min="30" max="500"');html+=field('Height · mm','board-height-tool',state.height,'number','min="30" max="500"');html+=field('Inner padding · mm','board-padding-tool',state.padding,'number','min="0" max="40" step="0.5"');
 }else if(state.tool==='procedural'){
  html+=field('Number of paths','tool-count',state.count,'number','min="1" max="80"');html+=field('Random seed','tool-seed',state.seed,'number');html+='<div class="option-actions"><button type="button" data-tool-action="generate">Generate network</button><button type="button" data-tool-action="clear-procedural">Clear procedural</button></div>';
 }else if(state.tool==='edit'){
  html+=buttonGroup('Handle mode',[['curve','Curve'],['inverted','Inverted'],['bevel','Bevel']],state.nodeMode,'node-mode');
  html+='<p class="option-hint">Select a bus first. Each square vertex handle can be moved independently; its mode controls how the adjoining segments are drawn.</p>';
 }else if(state.tool==='cutter'){
  html+=selectField('Cutter shape','tool-cutter-shape',state.cutterShape,[['rectangle','Rectangle'],['circle','Ellipse']]);
  html+='<p class="option-hint">Drag across the procedural bus layer to create an editable mask. Hand-drawn buses are unaffected.</p>';
 }else if(state.tool==='stamp'){
  html+=selectField('Stamp shape','tool-stamp-shape',state.stampShape,[['ring','Ring'],['square','Square']]);html+=field('Stamp size','tool-stamp-size',state.stampSize,'number','min="0.004" max="0.12" step="0.002"');
 }else if(state.tool==='connector'){
  html+=selectField('New connector type','tool-terminal-kind',state.terminalKind,[['pad','Physical pad'],['terminal','Logical terminal']]);
 }else if(state.tool==='bus'){
  html+=field('Bus width','tool-bus-width',state.busWidth,'number','min="0.1" max="12" step="0.1"');
  html+=selectField('Corner routing','tool-bus-routing','orthogonal',[['orthogonal','Orthogonal'],['diagonal','Direct diagonal']]);
 }else if(state.tool==='hole')html+='<p class="option-hint">Click on the board to place a circular cutout. Select it afterwards to edit its radius or move it.</p>';
 else if(state.tool==='component')html+='<p class="option-hint">Click the board to place a component marker. Component PNG placement and contact-pad definitions will connect to the shared Asset Gallery.</p>';
 else if(state.tool==='scatter')html+=field('New point size','tool-scatter-size',state.scatterSize,'number','min="0.001" max="0.03" step="0.001"');
 else if(state.tool==='text'||state.tool==='label')html+=field('New label text','tool-label-text',state.labelText);
 else html+='<p class="option-hint">Choose an object on the canvas or select a tool from the shelf.</p>';
 host.innerHTML=html||'<p class="option-hint">No additional controls for this selection.</p>';
}
function reflectControls(){
 ['board-width','board-width-tool'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=state.width;});
 ['board-height','board-height-tool'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=state.height;});
 ['board-padding','board-padding-tool'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=state.padding;});
 var count=root.querySelector('#trace-count');if(count)count.value=state.count;
 var seed=root.querySelector('#generator-seed');if(seed)seed.value=state.seed;
 var bc=root.querySelector('#board-color');if(bc)bc.value=state.colors.board;
 var bus=root.querySelector('#bus-color');if(bus)bus.value=state.colors.bus;
 var ac=root.querySelector('#accent-color');if(ac)ac.value=state.colors.accent;
 root.querySelector('#snap-toggle').checked=state.snap;root.querySelector('#wrap-toggle').checked=state.wrapGuides;
 root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===state.mode);});
 root.querySelector('#project-name').value=state.name;updateStatus();
}
function applyObjectField(idValue,value){
 var pick=selected(),o=pick?pick.object:null,n=Number(value);
 if(idValue==='tool-count')state.count=clamp(parseInt(value,10)||12,1,80);
 if(idValue==='tool-seed')state.seed=parseInt(value,10)||1;
 if(idValue==='tool-cutter-shape')state.cutterShape=value;
 if(idValue==='tool-stamp-shape')state.stampShape=value;
 if(idValue==='tool-stamp-size'&&Number.isFinite(n))state.stampSize=clamp(n,.004,.12);
 if(idValue==='tool-terminal-kind')state.terminalKind=value;
 if(idValue==='tool-bus-width'&&Number.isFinite(n))state.busWidth=clamp(n,.1,12);
 if(idValue==='tool-scatter-size'&&Number.isFinite(n))state.scatterSize=clamp(n,.001,.03);
 if(idValue==='tool-label-text')state.labelText=value;
 if(idValue==='board-width-tool'&&Number.isFinite(n))state.width=clamp(n,30,500);
 if(idValue==='board-height-tool'&&Number.isFinite(n))state.height=clamp(n,30,500);
 if(idValue==='board-padding-tool'&&Number.isFinite(n))state.padding=clamp(n,0,40);
 if(idValue==='board-width'&&Number.isFinite(n))state.width=clamp(n,30,500);
 if(idValue==='board-height'&&Number.isFinite(n))state.height=clamp(n,30,500);
 if(idValue==='board-padding'&&Number.isFinite(n))state.padding=clamp(n,0,40);
 if(idValue==='trace-count')state.count=clamp(parseInt(value,10)||12,1,80);
 if(idValue==='generator-seed')state.seed=parseInt(value,10)||1;
 if(idValue==='board-color')state.colors.board=value;
 if(idValue==='bus-color')state.colors.bus=value;
 if(idValue==='accent-color')state.colors.accent=value;
 if(idValue==='snap-toggle')state.snap=!!value;
 if(idValue==='wrap-toggle')state.wrapGuides=!!value;
 if(idValue==='project-name')state.name=value;
 if(o){
  if(idValue==='object-name')o.name=value;
  if(idValue==='object-width'&&Number.isFinite(n))o.width=clamp(n,.1,20);
  if(idValue==='object-color')o.color=value;
  if(idValue==='object-radius'&&Number.isFinite(n))o.radius=clamp(n,.002,.1);
  if(idValue==='object-size'&&Number.isFinite(n))o.size=clamp(n,.001,.2);
  if(idValue==='object-label')o.label=value;
  if(idValue==='object-text')o.text=value;
  if(idValue==='object-kind')o.kind=value;
  if(idValue==='object-shape')o.shape=value;
  if(pick.type==='cutter'&&idValue==='object-cutter-width'&&Number.isFinite(n)){var cx=(o.x1+o.x2)/2,half=clamp(n/100,.005,1)/2;o.x1=clamp(cx-half,0,1);o.x2=clamp(cx+half,0,1);}
  if(pick.type==='cutter'&&idValue==='object-cutter-height'&&Number.isFinite(n)){var cy=(o.y1+o.y2)/2,vhalf=clamp(n/100,.005,1)/2;o.y1=clamp(cy-vhalf,0,1);o.y2=clamp(cy+vhalf,0,1);}
  if(idValue==='object-name'||idValue==='object-label'||idValue==='object-text')root.querySelector('#selection-info').textContent=objectTitle(pick.type,o);
 }
 updateStatus();render();
}
function switchMode(mode){if(state.mode===mode)return;state.mode=mode;root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===mode);});buildPattern();render();}
function projectSnapshot(){
 return {id:state.projectId||uid('project'),name:root.querySelector('#project-name').value.trim()||'Untitled design',kind:'board-project',version:2,
 board:{mode:state.mode,width:state.width,height:state.height,padding:state.padding,seed:state.seed},appearance:state.colors,
 paths:state.paths,holes:state.holes,components:state.components,cutters:state.cutters,stamps:state.stamps,connectors:state.connectors,scatter:state.scatter,labels:state.labels,layers:state.layers};
}
function database(){return global.StudioDB||(global.parent&&global.parent.StudioDB)||null;}
function loadProjectList(){
 var db=database();if(!db)return;
 db.listProjects().then(function(items){var select=root.querySelector('#project-list'),old=select.value;select.innerHTML='<option value="">Choose a saved project…</option>';items.forEach(function(p){var opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.appendChild(opt);});if(items.some(function(p){return p.id===old;}))select.value=old;});
}
function saveProject(){
 var db=database();if(!db){announce('Database is not available in this browser.');return;}
 var data=projectSnapshot();db.saveProject(data).then(function(result){state.projectId=result.id;loadProjectList();announce('Project saved.');}).catch(function(error){announce('Save failed: '+error.message);});
}
function openProject(idValue){
 var db=database();if(!db||!idValue)return;
 db.loadProject(idValue).then(function(p){if(!p)return;state.projectId=p.id;state.name=p.name||'Untitled design';
 state.mode=p.board&&p.board.mode||'physical';state.width=p.board&&p.board.width||160;state.height=p.board&&p.board.height||100;state.padding=p.board&&p.board.padding||6;state.seed=p.board&&p.board.seed||48271;
 state.colors=p.appearance||state.colors;state.paths=p.paths||[];state.holes=p.holes||[];state.components=p.components||[];state.cutters=p.cutters||[];state.stamps=p.stamps||[];state.connectors=p.connectors||[];state.scatter=p.scatter||[];state.labels=p.labels||[];state.layers=Object.assign(state.layers,p.layers||{});
 clearSelection();reflectControls();renderObjectOptions();updateStatus();render();announce('Project opened.');}).catch(function(error){announce('Open failed: '+error.message);});
}
function exportPng(){
 render();canvas.toBlob(function(blob){if(!blob){announce('PNG export failed.');return;}var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(state.name||'board-design').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);announce('PNG exported.');},'image/png');
}
function updateObjectPosition(obj,dx,dy,type){
 if(type==='path')obj.points.forEach(function(p){p.x=clamp(p.x+dx,0,1);p.y=clamp(p.y+dy,0,1);});
 else if(type==='cutter'){obj.x1=clamp(obj.x1+dx,0,1);obj.x2=clamp(obj.x2+dx,0,1);obj.y1=clamp(obj.y1+dy,0,1);obj.y2=clamp(obj.y2+dy,0,1);}
 else{obj.x=clamp(obj.x+dx,0,1);obj.y=clamp(obj.y+dy,0,1);}
}
function finishCutter(){
 if(!state.drawingCutter)return;
 var a=state.drawingCutter.start,b=state.drawingCutter.end;
 if(Math.abs(a.x-b.x)>.003&&Math.abs(a.y-b.y)>.003){var cut={id:uid('cutter'),shape:state.cutterShape,x1:a.x,y1:a.y,x2:b.x,y2:b.y,name:'Cutter '+(state.cutters.length+1)};state.cutters.push(cut);selectObject('cutter',cut);announce('Non-destructive cutter created.');}
 state.drawingCutter=null;render();
}
canvas.addEventListener('pointerdown',function(e){
 if(e.button===1||state.spaceHeld){canvas.setPointerCapture(e.pointerId);state.panning={x:e.clientX,y:e.clientY};canvas.style.cursor='grabbing';return;}
 if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);
 var p=toNormal(e),hit=findHit(p);
 if(state.tool==='select'){if(hit)selectObject(hit.type,hit.object);else selectObject(null,null);return;}
 if(state.tool==='move'){
  if(hit){selectObject(hit.type,hit.object);state.drag={kind:'object',type:hit.type,object:hit.object,last:p};}else clearSelection();
  return;
 }
 if(state.tool==='edit'){
  if(hit&&hit.type==='path'){var vi=nearestVertex(p,hit.object);selectObject('path',hit.object,vi);if(vi>=0)state.drag={kind:'vertex',object:hit.object,index:vi};}
  else if(hit)selectObject(hit.type,hit.object);else selectObject(null,null);
  return;
 }
 if(state.tool==='bus'){
  if(!state.pendingStart){state.pendingStart=p;announce('Choose the end point for this hand-drawn bus. Press Escape to cancel.');}
  else{var a=state.pendingStart,b=p,pts;if(root.querySelector('#tool-bus-routing')&&root.querySelector('#tool-bus-routing').value==='diagonal')pts=[a,b];else pts=[a,{x:b.x,y:a.y},b];var path={id:uid('hand-bus'),kind:'handdrawn',name:'Hand bus '+(state.paths.filter(function(v){return v.kind==='handdrawn';}).length+1),points:pts,width:state.busWidth,color:state.colors.bus};if(Math.hypot(a.x-b.x,a.y-b.y)>.015){state.paths.push(path);selectObject('path',path);announce('Hand-drawn bus created.');}state.pendingStart=null;}
  render();return;
 }
 if(state.tool==='hole'){var hole={id:uid('hole'),x:p.x,y:p.y,radius:.014,name:'Hole '+(state.holes.length+1)};state.holes.push(hole);selectObject('hole',hole);announce('Board hole placed.');return;}
 if(state.tool==='component'){var comp={id:uid('component'),x:p.x,y:p.y,label:'U'+(state.components.length+1),size:.045};state.components.push(comp);selectObject('component',comp);announce('Component marker placed.');return;}
 if(state.tool==='connector'){var terminal={id:uid('terminal'),x:p.x,y:p.y,label:'PAD'+(state.connectors.length+1),kind:state.terminalKind,size:.012};state.connectors.push(terminal);selectObject('connector',terminal);announce('Independent terminal placed.');return;}
 if(state.tool==='scatter'){var dot={id:uid('scatter'),x:p.x,y:p.y,size:state.scatterSize};state.scatter.push(dot);selectObject('scatter',dot);announce('Scatter point placed.');return;}
 if(state.tool==='stamp'){var stamp={id:uid('stamp'),x:p.x,y:p.y,shape:state.stampShape,size:state.stampSize};state.stamps.push(stamp);selectObject('stamp',stamp);announce('Line stamp placed.');return;}
 if(state.tool==='text'||state.tool==='label'){var txt={id:uid('label'),x:p.x,y:p.y,text:state.labelText||'LABEL',size:state.labelSize,color:state.colors.accent,kind:state.tool==='text'?'componentText':'manual'};state.labels.push(txt);selectObject('label',txt);announce('Text object placed.');return;}
 if(state.tool==='cutter'){state.drawingCutter={start:p,end:p};render();return;}
},{signal:aborter.signal});
canvas.addEventListener('pointermove',function(e){
 if(state.panning){var dpr=global.devicePixelRatio||1;state.panX+=(e.clientX-state.panning.x)*dpr;state.panY+=(e.clientY-state.panning.y)*dpr;state.panning={x:e.clientX,y:e.clientY};render();}
 else if(state.drag){var p=toNormal(e,false);if(state.drag.kind==='vertex'){var path=state.drag.object.points[state.drag.index];path.x=p.x;path.y=p.y;}else if(state.drag.kind==='object'){var dx=p.x-state.drag.last.x,dy=p.y-state.drag.last.y;updateObjectPosition(state.drag.object,dx,dy,state.drag.type);state.drag.last=p;}render();}
 else if(state.drawingCutter){state.drawingCutter.end=toNormal(e,false);render();}
 var point=toNormal(e,false);setText('#canvas-coordinate','X '+(point.x*state.width).toFixed(1)+' / Y '+(point.y*state.height).toFixed(1)+' mm');
},{signal:aborter.signal});
canvas.addEventListener('pointerup',function(){if(state.drawingCutter)finishCutter();state.drag=null;state.panning=null;canvas.style.cursor=state.spaceHeld?'grab':'crosshair';},{signal:aborter.signal});
canvas.addEventListener('pointercancel',function(){state.drag=null;state.panning=null;if(state.drawingCutter)finishCutter();canvas.style.cursor='crosshair';},{signal:aborter.signal});
canvas.addEventListener('wheel',function(e){e.preventDefault();state.zoom=clamp(state.zoom+(e.deltaY<0?.06:-.06),.5,1.8);updateStatus();render();},{passive:false,signal:aborter.signal});
function setTool(tool){
 state.tool=tool;state.pendingStart=null;state.drawingCutter=null;state.drag=null;
 root.querySelectorAll('[data-tool]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-tool')===tool);});
 var helps={select:'Select any object to inspect it.',move:'Drag an object to reposition it.',edit:'Select a bus vertex, then drag its handle. Choose Curve, Inverted, or Bevel in Tool Options.',board:'Edit board dimensions and boundary settings.',procedural:'Generate a deterministic procedural bus network.',bus:'Click a start point and an end point to draw a hand bus.',cutter:'Drag a rectangle or ellipse across procedural buses. The cutter is editable and non-destructive.',stamp:'Click the board to place a reusable stamp.',hole:'Click to place a circular board hole.',component:'Click to place a component marker.',connector:'Click to place an independent pad or terminal.',scatter:'Click to place an independent scatter point.',text:'Click to place component text.',label:'Click to place a manual label.'};
 setText('#shelf-help',helps[tool]||'Choose a tool to create or modify board elements.');
 renderToolOptions();updateStatus();render();
 if(tool==='procedural')buildPattern();
}
function duplicateSelected(){
 var pick=selected();if(!pick){announce('Select an object first.');return;}
 var copy=JSON.parse(JSON.stringify(pick.object));copy.id=uid(pick.type+'-copy');
 if(pick.type==='path')copy.points=copy.points.map(function(p){return {x:clamp(p.x+.025,0,1),y:clamp(p.y+.025,0,1),mode:p.mode||'bevel'};});
 else if(pick.type==='cutter'){copy.x1=clamp(copy.x1+.025,0,1);copy.x2=clamp(copy.x2+.025,0,1);copy.y1=clamp(copy.y1+.025,0,1);copy.y2=clamp(copy.y2+.025,0,1);}
 else{copy.x=clamp(copy.x+.025,0,1);copy.y=clamp(copy.y+.025,0,1);}
 var map={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels};map[pick.type].push(copy);selectObject(pick.type,copy);announce('Object duplicated.');
}
function deleteSelected(){
 var pick=selected();if(!pick){announce('Select an object first.');return;}
 var map={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels};
 map[pick.type]=map[pick.type].filter(function(o){return o.id!==pick.object.id;});
 state[pick.type==='path'?'paths':pick.type==='hole'?'holes':pick.type==='component'?'components':pick.type==='cutter'?'cutters':pick.type==='stamp'?'stamps':pick.type==='connector'?'connectors':pick.type==='scatter'?'scatter':'labels']=map[pick.type];
 clearSelection();root.querySelector('#selection-info').textContent='Object deleted.';renderToolOptions();updateStatus();render();announce('Selected object deleted.');
}
function addNode(){
 var pick=selected();if(!pick||pick.type!=='path'){announce('Select a bus to add a point.');return;}
 var pts=pick.object.points;if(pts.length<2)return;var best=Infinity,index=0;
 for(var i=0;i<pts.length-1;i++){var d=Math.hypot(pts[i+1].x-pts[i].x,pts[i+1].y-pts[i].y);if(d<best){best=d;index=i;}}
 var a=pts[index],b=pts[index+1];pts.splice(index+1,0,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,mode:state.nodeMode});
 selectObject('path',pick.object,index+1);announce('Path point added.');
}
function removeNode(){
 var pick=selected();if(!pick||pick.type!=='path'||state.selectedVertex<0){announce('Select a bus handle first.');return;}
 if(pick.object.points.length<=2){announce('A bus needs at least two points.');return;}
 pick.object.points.splice(state.selectedVertex,1);selectObject('path',pick.object,-1);announce('Path point removed.');
}
function action(name){
 if(name==='new'){state.name='Untitled circuit study';state.projectId=null;state.paths=[];state.holes=[];state.components=[];state.cutters=[];state.stamps=[];state.connectors=[];state.scatter=[];state.labels=[];state.mode='physical';state.width=160;state.height=100;state.padding=6;state.seed=48271;state.count=12;state.zoom=1;state.panX=0;state.panY=0;clearSelection();buildPattern();reflectControls();loadProjectList();return;}
 if(name==='save'){saveProject();return;}if(name==='export'){exportPng();return;}
 if(name==='regenerate'){state.seed=parseInt(root.querySelector('#generator-seed').value,10)||1;state.count=parseInt(root.querySelector('#trace-count').value,10)||12;buildPattern();return;}
 if(name==='grid'){state.grid=!state.grid;root.querySelector('[data-action="grid"]').classList.toggle('active',state.grid);render();return;}
 if(name==='zoom-in'||name==='zoom-out'){state.zoom=clamp(state.zoom+(name==='zoom-in'?.1:-.1),.5,1.8);updateStatus();render();return;}
 if(name==='layers'){root.querySelector('#layer-panel').classList.toggle('open');return;}if(name==='inspector'){root.querySelector('#inspector-panel').classList.toggle('open');return;}
 if(name==='duplicate'){duplicateSelected();return;}if(name==='delete'){deleteSelected();return;}
}
root.addEventListener('click',function(e){
 var tool=e.target.closest('[data-tool]');if(tool){setTool(tool.getAttribute('data-tool'));return;}
 var mode=e.target.closest('[data-mode]');if(mode){switchMode(mode.getAttribute('data-mode'));return;}
 var act=e.target.closest('[data-action]');if(act){action(act.getAttribute('data-action'));return;}
 var eye=e.target.closest('.layer-eye');if(eye){e.stopPropagation();var row=eye.closest('.layer-row'),key=row.getAttribute('data-layer');state.layers[key]=!state.layers[key];eye.classList.toggle('off',!state.layers[key]);eye.textContent=state.layers[key]?'◉':'○';render();return;}
 var layer=e.target.closest('.layer-row');if(layer){root.querySelectorAll('.layer-row').forEach(function(x){x.classList.toggle('active',x===layer);});setText('#inspector-context',layer.getAttribute('data-layer'));return;}
 var nodeMode=e.target.closest('[data-node-mode]');if(nodeMode){state.nodeMode=nodeMode.getAttribute('data-node-mode');var pick=selected();if(pick&&pick.type==='path'&&state.selectedVertex>=0){pick.object.points[state.selectedVertex].mode=state.nodeMode;}renderToolOptions();render();announce('Handle mode: '+state.nodeMode);return;}
 var objAction=e.target.closest('[data-object-action]');if(objAction){if(objAction.getAttribute('data-object-action')==='add-node')addNode();if(objAction.getAttribute('data-object-action')==='remove-node')removeNode();return;}
 var toolAction=e.target.closest('[data-tool-action]');if(toolAction){var t=toolAction.getAttribute('data-tool-action');if(t==='generate'){state.count=clamp(parseInt(root.querySelector('#tool-count').value,10)||12,1,80);state.seed=parseInt(root.querySelector('#tool-seed').value,10)||1;buildPattern();}if(t==='clear-procedural'){state.paths=state.paths.filter(function(p){return p.kind!=='procedural';});clearSelection();updateStatus();render();announce('Procedural bus layer cleared.');}return;}
 var tab=e.target.closest('[data-tab]');if(tab){root.querySelectorAll('[data-tab]').forEach(function(x){x.classList.toggle('active',x===tab);});root.querySelectorAll('[data-pane]').forEach(function(p){p.hidden=p.getAttribute('data-pane')!==tab.getAttribute('data-tab');});}
},{signal:aborter.signal});
root.addEventListener('input',function(e){
 var el=e.target;if(el.id==='project-name'){state.name=el.value;return;}
 if(el.id==='board-width'||el.id==='board-height'||el.id==='board-padding'||el.id==='trace-count'||el.id==='generator-seed'||el.id==='board-color'||el.id==='bus-color'||el.id==='accent-color'||el.id==='snap-toggle'||el.id==='wrap-toggle'){applyObjectField(el.id,el.type==='checkbox'?el.checked:el.value);return;}
 if(el.id==='object-name'||el.id==='object-width'||el.id==='object-color'||el.id==='object-radius'||el.id==='object-size'||el.id==='object-label'||el.id==='object-text'||el.id==='object-kind'||el.id==='object-shape'||el.id==='tool-count'||el.id==='tool-seed'||el.id==='tool-cutter-shape'||el.id==='tool-stamp-shape'||el.id==='tool-stamp-size'||el.id==='tool-terminal-kind'||el.id==='tool-bus-width'||el.id==='tool-scatter-size'||el.id==='tool-label-text'||el.id==='board-width-tool'||el.id==='board-height-tool'||el.id==='board-padding-tool'){applyObjectField(el.id,el.value);return;}
},{signal:aborter.signal});
root.querySelector('#project-list').addEventListener('change',function(e){if(e.target.value)openProject(e.target.value);},{signal:aborter.signal});
document.addEventListener('keydown',function(e){if(e.code==='Space'&&!/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')){state.spaceHeld=true;canvas.style.cursor='grab';e.preventDefault();}},{signal:aborter.signal});
document.addEventListener('keyup',function(e){if(e.code==='Space'){state.spaceHeld=false;canvas.style.cursor='crosshair';}},{signal:aborter.signal});
root.addEventListener('keydown',function(e){if(e.key==='Escape'){if(state.pendingStart){state.pendingStart=null;render();announce('Bus drawing cancelled.');}if(state.drawingCutter){state.drawingCutter=null;render();announce('Cutter drawing cancelled.');}}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveProject();}if(e.key==='Delete'||e.key==='Backspace'){if(!/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')){e.preventDefault();deleteSelected();}}},{signal:aborter.signal});
function cleanup(){aborter.abort();if(observer)observer.disconnect();global.__sfdCleanup=null;}
global.__sfdCleanup=cleanup;global.addEventListener('studio:appwillchange',cleanup,{once:true});
root.querySelectorAll('.layer-eye').forEach(function(eye){var key=eye.closest('.layer-row').getAttribute('data-layer');eye.classList.toggle('off',!state.layers[key]);});
setTool('select');buildPattern();reflectControls();loadProjectList();render();
})(window);
