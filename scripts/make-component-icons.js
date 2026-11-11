/**
 * Node script to generate top-down component PNG thumbnails in assets/components/
 */
import fs from 'fs';
import zlib from 'zlib';

fs.mkdirSync('assets/components', { recursive: true });

function createPNG(width, height, pixelFn) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0;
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
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;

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

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdrData),
    makeChunk('IDAT', deflated),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const S = 96; // 96x96 px thumbnail

// 1. QFP-64 MCU
fs.writeFileSync('assets/components/mcu_qfp64.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 24 && x <= 72 && y >= 24 && y <= 72;
  const isBevel = isBody && (x === 24 || x === 72 || y === 24 || y === 72);
  const isPin1 = (x - 30) ** 2 + (y - 30) ** 2 < 9;
  const isPin = (x < 24 || x > 72 || y < 24 || y > 72) && (x % 6 < 3 || y % 6 < 3) && (x >= 12 && x <= 84 && y >= 12 && y <= 84);
  if (isPin1) return [245, 158, 11, 255]; // Gold pin 1
  if (isPin) return [203, 213, 225, 255]; // Silver pins
  if (isBevel) return [51, 65, 85, 255];
  if (isBody) return [30, 41, 59, 255]; // Package black
  return [10, 14, 22, 255]; // Substrate
}));

// 2. BGA Neural Core
fs.writeFileSync('assets/components/bga_neural_core.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 18 && x <= 78 && y >= 18 && y <= 78;
  const isSpreader = x >= 28 && x <= 68 && y >= 28 && y <= 68;
  const isGoldBorder = isSpreader && (x === 28 || x === 68 || y === 28 || y === 68);
  const isBgaBall = isBody && !isSpreader && (x % 8 === 0 && y % 8 === 0);
  if (isBgaBall) return [245, 158, 11, 255];
  if (isGoldBorder) return [245, 158, 11, 255];
  if (isSpreader) return [18, 24, 38, 255];
  if (isBody) return [15, 23, 42, 255];
  return [10, 14, 22, 255];
}));

// 3. SOIC-16 Multiplexer
fs.writeFileSync('assets/components/soic16_mux.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 30 && x <= 66 && y >= 16 && y <= 80;
  const isPin = (x < 30 || x > 66) && (x >= 18 && x <= 78) && (y >= 20 && y <= 76) && (y % 8 < 4);
  const isNotch = isBody && y <= 22 && Math.abs(x - 48) < 6;
  if (isNotch) return [15, 23, 42, 255];
  if (isPin) return [203, 213, 225, 255];
  if (isBody) return [35, 43, 58, 255];
  return [10, 14, 22, 255];
}));

// 4. Cryo-Quantum Core
fs.writeFileSync('assets/components/quantum_core.png', createPNG(S, S, (x, y) => {
  const cx = 48, cy = 48;
  const d = Math.hypot(x - cx, y - cy);
  if (d < 12) return [6, 182, 212, 255]; // Cyan emitter
  if (d < 24 && d > 20) return [56, 189, 248, 255]; // Energy ring
  if (d < 36 && d > 32) return [245, 158, 11, 255]; // Gold ring
  if (d < 40) return [9, 26, 40, 255];
  return [10, 14, 22, 255];
}));

// 5. Radial Capacitor
fs.writeFileSync('assets/components/cap_radial_100uf.png', createPNG(S, S, (x, y) => {
  const d = Math.hypot(x - 48, y - 48);
  if (d <= 32) {
    if (x < 30) return [241, 245, 249, 255]; // White negative stripe
    return [2, 132, 199, 255]; // Blue body
  }
  return [10, 14, 22, 255];
}));

// 6. SMD Capacitor 0805
fs.writeFileSync('assets/components/cap_smd_0805.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 24 && x <= 72 && y >= 36 && y <= 60;
  const isTerminal = isBody && (x < 34 || x > 62);
  if (isTerminal) return [203, 213, 225, 255];
  if (isBody) return [180, 83, 9, 255]; // Brown ceramic
  return [10, 14, 22, 255];
}));

// 7. SMD Resistor 0603
fs.writeFileSync('assets/components/res_smd_0603.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 28 && x <= 68 && y >= 38 && y <= 58;
  const isTerminal = isBody && (x < 36 || x > 60);
  if (isTerminal) return [203, 213, 225, 255];
  if (isBody) return [15, 23, 42, 255]; // Black body
  return [10, 14, 22, 255];
}));

// 8. Schottky Diode
fs.writeFileSync('assets/components/diode_sod123.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 26 && x <= 70 && y >= 36 && y <= 60;
  const isCathodeBand = isBody && x >= 34 && x <= 38;
  const isLead = (x < 26 || x > 70) && x >= 18 && x <= 78 && y >= 44 && y <= 52;
  if (isCathodeBand) return [241, 245, 249, 255];
  if (isLead) return [203, 213, 225, 255];
  if (isBody) return [30, 41, 59, 255];
  return [10, 14, 22, 255];
}));

// 9. 40-Pin Header
fs.writeFileSync('assets/components/header_40pin.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 12 && x <= 84 && y >= 32 && y <= 64;
  const isPin = isBody && (x % 7 < 3) && ((y >= 38 && y <= 44) || (y >= 52 && y <= 58));
  if (isPin) return [245, 158, 11, 255]; // Gold pin
  if (isBody) return [30, 41, 59, 255];
  return [10, 14, 22, 255];
}));

// 10. Extruded Aluminum Heatsink
fs.writeFileSync('assets/components/heatsink_alu.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 16 && x <= 80 && y >= 16 && y <= 80;
  const isFin = isBody && (x % 8 < 3 || y % 8 < 3);
  if (isFin) return [148, 163, 184, 255]; // Aluminum fin
  if (isBody) return [51, 65, 85, 255];
  return [10, 14, 22, 255];
}));

// 11. 8x LED Bargraph
fs.writeFileSync('assets/components/led_bargraph_8x.png', createPNG(S, S, (x, y) => {
  const isBody = x >= 16 && x <= 80 && y >= 32 && y <= 64;
  const isLed = isBody && (x % 8 >= 2 && x % 8 <= 6) && (y >= 38 && y <= 58);
  if (isLed) return x > 56 ? [239, 68, 68, 255] : (x > 36 ? [245, 158, 11, 255] : [16, 185, 129, 255]);
  if (isBody) return [15, 23, 42, 255];
  return [10, 14, 22, 255];
}));

// 12. Gold Test Point
fs.writeFileSync('assets/components/testpoint_gold.png', createPNG(S, S, (x, y) => {
  const d = Math.hypot(x - 48, y - 48);
  if (d < 16) return [245, 158, 11, 255]; // Solid gold pad
  if (d < 24 && d > 20) return [217, 119, 6, 255]; // Outer copper ring
  return [10, 14, 22, 255];
}));

console.log('Successfully generated all 12 component top-down PNG thumbnails in assets/components/');
