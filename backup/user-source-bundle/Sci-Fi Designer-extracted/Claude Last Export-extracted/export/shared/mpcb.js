(function (root) {
  "use strict";

  let crcTable = null;
  function crc32(data) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
    }
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function concat(parts) {
    let len = 0;
    for (let i = 0; i < parts.length; i++) len += parts[i].length;
    const out = new Uint8Array(len);
    let o = 0;
    for (let i = 0; i < parts.length; i++) {
      out.set(parts[i], o);
      o += parts[i].length;
    }
    return out;
  }

  function dosStamp(date) {
    const d = date || new Date();
    const time = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
    const day = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    return { time: time, date: day };
  }

  function asBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (typeof data === "string") return new TextEncoder().encode(data);
    return new Uint8Array(data);
  }

  function zipStore(files, date) {
    const enc = new TextEncoder();
    const stamp = dosStamp(date);
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (let i = 0; i < files.length; i++) {
      const name = enc.encode(files[i].name);
      const data = asBytes(files[i].data);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0, true);
      local.setUint16(8, 0, true);
      local.setUint16(10, stamp.time, true);
      local.setUint16(12, stamp.date, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      local.setUint16(28, 0, true);
      const localBytes = concat([new Uint8Array(local.buffer), name, data]);
      locals.push(localBytes);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(8, 0, true);
      central.setUint16(10, 0, true);
      central.setUint16(12, stamp.time, true);
      central.setUint16(14, stamp.date, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, data.length, true);
      central.setUint32(24, data.length, true);
      central.setUint16(28, name.length, true);
      central.setUint16(30, 0, true);
      central.setUint16(32, 0, true);
      central.setUint16(34, 0, true);
      central.setUint16(36, 0, true);
      central.setUint32(38, 0, true);
      central.setUint32(42, offset, true);
      centrals.push(concat([new Uint8Array(central.buffer), name]));
      offset += localBytes.length;
    }
    const centralBlob = concat(centrals);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(4, 0, true);
    end.setUint16(6, 0, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralBlob.length, true);
    end.setUint32(16, offset, true);
    end.setUint16(20, 0, true);
    return concat(locals.concat([centralBlob, new Uint8Array(end.buffer)]));
  }

  function unzipStore(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    const start = Math.max(0, bytes.length - 22 - 65536);
    for (let i = bytes.length - 22; i >= start; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error("mpcb: missing end of central directory");
    const count = view.getUint16(eocd + 8, true);
    let p = view.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const files = [];
    for (let i = 0; i < count; i++) {
      if (view.getUint32(p, true) !== 0x02014b50) throw new Error("mpcb: bad central header");
      const method = view.getUint16(p + 10, true);
      const compSize = view.getUint32(p + 20, true);
      const nameLen = view.getUint16(p + 28, true);
      const extraLen = view.getUint16(p + 30, true);
      const commentLen = view.getUint16(p + 32, true);
      const localOff = view.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      if (method !== 0) throw new Error("mpcb: compressed entries are not supported");
      const localNameLen = view.getUint16(localOff + 26, true);
      const localExtraLen = view.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + localNameLen + localExtraLen;
      files.push({ name: name, data: bytes.slice(dataStart, dataStart + compSize) });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return files;
  }

  function hexToRgb(hex) {
    const n = parseInt(String(hex).replace("#", ""), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function kd(hex) {
    const c = hexToRgb(hex || "#000000");
    return (c.r / 255).toFixed(6) + " " + (c.g / 255).toFixed(6) + " " + (c.b / 255).toFixed(6);
  }

  function buildMtl(colors) {
    const names = ["board", "trace", "pad", "hole", "text", "label"];
    let out = "# Sci-fi Designer mpcb 1.0\n";
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      out += "newmtl " + name + "\n";
      out += "Kd " + kd(colors[name] || colors.board || "#14382f") + "\n";
      out += "Ka 0 0 0\nKs 0 0 0\nillum 1\n";
      out += "map_Kd texture_board.png\n";
    }
    return out;
  }

  function buildObj(objects) {
    let obj = "# Sci-fi Designer mpcb 1.0\n# z = 0, UV matches canvas (u = x/w, v = 1 - y/h), mesh Y is up\nmtllib board.mtl\n";
    let base = 0;
    for (let p = 0; p < objects.length; p++) {
      const part = objects[p];
      obj += "o " + part.name + "\ng " + part.name + "\nusemtl " + part.name + "\n";
      const verts = part.verts || [];
      for (let i = 0; i < verts.length; i++) {
        const v = verts[i];
        obj += "v " + num(v.x) + " " + num(v.y) + " " + num(v.z || 0) + "\n";
        obj += "vt " + num(v.u) + " " + num(v.v) + "\n";
      }
      const faces = part.faces || [];
      for (let i = 0; i < faces.length; i++) {
        const f = faces[i];
        const ids = [];
        for (let k = 0; k < f.length; k++) {
          const idx = base + f[k] + 1;
          ids.push(idx + "/" + idx);
        }
        if (f.length === 4) {
          obj += "f " + ids[0] + " " + ids[1] + " " + ids[2] + "\n";
          obj += "f " + ids[0] + " " + ids[2] + " " + ids[3] + "\n";
        } else {
          obj += "f " + ids.join(" ") + "\n";
        }
      }
      base += verts.length;
    }
    return obj;
  }

  function num(n) {
    return (Math.round((n || 0) * 10000) / 10000).toFixed(4);
  }

  function toMesh(px, py, w, h) {
    return { x: px, y: h - py, u: w ? px / w : 0, v: h ? 1 - py / h : 0, z: 0 };
  }

  function pushCell(part, x0, y0, x1, y1, w, h) {
    const i = part.verts.length;
    part.verts.push(toMesh(x0, y0, w, h), toMesh(x1, y0, w, h), toMesh(x1, y1, w, h), toMesh(x0, y1, w, h));
    part.faces.push([i, i + 1, i + 2, i + 3]);
  }

  function boardFromMask(mask, w, h, pitch) {
    const part = { name: "board", verts: [], faces: [] };
    const step = Math.max(1, pitch | 0);
    for (let y = 0; y + step <= h; y += step) {
      for (let x = 0; x + step <= w; x += step) {
        const cx = Math.min(w - 1, x + (step >> 1));
        const cy = Math.min(h - 1, y + (step >> 1));
        if (!mask[cy * w + cx]) continue;
        pushCell(part, x, y, x + step, y + step, w, h);
      }
    }
    return part;
  }

  function ribbonFromPoints(name, points, width, w, h, gap) {
    const part = { name: name, verts: [], faces: [] };
    if (!points || points.length < 2) return part;
    const half = Math.max(0.4, width / 2);
    const mid = (points.length - 1) / 2;
    for (let i = 0; i < points.length - 1; i++) {
      if (gap && Math.abs(i + 0.5 - mid) < gap) continue;
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * half;
      const ny = (dx / len) * half;
      const i0 = part.verts.length;
      part.verts.push(
        Object.assign(toMesh(a.x + nx, a.y + ny, w, h), {}),
        Object.assign(toMesh(a.x - nx, a.y - ny, w, h), {}),
        Object.assign(toMesh(b.x - nx, b.y - ny, w, h), {}),
        Object.assign(toMesh(b.x + nx, b.y + ny, w, h), {})
      );
      part.faces.push([i0, i0 + 1, i0 + 2, i0 + 3]);
    }
    return part;
  }

  function ringPart(name, hole, w, h, segments) {
    const part = { name: name, verts: [], faces: [] };
    const n = segments || 12;
    const s = hole.size / 2;
    const inner = s * 0.72;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const p = perimeter(hole, a0, s);
      const q = perimeter(hole, a1, s);
      const pi = perimeter(hole, a0, inner);
      const qi = perimeter(hole, a1, inner);
      const i0 = part.verts.length;
      part.verts.push(toMesh(p.x, p.y, w, h), toMesh(q.x, q.y, w, h), toMesh(qi.x, qi.y, w, h), toMesh(pi.x, pi.y, w, h));
      part.faces.push([i0, i0 + 1, i0 + 2, i0 + 3]);
    }
    return part;
  }

  function perimeter(hole, ang, radius) {
    if (hole.shape === "square" || hole.shape === "roundrect") {
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const m = Math.max(Math.abs(c), Math.abs(sn)) || 1;
      return { x: hole.x + (c / m) * radius, y: hole.y + (sn / m) * radius };
    }
    if (hole.shape === "hex") {
      const seg = Math.floor(((ang / (Math.PI * 2)) % 1) * 6);
      const t = ((ang / (Math.PI * 2)) % 1) * 6 - seg;
      const a0 = (seg / 6) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((seg + 1) / 6) * Math.PI * 2 - Math.PI / 2;
      return {
        x: hole.x + (Math.cos(a0) * (1 - t) + Math.cos(a1) * t) * radius,
        y: hole.y + (Math.sin(a0) * (1 - t) + Math.sin(a1) * t) * radius,
      };
    }
    if (hole.shape === "triangle") {
      const verts = [
        { x: hole.x, y: hole.y - radius },
        { x: hole.x + radius * 0.866, y: hole.y + radius * 0.5 },
        { x: hole.x - radius * 0.866, y: hole.y + radius * 0.5 },
      ];
      const u = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
      const seg = Math.min(2, Math.floor(u * 3));
      const t = u * 3 - seg;
      const a = verts[seg];
      const b = verts[(seg + 1) % 3];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    return { x: hole.x + Math.cos(ang) * radius, y: hole.y + Math.sin(ang) * radius };
  }

  function quadAt(name, x, y, size, w, h) {
    const part = { name: name, verts: [], faces: [] };
    pushCell(part, x - size / 2, y - size / 2, x + size / 2, y + size / 2, w, h);
    return part;
  }

  function u8ToB64(u8) {
    let s = "";
    const chunk = 8192;
    for (let i = 0; i < u8.length; i += chunk) {
      const slice = u8.subarray(i, Math.min(i + chunk, u8.length));
      s += String.fromCharCode.apply(null, slice);
    }
    return btoa(s);
  }

  function b64ToU8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function packMpcb(parts) {
    const bytes = zipStore([
      { name: "manifest.json", data: typeof parts.manifest === "string" ? parts.manifest : JSON.stringify(parts.manifest) },
      { name: "board.obj", data: parts.obj },
      { name: "board.mtl", data: parts.mtl },
      { name: "texture_board.png", data: parts.texture },
      { name: "thumbnail.png", data: parts.thumbnail },
    ]);
    return new Blob([bytes], { type: "application/zip" });
  }

  async function unpackMpcb(input) {
    const buf = input instanceof ArrayBuffer ? new Uint8Array(input) : input instanceof Blob ? new Uint8Array(await input.arrayBuffer()) : input;
    const files = unzipStore(buf);
    const byName = {};
    for (let i = 0; i < files.length; i++) byName[files[i].name] = files[i].data;
    if (!byName["manifest.json"]) throw new Error("mpcb: manifest.json missing");
    const manifest = JSON.parse(new TextDecoder().decode(byName["manifest.json"]));
    return {
      manifest: manifest,
      obj: byName["board.obj"] ? new TextDecoder().decode(byName["board.obj"]) : "",
      mtl: byName["board.mtl"] ? new TextDecoder().decode(byName["board.mtl"]) : "",
      texture: byName["texture_board.png"] || null,
      thumbnail: byName["thumbnail.png"] || null,
    };
  }

  root.MPCB = {
    crc32: crc32,
    zipStore: zipStore,
    unzipStore: unzipStore,
    hexToRgb: hexToRgb,
    buildMtl: buildMtl,
    buildObj: buildObj,
    toMesh: toMesh,
    pushCell: pushCell,
    boardFromMask: boardFromMask,
    ribbonFromPoints: ribbonFromPoints,
    ringPart: ringPart,
    quadAt: quadAt,
    u8ToB64: u8ToB64,
    b64ToU8: b64ToU8,
    packMpcb: packMpcb,
    unpackMpcb: unpackMpcb,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
