(function(global){
'use strict';
var DB_NAME='scifi-designer-studio',DB_VERSION=1, memory={components:[],assets:[],tags:[],settings:[]},dbPromise=null;
var seed=global.STUDIO_DATABASE_SEED||{components:[],assets:[],tags:[]};
function clone(v){return JSON.parse(JSON.stringify(v));}
function openDb(){
 if(!('indexedDB' in global)) return Promise.reject(new Error('IndexedDB unavailable'));
 if(dbPromise) return dbPromise;
 dbPromise=new Promise(function(resolve,reject){
  try{var req=indexedDB.open(DB_NAME,DB_VERSION);
   req.onupgradeneeded=function(){var d=req.result;['components','assets','tags','settings'].forEach(function(s){if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'});});};
   req.onsuccess=function(){resolve(req.result);};req.onerror=function(){reject(req.error||new Error('IndexedDB open failed'));};
  }catch(e){reject(e);}
 });
 return dbPromise;
}
function storageGet(){try{var raw=localStorage.getItem(DB_NAME);return raw?JSON.parse(raw):null;}catch(e){return null;}}
function storageSet(data){try{localStorage.setItem(DB_NAME,JSON.stringify(data));return true;}catch(e){return false;}}
function all(store){
 return openDb().then(function(d){return new Promise(function(resolve,reject){var tx=d.transaction(store,'readonly'),r=tx.objectStore(store).getAll();r.onsuccess=function(){resolve(r.result||[]);};r.onerror=function(){reject(r.error);};});}).catch(function(){
  var s=storageGet();return s&&Array.isArray(s[store])?s[store]:memory[store]||[];
 });
}
function put(store,item){
 if(!item||!item.id) return Promise.reject(new Error('A stable record id is required'));
 var value=clone(item);
 return openDb().then(function(d){return new Promise(function(resolve,reject){var tx=d.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=function(){resolve(value);};tx.onerror=function(){reject(tx.error);};});}).catch(function(){
  var s=storageGet()||clone(memory);var a=s[store]||(s[store]=[]);var i=a.findIndex(function(x){return x.id===value.id;});if(i<0)a.push(value);else a[i]=value;memory=s;storageSet(s);return value;
 });
}
function ensureSeed(){
 return all('components').then(function(items){if(items.length||!seed.components.length)return items;return Promise.all(seed.components.map(function(x){return put('components',x);})).then(function(){return all('components');});});
}
function getComponents(){return ensureSeed();}
function listAssets(includeDeleted){return all('assets').then(function(a){return includeDeleted?a:a.filter(function(x){return !x.deleted;});});}
function softDeleteAsset(id){return listAssets(true).then(function(a){var x=a.find(function(v){return v.id===id;});if(!x)throw new Error('Asset not found');x.deleted=true;x.updatedAt=new Date().toISOString();return put('assets',x);});}
function restoreAsset(id){return listAssets(true).then(function(a){var x=a.find(function(v){return v.id===id;});if(!x)throw new Error('Asset not found');x.deleted=false;x.updatedAt=new Date().toISOString();return put('assets',x);});}
function exportJSON(){return Promise.all([all('components'),all('assets'),all('tags'),all('settings')]).then(function(v){return {schemaVersion:1,exportedAt:new Date().toISOString(),components:v[0],assets:v[1],tags:v[2],settings:v[3]};});}
function importJSON(data){
 if(!data||data.schemaVersion!==1) return Promise.reject(new Error('Unsupported database schema'));
 var groups=['components','assets','tags','settings'];
 return Promise.all(groups.map(function(k){return Promise.all((Array.isArray(data[k])?data[k]:[]).map(function(x){return put(k,x);}));}));
}
var api={getComponents:getComponents,listAssets:listAssets,putAsset:function(x){return put('assets',x);},softDeleteAsset:softDeleteAsset,restoreAsset:restoreAsset,exportJSON:exportJSON,importJSON:importJSON};
global.StudioDB=api;
global.addEventListener('message',function(event){
 var m=event.data;if(!m||m.type!=='studio-db:request'||!event.source)return;
 var frame=global.__studioAppFrame;
 if(!frame||event.source!==frame.contentWindow)return;
 var method=api[m.method];if(typeof method!=='function')return;
 Promise.resolve().then(function(){return method.apply(api,m.args||[]);}).then(function(result){event.source.postMessage({type:'studio-db:response',id:m.id,result:result},'*');}).catch(function(err){event.source.postMessage({type:'studio-db:response',id:m.id,error:String(err&&err.message||err)},'*');});
});
})(window);
