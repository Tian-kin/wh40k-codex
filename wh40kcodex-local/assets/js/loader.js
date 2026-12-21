/*
 * 集结部队 · 模块加载器 v1.3.0
 * - 每个功能模块独立存放在 modules/<id>/<id>.js
 * - 启动时先加载内置模块；若 IndexedDB 中有版本更高的覆盖模块（由「检查版本」下载），
 *   则优先执行覆盖模块。
 * - 只负责加载与执行，不主动联网检查更新。
 */
(function () {
  "use strict";
  var VERSION = "1.3.0";
  var DB_NAME = "sc_update_db";
  var DB_VER = 1;
  var STORE = "modules";
  var ORDER = [
    { id: "core", file: "modules/core/core.js" },
    { id: "army", file: "modules/army/army.js" },
    { id: "share", file: "modules/share/share.js" },
    { id: "rail", file: "modules/rail/rail.js" },
    { id: "home", file: "modules/home/home.js" },
    { id: "cards", file: "modules/cards/cards.js" },
    { id: "builder", file: "modules/builder/builder.js" },
    { id: "rules", file: "modules/rules/rules.js" },
    { id: "admin", file: "modules/admin/admin.js" },
    { id: "armies", file: "modules/armies/armies.js" },
    { id: "egg", file: "modules/egg/egg.js" },
    { id: "update", file: "modules/update/update.js" },
    { id: "router", file: "modules/router/router.js" },
    { id: "live-sync", file: "modules/live-sync/live-sync.js" }
  ];
  var state = {
    loaded: {},      // id -> 实际生效版本
    overrides: {},   // id -> 覆盖版本
    errors: [],
    domReady: false,
    ready: false
  };
  var overrides = {};
  var dbPromise = null;
  var realDomDone = false;

  document.addEventListener("DOMContentLoaded", function () { realDomDone = true; });

  function parseVer(v) {
    return String(v == null ? "0" : v).split(/[^0-9]+/).filter(function (x) { return x !== ""; })
      .map(function (x) { return parseInt(x, 10) || 0; });
  }
  function cmpVer(a, b) {
    var x = parseVer(a), y = parseVer(b), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++) {
      var d = (x[i] || 0) - (y[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  function canFetch() {
    return location.protocol === "http:" || location.protocol === "https:";
  }
  function fetchText(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
      return r.text();
    });
  }

  /* ---------------- IndexedDB 覆盖模块仓库 ---------------- */
  function idbOpen() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { return resolve(null); }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
    return dbPromise;
  }
  function idbAll() {
    return idbOpen().then(function (db) {
      if (!db) return [];
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, "readonly");
          var g = tx.objectStore(STORE).getAll();
          g.onsuccess = function () { resolve(g.result || []); };
          g.onerror = function () { resolve([]); };
        } catch (e) { resolve([]); }
      });
    });
  }
  function idbPut(rec) {
    return idbOpen().then(function (db) {
      if (!db) throw new Error("IndexedDB 不可用");
      return new Promise(function (resolve, reject) {
        try {
          var tx = db.transaction(STORE, "readwrite");
          tx.objectStore(STORE).put(rec);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { reject(tx.error || new Error("写入覆盖模块失败")); };
          tx.onabort = function () { reject(tx.error || new Error("写入覆盖模块被中止")); };
        } catch (e) { reject(e); }
      });
    });
  }
  function idbDelete(id) {
    return idbOpen().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, "readwrite");
          tx.objectStore(STORE).delete(id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }
  function idbClear() {
    return idbOpen().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE, "readwrite");
          tx.objectStore(STORE).clear();
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }

  function sha256Hex(text) {
    return new Promise(function (resolve) {
      try {
        if (!window.crypto || !crypto.subtle || !window.TextEncoder) return resolve(null);
        crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
          var a = new Uint8Array(buf), s = "";
          for (var i = 0; i < a.length; i++) s += ("0" + a[i].toString(16)).slice(-2);
          resolve(s);
        }).catch(function () { resolve(null); });
      } catch (e) { resolve(null); }
    });
  }

  function runCode(code, m) {
    var wrapped = code + "\n//# sourceURL=" + (m.file || m.id) + "\n";
    try { (0, eval)(wrapped); return null; } catch (e) { return e; }
  }
  function loadViaScriptTag(m) {
    return new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = m.file + (canFetch() ? ("?v=" + encodeURIComponent(VERSION)) : "");
      s.async = false;
      s.onload = function () { if (s.parentNode) s.parentNode.removeChild(s); resolve({ code: null, source: "script" }); };
      s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); resolve(null); };
      document.head.appendChild(s);
    });
  }
  function loadBuiltin(m) {
    if (canFetch()) {
      return fetchText(m.file).then(function (code) {
        return { code: code, source: "fetch" };
      }).catch(function () {
        return loadViaScriptTag(m);
      });
    }
    return loadViaScriptTag(m);
  }
  function markLoaded(id, version, isOverride) {
    state.loaded[id] = version;
    if (isOverride) state.overrides[id] = version;
  }
  function noteError(m, e) {
    var msg = m.id + ": " + (e && e.message ? e.message : String(e));
    state.errors.push(msg);
    try { console.error("[SC_LOADER] " + msg); } catch (x) {}
  }

  function loadOne(m) {
    var ov = overrides[m.id];
    var useOv = ov && ov.code && cmpVer(ov.version, VERSION) > 0;
    if (!useOv) {
      return loadBuiltin(m).then(function (res) {
        if (!res) { noteError(m, new Error("模块文件加载失败")); return; }
        if (res.code != null) {
          var err = runCode(res.code, m);
          if (err) { noteError(m, err); return; }
        }
        markLoaded(m.id, VERSION, false);
      });
    }
    /* 覆盖模块执行失败时回退内置模块 */
    var err = runCode(ov.code, m);
    if (!err) {
      markLoaded(m.id, ov.version, true);
      return Promise.resolve();
    }
    noteError(m, err);
    return loadBuiltin(m).then(function (res) {
      if (!res) { noteError(m, new Error("回退内置模块也失败")); return; }
      if (res.code != null) {
        var e2 = runCode(res.code, m);
        if (e2) { noteError(m, e2); return; }
      }
      markLoaded(m.id, VERSION, false);
    });
  }

  function finish() {
    state.ready = true;
    loader.state = state;
    if (realDomDone) {
      /* 真实 DOMContentLoaded 已经发过，模块才加载完，补发一次让模块初始化 */
      try {
        document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
      } catch (e) { /* 极旧内核忽略 */ }
    }
    try { window.dispatchEvent(new CustomEvent("sc:modules-ready")); } catch (e) {}
  }

  var loader = window.SC_LOADER = {
    version: VERSION,
    appVersion: VERSION,
    modules: ORDER.slice(),
    state: state,
    compareVersion: cmpVer,
    fetchText: fetchText,
    sha256: sha256Hex,
    currentVersion: function (id) {
      return state.loaded[id] || (state.overrides && state.overrides[id]) || VERSION;
    },
    saveOverride: function (rec) {
      return idbPut(rec).then(function () { return true; });
    },
    removeOverride: function (id) { return idbDelete(id); },
    clearOverrides: function () { return idbClear(); },
    listOverrides: function () {
      return idbAll().then(function (list) {
        var out = {};
        (list || []).forEach(function (x) { if (x && x.id) out[x.id] = x; });
        return out;
      });
    },
    getOverrides: function () { return overrides; },
    ready: false
  };
  window.SC_APP_VERSION = VERSION;
  window.SC_SHELL_VERSION = VERSION;

  /* 读取覆盖仓库 → 顺序加载模块 */
  idbAll().then(function (list) {
    (list || []).forEach(function (x) {
      if (x && x.id && x.code) overrides[x.id] = x;
    });
  }).catch(function () {}).then(function () {
    var chain = Promise.resolve();
    ORDER.forEach(function (m) {
      chain = chain.then(function () { return loadOne(m); });
    });
    return chain;
  }).then(finish, finish);
})();
