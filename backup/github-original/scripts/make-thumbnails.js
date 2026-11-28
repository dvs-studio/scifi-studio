/**
 * Pure Node.js PNG Generator for Application Thumbnails and Component Icons
 * Uses built-in zlib for standard PNG creation with zero external dependencies.
 */
import fs from 'fs';
import zlib from 'zlib';

function createPNG(width, height, pixelFn) {
  // RGBA buffer with filter byte per scanline
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = pixelFn(x, y, width, height);
      raw[pxOffset] = r;
      raw[pxOffset + 1] = g;
      raw[pxOffset + 2] = b;
      raw[pxOffset + 3] = a !== undefined ? a : 255;
    }
  }

  const deflated = zlib.deflateSync(raw);

  // PNG Header
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // Bit depth: 8
  ihdrData[9] = 6; // Color type: RGBA (6)
  ihdrData[10] = 0; // Compression
  ihdrData[11] = 0; // Filter
  ihdrData[12] = 0; // Interlace

  function makeChunk(type, data) {
    const len = data.length;
    const buf = Buffer.alloc(8 + len + 4);
    buf.writeUInt32BE(len, 0);
    buf.write(type, 4, 4, 'ascii');
    data.copy(buf, 8);
    const crc = crc32(buf.slice(4, 8 + len));
    buf.writeUInt32BE(crc, 8 + len);
    return buf;
  }

  const ihdrChunk = makeChunk('IHDR', ihdrData);
  const idatChunk = makeChunk('IDAT', deflated);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// CRC32 implementation for PNG chunks
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// 1. PCB Editor Thumbnail (pcb-editor.png)
const pcbEditorBuf = createPNG(360, 200, (x, y, w, h) => {
  // Dark substrate with green/charcoal grid and gold copper traces and chips
  const nx = x / w;
  const ny = y / h;
  const isBorder = x < 4 || x > w - 5 || y < 4 || y > h - 5;
  if (isBorder) return [217, 119, 6, 255]; // Gold border

  // Grid
  const isGrid = x % 20 === 0 || y % 20 === 0;
  let r = 16, g = 22, b = 30;
  if (isGrid) { r = 24; g = 32; b = 44; }

  // Central MCU Chip
  if (x >= 130 && x <= 230 && y >= 50 && y <= 150) {
    // Chip body
    if (x >= 145 && x <= 215 && y >= 65 && y <= 135) {
      const isPinMarker = (x - 152) ** 2 + (y - 72) ** 2 < 9;
      if (isPinMarker) return [245, 158, 11, 255];
      return [30, 38, 52, 255];
    }
    // Chip pins
    if (x % 5 === 0) return [203, 213, 225, 255];
    return [15, 23, 42, 255];
  }

  // Traces
  const isHTrace1 = y === 80 && (x < 130 || x > 230);
  const isHTrace2 = y === 120 && (x < 130 || x > 230);
  const isVTrace1 = x === 80 && (y < 50 || y > 150);
  const isVTrace2 = x === 280 && (y < 50 || y > 150);
  const is45Trace = Math.abs(x - y - 100) < 2 && x > 240;

  if (isHTrace1 || isHTrace2 || isVTrace1 || isVTrace2 || is45Trace) {
    return [245, 158, 11, 255]; // Bright copper
  }

  // Vias
  const isVia = ((x - 80) ** 2 + (y - 80) ** 2 < 16) || ((x - 280) ** 2 + (y - 120) ** 2 < 16);
  if (isVia) return [217, 119, 6, 255];

  return [r, g, b, 255];
});
fs.writeFileSync('pcb-editor.png', pcbEditorBuf);
console.log('Generated pcb-editor.png');

// 2. Line Generator Thumbnail (line-generator.png)
const lineGenBuf = createPNG(360, 200, (x, y, w, h) => {
  const isBorder = x < 4 || x > w - 5 || y < 4 || y > h - 5;
  if (isBorder) return [6, 182, 212, 255]; // Cyan border

  let r = 12, g = 16, b = 24;
  // Circuit tracks
  const tracks = [
    Math.sin(x * 0.05 + y * 0.02) > 0.9,
    Math.cos(x * 0.08 - y * 0.04) > 0.92,
    (x + y) % 35 < 3,
    (x - y + 400) % 40 < 3 && x > 150
  ];

  if (tracks[0] || tracks[2]) return [6, 182, 212, 255]; // Cyan
  if (tracks[1] || tracks[3]) return [56, 189, 248, 255]; // Light blue
  return [r, g, b, 255];
});
fs.writeFileSync('line-generator.png', lineGenBuf);
console.log('Generated line-generator.png');

// 3. Texture Generator Thumbnail (texture-generator.png)
const textureGenBuf = createPNG(360, 200, (x, y, w, h) => {
  const isBorder = x < 4 || x > w - 5 || y < 4 || y > h - 5;
  if (isBorder) return [16, 185, 129, 255]; // Emerald border

  // Repeating ground plane with copper pads and thermal reliefs
  const cellX = x % 30;
  const cellY = y % 30;
  const dist = Math.hypot(cellX - 15, cellY - 15);
  if (dist < 5) return [245, 158, 11, 255]; // Solder pad
  if (dist < 8) return [10, 40, 25, 255]; // Relief ring

  // Substrate pattern
  const noise = (Math.sin(x * 0.2) * Math.cos(y * 0.2) + 1) * 0.5;
  return [10 + Math.round(noise * 15), 35 + Math.round(noise * 25), 20 + Math.round(noise * 15), 255];
});
fs.writeFileSync('texture-generator.png', textureGenBuf);
console.log('Generated texture-generator.png');

// 4. Texture Mode Thumbnail (texture-mode.png)
const textureModeBuf = createPNG(360, 200, (x, y, w, h) => {
  const isBorder = x < 4 || x > w - 5 || y < 4 || y > h - 5;
  if (isBorder) return [236, 72, 153, 255]; // Magenta/Rose border

  // 3D Triplanar Cube representation
  const cx = w * 0.5;
  const cy = h * 0.5;
  const dx = x - cx;
  const dy = y - cy;

  // Isometric cube faces
  if (Math.abs(dx) < 60 && Math.abs(dy) < 55) {
    if (dy < -0.5 * Math.abs(dx)) return [220, 225, 235, 255]; // Top face
    if (dx < 0) return [120, 130, 150, 255]; // Left face
    return [160, 175, 195, 255]; // Right face
  }

  return [14, 18, 27, 255];
});
fs.writeFileSync('texture-mode.png', textureModeBuf);
console.log('Generated texture-mode.png');
