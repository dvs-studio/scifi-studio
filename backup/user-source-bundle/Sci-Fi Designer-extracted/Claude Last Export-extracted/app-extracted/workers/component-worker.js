"use strict";

const cache = new Map();

function parseFragment(name, raw) {
  let css = "";
  let js = "";
  const html = String(raw)
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, function (_, c) {
      css += c + "\n";
      return "";
    })
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, function (_, c) {
      js += c + "\n";
      return "";
    });
  return { name: name, html: html.trim(), css: css, js: js };
}

self.onmessage = function (ev) {
  const msg = ev.data || {};
  if (msg.type === "ping") {
    self.postMessage({ type: "ready" });
    return;
  }
  if (msg.type === "load") {
    load(msg).then(
      function (fragments) {
        self.postMessage({ type: "fragments", requestId: msg.requestId, fragments: fragments });
      },
      function (err) {
        self.postMessage({
          type: "error",
          requestId: msg.requestId,
          message: String(err && err.message ? err.message : err),
        });
      }
    );
  }
};

async function load(msg) {
  const names = msg.fragments || [];
  const out = [];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const key = msg.app + "/" + name;
    if (cache.has(key)) {
      out.push(cache.get(key));
      continue;
    }
    const url = new URL("../apps/" + msg.app + "/components/" + name + ".html", self.location.href);
    const res = await fetch(url);
    if (!res.ok) throw new Error(key + " " + res.status);
    const parsed = parseFragment(name, await res.text());
    cache.set(key, parsed);
    out.push(parsed);
  }
  return out;
}
