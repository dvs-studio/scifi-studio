/* Component reference audit worker. The UI controller supplies indexed records;
 * this worker checks references off the main thread and returns actionable states.
 */
'use strict';
self.addEventListener('message', function (event) {
  var message = event.data || {};
  if (message.type !== 'verify-components') return;
  var active = new Map((message.assets || []).filter(function (x) { return !x.deleted && x.visibility !== 'hidden'; }).map(function (x) { return [x.id, x]; }));
  var recycled = new Map((message.assets || []).filter(function (x) { return !!x.deleted; }).map(function (x) { return [x.id, x]; }));
  var history = new Map((message.history || []).filter(function (x) { return x.asset && x.asset.id; }).map(function (x) { return [x.asset.id, x]; }));
  var results = (message.components || []).map(function (component) {
    var id = component.assetId || component.componentId || '';
    if (!id) return { instanceId:component.id, assetId:'', status:'legacy', name:component.name || component.label || 'Legacy component marker' };
    if (active.has(id)) return { instanceId: component.id, assetId: id, status: 'available', name: active.get(id).name };
    if (recycled.has(id)) return { instanceId: component.id, assetId: id, status: 'recycled', name: recycled.get(id).name || component.name || 'Unnamed component' };
    if (history.has(id)) return { instanceId: component.id, assetId: id, status: 'history', name: history.get(id).name || component.name || 'Unnamed component', historyId: history.get(id).id, icon: history.get(id).icon || null };
    return { instanceId: component.id, assetId: id, status: 'missing', name: component.name || component.label || 'Unknown component' };
  });
  self.postMessage({ type: 'component-verification-result', projectId: message.projectId || null, results: results });
});
