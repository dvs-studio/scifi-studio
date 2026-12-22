'use strict';
const { chromium } = require('playwright');
async function waitForCanvasReady(canvas,label){
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){
  const state=await canvas.evaluate(el=>el.dataset.renderState||'');
  if(state==='ready')return;
  if(state==='error'){const details=await canvas.evaluate(el=>el.dataset.renderError||'unknown render error');throw new Error(label+' canvas render error: '+details);}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 throw new Error(label+' canvas never reached ready state');
}
async function waitForEditorDocument(page,label,failures){
 await page.waitForFunction(()=>{
  const mount=document.querySelector('#app-mount');if(!mount)return false;
  if(mount.querySelector('[role=alert]'))return true;
  const frame=mount.querySelector('iframe');if(!frame)return false;
  try{return !!(frame.contentDocument&&frame.contentDocument.getElementById('board-canvas'));}catch(error){return false;}
 },{timeout:15000}).catch(async error=>{
  const mount=await page.locator('#app-mount').innerText().catch(()=>'(no app mount)');
  throw new Error(label+' editor document was not attached: '+mount+'; '+error.message+'\\n'+failures.join('\\n'));
 });
 const alert=await page.locator('#app-mount [role=alert]').innerText().catch(()=>null);
 if(alert)throw new Error(label+' app-loader rejected editor startup:\\n'+alert+'\\nBrowser diagnostics:\\n'+failures.join('\\n'));
 const frameCount=await page.locator('#app-mount iframe').count();
 if(!frameCount)throw new Error(label+' app-loader removed the editor iframe without a startup panel.\\n'+failures.join('\\n'));
}
async function waitForCanvasVisible(canvas,page,label,failures){
 try{await canvas.waitFor({state:'visible',timeout:15000});}
 catch(error){
  const alert=await page.locator('#app-mount [role=alert]').innerText().catch(()=>null);
  const frameInfo=await page.locator('#app-mount iframe').evaluate(frame=>({src:frame.src,loaded:!!frame.contentDocument,readyState:frame.contentDocument&&frame.contentDocument.readyState,canvasState:frame.contentDocument&&frame.contentDocument.getElementById('board-canvas')&&frame.contentDocument.getElementById('board-canvas').dataset.renderState,canvasError:frame.contentDocument&&frame.contentDocument.getElementById('board-canvas')&&frame.contentDocument.getElementById('board-canvas').dataset.renderError})).catch(()=>null);
  throw new Error(label+' canvas did not become visible. App-loader panel: '+(alert||'none')+'; frame: '+JSON.stringify(frameInfo)+'; '+error.message+'\\nBrowser diagnostics:\\n'+failures.join('\\n'));
 }
}
async function touchDrag(page,start,end){
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:end.x,y:end.y,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await client.detach();
}
async function touchPath(page,points){
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:points[0].x,y:points[0].y,id:3}]});
 for(let i=1;i<points.length;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:points[i].x,y:points[i].y,id:3}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await client.detach();
}
async function touchHoldDrag(page,start,end,delay=350){
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y,id:2}]});
 await new Promise(resolve=>setTimeout(resolve,delay));
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+8,y:start.y+6,id:2}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:end.x,y:end.y,id:2}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await client.detach();
}
(async()=>{
 const browser=await chromium.launch({headless:true}),failures=[];
 try{
  for(const viewport of [{width:1365,height:768},{width:390,height:844}]){
   const mobile=viewport.width===390,deviceScaleFactor=mobile?1:4,page=await browser.newPage({viewport,deviceScaleFactor,hasTouch:mobile,isMobile:mobile});
   page.on('pageerror',error=>failures.push(viewport.width+'px page error: '+error.stack));
   page.on('console',message=>{if(message.type()==='error')failures.push(viewport.width+'px console error: '+message.text());});
   const response=await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
   if(!response||!response.ok())throw new Error('HTTP shell failed at '+viewport.width+'px');
   await page.waitForSelector('#app-mount iframe',{timeout:15000});
   const app=page.frameLocator('#app-mount iframe'),canvas=app.locator('#board-canvas');
   await canvas.waitFor({state:'visible',timeout:15000});await waitForCanvasReady(canvas,viewport.width+'px');await page.waitForTimeout(300);
   const historyBox=await app.locator('.history-controls').boundingBox(),navigationBox=await app.locator('.navigation-controls-below').boundingBox();if(historyBox&&navigationBox&&historyBox.x<navigationBox.x+navigationBox.width&&historyBox.x+historyBox.width>navigationBox.x&&historyBox.y<navigationBox.y+navigationBox.height&&historyBox.y+historyBox.height>navigationBox.y)failures.push(viewport.width+'px Undo/Redo overlaps Pan/Zoom controls: history='+JSON.stringify(historyBox)+' navigation='+JSON.stringify(navigationBox));
   const canvasInfo=await canvas.evaluate(el=>{
    const rect=el.getBoundingClientRect(),context=el.getContext('2d'),x=Math.max(0,Math.min(el.width-1,Math.floor(el.width/2))),y=Math.max(0,Math.min(el.height-1,Math.floor(el.height/2)));
    const pixel=context&&el.width&&el.height?Array.from(context.getImageData(x,y,1,1).data):[];
    return {width:el.width,height:el.height,cssWidth:rect.width,cssHeight:rect.height,pixel,renderState:el.dataset.renderState,renderDpr:Number(el.dataset.renderDpr||0)};
   });
   if(canvasInfo.width*canvasInfo.height>6*1024*1024)failures.push(viewport.width+'px canvas exceeded the backing-pixel budget: '+JSON.stringify(canvasInfo));
   if(canvasInfo.width<100||canvasInfo.height<100||canvasInfo.cssWidth<100||canvasInfo.cssHeight<100)failures.push(viewport.width+'px canvas has invalid dimensions: '+JSON.stringify(canvasInfo));
   if(canvasInfo.pixel.length!==4||canvasInfo.pixel[3]<200)failures.push(viewport.width+'px canvas did not paint its initial board: '+JSON.stringify(canvasInfo));
   if(!mobile&&canvasInfo.renderDpr>=deviceScaleFactor)failures.push('4x-DPR canvas did not exercise a capped backing scale: '+JSON.stringify(canvasInfo));
   const dbStatus=await app.locator('body').evaluate(()=>Promise.race([window.StudioDB.getStorageStatus(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('database bridge timed out')),5000))]));
   if(!dbStatus||typeof dbStatus!=='object')failures.push(viewport.width+'px database bridge returned no storage status');
   await app.locator('[data-tool="board-rect"]').click();
   const toolAfterClick=await app.locator('#canvas-tool-label').innerText().catch(()=>'');
   const canvasSize=await canvas.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};}),startPos={x:canvasSize.width*.28,y:canvasSize.height*.30},endPos={x:canvasSize.width*.47,y:canvasSize.height*.52};
   await canvas.evaluate(el=>{window.__sfdPointerTrace=[];['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'].forEach(type=>el.addEventListener(type,event=>window.__sfdPointerTrace.push({type,pointerType:event.pointerType,button:event.button,x:event.clientX,y:event.clientY,target:event.target&&event.target.id}),true));});
   await canvas.dragTo(canvas,{sourcePosition:startPos,targetPosition:endPos,steps:5});
   const createdInfo=await app.locator('#selection-info').innerText(),createdStatus=await app.locator('#status-message').innerText().catch(()=>''),activeTool=await app.locator('#canvas-tool-label').innerText().catch(()=>'');
   const pointerTrace=await canvas.evaluate(()=>window.__sfdPointerTrace||[]);
   if(!createdInfo.includes('PCB base shape'))failures.push(viewport.width+'px rectangle creation did not complete: selection='+createdInfo+'; status='+createdStatus+'; canvas tool='+activeTool+'; toolAfterClick='+toolAfterClick+'; pointerTrace='+JSON.stringify(pointerTrace));
   await canvas.evaluate(el=>{window.__sfdInteractionTrace=[];['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'].forEach(type=>el.addEventListener(type,event=>window.__sfdInteractionTrace.push({type,pointerType:event.pointerType,button:event.button,x:event.clientX,y:event.clientY,target:event.target&&event.target.id}),true));});
   await app.locator('[data-tool="select"]').click();
   await app.locator('[data-flyout-action="node-edit-toggle"]').click();
   const editState=await canvas.evaluate(el=>({tool:el.dataset.activeTool,layer:el.dataset.activeLayer,mode:el.dataset.navigationMode,selectedId:el.dataset.selectedId,selectedType:el.dataset.selectedType,nodeEditMode:el.dataset.nodeEditMode}));
   const nodeSize=await canvas.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};}),nodePos={x:nodeSize.width*.28,y:nodeSize.height*.30};
   if(mobile)await canvas.tap({position:nodePos});else await canvas.click({position:nodePos});
   const nodeInfo=await app.locator('#selection-info').innerText(),nodeState=await canvas.evaluate(el=>({tool:el.dataset.activeTool,layer:el.dataset.activeLayer,selectedId:el.dataset.selectedId,selectedType:el.dataset.selectedType,nodes:el.dataset.nodeSelection,selectedVertex:el.dataset.selectedVertex,ring:el.dataset.selectedRingIndex,lastHit:el.dataset.lastNodeHit,lastIndex:el.dataset.lastNodeIndex,lastPoint:el.dataset.lastNodePoint,lastDistance:el.dataset.lastNodeDistance,pointer:el.dataset.lastNodePointer,nodeEditMode:el.dataset.nodeEditMode}));
   const nodeTrace=await canvas.evaluate(el=>window.__sfdInteractionTrace||[]),nodeStatus=await app.locator('#status-message').innerText().catch(()=>'');
   if(!nodeInfo.includes('vertex selected'))failures.push((mobile?'Android-style touch':'4x-DPR mouse')+' input did not select a Board node: '+nodeInfo+'; before='+JSON.stringify(editState)+'; after='+JSON.stringify(nodeState)+'; status='+nodeStatus+'; pointerEvents='+JSON.stringify(nodeTrace));
   const bciButtons=app.locator('#tool-flyout-content [data-node-mode]'),bciCount=await bciButtons.count();
   if(bciCount!==4)failures.push(viewport.width+'px Node Edit did not expose the four BCI corner controls for a selected Standard node: '+bciCount);
   if(bciCount&&!(await bciButtons.first().isDisabled()))failures.push(viewport.width+'px BCI controls were not disabled before Edit Controls was activated');
   await app.locator('[data-flyout-action="pen-subtool"][data-value="edit-handle"]').click();
   if(bciCount&&await bciButtons.first().isDisabled())failures.push(viewport.width+'px BCI controls stayed disabled after Edit Controls activation');
   const bciPinCount=Number(await canvas.getAttribute('data-bci-pin-count')||0),bciSlider=app.locator('#bci-influence-slider'),bciDebug=await canvas.evaluate(el=>({tool:el.dataset.activeTool,nodeEditMode:el.dataset.nodeEditMode,type:el.dataset.selectedType,vertex:el.dataset.selectedVertex,ring:el.dataset.selectedRingIndex,nodeSelection:el.dataset.nodeSelection,vectorCount:el.dataset.vectorNodeCount,selectedNodes:el.dataset.selectedVectorNodes,vectorBox:el.dataset.vectorBox}));
   if(bciPinCount<1)failures.push(viewport.width+'px eligible selected BCI corner did not render its corner pin: '+bciPinCount+'; '+JSON.stringify(bciDebug));
   if(await bciSlider.count()!==1)failures.push(viewport.width+'px BCI influence slider is missing for the selected BCI node');
   else if(await bciSlider.isDisabled())failures.push(viewport.width+'px BCI influence slider was disabled despite Edit Controls being active');
   if(await bciSlider.count()){await bciSlider.evaluate(el=>{el.value='0.040';el.dispatchEvent(new Event('input',{bubbles:true}));});const influenceState=JSON.parse(await canvas.getAttribute('data-selected-vector-nodes')||'[]'),selectedVertex=Number(await canvas.getAttribute('data-selected-vertex')),influenceNode=influenceState.find(node=>node.index===selectedVertex);if(!influenceNode||Math.abs(Number(influenceNode.cornerPinDistance)-.04)>.001)failures.push(viewport.width+'px manual BCI slider did not update the selected node influence distance: '+JSON.stringify(influenceNode));}
   const angleLimit=app.locator('#bci-corner-angle-limit');if(await angleLimit.count()){await angleLimit.evaluate(el=>{el.value='45';el.dispatchEvent(new Event('input',{bubbles:true}));});const hiddenPinCount=Number(await canvas.getAttribute('data-bci-pin-count')||0);if(hiddenPinCount!==0)failures.push(viewport.width+'px BCI angle threshold did not hide the 90-degree pin at a 45-degree limit: '+hiddenPinCount);if(await bciSlider.count()!==1)failures.push(viewport.width+'px BCI slider disappeared when the automatic pin visibility threshold was lowered');await angleLimit.evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}));});const restoredPinCount=Number(await canvas.getAttribute('data-bci-pin-count')||0);if(restoredPinCount<1)failures.push(viewport.width+'px BCI pin did not return after restoring the 100-degree threshold');}
   await app.locator('[data-flyout-action="pen-subtool"][data-value="select-point"]').click();
   const nodeBox=await canvas.boundingBox(),dragStart={x:nodeBox.x+nodePos.x,y:nodeBox.y+nodePos.y},dragEnd={x:dragStart.x+26,y:dragStart.y+18};
   if(mobile)await touchHoldDrag(page,dragStart,dragEnd,350);
   else{await page.mouse.move(dragStart.x,dragStart.y);await page.mouse.down();await page.waitForTimeout(350);await page.mouse.move(dragStart.x+8,dragStart.y+6);await page.mouse.move(dragEnd.x,dragEnd.y);await page.mouse.up();}
   const moveStatus=await app.locator('#status-message').innerText().catch(()=>'');
   if(!moveStatus.includes('Node move active'))failures.push(viewport.width+'px hold-to-drag did not activate direct node movement: '+moveStatus);
   const localMoveButton=app.locator('#tool-flyout-content [data-flyout-action="tool-switch"][data-value="move"]');
   await localMoveButton.click();
   const localTool=await canvas.evaluate(el=>el.dataset.activeTool||'');
   if(localTool!=='edit')failures.push(viewport.width+'px Node Edit local MRS changed the active tool to '+localTool);
   await app.locator('[data-flyout-action="pen-subtool"][data-value="edit-handle"]').click();
   const bezierConvert=app.locator('[data-flyout-action="node-set"][data-value="bezier"]');
   if(await bezierConvert.count()){
    await bezierConvert.click();
    const beforeConversion=Number(await canvas.getAttribute('data-vector-node-count')||0),selectedHandles=JSON.parse(await canvas.getAttribute('data-selected-vector-nodes')||'[]'),handleNode=selectedHandles.find(node=>node.handleIn||node.handleOut),handle=handleNode&&(handleNode.handleOut||handleNode.handleIn);
    if(handleNode&&handle){
     const geometryBox=JSON.parse(await canvas.getAttribute('data-vector-box')||'{}'),canvasBox=await canvas.boundingBox(),scale=await canvas.evaluate(el=>el.width/Math.max(1,el.getBoundingClientRect().width)),start={x:canvasBox.x+(geometryBox.x+handle.x*geometryBox.w)/scale,y:canvasBox.y+(geometryBox.y+handle.y*geometryBox.h)/scale},end={x:start.x+12,y:start.y+9};
     if(mobile)await touchDrag(page,start,end);else{await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:4});await page.mouse.up();}
     const afterHandles=JSON.parse(await canvas.getAttribute('data-selected-vector-nodes')||'[]'),afterNode=afterHandles.find(node=>node.index===handleNode.index),anchorStable=afterNode&&Math.abs(afterNode.x-handleNode.x)<1e-8&&Math.abs(afterNode.y-handleNode.y)<1e-8,handleChanged=afterNode&&((handleNode.handleIn&&afterNode.handleIn&&(Math.abs(handleNode.handleIn.x-afterNode.handleIn.x)>1e-7||Math.abs(handleNode.handleIn.y-afterNode.handleIn.y)>1e-7))||(handleNode.handleOut&&afterNode.handleOut&&(Math.abs(handleNode.handleOut.x-afterNode.handleOut.x)>1e-7||Math.abs(handleNode.handleOut.y-afterNode.handleOut.y)>1e-7)));
     if(!anchorStable)failures.push(viewport.width+'px magnetic Bézier handle drag moved the middle anchor node');
     if(!handleChanged)failures.push(viewport.width+'px magnetic Bézier handle drag did not move its handle');
    }else failures.push(viewport.width+'px Bézier conversion did not expose a draggable selected handle');
    const toBci=app.locator('[data-flyout-action="node-set"][data-value="standard"]');
    if(await toBci.count()){
     await toBci.click();const dialog=app.locator('#bci-subdivision-dialog');
     await dialog.waitFor({state:'visible',timeout:3000});
     const defaultSubdivision=await dialog.locator('#bci-subdivision-count').inputValue();
     if(defaultSubdivision!=='1')failures.push(viewport.width+'px Bézier-to-BCI dialogue did not default subdivision count to 1: '+defaultSubdivision);
     await dialog.locator('#bci-subdivision-count').fill('3');await dialog.locator('button[type="submit"]').click();await page.waitForTimeout(100);
     const afterConversion=Number(await canvas.getAttribute('data-vector-node-count')||0);
     if(afterConversion<=beforeConversion)failures.push(viewport.width+'px Bézier-to-BCI subdivision did not add sampled nodes: before='+beforeConversion+' after='+afterConversion);
    }else failures.push(viewport.width+'px Bézier-to-BCI conversion button was not available');
   }else failures.push(viewport.width+'px conversion to Bézier button was not available');
   await app.locator('[data-tool="select"]').click();await app.locator('[data-flyout-action="selection-shape"][data-value="square"]').click();
   const canvasBoxForMarquee=await canvas.boundingBox(),marqueeCanvasSize=await canvas.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};}),marqueeStart={x:canvasBoxForMarquee.x+canvasBoxForMarquee.width*.1,y:canvasBoxForMarquee.y-10},marqueeEnd={x:canvasBoxForMarquee.x+canvasBoxForMarquee.width*.9,y:canvasBoxForMarquee.y+canvasBoxForMarquee.height*.85};
   await app.locator('#workspace-frame').evaluate(el=>{el.__sfdMarqueeTrace=[];['pointerdown','pointermove','pointerup','pointercancel'].forEach(type=>el.addEventListener(type,event=>el.__sfdMarqueeTrace.push({type,pointerType:event.pointerType,target:event.target&&event.target.id,x:event.clientX,y:event.clientY}),true));});
   if(mobile)await touchDrag(page,marqueeStart,marqueeEnd);else{await page.mouse.move(marqueeStart.x,marqueeStart.y);await page.mouse.down();await page.mouse.move(marqueeEnd.x,marqueeEnd.y,{steps:6});await page.mouse.up();}
   const marquee=await app.locator('#selection-info').innerText(),marqueeState=await canvas.evaluate(el=>({tool:el.dataset.activeTool,layer:el.dataset.activeLayer,selectedId:el.dataset.selectedId,selectedType:el.dataset.selectedType,multi:el.dataset.multiSelection})),marqueeTrace=await app.locator('#workspace-frame').evaluate(el=>el.__sfdMarqueeTrace||[]),workspaceBox=await app.locator('#workspace-frame').boundingBox();
   if(!marquee.includes('shape selected'))failures.push(viewport.width+'px workspace-origin Square marquee failed: '+marquee+'; state='+JSON.stringify(marqueeState)+'; workspace='+JSON.stringify(workspaceBox)+'; canvas='+JSON.stringify(canvasBoxForMarquee)+'; start='+JSON.stringify(marqueeStart)+'; end='+JSON.stringify(marqueeEnd)+'; workspaceEvents='+JSON.stringify(marqueeTrace));
   await app.locator('[data-flyout-action="selection-shape"][data-value="lasso"]').click();
   const lassoCanvasBox=await canvas.boundingBox(),lassoStart={x:lassoCanvasBox.x+lassoCanvasBox.width*.30,y:lassoCanvasBox.y-10},lassoPoints=[lassoStart,{x:lassoCanvasBox.x+lassoCanvasBox.width*.25,y:lassoCanvasBox.y+lassoCanvasBox.height*.15},{x:lassoCanvasBox.x+lassoCanvasBox.width*.55,y:lassoCanvasBox.y+lassoCanvasBox.height*.15},{x:lassoCanvasBox.x+lassoCanvasBox.width*.55,y:lassoCanvasBox.y+lassoCanvasBox.height*.65},{x:lassoCanvasBox.x+lassoCanvasBox.width*.25,y:lassoCanvasBox.y+lassoCanvasBox.height*.65},lassoStart];
   if(mobile)await touchPath(page,lassoPoints);else{await page.mouse.move(lassoPoints[0].x,lassoPoints[0].y);await page.mouse.down();for(let i=1;i<lassoPoints.length;i++)await page.mouse.move(lassoPoints[i].x,lassoPoints[i].y,{steps:5});await page.mouse.up();}
   const lassoInfo=await app.locator('#selection-info').innerText();if(!lassoInfo.includes('shape selected'))failures.push(viewport.width+'px workspace-origin Lasso selection failed: '+lassoInfo);
   if(!mobile){
    await app.locator('.layer-row[data-layer="procedural"] span:nth-child(2)').click();
    await app.locator('[data-tool="procedural"]').waitFor({state:'visible',timeout:5000});
    await app.locator('[data-tool="procedural"]').click();await app.locator('#tool-engine').waitFor({state:'visible',timeout:5000});await app.locator('#tool-engine').selectOption('nexus-hybrid');
    await app.locator('#trace-density').fill('85');await app.locator('#tool-edge-weighting').selectOption('on');await app.locator('#tool-proc-edge-strength').fill('0.4');
    await app.locator('#tool-proc-stroke-weight').selectOption('heavy');await app.locator('#tool-proc-stroke-variation').check();
    await app.locator('#tool-proc-start-pad').selectOption('outline-circle');await app.locator('#tool-proc-end-pad').selectOption('square');
    await app.locator('#tool-proc-pad-randomize').check();await app.locator('#tool-proc-pad-probability').fill('0.75');
    await app.locator('[data-tool-action="generate"]').click();await waitForCanvasReady(canvas,'desktop generated output');
   }
   await page.close();
  }
 }finally{await browser.close();}
 if(failures.length){console.error(failures.join('\n'));process.exit(1);}
 console.log('PCB editor startup smoke test passed at desktop and Android-style mobile, including database bridge and ruler-origin marquee selection over local HTTP.');
})().catch(error=>{console.error(error&&error.stack||error);process.exit(1);});
