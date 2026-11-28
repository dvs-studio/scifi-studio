import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
await import("./shared/mpcb.js");

const crc32 = globalThis.MPCB.crc32;

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function meta(html, name) {
  const re = new RegExp("<meta\\s+[^>]*name=[\"']" + name + "[\"'][^>]*content=[\"']([^\"']*)[\"']", "i");
  const re2 = new RegExp("<meta\\s+[^>]*content=[\"']([^\"']*)[\"'][^>]*name=[\"']" + name + "[\"']", "i");
  const match = html.match(re) || html.match(re2);
  return match ? match[1] : "";
}

function parseFragment(name, raw) {
  let css = "";
  let js = "";
  const html = String(raw)
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_, c) => {
      css += c + "\n";
      return "";
    })
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (_, c) => {
      js += c + "\n";
      return "";
    });
  return { name, html: html.trim(), css, js };
}

function scanApps() {
  const appsDir = path.join(root, "apps");
  const ids = fs.readdirSync(appsDir).filter((name) => fs.existsSync(path.join(appsDir, name, "index.html")));
  ids.sort();
  return ids.map((id) => {
    const index = "apps/" + id + "/index.html";
    const html = read(index);
    const thumb = meta(html, "sfd:thumbnail") || "icons/thumb.svg";
    return {
      id: meta(html, "sfd:id") || id,
      name: meta(html, "sfd:name") || id,
      description: meta(html, "sfd:description") || "",
      thumbnail: "apps/" + id + "/" + thumb,
      entry: index,
    };
  });
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body) >>> 0, 0);
  return Buffer.concat([length, body, sum]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function iconRgba(id) {
  const w = 48;
  const h = 48;
  const rgba = Buffer.alloc(w * h * 4);
  function px(x, y, r, g, b, a = 255) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4;
    rgba[o] = r;
    rgba[o + 1] = g;
    rgba[o + 2] = b;
    rgba[o + 3] = a;
  }
  function disc(cx, cy, rad, col) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) px(x, y, col[0], col[1], col[2]);
      }
    }
  }
  disc(24, 24, 22, [20, 54, 47]);
  const copper = [224, 138, 60];
  const paper = [238, 234, 227];
  if (id === "bulb") {
    disc(24, 20, 8, copper);
    for (let y = 28; y < 40; y++) { px(20, y, ...paper); px(28, y, ...paper); }
  } else if (id === "capacitor") {
    for (let y = 12; y < 36; y++) { px(16, y, ...paper); px(20, y, ...copper); px(28, y, ...copper); px(32, y, ...paper); }
  } else if (id === "ic") {
    for (let y = 14; y < 34; y++) for (let x = 16; x < 32; x++) px(x, y, ...paper);
    for (let i = 0; i < 5; i++) { px(12, 16 + i * 4, ...copper); px(36, 16 + i * 4, ...copper); }
  } else if (id === "via") {
    disc(24, 24, 10, copper);
    disc(24, 24, 4, [12, 13, 16]);
  } else if (id === "crystal") {
    for (let y = 8; y < 40; y++) {
      const span = Math.floor(12 - Math.abs(y - 24) * 0.5);
      for (let x = 24 - span; x < 24 + span; x++) px(x, y, ...paper);
    }
  } else if (id === "transistor") {
    disc(24, 22, 9, paper);
    for (let y = 30; y < 42; y++) px(24, y, ...copper);
  } else if (id === "diode") {
    for (let y = 14; y < 34; y++) {
      const span = Math.floor((y - 14) * 0.45);
      for (let x = 14; x < 22 + span; x++) px(x, y, ...copper);
      px(30, y, ...paper);
    }
  } else if (id === "connector") {
    for (let y = 18; y < 30; y++) for (let x = 8; x < 40; x++) px(x, y, ...paper);
    for (let i = 0; i < 4; i++) for (let x = 0; x < 5; x++) px(12 + i * 8 + x, 22, ...copper);
  } else if (id === "inductor") {
    for (let i = 0; i < 4; i++) disc(12 + i * 8, 24, 5, copper);
  } else {
    for (let y = 20; y < 28; y++) for (let x = 10; x < 38; x++) px(x, y, ...paper);
    for (let x = 4; x < 12; x++) px(x, 24, ...copper);
    for (let x = 36; x < 44; x++) px(x, 24, ...copper);
  }
  return encodePng(w, h, rgba);
}

