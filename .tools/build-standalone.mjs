// Build the standalone Board Studio review page from the active multi-file app.
// Run from the repository root: node .tools/build-standalone.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const appPath = 'app/pcb-editor.html';
const scripts = [
  '.js/database.js',
  '.js/geometry/path-corners.js',
  '.js/geometry/vector-geometry.js',
  '.js/geometry/node-reduction.js',
  '.js/geometry/procedural-engines.js',
  '.js/geometry/component-rules.js',
  '.js/geometry/selection-sets.js',
  '.js/apps/pcb-editor.js'
];

let html = read(appPath).replace(/<script src="\.\.\/\.js\/database-bridge\.js"><\/script>/, '');
const inline = (file) => '<script data-inline-source="' + file + '">\n' + read(file) + '\n</script>';
const firstGeometry = '<script src="../.js/geometry/path-corners.js"></script>';
if (!html.includes(firstGeometry)) throw new Error('PCB editor script insertion point not found.');
html = html.replace(firstGeometry, inline(scripts[0]) + inline(scripts[1]));
for (const file of scripts.slice(2)) {
  const tag = '<script src="../' + file + '"></script>';
  if (!html.includes(tag)) throw new Error('Missing script reference: ' + file);
  html = html.replace(tag, inline(file));
}
html = html.replace('<title>Board Studio — Sci-Fi Designer</title>', '<title>Board Studio — Sci-Fi Designer (Standalone)</title>');
const logoDataUrl = 'data:image/svg+xml;base64,' + Buffer.from(read('logo.svg')).toString('base64');
html = html.replace('</head>', '<link rel="icon" type="image/svg+xml" href="' + logoDataUrl + '"><meta name="sfd-build" content="standalone-inline-v1"><meta name="description" content="Self-contained Board Studio review build."><style>body:after{content:"STANDALONE REVIEW BUILD";position:fixed;top:5px;right:8px;z-index:9999;pointer-events:none;color:#78d9ba99;font:8px ui-monospace,monospace;letter-spacing:.14em}</style></head>');
const out = path.join(root, 'standalone', 'board-studio.html');
const compatibilityOut = path.join(root, 'standalone', 'board-studio-unified-selector.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
fs.writeFileSync(compatibilityOut, html);
console.log('Built ' + out + ' and ' + compatibilityOut + ' (' + Buffer.byteLength(html) + ' bytes each; ' + scripts.length + ' inline scripts).');
