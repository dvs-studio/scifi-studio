(function (root) {
  "use strict";

  const SFD = (root.SFD = root.SFD || {});
  const workers = { directory: null, component: null, mode: "unknown" };
  let requestSerial = 1;
  const pending = new Map();

  function rootUrl(path) {
    return new URL((root.SFD_ROOT || "./") + path, document.baseURI);
  }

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

  function toast(message) {
    let el = document.getElementById("sfd-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "sfd-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.classList.remove("show");
    }, 2400);
  }

  function setTitle(text) {
    document.querySelectorAll("[data-app-title]").forEach(function (el) {
      el.textContent = text;
    });
    document.title = text + " — Sci-fi Designer";
  }

  async function injectChrome() {
    const headerHost = document.getElementById("sfd-header");
    const footerHost = document.getElementById("sfd-footer");
    let header = "";
    let footer = "";
    if (location.protocol !== "file:") {
      try {
        header = await (await fetch(rootUrl("shared/header.html"))).text();
        footer = await (await fetch(rootUrl("shared/footer.html"))).text();
      } catch (err) {
        header = "";
      }
    }
    if (!header && root.SFD_FALLBACK) {
      header = root.SFD_FALLBACK.header || "";
      footer = root.SFD_FALLBACK.footer || "";
    }
    if (headerHost && header) headerHost.outerHTML = header;
    if (footerHost && footer) footerHost.outerHTML = footer;
  }

  function goHome() {
    location.href = rootUrl("index.html").href;
  }

  function typingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function bindGlobalKeys() {
    if (bindGlobalKeys.done) return;
    bindGlobalKeys.done = true;
    document.addEventListener("click", function (ev) {
      const hit = ev.target.closest("[data-action='home']");
      if (hit) {
        ev.preventDefault();
        goHome();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Home" && !typingTarget(ev.target)) {
        ev.preventDefault();
        goHome();
        return;
      }
      if (ev.key.toLowerCase() === "a" && ev.shiftKey && !typingTarget(ev.target)) {
        ev.preventDefault();
        if (SFD.onAdd) SFD.onAdd();
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z" && !typingTarget(ev.target)) {
        ev.preventDefault();
        if (ev.shiftKey) {
          if (SFD.onRedo) SFD.onRedo();
        } else if (SFD.onUndo) SFD.onUndo();
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y" && !typingTarget(ev.target)) {
        ev.preventDefault();
        if (SFD.onRedo) SFD.onRedo();
      }
    });
  }

  function startWorker(url) {
    return new Promise(function (resolve, reject) {
      let worker;
      try {
        worker = new Worker(url);
      } catch (err) {
        reject(err);
        return;
      }
      const timer = setTimeout(function () {
        worker.terminate();
        reject(new Error("worker timeout"));
      }, 1200);
      worker.onerror = function () {
        clearTimeout(timer);
        reject(new Error("worker error"));
      };
      worker.onmessage = function (ev) {
        const data = ev.data || {};
        if (data.type === "ready") {
          clearTimeout(timer);
          worker.onmessage = onWorkerMessage;
          worker.onerror = function () {
            workers.mode = "fallback";
          };
          resolve(worker);
          return;
        }
        onWorkerMessage(ev);
      };
      worker.postMessage({ type: "ping" });
    });
  }

  function onWorkerMessage(ev) {
    const data = ev.data || {};
    if (data.requestId && pending.has(data.requestId)) {
      const slot = pending.get(data.requestId);
      pending.delete(data.requestId);
      if (data.type === "error") slot.reject(new Error(data.message));
      else slot.resolve(data);
      return;
    }
    if (data.type === "apps" && workers._scan) {
      const resolve = workers._scan;
      workers._scan = null;
      resolve(data.apps || []);
    } else if (data.type === "error" && workers._scan) {
      const resolve = workers._scan;
      workers._scan = null;
      resolve(null);
    }
  }

  async function bootWorkers() {
    if (location.protocol === "file:") {
      workers.mode = "fallback";
      return workers;
    }
    try {
      workers.directory = await startWorker(rootUrl("workers/directory-worker.js"));
      workers.component = await startWorker(rootUrl("workers/component-worker.js"));
      workers.mode = "worker";
    } catch (err) {
      workers.mode = "fallback";
      if (workers.directory) workers.directory.terminate();
      if (workers.component) workers.component.terminate();
      workers.directory = null;
      workers.component = null;
    }
    return workers;
  }

  function fallbackApps() {
    return (root.SFD_FALLBACK && root.SFD_FALLBACK.apps) || [];
  }

  function scanApps() {
    if (workers.directory && workers.mode === "worker") {
      return new Promise(function (resolve) {
        workers._scan = function (apps) {
          resolve(apps || fallbackApps());
        };
        workers.directory.postMessage({ type: "scan" });
        setTimeout(function () {
          if (workers._scan) {
            workers._scan = null;
            resolve(fallbackApps());
          }
        }, 2500);
      });
    }
    return Promise.resolve(fallbackApps());
  }

  function fragmentsFromTemplates(app, names) {
    const out = [];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const el = document.getElementById("frag-" + app + "-" + name);
      if (!el) return null;
      out.push(parseFragment(name, el.innerHTML));
    }
    return out;
  }

  function fragmentsFromBundle(app, names) {
    const pack = root.SFD_FALLBACK && root.SFD_FALLBACK.fragments && root.SFD_FALLBACK.fragments[app];
    if (!pack) return null;
    const out = [];
    for (let i = 0; i < names.length; i++) {
      if (!pack[names[i]]) return null;
      out.push(pack[names[i]]);
    }
    return out;
  }

  function loadFragments(app, names) {
    if (workers.component && workers.mode === "worker") {
      const requestId = ++requestSerial;
      return new Promise(function (resolve, reject) {
        pending.set(requestId, { resolve: resolve, reject: reject });
        workers.component.postMessage({ type: "load", app: app, fragments: names, requestId: requestId });
        setTimeout(function () {
          if (!pending.has(requestId)) return;
          pending.delete(requestId);
          const fallback = fragmentsFromTemplates(app, names) || fragmentsFromBundle(app, names);
          if (fallback) resolve({ fragments: fallback });
          else reject(new Error("fragments unavailable"));
        }, 2500);
      }).then(function (msg) {
        return msg.fragments;
      });
    }
    const fallback = fragmentsFromTemplates(app, names) || fragmentsFromBundle(app, names);
    if (!fallback) return Promise.reject(new Error("fragments unavailable"));
    return Promise.resolve(fallback);
  }

  function applyFragments(list, slots) {
    document.querySelectorAll("style[data-frag]").forEach(function (node) {
      node.remove();
    });
    list.forEach(function (frag) {
      if (frag.css && frag.css.trim()) {
        const style = document.createElement("style");
        style.dataset.frag = frag.name;
        style.textContent = frag.css;
        document.head.appendChild(style);
      }
      const wrap = document.createElement("div");
      wrap.innerHTML = frag.html;
      const node = wrap.firstElementChild;
      const slotName = node && node.dataset.slot;
      const host = slotName && slots[slotName];
      if (host) host.appendChild(node);
      else if (slots.overlay) slots.overlay.appendChild(wrap);
      if (frag.js && frag.js.trim()) {
        const fn = new Function("SFD", "frag", frag.js);
        fn(SFD, frag);
      }
    });
  }

  function renderGallery(apps) {
    const main = document.getElementById("sfd-main");
    const mode = workers.mode === "worker" ? "Directory worker" : "Embedded fallback";
    const cards = apps
      .map(function (app) {
        const src = rootUrl(app.thumbnail).href;
        return (
          '<article class="card"><img alt="" src="' +
          src +
          '"><div class="pad"><h2>' +
          escapeHtml(app.name) +
          "</h2><p>" +
          escapeHtml(app.description) +
          '</p><button type="button" class="primary" data-open="' +
          escapeHtml(app.id) +
          '">Open</button></div></article>'
        );
      })
      .join("");
    main.innerHTML =
      '<section class="gallery"><div class="gallery-head"><p class="source-note" id="index-source">' +
      mode +
      '</p><h1>Sci-fi Designer</h1><p>PCB texture and mesh-prep. Placement, line fields, and seamless textures. No electrical simulation.</p></div><div class="cards">' +
      cards +
      "</div></section>";
    main.querySelectorAll("[data-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const app = apps.find(function (item) {
          return item.id === btn.dataset.open;
        });
        if (app) openApp(app);
      });
    });
    setTitle("Gallery");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function openApp(app) {
    let html = "";
    if (location.protocol !== "file:") {
      try {
        const res = await fetch(rootUrl(app.entry));
        if (res.ok) html = await res.text();
      } catch (err) {
        html = "";
      }
    }
    if (!html && root.SFD_FALLBACK && root.SFD_FALLBACK.bodies) html = root.SFD_FALLBACK.bodies[app.id] || "";
    if (!html) {
      toast("Could not open " + app.name);
      return;
    }
    injectAppHtml(html);
  }

  function injectAppHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const scripts = Array.prototype.map.call(doc.body.querySelectorAll("script"), function (script) {
      return { src: script.getAttribute("src"), text: script.textContent || "" };
    });
    scripts.forEach(function (script) {
      script.remove && null;
    });
    const main = document.getElementById("sfd-main");
    main.innerHTML = "";
    Array.prototype.forEach.call(doc.body.children, function (child) {
      if (child.tagName === "SCRIPT") return;
      if (child.id === "sfd-header" || child.id === "sfd-footer") return;
      main.appendChild(document.importNode(child, true));
    });
    scripts.forEach(function (script) {
      if (script.src) return;
      if (!script.text.trim()) return;
      const el = document.createElement("script");
      el.textContent = script.text;
      document.body.appendChild(el);
    });
  }

  async function mountGallery() {
    bindGlobalKeys();
    await injectChrome();
    await bootWorkers();
    const apps = await scanApps();
    renderGallery(apps);
    SFD.onAdd = null;
    SFD.onUndo = null;
    SFD.onRedo = null;
  }

  function createHistory() {
    const undo = [];
    const redo = [];
    return {
      push: function (snap) {
        undo.push(snap);
        if (undo.length > 60) undo.shift();
        redo.length = 0;
      },
      undo: function (current) {
        if (!undo.length) return null;
        redo.push(current);
        return undo.pop();
      },
      redo: function (current) {
        if (!redo.length) return null;
        undo.push(current);
        return redo.pop();
      },
    };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function normHex(value) {
    let s = String(value || "").trim();
    if (!s.startsWith("#")) s = "#" + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) return null;
    return s.toLowerCase();
  }

  SFD.parseFragment = parseFragment;
  SFD.toast = toast;
  SFD.setTitle = setTitle;
  SFD.injectChrome = injectChrome;
  SFD.bootWorkers = bootWorkers;
  SFD.scanApps = scanApps;
  SFD.loadFragments = loadFragments;
  SFD.applyFragments = applyFragments;
  SFD.mountGallery = mountGallery;
  SFD.openApp = openApp;
  SFD.createHistory = createHistory;
  SFD.downloadBlob = downloadBlob;
  SFD.normHex = normHex;
  SFD.goHome = goHome;
  SFD.workers = workers;
  SFD.rootUrl = rootUrl;
  SFD.mountApp = function (opts) {
    if (opts.engine === "line") {
      if (!root.SFDLine) throw new Error("line engine missing");
      return root.SFDLine.mount(opts);
    }
    if (!root.SFDPcb) throw new Error("pcb engine missing");
    return root.SFDPcb.mount(opts);
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
