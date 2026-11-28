(function(global){
'use strict';
var root=document.getElementById('asset-gallery');if(!root)return;
var selected=null,filter='all',search='',sort='recent',assets=[];
var controller=new AbortController();
function db(){return global.StudioDB||(global.parent&&global.parent.StudioDB);}
function message(text){var el=root.querySelector('#gallery-message');el.textContent=text;el.hidden=false;clearTimeout(message.timer);message.timer=setTimeout(function(){el.hidden=true;},2600);}
function category(asset){return asset.category||'other';}
function refresh(){var api=db();if(!api){message('Shared library is not available.');return;}api.listAssets(false).then(function(list){assets=list;render();}).catch(function(error){message('Could not read library: '+error.message);});}
function render(){
 var grid=root.querySelector('#asset-grid'),query=search.toLowerCase();
 var shown=assets.filter(function(a){var matches=filter==='all'||category(a)===filter;var text=(a.name+' '+(a.tags||[]).join(' ')+' '+category(a)).toLowerCase();return matches&&text.indexOf(query)>=0;});
 shown.sort(function(a,b){return sort==='name'?a.name.localeCompare(b.name):(b.updatedAt||'').localeCompare(a.updatedAt||'');});
 root.querySelector('#count-all').textContent=assets.length;root.querySelector('#count-components').textContent=assets.filter(function(a){return category(a)==='components';}).length;
 root.querySelector('#count-surfaces').textContent=assets.filter(function(a){return category(a)==='surfaces';}).length;root.querySelector('#count-other').textContent=assets.filter(function(a){return !['components','surfaces'].includes(category(a));}).length;
 root.querySelector('#gallery-result-count').textContent=shown.length+' assets';root.querySelector('#gallery-active-filter').textContent=' / '+filter;grid.innerHTML='';
 if(!shown.length){var empty=document.createElement('div');empty.className='gallery-empty';var mark=document.createElement('span');mark.className='empty-mark';mark.textContent='＋';var heading=document.createElement('strong');heading.textContent=assets.length?'No matching images':'Your image library starts here';var detail=document.createElement('p');detail.textContent=assets.length?'Try another search or category.':'Import transparent PNG component artwork, board surfaces, or other reusable images.';empty.append(mark,heading,detail);grid.appendChild(empty);}
 shown.forEach(function(asset){var card=document.createElement('article');card.className='asset-card'+(selected===asset.id?' selected':'');var preview=document.createElement('div');preview.className='asset-preview';var image=document.createElement('img');image.src=asset.pngData||asset.path||'';image.alt=asset.name;preview.appendChild(image);var title=document.createElement('strong');title.className='asset-card-title';title.textContent=asset.name;var meta=document.createElement('div');meta.className='asset-card-meta';var group=document.createElement('span');group.textContent=category(asset);var dimensions=document.createElement('span');dimensions.textContent=asset.width&&asset.height?asset.width+'×'+asset.height:'PNG';meta.append(group,dimensions);card.append(preview,title,meta);card.addEventListener('click',function(){selected=asset.id;render();});grid.appendChild(card);});
 renderInspector();
}
function renderInspector(){
 var host=root.querySelector('#asset-inspector'),asset=assets.find(function(a){return a.id===selected;});
 if(!asset){host.innerHTML='<div class="inspector-empty"><span>◈</span><strong>No asset selected</strong><p>Select an image to review its metadata and file details.</p></div>';return;}
 host.innerHTML='';var preview=document.createElement('div');preview.className='selected-preview';var img=document.createElement('img');img.src=asset.pngData||asset.path||'';img.alt=asset.name;preview.appendChild(img);host.appendChild(preview);
 var name=document.createElement('input');name.className='asset-name-input';name.value=asset.name;name.setAttribute('aria-label','Asset name');host.appendChild(name);
 var field=document.createElement('label');field.className='asset-field';field.textContent='Collection';var select=document.createElement('select');[['components','Components'],['surfaces','Surfaces'],['other','Other']].forEach(function(pair){var option=document.createElement('option');option.value=pair[0];option.textContent=pair[1];select.appendChild(option);});select.value=category(asset);field.appendChild(select);host.appendChild(field);
 var tagField=document.createElement('label');tagField.className='asset-field';tagField.textContent='Tags';var tags=document.createElement('input');tags.value=(asset.tags||[]).join(', ');tags.placeholder='copper, connector, board…';tagField.appendChild(tags);host.appendChild(tagField);
 var size=document.createElement('div');size.className='asset-size';size.textContent=(asset.width||'?')+' × '+(asset.height||'?')+' px\n'+(asset.fileName||asset.id);host.appendChild(size);
 var actions=document.createElement('div');actions.className='asset-inspector-actions';var save=document.createElement('button');save.textContent='Save details';var remove=document.createElement('button');remove.textContent='Archive';remove.className='danger';actions.append(save,remove);host.appendChild(actions);
 save.addEventListener('click',function(){db().saveAsset(Object.assign({},asset,{name:name.value.trim()||asset.name,category:select.value,tags:tags.value.split(',').map(function(t){return t.trim();}).filter(Boolean)})).then(function(){message('Asset details saved.');refresh();});});
 remove.addEventListener('click',function(){db().deleteAsset(asset.id).then(function(){selected=null;message('Asset archived.');refresh();});});
}
function readPng(file){return new Promise(function(resolve,reject){var reader=new FileReader();reader.onload=function(){var image=new Image();image.onload=function(){resolve({id:'asset-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:file.name.replace(/\.png$/i,''),fileName:file.name,category:'other',tags:[],pngData:reader.result,width:image.naturalWidth,height:image.naturalHeight,mimeType:'image/png',deleted:false});};image.onerror=function(){reject(new Error('Could not decode '+file.name));};image.src=reader.result;};reader.onerror=function(){reject(reader.error||new Error('File read failed'));};reader.readAsDataURL(file);});}
function importFiles(files){var pngs=Array.prototype.filter.call(files,function(file){return file.type==='image/png'||/\.png$/i.test(file.name);});if(!pngs.length){message('Choose PNG images to import.');return;}Promise.all(pngs.map(readPng)).then(function(records){return Promise.all(records.map(function(record){return db().saveAsset(record);}));}).then(function(){selected=null;message(pngs.length+' PNG image(s) added to the shared library.');refresh();}).catch(function(error){message('Import failed: '+error.message);});}
function exportLibrary(){db().exportAll().then(function(data){var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sci-fi-designer-library.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);message('Library export created.');}).catch(function(error){message('Export failed: '+error.message);});}
function importLibrary(file){var reader=new FileReader();reader.onload=function(){try{var data=JSON.parse(reader.result);db().importAll(data).then(function(){selected=null;message('Library records imported.');refresh();}).catch(function(error){message('Import failed: '+error.message);});}catch(error){message('The selected file is not valid library JSON.');}};reader.readAsText(file);}
root.addEventListener('click',function(e){var button=e.target.closest('[data-filter]');if(button){filter=button.getAttribute('data-filter');root.querySelectorAll('[data-filter]').forEach(function(b){b.classList.toggle('active',b===button);});render();}},{signal:controller.signal});
root.querySelector('#asset-search').addEventListener('input',function(e){search=e.target.value;render();},{signal:controller.signal});
root.querySelector('#gallery-sort').addEventListener('change',function(e){sort=e.target.value;render();},{signal:controller.signal});
root.querySelector('#asset-upload').addEventListener('change',function(e){if(e.target.files.length)importFiles(e.target.files);e.target.value='';},{signal:controller.signal});
root.querySelector('#export-library').addEventListener('click',exportLibrary,{signal:controller.signal});
root.querySelector('#library-import').addEventListener('change',function(e){if(e.target.files[0])importLibrary(e.target.files[0]);e.target.value='';},{signal:controller.signal});
global.addEventListener('studio:appwillchange',function(){controller.abort();},{once:true});
refresh();
})(window);
