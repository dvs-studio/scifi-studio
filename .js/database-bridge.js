(function(global){
'use strict';
if(global.StudioDB)return;
var seq=0,pending=Object.create(null);
global.addEventListener('message',function(event){
 var msg=event.data;if(!msg||msg.type!=='sfd:database:response'||!pending[msg.id])return;
 var task=pending[msg.id];delete pending[msg.id];if(msg.error)task.reject(new Error(msg.error));else task.resolve(msg.value);
});
function call(method,args){return new Promise(function(resolve,reject){
 var id='sfd-'+(++seq)+'-'+Date.now();pending[id]={resolve:resolve,reject:reject};
 global.parent.postMessage({type:'sfd:database:request',id:id,method:method,args:args||[]},'*');
 });}
var methods=['listAssets','saveAsset','deleteAsset','restoreAsset','purgeAsset','listProjects','saveProject','loadProject',
 'listTags','saveTag','listComponents','saveComponent','listContactPads','saveContactPad','listFootprints','saveFootprint',
 'listSettings','saveSetting','reportMissingComponents','listHistory','restoreFromHistory','listRevisions','restoreRevision','resolveConflict',
 'exportAll','exportPublic','importAll','mergeRemoteData','listSyncState','syncOnline','connectLibraryFile','disconnectLibraryFile','refreshBoundFile','getStorageStatus'];
var api={};
methods.forEach(function(name){api[name]=function(){return call(name,Array.prototype.slice.call(arguments));};});
global.StudioDB=api;
})(window);
