(function(global){
'use strict';
if(global.StudioDB){global.StudioDBBridge=global.StudioDB;return;}
var pending=Object.create(null),seq=0;
global.addEventListener('message',function(e){var m=e.data;if(!m||m.type!=='studio-db:response'||!pending[m.id])return;var p=pending[m.id];delete pending[m.id];if(m.error)p.reject(new Error(m.error));else p.resolve(m.result);});
function request(method,args){return new Promise(function(resolve,reject){var id='db-'+(++seq)+'-'+Date.now();pending[id]={resolve:resolve,reject:reject};try{global.parent.postMessage({type:'studio-db:request',id:id,method:method,args:args||[]},'*');}catch(e){delete pending[id];reject(e);}});}
global.StudioDBBridge={getComponents:function(){return request('getComponents');},listAssets:function(includeDeleted){return request('listAssets',[!!includeDeleted]);},putAsset:function(x){return request('putAsset',[x]);},softDeleteAsset:function(id){return request('softDeleteAsset',[id]);},restoreAsset:function(id){return request('restoreAsset',[id]);},exportJSON:function(){return request('exportJSON');},importJSON:function(x){return request('importJSON',[x]);}};
})(window);
