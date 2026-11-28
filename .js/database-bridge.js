(function(global){
'use strict';
if(global.StudioDB)return;
var seq=0,pending=Object.create(null);
global.addEventListener('message',function(event){
 var msg=event.data;if(!msg||msg.type!=='sfd:database:response'||!pending[msg.id])return;
 var task=pending[msg.id];delete pending[msg.id];if(msg.error)task.reject(new Error(msg.error));else task.resolve(msg.value);
});
function call(method,args){return new Promise(function(resolve,reject){var id='sfd-'+(++seq)+'-'+Date.now();pending[id]={resolve:resolve,reject:reject};global.parent.postMessage({type:'sfd:database:request',id:id,method:method,args:args||[]},'*');});}
global.StudioDB={listAssets:function(includeDeleted){return call('listAssets',[!!includeDeleted]);},saveAsset:function(item){return call('saveAsset',[item]);},deleteAsset:function(id){return call('deleteAsset',[id]);},restoreAsset:function(id){return call('restoreAsset',[id]);},saveProject:function(item){return call('saveProject',[item]);},listProjects:function(){return call('listProjects');},loadProject:function(id){return call('loadProject',[id]);},listTags:function(){return call('listTags');},saveTag:function(item){return call('saveTag',[item]);},listContactPads:function(assetId){return call('listContactPads',[assetId]);},saveContactPad:function(item){return call('saveContactPad',[item]);},listFootprints:function(assetId){return call('listFootprints',[assetId]);},saveFootprint:function(item){return call('saveFootprint',[item]);},listSettings:function(){return call('listSettings');},saveSetting:function(item){return call('saveSetting',[item]);},exportAll:function(){return call('exportAll');},importAll:function(data){return call('importAll',[data]);}};
})(window);
