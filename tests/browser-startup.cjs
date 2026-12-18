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
   await app.locator('[data-tool="edit"]').click();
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
   await app.locator('[data-tool="select"]').click();await app.locator('[data-flyout-action="selection-shape"][data-value="square"]').click();
   const ruler=app.locator('#workspace-ruler-top'),marqueeCanvasSize=await canvas.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};}),rulerSize=await ruler.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};});
   await app.locator('#workspace-frame').evaluate(el=>{el.__sfdMarqueeTrace=[];['pointerdown','pointermove','pointerup','pointercancel'].forEach(type=>el.addEventListener(type,event=>el.__sfdMarqueeTrace.push({type,pointerType:event.pointerType,target:event.target&&event.target.id,x:event.clientX,y:event.clientY}),true));});
   if(mobile){const frameBox=await page.locator('#app-mount iframe').boundingBox(),rulerBox=await ruler.boundingBox(),canvasBox=await canvas.boundingBox(),marqueeStart={x:rulerBox.x+rulerBox.width*.37,y:rulerBox.y+rulerBox.height*.5},marqueeEnd={x:canvasBox.x+canvasBox.width*.4,y:canvasBox.y+canvasBox.height*.42};await touchDrag(page,marqueeStart,marqueeEnd);}
   else await ruler.dragTo(canvas,{sourcePosition:{x:rulerSize.width*.37,y:rulerSize.height*.5},targetPosition:{x:marqueeCanvasSize.width*.4,y:marqueeCanvasSize.height*.42},steps:6});
   const marquee=await app.locator('#selection-info').innerText(),marqueeState=await canvas.evaluate(el=>({tool:el.dataset.activeTool,layer:el.dataset.activeLayer,selectedId:el.dataset.selectedId,selectedType:el.dataset.selectedType,multi:el.dataset.multiSelection})),marqueeTrace=await canvas.evaluate(el=>window.__sfdInteractionTrace||[]);
   if(!marquee.includes('shape selected'))failures.push(viewport.width+'px workspace-ruler marquee failed: '+marquee+'; state='+JSON.stringify(marqueeState)+'; pointerEvents='+JSON.stringify(marqueeTrace));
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
