"use strict";

function readMeta(html, name) {
  const re = new RegExp("<meta\\s+[^>]*name=[\"']" + name + "[\"'][^>]*content=[\"']([^\"']*)[\"']", "i");
  const re2 = new RegExp("<meta\\s+[^>]*content=[\"']([^\"']*)[\"'][^>]*name=[\"']" + name + "[\"']", "i");
  const m = html.match(re) || html.match(re2);
  return m ? m[1] : "";
}

self.onmessage = function (ev) {
  const msg = ev.data || {};
  if (msg.type === "ping") {
    self.postMessage({ type: "ready" });
    return;
  }
  if (msg.type === "scan") {
    scan().then(
      function (apps) {
        self.postMessage({ type: "apps", apps: apps });
      },
      function (err) {
        self.postMessage({ type: "error", message: String(err && err.message ? err.message : err) });
      }
    );
  }
};

async function scan() {
  const manifestUrl = new URL("../apps/manifest.json", self.location.href);
  const res = await fetch(manifestUrl);
  if (!res.ok) throw new Error("manifest " + res.status);
  const manifest = await res.json();
  const list = manifest.apps || [];
  const apps = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const indexPath = entry.index || "apps/" + entry.id + "/index.html";
    const htmlRes = await fetch(new URL("../" + indexPath, self.location.href));
    if (!htmlRes.ok) continue;
    const html = await htmlRes.text();
    const id = readMeta(html, "sfd:id") || entry.id;
    const thumb = readMeta(html, "sfd:thumbnail") || "icons/thumb.svg";
    apps.push({
      id: id,
      name: readMeta(html, "sfd:name") || id,
      description: readMeta(html, "sfd:description") || "",
      thumbnail: "apps/" + id + "/" + thumb,
      entry: indexPath,
    });
  }
  return apps;
}
