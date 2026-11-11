/**
 * App Scanner WebWorker
 * Scans for standalone application HTML files in the studio suite,
 * strictly excluding index.html, and matches them to root thumbnails ([name].png).
 */
self.onmessage = function (e) {
  var candidateApps = (e.data && e.data.apps) || [
    {
      id: 'pcb-editor',
      file: 'pcb-editor.html',
      name: 'PCB Editor & MPCB Studio',
      badge: 'Engineering & Art',
      category: '2D Layout & 3D Export',
      description: 'Interactive multi-layer PCB composition, engineer bus repetition arrays, vector bezier outlines, collision scatter, and Blender MPCB project packaging.'
    },
    {
      id: 'line-generator',
      file: 'line-generator.html',
      name: 'Circuit Line Generator',
      badge: 'Seamless Vectors',
      category: 'Procedural Traces',
      description: 'Dedicated circuit-like line pattern generator with straight, angled, and curved paths, co-joined buses, and seamless edge wrapping.'
    },
    {
      id: 'texture-generator',
      file: 'texture-generator.html',
      name: 'Texture Generator',
      badge: 'Asset-Driven',
      category: 'Fake PCB Surfaces',
      description: 'Procedural electronic surface designer with draggable component asset gallery, copper etching, vias, and tileable surface patterns.'
    },
    {
      id: 'texture-mode',
      file: 'texture-mode.html',
      name: 'Texture Mode',
      badge: 'Image & PBR 3D',
      category: 'Seamless Materials',
      description: 'Image-only infinite canvas blending with Displacement, Bump, and Metallic PBR generation, triplanar 3D model viewport, and UV baking.'
    }
  ];

  // Filter out index.html if present and map thumbnails to [name].png in the root folder
  var validApps = candidateApps
    .filter(function (app) {
      var fileName = app.file.toLowerCase().trim();
      return fileName !== 'index.html' && fileName.endsWith('.html');
    })
    .map(function (app) {
      var baseName = app.file.replace(/\.html$/i, '');
      return {
        id: app.id || baseName,
        file: app.file,
        name: app.name || baseName,
        badge: app.badge || 'Standalone Tool',
        category: app.category || 'Visual Design',
        description: app.description || '',
        thumbnail: baseName + '.png'
      };
    });

  self.postMessage({ status: 'success', apps: validApps });
};
