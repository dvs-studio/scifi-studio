/* Sci-Fi Designer Studio — persistent local-first library database.
 * IndexedDB is the browser source of truth. A user-selected .sfdlib.json file can
 * be connected for portable folder-based persistence; online sync uses an
 * optional server adapter implementing the documented GET/POST JSON contract.
 */
(function (global) {
  'use strict';
  var NAME = 'sfd-studio-library', VERSION = 4;
  var EXPORT_STORES = ['assets','projects','tags','components','contactPads','footprints','settings','revisions','history'];
  var INTERNAL_STORES = ['syncQueue','conflicts','fileBindings'];
  var ALL_STORES = EXPORT_STORES.concat(INTERNAL_STORES);
  var fallback = {};
  ALL_STORES.forEach(function (name) { fallback[name] = []; });
  var memoryState = clone(fallback), dbPromise = null, boundFileHandle = null, fileWriteTimer = null, fileWriteError = '', onlineSyncTimer = null, onlineSyncInFlight = false, onlineSyncRequested = false, onlineSyncError = '';
  function clone(value) {
    if (typeof global.structuredClone === 'function') {
      try { return global.structuredClone(value); } catch (ignore) {}
    }
    try { return JSON.parse(JSON.stringify(value)); } catch (ignore2) { return value; }
  }
  function localRead() {
    try { var raw = global.localStorage.getItem(NAME); return raw ? Object.assign(clone(fallback), JSON.parse(raw)) : clone(memoryState); }
    catch (error) { return clone(memoryState); }
  }
  function localWrite(data) {
    memoryState = clone(data);
    try { global.localStorage.setItem(NAME, JSON.stringify(data)); return true; }
    catch (error) { return false; }
  }
  function open() {
    if (!global.indexedDB) return Promise.reject(new Error('IndexedDB is unavailable.'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      try {
        var request = global.indexedDB.open(NAME, VERSION);
        request.onupgradeneeded = function () {
          var db = request.result;
          ALL_STORES.forEach(function (name) {
            if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
          });
        };
        request.onsuccess = function () {
          var db = request.result;
          db.onversionchange = function () { db.close(); dbPromise = null; };
          resolve(db);
          if (global.navigator && global.navigator.storage && global.navigator.storage.persist) {
            global.navigator.storage.persist().catch(function () {});
          }
        };
        request.onerror = function () { dbPromise = null; reject(request.error || new Error('Database open failed.')); };
        request.onblocked = function () { dbPromise = null; reject(new Error('Database upgrade is blocked by another open tab. Close older studio tabs and retry.')); };
      } catch (error) { dbPromise = null; reject(error); }
    });
    return dbPromise;
  }
  function readAll(store) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readonly'), req = tx.objectStore(store).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error || new Error('Could not read ' + store)); };
      });
    }).catch(function () {
      var data = localRead(); return Array.isArray(data[store]) ? data[store] : [];
    });
  }
  function readOne(store, id) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(store, 'readonly').objectStore(store).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      var data = localRead(), items = data[store] || [];
      return items.find(function (item) { return item.id === id; }) || null;
    });
  }
  function rawPut(store, record) {
    if (!record || typeof record.id !== 'string' || !record.id.trim()) return Promise.reject(new Error('Every database record needs a stable string id.'));
    var item = clone(record);
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(item);
        tx.oncomplete = function () { resolve(item); };
        tx.onerror = function () { reject(tx.error || new Error('Could not save ' + store)); };
      });
    }).catch(function () {
      var data = localRead(), items = data[store] || (data[store] = []), index = items.findIndex(function (x) { return x.id === item.id; });
      if (index < 0) items.push(item); else items[index] = item;
      localWrite(data); return item;
    });
  }
  function rawDelete(store, id) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(id);
        tx.oncomplete = function () { resolve(true); }; tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      var data = localRead(); data[store] = (data[store] || []).filter(function (x) { return x.id !== id; }); localWrite(data); return true;
    });
  }
  function timestamp() { return new Date().toISOString(); }
  function stamp(record) {
    var now = timestamp();
    return Object.assign({}, record, { createdAt: record.createdAt || now, updatedAt: now,
      revision: Math.max(0, Number(record.revision) || 0) + 1, syncStatus: 'pending' });
  }
  function queueSync(entityType, id, operation, payload) {
    var record = { id: entityType + ':' + id, entityType: entityType, entityId: id,
      operation: operation, payload: clone(payload || null), updatedAt: timestamp(), status: 'pending' };
    return rawPut('syncQueue', record);
  }
  function scheduleFileWrite() {
    if (fileWriteTimer) global.clearTimeout(fileWriteTimer);
    fileWriteTimer = global.setTimeout(function () {
      fileWriteTimer = null;
      writeBoundFile().catch(function (error) { fileWriteError = error.message || String(error); });
    }, 650);
  }
  function getBoundHandle() {
    if (boundFileHandle) return Promise.resolve(boundFileHandle);
    return readOne('fileBindings', 'primary').then(function (record) { boundFileHandle = record && record.handle || null; return boundFileHandle; });
  }
  function writeBoundFile() {
    return getBoundHandle().then(function (handle) {
      if (!handle || typeof handle.createWritable !== 'function') return false;
      return handle.queryPermission({ mode: 'readwrite' }).then(function (permission) {
        if (permission !== 'granted') throw new Error('The connected library file needs write permission again. Reconnect it from the Gallery.');
        return exportAll().then(function (data) { return handle.createWritable().then(function (writer) {
          return writer.write(JSON.stringify(data, null, 2)).then(function () { return writer.close(); });
        }); });
      });
    }).then(function (result) { fileWriteError = ''; return !!result; });
  }
  function scheduleOnlineSync() {
    if (onlineSyncTimer) global.clearTimeout(onlineSyncTimer);
    onlineSyncTimer = global.setTimeout(function () {
      onlineSyncTimer = null;
      if (!global.navigator || !global.navigator.onLine) return;
      if (onlineSyncInFlight) { onlineSyncRequested = true; return; }
      readOne('settings', 'online-sync-endpoint').then(function (record) {
        if (!record || !record.value) return;
        onlineSyncInFlight = true;
        syncOnline(record.value).catch(function (error) {
          onlineSyncError = error && error.message ? error.message : String(error);
        }).then(function () {
          onlineSyncInFlight = false;
          if (onlineSyncRequested) { onlineSyncRequested = false; scheduleOnlineSync(); }
        });
      }).catch(function () {});
    }, 1400);
  }
  if (global.addEventListener) global.addEventListener('online', scheduleOnlineSync);
  global.setTimeout(scheduleOnlineSync, 1200);
  function saveWithRevision(store, record, reason) {
    return readOne(store, record.id).then(function (previous) {
      var item = stamp(record);
      var save = previous ? rawPut('revisions', { id: 'rev-' + store + '-' + record.id + '-' + timestamp().replace(/[^0-9]/g, ''),
        store: store, targetId: record.id, reason: reason || 'edit', createdAt: timestamp(), snapshot: clone(previous) }) : Promise.resolve();
      return save.then(function () { return rawPut(store, item); }).then(function () {
        return queueSync(store, item.id, item.deleted ? 'delete' : 'upsert', item).then(function () { scheduleFileWrite(); scheduleOnlineSync(); return item; });
      });
    });
  }
  function listAssets(includeDeleted) {
    return readAll('assets').then(function (items) {
      return items.filter(function (x) { return includeDeleted || (!x.deleted && x.visibility !== 'hidden'); })
        .sort(function (a,b) { return (b.updatedAt || '').localeCompare(a.updatedAt || ''); });
    });
  }
  function saveAsset(asset) {
    var item = Object.assign({ deleted: false, tags: [], visibility: 'private', description: '', usage: '' }, asset);
    return saveWithRevision('assets', item, 'asset-edit');
  }
  function deleteAsset(id) {
    return readOne('assets', id).then(function (item) {
      if (!item) throw new Error('Image asset not found.');
      item.deleted = true; item.deletedAt = timestamp(); item.previousVisibility = item.visibility || 'private'; item.visibility = 'hidden';
      return saveWithRevision('assets', item, 'moved-to-recycle-bin');
    });
  }
  function restoreAsset(id) {
    return readOne('assets', id).then(function (item) {
      if (!item) throw new Error('Image asset not found.');
      item.deleted = false; item.deletedAt = null; item.visibility = item.previousVisibility || 'private'; delete item.previousVisibility;
      return saveWithRevision('assets', item, 'restored-from-recycle-bin');
    });
  }
  function purgeAsset(id) {
    return Promise.all([readOne('assets', id), readAll('components'), readAll('contactPads'), readAll('footprints')]).then(function (groups) {
      var asset = groups[0]; if (!asset) throw new Error('Image asset not found.');
      if (!asset.deleted) throw new Error('Move the component to the recycle bin before permanently removing it.');
      var relatedComponents = groups[1].filter(function (x) { return x.assetId === id; });
      var pads = groups[2].filter(function (x) { return x.assetId === id; });
      var feet = groups[3].filter(function (x) { return x.assetId === id; });
      var entry = { id: 'history-' + id + '-' + Date.now().toString(36), kind: 'purged-component',
        name: asset.name || 'Unnamed component', icon: asset.thumbnail || asset.pngData || null,
        purgedAt: timestamp(), recoverable: true, asset: clone(asset),
        components: clone(relatedComponents), contactPads: clone(pads), footprints: clone(feet) };
      return rawPut('history', entry).then(function () {
        return Promise.all([rawDelete('assets', id)].concat(relatedComponents.map(function (x) { return rawDelete('components', x.id); }),
          pads.map(function (x) { return rawDelete('contactPads', x.id); }), feet.map(function (x) { return rawDelete('footprints', x.id); })));
      }).then(function () { return queueSync('assets', id, 'purge', { id: id, name: entry.name }).then(function () { scheduleFileWrite(); scheduleOnlineSync(); return entry; }); });
    });
  }
  function listHistory() { return readAll('history').then(function (items) { return items.sort(function (a,b) { return (b.purgedAt || b.createdAt || '').localeCompare(a.purgedAt || a.createdAt || ''); }); }); }
  function restoreFromHistory(historyId) {
    return readOne('history', historyId).then(function (entry) {
      if (!entry || !entry.recoverable || !entry.asset) throw new Error('This history entry cannot restore a component.');
      var asset = Object.assign({}, entry.asset, { deleted: false, deletedAt: null, visibility: 'private' });
      return Promise.all([rawPut('assets', asset)].concat((entry.components || []).map(rawPut.bind(null, 'components')),
        (entry.contactPads || []).map(rawPut.bind(null, 'contactPads')), (entry.footprints || []).map(rawPut.bind(null, 'footprints'))))
        .then(function () { return queueSync('assets', asset.id, 'upsert', asset); })
        .then(function () { entry.recoveredAt = timestamp(); entry.recoverable = false; return rawPut('history', entry); })
        .then(function () { scheduleFileWrite(); scheduleOnlineSync(); return asset; });
    });
  }
  function listProjects() { return readAll('projects').then(function (items) { return items.sort(function(a,b){return (b.updatedAt||'').localeCompare(a.updatedAt||'');}); }); }
  function saveProject(project) { return saveWithRevision('projects', Object.assign({ kind:'board-project', version:4 }, project), 'project-edit'); }
  function loadProject(id) { return readOne('projects', id); }
  function saveTag(record) { return saveWithRevision('tags', record, 'tag-edit'); }
  function listTags() { return readAll('tags'); }
  function listComponents(includeDeleted) { return readAll('components').then(function (items) { return items.filter(function (x) { return includeDeleted || !x.deleted; }); }); }
  function saveComponent(record) { return saveWithRevision('components', Object.assign({ published:false, visibility:'private', description:'', usage:'' }, record), 'component-edit'); }
  function listContactPads(assetId) { return readAll('contactPads').then(function(items){return assetId?items.filter(function(x){return x.assetId===assetId;}):items;}); }
  function padOverlaps(a,b) {
    var ar = Math.max(.001, Number(a.radius || a.size || .016) / 2), br = Math.max(.001, Number(b.radius || b.size || .016) / 2);
    return Math.hypot(Number(a.x)-Number(b.x), Number(a.y)-Number(b.y)) < ar + br - 1e-5;
  }
  function saveContactPad(record) {
    if (!record.assetId) return Promise.reject(new Error('A contact pad must belong to a component asset.'));
    var item = Object.assign({ shape:'circle', radius:.012 }, record);
    if (![item.x,item.y].every(function(v){return Number.isFinite(Number(v)) && Number(v)>=0 && Number(v)<=1;}))
      return Promise.reject(new Error('Contact-pad coordinates must be normalized between 0 and 1.'));
    return readOne('contactPads', item.id).then(function(previous){item=Object.assign({},previous||{pathId:'primary'},item);if(!item.pathId)item.pathId='primary';return listContactPads(item.assetId);}).then(function (siblings) {
      var collision = siblings.find(function (other) {
        if (other.id === item.id || other.pathId !== item.pathId || !padOverlaps(item, other)) return false;
        return !(item.connectionStyle === 'merged-square' && other.connectionStyle === 'merged-square' &&
          item.mergeGroupId && item.mergeGroupId === other.mergeGroupId && Math.hypot(Number(item.x)-Number(other.x),Number(item.y)-Number(other.y)) <= .004);
      });
      if (collision) throw new Error('Contact pads in the same path cannot overlap. Move this pad or explicitly join a merged-square contact group.');
      return saveWithRevision('contactPads', item, 'contact-pad-edit');
    });
  }
  function listFootprints(assetId) { return readAll('footprints').then(function(items){return assetId?items.filter(function(x){return x.assetId===assetId;}):items;}); }
  function saveFootprint(record) {
    if (!record.assetId) return Promise.reject(new Error('A footprint must be linked to a component asset.'));
    var item = Object.assign({ units:'mm', geometry:{ type:'rect', x:0, y:0, width:10, height:6 }, labels:[] }, record);
    if (item.geometry && (!Number.isFinite(Number(item.geometry.width)) || !Number.isFinite(Number(item.geometry.height)) ||
      Number(item.geometry.width) <= 0 || Number(item.geometry.height) <= 0)) return Promise.reject(new Error('Footprint width and height must be positive.'));
    return saveWithRevision('footprints', item, 'vector-footprint-edit');
  }
  function listSettings() { return readAll('settings'); }
  function saveSetting(record) { return rawPut('settings', stamp(record)).then(function(item){scheduleFileWrite();if(record.id!=='online-sync-endpoint')scheduleOnlineSync();return item;}); }
  function reportMissingComponents(projectId, missingItems) {
    return rawPut('settings', { id:'missing-components:' + (projectId || 'unsaved'), projectId:projectId || null,
      items:clone(missingItems || []), checkedAt:timestamp() });
  }
  function listRevisions(targetId) { return readAll('revisions').then(function(items){return targetId?items.filter(function(x){return x.targetId===targetId;}):items;}); }
  function restoreRevision(revisionId) {
    return readOne('revisions', revisionId).then(function(rev) {
      if (!rev) throw new Error('Revision not found.');
      return rawPut(rev.store, Object.assign({}, rev.snapshot, { updatedAt:timestamp(), syncStatus:'pending' }))
        .then(function(item){return queueSync(rev.store,item.id,'upsert',item);}).then(function(){scheduleFileWrite();scheduleOnlineSync();return rev.snapshot;});
    });
  }
  function exportAll() {
    return Promise.all(EXPORT_STORES.map(readAll)).then(function(groups) {
      var data = { format:'sfd-studio-library', schemaVersion:4, product:'Sci-Fi Designer Studio',
        exportedAt:timestamp(), stores:{} };
      EXPORT_STORES.forEach(function(name,index){data.stores[name]=groups[index];data[name]=groups[index];});
      return data;
    });
  }
  function exportPublic() {
    return Promise.all(['assets','components','contactPads','footprints','tags'].map(readAll)).then(function(groups) {
      var publicAssets = groups[0].filter(function(item){return !item.deleted && item.visibility === 'public';});
      var ids = Object.create(null); publicAssets.forEach(function(item){ids[item.id]=true;});
      var publicComponents = groups[1].filter(function(item){return !item.deleted && (item.published || item.visibility === 'public') && ids[item.assetId];});
      var payload = { format:'sfd-studio-public-library', schemaVersion:4, product:'Sci-Fi Designer Studio', exportedAt:timestamp(), stores:{
        assets:publicAssets, components:publicComponents,
        contactPads:groups[2].filter(function(item){return ids[item.assetId];}),
        footprints:groups[3].filter(function(item){return ids[item.assetId];}),
        tags:groups[4].filter(function(item){return item.visibility==='public';})
      }};
      return payload;
    });
  }
  function importAll(data) {
    if (!data || (data.schemaVersion !== 1 && data.schemaVersion !== 2 && data.schemaVersion !== 3 && data.schemaVersion !== 4))
      return Promise.reject(new Error('Unsupported library export. Expected schema version 1–4.'));
    return mergeRemoteData(data).then(function (result) { scheduleFileWrite(); scheduleOnlineSync(); return result; });
  }
  function mergeRemoteData(data, options) {
    if (!data || !data.schemaVersion) return Promise.reject(new Error('Remote library payload has no schema version.'));
    var source = data.stores || data, conflicts = [], chain = Promise.resolve(), publicOnly = !!(options && options.publicOnly);
    function mergeRecord(store, remote, local) {
      if (!local) return rawPut(store, remote);
      var localTime = local.updatedAt || local.createdAt || '', remoteTime = remote.updatedAt || remote.createdAt || '';
      var localDirty = local.syncStatus === 'pending';
      if (localTime === remoteTime && JSON.stringify(local) === JSON.stringify(remote)) return undefined;
      if (localDirty && JSON.stringify(local) !== JSON.stringify(remote)) {
        var conflict = { id:'conflict-' + store + '-' + remote.id + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,7), store:store,
          localSnapshot:clone(local), remoteSnapshot:clone(remote), createdAt:timestamp(), status:'needs-review' };
        conflicts.push(conflict); return rawPut('conflicts', conflict);
      }
      if (remoteTime > localTime) return rawPut(store, remote);
      return undefined;
    }
    EXPORT_STORES.forEach(function (store) {
      if (publicOnly && ['assets','components','contactPads','footprints','tags'].indexOf(store) < 0) return;
      (Array.isArray(source[store]) ? source[store] : []).forEach(function (remote) {
        chain = chain.then(function () {
          return Promise.all([readOne(store, remote.id), store === 'assets' ? readAll('history') : Promise.resolve([])]).then(function (groups) {
            var local = groups[0], history = groups[1];
            if (store === 'assets') {
              var tombstone = history.find(function (entry) {
                return entry.asset && entry.asset.id === remote.id && entry.purgedAt;
              });
              if (tombstone && (!local || (tombstone.purgedAt || '') >= (remote.updatedAt || ''))) return undefined;
              if (publicOnly && (remote.deleted || remote.visibility !== 'public' || (local && (local.deleted || local.visibility !== 'public')))) return undefined;
            }
            if (publicOnly && store === 'tags' && remote.visibility !== 'public') return undefined;
            if (publicOnly && store === 'components') {
              if (!(remote.published || remote.visibility === 'public')) return undefined;
              if (local && !(local.published || local.visibility === 'public')) return undefined;
              return readOne('assets', remote.assetId).then(function(owner){
                if (!owner || owner.deleted || owner.visibility !== 'public') return undefined;
                return mergeRecord(store, remote, local);
              });
            }
            if (publicOnly && (store === 'contactPads' || store === 'footprints')) {
              return readOne('assets', remote.assetId).then(function (owner) {
                if (!owner || owner.deleted || owner.visibility !== 'public') return undefined;
                return mergeRecord(store, remote, local);
              });
            }
            return mergeRecord(store, remote, local);
          });
        });
      });
    });
    return chain.then(function () { scheduleFileWrite(); return { conflicts:conflicts }; });
  }
  function listSyncState() {
    return Promise.all([readAll('syncQueue'),readAll('conflicts')]).then(function(groups) {
      return { pending:groups[0].filter(function(x){return x.status==='pending';}), conflicts:groups[1], fileError:fileWriteError, onlineError:onlineSyncError };
    });
  }
  function resolveConflict(conflictId, choice) {
    return readOne('conflicts', conflictId).then(function (conflict) {
      if (!conflict || conflict.status !== 'needs-review') throw new Error('Unresolved conflict not found.');
      if (choice !== 'local' && choice !== 'remote') throw new Error('Choose either local or remote version.');
      var snapshot = clone(choice === 'local' ? conflict.localSnapshot : conflict.remoteSnapshot);
      return rawPut(conflict.store, Object.assign({}, snapshot, { syncStatus:'pending', updatedAt:timestamp() }))
        .then(function (saved) {
          conflict.status = 'resolved'; conflict.resolution = choice; conflict.resolvedAt = timestamp();
          return rawPut('conflicts', conflict).then(function () { return queueSync(conflict.store, saved.id, 'upsert', saved); });
        }).then(function () { scheduleFileWrite(); scheduleOnlineSync(); return true; });
    });
  }
  var activeOnlineSync = null;
  function syncOnline(endpoint) {
    if (activeOnlineSync) return activeOnlineSync;
    activeOnlineSync = performOnlineSync(endpoint).then(function (value) {
      activeOnlineSync = null; return value;
    }, function (error) {
      activeOnlineSync = null; throw error;
    });
    return activeOnlineSync;
  }
  function performOnlineSync(endpoint) {
    if (!endpoint) return Promise.reject(new Error('Enter a library sync endpoint first.'));
    var url = String(endpoint).trim();
    return global.fetch(url, { method:'GET', headers:{ 'Accept':'application/json' } }).then(function (response) {
      if (!response.ok) throw new Error('Online library read failed (' + response.status + ').');
      return response.json();
    }).then(function (remote) {
      return mergeRemoteData(remote, { publicOnly:true }).then(function (mergeResult) {
        return exportPublic().then(function (publicBundle) {
          return global.fetch(url, {
            method:'POST',
            headers:{ 'Content-Type':'application/json', 'Accept':'application/json' },
            body:JSON.stringify(publicBundle)
          }).then(function (response) {
            if (!response.ok) throw new Error('Online library write failed (' + response.status + ').');
            return response.json().catch(function () { return {}; });
          }).then(function (result) {
            var publicIds = Object.create(null), componentIds = Object.create(null), tagIds = Object.create(null);
            publicBundle.stores.assets.forEach(function (item) { publicIds[item.id] = true; });
            publicBundle.stores.components.forEach(function (item) { componentIds[item.id] = true; });
            publicBundle.stores.tags.forEach(function (item) { tagIds[item.id] = true; });
            return Promise.all(['assets','components','contactPads','footprints','tags'].map(function (store) {
              return readAll(store).then(function (items) {
                return Promise.all(items.filter(function (item) {
                  var published = store === 'assets' ? !!publicIds[item.id] :
                    store === 'components' ? !!componentIds[item.id] :
                    store === 'contactPads' || store === 'footprints' ? !!publicIds[item.assetId] :
                    !!tagIds[item.id];
                  return item.syncStatus !== (published ? 'synced' : 'local-only');
                }).map(function (item) {
                  var published = store === 'assets' ? !!publicIds[item.id] :
                    store === 'components' ? !!componentIds[item.id] :
                    store === 'contactPads' || store === 'footprints' ? !!publicIds[item.assetId] :
                    !!tagIds[item.id];
                  item.syncStatus = published ? 'synced' : 'local-only';
                  item.syncedAt = timestamp();
                  return rawPut(store, item);
                }));
              });
            })).then(function () {
              return readAll('syncQueue').then(function (items) {
                return Promise.all(items.map(function (item) {
                  if (['assets','components','contactPads','footprints','tags'].indexOf(item.entityType) >= 0) {
                    item.status = 'synced'; item.syncedAt = timestamp();
                  }
                  return rawPut('syncQueue', item);
                }));
              });
            }).then(function () {
              scheduleFileWrite();
              return { merge:mergeResult, response:result, publishedAssets:publicBundle.stores.assets.length };
            });
          });
        });
      });
    });
  }
  function connectLibraryFile(handle) {
    if (!handle || typeof handle.getFile !== 'function' || typeof handle.createWritable !== 'function')
      return Promise.reject(new Error('Choose a writable .sfdlib.json file using the browser file picker.'));
    return Promise.resolve().then(function(){return handle.queryPermission?handle.queryPermission({mode:'readwrite'}):'prompt';}).then(function(permission){return permission==='granted'?permission:handle.requestPermission({mode:'readwrite'});}).then(function(permission) {
      if (permission !== 'granted') throw new Error('Read/write permission was not granted.');
      boundFileHandle = handle;
      return rawPut('fileBindings', { id:'primary', handle:handle, name:handle.name || 'library.sfdlib.json', connectedAt:timestamp() });
    }).then(function(){
      return handle.getFile().then(function(file){return file.text();});
    }).then(function(text){
      if (text.trim()) {
        var parsed; try { parsed = JSON.parse(text); } catch (error) { throw new Error('The selected library file is not valid JSON.'); }
        return mergeRemoteData(parsed);
      }
      return { conflicts:[] };
    }).then(function(result){return writeBoundFile().then(function(){scheduleOnlineSync();return result;});});
  }
  function refreshBoundFile() {
    return getBoundHandle().then(function(handle) {
      if (!handle) return { connected:false, conflicts:[] };
      return handle.getFile().then(function(file){return file.text();}).then(function(text) {
        if (!text.trim()) return { connected:true, conflicts:[] };
        var data; try { data = JSON.parse(text); } catch (error) { throw new Error('The connected library file is no longer valid JSON.'); }
        return mergeRemoteData(data).then(function(result){scheduleOnlineSync();return {connected:true,conflicts:result.conflicts||[]};});
      });
    });
  }
  function disconnectLibraryFile() {
    boundFileHandle = null;
    return rawDelete('fileBindings','primary');
  }
  function getStorageStatus() {
    return Promise.all([getBoundHandle(), global.navigator && global.navigator.storage && global.navigator.storage.persisted ? global.navigator.storage.persisted().catch(function(){return false;}) : Promise.resolve(false)])
      .then(function(values){return { indexedDB:!!global.indexedDB, persistentStorage:!!values[1], connectedFile:!!values[0], fileError:fileWriteError };});
  }
  global.StudioDB = {
    listAssets:listAssets,saveAsset:saveAsset,deleteAsset:deleteAsset,restoreAsset:restoreAsset,purgeAsset:purgeAsset,
    listProjects:listProjects,saveProject:saveProject,loadProject:loadProject,listTags:listTags,saveTag:saveTag,
    listComponents:listComponents,saveComponent:saveComponent,listContactPads:listContactPads,saveContactPad:saveContactPad,
    listFootprints:listFootprints,saveFootprint:saveFootprint,listSettings:listSettings,saveSetting:saveSetting,
    reportMissingComponents:reportMissingComponents,listHistory:listHistory,restoreFromHistory:restoreFromHistory,
    listRevisions:listRevisions,restoreRevision:restoreRevision,exportAll:exportAll,importAll:importAll,
    mergeRemoteData:mergeRemoteData,exportPublic:exportPublic,listSyncState:listSyncState,resolveConflict:resolveConflict,syncOnline:syncOnline,connectLibraryFile:connectLibraryFile,
    disconnectLibraryFile:disconnectLibraryFile,refreshBoundFile:refreshBoundFile,getStorageStatus:getStorageStatus
  };
})(window);
