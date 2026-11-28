(function(){
'use strict';
var appMount=document.getElementById('app-mount'),headerMount=document.getElementById('header-mount'),footerMount=document.getElementById('footer-mount');
var active='';var localMode=location.protocol==='file:';
function appUrl(name){return name==='gallery'?'app/gallery.html':'app/pcb-editor.html';}
function queryApp(){var q=new URLSearchParams(location.search).get('app');return q==='gallery'?'gallery':'pcb-editor';}
function frame(src,title){var f=document.createElement('iframe');f.src=src;f.title=title;f.setAttribute('loading','eager');f.setAttribute('allow','clipboard-read; clipboard-write');return f;}
function localStart(name){
 document.body.setAttribute('data-runtime','file');
 headerMount.replaceChildren(frame('header.html','Shared studio header'));
 footerMount.replaceChildren(frame('footer.html','Shared studio footer'));
 appMount.replaceChildren();var f=frame(appUrl(name),name==='gallery'?'Component gallery':'PCB editor');f.id='studio-app-frame';globalFrame(f);appMount.appendChild(f);
 active=name;window.dispatchEvent(new CustomEvent('studio:appchange',{detail:{app:name,runtime:'file-iframe'}}));
}
function globalFrame(f){window.__studioAppFrame=f;}
function injectStyles(doc,base){
 Array.prototype.forEach.call(doc.querySelectorAll('style,link[rel="stylesheet"]'),function(node){
  if(node.tagName==='STYLE'){var s=document.createElement('style');s.textContent=node.textContent;s.setAttribute('data-studio-app-style','');document.head.appendChild(s);}
  else{var l=document.createElement('link');l.rel='stylesheet';l.href=new URL(node.getAttribute('href'),base).href;l.setAttribute('data-studio-app-style','');document.head.appendChild(l);}
 });
}
function runScripts(doc,base){
 var scripts=Array.prototype.slice.call(doc.querySelectorAll('script'));
 return scripts.reduce(function(chain,old){return chain.then(function(){
  var s=document.createElement('script');s.setAttribute('data-studio-app-script','');if(old.src){s.src=new URL(old.getAttribute('src'),base).href;s.async=false;return new Promise(function(resolve,reject){s.onload=resolve;s.onerror=function(){reject(new Error('Could not load '+s.src));};document.body.appendChild(s);});}
  s.textContent=old.textContent;document.body.appendChild(s);return Promise.resolve();
 });},Promise.resolve());
}
function loadApp(name,updateUrl){
 var url=appUrl(name);if(active){window.dispatchEvent(new CustomEvent('studio:appwillchange',{detail:{app:active,next:name}}));}document.querySelectorAll('[data-studio-app-style]').forEach(function(n){n.remove();});document.querySelectorAll('[data-studio-app-script]').forEach(function(n){n.remove();});if(localMode){localStart(name);return Promise.resolve();}
 appMount.textContent='Loading '+name+'…';
 return fetch(url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status+' loading '+url);return r.text();}).then(function(markup){
  var doc=new DOMParser().parseFromString(markup,'text/html');injectStyles(doc,new URL(url,location.href));
  appMount.innerHTML=doc.body.innerHTML;
  return runScripts(doc,new URL(url,location.href));
 }).then(function(){active=name;if(updateUrl)history.pushState({app:name},'', '?app='+encodeURIComponent(name));var badge=document.getElementById('current-app-badge');if(badge)badge.textContent=name==='gallery'?'Asset Gallery':'PCB Workbench';var foot=document.getElementById('footer-active-tool');if(foot)foot.textContent=name==='gallery'?'Component Gallery':'PCB Workbench';window.dispatchEvent(new CustomEvent('studio:appchange',{detail:{app:name,runtime:'http-injection'}}));}).catch(function(err){appMount.innerHTML='<section style="padding:20px;color:#fda4af"><h2>Unable to load '+name+'</h2><p>'+String(err.message)+'</p><p>Use a local HTTP server, or open the project through index.html with file:// fallback enabled.</p></section>';console.error(err);});
}
function loadShell(){
 if(localMode){localStart(queryApp());return;}
 return Promise.all(['header.html','footer.html'].map(function(url){return fetch(url).then(function(r){if(!r.ok)throw new Error('Could not load '+url);return r.text();}).then(function(html){var d=new DOMParser().parseFromString(html,'text/html');Array.prototype.forEach.call(d.querySelectorAll('style'),function(n){var s=document.createElement('style');s.textContent=n.textContent;document.head.appendChild(s);});return {url:url,body:d.body.innerHTML};});})).then(function(parts){headerMount.innerHTML=parts[0].body;footerMount.innerHTML=parts[1].body;return loadApp(queryApp(),false);}).catch(function(err){appMount.textContent='Shell loading failed: '+err.message;console.error(err);});
}
document.addEventListener('click',function(e){var a=e.target.closest('a[data-app]');if(!a)return;if(localMode)return;e.preventDefault();loadApp(a.getAttribute('data-app'),true);});
window.addEventListener('popstate',function(){if(!localMode)loadApp(queryApp(),false);else localStart(queryApp());});
window.addEventListener('studio:navigate',function(e){if(e.detail&&e.detail.app)loadApp(e.detail.app,true);});
loadShell();
})();
