(function(global){
'use strict';
var mount=document.getElementById('app-mount');
var header=document.getElementById('header-mount');
var footer=document.getElementById('footer-mount');
var isFile=location.protocol==='file:';
var currentApp='';
var appFrame=null;
var sequence=0;
function requestedApp(){return new URLSearchParams(location.search).get('app')==='gallery'?'gallery':'pcb-editor';}
function pageFor(name){return name==='gallery'?'app/gallery.html':'app/pcb-editor.html';}
function markActive(name){
 document.querySelectorAll('.nav-link[data-app]').forEach(function(a){a.classList.toggle('active',a.getAttribute('data-app')===name);});
 var tool=document.getElementById('footer-tool');if(tool)tool.textContent=name==='gallery'?'Asset Gallery':'Board Studio';
}
function frame(url,title){
 var el=document.createElement('iframe');el.src=url;el.title=title;el.setAttribute('loading','eager');el.setAttribute('allow','clipboard-read; clipboard-write');el.style.cssText='width:100%;height:100%;border:0;display:block;background:#0b1215';return el;
}
function cleanInjected(){
 global.dispatchEvent(new CustomEvent('studio:appwillchange',{detail:{app:currentApp}}));
 document.querySelectorAll('[data-app-style],[data-app-script]').forEach(function(n){n.remove();});
}
function loadFileMode(name){
 header.replaceChildren(frame('header.html','Studio header'));
 footer.replaceChildren(frame('footer.html','Studio footer'));
 mount.replaceChildren();
 appFrame=frame(pageFor(name),name==='gallery'?'Asset Gallery':'Board Studio');
 global.__studioAppFrame=appFrame;
 mount.appendChild(appFrame);
 currentApp=name;
 markActive(name);
}
function installStyles(doc,base){
 Array.prototype.forEach.call(doc.querySelectorAll('style,link[rel="stylesheet"]'),function(old){
  var node;
  if(old.tagName==='STYLE'){node=document.createElement('style');node.textContent=old.textContent;}
  else{node=document.createElement('link');node.rel='stylesheet';node.href=new URL(old.getAttribute('href'),base).href;}
  node.setAttribute('data-app-style','');document.head.appendChild(node);
 });
}
function installScripts(doc,base){
 return Array.prototype.slice.call(doc.querySelectorAll('script')).reduce(function(chain,old){
  return chain.then(function(){
   var node=document.createElement('script');node.setAttribute('data-app-script','');
   if(old.src){node.src=new URL(old.getAttribute('src'),base).href;node.async=false;return new Promise(function(resolve,reject){node.onload=resolve;node.onerror=function(){reject(new Error('Could not load '+node.src));};document.body.appendChild(node);});}
   node.textContent=old.textContent;document.body.appendChild(node);return undefined;
  });
 },Promise.resolve());
}
function injectFragment(url,target){
 return fetch(url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('Unable to load '+url+' ('+r.status+')');return r.text();}).then(function(html){
  var doc=new DOMParser().parseFromString(html,'text/html');
  Array.prototype.forEach.call(doc.querySelectorAll('style'),function(old){var node=document.createElement('style');node.textContent=old.textContent;node.setAttribute('data-shell-style','');document.head.appendChild(node);});
  target.innerHTML=doc.body.innerHTML;
 });
}
function loadApp(name,push){
 if(isFile){loadFileMode(name);return Promise.resolve();}
 cleanInjected();mount.innerHTML='<div class="loading-state">Opening '+(name==='gallery'?'asset gallery':'board studio')+'…</div>';
 var url=pageFor(name),base=new URL(url,location.href);global.__studioAppBase=base.href;
 return fetch(url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('Unable to load '+url+' ('+r.status+')');return r.text();}).then(function(html){
  var doc=new DOMParser().parseFromString(html,'text/html');
  installStyles(doc,base);
  mount.innerHTML=doc.body.innerHTML;
  return installScripts(doc,base);
 }).then(function(){
  currentApp=name;markActive(name);
  if(push)history.pushState({app:name},'', '?app='+encodeURIComponent(name));
  global.dispatchEvent(new CustomEvent('studio:appchange',{detail:{app:name,mode:'http'}}));
 }).catch(function(err){
  mount.innerHTML='<section class="load-error"><h2>Workspace could not open</h2><p>'+String(err.message)+'</p><p>Try serving the project from its root folder, or open index.html directly to use local-file mode.</p></section>';
  console.error(err);
 });
}
function start(){
 if(isFile){loadFileMode(requestedApp());return;}
 Promise.all([injectFragment('header.html',header),injectFragment('footer.html',footer)]).then(function(){return loadApp(requestedApp(),false);}).catch(function(err){mount.textContent='Studio shell could not start: '+err.message;console.error(err);});
}
document.addEventListener('click',function(e){
 var link=e.target.closest('a[data-app]');if(!link||isFile)return;
 e.preventDefault();loadApp(link.getAttribute('data-app'),true);
});
global.addEventListener('popstate',function(){if(isFile)loadFileMode(requestedApp());else loadApp(requestedApp(),false);});
global.addEventListener('message',function(e){
 var msg=e.data;if(!msg||msg.type!=='sfd:database:request'||!e.source||!global.StudioDB)return;
 if(!appFrame||e.source!==appFrame.contentWindow)return;
 var allowed=['listAssets','saveAsset','deleteAsset','restoreAsset','purgeAsset','saveProject','listProjects','loadProject','listTags','saveTag','listComponents','saveComponent','listContactPads','saveContactPad','listFootprints','saveFootprint','listSettings','saveSetting','reportMissingComponents','listHistory','restoreFromHistory','listRevisions','restoreRevision','resolveConflict','exportAll','exportPublic','importAll','mergeRemoteData','listSyncState','syncOnline','connectLibraryFile','disconnectLibraryFile','refreshBoundFile','getStorageStatus'];
 if(allowed.indexOf(msg.method)<0)return;
 Promise.resolve().then(function(){return global.StudioDB[msg.method].apply(global.StudioDB,msg.args||[]);}).then(function(value){
  e.source.postMessage({type:'sfd:database:response',id:msg.id,value:value},'*');
 }).catch(function(error){e.source.postMessage({type:'sfd:database:response',id:msg.id,error:String(error.message||error)},'*');});
});
start();
})(window);
