(function(global){
'use strict';
var mount=document.getElementById('app-mount');
var header=document.getElementById('header-mount');
var footer=document.getElementById('footer-mount');
var currentApp='';
var appFrame=null;
function requestedApp(){return new URLSearchParams(location.search).get('app')==='gallery'?'gallery':'pcb-editor';}
function pageFor(name){return name==='gallery'?'app/gallery.html':'app/pcb-editor.html';}
function titleFor(name){return name==='gallery'?'Asset Gallery':'Board Studio';}
function frame(url,title){
 var el=document.createElement('iframe');el.src=url;el.title=title;
 el.setAttribute('loading','eager');el.setAttribute('allow','clipboard-read; clipboard-write');
 el.style.cssText='width:100%;height:100%;border:0;display:block;background:#0b1215';
 return el;
}
function showAppError(title,detail){
 appFrame=null;global.__studioAppFrame=null;
 var panel=document.createElement('section');panel.setAttribute('role','alert');
 panel.style.cssText='box-sizing:border-box;width:100%;height:100%;overflow:auto;padding:24px;background:#10191c;color:#e5efea;font:13px/1.55 system-ui,sans-serif';
 var heading=document.createElement('h2');heading.textContent=title;heading.style.cssText='margin:0 0 12px;font-size:18px';
 var message=document.createElement('p');message.textContent=detail;message.style.cssText='max-width:760px;color:#aabbb5';
 var instruction=document.createElement('p');instruction.textContent='Start the web server from the project root folder. Keep index.html, app/, .js/, contents/, gallery/, header.html, footer.html and logo.svg together.';instruction.style.cssText='max-width:760px;color:#91a5a4';
 panel.appendChild(heading);panel.appendChild(message);panel.appendChild(instruction);mount.replaceChildren(panel);
}
function markActive(name){
 try{
  var headerFrame=header.querySelector('iframe'),headerDoc=headerFrame&&headerFrame.contentDocument;
  if(headerDoc)headerDoc.querySelectorAll('.nav-link[data-app]').forEach(function(link){link.classList.toggle('active',link.getAttribute('data-app')===name);});
  var footerFrame=footer.querySelector('iframe'),footerDoc=footerFrame&&footerFrame.contentDocument;
  var footerTool=footerDoc&&footerDoc.getElementById('footer-tool');
  if(footerTool)footerTool.textContent=name==='gallery'?'Asset Gallery':'Board Studio';
 }catch(error){console.warn('Studio shell state could not be synchronized:',error);}
}
function ensureShellFrames(){
 if(!header.querySelector('iframe')){
  var headerFrame=frame('header.html','Studio header');
  headerFrame.addEventListener('load',function(){markActive(currentApp);});
  header.replaceChildren(headerFrame);
 }
 if(!footer.querySelector('iframe')){
  var footerFrame=frame('footer.html','Studio footer');
  footerFrame.addEventListener('load',function(){markActive(currentApp);});
  footer.replaceChildren(footerFrame);
 }
}
function loadApp(name,push){
 if(name!=='gallery')name='pcb-editor';
 ensureShellFrames();
 if(appFrame){
  try{
   var oldWindow=appFrame.contentWindow;
   if(oldWindow){oldWindow.dispatchEvent(new oldWindow.CustomEvent('studio:appwillchange',{detail:{app:currentApp}}));if(typeof oldWindow.__sfdCleanup==='function')oldWindow.__sfdCleanup();}
  }catch(error){}
 }
 appFrame=null;global.__studioAppFrame=null;mount.replaceChildren();
 var next=frame(pageFor(name),titleFor(name));
 next.addEventListener('load',function(){
  if(appFrame!==next)return;
  try{
   var doc=next.contentDocument;
   if(name==='pcb-editor'){
    var canvas=doc&&doc.getElementById('board-canvas');
    if(!doc||!doc.getElementById('board-studio')||!canvas){
     showAppError('Board Studio page did not load','The server did not return the Board Studio HTML at '+pageFor(name)+'. The app path may be missing or the server root may be incorrect.');
     return;
    }
    if(canvas.dataset.renderState!=='ready'){
     var detail=canvas.dataset.renderError||((doc.getElementById('status-message')||{}).textContent)||'The editor loaded, but its canvas renderer did not report a ready state.';
     showAppError('Board Studio opened, but its canvas did not render',detail);
     return;
    }
   }
   markActive(name);
   global.dispatchEvent(new CustomEvent('studio:appchange',{detail:{app:name,mode:location.protocol==='file:'?'file':'http'}}));
   try{next.contentWindow.dispatchEvent(new next.contentWindow.CustomEvent('studio:appchange',{detail:{app:name,mode:location.protocol==='file:'?'file':'http'}}));}catch(error){}
  }catch(error){showAppError(titleFor(name)+' startup check failed',String(error&&error.message||error));}
 });
 next.addEventListener('error',function(){if(appFrame===next)showAppError(titleFor(name)+' could not be loaded','The browser could not load '+pageFor(name)+'. Verify the server path and that the file exists.');});
 appFrame=next;global.__studioAppFrame=next;mount.appendChild(next);
 currentApp=name;markActive(name);
 if(push)history.pushState({app:name},'','?app='+encodeURIComponent(name));
}
function start(){ensureShellFrames();loadApp(requestedApp(),false);}
document.addEventListener('click',function(event){
 var link=event.target.closest('a[data-app]');
 if(!link||link.target==='_top')return;
 event.preventDefault();loadApp(link.getAttribute('data-app'),true);
});
global.addEventListener('popstate',function(){loadApp(requestedApp(),false);});
global.addEventListener('message',function(event){
 var msg=event.data;
 if(!msg||msg.type!=='sfd:database:request'||!event.source||!global.StudioDB)return;
 if(!appFrame||event.source!==appFrame.contentWindow)return;
 var allowed=['listAssets','saveAsset','deleteAsset','restoreAsset','purgeAsset','saveProject','listProjects','loadProject','listTags','saveTag','listComponents','saveComponent','listContactPads','saveContactPad','listFootprints','saveFootprint','listSettings','saveSetting','reportMissingComponents','listHistory','restoreFromHistory','listRevisions','restoreRevision','resolveConflict','exportAll','exportPublic','importAll','mergeRemoteData','listSyncState','syncOnline','connectLibraryFile','disconnectLibraryFile','refreshBoundFile','getStorageStatus'];
 if(allowed.indexOf(msg.method)<0)return;
 Promise.resolve().then(function(){return global.StudioDB[msg.method].apply(global.StudioDB,msg.args||[]);}).then(function(value){
  if(appFrame&&event.source===appFrame.contentWindow)event.source.postMessage({type:'sfd:database:response',id:msg.id,value:value},'*');
 }).catch(function(error){if(appFrame&&event.source===appFrame.contentWindow)event.source.postMessage({type:'sfd:database:response',id:msg.id,error:String(error.message||error)},'*');});
});
start();
})(window);