function writeIcons() {
  const library = JSON.parse(read("library/library.json"));
  const dir = path.join(root, "library/icons");
  fs.mkdirSync(dir, { recursive: true });
  for (const item of library.components) {
    const iconPath = path.join(dir, item.icon);
    // Keep authored component artwork intact. Generate a fallback only when an
    // icon is genuinely missing; builds must never overwrite user artwork.
    if (!fs.existsSync(iconPath) || fs.statSync(iconPath).size === 0) {
      fs.writeFileSync(iconPath, iconRgba(item.id));
    }
  }
}

function collectFragments(appId) {
  const dir = path.join(root, "apps", appId, "components");
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".html")) continue;
    const name = file.replace(/\.html$/, "");
    out[name] = parseFragment(name, read(path.join("apps", appId, "components", file)));
  }
  return out;
}

function templateBlock(appId, fragments) {
  return Object.entries(fragments)
    .map(([name, frag]) => {
      const raw = read(path.join("apps", appId, "components", name + ".html"));
      return `<template id="frag-${appId}-${name}">\n${raw}\n</template>`;
    })
    .join("\n");
}

function injectTemplates(rel, block) {
  const abs = path.join(root, rel);
  let html = fs.readFileSync(abs, "utf8");
  const next = `<!-- SFD:TEMPLATES:START -->\n${block}\n<!-- SFD:TEMPLATES:END -->`;
  if (!html.includes("<!-- SFD:TEMPLATES:START -->")) {
    // Self-contained apps have no fragments to embed, so they need no marker.
    if (!block.trim()) return;
    throw new Error("missing template marker in " + rel);
  }
  html = html.replace(/<!-- SFD:TEMPLATES:START -->[\s\S]*?<!-- SFD:TEMPLATES:END -->/, next);
  fs.writeFileSync(abs, html);
}

function walkFiles(dir, base, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "app.zip") continue;
    const abs = path.join(dir, name);
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) walkFiles(abs, base, out);
    else {
      const rel = path.relative(base, abs).split(path.sep).join("/");
      out.push({ name: rel, data: fs.readFileSync(abs) });
    }
  }
}

writeIcons();
const apps = scanApps();
fs.writeFileSync(path.join(root, "apps/manifest.json"), JSON.stringify({ apps: apps.map(({ id, entry }) => ({ id, index: entry })) }, null, 2));

const fragments = {};
const bodies = {};
for (const app of apps) {
  fragments[app.id] = collectFragments(app.id);
  bodies[app.id] = read(app.entry);
}

const bundle = {
  generated: true,
  header: read("shared/header.html"),
  footer: read("shared/footer.html"),
  apps,
  fragments,
  bodies,
  library: JSON.parse(read("library/library.json")),
};
fs.writeFileSync(path.join(root, "shared/fallback-bundle.js"), "window.SFD_FALLBACK = " + JSON.stringify(bundle) + ";\n");

const allTemplates = apps.map((app) => templateBlock(app.id, fragments[app.id])).join("\n");
injectTemplates("index.html", allTemplates);
for (const app of apps) injectTemplates(app.entry, templateBlock(app.id, fragments[app.id]));

const files = [];
walkFiles(root, root, files);
const zipped = globalThis.MPCB.zipStore(files);
fs.writeFileSync(path.join(root, "app.zip"), Buffer.from(zipped));

const preview = path.resolve(root, "../public/sfd");
fs.rmSync(preview, { recursive: true, force: true });
fs.mkdirSync(preview, { recursive: true });
fs.cpSync(root, preview, {
  recursive: true,
  filter: (src) => path.basename(src) !== "app.zip",
});

console.log("apps", apps.map((app) => app.id).join(", "));
console.log("zip", zipped.length, "bytes");
console.log("files", files.length);
