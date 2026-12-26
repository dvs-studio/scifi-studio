(function(global){
'use strict';
var root=document.getElementById('board-studio');if(!root)return;
var canvas=root.querySelector('#board-canvas');if(!canvas){console.error('PCB editor startup: #board-canvas is missing.');return;}var ctx=canvas.getContext('2d'),stage=root.querySelector('#canvas-stage'),workspaceFrame=root.querySelector('#workspace-frame'),rulerCanvases={top:root.querySelector('#workspace-ruler-top'),bottom:root.querySelector('#workspace-ruler-bottom'),left:root.querySelector('#workspace-ruler-left'),right:root.querySelector('#workspace-ruler-right')},rulerContexts={top:rulerCanvases.top&&rulerCanvases.top.getContext('2d'),bottom:rulerCanvases.bottom&&rulerCanvases.bottom.getContext('2d'),left:rulerCanvases.left&&rulerCanvases.left.getContext('2d'),right:rulerCanvases.right&&rulerCanvases.right.getContext('2d')};
var aborter=new AbortController(),observer=null,nextId=1;
var procedureCanvas=document.createElement('canvas'),procedureContext=procedureCanvas.getContext('2d'),handdrawnCanvas=document.createElement('canvas'),handdrawnContext=handdrawnCanvas.getContext('2d'),cropMaskCanvas=document.createElement('canvas'),cropMaskContext=cropMaskCanvas.getContext('2d'),cropMaskCacheKey='',renderFrame=0;
var componentAssets=[],componentAssetMap=Object.create(null),componentImages=Object.create(null),contactPadsByAsset=Object.create(null),componentSelectionId='',componentWorker=null;
var state={
 name:'Untitled circuit study',mode:'physical',width:160,height:100,padding:6,shrinkPaths:false,seed:48271,count:12,
  proceduralEngine:'blue-noise',proceduralSettings:{density:50,spacing:.085,branching:35,companions:1,irregularity:48,edgeWeightRandomization:false,edgeWeightStrength:.35,strokeWeight:'standard',strokeVariation:false,startPad:'off',endPad:'off',padRandomize:false,padProbability:.75,padStyleSet:['outline-circle','filled-circle','square']},
 colors:{board:'#17302d',boardBorder:'#56786c',canvas:'#111b1d',canvasBorder:'#78918b',checkerA:'#1b292c',checkerB:'#26383a',bus:'#d5a05e',accent:'#78d9ba'},ruler:true,uiSettings:{uiScale:1,buttonScale:1,textScale:1,borderWeight:1,doubleTapNodeMode:false,nodeMoveDelayMs:300,bciCornerAngleLimit:100,bciCornerPinStartPx:50,edgeAutoDeselectMs:4000,rulerUnit:'mm'},
 tool:'select',activeLayer:'board',navigationMode:'edit',selectTransformMode:null,editTransformMode:null,penSubtool:'select-point',nodeMode:'curve',nodeControlSet:'standard',nodeDoubleTapCandidate:null,pointerStart:null,pointerMoved:false,grid:true,snap:true,wrapGuides:false,zoom:1,panX:0,panY:0,spaceHeld:false,panning:null,
 paths:[],holes:[],screwHoles:[],components:[],cutters:[],stamps:[],connectors:[],scatter:[],labels:[],boardShapes:[],holeCutters:[],drawingBoardShape:null,drawingHoleCutter:null,boardPolygonSides:6,holeCutterShape:'square',holeCutterAspectLock:false,screwOutlinesHidden:false,boardOutlinesHidden:false,screwDefaults:{inner:2,outer:4,snap:true,nodeCount:0},pinTemplate:'standard',nodeEditMode:false,interacting:false,exporting:false,backgroundTextureData:null,baseTextureData:null,backgroundTextureImage:null,baseTextureImage:null,
 layers:{board:true,holeCutters:true,holes:true,procedural:true,cutters:true,handdrawn:true,stamps:true,connectors:true,scatter:true,componentText:true,labels:true},
 selectedId:null,selectedType:null,selectedVertex:-1,selectedRingIndex:0,edgeTarget:null,activePointerId:null,activePointerType:null,zooming:null,multiSelection:[],nodeSelection:[],selectionGesture:null,selectionShape:'tap',selectionMode:'replace',boardShapeAspectLock:false,selectionArmed:false,nodeSelectionConfirmed:false,pendingNodeMove:null,toolFlyoutOpen:false,history:[],historyBefore:null,historyIndex:-1,pen:null,drawingCutter:null,drag:null,lastPointer:{x:.5,y:.5},ignoreNextPenClick:false,projectId:null,
 busWidth:1.8,cutterShape:'rectangle',stampShape:'ring',stampSize:.018,terminalKind:'pad',scatterSize:.006,holeRadius:.014,labelText:'LABEL',labelSize:12
};
function uid(prefix){return prefix+'-'+Date.now().toString(36)+'-'+(nextId++).toString(36);}
function cloneVectorNode(point){var copy=Object.assign({},point);if(point.handleIn)copy.handleIn={x:point.handleIn.x,y:point.handleIn.y};if(point.handleOut)copy.handleOut={x:point.handleOut.x,y:point.handleOut.y};if(point.bciOrigin)copy.bciOrigin=Object.assign({},point.bciOrigin);if(!copy.bezierMode&&(copy.handleIn||copy.handleOut))copy.bezierMode='angled';return copy;}
function rng(seed){var n=seed>>>0;return function(){n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function persistUISettings(){try{if(global.localStorage)global.localStorage.setItem('sfd-pcb-ui-settings',JSON.stringify(state.uiSettings));}catch(error){}}
function parseDurationMs(value){var text=String(value==null?'':value).trim().toLowerCase();if(!text)return null;var match=text.match(/^([0-9]+(?:\.[0-9]+)?)\s*(ms|milliseconds?|s|sec(?:onds?)?)?$/);if(!match)return null;var amount=Number(match[1]);if(!Number.isFinite(amount)||amount<0)return null;return Math.round(amount*((match[2]&&match[2].indexOf('ms')===0)?1:1000));}
function formatDurationMs(value){var ms=Math.max(0,Number(value)||0);return ms===0?'0 (disabled)':ms<1000?ms+' ms':(ms%1000===0?(ms/1000).toFixed(0):(ms/1000).toFixed(2).replace(/0+$/,'').replace(/\.$/,''))+' s';}
var edgeDeselectTimer=null;
function clearEdgeDeselectTimer(){if(edgeDeselectTimer!==null){global.clearTimeout(edgeDeselectTimer);edgeDeselectTimer=null;}}
function scheduleEdgeAutoDeselect(){clearEdgeDeselectTimer();var delay=Number(state.uiSettings&&state.uiSettings.edgeAutoDeselectMs);if(!state.edgeTarget||!state.edgeTarget.selected||!Number.isFinite(delay)||delay<=0)return;edgeDeselectTimer=global.setTimeout(function tick(){edgeDeselectTimer=null;if(!state.edgeTarget||!state.edgeTarget.selected)return;if(state.interacting||state.drag){edgeDeselectTimer=global.setTimeout(tick,Math.max(150,delay));return;}state.edgeTarget=null;updateSelectionInfo();render();announce('Edge selection cleared automatically.');},delay);}
function applyUISettings(){var s=state.uiSettings||{uiScale:1,buttonScale:1,textScale:1,borderWeight:1};root.style.setProperty('--ui-scale',clamp(Number(s.uiScale)||1,.7,1.5));root.style.setProperty('--button-scale',clamp(Number(s.buttonScale)||1,.7,1.5));root.style.setProperty('--text-scale',clamp(Number(s.textScale)||1,.7,1.6));root.style.setProperty('--border-weight',clamp(Number(s.borderWeight),0,3));}
function syncUISettingsFields(){root.querySelectorAll('[data-ui-setting]').forEach(function(el){var key=el.getAttribute('data-ui-setting');el.value=state.uiSettings[key];var out=root.querySelector('[data-ui-output="'+key+'"]');if(out)out.textContent=Number(state.uiSettings[key]).toFixed(2)+'×';});var edgeDelay=root.querySelector('#edge-auto-deselect');if(edgeDelay)edgeDelay.value=formatDurationMs(state.uiSettings.edgeAutoDeselectMs);var edgeDelayOut=root.querySelector('#edge-auto-deselect-value');if(edgeDelayOut)edgeDelayOut.textContent=formatDurationMs(state.uiSettings.edgeAutoDeselectMs);var pinStart=root.querySelector('#bci-pin-start-distance');if(pinStart)pinStart.value=state.uiSettings.bciCornerPinStartPx;var pinStartOut=root.querySelector('#bci-pin-start-distance-value');if(pinStartOut)pinStartOut.textContent=state.uiSettings.bciCornerPinStartPx+' px';var ruler=root.querySelector('#settings-ruler-toggle');if(ruler)ruler.checked=state.ruler;var gesture=root.querySelector('#gesture-double-tap-node-mode');if(gesture)gesture.checked=state.uiSettings.doubleTapNodeMode===true;var moveDelay=root.querySelector('#node-move-delay');if(moveDelay)moveDelay.value=state.uiSettings.nodeMoveDelayMs||300;var moveDelayOut=root.querySelector('#node-move-delay-value');if(moveDelayOut)moveDelayOut.textContent=(state.uiSettings.nodeMoveDelayMs||300)+' ms';var angleLimit=root.querySelector('#bci-corner-angle-limit');if(angleLimit)angleLimit.value=state.uiSettings.bciCornerAngleLimit||100;var angleLimitOut=root.querySelector('#bci-corner-angle-limit-value');if(angleLimitOut)angleLimitOut.textContent=(state.uiSettings.bciCornerAngleLimit||100)+'°';var unit=root.querySelector('#settings-ruler-unit');if(unit)unit.value=state.uiSettings.rulerUnit||'mm';}
function loadUISettings(){try{var raw=global.localStorage&&global.localStorage.getItem('sfd-pcb-ui-settings');if(raw)state.uiSettings=Object.assign({},state.uiSettings,JSON.parse(raw));}catch(error){}if(typeof state.uiSettings.doubleTapNodeMode!=='boolean')state.uiSettings.doubleTapNodeMode=false;if(!Number.isFinite(Number(state.uiSettings.edgeAutoDeselectMs)))state.uiSettings.edgeAutoDeselectMs=4000;state.uiSettings.edgeAutoDeselectMs=clamp(Number(state.uiSettings.edgeAutoDeselectMs),0,600000);state.uiSettings.bciCornerPinStartPx=clamp(Number(state.uiSettings.bciCornerPinStartPx)||50,1,300);state.uiSettings.nodeMoveDelayMs=clamp(parseInt(state.uiSettings.nodeMoveDelayMs,10)||300,150,700);state.uiSettings.bciCornerAngleLimit=clamp(parseInt(state.uiSettings.bciCornerAngleLimit,10)||100,1,179);if(['um','mm','cm','m'].indexOf(state.uiSettings.rulerUnit)<0)state.uiSettings.rulerUnit='mm';applyUISettings();}
function announce(message){var el=root.querySelector('#status-message');if(el)el.textContent=message;}
function setText(selector,value){var el=root.querySelector(selector);if(el)el.textContent=value;}
function selected(){
 if(!state.selectedId)return null;
 var lists={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels,boardShape:state.boardShapes,holeCutter:state.holeCutters};
 var list=lists[state.selectedType]||[];
 var object=list.find(function(item){return item.id===state.selectedId;});
 return object?{type:state.selectedType,object:object}:null;
}
function updateStatus(){
 setText('#status-mode',state.mode.toUpperCase());setText('#status-paths',state.paths.length);setText('#status-board-shapes',state.boardShapes.length);
 setText('#status-seed',state.seed);setText('#canvas-mode-label',state.mode==='physical'?'PHYSICAL BOARD':'SEAMLESS CANVAS');
 setText('#canvas-tool-label',state.navigationMode==='edit'?state.tool.toUpperCase()+' TOOL':state.navigationMode.toUpperCase()+' NAVIGATION');
 setText('#canvas-subtitle',state.mode==='physical'?state.width+' × '+state.height+' mm · physical board':'Seamless canvas · toroidal edge mode');
 var pad=root.querySelector('#padding-field');if(pad)pad.hidden=state.mode==='seamless';var shrinkField=root.querySelector('#shrink-paths-field');if(shrinkField)shrinkField.hidden=state.mode==='seamless';
 setText('#padding-value',Number(state.padding).toString()+' mm');var mp=root.querySelector('#board-padding-mm');if(mp&&document.activeElement!==mp)mp.value=state.padding;var ps=root.querySelector('#board-padding');if(ps)ps.value=clamp(state.padding,Number(ps.min)||0,Number(ps.max)||20);var sb=root.querySelector('#shrink-paths-action');if(sb){sb.textContent=state.shrinkPaths?'Shrink paths · On':'Shrink paths · Off';sb.setAttribute('aria-pressed',state.shrinkPaths?'true':'false');}setText('#trace-density-value',state.proceduralSettings.density);setText('#status-engine',state.proceduralEngine||'blue-noise');
 var density=root.querySelector('#trace-density'),densityHint=root.querySelector('#trace-density-hint'),densityEnabled=true;
 if(density)density.disabled=!densityEnabled;
 if(densityHint)densityHint.textContent='The shared slider changes route density; each engine maps it to its own measurable layout scale, including Nexus Hybrid.';
 setText('#zoom-value',Math.round(state.zoom*100)+'%');
}
function clearSelection(){clearEdgeDeselectTimer();state.selectedId=null;state.selectedType=null;state.selectedVertex=-1;state.selectedRingIndex=0;state.edgeTarget=null;state.multiSelection=[];state.nodeSelection=[];state.nodeSelectionConfirmed=false;state.selectionGesture=null;state.selectionArmed=false;state.drag=null;updateSelectionInfo();refreshSelectionActions();}
function objectCollections(){return {path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels,boardShape:state.boardShapes,holeCutter:state.holeCutters,screwHole:state.screwHoles};}

function snapshotNodeGeometry(point){return {x:point.x,y:point.y,handleIn:point.handleIn?{x:point.handleIn.x,y:point.handleIn.y}:null,handleOut:point.handleOut?{x:point.handleOut.x,y:point.handleOut.y}:null,bciOrigin:point.bciOrigin?{x:point.bciOrigin.x,y:point.bciOrigin.y}:null,cornerPinDistance:point.cornerPinDistance,bciWeight:point.bciWeight,cornerInfluence:point.cornerInfluence};}
function restoreNodeGeometry(point,snapshot){point.x=snapshot.x;point.y=snapshot.y;['handleIn','handleOut','bciOrigin'].forEach(function(key){if(snapshot[key])point[key]={x:snapshot[key].x,y:snapshot[key].y};else delete point[key];});['cornerPinDistance','bciWeight','cornerInfluence'].forEach(function(key){if(snapshot[key]===undefined)delete point[key];else point[key]=snapshot[key];});}
function vectorSelfIntersectionCount(object){if(!global.StudioPathCorners||!object)return 0;var rings=object.rings||[object.points||[]];return rings.reduce(function(total,ring){return total+global.StudioPathCorners.selfIntersectionCount(ring,object.closed!==false);},0);}


function selectedMulti(type,id){return state.multiSelection.some(function(item){return item.type===type&&item.id===id;});}
function objectLayer(type,object){
 if(type==='boardShape')return 'board';if(type==='holeCutter'||type==='screwHole')return 'holeCutters';
 if(type==='path')return object.kind==='procedural'?'procedural':'handdrawn';
 if(type==='hole')return 'holes';if(type==='component')return 'componentText';if(type==='cutter')return 'cutters';if(type==='stamp')return 'stamps';if(type==='connector')return 'connectors';if(type==='scatter')return 'scatter';
 if(type==='label')return object.kind==='componentText'?'componentText':'labels';return null;
}
function objectSelectable(type,object){var layer=objectLayer(type,object);return layer===state.activeLayer&&state.layers[layer]!==false;}
function updateSelectionInfo(){var el=root.querySelector('#selection-info'),active=selected(),edgeSelected=!!(state.edgeTarget&&state.edgeTarget.selected&&active&&state.edgeTarget.objectId===active.object.id);if(el){var count=state.nodeSelection.length||state.multiSelection.length;el.textContent=edgeSelected?'Edge selected · adjacent BCI anchors':count?(state.nodeSelection.length?state.nodeSelection.length+' '+(state.nodeSelection.length===1?'vertex':'vertices')+' selected':state.multiSelection.length+' '+(state.multiSelection.length===1?'shape':'shapes')+' selected')+' · '+state.selectionMode.toUpperCase():active?objectTitle(active.type,active.object)+' selected':'Nothing selected. Choose a tool or select an object on the board.';}setText('#selection-count',edgeSelected?'Edge':state.nodeSelection.length?state.nodeSelection.length+' '+(state.nodeSelection.length===1?'vertex':'vertices'):state.multiSelection.length?state.multiSelection.length+' '+(state.multiSelection.length===1?'shape':'shapes'):active?'1 object':'No selection');refreshSelectionActions();}
function getNodeSelectionBounds(pick){var ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[],points=state.nodeSelection.map(function(i){return ring[i];}).filter(Boolean);if(!points.length)return null;return {minX:Math.min.apply(null,points.map(function(p){return p.x;})),maxX:Math.max.apply(null,points.map(function(p){return p.x;})),minY:Math.min.apply(null,points.map(function(p){return p.y;})),maxY:Math.max.apply(null,points.map(function(p){return p.y;}))};}
function ellipseRing(cx,cy,rx,ry,segments){var points=[],count=segments||32;for(var i=0;i<count;i++){var angle=i*Math.PI*2/count;points.push({x:cx+Math.cos(angle)*rx,y:cy+Math.sin(angle)*ry});}return points;}
function geometryForObject(type,object){
 if(type==='boardShape'||type==='holeCutter')return {rings:object.rings||[object.points||[]],closed:true};
 if(type==='screwHole')return {rings:[ellipseRing(object.x,object.y,(Number(object.outerDiameter)||4)/10/state.width,(Number(object.outerDiameter)||4)/10/state.height,32)],closed:true};
 if(type==='path')return {rings:[object.points||[]],closed:!!object.closed};
 if(type==='cutter'){var x1=Math.min(object.x1,object.x2),x2=Math.max(object.x1,object.x2),y1=Math.min(object.y1,object.y2),y2=Math.max(object.y1,object.y2);return {rings:[object.shape==='circle'?ellipseRing((x1+x2)/2,(y1+y2)/2,(x2-x1)/2,(y2-y1)/2):[{x:x1,y:y1},{x:x2,y:y1},{x:x2,y:y2},{x:x1,y:y2}]],closed:true};}
 var cx=Number(object.x),cy=Number(object.y);if(!Number.isFinite(cx)||!Number.isFinite(cy))return {rings:[],closed:false};
 var view=geometry(),minPixels=Math.min(view.w,view.h),dpr=global.devicePixelRatio||1;
 if(type==='hole'||type==='scatter'||type==='connector'||type==='stamp'&&object.shape!=='square'){var radius=Number(object.radius||object.size||.012),pixelRadius=type==='scatter'?Math.max(1.5*dpr,radius*minPixels):radius*minPixels;return {rings:[ellipseRing(cx,cy,pixelRadius/view.w,pixelRadius/view.h)],closed:true};}
 if(type==='label'){var text=String(object.text||'LABEL'),fontSize=Number(object.size)||12,labelWidth=Math.max(.012,text.length*7*dpr/view.w),labelHeight=Math.max(.012,fontSize*dpr/view.h);return {rings:[[{x:cx,y:cy-labelHeight},{x:cx+labelWidth,y:cy-labelHeight},{x:cx+labelWidth,y:cy},{x:cx,y:cy}]],closed:true};}
 var w=type==='stamp'&&object.shape==='square'?2*Number(object.size||.018)*minPixels/view.w:Number(object.width||object.size||object.radius||.018),h=type==='stamp'&&object.shape==='square'?2*Number(object.size||.018)*minPixels/view.h:Number(object.height||object.size||object.radius||.018),angle=(Number(object.rotation)||0)*Math.PI/180,points=[];
 [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].forEach(function(v){points.push({x:cx+v[0]*Math.cos(angle)-v[1]*Math.sin(angle),y:cy+v[0]*Math.sin(angle)+v[1]*Math.cos(angle)});});
 return {rings:[points],closed:true};
}
function insidePolygon(p,poly){return global.StudioSelectionSets?global.StudioSelectionSets.pointInPolygon(p,poly):false;}
function getSelectionRegion(g){return global.StudioSelectionSets?global.StudioSelectionSets.regionFromGesture(g):[];}
function objectIntersectsRegion(type,object,region){var geometry=geometryForObject(type,object);if(!global.StudioSelectionSets)return false;if(type==='boardShape'||type==='holeCutter')return global.StudioSelectionSets.polygonIntersectsRegion(geometry.rings,region);return global.StudioSelectionSets.pathIntersectsRegion(geometry.rings,geometry.closed,region);}
function setActiveObjectFromMulti(){if(!state.multiSelection.length){state.selectedId=null;state.selectedType=null;state.selectedVertex=-1;return;}var item=state.multiSelection[state.multiSelection.length-1],obj=(objectCollections()[item.type]||[]).find(function(value){return value.id===item.id;});state.selectedType=obj?item.type:null;state.selectedId=obj?item.id:null;state.selectedVertex=-1;}
function applyObjectTapSelection(hit){
 if(!hit||!objectSelectable(hit.type,hit.object)){if(state.selectionMode==='replace'){state.multiSelection=[];setActiveObjectFromMulti();}updateSelectionInfo();renderToolFlyout();renderToolOptions();render();return;}
 var item={type:hit.type,id:hit.object.id};state.nodeSelection=[];
 state.multiSelection=global.StudioSelectionSets.applySelection(state.multiSelection,item,state.selectionMode);
 setActiveObjectFromMulti();var activeVector=selected();state.nodeEditMode=!!(activeVector&&['boardShape','holeCutter','path'].indexOf(activeVector.type)>=0&&activeVector.object.kind!=='procedural');updateSelectionInfo();renderToolFlyout();renderToolOptions();render();announce(state.multiSelection.length+' shape(s) selected.');
}
function applyNodeTapSelection(hit,vertex,ringIndex){
 if(!hit||!objectSelectable(hit.type,hit.object)||['boardShape','holeCutter','path'].indexOf(hit.type)<0||hit.object.kind==='procedural'){announce('Choose an editable vector and a vertex.');return false;}
 var rings=Array.isArray(hit.object.rings)&&hit.object.rings.length?hit.object.rings:null;
 var normalizedRingIndex=rings&&Number.isInteger(ringIndex)&&ringIndex>=0&&ringIndex<rings.length?ringIndex:0;
 var ring=rings?rings[normalizedRingIndex]:(Array.isArray(hit.object.points)?hit.object.points:null);
 if(!Array.isArray(ring)||!Number.isInteger(vertex)||vertex<0||vertex>=ring.length){announce('That node is no longer available.');return false;}
 ring.forEach(function(point){if(!point.nodeId)point.nodeId=uid('node');});
 if(state.selectedId!==hit.object.id||state.selectedType!==hit.type||state.selectedRingIndex!==normalizedRingIndex)state.nodeSelection=[];
 state.selectedType=hit.type;state.selectedId=hit.object.id;state.selectedRingIndex=normalizedRingIndex;state.multiSelection=[];
 state.nodeSelection=global.StudioSelectionSets.applyNodeSelection(state.nodeSelection,vertex,state.selectionMode);
 state.selectedVertex=state.nodeSelection.length?(state.nodeSelection.indexOf(vertex)>=0?vertex:state.nodeSelection[state.nodeSelection.length-1]):-1;
 var activePoint=state.selectedVertex>=0?ring[state.selectedVertex]:null;
 state.nodeControlSet=nodeUsesBezier(activePoint)?'bezier':'standard';
 state.nodeDoubleTapCandidate=null;state.nodeSelectionConfirmed=false;
 updateSelectionInfo();renderToolFlyout();renderToolOptions();render();
 return state.nodeSelection.indexOf(vertex)>=0;
}
function finishSelectionGesture(){
 var g=state.selectionGesture;if(!g)return;state.selectionGesture=null;var region=getSelectionRegion(g),matches=[];
 if(state.tool==='edit'||state.nodeEditMode){
  var pick=selected(),ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[];
  ring.forEach(function(point,index){if(insidePolygon(point,region))matches.push(index);});
  if(state.selectionMode==='replace')state.nodeSelection=[];
  matches.forEach(function(index){state.nodeSelection=global.StudioSelectionSets.applyNodeSelection(state.nodeSelection,index,state.selectionMode==='replace'?'add':state.selectionMode);});
  state.nodeSelectionConfirmed=false;state.selectedVertex=state.nodeSelection.length?state.nodeSelection[state.nodeSelection.length-1]:-1;
 }else{
  var collections=objectCollections(),found=[];
  Object.keys(collections).forEach(function(type){collections[type].forEach(function(object){if(objectSelectable(type,object)&&objectIntersectsRegion(type,object,region))found.push({type:type,object:object});});});
  if(state.selectionMode==='replace')state.multiSelection=[];
  found.forEach(function(hit){state.multiSelection=global.StudioSelectionSets.applySelection(state.multiSelection,{type:hit.type,id:hit.object.id},state.selectionMode==='replace'?'add':state.selectionMode);});
  setActiveObjectFromMulti();
 }
 updateSelectionInfo();renderToolFlyout();renderToolOptions();render();announce((state.tool==='edit'||state.nodeEditMode)?state.nodeSelection.length+' vertex/vertices selected.':state.multiSelection.length+' object(s) selected.');
}
function historySnapshot(){var keys=['paths','holes','screwHoles','components','cutters','stamps','connectors','scatter','labels','boardShapes','holeCutters'];var snap={};keys.forEach(function(key){snap[key]=JSON.parse(JSON.stringify(state[key]));});snap.board={mode:state.mode,width:state.width,height:state.height,padding:state.padding,shrinkPaths:!!state.shrinkPaths};snap.appearance=JSON.parse(JSON.stringify(state.colors));snap.settings={name:state.name,seed:state.seed,count:state.count,proceduralEngine:state.proceduralEngine,proceduralSettings:JSON.parse(JSON.stringify(state.proceduralSettings)),snap:state.snap,wrapGuides:state.wrapGuides,grid:state.grid,ruler:state.ruler,checkerScale:state.checkerScale||24,holeRadius:state.holeRadius,cutterShape:state.cutterShape,stampShape:state.stampShape,stampSize:state.stampSize,terminalKind:state.terminalKind,scatterSize:state.scatterSize,labelText:state.labelText,busWidth:state.busWidth};return snap;}
function applyHistorySnapshot(snap){Object.keys(snap).forEach(function(key){if(key==='board'){state.mode=snap.board.mode;state.width=snap.board.width;state.height=snap.board.height;state.padding=snap.board.padding;state.shrinkPaths=!!snap.board.shrinkPaths;cropMaskCacheKey='';}else if(key==='appearance')state.colors=JSON.parse(JSON.stringify(snap.appearance));else if(key==='settings'){state.name=snap.settings.name;state.seed=snap.settings.seed;state.count=snap.settings.count;state.proceduralEngine=snap.settings.proceduralEngine;state.proceduralSettings=JSON.parse(JSON.stringify(snap.settings.proceduralSettings));state.snap=snap.settings.snap;state.wrapGuides=snap.settings.wrapGuides;state.grid=snap.settings.grid;state.ruler=!!snap.settings.ruler;state.checkerScale=snap.settings.checkerScale||24;state.holeRadius=snap.settings.holeRadius;state.cutterShape=snap.settings.cutterShape;state.stampShape=snap.settings.stampShape;state.stampSize=snap.settings.stampSize;state.terminalKind=snap.settings.terminalKind;state.scatterSize=snap.settings.scatterSize;state.labelText=snap.settings.labelText;state.busWidth=snap.settings.busWidth;}else state[key]=JSON.parse(JSON.stringify(snap[key]));});}
function pushHistory(){var snap=historySnapshot();if(state.historyIndex>=0&&JSON.stringify(state.history[state.historyIndex])===JSON.stringify(snap)){updateHistoryButtons();return;}state.history=state.history.slice(0,state.historyIndex+1);state.history.push(snap);if(state.history.length>60)state.history.shift();state.historyIndex=state.history.length-1;updateHistoryButtons();}
function beginHistory(){if(state.historyBefore)return;if(state.historyIndex<0)pushHistory();state.historyBefore=historySnapshot();}
function commitHistory(){if(!state.historyBefore)return;var before=state.historyBefore,after=historySnapshot();state.historyBefore=null;if(JSON.stringify(before)!==JSON.stringify(after))pushHistory();else updateHistoryButtons();}
function rollbackHistory(){if(!state.historyBefore)return;applyHistorySnapshot(state.historyBefore);state.historyBefore=null;clearSelection();reflectControls();renderToolOptions();updateStatus();render();updateHistoryButtons();}
function withHistory(action){beginHistory();try{action();commitHistory();}catch(error){rollbackHistory();throw error;}}
function updateHistoryButtons(){var undo=root.querySelector('[data-action="undo"]'),redo=root.querySelector('[data-action="redo"]');if(undo)undo.disabled=state.historyIndex<=0;if(redo)redo.disabled=state.historyIndex<0||state.historyIndex>=state.history.length-1;}
function applyHistory(direction){if(state.pen)cancelPen('Incomplete stroke cancelled before history navigation.');if(state.historyBefore)commitHistory();if(!state.history.length){announce('No edit history yet.');updateHistoryButtons();return;}var next=state.historyIndex+(direction==='undo'?-1:1);if(next<0||next>=state.history.length){announce(direction==='undo'?'Nothing to undo.':'Nothing to redo.');updateHistoryButtons();return;}state.historyIndex=next;applyHistorySnapshot(state.history[next]);clearSelection();reflectControls();renderToolFlyout();renderToolOptions();updateStatus();render();updateHistoryButtons();announce(direction==='undo'?'Undo applied.':'Redo applied.');}
function selectObject(type,object,vertex,ringIndex){
 if(state.selectedId!== (object&&object.id)||state.selectedType!==type){state.nodeSelection=[];state.multiSelection=[];}
 state.selectedType=object?type:null;state.selectedId=object?object.id:null;
 state.selectedVertex=typeof vertex==='number'?vertex:-1;state.selectedRingIndex=typeof ringIndex==='number'?ringIndex:0;
 root.querySelector('#selection-info').textContent=object?objectTitle(type,object):'Nothing selected. Choose a tool or select an object on the board.';
 updateSelectionInfo();renderToolFlyout();renderToolOptions();render();
}
function objectTitle(type,obj){
 var names={path:obj.kind==='handdrawn'?'Hand-drawn bus':'Procedural bus',boardShape:'PCB base shape',holeCutter:obj.kind==='screw'?'Screw cutter':'Board hole cutter',screwHole:'Screw hole',hole:'Board hole',component:'Component marker',cutter:'Line cutter',stamp:'Line stamp',connector:'Connector terminal',scatter:'Scatter point',label:obj.kind==='componentText'?'Component text':'Manual label'};
 return names[type]+' · '+(obj.name||obj.label||obj.text||obj.id);
}
function boardProjectionBounds(){var points=[];state.boardShapes.forEach(function(shape){(shape.rings||[shape.points||[]]).forEach(function(ring){(ring||[]).forEach(function(p){if(Number.isFinite(p.x)&&Number.isFinite(p.y))points.push(p);});});});if(!points.length)return {minX:0,minY:0,maxX:1,maxY:1};return {minX:Math.min.apply(null,points.map(function(p){return p.x;})),minY:Math.min.apply(null,points.map(function(p){return p.y;})),maxX:Math.max.apply(null,points.map(function(p){return p.x;})),maxY:Math.max.apply(null,points.map(function(p){return p.y;}))};}
function restorePathShrinkBaseline(path){if(!path||!Array.isArray(path.shrinkOriginalPoints))return;path.points=path.shrinkOriginalPoints.map(cloneVectorNode);delete path.shrinkOriginalPoints;}
function applyPathShrink(path){if(!path||!Array.isArray(path.points))return;if(!state.shrinkPaths){restorePathShrinkBaseline(path);return;}if(!Array.isArray(path.shrinkOriginalPoints))path.shrinkOriginalPoints=path.points.map(cloneVectorNode);var b=boardProjectionBounds(),bw=Math.max(1e-8,b.maxX-b.minX),bh=Math.max(1e-8,b.maxY-b.minY),px=Math.max(0,state.padding)/Math.max(1,state.width),py=Math.max(0,state.padding)/Math.max(1,state.height),sx=clamp(1-2*px/bw,0,1),sy=clamp(1-2*py/bh,0,1),cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2;path.points=path.shrinkOriginalPoints.map(function(src){var p=cloneVectorNode(src);function tr(v){return v?{x:cx+(v.x-cx)*sx,y:cy+(v.y-cy)*sy}:null;}var a=tr(src);p.x=a.x;p.y=a.y;if(src.handleIn)p.handleIn=tr(src.handleIn);if(src.handleOut)p.handleOut=tr(src.handleOut);if(src.bciOrigin)p.bciOrigin=tr(src.bciOrigin);return p;});}
function applyPersistentPathShrink(){state.paths.forEach(applyPathShrink);}
function setPathShrinkEnabled(on){state.shrinkPaths=!!on;applyPersistentPathShrink();render();updateStatus();announce(state.shrinkPaths?'Path shrink is enabled and will be reapplied after regeneration.':'Path shrink disabled; original path geometry restored.');}
function buildPattern(){
 var engineApi=global.StudioProceduralEngines;
 if(!engineApi){announce('Procedural engine module is unavailable.');return;}
 var result;
 try{result=engineApi.generate(state.proceduralEngine,{
  mode:state.mode,width:state.width,height:state.height,padding:0,
  seed:state.seed,count:state.count,density:state.proceduralSettings.density,spacing:state.proceduralSettings.spacing,
  branching:state.proceduralSettings.branching,companions:state.proceduralSettings.companions,
  irregularity:state.proceduralSettings.irregularity,edgeWeightRandomization:state.proceduralSettings.edgeWeightRandomization,edgeWeightStrength:state.proceduralSettings.edgeWeightStrength,
  strokeWeight:state.proceduralSettings.strokeWeight,strokeVariation:state.proceduralSettings.strokeVariation,startPad:state.proceduralSettings.startPad,endPad:state.proceduralSettings.endPad,padRandomize:state.proceduralSettings.padRandomize,padProbability:state.proceduralSettings.padProbability,padStyleSet:state.proceduralSettings.padStyleSet
 });}catch(error){console.error('Procedural pattern generation failed:',error);announce('Procedural pattern generation failed: '+error.message);return;}
 var generated=(result&&result.paths)||[];
 var preserved=state.paths.filter(function(p){return p.kind!=='procedural';});
 var records=generated.map(function(item,index){
  return {id:uid('procedural'),kind:'procedural',editable:false,
   name:item.name||result.engineName+' '+String(index+1).padStart(2,'0'),
   engineId:item.engineId||result.engineId,hybridSource:item.hybridSource||null,seed:state.seed,logicalPathId:item.logicalPathId||null,logicalEdgeWeights:item.logicalEdgeWeights||[],graphWeight:item.graphWeight,strokeScale:item.strokeScale||1,terminalStart:!!item.terminalStart,terminalEnd:!!item.terminalEnd,startTerminalId:item.startTerminalId||null,endTerminalId:item.endTerminalId||null,startPad:item.startPad||'off',endPad:item.endPad||'off',
   points:item.points.map(function(point){return {x:point.x,y:point.y,corner:'bevel'};}),
   width:1.0+(index%4)*0.12,color:state.colors.bus};
 });
 state.paths=preserved.concat(records);state.generatedEngine=result.engineId;applyPersistentPathShrink();cropMaskCacheKey='';
 clearSelection();updateStatus();render();
 announce('Generated '+records.length+' paths with '+result.engineName+'. Visual artwork only; not electrically validated.');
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
function canvasScale(){var rect=canvas.getBoundingClientRect();return {x:canvas.width/Math.max(1,rect.width),y:canvas.height/Math.max(1,rect.height)};}
function pointerPixel(event,rect){rect=rect||canvas.getBoundingClientRect();var scale=canvasScale();return {x:(event.clientX-rect.left)*scale.x,y:(event.clientY-rect.top)*scale.y};}
function snapBoardPoint(nx,ny,excludeComponentId){
 if(!state.snap)return {x:nx,y:ny};
 nx=Math.round(nx/.025)*.025;ny=Math.round(ny/.025)*.025;
 var nearestPad=null,nearestPadDistance=.024;
 state.components.forEach(function(component){
  if(component.missingComponent||component.id===excludeComponentId)return;
  (contactPadsByAsset[component.assetId]||[]).forEach(function(pad){
   var angle=(Number(component.rotation)||0)*Math.PI/180,w=component.width||.075,h=component.height||.05;
   var lx=(Number(pad.x)-.5)*w,ly=(Number(pad.y)-.5)*h;
   var snapX=component.x+lx*Math.cos(angle)-ly*Math.sin(angle),snapY=component.y+lx*Math.sin(angle)+ly*Math.cos(angle);
   var distance=Math.hypot(nx-snapX,ny-snapY);
   if(distance<nearestPadDistance){nearestPadDistance=distance;nearestPad={x:snapX,y:snapY};}
  });
 });
 return nearestPad||{x:nx,y:ny};
}
function snapComponentPosition(component,x,y,excludeId){
 if(!state.snap)return {x:x,y:y};
 var rules=global.StudioComponentRules;
 if(!rules||!rules.snapComponentToContactPads)return {x:Math.round(x/.025)*.025,y:Math.round(y/.025)*.025};
 return rules.snapComponentToContactPads(component.assetId,component.width||.075,component.height||.05,component.rotation||0,x,y,state.components,contactPadsByAsset,excludeId||null,.025,.024);
}
function workspaceSelectionPoint(event){
 var rect=canvas.getBoundingClientRect(),box=geometry(),pixel=pointerPixel(event,rect);
 /* The surrounding workspace is an unbounded selection surface; never clamp a lasso or rectangle to the document. */
 return {x:(pixel.x-box.x)/Math.max(1,box.w),y:(pixel.y-box.y)/Math.max(1,box.h)};
}
function toNormal(event,applySnap){
 var rect=canvas.getBoundingClientRect(),box=geometry(),pixel=pointerPixel(event,rect);
 var nx=(pixel.x-box.x)/box.w,ny=(pixel.y-box.y)/box.h;
 if(state.snap&&applySnap!==false){var snapped=snapBoardPoint(nx,ny);nx=snapped.x;ny=snapped.y;}
 var isBaseTool=state.tool.indexOf('board-')===0||state.tool==='hole-cutter';
 var padX=state.mode==='physical'&&!isBaseTool?clamp(state.padding/state.width,.015,.22):0;
 var padY=state.mode==='physical'&&!isBaseTool?clamp(state.padding/state.height,.015,.22):0;
 return {x:clamp(nx,padX,1-padX),y:clamp(ny,padY,1-padY)};
}
function distPointSegment(p,a,b){
 var dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
 if(!l)return Math.hypot(p.x-a.x,p.y-a.y);
 var t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/l,0,1);
 return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function pointToFootprintDistance(point,rings){var best=Infinity;(rings||[]).forEach(function(ring){if(!ring||ring.length<2)return;if(global.StudioSelectionSets&&global.StudioSelectionSets.pointInPolygon(point,ring)){best=0;return;}for(var i=0;i<ring.length;i++)best=Math.min(best,distPointSegment(point,ring[i],ring[(i+1)%ring.length]));});return best;}
function findHit(point,layerFilter){
 var best=.032,hit=null;
 function consider(type,obj,d,ringIndex){if(layerFilter&&!objectSelectable(type,obj))return;if(d<best){best=d;hit={type:type,object:obj,ringIndex:typeof ringIndex==='number'?ringIndex:0};}}
 state.paths.forEach(function(path){for(var i=0;i<path.points.length-1;i++)consider('path',path,distPointSegment(point,path.points[i],path.points[i+1]));if(path.closed&&path.points.length>2)consider('path',path,distPointSegment(point,path.points[path.points.length-1],path.points[0]));});
 state.holes.forEach(function(o){consider('hole',o,Math.abs(Math.hypot(o.x-point.x,o.y-point.y)-(o.radius||.014)));});
 state.components.forEach(function(o){if(!o.missingComponent){var footprint=geometryForObject('component',o);consider('component',o,pointToFootprintDistance(point,footprint.rings));}});
 state.cutters.forEach(function(o){var footprint=geometryForObject('cutter',o);consider('cutter',o,pointToFootprintDistance(point,footprint.rings));});
 state.stamps.forEach(function(o){var footprint=geometryForObject('stamp',o);consider('stamp',o,pointToFootprintDistance(point,footprint.rings));});
 state.connectors.forEach(function(o){var footprint=geometryForObject('connector',o);consider('connector',o,pointToFootprintDistance(point,footprint.rings));});
 state.scatter.forEach(function(o){var footprint=geometryForObject('scatter',o);consider('scatter',o,pointToFootprintDistance(point,footprint.rings));});
 state.labels.forEach(function(o){var text=String(o.text||'LABEL'),fontSize=Number(o.size)||12,w=Math.max(.012,text.length*fontSize*.58/state.width),h=Math.max(.012,fontSize/state.height),ring=[{x:o.x,y:o.y-h},{x:o.x+w,y:o.y-h},{x:o.x+w,y:o.y},{x:o.x,y:o.y}];consider('label',o,pointToFootprintDistance(point,[ring]));});
 state.boardShapes.forEach(function(shape){var rings=shape.rings||[shape.points],bestRing=0,bestDistance=Infinity,insideAny=false;rings.forEach(function(ring,ri){for(var i=0;i<ring.length;i++)bestDistance=Math.min(bestDistance,distPointSegment(point,ring[i],ring[(i+1)%ring.length]));if(global.StudioSelectionSets&&global.StudioSelectionSets.pointInPolygonRings(point,rings)){insideAny=true;if(bestDistance===Infinity)bestRing=ri;}});if(insideAny)bestDistance=Math.min(bestDistance,.031);for(var ri=0;ri<rings.length;ri++){var d=Infinity;for(var j=0;j<rings[ri].length;j++)d=Math.min(d,distPointSegment(point,rings[ri][j],rings[ri][(j+1)%rings[ri].length]));if(d<=bestDistance){bestDistance=d;bestRing=ri;}}consider('boardShape',shape,bestDistance,bestRing);});
 state.screwHoles.forEach(function(o){var dx=(point.x-o.x)*state.width,dy=(point.y-o.y)*state.height,rad=Math.hypot(dx,dy),outer=(Number(o.outerDiameter)||4)/10;consider('screwHole',o,Math.abs(rad-outer)/Math.max(1,state.width,state.height));});
 state.holeCutters.forEach(function(shape){var rings=shape.rings||[shape.points],bestRing=0,bestDistance=Infinity,insideAny=false;rings.forEach(function(ring,ri){for(var i=0;i<ring.length;i++)bestDistance=Math.min(bestDistance,distPointSegment(point,ring[i],ring[(i+1)%ring.length]));if(global.StudioSelectionSets&&global.StudioSelectionSets.pointInPolygonRings(point,rings))insideAny=true;});if(insideAny)bestDistance=Math.min(bestDistance,.031);for(var ri=0;ri<rings.length;ri++){var d=Infinity;for(var j=0;j<rings[ri].length;j++)d=Math.min(d,distPointSegment(point,rings[ri][j],rings[ri][(j+1)%rings[ri].length]));if(d<=bestDistance){bestDistance=d;bestRing=ri;}}consider('holeCutter',shape,bestDistance,bestRing);});
 return hit;
}
function closestPointOnSegment(point,a,b){var dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?clamp(((point.x-a.x)*dx+(point.y-a.y)*dy)/len,0,1):0;return {x:a.x+t*dx,y:a.y+t*dy};}
function nearestTouchNodeHit(event,layerFilter){
 var box=geometry(),pixel=pointerPixel(event),scale=canvasScale(),limit=32*Math.max(scale.x,scale.y),best=limit,bestHit=null;
 function scan(type,object){
  if(!objectSelectable(type,object)||['boardShape','holeCutter','path'].indexOf(type)<0||object.kind==='procedural')return;
  var rings=Array.isArray(object.rings)&&object.rings.length?object.rings:[object.points||[]];
  rings.forEach(function(ring,ringIndex){(ring||[]).forEach(function(point,index){var p=toPixel(point,box),distance=Math.hypot(p.x-pixel.x,p.y-pixel.y);if(distance<best){best=distance;bestHit={type:type,object:object,ringIndex:ringIndex,nodeIndex:index,distance:distance};}});});
 }
 if(layerFilter==='board'||layerFilter===null||layerFilter===undefined)state.boardShapes.forEach(function(object){scan('boardShape',object);});
 if(layerFilter==='holeCutters'||layerFilter===null||layerFilter===undefined)state.holeCutters.forEach(function(object){scan('holeCutter',object);});
 if(layerFilter==='handdrawn'||layerFilter===null||layerFilter===undefined)state.paths.forEach(function(object){if(object.kind==='handdrawn')scan('path',object);});
 return bestHit;
}
function nearestVectorEdge(point,ring,closed,box,threshold){
 var count=ring?ring.length:0,segments=closed?count:Math.max(0,count-1),best=Infinity,result=null;
 for(var i=0;i<segments;i++){
  var j=(i+1)%count,projection=closestPointOnSegment(point,ring[i],ring[j]),distance=Math.hypot((point.x-projection.x)*box.w,(point.y-projection.y)*box.h);
  if(distance<best){best=distance;result={segmentIndex:i,nextIndex:j,a:{x:ring[i].x,y:ring[i].y},b:{x:ring[j].x,y:ring[j].y},point:{x:projection.x,y:projection.y},distance:distance};}
 }
 return result&&best<=threshold?result:null;
}
function isBciAnchor(point){return !!point&&!nodeUsesBezier(point)&&point.nodeType!=='bezier'&&!point.bciSplitId&&(point.controlMode==='bci'||!point.controlMode);}
function translateBciAnchor(point,dx,dy){point.x=clamp(point.x+dx,0,1);point.y=clamp(point.y+dy,0,1);if(point.bciOrigin){point.bciOrigin.x=clamp(point.bciOrigin.x+dx,0,1);point.bciOrigin.y=clamp(point.bciOrigin.y+dy,0,1);}}
function nearestVertex(point,path){
 var index=-1,box=geometry(),rect=canvas.getBoundingClientRect(),scale=canvas.width/Math.max(1,rect.width),best=22*scale;
 path.points.forEach(function(p,i){var d=Math.hypot((p.x-point.x)*box.w,(p.y-point.y)*box.h);if(d<best){best=d;index=i;}});
 return index;
}
function drawGrid(c,box){
 var unit=Math.max(12,(global.devicePixelRatio||1)*22),x0=box?box.x:0,y0=box?box.y:0,x1=box?box.x+box.w:canvas.width,y1=box?box.y+box.h:canvas.height;
 c.save();c.beginPath();c.rect(x0,y0,x1-x0,y1-y0);c.clip();c.strokeStyle='rgba(130,174,157,.10)';c.lineWidth=1;
 for(var x=Math.floor(x0/unit)*unit;x<x1;x+=unit){c.beginPath();c.moveTo(x,y0);c.lineTo(x,y1);c.stroke();}
 for(var y=Math.floor(y0/unit)*unit;y<y1;y+=unit){c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.stroke();}
 c.restore();
}
function traceVectorRings(target,rings,box,reverse){(rings||[]).forEach(function(sourceRing){var ring=reverse?sourceRing.slice().reverse():sourceRing;if(!ring||ring.length<3)return;var api=global.StudioPathCorners,commands=api&&api.expandCorners?api.expandCorners(ring,true):[];if(!commands.length){var first=toPixel(ring[0],box);target.moveTo(first.x,first.y);for(var i=1;i<ring.length;i++){var p=toPixel(ring[i],box);target.lineTo(p.x,p.y);}target.closePath();return;}commands.forEach(function(command){if(command.type==='M'){var m=toPixel(command,box);target.moveTo(m.x,m.y);}else if(command.type==='L'){var l=toPixel(command,box);target.lineTo(l.x,l.y);}else if(command.type==='Q'){var cp=toPixel({x:command.cx,y:command.cy},box),ep=toPixel(command,box);target.quadraticCurveTo(cp.x,cp.y,ep.x,ep.y);}else if(command.type==='C'){var c1=toPixel({x:command.c1x,y:command.c1y},box),c2=toPixel({x:command.c2x,y:command.c2y},box),ce=toPixel(command,box);target.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,ce.x,ce.y);}else if(command.type==='Z')target.closePath();});});}
function traceVectorShape(target,shape,box,reverse){traceVectorRings(target,shape.rings||[shape.points],box,!!reverse);}
function applyBoardClip(box){ctx.beginPath();if(state.boardShapes.length)state.boardShapes.forEach(function(shape){traceVectorShape(ctx,shape,box);});else ctx.rect(box.x,box.y,box.w,box.h);if(state.layers.holeCutters)state.holeCutters.forEach(function(shape){traceVectorShape(ctx,shape,box,true);});ctx.clip('nonzero');}
function buildInnerCropMask(box){
 var pad=Math.max(0,Number(state.padding)||0),key=[canvas.width,canvas.height,state.width,state.height,pad,box.x,box.y,box.w,box.h,JSON.stringify(state.boardShapes),JSON.stringify(state.layers.holeCutters?state.holeCutters:[])].join('|');
 if(key===cropMaskCacheKey&&cropMaskCanvas.width===canvas.width&&cropMaskCanvas.height===canvas.height)return cropMaskCanvas;
 cropMaskCacheKey=key;cropMaskCanvas.width=canvas.width;cropMaskCanvas.height=canvas.height;cropMaskContext=cropMaskCanvas.getContext('2d');
 var m=cropMaskContext;m.clearRect(0,0,cropMaskCanvas.width,cropMaskCanvas.height);
 // Construct the inset in physical millimetres, then map it into the viewport.
 // Separate X/Y scales preserve exact millimetre distances on non-square boards.
 var ppmX=box.w/Math.max(1,state.width),ppmY=box.h/Math.max(1,state.height),mmBox={x:0,y:0,w:state.width,h:state.height};
 m.save();m.setTransform(ppmX,0,0,ppmY,box.x,box.y);
 m.fillStyle='#fff';m.globalCompositeOperation='source-over';m.beginPath();
 if(state.boardShapes.length)state.boardShapes.forEach(function(shape){traceVectorShape(m,shape,mmBox);});
 else m.rect(0,0,state.width,state.height);
 m.fill('nonzero');
 if(state.layers.holeCutters&&state.holeCutters.length){
  m.globalCompositeOperation='destination-out';
  state.holeCutters.forEach(function(shape){m.beginPath();traceVectorShape(m,shape,mmBox);m.fill('nonzero');});
 }
 if(pad>0){
  m.globalCompositeOperation='destination-out';m.lineWidth=pad*2;m.lineJoin='round';m.lineCap='round';m.strokeStyle='#000';
  if(state.boardShapes.length)state.boardShapes.forEach(function(shape){m.beginPath();traceVectorShape(m,shape,mmBox);m.stroke();});
  else{m.beginPath();m.rect(0,0,state.width,state.height);m.stroke();}
  if(state.layers.holeCutters&&state.holeCutters.length)state.holeCutters.forEach(function(shape){m.beginPath();traceVectorShape(m,shape,mmBox);m.stroke();});
 }
 m.restore();return cropMaskCanvas;
}
function applyInnerCropMask(target,box){var mask=buildInnerCropMask(box);target.save();target.globalCompositeOperation='destination-in';target.drawImage(mask,0,0);target.restore();}
function drawHanddrawnLayer(box){var off=handdrawnCanvas,oc=handdrawnContext;if(!oc)return;if(off.width!==canvas.width||off.height!==canvas.height){off.width=canvas.width;off.height=canvas.height;}oc.clearRect(0,0,off.width,off.height);if(state.layers.handdrawn)state.paths.filter(function(p){return p.kind==='handdrawn';}).forEach(function(p){drawPath(oc,p,box,p.id===state.selectedId&&state.selectedType==='path');});applyInnerCropMask(oc,box);ctx.drawImage(off,0,0);}
function drawCanvasSurface(box){
 ctx.save();ctx.fillStyle=state.colors.canvas||'#111b1d';ctx.fillRect(box.x,box.y,box.w,box.h);
 if(state.backgroundTextureImage&&state.backgroundTextureImage.complete&&state.backgroundTextureImage.naturalWidth){if(state.mode==='seamless'){var canvasPattern=ctx.createPattern(state.backgroundTextureImage,'repeat');ctx.fillStyle=canvasPattern;ctx.fillRect(box.x,box.y,box.w,box.h);}else ctx.drawImage(state.backgroundTextureImage,box.x,box.y,box.w,box.h);}
 ctx.strokeStyle=state.colors.canvasBorder||'#78918b';ctx.lineWidth=2*(global.devicePixelRatio||1);ctx.strokeRect(box.x,box.y,box.w,box.h);ctx.restore();
}
function drawBoard(box){
 if(!state.layers.board)return;
  var positiveShapes=state.boardShapes.filter(function(shape){return shape.polarity!=='negative';}),negativeShapes=state.boardShapes.filter(function(shape){return shape.polarity==='negative';}),boardDpr=global.devicePixelRatio||1;
  positiveShapes.forEach(function(shape){ctx.beginPath();traceVectorShape(ctx,shape,box);ctx.fillStyle=state.colors.board||'#17302d';ctx.fill('nonzero');});
  if(!state.boardShapes.length){ctx.fillStyle=state.colors.board||'#17302d';ctx.fillRect(box.x,box.y,box.w,box.h);}
  if(negativeShapes.length){ctx.save();ctx.globalCompositeOperation='destination-out';negativeShapes.forEach(function(shape){ctx.beginPath();traceVectorShape(ctx,shape,box);ctx.fill('nonzero');});ctx.restore();}
  ctx.save();ctx.strokeStyle=state.colors.boardBorder||'#56786c';ctx.lineWidth=2*boardDpr;
  positiveShapes.concat(negativeShapes).forEach(function(shape){ctx.beginPath();traceVectorShape(ctx,shape,box);ctx.stroke();});
  if(!state.boardShapes.length)ctx.strokeRect(box.x,box.y,box.w,box.h);
  if(!state.exporting&&!state.boardOutlinesHidden&&state.selectedType==='boardShape'){var selectedBoard=state.boardShapes.find(function(shape){return shape.id===state.selectedId;});if(selectedBoard){ctx.beginPath();traceVectorShape(ctx,selectedBoard,box);ctx.strokeStyle=state.colors.accent;ctx.lineWidth=2.5*boardDpr;ctx.stroke();}}ctx.restore();
  ctx.save();ctx.beginPath();if(positiveShapes.length)positiveShapes.forEach(function(shape){traceVectorShape(ctx,shape,box);});else if(!state.boardShapes.length)ctx.rect(box.x,box.y,box.w,box.h);ctx.clip('nonzero');
  if(state.baseTextureImage&&state.baseTextureImage.complete&&state.baseTextureImage.naturalWidth){if(state.mode==='seamless'){var basePattern=ctx.createPattern(state.baseTextureImage,'repeat');ctx.fillStyle=basePattern;ctx.fillRect(box.x,box.y,box.w,box.h);}else ctx.drawImage(state.baseTextureImage,box.x,box.y,box.w,box.h);}
  if(state.grid)drawGrid(ctx,box);ctx.restore();
  if(negativeShapes.length){ctx.save();ctx.globalCompositeOperation='destination-out';negativeShapes.forEach(function(shape){ctx.beginPath();traceVectorShape(ctx,shape,box);ctx.fill('nonzero');});ctx.restore();}
 ctx.save();ctx.beginPath();if(state.boardShapes.length)state.boardShapes.forEach(function(shape){traceVectorShape(ctx,shape,box);});else ctx.rect(box.x,box.y,box.w,box.h);ctx.clip('nonzero');if(state.baseTextureImage&&state.baseTextureImage.complete&&state.baseTextureImage.naturalWidth){if(state.mode==='seamless'){var basePattern=ctx.createPattern(state.baseTextureImage,'repeat');ctx.fillStyle=basePattern;ctx.fillRect(box.x,box.y,box.w,box.h);}else ctx.drawImage(state.baseTextureImage,box.x,box.y,box.w,box.h);}if(state.grid)drawGrid(ctx,box);ctx.restore();
 if(state.mode==='physical'&&!state.boardShapes.length){[[box.x+13,box.y+13],[box.x+box.w-13,box.y+13],[box.x+13,box.y+box.h-13],[box.x+box.w-13,box.y+box.h-13]].forEach(function(p){ctx.beginPath();ctx.arc(p[0],p[1],4*(global.devicePixelRatio||1),0,Math.PI*2);ctx.fillStyle='#d8b477';ctx.fill();});}
 ctx.restore();
}
function bciCornerAngle(data){if(!data||!data.toPrev||!data.toNext)return NaN;var cross=data.toPrev.x*data.toNext.y-data.toPrev.y*data.toNext.x,dot=clamp(data.toPrev.x*data.toNext.x+data.toPrev.y*data.toNext.y,-1,1),angle=Math.atan2(cross,dot)*180/Math.PI;return angle<0?angle+360:angle;}
function bciCornerLimit(){return clamp(Number(state.uiSettings.bciCornerAngleLimit)||100,1,179);}
function cornerControlPoint(points,index,closed){var api=global.StudioPathCorners,data=api&&api.cornerControlPoint?api.cornerControlPoint(points,index,closed!==false):null;if(!data||!data.current||!data.toPrev||!data.toNext)return null;var angle=bciCornerAngle(data),direction=data.direction;if(!direction||!Number.isFinite(direction.x)||!Number.isFinite(direction.y)){var sx=data.toPrev.x+data.toNext.x,sy=data.toPrev.y+data.toNext.y,sl=Math.hypot(sx,sy)||1;direction={x:-sx/sl,y:-sy/sl};}if(angle>=360-bciCornerLimit())direction={x:-direction.x,y:-direction.y};var prev=points[(index-1+points.length)%points.length],next=points[(index+1)%points.length],ea=prev?Math.hypot((prev.x-data.current.x)*state.width,(prev.y-data.current.y)*state.height):0,eb=next?Math.hypot((next.x-data.current.x)*state.width,(next.y-data.current.y)*state.height):0,maxDistance=Math.max(.002,Math.min(ea,eb)*.42),box=geometry(),scale=canvasScale(),base=clamp(Number(state.uiSettings.bciCornerPinStartPx)||50,1,300)*scale.x/Math.max(1,box.w)/Math.max(1,state.width),stored=Number(points[index]&&points[index].cornerPinDistance),radius=clamp(stored>0?stored:Math.min(base,maxDistance),.002,maxDistance);return {x:data.current.x+direction.x*radius,y:data.current.y+direction.y*radius,direction:direction,distance:radius,maxDistance:maxDistance,handleDistance:radius,angle:angle,toPrev:data.toPrev,toNext:data.toNext};}
function drawBoardVectorHandles(box){canvas.dataset.bciPinCount='0';canvas.dataset.vectorNodeCount='0';if(state.exporting)return;var pick=selected();if(!pick||['boardShape','holeCutter','path'].indexOf(pick.type)<0||(state.tool!=='edit'&&!state.nodeEditMode))return;var shape=pick.object,points=(shape.rings&&shape.rings[state.selectedRingIndex])||shape.points||[],dpr=canvasScale().x,bciPinCount=0,selectedVectorNodes=[];canvas.dataset.vectorNodeCount=String(points.length);canvas.dataset.vectorBox=JSON.stringify(box);ctx.save();points.forEach(function(point,index){var p=toPixel(point,box),r=5*dpr,isSelected=state.selectedVertex===index||state.nodeSelection.indexOf(index)>=0,pointBezier=nodeUsesBezier(point),showHandles=pointBezier&&isSelected,showBCI=!pointBezier&&isSelected&&cornerEligible(Object.assign({},shape,{points:points}),index);if(showHandles&&point.handleIn){var hi=toPixel(point.handleIn,box);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(hi.x,hi.y);ctx.strokeStyle='#8dc8f0';ctx.lineWidth=1.4*dpr;ctx.stroke();ctx.beginPath();ctx.arc(hi.x,hi.y,4.5*dpr,0,Math.PI*2);ctx.fillStyle='#8dc8f0';ctx.fill();}if(showHandles&&point.handleOut){var ho=toPixel(point.handleOut,box);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(ho.x,ho.y);ctx.strokeStyle='#8dc8f0';ctx.lineWidth=1.4*dpr;ctx.stroke();ctx.beginPath();ctx.arc(ho.x,ho.y,4.5*dpr,0,Math.PI*2);ctx.fillStyle='#8dc8f0';ctx.fill();}if(showBCI){var control=cornerControlPoint(points,index,shape.closed!==false);if(control){bciPinCount++;var ch=toPixel(control,box);ctx.beginPath();ctx.arc(ch.x,ch.y,7*dpr,0,Math.PI*2);ctx.fillStyle='rgba(240,184,110,.24)';ctx.fill();ctx.strokeStyle='#f0b86e';ctx.lineWidth=1.8*dpr;ctx.stroke();ctx.beginPath();ctx.arc(ch.x,ch.y,2.2*dpr,0,Math.PI*2);ctx.fillStyle='#fff0cf';ctx.fill();}}if(isSelected)selectedVectorNodes.push({index:index,x:point.x,y:point.y,handleIn:point.handleIn||null,handleOut:point.handleOut||null,cornerPinDistance:point.cornerPinDistance,bciWeight:point.bciWeight});ctx.beginPath();ctx.rect(p.x-r,p.y-r,r*2,r*2);ctx.fillStyle=state.nodeSelection.indexOf(index)>=0?'#f0b86e':'#e5fff1';ctx.fill();ctx.strokeStyle='#24463e';ctx.lineWidth=1.2;ctx.stroke();});ctx.restore();canvas.dataset.bciPinCount=String(bciPinCount);canvas.dataset.selectedVectorNodes=JSON.stringify(selectedVectorNodes);}
function drawHoleCutters(box){
 if(!state.layers.board||!state.layers.holeCutters)return;
 var dpr=global.devicePixelRatio||1,hasDrawnBoard=state.boardShapes.length>0;
 ctx.save();ctx.beginPath();state.holeCutters.forEach(function(s){traceVectorShape(ctx,s,box);});
 state.screwHoles.forEach(function(o){var p=toPixel(o,box),rx=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.width)*box.w,ry=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.height)*box.h;ctx.moveTo(p.x+rx,p.y);ctx.ellipse(p.x,p.y,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);});
 ctx.clip('nonzero');
 if(hasDrawnBoard){ctx.fillStyle=state.colors.canvas||'#111b1d';ctx.fillRect(box.x,box.y,box.w,box.h);if(state.backgroundTextureImage&&state.backgroundTextureImage.complete&&state.backgroundTextureImage.naturalWidth){if(state.mode==='seamless'){var pat=ctx.createPattern(state.backgroundTextureImage,'repeat');ctx.fillStyle=pat;ctx.fillRect(box.x,box.y,box.w,box.h);}else ctx.drawImage(state.backgroundTextureImage,box.x,box.y,box.w,box.h);}}
 else{var unit=12*dpr;ctx.fillStyle='#1b292c';ctx.fillRect(box.x,box.y,box.w,box.h);for(var x=Math.floor(box.x/unit)*unit;x<box.x+box.w;x+=unit){for(var y=Math.floor(box.y/unit)*unit;y<box.y+box.h;y+=unit){if((Math.floor(x/unit)+Math.floor(y/unit))%2===0){ctx.fillStyle='#26383a';ctx.fillRect(x,y,unit,unit);}}}}
 ctx.restore();
 if(!state.exporting){ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor='rgba(240,184,110,.55)';ctx.shadowBlur=5*dpr;ctx.strokeStyle='#d99a57';ctx.lineWidth=3.5*dpr;state.holeCutters.forEach(function(s){ctx.beginPath();traceVectorShape(ctx,s,box);ctx.stroke();});state.screwHoles.forEach(function(o){var p=toPixel(o,box),rx=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.width)*box.w,ry=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.height)*box.h;ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.stroke();});ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,220,166,.9)';ctx.lineWidth=1*dpr;state.holeCutters.forEach(function(s){ctx.beginPath();traceVectorShape(ctx,s,box);ctx.stroke();});state.screwHoles.forEach(function(o){var p=toPixel(o,box),rx=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.width)*box.w,ry=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.height)*box.h;ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.stroke();});ctx.restore();}
 if(!state.exporting&&state.activeLayer==='holeCutters'&&!state.screwOutlinesHidden){ctx.save();state.screwHoles.forEach(function(o){var p=toPixel(o,box),rx=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.width)*box.w,ry=(Math.max(.4,Number(o.outerDiameter)||4)/10/state.height)*box.h,ix=(Math.max(.2,Number(o.innerDiameter)||2)/10/state.width)*box.w,iy=(Math.max(.2,Number(o.innerDiameter)||2)/10/state.height)*box.h;ctx.beginPath();ctx.setLineDash([5,4]);ctx.strokeStyle=o.id===state.selectedId?'#f0b86e':'#df8078';ctx.lineWidth=1.5*dpr;ctx.ellipse(p.x,p.y,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.setLineDash([]);ctx.strokeStyle='#e7c68c';ctx.ellipse(p.x,p.y,Math.max(1,ix),Math.max(1,iy),0,0,Math.PI*2);ctx.stroke();});ctx.restore();}
 if(!state.exporting&&(state.tool==='hole-cutter'||state.selectedType==='holeCutter')){ctx.save();state.holeCutters.forEach(function(s){ctx.beginPath();traceVectorShape(ctx,s,box);ctx.setLineDash([5,4]);ctx.lineWidth=1.5*dpr;ctx.strokeStyle=s.id===state.selectedId?'#f0b86e':'#df8078';ctx.stroke();});ctx.restore();}
}
function nodeUsesBezier(point){return !!(point&&point.controlMode!=='bci'&&point.bezierMode&&point.bezierMode!=='sharp');}
function cornerEligible(path,index){if(!path||path.kind==='procedural'||!path.points||path.points.length<3)return false;if(path.closed!==true&&(index<=0||index>=path.points.length-1))return false;var data=global.StudioPathCorners&&global.StudioPathCorners.cornerControlPoint?global.StudioPathCorners.cornerControlPoint(path.points,index,path.closed===true):null;if(!data||!data.toPrev||!data.toNext)return false;var angle=bciCornerAngle(data),limit=bciCornerLimit();return Number.isFinite(angle)&&(angle<=limit||angle>=360-limit);}
function drawPath(target,path,box,isSelected,overrideColor){
 if(!path.points||path.points.length<2)return;
 var api=global.StudioPathCorners;if(!api||typeof api.expandCorners!=='function')throw new Error('StudioPathCorners helper did not load before the editor.');
 var commands=api.expandCorners(path.points,path.closed===true);
 target.save();target.lineJoin='miter';target.lineCap='butt';target.beginPath();
 commands.forEach(function(command){
  if(command.type==='M'){var m=toPixel(command,box);target.moveTo(m.x,m.y);}
  else if(command.type==='L'){var l=toPixel(command,box);target.lineTo(l.x,l.y);}
  else if(command.type==='Q'){var cp=toPixel({x:command.cx,y:command.cy},box),ep=toPixel(command,box);target.quadraticCurveTo(cp.x,cp.y,ep.x,ep.y);}
  else if(command.type==='C'){var c1=toPixel({x:command.c1x,y:command.c1y},box),c2=toPixel({x:command.c2x,y:command.c2y},box),ce=toPixel(command,box);target.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,ce.x,ce.y);}
  else if(command.type==='Z')target.closePath();
 });
 target.strokeStyle=overrideColor||(isSelected?state.colors.accent:(path.color||state.colors.bus));target.lineWidth=(path.width||1.2)*(path.strokeScale||1)*(global.devicePixelRatio||1)*state.zoom;target.stroke();
 if(path.kind==='procedural'){var padRadius=Math.max(2.5*(global.devicePixelRatio||1),(path.width||1.2)*(path.strokeScale||1)*2.1*(global.devicePixelRatio||1));function paintTerminal(point,style){if(!point||style==='off')return;var pad=toPixel(point,box);target.save();target.beginPath();if(style==='square')target.rect(pad.x-padRadius,pad.y-padRadius,padRadius*2,padRadius*2);else target.arc(pad.x,pad.y,padRadius,0,Math.PI*2);target.lineWidth=Math.max(1,(global.devicePixelRatio||1));target.strokeStyle=path.color||state.colors.bus;target.fillStyle=target.strokeStyle;if(style==='outline-circle')target.stroke();else target.fill();target.restore();}if(path.terminalStart)paintTerminal(path.points[0],path.startPad);if(path.terminalEnd)paintTerminal(path.points[path.points.length-1],path.endPad);}
 if(isSelected&&state.tool==='edit'&&(path.kind==='handdrawn'||path.kind==='boardShape'||path.kind==='holeCutter')){
  var dpr=Math.min(global.devicePixelRatio||1,2);
  path.points.forEach(function(point,index){var p=toPixel(point,box),r=4*dpr;target.beginPath();target.rect(p.x-r,p.y-r,r*2,r*2);target.fillStyle=state.selectedVertex===index?'#f0b86e':'#e5fff1';target.fill();target.strokeStyle='#24463e';target.lineWidth=1.2;target.stroke();});

 }
 target.restore();
}
function drawProceduralLayer(box){
 var off=procedureCanvas,oc=procedureContext;
 if(!oc){state.paths.filter(function(p){return p.kind==='procedural'&&state.layers.procedural;}).forEach(function(p){drawPath(ctx,p,box,p.id===state.selectedId&&state.selectedType==='path');});return;}
 if(off.width!==canvas.width||off.height!==canvas.height){off.width=canvas.width;off.height=canvas.height;}
 oc.clearRect(0,0,off.width,off.height);
 state.paths.filter(function(p){return p.kind==='procedural'&&state.layers.procedural;}).forEach(function(p){drawPath(oc,p,box,p.id===state.selectedId&&state.selectedType==='path');});
 if(state.layers.cutters&&state.cutters.length){
  oc.save();oc.globalCompositeOperation='destination-out';
  state.cutters.forEach(function(cut){oc.beginPath();if(cut.shape==='circle'){var center=toPixel({x:(cut.x1+cut.x2)/2,y:(cut.y1+cut.y2)/2},box),rx=Math.abs(cut.x2-cut.x1)*box.w/2,ry=Math.abs(cut.y2-cut.y1)*box.h/2;oc.ellipse(center.x,center.y,Math.max(2,rx),Math.max(2,ry),0,0,Math.PI*2);}else{var a=toPixel({x:Math.min(cut.x1,cut.x2),y:Math.min(cut.y1,cut.y2)},box),b=toPixel({x:Math.max(cut.x1,cut.x2),y:Math.max(cut.y1,cut.y2)},box);oc.rect(a.x,a.y,Math.max(3,b.x-a.x),Math.max(3,b.y-a.y));}oc.fill();});
  oc.restore();
 }
 applyInnerCropMask(oc,box);ctx.drawImage(off,0,0);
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
  state.components.forEach(function(o){
   var p=toPixel(o,box),w=(o.width||o.size||.075)*box.w,h=(o.height||.05)*box.h;
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate((Number(o.rotation)||0)*Math.PI/180);
   if(o.missingComponent){
    ctx.fillStyle='rgba(92,24,28,.86)';ctx.strokeStyle='#ed8076';ctx.lineWidth=2*dpr;ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);
    ctx.fillStyle='#ffe2d9';ctx.font=(Math.max(10,11*dpr))+'px ui-monospace';ctx.textAlign='center';ctx.fillText('!',0,4*dpr);
   }else{
    var image=componentImages[o.assetId];if(image&&image.complete&&image.naturalWidth){ctx.drawImage(image,-w/2,-h/2,w,h);}else{ctx.fillStyle='#1a292c';ctx.strokeStyle='#b7c8be';ctx.lineWidth=1.4*dpr;roundRect(ctx,-w/2,-h/2,w,h,4);ctx.fill();ctx.stroke();}
    (contactPadsByAsset[o.assetId]||[]).forEach(function(pad){var px=(Number(pad.x)-.5)*w,py=(Number(pad.y)-.5)*h,r=Math.max(2.5*dpr,Number(pad.radius||.014)*Math.min(box.w,box.h));ctx.beginPath();if(pad.connectionStyle==='merged-square'||pad.shape==='square')ctx.rect(px-r,py-r,r*2,r*2);else ctx.arc(px,py,r,0,Math.PI*2);ctx.fillStyle='#d5a05e';ctx.fill();ctx.strokeStyle='#071013';ctx.lineWidth=1*dpr;ctx.stroke();});
   }
   ctx.restore();ctx.save();ctx.fillStyle=o.missingComponent?'#f08b7e':'#dce8df';ctx.font=(9*dpr)+'px ui-monospace';ctx.textAlign='center';
   ctx.fillText(o.missingComponent?'Missing component: '+(o.name||o.label||'Unknown'):(o.name||o.label||'Component'),p.x,p.y+h/2+13*dpr);
   if(o.missingComponent){ctx.font=(8*dpr)+'px ui-monospace';ctx.fillStyle='#f0b86e';ctx.fillText(o.missingStatus==='recycled'?'In recycle bin':o.missingStatus==='history'?'In history bin':'Reference unavailable',p.x,p.y+h/2+24*dpr);}
   ctx.restore();
  });
  state.connectors.forEach(function(o){var p=toPixel(o,box),r=(o.size||.012)*Math.min(box.w,box.h);ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle='#091113';ctx.fill();ctx.strokeStyle=o.id===state.selectedId?'#78d9ba':'#f0b86e';ctx.lineWidth=2*dpr;ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,r*.42,0,Math.PI*2);ctx.strokeStyle='#f0b86e';ctx.stroke();ctx.restore();});
 }
 if(state.layers.scatter)state.scatter.forEach(function(o){var p=toPixel(o,box),r=(o.size||.006)*Math.min(box.w,box.h);ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.5,r),0,Math.PI*2);ctx.fillStyle=o.id===state.selectedId?'#78d9ba':'#8daaa2';ctx.fill();});
 if(state.layers.componentText||state.layers.labels)state.labels.forEach(function(o){if(o.kind==='componentText'&&!state.layers.componentText)return;if(o.kind!=='componentText'&&!state.layers.labels)return;var p=toPixel(o,box);ctx.save();ctx.fillStyle=o.color||'#e2e9e2';ctx.font=(o.size||12)*dpr+'px ui-monospace';ctx.textAlign='left';ctx.fillText(o.text||'LABEL',p.x,p.y);if(o.id===state.selectedId){ctx.strokeStyle='#78d9ba';ctx.strokeRect(p.x-3,p.y-(o.size||12)*dpr,p.x+String(o.text||'').length*7*dpr-p.x+6,(o.size||12)*dpr+5);}ctx.restore();});
}
function drawSelectionFeedback(target,box){
 var dpr=Math.min(global.devicePixelRatio||1,2),previewCount=0,edge=state.edgeTarget;
 if(edge&&edge.objectId===state.selectedId){target.save();target.lineCap='round';target.lineJoin='round';target.strokeStyle='#00c98b';target.lineWidth=4*dpr;target.setLineDash([]);var ea=toPixel(edge.a,box),eb=toPixel(edge.b,box);target.beginPath();target.moveTo(ea.x,ea.y);target.lineTo(eb.x,eb.y);target.stroke();target.restore();}
 if(state.selectionGesture){var g=state.selectionGesture,region=getSelectionRegion(g),previewColor=state.selectionMode==='subtract'?'#df8078':'#78f0c4';target.save();target.beginPath();if(g.shape==='lasso'&&g.points.length>1){var start=toPixel(g.points[0],box);target.moveTo(start.x,start.y);g.points.slice(1).forEach(function(point){var p=toPixel(point,box);target.lineTo(p.x,p.y);});target.closePath();}else{var a=toPixel(g.start,box),b=toPixel(g.end,box);target.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));}target.fillStyle=state.selectionMode==='subtract'?'rgba(223,128,120,.13)':'rgba(95,224,184,.16)';target.fill();target.setLineDash([8*dpr,4*dpr]);target.strokeStyle=previewColor;target.lineWidth=2.5*dpr;target.stroke();var cursor=toPixel(g.end,box);target.setLineDash([]);target.beginPath();target.arc(cursor.x,cursor.y,5*dpr,0,Math.PI*2);target.fillStyle=previewColor;target.fill();target.restore();
  if(state.tool==='edit'||state.nodeEditMode){var selectedVector=selected(),previewRing=selectedVector&&((selectedVector.object.rings&&selectedVector.object.rings[state.selectedRingIndex])||selectedVector.object.points)||[];previewRing.forEach(function(point,index){if(!insidePolygon(point,region))return;var already=state.nodeSelection.indexOf(index)>=0;if(state.selectionMode==='subtract'?!already:state.selectionMode==='add'?already:false)return;previewCount++;var p=toPixel(point,box);target.save();target.beginPath();target.arc(p.x,p.y,8*dpr,0,Math.PI*2);target.fillStyle='rgba(120,240,196,.24)';target.fill();target.strokeStyle=previewColor;target.lineWidth=2.5*dpr;target.stroke();target.restore();});
  }else{var candidateCollections=objectCollections();Object.keys(candidateCollections).forEach(function(type){candidateCollections[type].forEach(function(object){if(!objectSelectable(type,object)||!objectIntersectsRegion(type,object,region))return;var already=selectedMulti(type,object.id);if(state.selectionMode==='subtract'?!already:state.selectionMode==='add'?already:false)return;previewCount++;var geometryPreview=geometryForObject(type,object);target.save();target.strokeStyle=previewColor;target.fillStyle='rgba(120,240,196,.12)';target.lineWidth=2.5*dpr;target.setLineDash([5*dpr,3*dpr]);if(type==='boardShape'||type==='holeCutter'){traceVectorShape(target,object,box);target.fill('evenodd');target.stroke();}else if(type==='path'){drawPath(target,object,box,true,previewColor);}else if(geometryPreview.rings&&geometryPreview.rings[0]){var ring=geometryPreview.rings[0],first=toPixel(ring[0],box);target.beginPath();target.moveTo(first.x,first.y);ring.slice(1).forEach(function(point){var p=toPixel(point,box);target.lineTo(p.x,p.y);});target.closePath();target.stroke();}target.restore();});});}
 }
 var collections=objectCollections(),bounds=[];
 state.multiSelection.forEach(function(item){var obj=(collections[item.type]||[]).find(function(value){return value.id===item.id;});if(!obj)return;var geo=geometryForObject(item.type,obj),pts=[];(geo.rings||[]).forEach(function(ring){ring.forEach(function(point){pts.push(point);});});pts.forEach(function(point){bounds.push(point);});target.save();target.strokeStyle='#f0b86e';target.fillStyle='rgba(240,184,110,.055)';target.lineWidth=2*dpr;target.setLineDash([6*dpr,3*dpr]);if(item.type==='boardShape'||item.type==='holeCutter'){traceVectorShape(target,obj,box);target.fill('evenodd');target.stroke();}else if(item.type==='path'){drawPath(target,obj,box,true);}else if(geo.rings&&geo.rings[0]&&geo.rings[0].length){var first=toPixel(geo.rings[0][0],box);target.beginPath();target.moveTo(first.x,first.y);geo.rings[0].slice(1).forEach(function(point){var p=toPixel(point,box);target.lineTo(p.x,p.y);});target.closePath();target.stroke();}target.restore();});
 if(bounds.length>1){var minX=Math.min.apply(null,bounds.map(function(p){return p.x;})),maxX=Math.max.apply(null,bounds.map(function(p){return p.x;})),minY=Math.min.apply(null,bounds.map(function(p){return p.y;})),maxY=Math.max.apply(null,bounds.map(function(p){return p.y;})),a=toPixel({x:minX,y:minY},box),b=toPixel({x:maxX,y:maxY},box);target.save();target.strokeStyle='#f0b86e';target.lineWidth=1.5*dpr;target.setLineDash([4*dpr,4*dpr]);target.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);target.setLineDash([]);[[a.x,a.y],[b.x,a.y],[a.x,b.y],[b.x,b.y]].forEach(function(p){target.fillStyle='#f0b86e';target.fillRect(p[0]-4*dpr,p[1]-4*dpr,8*dpr,8*dpr);});target.restore();}
 if(state.nodeSelection.length){var pick=selected(),ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[],nodePoints=[];state.nodeSelection.forEach(function(index){var point=ring[index];if(!point)return;nodePoints.push(point);var p=toPixel(point,box),r=7*dpr;target.save();target.beginPath();target.arc(p.x,p.y,r,0,Math.PI*2);target.fillStyle=index===state.selectedVertex?'#f0b86e':'#ffe2a8';target.fill();target.strokeStyle='#172321';target.lineWidth=2*dpr;target.stroke();target.restore();});if(nodePoints.length>1){var nx=Math.min.apply(null,nodePoints.map(function(p){return p.x;})),xx=Math.max.apply(null,nodePoints.map(function(p){return p.x;})),ny=Math.min.apply(null,nodePoints.map(function(p){return p.y;})),xy=Math.max.apply(null,nodePoints.map(function(p){return p.y;})),p1=toPixel({x:nx,y:ny},box),p2=toPixel({x:xx,y:xy},box);target.save();target.strokeStyle='#f0b86e';target.lineWidth=2*dpr;target.setLineDash([6*dpr,3*dpr]);target.strokeRect(p1.x,p1.y,p2.x-p1.x,p2.y-p1.y);target.setLineDash([]);target.fillStyle='#f0b86e';target.fillRect(p2.x-7*dpr,p2.y-7*dpr,14*dpr,14*dpr);target.restore();}}
 if(state.selectionGesture){var label=(state.selectionMode==='add'?'ADD':state.selectionMode==='subtract'?'SUBTRACT':'REPLACE')+' · '+(state.selectionGesture.shape==='lasso'?'LASSO':'SQUARE')+' · '+previewCount+' '+(previewCount===1?(state.tool==='edit'?'VERTEX':'OBJECT'):(state.tool==='edit'?'VERTICES':'OBJECTS'));target.save();target.font='bold '+(10*dpr)+'px ui-monospace';var textWidth=target.measureText(label).width+18*dpr,x=12*dpr,y=12*dpr;target.fillStyle='rgba(9,18,20,.94)';roundRect(target,x,y,textWidth,24*dpr,6*dpr);target.fill();target.strokeStyle=state.selectionMode==='subtract'?'#df8078':'#78f0c4';target.lineWidth=dpr;target.stroke();target.fillStyle='#c9ffea';target.fillText(label,x+9*dpr,y+16*dpr);target.restore();}
}
function render(){
 if(!canvas||!canvas.isConnected)return;
 canvas.dataset.activeTool=state.tool;canvas.dataset.activeLayer=state.activeLayer;canvas.dataset.navigationMode=state.navigationMode;canvas.dataset.selectedType=state.selectedType||'';canvas.dataset.selectedId=state.selectedId||'';canvas.dataset.nodeSelection=(state.nodeSelection||[]).join(',');canvas.dataset.selectedVertex=String(state.selectedVertex);canvas.dataset.selectedRingIndex=String(state.selectedRingIndex);canvas.dataset.multiSelection=(state.multiSelection||[]).map(function(item){return item.type+':'+item.id;}).join(',');canvas.dataset.nodeEditMode=String(!!state.nodeEditMode);
 try{
  if(!ctx)ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('The browser could not create a 2D canvas context.');
  Object.keys(rulerCanvases).forEach(function(side){if(rulerCanvases[side])rulerCanvases[side].hidden=!state.ruler;});
  var rect=canvas.getBoundingClientRect(),coarse=global.matchMedia&&global.matchMedia('(pointer:coarse)').matches,requestedDpr=Math.min(global.devicePixelRatio||1,state.interacting?1:(coarse?1.25:2)),area=Math.max(1,rect.width*rect.height),pixelBudget=6*1024*1024,dpr=Math.min(requestedDpr,Math.sqrt(pixelBudget/area)),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  if(!procedureContext)procedureContext=procedureCanvas.getContext('2d');
  ctx.clearRect(0,0,w,h);stage.classList.toggle('seamless',state.mode==='seamless');var box=geometry();drawCanvasSurface(box);if(state.mode==='seamless'&&state.grid)drawGrid(ctx,null);
  drawBoard(box);drawHoleCutters(box);drawTransformHandles(box);ctx.save();applyBoardClip(box);drawProceduralLayer(box);
  drawHanddrawnLayer(box);
  drawCutters(box);drawSimpleObjects(box);ctx.restore();drawBoardVectorHandles(box);
  drawSelectionFeedback(ctx,box);
  if(state.wrapGuides&&state.mode==='seamless'){ctx.save();ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(120,217,186,.5)';ctx.strokeRect(box.x,box.y,box.w,box.h);ctx.restore();}
  if(state.drawingBoardShape){var temp=global.StudioVectorGeometry.primitive(state.drawingBoardShape.type,{x1:state.drawingBoardShape.start.x,y1:state.drawingBoardShape.start.y,x2:state.drawingBoardShape.end.x,y2:state.drawingBoardShape.end.y},{sides:state.boardPolygonSides});ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle='#f0b86e';ctx.lineWidth=2*dpr;ctx.beginPath();traceVectorShape(ctx,temp,box);ctx.stroke();ctx.restore();}
  if(state.drawingHoleCutter){var holePreview=global.StudioVectorGeometry.primitive(state.drawingHoleCutter.type,{x1:state.drawingHoleCutter.start.x,y1:state.drawingHoleCutter.start.y,x2:state.drawingHoleCutter.end.x,y2:state.drawingHoleCutter.end.y},{sides:state.boardPolygonSides});ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle='#df8078';ctx.beginPath();traceVectorShape(ctx,holePreview,box);ctx.stroke();ctx.restore();}
  if(state.pen&&state.pen.points.length){var preview=state.pen.points.slice();if(state.pen.cursor&&Math.hypot(state.pen.cursor.x-preview[preview.length-1].x, state.pen.cursor.y-preview[preview.length-1].y)>.001)preview.push({x:state.pen.cursor.x,y:state.pen.cursor.y,corner:'bevel'});if(preview.length>=2)drawPath(ctx,{kind:'handdrawn',points:preview,width:state.busWidth,color:state.colors.accent},box,false);ctx.save();preview.forEach(function(point,index){var marker=toPixel(point,box);ctx.beginPath();ctx.arc(marker.x,marker.y,(index===preview.length-1?6:4)*dpr,0,Math.PI*2);ctx.fillStyle=index===preview.length-1?'#f0b86e':'#e5fff1';ctx.fill();ctx.strokeStyle='#24463e';ctx.lineWidth=1.5*dpr;ctx.stroke();});ctx.restore();}
  drawRulers(box);canvas.dataset.renderState='ready';canvas.dataset.renderWidth=String(w);canvas.dataset.renderHeight=String(h);canvas.dataset.renderDpr=String(dpr);
 }catch(error){
  canvas.dataset.renderState='error';canvas.dataset.renderError=String(error&&error.message||error);console.error('PCB canvas render failed:',error);
  try{var width=Math.max(1,canvas.width),height=Math.max(1,canvas.height);canvas.width=width;canvas.height=height;ctx=canvas.getContext('2d');if(ctx){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=state.colors.canvas||'#111b1d';ctx.fillRect(0,0,width,height);ctx.strokeStyle=state.colors.canvasBorder||'#78918b';ctx.strokeRect(1,1,width-2,height-2);}}catch(fallbackError){console.error('PCB canvas fallback paint failed:',fallbackError);}
  announce('Canvas rendering encountered an error. The workspace is still open; see browser console for details.');
 }
}
function rulerUnitInfo(){var units={um:{factor:1000,label:'µm'},mm:{factor:1,label:'mm'},cm:{factor:.1,label:'cm'},m:{factor:.001,label:'m'}};return units[state.uiSettings.rulerUnit]||units.mm;}
function niceRulerStep(target){var power=Math.pow(10,Math.floor(Math.log10(Math.max(target,1e-9)))),scaled=target/power,base=scaled<=1?1:scaled<=2?2:scaled<=5?5:10;return base*power;}
function formatRulerValue(value,step){var magnitude=Math.abs(step),digits=magnitude>=10?0:magnitude>=1?1:magnitude>=.1?2:3;return Number(value.toFixed(digits)).toString();}
function drawRulers(box){
 if(!state.ruler)return;
 var canvasRect=canvas.getBoundingClientRect(),dpr=canvasRect.width>0?canvas.width/canvasRect.width:1,unit=rulerUnitInfo();
 Object.keys(rulerCanvases).forEach(function(side){
  var ruler=rulerCanvases[side],rctx=rulerContexts[side];if(!ruler||!rctx)return;ruler.hidden=false;
  var rect=ruler.getBoundingClientRect(),horizontal=side==='top'||side==='bottom',width=Math.max(1,Math.floor(rect.width*dpr)),height=Math.max(1,Math.floor(rect.height*dpr));
  if(ruler.width!==width||ruler.height!==height){ruler.width=width;ruler.height=height;}
  rctx.clearRect(0,0,width,height);rctx.save();rctx.lineWidth=Math.max(1,dpr);rctx.font=(9*dpr)+'px ui-monospace,monospace';rctx.textBaseline='middle';
  var offset=horizontal?(canvasRect.left-rect.left)*dpr:(canvasRect.top-rect.top)*dpr;
  var pxPerMm=horizontal?box.w/state.width:box.h/state.height,origin=offset+(horizontal?box.x:box.y),span=horizontal?width:height;
  var firstMm=(0-origin)/pxPerMm,lastMm=(span-origin)/pxPerMm,majorStep=niceRulerStep(74/pxPerMm),minorStep=majorStep/5;
  var firstIndex=Math.ceil(firstMm/minorStep-1e-8),lastIndex=Math.floor(lastMm/minorStep+1e-8);
  if(lastIndex-firstIndex>3000)minorStep*=Math.ceil((lastIndex-firstIndex)/3000);
  firstIndex=Math.ceil(firstMm/minorStep-1e-8);lastIndex=Math.floor(lastMm/minorStep+1e-8);
  for(var index=firstIndex;index<=lastIndex;index++){
   var mm=index*minorStep,pos=origin+mm*pxPerMm,major=Math.abs(mm/majorStep-Math.round(mm/majorStep))<1e-6,medium=!major&&index%2===0,inside=mm>=-1e-7&&mm<=(horizontal?state.width:state.height)+1e-7;
   var tick=major?(horizontal?height*.72:width*.72):medium?(horizontal?height*.48:width*.48):(horizontal?height*.24:width*.24);
   rctx.strokeStyle=inside?'rgba(207,255,231,.94)':'rgba(126,157,145,.48)';rctx.fillStyle=inside?'#e1fff0':'#81998f';rctx.beginPath();
   if(horizontal){rctx.moveTo(pos,side==='top'?height:0);rctx.lineTo(pos,side==='top'?height-tick:tick);}else{rctx.moveTo(side==='left'?width:0,pos);rctx.lineTo(side==='left'?width-tick:tick,pos);}rctx.stroke();
   if(major){var label=formatRulerValue(mm*unit.factor,minorStep*5*unit.factor);if(horizontal){var labelWidth=rctx.measureText(label).width;if(pos+labelWidth+5*dpr<=width&&pos>=0){rctx.textAlign='left';rctx.fillText(label,pos+3*dpr,side==='top'?Math.max(7*dpr,height*.25):height-Math.max(7*dpr,height*.25));}}else{rctx.save();rctx.translate(side==='left'?Math.max(7*dpr,width*.25):width-Math.max(7*dpr,width*.25),pos+3*dpr);rctx.rotate(-Math.PI/2);rctx.textAlign='left';rctx.fillText(label,0,0);rctx.restore();}}
  }
  rctx.fillStyle='rgba(190,211,201,.72)';rctx.font=(8*dpr)+'px ui-monospace,monospace';if(horizontal){rctx.textAlign='right';rctx.fillText(unit.label,width-5*dpr,side==='top'?height*.28:height*.72);}rctx.restore();
 });
}
function scheduleRender(){if(renderFrame)return;var raf=global.requestAnimationFrame||function(fn){return global.setTimeout(fn,16);};renderFrame=raf(function(){renderFrame=0;render();});}
function resize(){renderToolFlyout();render();}
root.querySelector('#canvas-tool-menu').addEventListener('scroll',function(){renderToolFlyout();},{passive:true,signal:aborter.signal});
if(global.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(stage);aborter.signal.addEventListener('abort',function(){if(observer)observer.disconnect();},{once:true});}else global.addEventListener('resize',resize,{signal:aborter.signal});
function renderToolOptions(){
 var host=root.querySelector('#tool-options-content'),title=root.querySelector('#object-options-title'),picked=selected();
 title.textContent=picked?'Selected object · '+picked.type:'Tool options · '+state.tool;
 var html='';
 function field(label,id,value,type,extra){return '<div class="option-row"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+(type||'text')+'" value="'+String(value==null?'':value).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" '+(extra||'')+'></div>';}
 function checkField(label,id,checked,disabled){return '<label class="touch-check" for="'+id+'"><input id="'+id+'" type="checkbox" '+(checked?'checked':'')+' '+(disabled?'disabled':'')+'><span>'+label+'</span></label>';}
 function selectField(label,id,value,options){return '<div class="option-row"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options.map(function(o){return '<option value="'+o[0]+'" '+(o[0]===value?'selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>';}
 if(picked){
  var o=picked.object,t=picked.type;
  if(t==='path'){
   html+=field('Object name','object-name',o.name||'Bus');
   html+=field('Line width · mm','object-width',o.width||1,'number','min="0.1" max="20" step="0.1"');
   html+=field('Line colour','object-color',o.color||state.colors.bus,'color');
   if(o.kind==='handdrawn'&&state.selectedVertex>=0&&!cornerEligible(o,state.selectedVertex)){html+='<p class="option-hint">Open endpoints do not have corner modifiers.</p>';}
   else if(state.nodeEditMode&&state.nodeSelection.length===1){html+='<p class="option-hint">Corner modifiers are in the Node Edit flyout below the tool shelf.</p>';}
   else if(o.kind==='procedural'){html+='<p class="option-hint">Procedural lines are not point-editable. Use the procedural tool to regenerate them.</p>';}
   if(o.kind==='handdrawn')html+='<p class="option-hint">Use the Node Edit flyout for point selection, insertion and deletion.</p>';
  }else if(t==='boardShape'||t==='holeCutter'){html+=field('Shape name','object-name',o.name||'Shape');if(state.nodeEditMode&&state.nodeSelection.length===1)html+='<p class="option-hint">Corner modifiers are in the Node Edit flyout below the tool shelf.</p>';html+='<p class="option-hint">'+(t==='boardShape'?'Closed vector geometry forming the PCB base.':'Secondary editable Boolean cutter; affects the board base only.')+'</p>';}else if(t==='screwHole'){html+=field('Inner diameter · mm','screw-inner-diameter',o.innerDiameter||2,'number','min="0.2" step="0.1"');html+=field('Outer diameter · mm','screw-outer-diameter',o.outerDiameter||4,'number','min="0.4" step="0.1"');html+='<p class="option-hint">Concentric screw cutter. Diameters are independent of object scale.</p>';}else if(t==='hole'){html+=field('Hole radius · board units','object-radius',o.radius||.014,'number','min="0.002" max="0.1" step="0.002"');}
  else if(t==='component'){html+=field('Reference / name','object-label',o.label||'U1');html+=field('Width · board ratio','object-width',o.width||o.size||.075,'number','min="0.01" max="0.3" step="0.005"');html+=field('Height · board ratio','object-height',o.height||.05,'number','min="0.01" max="0.3" step="0.005"');html+=field('Rotation · degrees','object-rotation',o.rotation||0,'number','min="-360" max="360" step="1"');html+='<p class="option-hint">Artwork and its normalized contact pads move and rotate together. Pad snapping follows the independent snap setting.</p>';}
  else if(t==='connector'){html+=field('Terminal name','object-label',o.label||'PAD');html+=selectField('Terminal type','object-kind',o.kind||'pad',[['pad','Physical pad'],['terminal','Logical terminal']]);html+=field('Pad size','object-size',o.size||.012,'number','min="0.003" max="0.06" step="0.001"');}
  else if(t==='cutter'){html+=selectField('Cutter shape','object-shape',o.shape||'rectangle',[['rectangle','Rectangle'],['circle','Ellipse']]);html+='<div class="option-pair">'+field('Width · %','object-cutter-width',Math.abs(o.x2-o.x1)*100,'number','min="0.5" max="100" step="0.5"')+field('Height · %','object-cutter-height',Math.abs(o.y2-o.y1)*100,'number','min="0.5" max="100" step="0.5"')+'</div><p class="option-hint">This non-destructive mask affects procedural bus artwork only. Move it with the Move tool or edit its size here.</p>';}
  else if(t==='stamp'){html+=selectField('Stamp shape','object-shape',o.shape||'ring',[['ring','Ring'],['square','Square']]);html+=field('Stamp size','object-size',o.size||.018,'number','min="0.004" max="0.12" step="0.002"');}
  else if(t==='scatter'){html+=field('Point size','object-size',o.size||.006,'number','min="0.001" max="0.03" step="0.001"');}
  else if(t==='label'){html+=field('Text content','object-text',o.text||'LABEL');html+=field('Text size · px','object-size',o.size||12,'number','min="6" max="48" step="1');html+=field('Text colour','object-color',o.color||'#e2e9e2','color');}
 }else if(state.tool==='board'||state.tool==='board-pen'||state.tool==='board-bezier'||state.tool==='board-bevel'||state.tool==='board-chamfer'||state.tool==='board-rect'||state.tool==='board-circle'||state.tool==='board-polygon'){
  html+='<p class="option-hint">The Breadboard is an empty vector document. With no closed base shapes, the full canvas is the PCB. The first closed shape makes the remaining canvas a separate decorative background.</p>';
  html+='<div class="option-row"><label for="board-polygon-sides">Polygon sides</label><input id="board-polygon-sides" type="number" min="3" max="64" value="'+state.boardPolygonSides+'"></div><p class="option-hint">Activate Node edit to expose and drag joints. Corner handles offer Bevel, Curve and Inverted effects.</p>';
  html+=field('Width · mm','board-width-tool',state.width,'number','min="30" max="500"');html+=field('Height · mm','board-height-tool',state.height,'number','min="30" max="500"');html+=field('Inner padding · mm','board-padding-tool',state.padding,'number','min="0" max="40" step="0.5"');
 }else if(state.tool==='procedural'){
  var engineApi=global.StudioProceduralEngines,engineList=engineApi?engineApi.list():[];
  var engineOptions=engineList.map(function(engine){return [engine.id,engine.name];});
  var currentEngine=engineApi?engineApi.describe(state.proceduralEngine):null;
  html+=selectField('Procedural engine · switches replace current output','tool-engine',state.proceduralEngine,engineOptions);
  if(currentEngine)html+='<div class="engine-summary"><span class="engine-group">'+currentEngine.group+'</span><strong>'+currentEngine.name+'</strong><p>'+currentEngine.description+'</p></div>';
  html+=selectField('Graph edge weighting','tool-edge-weighting',state.proceduralSettings.edgeWeightRandomization?'on':'off',[['off','Off'],['on','Seeded edge weights']]);html+=field('Edge-weight strength','tool-proc-edge-strength',state.proceduralSettings.edgeWeightStrength,'number','min="0" max="1" step="0.05"');html+=selectField('Trace thickness','tool-proc-stroke-weight',state.proceduralSettings.strokeWeight,[['light','Lighter / thinner'],['standard','Standard'],['heavy','Heavier / thicker']]);html+=checkField('Seeded stroke variation','tool-proc-stroke-variation',state.proceduralSettings.strokeVariation);html+=selectField('Start terminal pad','tool-proc-start-pad',state.proceduralSettings.startPad,[['off','Off'],['outline-circle','Outline circle'],['filled-circle','Filled circle'],['square','Square']]);html+=selectField('End terminal pad','tool-proc-end-pad',state.proceduralSettings.endPad,[['off','Off'],['outline-circle','Outline circle'],['filled-circle','Filled circle'],['square','Square']]);html+=checkField('Randomize enabled pad styles by seed','tool-proc-pad-randomize',state.proceduralSettings.padRandomize);html+=field('Random pad probability','tool-proc-pad-probability',state.proceduralSettings.padProbability,'number','min="0" max="1" step="0.05"');html+='<div class="option-row"><span>Random pad styles</span><div class="option-inline">'+checkField('Outline circle','tool-pad-style-outline',(state.proceduralSettings.padStyleSet||[]).indexOf('outline-circle')>=0)+checkField('Filled circle','tool-pad-style-filled',(state.proceduralSettings.padStyleSet||[]).indexOf('filled-circle')>=0)+checkField('Square','tool-pad-style-square',(state.proceduralSettings.padStyleSet||[]).indexOf('square')>=0)+'</div></div><div class="option-actions"><button type="button" data-tool-action="generate">Regenerate selected engine</button><button type="button" data-tool-action="clear-procedural">Clear generated artwork</button></div>';
  html+='<p class="option-hint">Only one generator is active. Changing the engine replaces generated paths but preserves hand-drawn paths, cutters and other objects. Output is decorative artwork, not electrical-rule-checked routing.</p>';
 }else if(state.tool==='edit'){
  html+='<p class="option-hint">Select a hand-drawn path corner to move it or set Bevel, Curve, or Inverted. Procedural paths cannot be point-edited.</p>';
 }else if(state.tool==='hole-cutter'){html+='<p class="option-hint">Drag to create a square, rectangle, circle or polygon cutter. It cuts the Board / Breadboard base only.</p>'+selectField('Cutter shape','hole-cutter-shape',state.holeCutterShape,[['square','Square'],['rectangle','Rectangle'],['circle','Circle / ellipse'],['polygon','Polygon']])+checkField('Lock aspect ratio (1:1)','hole-cutter-lock-ratio',state.holeCutterAspectLock||state.holeCutterShape==='square',state.holeCutterShape==='square')+'<div class="option-row"><label for="board-polygon-sides">Polygon sides</label><input id="board-polygon-sides" type="number" min="3" max="64" value="'+state.boardPolygonSides+'"></div>';
 }else if(state.tool==='board-pen'||state.tool==='board-bezier'||state.tool==='board-bevel'||state.tool==='board-chamfer'){html+='<p class="option-hint">Click to add vector joints. Close on the first node, double-click, or press Enter. Default joints: '+(state.tool==='board-bezier'?'Curve':state.tool==='board-bevel'?'Bevel':state.tool==='board-chamfer'?'Chamfer':'Sharp')+'. All paths remain the same editable vector type.</p>'; 
 }else if(state.tool==='cutter'){
  html+=selectField('Cutter shape','tool-cutter-shape',state.cutterShape,[['rectangle','Rectangle'],['circle','Ellipse']]);
  html+='<p class="option-hint">Drag across the procedural bus layer to create an editable mask. Hand-drawn buses are unaffected.</p>';
 }else if(state.tool==='stamp'){
  html+=selectField('Stamp shape','tool-stamp-shape',state.stampShape,[['ring','Ring'],['square','Square']]);html+=field('Stamp size','tool-stamp-size',state.stampSize,'number','min="0.004" max="0.12" step="0.002"');
 }else if(state.tool==='connector'){
  html+=selectField('New connector type','tool-terminal-kind',state.terminalKind,[['pad','Physical pad'],['terminal','Logical terminal']]);
 }else if(state.tool==='bus'){
  html+=field('Pen width','tool-bus-width',state.busWidth,'number','min="0.1" max="12" step="0.1"');
  html+='<p class="option-hint">Each click plants a straight segment. Double-click, Enter, or click the first point to finish.</p>';
 }else if(state.tool==='hole')html+='<p class="option-hint">Click on the board to place a circular cutout. Select it afterwards to edit its radius or move it.</p>';
 else if(state.tool==='component'){var componentOptions=[['','Choose gallery component…']].concat(componentAssets.map(function(a){return [a.id,a.name||a.fileName||a.id];}));html+=selectField('Gallery component','tool-component-asset',componentSelectionId,componentOptions);html+='<p class="option-hint">Choose a PNG component here or queue one from the Gallery. Click the board to place its artwork and linked contact pads.</p>';}
 else if(state.tool==='scatter')html+=field('New point size','tool-scatter-size',state.scatterSize,'number','min="0.001" max="0.03" step="0.001"');
 else if(state.tool==='text'||state.tool==='label')html+=field('New label text','tool-label-text',state.labelText);
 else html+='<p class="option-hint">Choose an object on the canvas or select a tool from the shelf.</p>';
 host.innerHTML=html||'<p class="option-hint">No additional controls for this selection.</p>';
}
function setNavigationMode(mode,silent){state.navigationMode=mode;root.querySelectorAll('[data-nav-mode]').forEach(function(button){var active=button.getAttribute('data-nav-mode')===mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',active?'true':'false');});canvas.style.cursor=mode==='pan'?'grab':mode==='zoom'?'ns-resize':'crosshair';setText('#canvas-tool-label',mode==='edit'?state.tool.toUpperCase()+' TOOL':mode.toUpperCase()+' NAVIGATION');if(!silent)announce(mode==='pan'?'Pan mode: drag the canvas to move the view.':mode==='zoom'?'Zoom mode: drag vertically to zoom in or out.':'Editing mode restored.');}
function reflectControls(){
 ['board-width','board-width-tool'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=state.width;});
 ['board-height','board-height-tool'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=state.height;});
 ['board-padding','board-padding-tool','board-padding-mm'].forEach(function(id){var el=root.querySelector('#'+id);if(el)el.value=id==='board-padding'?clamp(state.padding,0,Number(el.max)||20):state.padding;});
 var density=root.querySelector('#trace-density');if(density)density.value=state.proceduralSettings.density;
 var seed=root.querySelector('#generator-seed');if(seed)seed.value=state.seed;
 var engine=root.querySelector('#tool-engine');if(engine)engine.value=state.proceduralEngine;
 var bc=root.querySelector('#board-color');if(bc)bc.value=state.colors.board;
 ['board-border-color','canvas-color','canvas-border-color','checker-color-a','checker-color-b'].forEach(function(id){var el=root.querySelector('#'+id);var key={'board-border-color':'boardBorder','canvas-color':'canvas','canvas-border-color':'canvasBorder','checker-color-a':'checkerA','checker-color-b':'checkerB'}[id];if(el)el.value=state.colors[key]||({'boardBorder':'#56786c','canvas':'#111b1d','canvasBorder':'#78918b','checkerA':'#1b292c','checkerB':'#26383a'}[key]||'#78918b');});
 var scale=root.querySelector('#checker-scale');if(scale)scale.value=state.checkerScale||24;var scaleText=root.querySelector('#checker-scale-value');if(scaleText)scaleText.textContent=(state.checkerScale||24)+' px';root.style.setProperty('--checker-a',state.colors.checkerA||'#1b292c');root.style.setProperty('--checker-b',state.colors.checkerB||'#26383a');root.style.setProperty('--checker-size',(state.checkerScale||24)+'px');root.querySelector('.canvas-stage').style.setProperty('--checker-a',state.colors.checkerA||'#1b292c');root.querySelector('.canvas-stage').style.setProperty('--checker-b',state.colors.checkerB||'#26383a');root.querySelector('.canvas-stage').style.setProperty('--checker-size',(state.checkerScale||24)+'px');
 var bus=root.querySelector('#bus-color');if(bus)bus.value=state.colors.bus;
 var ac=root.querySelector('#accent-color');if(ac)ac.value=state.colors.accent;
 root.querySelector('#snap-toggle').checked=state.snap;root.querySelector('#wrap-toggle').checked=state.wrapGuides;
 root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===state.mode);});setNavigationMode(state.navigationMode||'edit',true);
 root.querySelector('#project-name').value=state.name;updateStatus();
}
function applyObjectField(idValue,value){
 var pick=selected(),o=pick?pick.object:null,n=Number(value);
 if(idValue==='tool-cutter-shape')state.cutterShape=value;
 if(idValue==='hole-cutter-shape')state.holeCutterShape=value;
 if(idValue==='board-polygon-sides')state.boardPolygonSides=clamp(parseInt(value,10)||6,3,64);
 if(idValue==='tool-stamp-shape')state.stampShape=value;
 if(idValue==='tool-stamp-size'&&Number.isFinite(n))state.stampSize=clamp(n,.004,.12);
 if(idValue==='tool-terminal-kind')state.terminalKind=value;
 if(idValue==='tool-bus-width'&&Number.isFinite(n))state.busWidth=clamp(n,.1,12);
 if(idValue==='tool-scatter-size'&&Number.isFinite(n))state.scatterSize=clamp(n,.001,.03);
 if(idValue==='tool-label-text')state.labelText=value;
 if(idValue==='tool-component-asset')componentSelectionId=value;
 if(idValue==='board-width-tool'&&Number.isFinite(n))state.width=clamp(n,30,500);
 if(idValue==='board-height-tool'&&Number.isFinite(n))state.height=clamp(n,30,500);
 if(idValue==='board-padding-tool'&&Number.isFinite(n))state.padding=Math.max(0,n);
 if(idValue==='board-width'&&Number.isFinite(n))state.width=clamp(n,30,500);
 if(idValue==='board-height'&&Number.isFinite(n))state.height=clamp(n,30,500);
 if((idValue==='board-padding'||idValue==='board-padding-mm')&&Number.isFinite(n))state.padding=Math.max(0,n);
 if(idValue==='trace-density')state.proceduralSettings.density=clamp(parseInt(value,10)||50,1,100);
 if(idValue==='tool-edge-weighting')state.proceduralSettings.edgeWeightRandomization=value==='on';
 if(idValue==='tool-proc-edge-strength'&&Number.isFinite(n))state.proceduralSettings.edgeWeightStrength=clamp(n,0,1);
 if(idValue==='tool-proc-stroke-weight')state.proceduralSettings.strokeWeight=['light','standard','heavy'].indexOf(value)>=0?value:'standard';
 if(idValue==='tool-proc-stroke-variation')state.proceduralSettings.strokeVariation=!!value;
 if(idValue==='tool-proc-start-pad')state.proceduralSettings.startPad=value;
 if(idValue==='tool-proc-end-pad')state.proceduralSettings.endPad=value;
 if(idValue==='tool-proc-pad-randomize')state.proceduralSettings.padRandomize=!!value;
 if(idValue==='tool-proc-pad-probability'&&Number.isFinite(n))state.proceduralSettings.padProbability=clamp(n,0,1);
 if(idValue.indexOf('tool-pad-style-')===0){var style=idValue.replace('tool-pad-style-',''),styleName=style==='outline'?'outline-circle':style==='filled'?'filled-circle':'square',styles=state.proceduralSettings.padStyleSet||[];if(value&&styles.indexOf(styleName)<0)styles.push(styleName);if(!value)styles=styles.filter(function(v){return v!==styleName;});state.proceduralSettings.padStyleSet=styles;}
 if(idValue==='generator-seed')state.seed=parseInt(value,10)||1;
 if(idValue==='board-color')state.colors.board=value;
 if(idValue==='board-border-color')state.colors.boardBorder=value;
 if(idValue==='canvas-color')state.colors.canvas=value;
 if(idValue==='canvas-border-color')state.colors.canvasBorder=value;
 if(idValue==='checker-color-a'){state.colors.checkerA=value;root.querySelector('.canvas-stage').style.setProperty('--checker-a',value);}
 if(idValue==='checker-color-b'){state.colors.checkerB=value;root.querySelector('.canvas-stage').style.setProperty('--checker-b',value);}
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
  if(idValue==='object-width'&&Number.isFinite(n))o.width=clamp(n,.01,.3);
  if(idValue==='object-height'&&Number.isFinite(n))o.height=clamp(n,.01,.3);
  if(idValue==='object-rotation'&&Number.isFinite(n))o.rotation=clamp(n,-360,360);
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
function switchMode(mode){if(state.mode===mode)return;withHistory(function(){if(state.pen){if(state.pen.points.length>=2){if(state.pen.target==='board')state.pen.closed=true;commitPen();}else cancelPen('Mode changed; unfinished pen stroke discarded.');}state.mode=mode;root.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===mode);});buildPattern();render();});}
function projectSnapshot(){
 return {id:state.projectId||uid('project'),name:root.querySelector('#project-name').value.trim()||'Untitled design',kind:'board-project',version:6,
 board:{mode:state.mode,width:state.width,height:state.height,padding:state.padding,shrinkPaths:!!state.shrinkPaths,seed:state.seed,backgroundTexture:state.backgroundTextureData,baseTexture:state.baseTextureData,baseShapes:state.boardShapes,holeCutters:state.holeCutters,ruler:state.ruler,checkerScale:state.checkerScale||24},procedural:{engineId:state.proceduralEngine,settings:state.proceduralSettings},appearance:state.colors,
 paths:state.paths,holes:state.holes,screwHoles:state.screwHoles,components:state.components,cutters:state.cutters,stamps:state.stamps,connectors:state.connectors,scatter:state.scatter,labels:state.labels,boardShapes:state.boardShapes,holeCutters:state.holeCutters,layers:state.layers};
}
function database(){return global.StudioDB||(global.parent&&global.parent.StudioDB)||null;}
function loadProjectList(){
 var db=database();if(!db)return;
 db.listProjects().then(function(items){var select=root.querySelector('#project-list'),old=select.value;select.innerHTML='<option value="">Choose a saved project…</option>';items.forEach(function(p){var opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.appendChild(opt);});if(items.some(function(p){return p.id===old;}))select.value=old;});
}
function loadImageData(data){if(!data)return null;var img=new Image();img.onload=render;img.src=data;return img;}
function readTextureInput(input,target){var file=input.files&&input.files[0];if(!file)return;if(!/^image\//.test(file.type)){announce('Choose an image file for the texture.');input.value='';return;}var reader=new FileReader();reader.onload=function(){if(target==='background'){state.backgroundTextureData=String(reader.result);state.backgroundTextureImage=loadImageData(state.backgroundTextureData);}else{state.baseTextureData=String(reader.result);state.baseTextureImage=loadImageData(state.baseTextureData);}render();announce((target==='background'?'Canvas background':'PCB base')+' texture loaded independently.');};reader.onerror=function(){announce('Texture could not be read.');};reader.readAsDataURL(file);}
function saveProject(){
 if(state.pen)cancelPen('Unfinished pen stroke discarded before saving.');
 ensureVectorNodeIds();
 var db=database();if(!db){announce('Database is not available in this browser.');return;}
 var data=projectSnapshot();db.saveProject(data).then(function(result){state.projectId=result.id;loadProjectList();announce('Project saved.');}).catch(function(error){announce('Save failed: '+error.message);});
}
function openProject(idValue){
 var db=database();if(!db||!idValue)return;
 db.loadProject(idValue).then(function(p){if(!p)return;state.navigationMode='edit';state.history=[];state.historyIndex=-1;state.projectId=p.id;state.name=p.name||'Untitled design';
 state.mode=p.board&&p.board.mode||'physical';state.ruler=!!(p.board&&p.board.ruler);state.checkerScale=p.board&&p.board.checkerScale||24;state.backgroundTextureData=p.board&&p.board.backgroundTexture||null;state.baseTextureData=p.board&&p.board.baseTexture||null;state.backgroundTextureImage=loadImageData(state.backgroundTextureData);state.baseTextureImage=loadImageData(state.baseTextureData);state.width=p.board&&p.board.width||160;state.height=p.board&&p.board.height||100;state.padding=p.board&&p.board.padding||6;state.shrinkPaths=!!(p.board&&p.board.shrinkPaths);cropMaskCacheKey='';state.seed=p.board&&p.board.seed||48271;
 state.colors=Object.assign({board:'#17302d',boardBorder:'#56786c',canvas:'#111b1d',canvasBorder:'#78918b',checkerA:'#1b292c',checkerB:'#26383a',bus:'#d5a05e',accent:'#78d9ba'},p.appearance||{});state.paths=p.paths||[];
 var savedProcedural=p.procedural||{};var availableEngines=global.StudioProceduralEngines?global.StudioProceduralEngines.list().map(function(e){return e.id;}):['blue-noise'];
 state.proceduralEngine=availableEngines.indexOf(savedProcedural.engineId)>=0?savedProcedural.engineId:'blue-noise';
 state.proceduralSettings=Object.assign({density:50,spacing:.085,branching:35,companions:1,irregularity:48,edgeWeightRandomization:false,edgeWeightStrength:.35,strokeWeight:'standard',strokeVariation:false,startPad:'off',endPad:'off',padRandomize:false,padProbability:.75,padStyleSet:['outline-circle','filled-circle','square']},savedProcedural.settings||{});state.proceduralSettings.density=clamp(Number(state.proceduralSettings.density)||50,1,100);state.holes=p.holes||[];state.screwHoles=p.screwHoles||[];state.components=p.components||[];state.cutters=p.cutters||[];state.stamps=p.stamps||[];state.connectors=p.connectors||[];state.scatter=p.scatter||[];state.labels=p.labels||[];state.boardShapes=(p.board&&p.board.baseShapes)||p.boardShapes||[];state.holeCutters=(p.board&&p.board.holeCutters)||p.holeCutters||[];state.boardShapes.forEach(function(shape){var primary=shape.points||((shape.rings&&shape.rings[0])||[]),rings=shape.rings||[primary];rings=rings.map(function(ring){return (ring||[]).map(cloneVectorNode);});if(primary&&primary.length&&rings[0]&&primary.length===rings[0].length)rings[0]=primary.map(cloneVectorNode);shape.kind='boardShape';shape.closed=true;shape.rings=rings;shape.points=rings[0]||[];});state.holeCutters.forEach(function(shape){var primary=shape.points||((shape.rings&&shape.rings[0])||[]),rings=shape.rings||[primary];rings=rings.map(function(ring){return (ring||[]).map(cloneVectorNode);});if(primary&&primary.length&&rings[0]&&primary.length===rings[0].length)rings[0]=primary.map(cloneVectorNode);shape.kind='holeCutter';shape.closed=true;shape.rings=rings;shape.points=rings[0]||[];});state.layers=Object.assign(state.layers,p.layers||{});
 clearSelection();validateComponentReferences();state.paths.forEach(function(path){if(path.kind==='handdrawn'){path.closed=!!path.closed;path.points=(path.points||[]).map(function(point){var copy=cloneVectorNode(point);copy.corner=copy.corner||copy.mode||'bevel';copy.bezierMode=copy.bezierMode||'sharp';copy.controlMode=copy.controlMode||(copy.bezierMode!=='sharp'?'bezier':'bci');if(!copy.nodeId)copy.nodeId=uid('node');if(copy.cornerPinDistance===undefined)copy.cornerPinDistance=0;if(copy.bciWeight===undefined)copy.bciWeight=0;copy.bciMode=copy.bciMode||copy.corner||'sharp';return copy;});}});ensureVectorNodeIds();applyPersistentPathShrink();reflectControls();renderToolOptions();updateStatus();render();pushHistory();announce('Project opened.');}).catch(function(error){announce('Open failed: '+error.message);});
}
function exportPng(){
 state.exporting=true;render();canvas.toBlob(function(blob){state.exporting=false;if(!blob){render();announce('PNG export failed.');return;}var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(state.name||'board-design').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);render();announce('PNG exported.');},'image/png');
}
function activeVectorTransformMode(){return state.tool==='resize'||state.tool==='rotate'?state.tool:state.tool==='select'?state.selectTransformMode:state.tool==='edit'?state.editTransformMode:null;}
function vectorTransformPoints(pick){if(!pick)return [];var object=pick.object;if(state.nodeSelection.length&&(pick.type==='path'||pick.type==='boardShape'||pick.type==='holeCutter')){var activeRing=(object.rings&&object.rings[state.selectedRingIndex])||object.points||[];return state.nodeSelection.map(function(index){return activeRing[index];}).filter(Boolean);}if(pick.type==='path')return object.points||[];if(pick.type==='boardShape'||pick.type==='holeCutter')return (object.rings||[object.points||[]]).reduce(function(all,ring){return all.concat(ring);},[]);return [];}
function transformBounds(points){if(!points.length)return null;return {minX:Math.min.apply(null,points.map(function(p){return p.x;})),maxX:Math.max.apply(null,points.map(function(p){return p.x;})),minY:Math.min.apply(null,points.map(function(p){return p.y;})),maxY:Math.max.apply(null,points.map(function(p){return p.y;}))};}
function snapshotTransformPoints(points){return points.map(function(p){return {ref:p,x:p.x,y:p.y,handleIn:p.handleIn?{x:p.handleIn.x,y:p.handleIn.y}:null,handleOut:p.handleOut?{x:p.handleOut.x,y:p.handleOut.y}:null,bciOrigin:p.bciOrigin?{x:p.bciOrigin.x,y:p.bciOrigin.y}:null};});}
function restoreTransformPoints(snapshot,fn){snapshot.forEach(function(s){var pos=fn(s);s.ref.x=clamp(pos.x,0,1);s.ref.y=clamp(pos.y,0,1);if(s.handleIn&&pos.handleIn)s.ref.handleIn={x:clamp(pos.handleIn.x,0,1),y:clamp(pos.handleIn.y,0,1)};if(s.handleOut&&pos.handleOut)s.ref.handleOut={x:clamp(pos.handleOut.x,0,1),y:clamp(pos.handleOut.y,0,1)};if(s.bciOrigin&&pos.bciOrigin)s.ref.bciOrigin={x:clamp(pos.bciOrigin.x,0,1),y:clamp(pos.bciOrigin.y,0,1)};});}
function drawTransformHandles(box){var mode=activeVectorTransformMode();if(state.exporting||['resize','rotate'].indexOf(mode)<0)return;var refs=vectorTransformPoints(selected()),bounds=transformBounds(refs);if(!bounds||refs.length<2)return;var dpr=Math.min(global.devicePixelRatio||1,2);ctx.save();ctx.strokeStyle='#f0b86e';ctx.fillStyle='#f0b86e';ctx.lineWidth=1.5*dpr;ctx.setLineDash([5*dpr,4*dpr]);var a=toPixel({x:bounds.minX,y:bounds.minY},box),b=toPixel({x:bounds.maxX,y:bounds.maxY},box);ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.setLineDash([]);if(mode==='resize'){ctx.fillRect(b.x-5*dpr,b.y-5*dpr,10*dpr,10*dpr);}else{var top=toPixel({x:(bounds.minX+bounds.maxX)/2,y:bounds.minY},box),grip={x:top.x,y:top.y-24*dpr};ctx.beginPath();ctx.moveTo(top.x,top.y);ctx.lineTo(grip.x,grip.y);ctx.stroke();ctx.beginPath();ctx.arc(grip.x,grip.y,5*dpr,0,Math.PI*2);ctx.fill();}ctx.restore();}
function translatePoint(p,dx,dy){p.x=clamp(p.x+dx,0,1);p.y=clamp(p.y+dy,0,1);['handleIn','handleOut','bciOrigin'].forEach(function(side){if(p[side]){p[side].x=clamp(p[side].x+dx,0,1);p[side].y=clamp(p[side].y+dy,0,1);}});}
function updateObjectPosition(obj,dx,dy,type){
 if(type==='path')obj.points.forEach(function(p){translatePoint(p,dx,dy);});
 else if(type==='boardShape'||type==='holeCutter'){var rings=obj.rings||[obj.points];rings.forEach(function(ring){ring.forEach(function(p){translatePoint(p,dx,dy);});});obj.rings=rings;obj.points=rings[0]||[];}
 else if(type==='cutter'){obj.x1=clamp(obj.x1+dx,0,1);obj.x2=clamp(obj.x2+dx,0,1);obj.y1=clamp(obj.y1+dy,0,1);obj.y2=clamp(obj.y2+dy,0,1);}
 else{obj.x=clamp(obj.x+dx,0,1);obj.y=clamp(obj.y+dy,0,1);}
}
function finishCutter(){
 if(!state.drawingCutter)return;
 var a=state.drawingCutter.start,b=state.drawingCutter.end;
 if(Math.abs(a.x-b.x)>.003&&Math.abs(a.y-b.y)>.003){var cut={id:uid('cutter'),shape:state.cutterShape,x1:a.x,y1:a.y,x2:b.x,y2:b.y,name:'Cutter '+(state.cutters.length+1)};state.cutters.push(cut);selectObject('cutter',cut);announce('Non-destructive cutter created.');}
 state.drawingCutter=null;render();
}
function placeGalleryComponent(assetId,point){
 var asset=componentAssetMap[assetId];if(!asset){announce('That gallery component is no longer available. Refresh the library or restore it first.');return;}
 var componentWidth=.075,componentHeight=componentWidth*(Number(asset.height||1)/Number(asset.width||1))*(state.width/state.height);
 var component={id:uid('component'),assetId:asset.id,name:asset.name,label:'U'+(state.components.length+1),x:point.x,y:point.y,width:componentWidth,height:componentHeight,size:.045,rotation:0,missingComponent:false};
 var snapped=snapComponentPosition(component,component.x,component.y,null);component.x=clamp(snapped.x,0,1);component.y=clamp(snapped.y,0,1);
 state.components.push(component);selectObject('component',component);announce(asset.name+' placed with its linked PNG artwork and contact pads.');
}
canvas.addEventListener('dragover',function(e){if(e.dataTransfer&&e.dataTransfer.types&&Array.prototype.indexOf.call(e.dataTransfer.types,'application/x-sfd-component')>=0){e.preventDefault();e.dataTransfer.dropEffect='copy';}},{signal:aborter.signal});
canvas.addEventListener('drop',function(e){
 var assetId=e.dataTransfer&&(e.dataTransfer.getData('application/x-sfd-component')||e.dataTransfer.getData('text/plain'));
 if(!assetId)return;e.preventDefault();var rect=canvas.getBoundingClientRect(),point=toNormal({clientX:e.clientX,clientY:e.clientY},false);placeGalleryComponent(assetId,point);
},{signal:aborter.signal});
if(workspaceFrame){
 root.addEventListener('pointerdown',function(e){
  var target=e.target;
  if(!target||!workspaceFrame.contains(target))return;
  if(['select','edit'].indexOf(state.tool)<0||state.navigationMode!=='edit'||state.spaceHeld||state.activePointerId!==null||e.isPrimary===false)return;
  if(state.selectionShape==='tap'){if(!canvas.contains(target)){e.preventDefault();clearSelection();renderToolFlyout();renderToolOptions();render();announce('Selection cleared.');}return;}
  if(e.pointerType!=='touch'&&e.button!==0)return;
  e.preventDefault();state.activePointerId=e.pointerId;state.activePointerType=e.pointerType;state.interacting=true;
  try{workspaceFrame.setPointerCapture(e.pointerId);}catch(error){}
  var point=workspaceSelectionPoint(e);state.selectionGesture={shape:state.selectionShape,start:point,end:point,points:[point]};render();
 },{signal:aborter.signal,capture:true});
 workspaceFrame.addEventListener('pointermove',function(e){
  if(state.activePointerId!==e.pointerId||!state.selectionGesture)return;
  var point=workspaceSelectionPoint(e),gesture=state.selectionGesture;gesture.end=point;
  if(gesture.shape==='lasso'){var previous=gesture.points[gesture.points.length-1];if(Math.hypot(point.x-previous.x,point.y-previous.y)>.004)gesture.points.push(point);}
  scheduleRender();
 },{signal:aborter.signal});
 workspaceFrame.addEventListener('pointerup',function(e){
  if(state.activePointerId!==e.pointerId||!state.selectionGesture)return;
  e.preventDefault();finishSelectionGesture();state.activePointerId=null;state.activePointerType=null;state.interacting=false;render();
 },{signal:aborter.signal});
 workspaceFrame.addEventListener('pointercancel',function(e){
  if(state.activePointerId!==e.pointerId)return;state.activePointerId=null;state.activePointerType=null;state.selectionGesture=null;state.interacting=false;render();
 },{signal:aborter.signal});
}
canvas.addEventListener('pointerdown',function(e){
 if(state.activePointerId!==null&&state.activePointerId!==e.pointerId)return;
 if(state.selectionGesture&&state.activePointerId===e.pointerId)return;
 if(e.button===1||state.spaceHeld||state.navigationMode==='pan'){e.preventDefault();state.activePointerId=e.pointerId;state.activePointerType=e.pointerType;canvas.setPointerCapture(e.pointerId);state.panning={x:e.clientX,y:e.clientY};canvas.style.cursor='grabbing';return;}
 if(e.pointerType!=='touch'&&e.button!==0)return;e.preventDefault();state.pointerMoved=false;state.pointerStart={x:e.clientX,y:e.clientY,at:Date.now()};state.activePointerId=e.pointerId;state.activePointerType=e.pointerType;canvas.setPointerCapture(e.pointerId);state.interacting=true;
 if(state.navigationMode==='zoom'){state.zooming={startY:e.clientY,startZoom:state.zoom};canvas.style.cursor='ns-resize';return;}if(e.detail>=2){var rect=canvas.getBoundingClientRect(),box=geometry(),pixel=pointerPixel(e,rect),px=pixel.x,py=pixel.y;if(px<box.x||px>box.x+box.w||py<box.y||py>box.y+box.h){clearSelection();renderToolOptions();updateSelectionInfo();render();announce('Selection cleared.');return;}}
 if((state.tool==='bus'||state.tool.indexOf('board-')===0)&&state.ignoreNextPenClick){state.ignoreNextPenClick=false;if(e.detail>=2)return;}
 var p=toNormal(e,['select','move','edit','component'].indexOf(state.tool)>=0?false:undefined),hit=findHit(p,['select','move','edit'].indexOf(state.tool)>=0?state.activeLayer:null),box=geometry(),dpr=canvasScale().x,screen=pointerPixel(e),screenX=screen.x,screenY=screen.y,touchNodeHit=state.tool==='edit'&&e.pointerType==='touch'?nearestTouchNodeHit(e,state.activeLayer):null;if(touchNodeHit)hit=touchNodeHit;if((state.tool==='edit'||state.nodeEditMode)&&!hit){var previouslySelected=selected();if(previouslySelected)hit={type:previouslySelected.type,object:previouslySelected.object,ringIndex:state.selectedRingIndex||0};}state.lastPointer=p;beginHistory();var activeTransformMode=activeVectorTransformMode();
 if((state.tool==='edit'||state.nodeEditMode)&&state.selectionShape==='tap'&&state.nodeSelection.length>1){var activePick=selected(),bounds=getNodeSelectionBounds(activePick),corner=bounds&&toPixel({x:bounds.maxX,y:bounds.maxY},box);if(corner&&Math.hypot(screenX-corner.x,screenY-corner.y)<=16*dpr){var activeRing=(activePick.object.rings&&activePick.object.rings[state.selectedRingIndex])||activePick.object.points,original={};state.nodeSelection.forEach(function(index){original[index]={x:activeRing[index].x,y:activeRing[index].y};});state.drag={kind:'multi-vertex-scale',object:activePick.object,ringIndex:state.selectedRingIndex,anchor:{x:bounds.minX,y:bounds.minY},origin:{x:bounds.maxX,y:bounds.maxY},original:original,intersectionCount:vectorSelfIntersectionCount(activePick.object)};return;}}
 if((state.tool==='select'||state.tool==='edit')&&state.selectionShape!=='tap'){state.selectionGesture={shape:state.selectionShape,start:p,end:p,points:[p]};render();return;}
 if(['board-rect','board-circle','board-polygon'].indexOf(state.tool)>=0){state.drawingBoardShape={type:state.tool==='board-rect'?'rectangle':state.tool==='board-circle'?'circle':'polygon',lockAspect:state.boardShapeAspectLock,start:p,end:p};render();return;}
 if(state.tool==='hole-cutter'){state.drawingHoleCutter={type:state.holeCutterShape==='square'?'rectangle':state.holeCutterShape,lockAspect:state.holeCutterShape==='square'||state.holeCutterAspectLock,start:p,end:p};render();return;}
 if(['board-pen','board-bezier','board-bevel','board-chamfer'].indexOf(state.tool)>=0){
  var penTool=state.tool,isBezierPen=penTool==='board-bezier',corner=penTool==='board-chamfer'?'chamfer':penTool==='board-bevel'?'bevel':'sharp';
  function boardPenNode(point){return {x:point.x,y:point.y,corner:corner,nodeType:isBezierPen?'bezier':'standard',controlMode:isBezierPen?'bezier':'bci',bezierMode:isBezierPen?'symmetric-distance':'sharp',cornerPinDistance:0,bciWeight:0,cornerInfluence:0,bciMode:corner};}
  if(!state.pen){state.pen={target:'board',tool:penTool,points:[boardPenNode(p)],closed:false,cursor:p};announce(penTool==='board-bezier'?'Bézier Board outline: tap to add anchors; handles are generated from adjacent nodes. Close on the first anchor, double-tap or press Enter.':penTool==='board-bevel'?'Bevel Board outline: tap to add bevel-corner anchors.':'Board outline: tap to add joints; close on the first joint, double-tap or press Enter.');}
  else if(state.pen.points.length>=3&&Math.hypot(p.x-state.pen.points[0].x,p.y-state.pen.points[0].y)<=.025){state.pen.closed=true;commitPen();}
  else if(e.detail>=2){state.pen.closed=true;commitPen();}
  else{state.pen.points.push(boardPenNode(p));state.pen.cursor=p;render();}
  return;
 }
 var active=selected(),activeRing=active&&active.object.rings&&active.object.rings[state.selectedRingIndex],activePath=active&&['path','boardShape','holeCutter'].indexOf(active.type)>=0?(active.object.rings?Object.assign({},active.object,{points:activeRing||active.object.points}):active.object):null;
 if(state.tool==='bus'){
  if(!state.pen){
   var endpoint=-1;if(activePath&&activePath.kind==='handdrawn'&&!activePath.closed){var first=activePath.points[0],last=activePath.points[activePath.points.length-1];if(Math.hypot(p.x-first.x,p.y-first.y)<=.02)endpoint=0;else if(Math.hypot(p.x-last.x,p.y-last.y)<=.02)endpoint=activePath.points.length-1;}
   if(endpoint>=0){var oldIndex=state.paths.indexOf(activePath);if(oldIndex>=0)state.paths.splice(oldIndex,1);var continuation=activePath.points.map(function(point){return {x:point.x,y:point.y,corner:point.corner||point.mode||'bevel'};});if(endpoint===0)continuation.reverse();state.pen={points:continuation,closed:false,cursor:p,existing:activePath,originalPoints:activePath.points.map(function(point){return Object.assign({},point);}),originalClosed:!!activePath.closed};state.selectedId=null;state.selectedType=null;state.selectedVertex=-1;announce('Continuing the selected path. Click to add corners; finish with double-click or Enter.');}
   else{state.pen={points:[{x:p.x,y:p.y,corner:'bevel'}],closed:false,cursor:p,existing:null};announce('Click to add corners. Double-click, Enter, or click the first point to finish.');}
  }else if(state.pen.points.length>=3&&Math.hypot(p.x-state.pen.points[0].x,p.y-state.pen.points[0].y)<=.02){state.pen.closed=true;state.ignoreNextPenClick=true;commitPen();}
  else if(e.detail>=2){commitPen();}
  else{var lastPoint=state.pen.points[state.pen.points.length-1];if(Math.hypot(p.x-lastPoint.x,p.y-lastPoint.y)>.012)state.pen.points.push({x:p.x,y:p.y,corner:'bevel'});state.pen.cursor=p;render();}
  render();return;
 }
 if(state.tool==='select'&&['resize','rotate'].indexOf(state.selectTransformMode)<0){var selectedVectorForEdit=selected(),sameEditableVector=state.nodeEditMode&&hit&&selectedVectorForEdit&&selectedVectorForEdit.object.id===hit.object.id&&['boardShape','holeCutter','path'].indexOf(hit.type)>=0&&hit.object.kind!=='procedural';if(!sameEditableVector){if(state.selectTransformMode==='move'){if(!hit||!objectSelectable(hit.type,hit.object)){clearSelection();renderToolFlyout();renderToolOptions();render();return;}if(selectedMulti(hit.type,hit.object.id)){state.drag=state.multiSelection.length>1?{kind:'multi-object',last:p}:{kind:'object',type:hit.type,object:hit.object,last:p};}else{state.selectionMode='replace';applyObjectTapSelection(hit);state.drag={kind:'object',type:hit.type,object:hit.object,last:p};}return;}applyObjectTapSelection(hit);return;}}
 if(state.tool==='select'&&activeTransformMode==='move'&&state.nodeEditMode){
   if(!hit||!objectSelectable(hit.type,hit.object)){clearSelection();renderToolFlyout();renderToolOptions();render();return;}
   var movePick=selected(),moveIsNodeSet=state.nodeSelection.length&&movePick&&movePick.object.id===hit.object.id&&['boardShape','holeCutter','path'].indexOf(hit.type)>=0&&hit.object.kind!=='procedural';
   if(moveIsNodeSet){state.drag={kind:'multi-vertex',object:movePick.object,ringIndex:state.selectedRingIndex,last:p,intersectionCount:vectorSelfIntersectionCount(movePick.object)};announce(state.nodeSelection.length+' selected node(s) ready to move.');return;}
   if(selectedMulti(hit.type,hit.object.id)){state.drag=state.multiSelection.length>1?{kind:'multi-object',last:p}:{kind:'object',type:hit.type,object:hit.object,last:p};}
   else{state.selectionMode='replace';applyObjectTapSelection(hit);state.drag={kind:'object',type:hit.type,object:hit.object,last:p};}
   return;
  }
  if(state.tool==='move'){
  if(!hit||!objectSelectable(hit.type,hit.object)){clearSelection();renderToolFlyout();renderToolOptions();render();return;}
  var activeTransformPick=selected();
  if(state.nodeEditMode&&state.nodeSelection.length&&activeTransformPick&&activeTransformPick.object.id===hit.object.id&&(hit.type==='boardShape'||hit.type==='path'||hit.type==='holeCutter')){
   state.drag={kind:'multi-vertex',object:activeTransformPick.object,ringIndex:state.selectedRingIndex,last:p,intersectionCount:vectorSelfIntersectionCount(activeTransformPick.object)};
   announce(state.nodeSelection.length+' selected node(s) ready to move.');
   return;
  }
  if(selectedMulti(hit.type,hit.object.id)){
   if(state.multiSelection.length>1)state.drag={kind:'multi-object',last:p};
   else state.drag={kind:'object',type:hit.type,object:hit.object,last:p};
  }else{
   state.selectionMode='replace';applyObjectTapSelection(hit);
   state.drag={kind:'object',type:hit.type,object:hit.object,last:p};
  }
  return;
 }
 if((state.tool==='edit'||state.nodeEditMode)&&['resize','rotate'].indexOf(activeTransformMode)<0&&activeTransformMode!=='move'){
  state.nodeEditMode=true;
  if(!hit||!objectSelectable(hit.type,hit.object)||['boardShape','holeCutter','path'].indexOf(hit.type)<0||hit.object.kind==='procedural'){announce('Select an editable Board, Hole Cutter or hand-drawn bus vertex.');return;}
  if(state.penSubtool==='add-point'){selectObject(hit.type,hit.object,-1,hit.ringIndex);state.lastPointer=p;addNode();return;}
  var nodePoints=(hit.object.rings&&hit.object.rings[hit.ringIndex])||hit.object.points||[];
  if(state.penSubtool==='edit-handle'){for(var hi=0;hi<nodePoints.length;hi++){if(!nodeUsesBezier(nodePoints[hi])||(state.selectedVertex!==hi&&state.nodeSelection.indexOf(hi)<0))continue;['handleIn','handleOut'].forEach(function(side){var handle=nodePoints[hi][side];if(handle){var hpx=toPixel(handle,box);if(Math.hypot(screenX-hpx.x,screenY-hpx.y)<=28*dpr)state.drag={kind:'curve-handle',object:hit.object,index:hi,ringIndex:hit.ringIndex,side:side,originalAnchor:{x:nodePoints[hi].x,y:nodePoints[hi].y},originalIn:nodePoints[hi].handleIn&&Object.assign({},nodePoints[hi].handleIn),originalOut:nodePoints[hi].handleOut&&Object.assign({},nodePoints[hi].handleOut),intersectionCount:global.StudioPathCorners.selfIntersectionCount?global.StudioPathCorners.selfIntersectionCount(nodePoints,hit.object.closed===true):0};}});if(state.drag&&state.drag.kind==='curve-handle')return;}}
  for(var ci=0;ci<nodePoints.length;ci++){if(!nodeUsesBezier(nodePoints[ci])&&(state.selectedVertex===ci||state.nodeSelection.indexOf(ci)>=0)&&cornerEligible(Object.assign({},hit.object,{points:nodePoints}),ci)){var cornerData=cornerControlPoint(nodePoints,ci,hit.object.closed!==false);if(!cornerData)continue;var cornerPixel=toPixel(cornerData,box);if(Math.hypot(screenX-cornerPixel.x,screenY-cornerPixel.y)<=19*dpr){state.selectedId=hit.object.id;state.selectedType=hit.type;state.selectedRingIndex=hit.ringIndex;state.selectedVertex=ci;state.nodeSelection=[ci];state.multiSelection=[];updateSelectionInfo();renderToolFlyout();renderToolOptions();state.drag={kind:'corner-influence',object:hit.object,index:ci,ringIndex:hit.ringIndex,originalDistance:nodePoints[ci].cornerPinDistance||0,intersectionCount:global.StudioPathCorners.selfIntersectionCount?global.StudioPathCorners.selfIntersectionCount(nodePoints,hit.object.closed===true):0};return;}}}
  var nodeIndex=touchNodeHit&&touchNodeHit.object.id===hit.object.id&&touchNodeHit.ringIndex===hit.ringIndex?touchNodeHit.nodeIndex:nearestVertex(p,{points:nodePoints});canvas.dataset.lastNodeHit=hit.type+':'+hit.object.id+'@'+hit.ringIndex;canvas.dataset.lastNodeIndex=String(nodeIndex);canvas.dataset.lastNodePoint=p.x.toFixed(5)+','+p.y.toFixed(5);canvas.dataset.lastNodeDistance=nodeIndex>=0?Math.hypot((p.x-nodePoints[nodeIndex].x)*box.w,(p.y-nodePoints[nodeIndex].y)*box.h).toFixed(2):'none';canvas.dataset.lastNodePointer=e.pointerType;
  if(nodeIndex<0){
   var edge=nearestVectorEdge(p,nodePoints,hit.object.closed!==false,box,18*dpr);
   if(edge){
    selectObject(hit.type,hit.object,-1,hit.ringIndex);state.nodeSelection=[];state.selectedVertex=-1;state.multiSelection=[];
    state.edgeTarget={objectId:hit.object.id,type:hit.type,ringIndex:hit.ringIndex||0,segmentIndex:edge.segmentIndex,nextIndex:edge.nextIndex,a:edge.a,b:edge.b,point:edge.point,inserted:false,selected:true};scheduleEdgeAutoDeselect();
    var edgeA=nodePoints[edge.segmentIndex],edgeB=nodePoints[edge.nextIndex];
    if(isBciAnchor(edgeA)&&isBciAnchor(edgeB)){
     state.nodeSelection=[edge.segmentIndex,edge.nextIndex];state.selectedVertex=edge.nextIndex;
     state.drag={kind:'bci-edge',object:hit.object,ringIndex:hit.ringIndex||0,aIndex:edge.segmentIndex,bIndex:edge.nextIndex,last:{x:p.x,y:p.y},intersectionCount:vectorSelfIntersectionCount(hit.object)};
     announce('BCI edge selected. Drag to move both adjacent BCI anchor points without altering dormant Bézier handles.');
    }else announce('Edge selected. This segment includes Bézier controls; move its anchors or edit its tangent handles separately.');
    updateSelectionInfo();renderToolFlyout();renderToolOptions();render();return;
   }
   announce('Tap closer to a vertex or along a visible vector edge.');return;
  }
  var isSelected=applyNodeTapSelection(hit,nodeIndex,hit.ringIndex);
  state.lastPointer=p;
  if(state.penSubtool==='delete-point'){if(isSelected)removeNode();return;}
  if(isSelected&&state.penSubtool==='select-point'){
   state.pendingNodeMove={kind:state.nodeSelection.length>1?'multi-vertex':'single-vertex',object:hit.object,index:nodeIndex,ringIndex:hit.ringIndex,clientX:e.clientX,clientY:e.clientY,startedAt:Date.now()};
   announce('Node selected. Hold briefly, then drag to move; edit handles remains a separate subtool.');
  }
  return;
 }
 if(activeTransformMode==='resize'||activeTransformMode==='rotate'){var transformPick=selected();if(!transformPick&&hit){selectObject(hit.type,hit.object,-1,hit.ringIndex);transformPick=selected();}var transformPoints=vectorTransformPoints(transformPick),transformBox=transformBounds(transformPoints);if(!transformBox||transformPoints.length<2){announce('Select at least two vector nodes or one complete vector shape first.');return;}var transformSnapshot=snapshotTransformPoints(transformPoints),pivot={x:(transformBox.minX+transformBox.maxX)/2,y:(transformBox.minY+transformBox.maxY)/2};if(activeTransformMode==='resize'){var grip=toPixel({x:transformBox.maxX,y:transformBox.maxY},box);if(Math.hypot(screenX-grip.x,screenY-grip.y)>22*dpr){announce('Drag the resize handle at the lower-right of the selection.');return;}state.drag={kind:'vector-resize',object:transformPick.object,intersectionCount:vectorSelfIntersectionCount(transformPick.object),snapshot:transformSnapshot,anchor:{x:transformBox.minX,y:transformBox.minY},origin:{x:transformBox.maxX,y:transformBox.maxY}};}else{var rotateGrip=toPixel({x:pivot.x,y:transformBox.minY},box),rotateY=rotateGrip.y-24*dpr;if(Math.hypot(screenX-rotateGrip.x,screenY-rotateY)>22*dpr){announce('Drag the rotation handle above the selection.');return;}state.drag={kind:'vector-rotate',object:transformPick.object,intersectionCount:vectorSelfIntersectionCount(transformPick.object),snapshot:transformSnapshot,pivot:pivot,startAngle:Math.atan2(p.y-pivot.y,p.x-pivot.x)};}return;}
 if(state.tool==='pin-hole'||state.tool==='template-pin'){var defs=state.screwDefaults,templates={standard:{inner:2,outer:4},fine:{inner:1.5,outer:3},mounting:{inner:3,outer:6}},preset=state.tool==='template-pin'?templates[state.pinTemplate]||templates.standard:defs,px=p.x,py=p.y;if(defs.snap){var snapPin=snapBoardPoint(px,py);px=snapPin.x;py=snapPin.y;}var pin={id:uid('pin'),name:(state.tool==='template-pin'?'Template pin':'Pin hole')+' '+(state.screwHoles.length+1),x:px,y:py,innerDiameter:Number(preset.inner)||2,outerDiameter:Number(preset.outer)||4,snap:defs.snap,kind:'screw'};state.screwHoles.push(pin);selectObject('screwHole',pin);announce('Pin placed. Select it to move or edit its independent inner and outer diameters.');return;}if(state.tool==='hole'){var hole={id:uid('hole'),x:p.x,y:p.y,radius:state.holeRadius||.014,name:'Hole '+(state.holes.length+1)};state.holes.push(hole);selectObject('hole',hole);announce('Board hole placed.');return;}
 if(state.tool==='component'){if(!componentAssetMap[componentSelectionId]){announce('Choose a gallery component in the inspector first.');return;}placeGalleryComponent(componentSelectionId,p);return;}
 if(state.tool==='connector'){var terminal={id:uid('terminal'),x:p.x,y:p.y,label:'PAD'+(state.connectors.length+1),kind:state.terminalKind,size:.012};state.connectors.push(terminal);selectObject('connector',terminal);announce('Independent terminal placed.');return;}
 if(state.tool==='scatter'){var dot={id:uid('scatter'),x:p.x,y:p.y,size:state.scatterSize};state.scatter.push(dot);selectObject('scatter',dot);announce('Scatter point placed.');return;}
 if(state.tool==='stamp'){var stamp={id:uid('stamp'),x:p.x,y:p.y,shape:state.stampShape,size:state.stampSize};state.stamps.push(stamp);selectObject('stamp',stamp);announce('Line stamp placed.');return;}
 if(state.tool==='text'||state.tool==='label'){var txt={id:uid('label'),x:p.x,y:p.y,text:state.labelText||'LABEL',size:state.labelSize,color:state.colors.accent,kind:state.tool==='text'?'componentText':'manual'};state.labels.push(txt);selectObject('label',txt);announce('Text object placed.');return;}
 if(state.tool==='cutter'){state.drawingCutter={start:p,end:p};render();return;}
},{signal:aborter.signal});
canvas.addEventListener('pointermove',function(e){
 if(state.edgeTarget&&state.edgeTarget.selected)scheduleEdgeAutoDeselect();
 if(state.activePointerId!==null&&e.pointerId!==state.activePointerId)return;if(e.pointerType==='mouse'&&state.activePointerId===null&&!state.drag&&!state.pen&&!state.panning){canvas.style.cursor=state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':state.tool==='select'?'default':'crosshair';}if(state.pointerStart&&Math.hypot(e.clientX-state.pointerStart.x,e.clientY-state.pointerStart.y)>5){state.pointerMoved=true;state.nodeDoubleTapCandidate=null;}
 if(state.zooming){var zoomDelta=state.zooming.startY-e.clientY;state.zoom=clamp(state.zooming.startZoom*Math.exp(zoomDelta*.008),.25,4);updateStatus();scheduleRender();return;}
 if(state.drawingBoardShape){state.drawingBoardShape.end=constrainShapeEnd(state.drawingBoardShape.start,toNormal(e,false),state.drawingBoardShape.lockAspect);scheduleRender();return;}
 if(state.selectionGesture){var gp=toNormal(e,false);state.selectionGesture.end=gp;if(state.selectionGesture.shape==='lasso'){var prev=state.selectionGesture.points[state.selectionGesture.points.length-1];if(Math.hypot(gp.x-prev.x,gp.y-prev.y)>.004)state.selectionGesture.points.push(gp);}scheduleRender();return;}
 if(state.drawingHoleCutter){state.drawingHoleCutter.end=constrainShapeEnd(state.drawingHoleCutter.start,toNormal(e,false),state.drawingHoleCutter.lockAspect);scheduleRender();return;}
 if(state.panning){var scale=canvasScale();state.panX+=(e.clientX-state.panning.x)*scale.x;state.panY+=(e.clientY-state.panning.y)*scale.y;state.panning={x:e.clientX,y:e.clientY};scheduleRender();}
 else if(state.pendingNodeMove){var pending=state.pendingNodeMove,elapsed=Date.now()-pending.startedAt,moved=Math.hypot(e.clientX-pending.clientX,e.clientY-pending.clientY);if(elapsed>=(state.uiSettings.nodeMoveDelayMs||300)&&moved>5){state.drag=pending.kind==='multi-vertex'?{kind:'multi-vertex',object:pending.object,ringIndex:pending.ringIndex,last:p,intersectionCount:vectorSelfIntersectionCount(pending.object)}:{kind:'shape-vertex',object:pending.object,index:pending.index,ringIndex:pending.ringIndex,intersectionCount:vectorSelfIntersectionCount(pending.object)};state.pendingNodeMove=null;announce('Node move active. Drag to position the selected node(s).');}scheduleRender();}
 else if(state.drag){var p=toNormal(e,false);state.lastPointer=p;if(state.drag.kind==='vector-resize'){var ax=state.drag.anchor.x,ay=state.drag.anchor.y,ow=state.drag.origin.x-ax,oh=state.drag.origin.y-ay,sx=clamp((p.x-ax)/(ow||.02),.02,5),sy=clamp((p.y-ay)/(oh||.02),.02,5);restoreTransformPoints(state.drag.snapshot,function(s){return {x:ax+(s.x-ax)*sx,y:ay+(s.y-ay)*sy,handleIn:s.handleIn?{x:ax+(s.handleIn.x-ax)*sx,y:ay+(s.handleIn.y-ay)*sy}:null,handleOut:s.handleOut?{x:ax+(s.handleOut.x-ax)*sx,y:ay+(s.handleOut.y-ay)*sy}:null,bciOrigin:s.bciOrigin?{x:ax+(s.bciOrigin.x-ax)*sx,y:ay+(s.bciOrigin.y-ay)*sy}:null};});if(vectorSelfIntersectionCount(state.drag.object)>state.drag.intersectionCount){restoreTransformPoints(state.drag.snapshot,function(s){return {x:s.x,y:s.y,handleIn:s.handleIn,handleOut:s.handleOut,bciOrigin:s.bciOrigin};});announce('Resize blocked: this would make the vector cross itself.');}}else if(state.drag.kind==='vector-rotate'){var currentAngle=Math.atan2(p.y-state.drag.pivot.y,p.x-state.drag.pivot.x),delta=currentAngle-state.drag.startAngle,cos=Math.cos(delta),sin=Math.sin(delta),pivot=state.drag.pivot;restoreTransformPoints(state.drag.snapshot,function(s){function rotate(q){if(!q)return null;var dx=q.x-pivot.x,dy=q.y-pivot.y;return {x:pivot.x+dx*cos-dy*sin,y:pivot.y+dx*sin+dy*cos};}return {x:rotate(s).x,y:rotate(s).y,handleIn:rotate(s.handleIn),handleOut:rotate(s.handleOut),bciOrigin:rotate(s.bciOrigin)};});if(vectorSelfIntersectionCount(state.drag.object)>state.drag.intersectionCount){restoreTransformPoints(state.drag.snapshot,function(s){return {x:s.x,y:s.y,handleIn:s.handleIn,handleOut:s.handleOut,bciOrigin:s.bciOrigin};});announce('Rotation blocked: this would make the vector cross itself.');}}else if(state.drag.kind==='multi-object'){var dxm=p.x-state.drag.last.x,dym=p.y-state.drag.last.y,collections=objectCollections();state.multiSelection.forEach(function(item){var obj=(collections[item.type]||[]).find(function(o){return o.id===item.id;});if(obj)updateObjectPosition(obj,dxm,dym,item.type);});state.drag.last=p;}else if(state.drag.kind==='bci-edge'){
 var edgeRing=(state.drag.object.rings&&state.drag.object.rings[state.drag.ringIndex])||state.drag.object.points,edgeA=edgeRing[state.drag.aIndex],edgeB=edgeRing[state.drag.bIndex],dx=p.x-state.drag.last.x,dy=p.y-state.drag.last.y;
 if(edgeA&&edgeB){
  var minDx=-Math.min(edgeA.x,edgeB.x),maxDx=1-Math.max(edgeA.x,edgeB.x),minDy=-Math.min(edgeA.y,edgeB.y),maxDy=1-Math.max(edgeA.y,edgeB.y);
  dx=clamp(dx,minDx,maxDx);dy=clamp(dy,minDy,maxDy);
  translateBciAnchor(edgeA,dx,dy);translateBciAnchor(edgeB,dx,dy);
  state.drag.last=p;
  if(state.edgeTarget&&state.edgeTarget.objectId===state.drag.object.id){state.edgeTarget.a={x:edgeA.x,y:edgeA.y};state.edgeTarget.b={x:edgeB.x,y:edgeB.y};state.edgeTarget.point={x:state.edgeTarget.point.x+dx,y:state.edgeTarget.point.y+dy};}
 }
}else if(state.drag.kind==='multi-vertex-scale'){var ring=(state.drag.object.rings&&state.drag.object.rings[state.drag.ringIndex])||state.drag.object.points,scaleBefore=state.nodeSelection.map(function(index){return {index:index,snapshot:ring[index]?snapshotNodeGeometry(ring[index]):null};}),scaleCount=vectorSelfIntersectionCount(state.drag.object),ax=state.drag.anchor.x,ay=state.drag.anchor.y,ow=state.drag.origin.x-ax,oh=state.drag.origin.y-ay,sx=Math.max(.02,(p.x-ax)/(ow||.02)),sy=Math.max(.02,(p.y-ay)/(oh||.02));state.nodeSelection.forEach(function(index){if(ring[index]){ring[index].x=clamp(ax+(state.drag.original?state.drag.original[index].x-ax:0)*sx,0,1);ring[index].y=clamp(ay+(state.drag.original?state.drag.original[index].y-ay:0)*sy,0,1);if(ring[index].bciOrigin&&state.drag.original&&state.drag.original[index].bciOrigin){ring[index].bciOrigin={x:clamp(ax+(state.drag.original[index].bciOrigin.x-ax)*sx,0,1),y:clamp(ay+(state.drag.original[index].bciOrigin.y-ay)*sy,0,1)};}}});if(vectorSelfIntersectionCount(state.drag.object)>scaleCount){scaleBefore.forEach(function(item){if(item.snapshot&&ring[item.index])restoreNodeGeometry(ring[item.index],item.snapshot);});announce('Multi-node scale blocked: this would make the vector cross itself.');}if(!state.drag.original){state.drag.original={};state.nodeSelection.forEach(function(index){state.drag.original[index]={x:ring[index].x,y:ring[index].y,bciOrigin:ring[index].bciOrigin?{x:ring[index].bciOrigin.x,y:ring[index].bciOrigin.y}:null};});}if(state.drag.object.rings&&state.drag.ringIndex===0)state.drag.object.points=ring;}else if(state.drag.kind==='multi-vertex'){var ring=(state.drag.object.rings&&state.drag.object.rings[state.drag.ringIndex])||state.drag.object.points,dx=p.x-state.drag.last.x,dy=p.y-state.drag.last.y,before=state.nodeSelection.map(function(index){return {index:index,snapshot:ring[index]?snapshotNodeGeometry(ring[index]):null};}),beforeCount=vectorSelfIntersectionCount(state.drag.object);state.nodeSelection.forEach(function(index){if(ring[index])translatePoint(ring[index],dx,dy);});if(vectorSelfIntersectionCount(state.drag.object)>beforeCount){before.forEach(function(item){if(item.snapshot&&ring[item.index])restoreNodeGeometry(ring[item.index],item.snapshot);});announce('Multi-node move blocked: this would make the vector cross itself.');}if(state.drag.object.rings&&state.drag.ringIndex===0)state.drag.object.points=ring;state.drag.last=p;}else if(state.drag.kind==='corner-influence'){var influenceRing=(state.drag.object.rings&&state.drag.object.rings[state.drag.ringIndex])||state.drag.object.points,influencePoint=influenceRing[state.drag.index],pinData=cornerControlPoint(influenceRing,state.drag.index,state.drag.object.closed!==false);if(pinData){var vx=p.x-influencePoint.x,vy=p.y-influencePoint.y,projected=vx*pinData.direction.x+vy*pinData.direction.y,dot=clamp(pinData.toPrev.x*pinData.toNext.x+pinData.toPrev.y*pinData.toNext.y,-1,1),edgeProjection=projected/Math.max(.01,Math.cos(Math.acos(dot)/2)),distance=clamp(edgeProjection,.002,pinData.maxDistance||.002);influencePoint.cornerPinDistance=distance;influencePoint.bciWeight=distance/global.StudioPathCorners.DEFAULT_BCI_DISTANCE;influencePoint.cornerInfluence=influencePoint.bciWeight;influencePoint.bciMode=influencePoint.bciMode||'sharp';if(global.StudioPathCorners.selfIntersectionCount&&global.StudioPathCorners.selfIntersectionCount(influenceRing,state.drag.object.closed===true)>state.drag.intersectionCount){influencePoint.cornerPinDistance=state.drag.originalDistance;influencePoint.bciWeight=state.drag.originalDistance/global.StudioPathCorners.DEFAULT_BCI_DISTANCE;influencePoint.cornerInfluence=influencePoint.bciWeight;announce('BCI influence blocked: this adjustment would make the vector cross itself.');}}if(state.drag.object.rings&&state.drag.ringIndex===0)state.drag.object.points=influenceRing;}else if(state.drag.kind==='curve-handle'){var curveRing=(state.drag.object.rings&&state.drag.object.rings[state.drag.ringIndex])||state.drag.object.points,curvePoint=curveRing[state.drag.index];if(state.drag.originalAnchor){curvePoint.x=state.drag.originalAnchor.x;curvePoint.y=state.drag.originalAnchor.y;}curvePoint[state.drag.side]={x:p.x,y:p.y};if(curvePoint.bezierMode==='symmetric-distance'||curvePoint.bezierMode==='symmetric'){var otherSide=state.drag.side==='handleIn'?'handleOut':'handleIn',otherHandle=curvePoint[otherSide]||{x:curvePoint.x,y:curvePoint.y},vx=p.x-curvePoint.x,vy=p.y-curvePoint.y,handleLength=curvePoint.bezierMode==='symmetric-distance'?Math.hypot(vx,vy):Math.hypot(otherHandle.x-curvePoint.x,otherHandle.y-curvePoint.y),vlen=Math.hypot(vx,vy)||1;curvePoint[otherSide]={x:curvePoint.x-vx/vlen*handleLength,y:curvePoint.y-vy/vlen*handleLength};}if(global.StudioPathCorners.selfIntersectionCount&&global.StudioPathCorners.selfIntersectionCount(curveRing,state.drag.object.closed===true)>state.drag.intersectionCount){curvePoint.handleIn=state.drag.originalIn;curvePoint.handleOut=state.drag.originalOut;announce('Bézier handle blocked: this adjustment would make the vector cross itself.');}if(state.drag.object.rings&&state.drag.ringIndex===0)state.drag.object.points=curveRing;}else if(state.drag.kind==='shape-vertex'){var ringIndex=state.drag.ringIndex||0,ring=(state.drag.object.rings&&state.drag.object.rings[ringIndex])||state.drag.object.points,shapePoint=ring[state.drag.index],shapeSnapshot=snapshotNodeGeometry(shapePoint),shapeBefore=vectorSelfIntersectionCount(state.drag.object),shapeDx=p.x-shapePoint.x,shapeDy=p.y-shapePoint.y;translatePoint(shapePoint,shapeDx,shapeDy);if(vectorSelfIntersectionCount(state.drag.object)>shapeBefore){restoreNodeGeometry(shapePoint,shapeSnapshot);announce('Node move blocked: this would make the vector cross itself.');}if(state.drag.object.rings&&state.drag.object.rings.length)state.drag.object.rings[ringIndex]=ring;if(ringIndex===0)state.drag.object.points=ring;}
 else if(state.drag.kind==='vertex'){var point=state.drag.object.points[state.drag.index],pointSnapshot=snapshotNodeGeometry(point),pointBefore=vectorSelfIntersectionCount(state.drag.object);translatePoint(point,p.x-point.x,p.y-point.y);if(vectorSelfIntersectionCount(state.drag.object)>pointBefore||!validateManualPath(state.drag.object).valid){restoreNodeGeometry(point,pointSnapshot);announce('Node move blocked: this would overlap another manual bus or cross the path.');}}else if(state.drag.kind==='path'){var dx=p.x-state.drag.last.x,dy=p.y-state.drag.last.y;updateObjectPosition(state.drag.object,dx,dy,'path');if(!validateManualPath(state.drag.object).valid){updateObjectPosition(state.drag.object,-dx,-dy,'path');announce('Path move blocked: manual bus lanes cannot overlap.');}state.drag.last=p;}else if(state.drag.kind==='object'){var odx=p.x-state.drag.last.x,ody=p.y-state.drag.last.y;updateObjectPosition(state.drag.object,odx,ody,state.drag.type);if(state.snap&&state.drag.object&&Number.isFinite(state.drag.object.x)&&Number.isFinite(state.drag.object.y)){var snappedObject=state.drag.type==='component'?snapComponentPosition(state.drag.object,state.drag.object.x,state.drag.object.y,state.drag.object.id):snapBoardPoint(state.drag.object.x,state.drag.object.y);state.drag.object.x=clamp(snappedObject.x,0,1);state.drag.object.y=clamp(snappedObject.y,0,1);}state.drag.last=p;}scheduleRender();}
 else if(state.pen){state.pen.cursor=toNormal(e);state.lastPointer=state.pen.cursor;scheduleRender();}
 else if(state.drawingCutter){state.drawingCutter.end=toNormal(e,false);scheduleRender();}
 if(state.activePointerId===null&&!state.drag&&!state.panning&&!state.pen&&!state.drawingBoardShape&&!state.drawingHoleCutter&&state.tool==='edit'&&state.nodeEditMode&&state.navigationMode==='edit'){
 var hoverPoint=toNormal(e,false),hoverHit=findHit(hoverPoint,state.activeLayer),hoverRing=hoverHit&&((hoverHit.object.rings&&hoverHit.object.rings[hoverHit.ringIndex])||hoverHit.object.points)||[],hoverCount=hoverHit&&hoverHit.object.closed?hoverRing.length:hoverRing.length-1,hoverBest=Infinity,hoverIndex=-1,hoverProjection=null;
 if(hoverHit&&['path','boardShape','holeCutter'].indexOf(hoverHit.type)>=0&&hoverHit.object.kind!=='procedural'){for(var hi=0;hi<hoverCount;hi++){var hj=(hi+1)%hoverRing.length,hd=distPointSegment(hoverPoint,hoverRing[hi],hoverRing[hj]);if(hd<hoverBest){hoverBest=hd;hoverIndex=hi;hoverProjection=closestPointOnSegment(hoverPoint,hoverRing[hi],hoverRing[hj]);}}}
 var nextEdge=hoverIndex>=0&&hoverBest<=.025?{objectId:hoverHit.object.id,type:hoverHit.type,ringIndex:hoverHit.ringIndex||0,segmentIndex:hoverIndex,a:{x:hoverRing[hoverIndex].x,y:hoverRing[hoverIndex].y},b:{x:hoverRing[(hoverIndex+1)%hoverRing.length].x,y:hoverRing[(hoverIndex+1)%hoverRing.length].y},point:hoverProjection,inserted:false,selected:!!(state.edgeTarget&&state.edgeTarget.selected&&state.edgeTarget.objectId===hoverHit.object.id&&state.edgeTarget.segmentIndex===hoverIndex)}:null;
 var prior=state.edgeTarget,changed=(!prior&&!nextEdge)||(prior&&nextEdge&&(prior.objectId!==nextEdge.objectId||prior.segmentIndex!==nextEdge.segmentIndex||Math.hypot(prior.point.x-nextEdge.point.x,prior.point.y-nextEdge.point.y)>.001))||!!prior!==!!nextEdge;if(changed){state.edgeTarget=nextEdge;scheduleRender();}
 }else if(state.edgeTarget&&state.tool!=='edit'){state.edgeTarget=null;scheduleRender();}
 var point=toNormal(e,false),hover=findHit(point);if(hover&&hover.type==='component'){var hoverAsset=componentAssetMap[hover.object.assetId];canvas.title=hover.object.missingComponent?'Missing component: '+(hover.object.name||hover.object.label):hoverAsset?[(hoverAsset.name||'Component'),hoverAsset.description||'',hoverAsset.usage||''].filter(Boolean).join(' · '):(hover.object.name||'Component');}else canvas.title='';var coordUnit=rulerUnitInfo();setText('#canvas-coordinate','X '+(point.x*state.width*coordUnit.factor).toFixed(1)+' / Y '+(point.y*state.height*coordUnit.factor).toFixed(1)+' '+coordUnit.label);
},{signal:aborter.signal});
canvas.addEventListener('pointerup',function(e){
 if(state.activePointerId!==null&&e.pointerId!==state.activePointerId)return;
 if(state.selectionGesture)finishSelectionGesture();
 if(state.drawingBoardShape){var drawing=state.drawingBoardShape;drawing.end=constrainShapeEnd(drawing.start,drawing.end,drawing.lockAspect);state.drawingBoardShape=null;var created=global.StudioVectorGeometry.primitive(drawing.type,{x1:drawing.start.x,y1:drawing.start.y,x2:drawing.end.x,y2:drawing.end.y},{sides:state.boardPolygonSides,name:'Board shape '+(state.boardShapes.length+1)});created.kind='boardShape';if(Math.abs(drawing.end.x-drawing.start.x)>.012&&Math.abs(drawing.end.y-drawing.start.y)>.012){state.boardShapes.push(created);selectObject('boardShape',created,-1);announce('Closed PCB base shape created. The canvas is now a separate decorative background.');}else announce('Shape too small; no base was created.');}
 if(state.drawingHoleCutter){var cutDraw=state.drawingHoleCutter;cutDraw.end=constrainShapeEnd(cutDraw.start,cutDraw.end,cutDraw.lockAspect);state.drawingHoleCutter=null;var cutShape=global.StudioVectorGeometry.primitive(cutDraw.type,{x1:cutDraw.start.x,y1:cutDraw.start.y,x2:cutDraw.end.x,y2:cutDraw.end.y},{sides:state.boardPolygonSides,name:'Hole cutter '+(state.holeCutters.length+1)});cutShape.kind='holeCutter';if(Math.abs(cutDraw.end.x-cutDraw.start.x)>.012&&Math.abs(cutDraw.end.y-cutDraw.start.y)>.012){state.holeCutters.push(cutShape);selectObject('holeCutter',cutShape,-1);announce('Board hole cutter created. It affects the PCB base only.');}}
 state.pointerStart=null;state.pointerMoved=false;state.pendingNodeMove=null;if(state.drawingCutter)finishCutter();state.drag=null;state.panning=null;state.zooming=null;state.interacting=false;state.activePointerId=null;state.activePointerType=null;scheduleEdgeAutoDeselect();canvas.style.cursor=state.spaceHeld||state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':'crosshair';render();if(!state.pen)commitHistory();
},{signal:aborter.signal});
canvas.addEventListener('pointercancel',function(e){if(state.activePointerId!==null&&e.pointerId!==state.activePointerId)return;state.activePointerId=null;state.activePointerType=null;state.nodeDoubleTapCandidate=null;state.pendingNodeMove=null;state.zooming=null;state.drag=null;state.panning=null;state.drawingBoardShape=null;state.drawingHoleCutter=null;state.drawingCutter=null;state.selectionGesture=null;state.selectionArmed=false;state.interacting=false;canvas.style.cursor=state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':'crosshair';if(state.pen)cancelPen('Stroke cancelled.');else rollbackHistory();render();},{signal:aborter.signal});
canvas.addEventListener('lostpointercapture',function(e){if(state.activePointerId===e.pointerId){state.pendingNodeMove=null;state.activePointerId=null;state.activePointerType=null;state.nodeDoubleTapCandidate=null;state.zooming=null;state.drag=null;state.panning=null;state.selectionGesture=null;state.drawingBoardShape=null;state.drawingHoleCutter=null;state.drawingCutter=null;state.interacting=false;if(state.pen)cancelPen('Stroke cancelled after pointer capture loss.');else rollbackHistory();canvas.style.cursor=state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':'crosshair';render();}},{signal:aborter.signal});
global.addEventListener('blur',function(){if(state.activePointerId!==null){state.pendingNodeMove=null;state.activePointerId=null;state.activePointerType=null;state.nodeDoubleTapCandidate=null;state.zooming=null;state.drag=null;state.panning=null;state.selectionGesture=null;state.drawingBoardShape=null;state.drawingHoleCutter=null;state.drawingCutter=null;state.interacting=false;if(state.pen)cancelPen('Stroke cancelled after focus loss.');else rollbackHistory();canvas.style.cursor=state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':'crosshair';render();}},{signal:aborter.signal});
canvas.addEventListener('dblclick',function(e){if((state.tool==='bus'||state.tool.indexOf('board-')===0)&&state.pen){e.preventDefault();if(state.pen.target==='board')state.pen.closed=true;commitPen();}},{signal:aborter.signal});
canvas.addEventListener('contextmenu',function(e){e.preventDefault();},{signal:aborter.signal});
 canvas.addEventListener('wheel',function(e){e.preventDefault();var rect=canvas.getBoundingClientRect(),anchor=pointerPixel(e,rect),before=geometry(),nx=(anchor.x-before.x)/before.w,ny=(anchor.y-before.y)/before.h,oldZoom=state.zoom,nextZoom=clamp(oldZoom*Math.exp(-e.deltaY*.0012),.25,4);if(nextZoom===oldZoom)return;state.zoom=nextZoom;var after=geometry();state.panX+=anchor.x-(after.x+nx*after.w);state.panY+=anchor.y-(after.y+ny*after.h);updateStatus();render();},{passive:false,signal:aborter.signal});
function constrainShapeEnd(start,end,lockAspect){if(!lockAspect)return end;var box=geometry(),bw=Math.max(1,box.w),bh=Math.max(1,box.h),dx=(end.x-start.x)*bw,dy=(end.y-start.y)*bh,sx=dx===0?(1-start.x>=start.x?1:-1):(dx<0?-1:1),sy=dy===0?(1-start.y>=start.y?1:-1):(dy<0?-1:1),side=Math.max(Math.abs(dx),Math.abs(dy)),maxX=(sx>0?1-start.x:start.x)*bw,maxY=(sy>0?1-start.y:start.y)*bh;side=Math.min(side,maxX,maxY);return {x:start.x+sx*side/bw,y:start.y+sy*side/bh};}
function refreshSelectionActions(){
 var nodeEditing=state.tool==='edit',hasObjects=!nodeEditing&&(state.multiSelection.length>0||!!selected()),hasNodes=nodeEditing&&state.nodeSelection.length>0;
 var duplicate=root.querySelector('[data-action="duplicate"]'),del=root.querySelector('[data-action="delete"]');
 if(duplicate)duplicate.disabled=!hasObjects;
 if(del)del.disabled=!hasObjects&&!hasNodes;
 root.querySelectorAll('[data-boolean-layer]').forEach(function(button){
  var expected=button.getAttribute('data-boolean-layer')==='board'?'boardShape':'holeCutter';
  var count=state.multiSelection.length,operation=button.getAttribute('data-board-boolean')||button.value||button.textContent.toLowerCase(),merge=expected==='boardShape'&&(operation.indexOf('merge')>=0||operation.indexOf('union')>=0);
  button.disabled=state.activeLayer!==(expected==='boardShape'?'board':'holeCutters')||count<2||(!merge&&count!==2)||!state.multiSelection.every(function(item){return item.type===expected;});
 });
 updateHistoryButtons();
}
function flyoutButton(action,value,label,active,extra){return '<button type="button" class="flyout-button'+(active?' active':'')+'" data-flyout-action="'+action+'" data-value="'+value+'" aria-pressed="'+(active?'true':'false')+'" '+(extra||'')+'>'+label+'</button>';}
function flyoutIconButton(action,value,icon,label,active,tooltip,disabled){
 var markup='<svg class="flyout-icon" aria-hidden="true" focusable="false"><use href="#i-'+icon+'"></use></svg><span>'+label+'</span>';
 return flyoutButton(action,value,markup,active,'data-icon-label="true" title="'+tooltip+'" aria-label="'+tooltip+'" '+(disabled?'disabled':''));
}
function bezierIconButton(mode,icon,tooltip,active){
 return '<button type="button" class="flyout-button'+(active?' active':'')+'" '+(state.penSubtool==='edit-handle'?'':'disabled')+' data-bezier-mode="'+mode+'" data-icon-only="true" data-tooltip="'+tooltip+'" title="'+tooltip+'" aria-label="'+tooltip+'" aria-pressed="'+(active?'true':'false')+'"><svg class="flyout-icon" aria-hidden="true" focusable="false"><use href="#i-'+icon+'"></use></svg></button>';
}
function requestBciSubdivisionCount(onConfirm){
 var dialog=root.querySelector('#bci-subdivision-dialog');
 if(!dialog){dialog=document.createElement('dialog');dialog.id='bci-subdivision-dialog';dialog.className='bci-subdivision-dialog';dialog.innerHTML='<form method="dialog" class="bci-subdivision-form"><h2>Convert Bézier to BCI</h2><p>Choose how many straight BCI segments should approximate each adjacent Bézier curve. One resets selected nodes to sharp BCI and discards their handles.</p><label for="bci-subdivision-count">Subdivision count</label><input id="bci-subdivision-count" type="number" min="1" max="64" step="1" value="1"><div class="bci-dialog-actions"><button type="button" data-bci-cancel>Cancel</button><button type="submit" value="confirm">Convert</button></div></form>';root.appendChild(dialog);dialog.querySelector('[data-bci-cancel]').addEventListener('click',function(){dialog.close('cancel');});dialog.querySelector('form').addEventListener('submit',function(event){event.preventDefault();var input=dialog.querySelector('#bci-subdivision-count'),count=clamp(parseInt(input.value,10)||1,1,64);dialog.close('confirm');if(typeof dialog._onConfirm==='function')dialog._onConfirm(count);});}
 dialog._onConfirm=onConfirm;dialog.querySelector('#bci-subdivision-count').value='1';if(typeof dialog.showModal==='function')dialog.showModal();else{var count=clamp(parseInt(global.prompt('Subdivision count (1–64)', '1'),10)||1,1,64);onConfirm(count);}
}
function renderToolFlyout(){
 var flyout=root.querySelector('#active-tool-flyout'),content=root.querySelector('#tool-flyout-content'),title=root.querySelector('#flyout-title');
 if(!flyout||!content)return;
 if(!state.toolFlyoutOpen){flyout.hidden=true;refreshSelectionActions();return;}
 var html='',tool=state.tool,hasFlyout=false,subtitle='';
 function row(label,buttons){html+='<div class="flyout-row"><span class="flyout-label">'+label+'</span><div class="flyout-options">'+buttons+'</div></div>';}
 if(tool==='select'&&!state.nodeEditMode){
  hasFlyout=true;subtitle='Select complete shapes and objects';
  row('SELECT BY',flyoutIconButton('selection-shape','tap','pointer','Tap',state.selectionShape==='tap','Tap selection')+flyoutIconButton('selection-shape','square','square-dashed','Square',state.selectionShape==='square','Rectangular selection')+flyoutIconButton('selection-shape','lasso','lasso','Lasso',state.selectionShape==='lasso','Freeform lasso selection'));
  row('TAP MODE',flyoutIconButton('selection-mode','replace','select','Replace',state.selectionMode==='replace','Replace the current selection')+flyoutIconButton('selection-mode','add','plus','Add',state.selectionMode==='add','Add to the current selection')+flyoutIconButton('selection-mode','subtract','minus','Subtract',state.selectionMode==='subtract','Remove from the current selection'));
  row('TRANSFORM',flyoutIconButton('tool-switch','move','move','Move',(state.tool==='select'?state.selectTransformMode:state.editTransformMode)==='move','Move selected nodes; if none are selected, move the whole shape')+flyoutIconButton('tool-switch','resize','resize','Resize',(state.tool==='select'?state.selectTransformMode:state.editTransformMode)==='resize','Resize selected nodes; otherwise resize the whole shape')+flyoutIconButton('tool-switch','rotate','rotate','Rotate',(state.tool==='select'?state.selectTransformMode:state.editTransformMode)==='rotate','Rotate selected nodes; otherwise rotate the whole shape'));
  if(state.activeLayer==='board')row('BOARD BOOLEAN','<button type="button" class="flyout-button" data-board-boolean="union" data-boolean-layer="board" title="Merge two or more selected Board shapes" aria-label="Merge selected Board shapes" disabled>Merge</button><button type="button" class="flyout-button" data-board-boolean="intersect" data-boolean-layer="board" title="Keep the shared area of two selected Board shapes" aria-label="Intersect selected Board shapes" disabled>Intersect</button><button type="button" class="flyout-button" data-board-boolean="subtract" data-boolean-layer="board" title="Subtract the second selected Board shape from the first" aria-label="Subtract selected Board shapes" disabled>Subtract</button>');
  row('NODE EDITING','<button type="button" class="flyout-button node-edit-launch" data-flyout-action="node-edit-toggle" title="Open the collapsible node editing tools for the selected vector" aria-label="Edit selected vector nodes">Edit nodes and handles</button>');
  html+='<p class="flyout-hint">Tap to select shapes, or drag a Square/Lasso region. Add and Subtract change the current selection. Choose Edit nodes and handles to open the vector subtools.</p>';
 }else if(tool==='edit'||(tool==='select'&&state.nodeEditMode)){
  html+='<details class="node-tools-disclosure" open><summary>NODE EDIT SUBTOOLS</summary><div class="node-tools-disclosure-content">';
  
  hasFlyout=true;subtitle='Select and edit vertices on the active vector';
  row('SELECT BY',flyoutIconButton('selection-shape','tap','pointer','Tap vertex',state.selectionShape==='tap','Tap to select a vertex')+flyoutIconButton('selection-shape','square','square-dashed','Square',state.selectionShape==='square','Select vertices inside a rectangle')+flyoutIconButton('selection-shape','lasso','lasso','Lasso',state.selectionShape==='lasso','Select vertices inside a freeform lasso'));
  row('TAP MODE',flyoutIconButton('selection-mode','replace','select','Replace',state.selectionMode==='replace','Replace the current node selection')+flyoutIconButton('selection-mode','add','plus','Add',state.selectionMode==='add','Add vertices to the current selection')+flyoutIconButton('selection-mode','subtract','minus','Subtract',state.selectionMode==='subtract','Remove vertices from the current selection'));
  row('NODE MODE','<button type="button" class="flyout-button" data-flyout-action="node-edit-exit" title="Return to normal shape selection" aria-label="Exit node editing">Exit to Select</button>');
  row('TRANSFORM',flyoutIconButton('tool-switch','move','move','Move',state.selectTransformMode==='move','Move selected nodes; if none are selected, move the whole shape')+flyoutIconButton('tool-switch','resize','resize','Resize',state.selectTransformMode==='resize','Resize selected nodes; otherwise resize the whole shape')+flyoutIconButton('tool-switch','rotate','rotate','Rotate',state.selectTransformMode==='rotate','Rotate selected nodes; otherwise rotate the whole shape'));
  var activeNodePick=selected(),activeNodeRing=activeNodePick&&((activeNodePick.object.rings&&activeNodePick.object.rings[state.selectedRingIndex])||activeNodePick.object.points)||[],activeNode=state.nodeSelection.length===1?activeNodeRing[state.selectedVertex]:null,editEnabled=state.penSubtool==='edit-handle';
  var selectedBciIndices=state.nodeSelection.filter(function(index){return activeNodeRing[index]&&!nodeUsesBezier(activeNodeRing[index]);}),selectedBciAverage=selectedBciIndices.length?selectedBciIndices.reduce(function(total,index){var point=activeNodeRing[index],value=Number.isFinite(Number(point.cornerPinDistance))?Math.max(0,Number(point.cornerPinDistance)):global.StudioPathCorners.DEFAULT_BCI_DISTANCE*Math.max(.2,Number(point.bciWeight)||1);return total+value;},0)/selectedBciIndices.length:0;
  var selectedBezierIndices=state.nodeSelection.filter(function(index){return activeNodeRing[index]&&nodeUsesBezier(activeNodeRing[index]);});
  if(selectedBezierIndices.length)row('BÉZIER CONTROLS',(activeNode&&nodeUsesBezier(activeNode)?bezierIconButton('angled','spline','Bézier Angled — independent incoming and outgoing tangent handles',(activeNode.bezierMode||'angled')==='angled')+bezierIconButton('symmetric-distance','symmetric-distance','Symmetry Line + Distance — mirrored handles with equal lengths',activeNode.bezierMode==='symmetric-distance')+bezierIconButton('symmetric','symmetric-line','Symmetry Line — mirrored tangent direction with independent handle lengths',activeNode.bezierMode==='symmetric'):'')+flyoutIconButton('node-set','standard','node','Convert to BCI',false,'Convert selected Bézier node(s) to sharp BCI with optional subdivisions',!editEnabled));
  else if(activeNode)row('BCI CONTROLS',['sharp','bevel','curve','inverted'].map(function(mode){var label=mode.charAt(0).toUpperCase()+mode.slice(1),icons={sharp:'node',bevel:'bevel',curve:'spline',inverted:'chamfer'};return '<button type="button" class="flyout-button icon-button'+((activeNode.corner||'sharp')===mode?' active':'')+'" data-node-mode="'+mode+'" '+(!editEnabled?'disabled':'')+' title="'+label+' BCI corner" aria-label="'+label+' BCI corner"><svg class="flyout-icon" aria-hidden="true"><use href="#i-'+icons[mode]+'"></use></svg><span>'+label+'</span></button>';}).join('')+flyoutIconButton('node-set','bezier','spline','Convert to Bézier',false,'Convert selected node(s) to Bézier while retaining BCI source data',!editEnabled));
  else if(!activeNode)row('NODE TYPE','<button type="button" class="flyout-button" disabled>Select a node to show its controls</button>');
  if(selectedBciIndices.length&&state.nodeControlSet==='standard')row('CORNER PIN','<label class="flyout-range-label" for="bci-influence-slider">Manual influence distance <output id="bci-influence-value">'+selectedBciAverage.toFixed(3)+'</output></label><input id="bci-influence-slider" class="flyout-range" type="range" min="0" max="0.12" step="0.001" value="'+clamp(selectedBciAverage,0,.12).toFixed(3)+'" data-bci-influence '+(!editEnabled?'disabled':'')+' aria-label="BCI corner pin influence distance">');
  if(state.nodeControlSet==='standard')row('STANDARD TOOLS',flyoutIconButton('pen-subtool','select-point','pointer','Select point',state.penSubtool==='select-point','Select a vertex; hold then drag to move')+flyoutIconButton('pen-subtool','edit-handle','spline','Edit controls',state.penSubtool==='edit-handle','Enable BCI corner pins and Bézier handle editing')+flyoutIconButton('pen-subtool','add-point','plus','Add point',state.penSubtool==='add-point','Insert a vertex')+flyoutIconButton('pen-subtool','delete-point','minus','Delete point',state.penSubtool==='delete-point','Delete the selected vertex'));
  else row('BÉZIER TOOLS',flyoutIconButton('pen-subtool','edit-handle','spline','Edit handles',state.penSubtool==='edit-handle','Select and edit Bézier tangent handles')+flyoutIconButton('node-control-mode','standard','node','Standard tools',false,'Return to standard node tools without converting the geometry'));
  if(state.selectionMode==='add'&&state.nodeSelection.length)row('FINISH','<button type="button" class="flyout-button confirm-button icon-button" data-flyout-action="confirm-nodes" title="Confirm additive node selection" aria-label="Confirm additive node selection"><svg class="flyout-icon" aria-hidden="true"><use href="#i-check"></use></svg><span>Confirm node selection ('+state.nodeSelection.length+')</span></button>');
  var pick=selected(),ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[];
  
  var nodePick=selected(),nodeRing=nodePick&&((nodePick.object.rings&&nodePick.object.rings[state.selectedRingIndex])||nodePick.object.points)||[],nodePoint=state.nodeSelection.length===1&&nodeRing[state.selectedVertex];

  if(nodePick&&['path','boardShape','holeCutter'].indexOf(nodePick.type)>=0){var reductionTools='<input class="flyout-number" id="node-reduction-tolerance" type="number" min="0.0005" max="0.05" step="0.0005" value="0.003" aria-label="Node reduction tolerance"><button type="button" class="flyout-button" data-object-action="reduce-nodes">Reduce nodes</button>';if(state.nodeSelection.length>1)reductionTools+='<button type="button" class="flyout-button" data-object-action="smooth-nodes">Smooth nodes</button>';row('NODE REFINEMENT',reductionTools);}
  if(state.nodeControlSet==='bezier'&&nodePoint&&nodeUsesBezier(nodePoint)){var bm=nodePoint.bezierMode||'angled';row('BÉZIER MODE',bezierIconButton('angled','spline','Bézier Angled — independent incoming and outgoing tangent handles',bm==='angled')+bezierIconButton('symmetric-distance','symmetric-distance','Symmetry Line + Distance — mirrored handles with equal lengths',bm==='symmetric-distance')+bezierIconButton('symmetric','symmetric-line','Symmetry Line — mirrored tangent direction with independent handle lengths',bm==='symmetric'));}
  html+='</div></details><p class="flyout-hint">BCI and Bézier data are retained together. Convert selected nodes when needed; switching back restores the original BCI definition when it remains compatible.</p><p class="flyout-hint">Tap vertices to build a stacked selection. Add and Subtract operate on individual vertices; Square and Lasso select vertex regions.</p>';
 }else if(['board-pen','board-bezier','board-bevel','board-chamfer','bus'].indexOf(tool)>=0){
  hasFlyout=true;subtitle='Pen editing options';
  row('POINT MODE','<button type="button" class="flyout-button'+(state.penSubtool==='select-point'?' active':'')+'" data-pen-subtool="select-point">Select point</button><button type="button" class="flyout-button'+(state.penSubtool==='edit-handle'?' active':'')+'" data-pen-subtool="edit-handle">Edit handle</button><button type="button" class="flyout-button'+(state.penSubtool==='add-point'?' active':'')+'" data-pen-subtool="add-point">Add point</button><button type="button" class="flyout-button'+(state.penSubtool==='delete-point'?' active':'')+'" data-pen-subtool="delete-point">Delete point</button>');
  html+='<p class="flyout-hint">Drawing tools retain straight-line and editable-vector behaviour. Switch to Node Edit to select multiple vertices.</p>';
 }else if(tool==='hole-cutter'){
  hasFlyout=true;subtitle='Hole Cutter shape';
  row('SHAPE',['square','rectangle','circle','polygon'].map(function(v){var label=v==='circle'?'Circle / ellipse':v.charAt(0).toUpperCase()+v.slice(1);return '<button type="button" class="flyout-button'+(state.holeCutterShape===v?' active':'')+'" data-flyout-action="hole-shape" data-value="'+v+'" aria-pressed="'+(state.holeCutterShape===v)+'">'+label+'</button>';}).join(''));
  row('CONSTRAINT','<label class="flyout-check"><input type="checkbox" data-flyout-action="hole-ratio" '+(state.holeCutterAspectLock||state.holeCutterShape==='square'?'checked':'')+' '+(state.holeCutterShape==='square'?'disabled':'')+'> Lock 1:1 aspect</label>');
 }else if(tool==='board-rect'||tool==='board-circle'){
  hasFlyout=true;subtitle=tool==='board-circle'?'Circle / ellipse tool controls':'Rectangle tool controls';
  row('ASPECT','<label class="flyout-check"><input type="checkbox" data-flyout-action="board-shape-ratio" '+(state.boardShapeAspectLock?'checked':'')+'> Lock 1:1 proportions</label>');
  html+='<p class="flyout-hint">Drag across the document to create the shape. Enable 1:1 to create a square or circle.</p>';
 }else if(tool==='board-polygon'){
  hasFlyout=true;subtitle='Polygon tool controls';
  row('SIDES','<input class="flyout-number" type="number" min="3" max="64" step="1" value="'+state.boardPolygonSides+'" data-flyout-input="polygon-sides" aria-label="Polygon sides">');
  html+='<p class="flyout-hint">Drag to place a polygon. Its side count is editable before drawing.</p>';
 }else if(tool==='cutter'){
  hasFlyout=true;subtitle='Procedural bus cutter';
  row('SHAPE',flyoutButton('cutter-shape','rectangle','Rectangle',state.cutterShape==='rectangle')+flyoutButton('cutter-shape','circle','Ellipse',state.cutterShape==='circle'));
  html+='<p class="flyout-hint">Drag over procedural bus artwork. Hand-drawn buses and board vectors are not affected.</p>';
 }else if(tool==='stamp'){
  hasFlyout=true;subtitle='Line stamp options';
  row('SHAPE',flyoutButton('stamp-shape','ring','Ring',state.stampShape==='ring')+flyoutButton('stamp-shape','square','Square',state.stampShape==='square'));
  row('SIZE','<input class="flyout-range" type="range" min="0.004" max="0.12" step="0.002" value="'+state.stampSize+'" data-flyout-input="stamp-size" aria-label="Stamp size"><output>'+Number(state.stampSize).toFixed(3)+'</output>');
 }else if(tool==='connector'){
  hasFlyout=true;subtitle='Connector placement';
  row('TYPE',flyoutButton('connector-kind','pad','Physical pad',state.terminalKind==='pad')+flyoutButton('connector-kind','terminal','Logical terminal',state.terminalKind==='terminal'));
 }else if(tool==='scatter'){
  hasFlyout=true;subtitle='Scatter placement';
  row('SIZE','<input class="flyout-range" type="range" min="0.001" max="0.03" step="0.001" value="'+state.scatterSize+'" data-flyout-input="scatter-size" aria-label="Scatter point size"><output>'+Number(state.scatterSize).toFixed(3)+'</output>');
 }else if(tool==='pin-hole'||tool==='template-pin'){
  hasFlyout=true;subtitle=tool==='template-pin'?'Template pin placement':'Pin hole placement';
  row('PIN TEMPLATE','<select class="flyout-select" data-flyout-input="pin-template" aria-label="Template pin preset"><option value="standard" '+(state.pinTemplate==='standard'?'selected':'')+'>Standard · 2 / 4 mm</option><option value="fine" '+(state.pinTemplate==='fine'?'selected':'')+'>Fine · 1.5 / 3 mm</option><option value="mounting" '+(state.pinTemplate==='mounting'?'selected':'')+'>Mounting · 3 / 6 mm</option></select>');
  row('SNAP',flyoutButton('pin-snap','on','Snap on',state.screwDefaults.snap)+flyoutButton('pin-snap','off','Snap off',!state.screwDefaults.snap));
  html+='<p class="flyout-hint">Tap to place. Select a pin to move it or edit its own inner and outer diameters.</p>';
 }else if(tool==='hole'){
  hasFlyout=true;subtitle='Hole placement';
  row('RADIUS','<input class="flyout-range" type="range" min="0.002" max="0.1" step="0.002" value="'+state.holeRadius+'" data-flyout-input="hole-radius" aria-label="Hole radius"><output>'+Number(state.holeRadius).toFixed(3)+'</output>');
 }else if(tool==='component'){
  hasFlyout=true;subtitle='Component placement';
  var componentChoices=[['','Choose component…']].concat(componentAssets.map(function(asset){return [asset.id,asset.name||asset.fileName||asset.id];}));
  row('SOURCE','<select class="flyout-select" data-flyout-input="component-asset" aria-label="Gallery component">'+componentChoices.map(function(option){return '<option value="'+option[0]+'" '+(option[0]===componentSelectionId?'selected':'')+'>'+option[1]+'</option>';}).join('')+'</select>');
  html+='<p class="flyout-hint">Choose an item or drag a component from the Gallery onto the board.</p>';
 }else if(tool==='text'||tool==='label'){
  hasFlyout=true;subtitle=tool==='text'?'Component text':'Manual label';
  row('CONTENT','<input class="flyout-text" type="text" value="'+String(state.labelText||'LABEL').replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" data-flyout-input="label-text" aria-label="Text content">');
 }else if(tool==='procedural'){
  hasFlyout=true;subtitle='Procedural bus generator';
  var quickEngines=global.StudioProceduralEngines?global.StudioProceduralEngines.list():[];
  row('ENGINE',quickEngines.map(function(engine){return flyoutButton('engine',engine.id,engine.name,state.proceduralEngine===engine.id);}).join(''));
  html+='<p class="flyout-hint">Changing engines replaces only generated paths. Shared density and seed controls remain in the Inspector.</p>';
 }else if(tool==='move'){
  hasFlyout=true;subtitle='Move selected items';
  row('SELECTION','<span class="flyout-hint">'+(state.multiSelection.length?state.multiSelection.length+' shapes selected':state.nodeSelection.length?state.nodeSelection.length+' vertices selected':'Select one or more shapes or vertices first.')+'</span>');
  row('SNAP',flyoutButton('snap','on','Snap on',state.snap)+flyoutButton('snap','off','Snap off',!state.snap));
 }else{
  hasFlyout=true;subtitle=(tool.charAt(0).toUpperCase()+tool.slice(1))+' tool';
  html+='<p class="flyout-hint">Tool is active for the selected layer. Its detailed settings are available in the Inspector.</p>';
 }
 flyout.hidden=!hasFlyout;
 if(!hasFlyout)return;
 title.innerHTML=subtitle+(tool==='edit'?' <span class="edit-mode-label" aria-live="polite">'+(state.penSubtool==='edit-handle'?'Edit handle':'Edit Node')+'</span>':'');content.innerHTML=html;
 // The active flyout is part of the canvas-zone layout; do not apply the old absolute-position offsets.
 flyout.style.left='auto';flyout.style.right='auto';flyout.style.top='auto';flyout.style.bottom='auto';
 refreshSelectionActions();
}
function refreshLayerTools(){
 var hp=root.querySelector('[data-hole-layer-tools]');if(hp)hp.hidden=state.activeLayer!=='holeCutters';
 root.querySelectorAll('[data-tool-layer]').forEach(function(button){var layer=button.getAttribute('data-tool-layer');button.hidden=layer!=='all'&&layer!==state.activeLayer;});
 root.querySelectorAll('[data-boolean-layer]').forEach(function(button){button.hidden=button.getAttribute('data-boolean-layer')!==state.activeLayer;});
 root.querySelectorAll('[data-divider-layer]').forEach(function(divider){divider.hidden=divider.getAttribute('data-divider-layer')!==state.activeLayer;});
 root.querySelectorAll('[data-tool-group]').forEach(function(group){var buttons=Array.prototype.slice.call(group.querySelectorAll('button'));group.hidden=buttons.length>0&&!buttons.some(function(button){return !button.hidden;});});
 root.querySelectorAll('[data-tool-divider]').forEach(function(divider){var group=root.querySelector('[data-tool-group="'+divider.getAttribute('data-tool-divider')+'"]');divider.hidden=!group||group.hidden;});
 root.querySelectorAll('[data-tool]').forEach(function(button){button.classList.toggle('active',button.getAttribute('data-tool')===state.tool);button.setAttribute('aria-pressed',button.getAttribute('data-tool')===state.tool?'true':'false');});
 renderToolFlyout();refreshSelectionActions();
}
function activateLayer(layer){var current=selected(),keep=false;if(current){var object=current.object,type=current.type;keep=layer==='board'&&type==='boardShape'||layer==='holeCutters'&&(type==='holeCutter'||type==='screwHole')||layer==='holes'&&type==='hole'||layer==='procedural'&&type==='path'&&object.kind==='procedural'||layer==='cutters'&&type==='cutter'||layer==='handdrawn'&&type==='path'&&object.kind==='handdrawn'||layer==='stamps'&&type==='stamp'||layer==='connectors'&&type==='connector'||layer==='scatter'&&type==='scatter'||layer==='componentText'&&(type==='component'||type==='label'&&object.kind==='componentText')||layer==='labels'&&type==='label'&&object.kind!=='componentText';if(!keep)clearSelection();}state.activeLayer=layer;root.querySelectorAll('.layer-row').forEach(function(row){row.classList.toggle('active',row.getAttribute('data-layer')===layer);});setText('#inspector-context',layer);refreshLayerTools();var activeButton=root.querySelector('[data-tool="'+state.tool+'"]');if(!activeButton||activeButton.hidden){var defaults={board:'select',holeCutters:'hole-cutter',holes:'hole',procedural:'procedural',cutters:'cutter',handdrawn:'bus',stamps:'stamp',connectors:'connector',scatter:'scatter',componentText:'component',labels:'label'};setTool(defaults[layer]||'select');}else{renderToolOptions();updateStatus();render();}}
function setPenSubtool(mode){state.penSubtool=mode;setTool('select');state.nodeEditMode=true;renderToolFlyout();root.querySelectorAll('[data-tool="edit"]').forEach(function(button){button.classList.add('active');});refreshLayerTools();renderToolOptions();announce(({ 'select-point':'Select a vector point.','edit-handle':'Drag a selected point or its corner handle.','add-point':'Tap a segment to insert a point.','delete-point':'Tap a point to delete it.'})[mode]||'Pen editing mode active.');}
function setTool(tool){
 if(tool!=='edit'&&tool!=='select'&&tool!=='move'&&tool!=='resize'&&tool!=='rotate'){state.nodeEditMode=false;state.nodeSelection=[];}
 if(['hole-cutter','board-pen','board-bezier','board-bevel','board-chamfer','board-rect','board-circle','board-polygon'].indexOf(tool)>=0&&state.selectedId)clearSelection();
 if(state.tool!==tool)state.toolFlyoutOpen=true;
 if(state.tool===tool){renderToolOptions();refreshLayerTools();render();return;}
 if(state.pen){if(state.pen.points.length>=2){if(state.pen.target==='board')state.pen.closed=true;commitPen();}else cancelPen('Tool changed; unfinished pen stroke discarded.');}
 state.tool=tool;state.edgeTarget=null;state.drawingCutter=null;state.drawingBoardShape=null;state.drawingHoleCutter=null;state.drag=null;refreshLayerTools();
 root.querySelectorAll('[data-tool]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-tool')===tool);});
 var helps={select:'Select any object to inspect it.',move:'Drag an object to reposition it.',resize:'Drag the lower-right transform handle to resize selected vector nodes or shapes.',rotate:'Drag the rotation handle above the selection to rotate selected vector nodes or shapes.',edit:'Node edit is an explicit trigger. Select a closed board shape or hand-drawn bus and drag its nodes.', 'board-pen':'Draw a closed vector outline for the PCB base.', 'board-bezier':'Draw a closed Bézier-based PCB outline.', 'board-bevel':'Draw a closed path with bevel-style joints.', 'board-chamfer':'Draw a closed path with auto-chamfered joints.', 'board-rect':'Drag to create a rectangular PCB base shape.', 'board-circle':'Drag to create a circular or elliptical PCB base shape.', 'board-polygon':'Drag to create a polygon; set its side count in the inspector.', 'hole-cutter':'Drag to create an editable Boolean cutout on the PCB base only.','pin-hole':'Tap to place an editable circular pin hole; select it to move or adjust its diameters.','template-pin':'Tap to place a pin from the selected template; each pin remains independently editable.',edit:'Node Edit mode exposes nodes for board shapes, hole cutters and hand-drawn bus paths. Drag a node to reshape it.',board:'Edit board dimensions and boundary settings.',procedural:'Generate a deterministic procedural bus network.',bus:'Click to plant straight-line corners. Double-click, Enter, or click the first point to finish; Escape discards the stroke.',cutter:'Drag a rectangle or ellipse across procedural buses. The cutter is editable and non-destructive.',stamp:'Click the board to place a reusable stamp.',hole:'Click to place a circular board hole.',component:'Choose a Gallery component, then click the board or drag its gallery card onto the canvas.',connector:'Click to place an independent pad or terminal.',scatter:'Click to place an independent scatter point.',text:'Click to place component text.',label:'Click to place a manual label.'};
 setText('#shelf-help',helps[tool]||'Choose a tool to create or modify board elements.');
 setText('#canvas-tool-label',tool.toUpperCase()+' TOOL');
 renderToolOptions();updateStatus();render();
}
function duplicateSelected(){
 if(state.tool==='edit'){announce('Switch to Select or Move to duplicate complete shapes.');return;}
 if(state.multiSelection.length>1){var collections=objectCollections(),copies=[];state.multiSelection.forEach(function(item){var source=(collections[item.type]||[]).find(function(o){return o.id===item.id;});if(source){var copy=JSON.parse(JSON.stringify(source));copy.id=uid(item.type+'-copy');updateObjectPosition(copy,.025,.025,item.type);(collections[item.type]||[]).push(copy);copies.push({type:item.type,id:copy.id});}});state.multiSelection=copies;setActiveObjectFromMulti();updateSelectionInfo();renderToolFlyout();renderToolOptions();render();announce(copies.length+' objects duplicated.');return;}
 var pick=selected();if(!pick){announce('Select an object first.');return;}
 var copy=JSON.parse(JSON.stringify(pick.object));copy.id=uid(pick.type+'-copy');
 if(pick.type==='path')copy.points=copy.points.map(function(p){return {x:clamp(p.x+.025,0,1),y:clamp(p.y+.025,0,1),corner:p.corner||p.mode||'bevel'};});
 else if(pick.type==='boardShape'||pick.type==='holeCutter'){copy.rings=(copy.rings||[copy.points]).map(function(ring){return ring.map(function(p){return {x:clamp(p.x+.025,0,1),y:clamp(p.y+.025,0,1),corner:p.corner||'sharp'};});});copy.points=copy.rings[0]||[];}
 else if(pick.type==='cutter'){copy.x1=clamp(copy.x1+.025,0,1);copy.x2=clamp(copy.x2+.025,0,1);copy.y1=clamp(copy.y1+.025,0,1);copy.y2=clamp(copy.y2+.025,0,1);}
 else{copy.x=clamp(copy.x+.025,0,1);copy.y=clamp(copy.y+.025,0,1);}
 var map={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels,boardShape:state.boardShapes,holeCutter:state.holeCutters};map[pick.type].push(copy);selectObject(pick.type,copy);announce('Object duplicated.');
}
function deleteSelected(){
 if(state.tool==='edit'&&!state.nodeSelection.length){announce('Select one or more vertices before deleting in Node Edit mode.');return;}
 if(state.nodeSelection.length){var nodePick=selected();if(!nodePick||['path','boardShape','holeCutter'].indexOf(nodePick.type)<0){announce('Select vertices on an editable vector first.');return;}var nodeRing=(nodePick.object.rings&&nodePick.object.rings[state.selectedRingIndex])||nodePick.object.points||[],nodeMinimum=nodePick.object.closed?3:2;if(nodeRing.length-state.nodeSelection.length<nodeMinimum){announce('Deletion would leave too few vertices for this path.');return;}var descending=state.nodeSelection.slice().sort(function(a,b){return b-a;});descending.forEach(function(index){if(index>=0&&index<nodeRing.length)nodeRing.splice(index,1);});if(nodePick.object.rings){nodePick.object.rings[state.selectedRingIndex]=nodeRing;if(state.selectedRingIndex===0)nodePick.object.points=nodeRing;}state.nodeSelection=[];state.selectedVertex=-1;updateSelectionInfo();renderToolFlyout();renderToolOptions();render();announce(descending.length+' vertices deleted.');return;}
 if(state.multiSelection.length>=1){var collections=objectCollections(),selectedByType={};state.multiSelection.forEach(function(item){(selectedByType[item.type]||(selectedByType[item.type]=[])).push(item.id);});Object.keys(selectedByType).forEach(function(type){var key={path:'paths',hole:'holes',component:'components',cutter:'cutters',stamp:'stamps',connector:'connectors',scatter:'scatter',label:'labels',boardShape:'boardShapes',holeCutter:'holeCutters'}[type];if(key)state[key]=state[key].filter(function(object){return selectedByType[type].indexOf(object.id)<0;});});clearSelection();renderToolOptions();updateSelectionInfo();updateStatus();render();announce('Selected objects deleted.');return;}
 var pick=selected();if(!pick){announce('Select an object first.');return;}
 var map={path:state.paths,hole:state.holes,component:state.components,cutter:state.cutters,stamp:state.stamps,connector:state.connectors,scatter:state.scatter,label:state.labels,boardShape:state.boardShapes,holeCutter:state.holeCutters};
 map[pick.type]=map[pick.type].filter(function(o){return o.id!==pick.object.id;});
 state[pick.type==='path'?'paths':pick.type==='hole'?'holes':pick.type==='component'?'components':pick.type==='cutter'?'cutters':pick.type==='stamp'?'stamps':pick.type==='connector'?'connectors':pick.type==='scatter'?'scatter':pick.type==='boardShape'?'boardShapes':pick.type==='holeCutter'?'holeCutters':'labels']=map[pick.type];
 clearSelection();root.querySelector('#selection-info').textContent='Object deleted.';renderToolOptions();updateStatus();render();announce('Selected object deleted.');
}
function addNode(){
 var pick=selected();if(!pick||!(['path','boardShape','holeCutter'].indexOf(pick.type)>=0)||['handdrawn','boardShape','holeCutter'].indexOf(pick.object.kind)<0){announce('Select an editable vector path to add a point.');return;}
 var path=pick.object,pts=(path.rings&&path.rings[state.selectedRingIndex])||path.points;if(pts.length<2)return;var index=-1,insertPoint=null;
 if(state.penSubtool==='add-point'){var target=state.edgeTarget&&state.edgeTarget.objectId===path.id&&state.edgeTarget.ringIndex===state.selectedRingIndex?state.edgeTarget:null;if(target){index=target.segmentIndex;insertPoint={x:target.point.x,y:target.point.y};}else{var best=Infinity,segments=path.closed?pts.length:pts.length-1;for(var i=0;i<segments;i++){var j=(i+1)%pts.length,d=distPointSegment(state.lastPointer,pts[i],pts[j]);if(d<best){best=d;index=i;insertPoint=closestPointOnSegment(state.lastPointer,pts[i],pts[j]);}}if(index<0||best>.04){announce('Tap directly on a vector segment to add a point.');return;}}}
 else if(state.selectedVertex>=0&&state.selectedVertex<pts.length-1)index=state.selectedVertex;
 else if(path.closed&&state.selectedVertex===pts.length-1)index=pts.length-1;
 else{var nearest=Infinity,segmentCount=path.closed?pts.length:pts.length-1;for(var k=0;k<segmentCount;k++){var nextIndex=(k+1)%pts.length,dist=distPointSegment(state.lastPointer,pts[k],pts[nextIndex]);if(dist<nearest){nearest=dist;index=k;}}}
 var next=(index+1)%pts.length,a=pts[index],b=pts[next];if(!insertPoint)insertPoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2};var edgeA={x:a.x,y:a.y},edgeB={x:b.x,y:b.y},edgePoint={x:insertPoint.x,y:insertPoint.y};pts.splice(index+1,0,{x:insertPoint.x,y:insertPoint.y,nodeId:uid('node'),corner:'bevel',controlMode:'bci',bezierMode:'sharp',cornerPinDistance:0,bciWeight:0,cornerInfluence:0,bciMode:'bevel'});if(path.rings&&path.rings.length){path.rings[state.selectedRingIndex]=pts;if(state.selectedRingIndex===0)path.points=pts;}state.nodeSelection=[];
 selectObject(pick.type,path,index+1,state.selectedRingIndex);state.edgeTarget={objectId:path.id,type:pick.type,ringIndex:state.selectedRingIndex,segmentIndex:index,a:edgeA,b:edgeB,point:edgePoint,inserted:true};announce('Path point added. The target edge remains highlighted around the new node.');
}
function removeNode(){
 var pick=selected();if(!pick||['path','boardShape','holeCutter'].indexOf(pick.type)<0||state.selectedVertex<0){announce('Select a vector corner first.');return;}
 var path=pick.object,activePoints=(path.rings&&path.rings[state.selectedRingIndex])||path.points,minimum=path.closed?3:2;if(activePoints.length<=minimum){announce(path.closed?'A closed shape must keep at least three points.':'An open path must keep at least two points.');return;}
 activePoints.splice(state.selectedVertex,1);if(path.rings&&path.rings.length){path.rings[state.selectedRingIndex]=activePoints;if(state.selectedRingIndex===0)path.points=activePoints;}state.nodeSelection=[];selectObject(pick.type,path,-1,state.selectedRingIndex);announce('Path point removed.');
}
function applyBoardBoolean(operation){
 var expected=state.activeLayer==='holeCutters'?'holeCutter':state.activeLayer==='board'?'boardShape':null;
 var valid=expected&&state.multiSelection.length>=2&&((expected==='boardShape'&&operation==='union')||state.multiSelection.length===2)&&state.multiSelection.every(function(item){return item.type===expected;});
 if(!valid){announce(operation==='union'?'Select two or more shapes in the active Board layer to merge.':'Select exactly two compatible shapes for this Boolean operation.');return;}
 var collection=expected==='boardShape'?state.boardShapes:state.holeCutters;
 var ids=state.multiSelection.map(function(item){return item.id;}),sources=ids.map(function(id){return collection.find(function(shape){return shape.id===id;});});
 if(sources.some(function(shape){return !shape;})){announce('One of the selected shapes is no longer available.');return;}
 if(expected==='boardShape'&&sources.some(function(shape){return (shape.polarity==='negative')!==(sources[0].polarity==='negative');})){announce('Boolean selection needs matching additive or subtractive Board shapes. Change polarity or select shapes with the same contribution first.');return;}
 try{
  var rings=global.StudioVectorGeometry.combine(sources,operation);
  if(!rings||!rings.length){announce('The Boolean result is empty; source shapes were preserved.');return;}
  var merged={id:uid(expected==='boardShape'?'board-shape':'hole-cutter'),kind:expected,type:'boolean',name:'Boolean '+operation,closed:true,points:rings[0],rings:rings,polarity:expected==='boardShape'?(sources[0].polarity||'positive'):undefined,booleanOperation:operation,booleanSourceIds:ids.slice()};
  var removed=Object.create(null);ids.forEach(function(id){removed[id]=true;});
  if(expected==='boardShape')state.boardShapes=collection.filter(function(shape){return !removed[shape.id];}).concat([merged]);
  else state.holeCutters=collection.filter(function(shape){return !removed[shape.id];}).concat([merged]);
  state.multiSelection=[];selectObject(expected,merged,-1);updateSelectionInfo();renderToolFlyout();announce('Boolean '+operation+' baked from '+sources.length+' source shapes into editable '+(expected==='boardShape'?'Board':'Hole Cutter')+' geometry.');
 }catch(error){announce('Boolean operation failed; source shapes were preserved: '+error.message);}
}
function action(name){
 if(name==='new'){state.navigationMode='edit';state.history=[];state.historyIndex=-1;if(state.pen)cancelPen('Unfinished pen stroke discarded.');state.backgroundTextureData=null;state.baseTextureData=null;state.backgroundTextureImage=null;state.baseTextureImage=null;state.name='Untitled circuit study';state.projectId=null;state.paths=[];state.holes=[];state.components=[];state.cutters=[];state.stamps=[];state.connectors=[];state.scatter=[];state.labels=[];state.boardShapes=[];state.holeCutters=[];state.drawingBoardShape=null;state.drawingHoleCutter=null;state.boardShapes=[];state.holeCutters=[];state.drawingBoardShape=null;state.drawingHoleCutter=null;state.mode='physical';state.width=160;state.height=100;state.padding=6;state.shrinkPaths=false;cropMaskCacheKey='';state.seed=48271;state.count=12;state.proceduralEngine='blue-noise';state.proceduralSettings={density:50,spacing:.085,branching:35,companions:1,irregularity:48,edgeWeightRandomization:false,edgeWeightStrength:.35,strokeWeight:'standard',strokeVariation:false,startPad:'off',endPad:'off',padRandomize:false,padProbability:.75,padStyleSet:['outline-circle','filled-circle','square']};state.zoom=1;state.panX=0;state.panY=0;clearSelection();buildPattern();reflectControls();loadProjectList();pushHistory();return;}
 if(name==='save'){saveProject();return;}if(name==='export'){exportPng();return;}if(name==='shrink-paths'){withHistory(function(){setPathShrinkEnabled(!state.shrinkPaths);});return;}
 if(name==='regenerate'){withHistory(function(){state.seed=parseInt(root.querySelector('#generator-seed').value,10)||1;buildPattern();});return;}
 if(name==='grid'){state.grid=!state.grid;root.querySelector('[data-action="grid"]').classList.toggle('active',state.grid);render();return;}
 if(name==='settings'){root.querySelector('#ui-settings-dialog').hidden=false;syncUISettingsFields();return;}
 if(name==='zoom-in'||name==='zoom-out'){state.zoom=clamp(state.zoom+(name==='zoom-in'?.1:-.1),.25,4);updateStatus();render();return;}
 if(name==='layers'){var lp=root.querySelector('#layer-panel');if(global.matchMedia&&global.matchMedia('(max-width:820px)').matches)lp.classList.toggle('open');return;}if(name==='inspector'){var ip=root.querySelector('#inspector-panel');if(global.matchMedia&&global.matchMedia('(max-width:820px)').matches)ip.classList.toggle('open');return;}
 if(name==='duplicate'){withHistory(duplicateSelected);return;}if(name==='delete'){withHistory(deleteSelected);return;}if(name==='undo'){applyHistory('undo');return;}if(name==='redo'){applyHistory('redo');return;}
}
root.addEventListener('click',function(e){
 if(e.target.closest('[data-settings-close]')){root.querySelector('#ui-settings-dialog').hidden=true;return;}
 if(e.target.closest('[data-settings-reset]')){state.uiSettings={uiScale:1,buttonScale:1,textScale:1,borderWeight:1,doubleTapNodeMode:false,nodeMoveDelayMs:300,bciCornerAngleLimit:100,bciCornerPinStartPx:50,edgeAutoDeselectMs:4000,rulerUnit:'mm'};applyUISettings();persistUISettings();syncUISettingsFields();return;}
 var settingsOpen=e.target.closest('[data-action="settings"]');if(settingsOpen){root.querySelector('#ui-settings-dialog').hidden=false;syncUISettingsFields();return;}
 var panelHeading=e.target.closest('.panel-heading');if(panelHeading){var panel=panelHeading.closest('.side-panel');if(panel){panel.classList.toggle('collapsed');panelHeading.setAttribute('aria-expanded',String(!panel.classList.contains('collapsed')));var grid=root.querySelector('.editor-grid');grid.classList.toggle('left-collapsed',root.querySelector('#layer-panel').classList.contains('collapsed'));grid.classList.toggle('right-collapsed',root.querySelector('#inspector-panel').classList.contains('collapsed'));render();}return;}
 var navButton=e.target.closest('[data-nav-mode]');if(navButton){var requested=navButton.getAttribute('data-nav-mode');setNavigationMode(state.navigationMode===requested?'edit':requested);return;}
 var flyoutAction=e.target.closest('[data-flyout-action]');
 if(flyoutAction){
  var fa=flyoutAction.getAttribute('data-flyout-action'),value=flyoutAction.getAttribute('data-value');
  if(fa==='node-edit-exit'){
   state.nodeEditMode=false;state.nodeSelection=[];state.selectedVertex=-1;state.penSubtool='select-point';state.nodeControlSet='standard';state.selectTransformMode=null;state.editTransformMode=null;state.selectionShape='tap';state.selectionMode='replace';state.toolFlyoutOpen=true;setTool('select');refreshLayerTools();renderToolOptions();render();announce('Node editing closed. Shape selection is active.');return;
  }
  if(fa==='node-control-mode'){
   state.nodeControlSet=value==='bezier'?'bezier':'standard';state.penSubtool=state.nodeControlSet==='bezier'?'edit-handle':'select-point';renderToolFlyout();renderToolOptions();render();announce(state.nodeControlSet==='bezier'?'Bézier node tools active.':'Standard BCI and point tools active.');return;
  }
  if(fa==='node-edit-toggle'){
   var currentPick=selected();
   if(!currentPick||['path','boardShape','holeCutter'].indexOf(currentPick.type)<0){announce('Select a Board shape or vector path first, then choose Edit nodes and handles.');return;}
   state.nodeEditMode=!state.nodeEditMode;
   if(state.nodeEditMode){state.penSubtool='select-point';state.nodeSelection=[];state.selectedVertex=-1;state.selectionShape='tap';state.selectionMode='replace';state.toolFlyoutOpen=true;}
   else{state.nodeSelection=[];state.selectedVertex=-1;state.penSubtool='select-point';}
   refreshLayerTools();renderToolOptions();render();announce(state.nodeEditMode?'Node editing enabled. Select a point to expose its BCI or Bézier controls.':'Node editing closed; shape selection is active.');return;
  }
  if(fa==='node-set'){
 var pick=selected(),ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[],indices=state.nodeSelection.slice();
 if(!pick||!indices.length){state.nodeControlSet=value;renderToolFlyout();return;}
 if(value==='standard'&&indices.some(function(index){return ring[index]&&nodeUsesBezier(ring[index]);})){requestBciSubdivisionCount(function(subdivisions){var result=global.StudioPathCorners.convertBezierNodesToBci(ring,indices.filter(function(index){return ring[index]&&nodeUsesBezier(ring[index]);}),subdivisions,pick.object.closed!==false);if(!result.converted){announce('Bézier conversion could not be completed.');return;}withHistory(function(){ring.splice.apply(ring,[0,ring.length].concat(result.points));if(pick.object.rings){pick.object.rings[state.selectedRingIndex]=ring;if(state.selectedRingIndex===0)pick.object.points=ring;}else pick.object.points=ring;state.nodeSelection=indices.map(function(index){return result.indexMap[index];}).filter(Number.isInteger);state.nodeSelection=Array.from(new Set(state.nodeSelection)).sort(function(a,b){return a-b;});state.selectedVertex=state.nodeSelection.length?state.nodeSelection[state.nodeSelection.length-1]:-1;state.nodeControlSet='standard';});renderToolFlyout();renderToolOptions();render();announce('Converted Bézier nodes to sharp BCI nodes using '+subdivisions+' subdivision(s); '+result.inserted+' intermediate node(s) added.');});return;}
 var failed=false;withHistory(function(){if(value==='bezier'){var originalNodes=ring.map(function(point,index){var copy=cloneVectorNode(point);copy.__conversionSourceIndex=index;return copy;}),orderedIndices=indices.filter(function(index){return Number.isInteger(index)&&ring[index];}).sort(function(a,b){return a-b;}),mappedSelection=[],insertedBefore=0,selectedSet=Object.create(null);orderedIndices.forEach(function(index){selectedSet[index]=true;});orderedIndices.forEach(function(originalIndex){var currentIndex=originalIndex+insertedBefore,node=ring[currentIndex];if(!node){failed=true;return;}if(nodeUsesBezier(node)){mappedSelection.push(currentIndex);return;}var converted=global.StudioPathCorners.convertCornerToBezier(ring,currentIndex,'angled',pick.object.closed!==false);if(!converted.converted){failed=true;return;}var convertedIndices=converted.split?[currentIndex,currentIndex+1]:[currentIndex];convertedIndices.forEach(function(convertedIndex){var convertedNode=ring[convertedIndex];if(convertedNode){convertedNode.controlMode='bezier';convertedNode.bezierMode='angled';convertedNode.handleIn={x:convertedNode.x,y:convertedNode.y};convertedNode.handleOut={x:convertedNode.x,y:convertedNode.y};mappedSelection.push(convertedIndex);}});if(converted.split)insertedBefore++;});ring.forEach(function(point){var sourceIndex=point.__conversionSourceIndex;if(Number.isInteger(sourceIndex)&&!selectedSet[sourceIndex]){var original=originalNodes[sourceIndex];Object.keys(point).forEach(function(key){delete point[key];});Object.assign(point,original);}delete point.__conversionSourceIndex;});state.nodeSelection=Array.from(new Set(mappedSelection)).sort(function(a,b){return a-b;});}else{indices.forEach(function(index){if(ring[index])ring[index].controlMode='bci';});}if(pick.object.rings){pick.object.rings[state.selectedRingIndex]=ring;if(state.selectedRingIndex===0)pick.object.points=ring;}else pick.object.points=ring;state.nodeSelection=Array.from(new Set(state.nodeSelection)).sort(function(a,b){return a-b;});state.selectedVertex=state.nodeSelection.length?state.nodeSelection[state.nodeSelection.length-1]:-1;state.nodeControlSet=failed?'bezier':(value==='bezier'?'bezier':'standard');});renderToolFlyout();renderToolOptions();render();announce(value==='bezier'?'Bézier controls active for the selected node(s); BCI data is retained.':'BCI controls active. Bézier handles were discarded or subdivided as requested.');}
  else if(fa==='tool-switch'){if(['move','resize','rotate'].indexOf(value)>=0){if(state.tool==='select')state.selectTransformMode=state.selectTransformMode===value?null:value;else if(state.tool==='edit')state.editTransformMode=state.editTransformMode===value?null:value;state.selectionShape='tap';state.selectionMode='replace';renderToolFlyout();renderToolOptions();render();announce(state.selectTransformMode||state.editTransformMode?value.charAt(0).toUpperCase()+value.slice(1)+' transform mode active.':'Transform mode cleared; normal selection active.');return;}}
  else if(fa==='pen-subtool'){setPenSubtool(value);return;}
  else if(fa==='selection-mode'){state.selectionMode=value;state.nodeSelectionConfirmed=false;updateSelectionInfo();renderToolFlyout();announce(value==='add'?'Tap individual shapes or vertices to add them to the selection.':value==='subtract'?'Tap selected shapes or vertices to remove them.':'Tap to replace the current selection.');}
  else if(fa==='selection-shape'){state.selectionShape=value;state.selectionArmed=false;renderToolFlyout();announce(value==='tap'?'Tap selection active.':value.toUpperCase()+' selection active. Drag to select.');}
  else if(fa==='confirm-nodes'){state.nodeSelectionConfirmed=true;state.selectionMode='replace';renderToolFlyout();updateSelectionInfo();announce(state.nodeSelection.length+' vertices confirmed.');}
  else if(fa==='hole-shape'){state.holeCutterShape=value;if(value==='square')state.holeCutterAspectLock=true;renderToolFlyout();renderToolOptions();}
  else if(fa==='cutter-shape'){state.cutterShape=value;renderToolFlyout();renderToolOptions();}
  else if(fa==='stamp-shape'){state.stampShape=value;renderToolFlyout();renderToolOptions();}
  else if(fa==='connector-kind'){state.terminalKind=value;renderToolFlyout();renderToolOptions();}
  else if(fa==='engine'){withHistory(function(){state.proceduralEngine=value;buildPattern();});renderToolFlyout();renderToolOptions();}
  else if(fa==='snap'){state.snap=value==='on';reflectControls();renderToolFlyout();}else if(fa==='pin-snap'){state.screwDefaults.snap=value==='on';renderToolFlyout();render();}
  else if(fa==='board-shape-ratio'){var shapeRatio=flyoutAction.matches('input')?flyoutAction:flyoutAction.querySelector('input');state.boardShapeAspectLock=!!(shapeRatio&&shapeRatio.checked);}
  else if(fa==='hole-ratio'){var ratio=flyoutAction.matches('input')?flyoutAction:flyoutAction.querySelector('input');state.holeCutterAspectLock=!!(ratio&&ratio.checked);}
  return;
 }
 var penSubtool=e.target.closest('[data-pen-subtool]');if(penSubtool){setPenSubtool(penSubtool.getAttribute('data-pen-subtool'));return;}
 var tool=e.target.closest('[data-tool]');if(tool){var chosenTool=tool.getAttribute('data-tool');if(state.navigationMode!=='edit')setNavigationMode('edit',true);var flyout=root.querySelector('#active-tool-flyout');if(chosenTool==='edit')state.nodeEditMode=true;if(chosenTool===state.tool&&flyout){if(chosenTool==='edit')announce('Node Edit enabled. Tap a visible node to select it.');state.toolFlyoutOpen=flyout.hidden;renderToolFlyout();renderToolOptions();return;}state.toolFlyoutOpen=true;if(chosenTool==='edit'){state.nodeEditMode=true;announce('Node Edit enabled. Tap a visible node to select it.');}else if(chosenTool!=='edit')state.nodeEditMode=false;setTool(chosenTool);return;}
 var mode=e.target.closest('[data-mode]');if(mode){switchMode(mode.getAttribute('data-mode'));return;}
 var booleanAction=e.target.closest('[data-board-boolean]');if(booleanAction){withHistory(function(){applyBoardBoolean(booleanAction.getAttribute('data-board-boolean'));});return;}
 var screwAction=e.target.closest('[data-screw-action]');if(screwAction){var op=screwAction.getAttribute('data-screw-action');withHistory(function(){var b=boardProjectionBounds(),px=(Number(state.padding)||0)/2/state.width,py=(Number(state.padding)||0)/2/state.height;function add(x,y,kind){var d=state.screwDefaults;state.screwHoles.push({id:uid('screw'),name:kind||'Screw hole',x:x,y:y,innerDiameter:d.inner,outerDiameter:d.outer,snap:d.snap,kind:'screw'});}if(op==='add')add((b.minX+b.maxX)/2,(b.minY+b.maxY)/2);else if(op==='corners'||op==='sides'){var pts=op==='corners'?[{x:b.minX+px,y:b.minY+py},{x:b.maxX-px,y:b.minY+py},{x:b.minX+px,y:b.maxY-py},{x:b.maxX-px,y:b.maxY-py}]:[{x:(b.minX+b.maxX)/2,y:b.minY+py},{x:(b.minX+b.maxX)/2,y:b.maxY-py},{x:b.minX+px,y:(b.minY+b.maxY)/2},{x:b.maxX-px,y:(b.minY+b.maxY)/2}];pts.forEach(function(p){add(p.x,p.y,'Corner screw');});}else if(op==='nodes'){var candidates=[];state.boardShapes.forEach(function(s){(s.rings||[s.points||[]]).forEach(function(r){r.forEach(function(p,i){if(nodeUsesBezier(p))return;var a=r[(i+r.length-1)%r.length],n=r[(i+1)%r.length];if(!a||!n)return;var clearance=Math.min(Math.hypot((p.x-a.x)*state.width,(p.y-a.y)*state.height),Math.hypot((p.x-n.x)*state.width,(p.y-n.y)*state.height));if(clearance>=Math.max(5,state.screwDefaults.outer*2))candidates.push({x:p.x,y:p.y,clearance:clearance});});});});candidates.sort(function(a,b){return b.clearance-a.clearance;});var placed=[];candidates.forEach(function(p){if(placed.length>=(state.screwDefaults.nodeCount>0?state.screwDefaults.nodeCount:candidates.length))return;if(placed.every(function(q){return Math.hypot((p.x-q.x)*state.width,(p.y-q.y)*state.height)>=state.screwDefaults.outer*2;}))placed.push(p);});placed.forEach(function(p){add(p.x,p.y,'Node corner screw');});var countInput=root.querySelector('#node-screw-count');if(countInput&&state.screwDefaults.nodeCount===0)countInput.value=String(candidates.length);announce('Eligible free nodes: '+candidates.length+' · placed: '+placed.length);}});renderToolOptions();render();return;}
 var act=e.target.closest('[data-action]');if(act){action(act.getAttribute('data-action'));return;}
 var outlineToggle=e.target.closest('.layer-outline-toggle');if(outlineToggle){e.stopPropagation();var outlineLayer=outlineToggle.closest('.layer-row').getAttribute('data-layer');if(outlineLayer==='board'){state.boardOutlinesHidden=!state.boardOutlinesHidden;outlineToggle.classList.toggle('off',state.boardOutlinesHidden);}else{state.screwOutlinesHidden=!state.screwOutlinesHidden;outlineToggle.classList.toggle('off',state.screwOutlinesHidden);}render();return;}
 var eye=e.target.closest('.layer-eye');if(eye){e.stopPropagation();var row=eye.closest('.layer-row'),key=row.getAttribute('data-layer');state.layers[key]=!state.layers[key];eye.classList.toggle('off',!state.layers[key]);eye.textContent=state.layers[key]?'◉':'○';render();return;}
 var layer=e.target.closest('.layer-row');if(layer){setNavigationMode('edit',true);activateLayer(layer.getAttribute('data-layer'));return;}
 var bezierModeButton=e.target.closest('[data-bezier-mode]');if(bezierModeButton){var bp=selected(),br=bp&&((bp.object.rings&&bp.object.rings[state.selectedRingIndex])||bp.object.points)||[],bi=state.selectedVertex;if(bp&&br[bi]){var mode=bezierModeButton.getAttribute('data-bezier-mode');if(mode==='sharp'){announce('Bézier Sharp is the inactive default. Choose an active Bézier mode to convert this node.');return;}var result;withHistory(function(){result=global.StudioPathCorners.convertCornerToBezier(br,bi,mode,bp.object.closed!==false);if(result.converted){(result.nodes||[]).forEach(function(node){node.controlMode='bezier';if(!node.nodeId)node.nodeId=uid('node');});state.nodeSelection=result.split?[result.index,result.secondIndex]:[result.index];state.selectedVertex=result.index;state.nodeControlSet='bezier';}if(bp.object.rings){bp.object.rings[state.selectedRingIndex]=br;if(state.selectedRingIndex===0)bp.object.points=br;}else bp.object.points=br;});renderToolFlyout();renderToolOptions();render();announce(result&&result.split?'BCI corner converted into two independent Bézier BCI nodes.':'Bézier node converted without splitting the anchor.');}return;}
 var nodeMode=e.target.closest('[data-node-mode]');if(nodeMode){withHistory(function(){var pick=selected();if(pick&&['path','boardShape','holeCutter'].indexOf(pick.type)>=0&&state.nodeSelection.length===1){var activeRing=(pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points,editable=Object.assign({},pick.object,{points:activeRing});if(cornerEligible(editable,state.selectedVertex)){var chosenCorner=nodeMode.getAttribute('data-node-mode'),chosenPoint=activeRing[state.selectedVertex];chosenPoint.corner=chosenCorner;chosenPoint.bciMode=chosenCorner;if(chosenCorner==='bevel'){chosenPoint.controlMode='bci';chosenPoint.cornerPinDistance=0;chosenPoint.bciWeight=0;chosenPoint.bciMode='bevel';}if(pick.object.rings)pick.object.rings[state.selectedRingIndex]=activeRing;if(state.selectedRingIndex===0)pick.object.points=activeRing;state.nodeMode=activeRing[state.selectedVertex].corner;renderToolOptions();renderToolFlyout();render();announce('Corner mode: '+state.nodeMode);}}});return;}
 var cornerMode=e.target.closest('[data-corner-mode]');if(cornerMode){var selectedPath=selected();if(selectedPath&&['path','boardShape','holeCutter'].indexOf(selectedPath.type)>=0&&cornerEligible(Object.assign({},selectedPath.object,{points:(selectedPath.object.rings&&selectedPath.object.rings[state.selectedRingIndex])||selectedPath.object.points}),state.selectedVertex)){var ring=(selectedPath.object.rings&&selectedPath.object.rings[state.selectedRingIndex])||selectedPath.object.points;ring[state.selectedVertex].corner=cornerMode.getAttribute('data-corner-mode');if(selectedPath.object.rings)selectedPath.object.rings[state.selectedRingIndex]=ring;if(state.selectedRingIndex===0)selectedPath.object.points=ring;state.nodeMode=ring[state.selectedVertex].corner;renderToolOptions();render();announce('Corner mode: '+state.nodeMode);}return;}
 var objAction=e.target.closest('[data-object-action]');if(objAction){var objectAction=objAction.getAttribute('data-object-action');if(objectAction==='add-node')withHistory(addNode);if(objectAction==='remove-node')withHistory(removeNode);if(objectAction==='reduce-nodes'){var selectedVector=selected();if(selectedVector&&global.StudioNodeReduction){withHistory(function(){var tolerance=clamp(Number(root.querySelector('#node-reduction-tolerance').value)||.003,.0005,.05),reduction=global.StudioNodeReduction.reduceShape(selectedVector.object,tolerance);announce('Node reduction: '+reduction.before+' → '+reduction.after+' nodes.');});renderToolOptions();render();}}if(objectAction==='smooth-nodes'){var smoothPick=selected();if(smoothPick&&state.nodeSelection.length>1){withHistory(function(){var rings=smoothPick.object.rings||[smoothPick.object.points],smoothRing=rings[state.selectedRingIndex]||[],indices=state.nodeSelection.slice().sort(function(a,b){return a-b;}),closed=smoothPick.object.closed!==false,sourceRing=smoothRing.map(cloneVectorNode),snapshots=indices.map(function(i){return {i:i,data:snapshotNodeGeometry(smoothRing[i]),point:smoothRing[i]};});snapshots.forEach(function(item){var i=item.i,point=item.point,prev=sourceRing[i-1>=0?i-1:(closed?sourceRing.length-1:i)],next=sourceRing[i+1<sourceRing.length?i+1:(closed?0:i)];if(!prev||!next)return;var target={x:(prev.x+next.x)*.5,y:(prev.y+next.y)*.5},old={x:point.x,y:point.y},blend=.22;point.x=clamp(old.x+(target.x-old.x)*blend,0,1);point.y=clamp(old.y+(target.y-old.y)*blend,0,1);if(nodeUsesBezier(point)){var dx=(next.x-prev.x)/6,dy=(next.y-prev.y)/6,handleLengthIn=point.handleIn?Math.hypot(point.x-point.handleIn.x,point.y-point.handleIn.y):Math.hypot(dx,dy),handleLengthOut=point.handleOut?Math.hypot(point.handleOut.x-point.x,point.handleOut.y-point.y):Math.hypot(dx,dy),len=Math.hypot(dx,dy)||1;point.handleIn={x:point.x-dx/len*handleLengthIn,y:point.y-dy/len*handleLengthIn};point.handleOut={x:point.x+dx/len*handleLengthOut,y:point.y+dy/len*handleLengthOut};}else{var maxPin=Math.max(.002,Math.min(Math.hypot(point.x-prev.x,point.y-prev.y),Math.hypot(next.x-point.x,next.y-point.y))*.45);point.cornerPinDistance=clamp(Number(point.cornerPinDistance)||.012,.002,maxPin);point.bciWeight=point.cornerPinDistance/global.StudioPathCorners.DEFAULT_BCI_DISTANCE;}});if(smoothPick.object.rings){smoothPick.object.rings[state.selectedRingIndex]=smoothRing;if(state.selectedRingIndex===0)smoothPick.object.points=smoothRing;}else smoothPick.object.points=smoothRing;if(vectorSelfIntersectionCount(smoothPick.object)>0){snapshots.forEach(function(item){restoreNodeGeometry(item.point,item.data);});announce('Smoothing was reverted because it would create a self-intersection.');}else announce('Smoothed '+indices.length+' selected nodes while preserving their BCI or Bézier control mode.');});renderToolFlyout();renderToolOptions();render();}}
 if(objectAction==='create-bezier-handles'){var vectorPick=selected();if(vectorPick){withHistory(function(){var rings=vectorPick.object.rings||[vectorPick.object.points];rings.forEach(function(ring){ring.forEach(function(point,index){var prev=vectorPick.object.closed===false?(ring[index-1]||point):ring[(index-1+ring.length)%ring.length],next=vectorPick.object.closed===false?(ring[index+1]||point):ring[(index+1)%ring.length],factor=vectorPick.object.closed===false?1/6:1/6,dx=(next.x-prev.x)*factor,dy=(next.y-prev.y)*factor;point.handleIn={x:point.x-dx,y:point.y-dy};point.handleOut={x:point.x+dx,y:point.y+dy};});});if(vectorPick.object.rings)vectorPick.object.rings=rings;vectorPick.object.points=rings[0]||[];});renderToolOptions();render();announce('Editable Bézier handles added. Drag the blue handles independently from the sharp-corner influence handle.');}}return;}
 var toolAction=e.target.closest('[data-tool-action]');if(toolAction){var t=toolAction.getAttribute('data-tool-action');if(t==='generate'){withHistory(buildPattern);}if(t==='clear-procedural'){withHistory(function(){state.paths=state.paths.filter(function(p){return p.kind!=='procedural';});clearSelection();updateStatus();render();});announce('Procedural bus layer cleared.');}return;}
 var tab=e.target.closest('[data-tab]');if(tab){root.querySelectorAll('[data-tab]').forEach(function(x){x.classList.toggle('active',x===tab);});root.querySelectorAll('[data-pane]').forEach(function(p){p.hidden=p.getAttribute('data-pane')!==tab.getAttribute('data-tab');});}
},{signal:aborter.signal});
root.addEventListener('focusin',function(e){var el=e.target;if(el&&/INPUT|SELECT|TEXTAREA/.test(el.tagName)&&el.type!=='file')beginHistory();},{signal:aborter.signal});
root.addEventListener('input',function(e){
 var el=e.target;if(el&&el.hasAttribute&&el.hasAttribute('data-bci-influence')){var influenceValue=clamp(Number(el.value)||0,0,.12),pick=selected(),ring=pick&&((pick.object.rings&&pick.object.rings[state.selectedRingIndex])||pick.object.points)||[],indices=state.nodeSelection.filter(function(index){return ring[index]&&!nodeUsesBezier(ring[index]);});indices.forEach(function(index){ring[index].cornerPinDistance=influenceValue;ring[index].bciWeight=influenceValue/global.StudioPathCorners.DEFAULT_BCI_DISTANCE;ring[index].cornerInfluence=ring[index].bciWeight;});if(pick&&pick.object.rings){pick.object.rings[state.selectedRingIndex]=ring;if(state.selectedRingIndex===0)pick.object.points=ring;}else if(pick)pick.object.points=ring;var output=root.querySelector('#bci-influence-value');if(output)output.textContent=influenceValue.toFixed(3);render();return;}if(el&&el.id==='settings-ruler-unit'){state.uiSettings.rulerUnit=['um','mm','cm','m'].indexOf(el.value)>=0?el.value:'mm';persistUISettings();render();announce('Ruler unit set to '+rulerUnitInfo().label+'.');return;}if(el&&el.id==='settings-ruler-toggle'){state.ruler=el.checked;syncUISettingsFields();render();announce(state.ruler?'Measurement rulers enabled.':'Measurement rulers hidden.');return;}if(el&&el.id==='gesture-double-tap-node-mode'){state.uiSettings.doubleTapNodeMode=el.checked;persistUISettings();if(!el.checked)state.nodeDoubleTapCandidate=null;announce(el.checked?'Double-tap Standard/Bézier switching enabled.':'Double-tap switching disabled; use the node controls.');return;}if(el&&el.id==='node-move-delay'){state.uiSettings.nodeMoveDelayMs=clamp(parseInt(el.value,10)||300,150,700);persistUISettings();var delayOut=root.querySelector('#node-move-delay-value');if(delayOut)delayOut.textContent=state.uiSettings.nodeMoveDelayMs+' ms';return;}if(el&&el.id==='bci-corner-angle-limit'){state.uiSettings.bciCornerAngleLimit=clamp(parseInt(el.value,10)||100,1,179);persistUISettings();var angleOut=root.querySelector('#bci-corner-angle-limit-value');if(angleOut)angleOut.textContent=state.uiSettings.bciCornerAngleLimit+'°';render();return;}if(el&&el.id==='edge-auto-deselect'){var edgeMs=parseDurationMs(el.value);if(edgeMs===null){el.setAttribute('aria-invalid','true');return;}el.removeAttribute('aria-invalid');state.uiSettings.edgeAutoDeselectMs=clamp(edgeMs,0,600000);persistUISettings();var edgeOut=root.querySelector('#edge-auto-deselect-value');if(edgeOut)edgeOut.textContent=formatDurationMs(edgeMs);scheduleEdgeAutoDeselect();return;}if(el&&el.id==='bci-pin-start-distance'){state.uiSettings.bciCornerPinStartPx=clamp(Number(el.value)||50,1,300);persistUISettings();var pinOut=root.querySelector('#bci-pin-start-distance-value');if(pinOut)pinOut.textContent=state.uiSettings.bciCornerPinStartPx+' px';render();return;}if(el&&el.hasAttribute('data-ui-setting')){var key=el.getAttribute('data-ui-setting'),value=Number(el.value);state.uiSettings[key]=value;applyUISettings();persistUISettings();var out=root.querySelector('[data-ui-output="'+key+'"]');if(out)out.textContent=value.toFixed(2)+'×';return;}
 var flyoutField=el.getAttribute&&el.getAttribute('data-flyout-input');if(flyoutField==='pin-template'){state.pinTemplate=el.value;renderToolFlyout();return;}if(flyoutField==='component-asset'){componentSelectionId=el.value;return;}if(flyoutField){var parsed=Number(el.value);if(flyoutField==='polygon-sides')state.boardPolygonSides=clamp(parseInt(el.value,10)||6,3,64);else if(flyoutField==='stamp-size'&&Number.isFinite(parsed))state.stampSize=clamp(parsed,.004,.12);else if(flyoutField==='scatter-size'&&Number.isFinite(parsed))state.scatterSize=clamp(parsed,.001,.03);else if(flyoutField==='hole-radius'&&Number.isFinite(parsed))state.holeRadius=clamp(parsed,.002,.1);else if(flyoutField==='label-text')state.labelText=el.value;var output=el.closest('.flyout-row')&&el.closest('.flyout-row').querySelector('output');if(output)output.textContent=flyoutField==='label-text'?el.value:Number(el.value).toFixed(3);if(flyoutField==='polygon-sides')renderToolOptions();return;}if(el.id==='project-name'){state.name=el.value;return;}
 if(el.id==='hole-cutter-lock-ratio'){state.holeCutterAspectLock=el.checked;return;}
 if(el.id==='checker-scale'){state.checkerScale=clamp(parseInt(el.value,10)||24,8,96);root.querySelector('#checker-scale-value').textContent=state.checkerScale+' px';root.querySelector('.canvas-stage').style.setProperty('--checker-size',state.checkerScale+'px');render();return;}
 if(el.id==='board-width'||el.id==='board-height'||el.id==='board-padding'||el.id==='board-padding-mm'||el.id==='trace-density'||el.id==='generator-seed'||['board-color','board-border-color','canvas-color','canvas-border-color','checker-color-a','checker-color-b','bus-color','accent-color'].indexOf(el.id)>=0||el.id==='snap-toggle'||el.id==='wrap-toggle'){applyObjectField(el.id,el.type==='checkbox'?el.checked:el.value);return;}
 if(el.id==='tool-component-asset'){componentSelectionId=el.value;return;}
 if(el.id==='board-polygon-sides'){state.boardPolygonSides=clamp(parseInt(el.value,10)||6,3,64);return;}
 if(['tool-edge-weighting','tool-proc-edge-strength','tool-proc-stroke-weight','tool-proc-stroke-variation','tool-proc-start-pad','tool-proc-end-pad','tool-proc-pad-randomize','tool-proc-pad-probability','tool-pad-style-outline','tool-pad-style-filled','tool-pad-style-square'].indexOf(el.id)>=0){applyObjectField(el.id,el.type==='checkbox'?el.checked:el.value);return;}
 if(el.id==='hole-cutter-shape'){state.holeCutterShape=el.value;if(el.value==='square')state.holeCutterAspectLock=true;renderToolOptions();return;}
 
 if(el.id==='board-polygon-sides'){state.boardPolygonSides=clamp(parseInt(el.value,10)||6,3,64);return;}
 
 if(el.id==='screw-inner-diameter'||el.id==='screw-outer-diameter'){var sp=selected();if(sp&&sp.type==='screwHole'){var val=Math.max(.2,Number(el.value)||.2);if(el.id==='screw-inner-diameter')sp.object.innerDiameter=Math.min(val,(Number(sp.object.outerDiameter)||4)-.1);else sp.object.outerDiameter=Math.max(val,(Number(sp.object.innerDiameter)||2)+.1);render();}return;}
 if(el.id==='screw-inner-setting'||el.id==='screw-outer-setting'||el.id==='screw-snap-setting'||el.id==='node-screw-count'){if(el.id==='screw-inner-setting')state.screwDefaults.inner=Math.max(.2,Number(el.value)||2);if(el.id==='screw-outer-setting')state.screwDefaults.outer=Math.max(state.screwDefaults.inner+.1,Number(el.value)||4);if(el.id==='screw-snap-setting')state.screwDefaults.snap=el.checked;if(el.id==='node-screw-count')state.screwDefaults.nodeCount=Math.max(0,Math.min(128,parseInt(el.value,10)||0));return;}
 if(el.id==='object-name'||el.id==='object-width'||el.id==='object-height'||el.id==='object-rotation'||el.id==='object-color'||el.id==='object-radius'||el.id==='object-size'||el.id==='object-label'||el.id==='object-text'||el.id==='object-kind'||el.id==='object-shape'||el.id==='tool-cutter-shape'||el.id==='tool-stamp-shape'||el.id==='tool-stamp-size'||el.id==='tool-terminal-kind'||el.id==='tool-bus-width'||el.id==='tool-scatter-size'||el.id==='tool-label-text'||el.id==='board-width-tool'||el.id==='board-height-tool'||el.id==='board-padding-tool'||el.id==='board-padding-mm'){applyObjectField(el.id,el.value);return;}
},{signal:aborter.signal});
root.addEventListener('change',function(e){if(e.target&&e.target.getAttribute('data-flyout-input')==='component-asset'){componentSelectionId=e.target.value;return;}if(e.target&&e.target.id==='tool-engine'){var value=e.target.value;var api=global.StudioProceduralEngines;var valid=api&&api.list().some(function(item){return item.id===value;});if(valid)withHistory(function(){state.proceduralEngine=value;renderToolOptions();buildPattern();});return;}if(e.target&&e.target.type!=='file')commitHistory();if(e.target&&e.target.id==='hole-cutter-shape'){state.holeCutterShape=e.target.value;if(e.target.value==='square')state.holeCutterAspectLock=true;renderToolOptions();renderToolFlyout();return;}if(e.target&&e.target.id==='hole-cutter-lock-ratio'){state.holeCutterAspectLock=e.target.checked;return;}if(e.target&&e.target.id==='canvas-texture-file'){readTextureInput(e.target,'background');return;}if(e.target&&e.target.id==='base-texture-file'){readTextureInput(e.target,'base');return;}},{signal:aborter.signal});
 root.querySelector('#project-list').addEventListener('change',function(e){if(e.target.value)openProject(e.target.value);},{signal:aborter.signal});
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();applyHistory(e.shiftKey?'redo':'undo');return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();applyHistory('redo');return;}var tag=(e.target&&e.target.tagName)||'',editing=/INPUT|TEXTAREA|SELECT/.test(tag);if(e.code==='Space'&&!editing){state.spaceHeld=true;canvas.style.cursor='grab';e.preventDefault();}if(state.pen&&!editing){if(e.key==='Escape'){e.preventDefault();cancelPen('Pen stroke discarded.');}else if(e.key==='Enter'){e.preventDefault();if(state.pen.target==='board')state.pen.closed=true;commitPen();}else if(e.key==='Backspace'){e.preventDefault();state.pen.points.pop();if(!state.pen.points.length)cancelPen('Pen stroke discarded.');else render();}}},{signal:aborter.signal});
document.addEventListener('keyup',function(e){if(e.code==='Space'){state.spaceHeld=false;canvas.style.cursor=state.navigationMode==='pan'?'grab':state.navigationMode==='zoom'?'ns-resize':'crosshair';}},{signal:aborter.signal});
root.addEventListener('keydown',function(e){if(e.key==='Escape'&&state.drawingCutter){state.drawingCutter=null;render();announce('Cutter drawing cancelled.');}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveProject();}if((e.key==='Delete'||e.key==='Backspace')&&!state.pen&&!/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')){e.preventDefault();withHistory(deleteSelected);}},{signal:aborter.signal});
function refreshComponentLibrary(){
 var api=database();if(!api)return Promise.resolve();
 return Promise.all([api.listAssets(true),api.listContactPads(),api.listHistory(),api.listSettings()]).then(function(groups){
  var allAssets=groups[0]||[],settings=groups[3]||[];
  componentAssets=allAssets.filter(function(a){return !a.deleted&&a.visibility!=='hidden';});
  componentAssetMap=Object.create(null);componentImages=Object.create(null);contactPadsByAsset=Object.create(null);
  componentAssets.forEach(function(asset){componentAssetMap[asset.id]=asset;var image=new Image();image.onload=render;image.onerror=function(){};image.src=asset.pngData||asset.path||'';componentImages[asset.id]=image;});
  (groups[1]||[]).forEach(function(pad){(contactPadsByAsset[pad.assetId]||(contactPadsByAsset[pad.assetId]=[])).push(pad);});
  var queued=settings.find(function(item){return item.id==='pending-placement'&&item.assetId;});
  if(queued){componentSelectionId=queued.assetId;api.saveSetting({id:'pending-placement',assetId:'',queuedAt:null}).catch(function(){});}
  renderToolOptions();validateComponentReferences(allAssets,groups[2]||[]);return true;
 }).catch(function(error){announce('Component library check failed: '+error.message);});
}
function validateComponentReferences(knownAssets,knownHistory){
 if(!state.components.length)return;
 var api=database();if(!api)return;
 var run=function(assets,history){
  function fallbackComponentResults(assets,history){
  var active=Object.create(null),recycled=Object.create(null),archived=Object.create(null);
  (assets||[]).forEach(function(asset){if(asset.deleted)recycled[asset.id]=asset;else if(asset.visibility!=='hidden')active[asset.id]=asset;});
  (history||[]).forEach(function(entry){if(entry.asset&&entry.asset.id)archived[entry.asset.id]=entry;});
  return state.components.map(function(component){
   var id=component.assetId||component.componentId||'';
   if(!id)return {instanceId:component.id,status:'legacy',name:component.name||component.label||'Legacy component marker'};
   if(active[id])return {instanceId:component.id,assetId:id,status:'available',name:active[id].name};
   if(recycled[id])return {instanceId:component.id,assetId:id,status:'recycled',name:recycled[id].name||component.name||component.label};
   if(archived[id])return {instanceId:component.id,assetId:id,status:'history',name:archived[id].name||component.name||component.label,historyId:archived[id].id,icon:archived[id].icon||null};
   return {instanceId:component.id,assetId:id,status:'missing',name:component.name||component.label||'Unknown component'};
  });
 }
  if(componentWorker){componentWorker.terminate();componentWorker=null;}
  var apply=function(results){
   var missing=[];
   results.forEach(function(result){
    var object=state.components.find(function(c){return c.id===result.instanceId;});if(!object)return;
    object.missingComponent=['missing','recycled','history'].indexOf(result.status)>=0;object.missingStatus=result.status;object.name=result.name||object.name;
    if(object.missingComponent)missing.push({instanceId:object.id,assetId:object.assetId,name:object.name,status:result.status,historyId:result.historyId||null,icon:result.icon||null});
   });
   if(state.selectedType==='component'){
    var chosen=state.components.find(function(c){return c.id===state.selectedId;});
    if(chosen&&chosen.missingComponent){clearSelection();root.querySelector('#selection-info').textContent='Missing component: '+(chosen.name||chosen.label)+'. Editing is disabled until the library reference is restored.';}
   }
   api.reportMissingComponents(state.projectId,missing).catch(function(){});
   renderToolOptions();render();if(missing.length)announce(missing.length+' missing component reference(s). Warnings are shown below affected instances.');
  };
  if(global.Worker){
   try{
    var workerUrl=new URL('../.js/workers/component-library-worker.js',global.__studioAppBase||global.location.href);
    componentWorker=new Worker(workerUrl);
    componentWorker.onmessage=function(event){var data=event.data||{};if(data.type==='component-verification-result')apply(data.results||[]);};
    componentWorker.onerror=function(){if(componentWorker){componentWorker.terminate();componentWorker=null;}apply(fallbackComponentResults(assets,history));};
    componentWorker.postMessage({type:'verify-components',projectId:state.projectId,components:state.components,assets:assets,history:history});
   }catch(error){apply(fallbackComponentResults(assets,history));}
  }else{
   apply(fallbackComponentResults(assets,history));
  }
 };
 if(knownAssets&&knownHistory){run(knownAssets,knownHistory);return;}
 Promise.all([api.listAssets(true),api.listHistory()]).then(function(groups){run(groups[0]||[],groups[1]||[]);});
}
function validateManualPath(path){
 var rules=global.StudioComponentRules;if(!rules)return {valid:true,issues:[]};
 var otherPaths=state.paths.filter(function(other){return other.kind==='handdrawn'&&other.id!==path.id;}),mergedPads=[];
 state.components.forEach(function(component){(contactPadsByAsset[component.assetId]||[]).forEach(function(pad){
  if(pad.connectionStyle!=='merged-square')return;
  var angle=(Number(component.rotation)||0)*Math.PI/180,w=component.width||.075,h=component.height||.05,lx=(pad.x-.5)*w,ly=(pad.y-.5)*h;
  mergedPads.push({x:component.x+lx*Math.cos(angle)-ly*Math.sin(angle),y:component.y+lx*Math.sin(angle)+ly*Math.cos(angle),connectionStyle:'merged-square'});
 });});
 return rules.validatePath(path.points,otherPaths,mergedPads,.003);
}
function cancelPen(message){
 if(!state.pen)return;
 if(state.pen.existing){state.pen.existing.points=state.pen.originalPoints;state.pen.existing.closed=state.pen.originalClosed;if(state.paths.indexOf(state.pen.existing)<0)state.paths.push(state.pen.existing);}
 state.pen=null;commitHistory();render();if(message)announce(message);
}
function buildBoardBezierPenPoints(points){
 var result=points.map(function(point){return Object.assign({},point);}),count=result.length;
 for(var i=0;i<count;i++){
  var current=result[i],previous=result[(i-1+count)%count],next=result[(i+1)%count],dx=next.x-previous.x,dy=next.y-previous.y,length=Math.hypot(dx,dy);
  if(length<1e-8){current.handleIn={x:current.x,y:current.y};current.handleOut={x:current.x,y:current.y};continue;}
  var tangent={x:dx/length,y:dy/length},inLength=Math.min(Math.hypot(current.x-previous.x),Math.hypot(next.x-current.x))*.25;
  current.nodeType='bezier';current.controlMode='bezier';current.bezierMode='symmetric-distance';
  current.handleIn={x:current.x-tangent.x*inLength,y:current.y-tangent.y*inLength};
  current.handleOut={x:current.x+tangent.x*inLength,y:current.y+tangent.y*inLength};
 }
 return result;
}
function commitPenInternal(){
 if(!state.pen)return;
 var pen=state.pen,points=pen.points.slice(),length=0;for(var i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 if(pen.closed&&points.length>2)length+=Math.hypot(points[0].x-points[points.length-1].x,points[0].y-points[points.length-1].y);
 state.pen=null;if(length<=.015){if(pen.existing){pen.existing.points=pen.originalPoints;pen.existing.closed=pen.originalClosed;if(state.paths.indexOf(pen.existing)<0)state.paths.push(pen.existing);}render();announce('Stroke too short; no path was created.');return;}
 if(pen.target==='board'){
  if(!pen.closed||points.length<3){render();announce('A Breadboard base must be closed and contain at least three nodes.');return;}
  if(pen.tool==='board-bezier')points=buildBoardBezierPenPoints(points);
  var boardPoints=points.map(function(p){var copy=cloneVectorNode(p);copy.corner=copy.corner||'sharp';copy.bezierMode=copy.bezierMode||'sharp';copy.cornerPinDistance=Number(copy.cornerPinDistance)||0;copy.bciWeight=Number.isFinite(Number(copy.bciWeight))?Number(copy.bciWeight):1;copy.bciMode=copy.bciMode||'sharp';if(!copy.nodeType)copy.nodeType=copy.controlMode==='bezier'?'bezier':'standard';if(!copy.controlMode)copy.controlMode=copy.nodeType==='bezier'?'bezier':'bci';if(!copy.nodeId)copy.nodeId=uid('node');return copy;});
  var boardShape={id:uid('board-shape'),kind:'boardShape',type:'path',name:'Board outline '+(state.boardShapes.length+1),closed:true,tool:pen.tool||'board-pen',points:boardPoints,rings:[boardPoints]};state.boardShapes.push(boardShape);selectObject('boardShape',boardShape,-1);announce(pen.tool==='board-bezier'?'Closed Bézier Board outline created with editable cubic anchors.':pen.tool==='board-bevel'?'Closed Board outline created with bevel corners.':pen.tool==='board-chamfer'?'Closed Board outline created with chamfer corners.':'Closed Board outline created.');return;
 }
 var count=state.paths.filter(function(path){return path.kind==='handdrawn';}).length,path=pen.existing||{id:uid('hand-bus'),kind:'handdrawn',name:'Pen '+(count+1),width:state.busWidth,color:state.colors.bus};
 path.kind='handdrawn';path.points=points.map(function(point){return Object.assign({},point,{x:point.x,y:point.y,corner:point.corner||point.mode||'sharp',bezierMode:point.bezierMode||'sharp',cornerPinDistance:Number(point.cornerPinDistance)||0,bciWeight:Number.isFinite(Number(point.bciWeight))?Number(point.bciWeight):1,bciMode:point.bciMode||'sharp'});});path.closed=!!pen.closed;
 var validation=validateManualPath(path);
 if(!validation.valid){if(pen.existing){pen.existing.points=pen.originalPoints;pen.existing.closed=pen.originalClosed;state.paths.push(pen.existing);}render();announce('Path rejected: it crosses itself or overlaps another manual bus. Use an intentional merged-square contact point for a shared connection.');return;}
 if(state.paths.indexOf(path)<0)state.paths.push(path);
 selectObject('path',path,-1);announce(path.closed?'Closed pen path created.':'Pen path created.');
}
function commitPen(){withHistory(commitPenInternal);}
function cleanup(){aborter.abort();if(observer)observer.disconnect();if(componentWorker){componentWorker.terminate();componentWorker=null;}global.__sfdCleanup=null;}
global.__sfdCleanup=cleanup;global.addEventListener('studio:appwillchange',cleanup,{once:true});
canvas.addEventListener('contextlost',function(event){if(event&&event.preventDefault)event.preventDefault();announce('Canvas context was interrupted. Waiting for browser recovery…');});
canvas.addEventListener('contextrestored',function(){ctx=canvas.getContext('2d');procedureContext=procedureCanvas.getContext('2d');render();announce('Canvas rendering recovered.');});
loadUISettings();syncUISettingsFields();
activateLayer('board');
root.querySelectorAll('.layer-eye').forEach(function(eye){var key=eye.closest('.layer-row').getAttribute('data-layer');eye.classList.toggle('off',!state.layers[key]);});
setTool('select');reflectControls();pushHistory();loadProjectList();refreshComponentLibrary();global.addEventListener('focus',refreshComponentLibrary,{signal:aborter.signal});global.addEventListener('online',refreshComponentLibrary,{signal:aborter.signal});render();global.requestAnimationFrame(function(){if(aborter.signal.aborted)return;try{buildPattern();pushHistory();}catch(error){console.error('PCB procedural startup failed:',error);announce('Canvas is ready, but the initial procedural pattern could not be generated: '+error.message);}});
})(window);
