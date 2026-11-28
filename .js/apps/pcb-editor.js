(function(global){
'use strict';
var root=document.getElementById('board-studio');
if(!root)return;
var canvas=root.querySelector('#board-canvas');
var ctx=canvas.getContext('2d');
var stage=root.querySelector('#canvas-stage');
var aborter=new AbortController();
var state={
 name:'Untitled circuit study',mode:'physical',width:160,height:100,padding:6,seed:48271,count:12,
 colors:{board:'#17302d',bus:'#d5a05e',accent:'#78d9ba'},
 tool:'select',grid:true,snap:true,wrapGuides:false,zoom:1,panX:0,panY:0,spaceHeld:false,panning:null,
 paths:[],holes:[],components:[],layers:{board:true,holes:true,procedural:true,cutters:true,handdrawn:true,stamps:true,connectors:true,scatter:true,componentText:true,labels:true},
 selected:null,pendingStart:null,projectId:null
};
var nextId=1;
function id(prefix){return prefix+'-'+Date.now().toString(36)+'-'+(nextId++).toString(36);}
function random(seed){var n=seed>>>0;return function(){n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function announce(message){var el=root.querySelector('#status-message');if(el)el.textContent=message;}
function updateStatus(){
 root.querySelector('#status-mode').textContent=state.mode.toUpperCase();
 root.querySelector('#status-paths').textContent=state.paths.length;
 root.querySelector('#status-seed').textContent=state.seed;
 root.querySelector('#canvas-mode-label').textContent=state.mode==='physical'?'PHYSICAL BOARD':'SEAMLESS CANVAS';
 root.querySelector('#canvas-tool-label').textContent=state.tool.toUpperCase()+' TOOL';
 root.querySelector('#canvas-subtitle').textContent=state.mode==='physical'?state.width+' × '+state.height+' mm · physical board':'Seamless canvas · toroidal edge mode';
 root.querySelector('#padding-field').hidden=state.mode==='seamless';
 root.querySelector('#padding-value').textContent=state.padding;
 root.querySelector('#trace-count-value').textContent=state.count;
 root.querySelector('#zoom-value').textContent=Math.round(state.zoom*100)+'%';
}
function buildPattern(){
 var rng=random(state.seed),paths=state.paths.filter(function(path){return path.kind!=='procedural';});
 var insetX=state.mode==='physical'?clamp(state.padding/state.width,.015,.22):0;
 var insetY=state.mode==='physical'?clamp(state.padding/state.height,.015,.22):0;
 var left=insetX,right=1-insetX,top=insetY,bottom=1-insetY;
 for(var i=0;i<state.count;i++){
  var lane=(i+1)/(state.count+1);
  var y=top+lane*(bottom-top);
  var amplitude=(bottom-top)/(state.count+1)*.34;
  var points=[{x:left,y:y}];
  if(state.mode==='seamless')points.push({x:.10,y:y});
  var stops=4+Math.floor(rng()*3);
  for(var j=1;j<stops;j++){
   var x=left+(right-left)*(j/stops);
   var offset=(rng()-.5)*amplitude;
   points.push({x:x,y:clamp(y+offset,top+(bottom-top)*.12,bottom-(bottom-top)*.12)});
  }
  if(state.mode==='seamless')points.push({x:.90,y:y});
  points.push({x:right,y:y});
  paths.push({id:id('route'),kind:'procedural',points:points,width:1.0+rng()*1.1,weight:1+(i%3)*.18});
 }
 state.paths=paths;
 state.selected=null;updateStatus();render();
}
function roundRect(c,x,y,w,h,r){
 c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function geometry(){
 var w=canvas.width,h=canvas.height,dpr=global.devicePixelRatio||1;
 var pad=state.mode==='physical'?Math.min(w,h)*.105:12*dpr;
 var availableW=Math.max(20,w-pad*2),availableH=Math.max(20,h-pad*2);
 var ratio=state.width/state.height;
 var bw,bh;
 if(state.mode==='physical'){
  bw=availableW;bh=bw/ratio;if(bh>availableH){bh=availableH;bw=bh*ratio;}
  bw*=state.zoom;bh*=state.zoom;
 }else{bw=availableW*state.zoom;bh=bw/ratio;if(bh>availableH*state.zoom){bh=availableH*state.zoom;bw=bh*ratio;}}
 return {x:(w-bw)/2+state.panX,y:(h-bh)/2+state.panY,w:bw,h:bh};
}
function px(point,box){return {x:box.x+point.x*box.w,y:box.y+point.y*box.h};}
function drawGrid(box){
 var unit=Math.max(12,(global.devicePixelRatio||1)*22),x0=box?box.x:0,y0=box?box.y:0,x1=box?box.x+box.w:canvas.width,y1=box?box.y+box.h:canvas.height;
 ctx.save();ctx.beginPath();ctx.rect(x0,y0,x1-x0,y1-y0);ctx.clip();ctx.strokeStyle=box?'rgba(130,174,157,.10)':'rgba(112,150,141,.12)';ctx.lineWidth=1;
 for(var x=Math.floor(x0/unit)*unit;x<x1;x+=unit){ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y1);ctx.stroke();}
 for(var y=Math.floor(y0/unit)*unit;y<y1;y+=unit){ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();}
 ctx.restore();
}
function drawBoard(box){
 if(!state.layers.board)return;
 ctx.save();roundRect(ctx,box.x,box.y,box.w,box.h,Math.min(16,box.w*.025));
 ctx.fillStyle=state.colors.board;ctx.fill();
 ctx.strokeStyle='#56786c';ctx.lineWidth=2*(global.devicePixelRatio||1);ctx.stroke();
 ctx.strokeStyle='rgba(196,226,208,.20)';ctx.lineWidth=1;ctx.strokeRect(box.x+5,box.y+5,box.w-10,box.h-10);
 if(state.grid)drawGrid(box);
 if(state.mode==='physical'){
  var corners=[[box.x+13,box.y+13],[box.x+box.w-13,box.y+13],[box.x+13,box.y+box.h-13],[box.x+box.w-13,box.y+box.h-13]];
  corners.forEach(function(p){ctx.beginPath();ctx.arc(p[0],p[1],4*(global.devicePixelRatio||1),0,Math.PI*2);ctx.fillStyle='#d8b477';ctx.fill();});
 }
 ctx.restore();
}
function drawPath(path,box,selected){
 if(!path.points||path.points.length<2)return;
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 ctx.beginPath();var first=px(path.points[0],box);ctx.moveTo(first.x,first.y);
 for(var i=1;i<path.points.length;i++){var p=px(path.points[i],box);ctx.lineTo(p.x,p.y);}
 ctx.strokeStyle=selected?state.colors.accent:state.colors.bus;ctx.lineWidth=(path.width||1.2)*(global.devicePixelRatio||1)*state.zoom;ctx.stroke();
 if(selected){path.points.forEach(function(pt){var p=px(pt,box);ctx.beginPath();ctx.arc(p.x,p.y,4*(global.devicePixelRatio||1),0,Math.PI*2);ctx.fillStyle='#e5fff1';ctx.fill();ctx.strokeStyle='#234b40';ctx.lineWidth=1;ctx.stroke();});}
 else{[first,px(path.points[path.points.length-1],box)].forEach(function(p){ctx.beginPath();ctx.arc(p.x,p.y,2.4*(global.devicePixelRatio||1),0,Math.PI*2);ctx.fillStyle=state.colors.accent;ctx.fill();});}
 ctx.restore();
}
function drawHoles(box){
 if(!state.layers.holes)return;
 state.holes.forEach(function(hole){var p=px(hole,box),r=(hole.radius||.012)*Math.min(box.w,box.h);ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle='#081012';ctx.fill();ctx.strokeStyle='#e7bd7d';ctx.lineWidth=2*(global.devicePixelRatio||1);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r*.42,0,Math.PI*2);ctx.strokeStyle='rgba(231,189,125,.42)';ctx.lineWidth=1;ctx.stroke();ctx.restore();});
}
function drawComponents(box){
 if(!state.layers.connectors)return;
 state.components.forEach(function(comp){
  var p=px(comp,box),size=comp.size||.045,w=size*box.w,h=size*.72*box.h;
  ctx.save();ctx.fillStyle='#1a292c';ctx.strokeStyle=comp.id===state.selected?'#78d9ba':'#b7c8be';ctx.lineWidth=1.4*(global.devicePixelRatio||1);roundRect(ctx,p.x-w/2,p.y-h/2,w,h,4);ctx.fill();ctx.stroke();
  ctx.fillStyle='#d3aa70';for(var k=-1;k<=1;k++){ctx.fillRect(p.x-w/2-3,p.y+k*h/3-1,4,2);ctx.fillRect(p.x+w/2-1,p.y+k*h/3-1,4,2);}
  ctx.fillStyle='#dce8df';ctx.font=(9*(global.devicePixelRatio||1))+'px ui-monospace';ctx.textAlign='center';ctx.fillText(comp.label||'U?',p.x,p.y+h/2+12);ctx.restore();
 });
}
function render(){
 if(!canvas||!canvas.isConnected)return;
 var rect=canvas.getBoundingClientRect(),dpr=Math.min(global.devicePixelRatio||1,2);
 var width=Math.max(1,Math.floor(rect.width*dpr)),height=Math.max(1,Math.floor(rect.height*dpr));
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 ctx.clearRect(0,0,width,height);ctx.fillStyle='#0b1215';ctx.fillRect(0,0,width,height);
 var box=geometry();if(state.mode==='seamless'&&state.grid)drawGrid(null);
 drawBoard(box);
 if(state.layers.procedural)state.paths.filter(function(p){return p.kind==='procedural';}).forEach(function(p){drawPath(p,box,p.id===state.selected);});
 if(state.layers.handdrawn)state.paths.filter(function(p){return p.kind==='handdrawn';}).forEach(function(p){drawPath(p,box,p.id===state.selected);});
 drawHoles(box);drawComponents(box);
 if(state.wrapGuides&&state.mode==='seamless'){ctx.save();ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(120,217,186,.5)';ctx.strokeRect(box.x,box.y,box.w,box.h);ctx.restore();}
 if(state.pendingStart){var p=px(state.pendingStart,box);ctx.beginPath();ctx.arc(p.x,p.y,6*dpr,0,Math.PI*2);ctx.strokeStyle=state.colors.accent;ctx.lineWidth=2*dpr;ctx.stroke();}
}
function resize(){render();}
if(global.ResizeObserver){var observer=new ResizeObserver(resize);observer.observe(stage);aborter.signal.addEventListener('abort',function(){observer.disconnect();},{once:true});}else{global.addEventListener('resize',resize,{signal:aborter.signal});}
function toNormal(event){
 var rect=canvas.getBoundingClientRect(),box=geometry(),x=(event.clientX-rect.left)*(global.devicePixelRatio||1),y=(event.clientY-rect.top)*(global.devicePixelRatio||1);
 var nx=(x-box.x)/box.w,ny=(y-box.y)/box.h;
 if(state.snap){var step=.025;nx=Math.round(nx/step)*step;ny=Math.round(ny/step)*step;}
 var ix=state.mode==='physical'?clamp(state.padding/state.width,.015,.22):0,iy=state.mode==='physical'?clamp(state.padding/state.height,.015,.22):0;
 return {x:clamp(nx,ix,1-ix),y:clamp(ny,iy,1-iy)};
}
function selectAt(point){
 var nearest=null,best=.035;
 state.paths.forEach(function(path){path.points.forEach(function(p){var d=Math.hypot(p.x-point.x,p.y-point.y);if(d<best){best=d;nearest=path.id;}});});
 state.components.forEach(function(comp){var d=Math.hypot(comp.x-point.x,comp.y-point.y);if(d<best){best=d;nearest=comp.id;}});
 state.selected=nearest;var info=root.querySelector('#selection-info'),item=state.paths.find(function(p){return p.id===nearest;})||state.components.find(function(p){return p.id===nearest;});
 info.textContent=item?(item.points?(item.kind==='handdrawn'?'Hand-drawn bus · ':'Procedural bus · '):'Component marker · ')+(item.label||item.id):'Nothing selected. Choose a route or component marker to inspect it.';
 render();
}
canvas.addEventListener('pointerdown',function(e){
 if(e.button===1||state.spaceHeld){canvas.setPointerCapture(e.pointerId);state.panning={x:e.clientX,y:e.clientY};canvas.style.cursor='grabbing';return;}
 if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);var p=toNormal(e);
 if(state.tool==='bus'){
  if(!state.pendingStart){state.pendingStart=p;announce('Choose an end point for the bus.');}
  else{var s=state.pendingStart;var mid={x:p.x,y:s.y};if(Math.abs(p.x-s.x)<.04||Math.abs(p.y-s.y)<.04)mid=null;state.paths.push({id:id('drawn'),kind:'handdrawn',points:mid?[s,mid,p]:[s,p],width:1.8});state.pendingStart=null;announce('Hand-drawn bus added.');updateStatus();}
  render();return;
 }
 if(state.tool==='hole'){state.holes.push({id:id('hole'),x:p.x,y:p.y,radius:.014});announce('Board hole placed.');render();return;}
 if(state.tool==='component'){var label='U'+(state.components.length+1);var comp={id:id('component'),x:p.x,y:p.y,label:label};state.components.push(comp);state.selected=comp.id;announce('Component marker placed.');render();return;}
 selectAt(p);
},{signal:aborter.signal});
canvas.addEventListener('pointermove',function(e){
 if(state.panning){var dpr=global.devicePixelRatio||1;state.panX+=(e.clientX-state.panning.x)*dpr;state.panY+=(e.clientY-state.panning.y)*dpr;state.panning={x:e.clientX,y:e.clientY};render();}
 var p=toNormal(e);root.querySelector('#canvas-coordinate').textContent='X '+(p.x*state.width).toFixed(1)+' / Y '+(p.y*state.height).toFixed(1)+' mm';
},{signal:aborter.signal});
canvas.addEventListener('pointerup',function(){state.panning=null;canvas.style.cursor=state.spaceHeld?'grab':'crosshair';},{signal:aborter.signal});
canvas.addEventListener('pointercancel',function(){state.panning=null;canvas.style.cursor='crosshair';},{signal:aborter.signal});
canvas.addEventListener('wheel',function(e){e.preventDefault();state.zoom=clamp(state.zoom+(e.deltaY<0?.06:-.06),.5,1.8);updateStatus();render();},{passive:false,signal:aborter.signal});
function setTool(tool){
 state.tool=tool;state.pendingStart=null;
 root.querySelectorAll('[data-tool]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-tool')===tool);});
 updateStatus();announce(tool==='bus'?'Tap a start point, then an end point.':tool==='hole'?'Tap the board to place a hole.':tool==='component'?'Tap the board to place a component marker.':'Select an object on the board.');render();
}
function reflectControls(){
 root.querySelector('#board-width').value=state.width;root.querySelector('#board-height').value=state.height;root.querySelector('#board-padding').value=state.padding;
 root.querySelector('#trace-count').value=state.count;root.querySelector('#generator-seed').value=state.seed;
 root.querySelector('#board-color').value=state.colors.board;root.querySelector('#bus-color').value=state.colors.bus;root.querySelector('#accent-color').value=state.colors.accent;
 root.querySelector('#snap-toggle').checked=state.snap;root.querySelector('#wrap-toggle').checked=state.wrapGuides;
 root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===state.mode);});
 root.querySelector('#project-name').value=state.name;
 updateStatus();
}
function switchMode(mode){if(state.mode===mode)return;state.mode=mode;root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===mode);});buildPattern();updateStatus();render();}
function projectSnapshot(){
 return {id:state.projectId||id('project'),name:root.querySelector('#project-name').value.trim()||'Untitled design',kind:'board-project',version:1,board:{mode:state.mode,width:state.width,height:state.height,padding:state.padding,seed:state.seed},appearance:state.colors,paths:state.paths,holes:state.holes,components:state.components,layers:state.layers,updatedAt:new Date().toISOString()};
}
function database(){return global.StudioDB||(global.parent&&global.parent.StudioDB)||null;}
function save(){
 var db=database();if(!db){announce('Local database is unavailable in this browser.');return;}
 var data=projectSnapshot();db.saveProject(data).then(function(result){state.projectId=result.id;announce('Project saved to this browser.');loadProjectList();}).catch(function(err){announce('Save failed: '+err.message);});
}
function loadProjectList(){
 var db=database();if(!db)return;db.listProjects().then(function(items){var select=root.querySelector('#project-list'),old=select.value;select.innerHTML='<option value="">Choose a saved project…</option>';items.forEach(function(p){var opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.appendChild(opt);});if(items.some(function(p){return p.id===old;}))select.value=old;});
}
function openProject(idValue){
 var db=database();if(!db||!idValue)return;db.loadProject(idValue).then(function(p){if(!p)return;state.projectId=p.id;state.name=p.name||'Untitled design';state.mode=p.board&&p.board.mode||'physical';state.width=p.board&&p.board.width||160;state.height=p.board&&p.board.height||100;state.padding=p.board&&p.board.padding||6;state.seed=p.board&&p.board.seed||48271;state.colors=p.appearance||state.colors;state.paths=p.paths||[];state.holes=p.holes||[];state.components=p.components||[];state.layers=Object.assign(state.layers,p.layers||{});reflectControls();updateStatus();render();announce('Project opened.');}).catch(function(err){announce('Could not open project: '+err.message);});
}
function exportPng(){
 render();canvas.toBlob(function(blob){if(!blob){announce('PNG export is not available in this browser.');return;}var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(state.name||'board-design').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);announce('PNG exported.');},'image/png');
}
function fresh(){state.name='Untitled circuit study';state.projectId=null;state.mode='physical';state.width=160;state.height=100;state.padding=6;state.panX=0;state.panY=0;state.zoom=1;state.seed=Math.floor(Math.random()*90000)+10000;state.count=12;state.paths=[];state.pendingStart=null;state.holes=[];state.components=[];state.layers=Object.assign({},state.layers);buildPattern();reflectControls();root.querySelector('#selection-info').textContent='Nothing selected. Choose Select and click a route or board object to inspect it.';announce('New blank design created.');}
function action(name){
 if(name==='new'){fresh();return;}
 if(name==='save'){save();return;}
 if(name==='export'){exportPng();return;}
 if(name==='regenerate'){state.seed=parseInt(root.querySelector('#generator-seed').value,10)||1;state.count=parseInt(root.querySelector('#trace-count').value,10)||12;buildPattern();announce('New deterministic pattern generated.');return;}
 if(name==='grid'){state.grid=!state.grid;var gridButton=root.querySelector('[data-action="grid"]');if(gridButton)gridButton.classList.toggle('active',state.grid);render();return;}
 if(name==='zoom-in'||name==='zoom-out'){state.zoom=clamp(state.zoom+(name==='zoom-in'?.1:-.1),.5,1.8);updateStatus();render();return;}
 if(name==='layers'){root.querySelector('#layer-panel').classList.toggle('open');return;}
 if(name==='inspector'){root.querySelector('#inspector-panel').classList.toggle('open');return;}
 if(name==='duplicate'&&state.selected){var path=state.paths.find(function(p){return p.id===state.selected;});if(path){var newPath=JSON.parse(JSON.stringify(path));newPath.id=id('route-copy');newPath.points=newPath.points.map(function(p){return {x:clamp(p.x+.025,0,1),y:clamp(p.y+.025,0,1)};});state.paths.push(newPath);state.selected=newPath.id;render();announce('Selected path duplicated.');}return;}
 if(name==='delete'&&state.selected){state.paths=state.paths.filter(function(p){return p.id!==state.selected;});state.components=state.components.filter(function(p){return p.id!==state.selected;});state.selected=null;root.querySelector('#selection-info').textContent='Selection deleted.';updateStatus();render();return;}
}
root.addEventListener('click',function(e){
 var tool=e.target.closest('[data-tool]');if(tool){setTool(tool.getAttribute('data-tool'));return;}
 var mode=e.target.closest('[data-mode]');if(mode){switchMode(mode.getAttribute('data-mode'));return;}
 var act=e.target.closest('[data-action]');if(act){action(act.getAttribute('data-action'));return;}
 var eye=e.target.closest('.layer-eye');if(eye){e.stopPropagation();var row=eye.closest('.layer-row'),key=row.getAttribute('data-layer');state.layers[key]=!state.layers[key];eye.classList.toggle('off',!state.layers[key]);eye.textContent=state.layers[key]?'◉':'○';render();return;}
 var layer=e.target.closest('.layer-row');if(layer){root.querySelectorAll('.layer-row').forEach(function(x){x.classList.toggle('active',x===layer);});return;}
 var tab=e.target.closest('[data-tab]');if(tab){root.querySelectorAll('[data-tab]').forEach(function(x){x.classList.toggle('active',x===tab);});root.querySelectorAll('[data-pane]').forEach(function(p){p.hidden=p.getAttribute('data-pane')!==tab.getAttribute('data-tab');});}
},{signal:aborter.signal});
root.addEventListener('input',function(e){
 var t=e.target;
 if(t.id==='board-width'){state.width=clamp(parseFloat(t.value)||160,30,500);updateStatus();render();}
 if(t.id==='board-height'){state.height=clamp(parseFloat(t.value)||100,30,500);updateStatus();render();}
 if(t.id==='board-padding'){state.padding=clamp(parseFloat(t.value)||0,0,20);updateStatus();render();}
 if(t.id==='trace-count'){state.count=parseInt(t.value,10)||12;root.querySelector('#trace-count-value').textContent=state.count;}
 if(t.id==='generator-seed'){state.seed=parseInt(t.value,10)||1;}
 if(t.id==='board-color'){state.colors.board=t.value;render();}
 if(t.id==='bus-color'){state.colors.bus=t.value;render();}
 if(t.id==='accent-color'){state.colors.accent=t.value;render();}
 if(t.id==='snap-toggle'){state.snap=t.checked;}
 if(t.id==='wrap-toggle'){state.wrapGuides=t.checked;render();}
 if(t.id==='project-name'){state.name=t.value;}
},{signal:aborter.signal});
root.querySelector('#project-list').addEventListener('change',function(e){openProject(e.target.value);},{signal:aborter.signal});
document.addEventListener('keydown',function(e){if(e.code==='Space'&&!/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')){state.spaceHeld=true;canvas.style.cursor='grab';e.preventDefault();}},{signal:aborter.signal});
document.addEventListener('keyup',function(e){if(e.code==='Space'){state.spaceHeld=false;canvas.style.cursor='crosshair';}},{signal:aborter.signal});
root.addEventListener('keydown',function(e){if(e.key==='Escape'&&state.pendingStart){state.pendingStart=null;render();announce('Bus drawing cancelled.');}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save();}},{signal:aborter.signal});
function cleanup(){aborter.abort();if(global.__sfdResizeObserver)global.__sfdResizeObserver.disconnect();global.__sfdCleanup=null;}
global.__sfdCleanup=cleanup;
global.addEventListener('studio:appwillchange',cleanup,{once:true});
root.querySelectorAll('.layer-eye').forEach(function(eye){var key=eye.closest('.layer-row').getAttribute('data-layer');eye.classList.toggle('off',!state.layers[key]);});
buildPattern();reflectControls();loadProjectList();render();
})(window);
