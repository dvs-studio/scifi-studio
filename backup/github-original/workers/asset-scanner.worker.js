/**
 * Asset Scanner WebWorker
 * Scans and indexes available component library PNG icons and image assets.
 */
self.onmessage = function (e) {
  var componentLibrary = (e.data && e.data.components) || [];
  
  var indexedAssets = componentLibrary.map(function (item) {
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      footprint: item.footprint,
      packageType: item.packageType,
      iconUrl: 'assets/components/' + item.id + '.png',
      modelUrl: item.blenderAsset ? item.blenderAsset.model : null,
      description: item.description
    };
  });

  self.postMessage({ status: 'success', assets: indexedAssets, total: indexedAssets.length });
};
