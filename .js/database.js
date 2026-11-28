(function(global){
'use strict';
var NAME='sfd-studio-library',VERSION=1;
var stores=['assets','projects','tags','contactPads','footprints','settings'];
var fallback={assets:[],projects:[],tags:[],contactPads:[],footprints:[],settings:[]};
var memoryState=copy(fallback);
var dbPromise=null;
function copy(value){return JSON.parse(JSON.stringify(value));}
function localRead(){try{var raw=localStorage.getItem(NAME);return raw?JSON.parse(raw):memoryState;}catch(e){return memoryState;}}
function localWrite(data){memoryState=data;try{localStorage.setItem(NAME,JSON.stringify(data));return true;}catch(e){return false;}}
function open(){
 if(!global.indexedDB)return Promise.reject(new Error('IndexedDB unavailable'));
 if(dbPromise)return dbPromise;
 dbPromise=new Promise(function(resolve,reject){
  try{
   var req=indexedDB.open(NAME,VERSION);
   req.onupgradeneeded=function(){var d=req.result;stores.forEach(function(name){if(!d.objectStoreNames.contains(name))d.createObjectStore(name,{keyPath:'id'});});};
   req.onsuccess=function(){resolve(req.result);};
   req.onerror=function(){reject(req.error||new Error('Database open failed'));};
  }catch(error){reject(error);}
 });
 return dbPromise;
}
function list(store){
 return open().then(function(d){return new Promise(function(resolve,reject){var tx=d.transaction(store,'readonly'),req=tx.objectStore(store).getAll();req.onsuccess=function(){resolve(req.result||[]);};req.onerror=function(){reject(req.error);};});})
 .catch(function(){var data=localRead();return Array.isArray(data[store])?data[store]:[];});
}
function put(store,record){
 if(!record||typeof record.id!=='string'||!record.id.trim())return Promise.reject(new Error('Every record needs a stable string id.'));
 var item=copy(record);
 return open().then(function(d){return new Promise(function(resolve,reject){var tx=d.transaction(store,'readwrite');tx.objectStore(store).put(item);tx.oncomplete=function(){resolve(item);};tx.onerror=function(){reject(tx.error);};});})
 .catch(function(){var data=localRead(),items=data[store]||(data[store]=[]),index=items.findIndex(function(x){return x.id===item.id;});if(index<0)items.push(item);else items[index]=item;localWrite(data);return item;});
}
function remove(store,id){
 return open().then(function(d){return new Promise(function(resolve,reject){var tx=d.transaction(store,'readwrite');tx.objectStore(store).delete(id);tx.oncomplete=function(){resolve(true);};tx.onerror=function(){reject(tx.error);};});})
 .catch(function(){var data=localRead();data[store]=(data[store]||[]).filter(function(x){return x.id!==id;});localWrite(data);return true;});
}
function stamp(record){var now=new Date().toISOString();return Object.assign({},record,{createdAt:record.createdAt||now,updatedAt:now});}
function listAssets(includeDeleted){return list('assets').then(function(items){return items.filter(function(x){return includeDeleted||!x.deleted;}).sort(function(a,b){return (b.updatedAt||'').localeCompare(a.updatedAt||'');});});}
function saveAsset(asset){return put('assets',stamp(Object.assign({deleted:false,tags:[]},asset)));}
function deleteAsset(id){return list('assets').then(function(items){var item=items.find(function(x){return x.id===id;});if(!item)throw new Error('Image asset not found.');item.deleted=true;return put('assets',stamp(item));});}
function restoreAsset(id){return list('assets').then(function(items){var item=items.find(function(x){return x.id===id;});if(!item)throw new Error('Image asset not found.');item.deleted=false;return put('assets',stamp(item));});}
function saveProject(project){return put('projects',stamp(Object.assign({kind:'board-project',version:1},project)));}
function listProjects(){return list('projects').then(function(items){return items.sort(function(a,b){return (b.updatedAt||'').localeCompare(a.updatedAt||'');});});}
function loadProject(id){return list('projects').then(function(items){return items.find(function(x){return x.id===id;})||null;});}
function listTags(){return list('tags');}
function saveTag(record){return put('tags',stamp(record));}
function listContactPads(assetId){return list('contactPads').then(function(items){return assetId?items.filter(function(x){return x.assetId===assetId;}):items;});}
function saveContactPad(record){return put('contactPads',stamp(record));}
function listFootprints(assetId){return list('footprints').then(function(items){return assetId?items.filter(function(x){return x.assetId===assetId;}):items;});}
function saveFootprint(record){return put('footprints',stamp(record));}
function listSettings(){return list('settings');}
function saveSetting(record){return put('settings',stamp(record));}
function exportAll(){
 return Promise.all(stores.map(list)).then(function(groups){var result={schemaVersion:1,product:'Sci-Fi Designer Studio',exportedAt:new Date().toISOString()};stores.forEach(function(name,index){result[name]=groups[index];});return result;});
}
function importAll(data){
 if(!data||data.schemaVersion!==1)return Promise.reject(new Error('Unsupported library export. Expected schema version 1.'));
 return Promise.all(stores.map(function(name){var items=Array.isArray(data[name])?data[name]:[];return Promise.all(items.map(function(item){return put(name,item);}));}));
}
global.StudioDB={listAssets:listAssets,saveAsset:saveAsset,deleteAsset:deleteAsset,restoreAsset:restoreAsset,saveProject:saveProject,listProjects:listProjects,loadProject:loadProject,listTags:listTags,saveTag:saveTag,listContactPads:listContactPads,saveContactPad:saveContactPad,listFootprints:listFootprints,saveFootprint:saveFootprint,listSettings:listSettings,saveSetting:saveSetting,exportAll:exportAll,importAll:importAll};
})(window);
