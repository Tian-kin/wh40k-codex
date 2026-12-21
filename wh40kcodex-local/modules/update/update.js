/*
 * 模块：检查版本 / 手动模块同步 / 安装包升级入口
 * 设计原则：
 * - 绝不自动检查、绝不强制更新；只有用户点击总览页「检查版本」才会读取 update.json
 * - 模块更新下载后先写入 IndexedDB，用户点击「刷新页面」才生效
 * - 安装包只提供下载链接，由用户在系统浏览器下载安装
 * - 更新源由用户在弹窗内配置（localStorage: sc_update_base），方便指向 GitHub / 中台
 */
(function () {
  "use strict";
  var LS_BASE = "sc_update_base";
  var SC = window.SC = window.SC || {};
  var currentManifest = null;
  var currentBase = "";
  var busy = false;

  function L() { return window.SC_LOADER || { modules: [], version: "0", state: { loaded: {} } }; }
  function cmp(a, b) {
    var fn = L().compareVersion;
    if (typeof fn === "function") return fn(a, b);
    return a === b ? 0 : (String(a) > String(b) ? 1 : -1);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function getBase() {
    var b = "";
    try { b = localStorage.getItem(LS_BASE) || ""; } catch (e) {}
    if (!b && window.SC_UPDATE_BASE) b = String(window.SC_UPDATE_BASE);
    return String(b || "").trim();
  }
  function setBase(v) {
    v = String(v || "").trim();
    try { if (v) localStorage.setItem(LS_BASE, v); else localStorage.removeItem(LS_BASE); } catch (e) {}
    currentBase = v;
  }
  function joinBase(base, rel) {
    rel = String(rel || "").replace(/^\.?\//, "");
    if (/^https?:\/\//i.test(rel)) return rel;
    return String(base).replace(/\/+$/, "") + "/" + rel;
  }
  function toast(msg, kind) {
    try { if (SC.toast) SC.toast(msg, kind); } catch (e) {}
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand("copy");
        ta.remove();
        if (ok) resolve(); else reject(new Error("复制失败"));
      } catch (e) { reject(e); }
    });
  }
  function appVersion() { return window.SC_APP_VERSION || L().version || "0"; }
  function moduleCurrent(id) {
    if (L().currentVersion) return L().currentVersion(id);
    return (L().state && L().state.loaded && L().state.loaded[id]) || L().version || "0";
  }
  function moduleInfo(id) {
    var list = L().modules || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function sheetHtml() {
    return `<div class="ds">
      <div class="ds-top">
        <button class="ds-close sheet-close" aria-label="关闭">✕</button>
        <h2 class="ds-title">检查版本</h2>
        <div class="ds-en">CHECK VERSION</div>
        <div class="ds-meta"><span class="chip">应用 ${esc(appVersion())}</span><span class="chip">模块 ${esc(L().version || "0")}</span></div>
      </div>
      <div class="ds-body">
        <div class="upd-box" id="updRoot">
          <div class="upd-msg">正在读取更新源…</div>
        </div>
        <div class="upd-src">
          <label for="updBase">更新源目录（可填 GitHub raw / 任意静态服务器目录，留空表示当前站点的 update.json）</label>
          <input id="updBase" type="url" placeholder="https://raw.githubusercontent.com/用户名/仓库/main/update/" autocomplete="off">
        </div>
        <div class="upd-actions">
          <button class="btn sm" type="button" data-act="upd-save-base">保存更新源</button>
          <button class="btn sm ghost" type="button" data-act="upd-recheck">重新检查</button>
          <button class="btn sm ghost" type="button" data-act="upd-reset">恢复内置模块</button>
        </div>
        <p class="upd-note">只在你点击「检查版本」时联网；模块下载后需刷新页面才生效，安装包需在系统浏览器下载安装。</p>
      </div>
    </div>`;
  }

  function openSheet() {
    if (!SC.openSheet) return;
    SC.openSheet(sheetHtml(), "paper");
    var input = document.getElementById("updBase");
    if (input) input.value = getBase();
    var root = document.getElementById("updRoot");
    if (root) root.innerHTML = '<div class="upd-msg">点击「重新检查」读取更新源，或填写更新源地址后保存。</div>';
  }

  function rootEl() { return document.getElementById("updRoot"); }
  function msg(text, kind) {
    var root = rootEl();
    if (!root) return;
    var div = document.createElement("div");
    div.className = "upd-msg" + (kind ? " " + kind : "");
    div.textContent = text;
    root.appendChild(div);
  }
  function clearMsg() {
    var root = rootEl();
    if (!root) return;
    root.querySelectorAll(".upd-msg.dyn").forEach(function (x) { x.remove(); });
  }
  function liveMsg(text, kind) {
    clearMsg();
    var root = rootEl();
    if (!root) return;
    var div = document.createElement("div");
    div.className = "upd-msg dyn" + (kind ? " " + kind : "");
    div.textContent = text;
    root.appendChild(div);
  }

  function renderManifest(manifest, base) {
    var root = rootEl();
    if (!root) return;
    var mods = Array.isArray(manifest.modules) ? manifest.modules : [];
    var known = {};
    (L().modules || []).forEach(function (m) { known[m.id] = m; });
    var updates = [];
    var rows = "";
    mods.forEach(function (m) {
      if (!m || !m.id) return;
      var info = known[m.id] || moduleInfo(m.id);
      if (!info) {
        rows += '<div class="upd-row"><span class="nm">' + esc(m.id) + '</span><span class="upd-tag">未知模块，已跳过</span></div>';
        return;
      }
      var cur = moduleCurrent(m.id);
      var isNew = cmp(m.version, cur) > 0;
      if (isNew) updates.push(m);
      rows += '<div class="upd-row"><div><span class="nm">' + esc(m.id) + '</span>' +
        '<span class="upd-tag ' + (isNew ? "new" : "same") + '">' + (isNew ? "可更新" : "已是最新") + '</span>' +
        (m.note ? '<div class="upd-note">' + esc(m.note) + '</div>' : "") +
        '</div><span class="ver">当前 ' + esc(cur) + ' → 源 ' + esc(m.version) + '</span></div>';
    });
    var appNew = manifest.app && cmp(manifest.app.version, appVersion()) > 0;
    var apk = manifest.apk && typeof manifest.apk === "object" ? manifest.apk : null;
    var apkNew = apk && apk.version && cmp(apk.version, appVersion()) > 0;
    var apkHtml = "";
    if (apk && apkNew) {
      var apkTarget = (window.SC_EMBEDDED || /(^|\.)appassets\.local$/i.test(location.hostname)) ? "_self" : "_blank";
      apkHtml = '<div class="upd-row"><div><span class="nm">应用安装包</span><span class="upd-tag new">可升级</span>' +
        '<div class="upd-note">当前 ' + esc(appVersion()) + ' → 最新 ' + esc(apk.version) +
        (apk.size ? " · " + esc(apk.size) + " bytes" : "") + (apk.notes ? " · " + esc(apk.notes) : "") + '</div></div>' +
        (apk.url ? '<a class="btn sm" href="' + esc(apk.url) + '" target="' + apkTarget + '" rel="noopener">下载/更新安装包</a>' +
          '<button class="btn sm ghost" type="button" data-act="upd-copy-apk" data-url="' + esc(apk.url) + '">复制链接</button>' : '<span class="upd-tag">源未提供下载地址</span>') +
        '</div>';
    } else if (apk && apk.version) {
      apkHtml = '<div class="upd-row"><div><span class="nm">应用安装包</span><span class="upd-tag same">已是最新</span>' +
        '<div class="upd-note">当前应用版本 ' + esc(appVersion()) + '，源版本 ' + esc(apk.version) + '</div></div></div>';
    } else {
      apkHtml = '<div class="upd-row"><div><span class="nm">应用安装包</span><span class="upd-tag same">源未提供</span></div></div>';
    }
    var html = '<div class="upd-row"><span class="nm">应用版本</span><span class="ver">当前 ' + esc(appVersion()) +
      (manifest.app && manifest.app.version ? ' → 源 ' + esc(manifest.app.version) : "") + '</span></div>' +
      rows + apkHtml +
      '<div class="upd-actions">' +
      (updates.length ? '<button class="btn sm primary" type="button" data-act="upd-sync">同步模块（' + updates.length + '）</button>' : '<span class="upd-tag same">模块均为最新</span>') +
      '</div>' +
      (appNew && (!apk || !apk.version) ? '<div class="upd-note">更新源提示应用有新版本，但未提供安装包下载地址。</div>' : "");
    root.innerHTML = html;
    currentManifest = manifest;
    currentBase = base;
    if (updates.length) {
      liveMsg("发现 " + updates.length + " 个可更新模块。点击「同步模块」下载，下载完成后刷新页面生效。");
    } else {
      liveMsg("所有模块均已是最新。");
    }
    /* 让弹层操作可用：按钮显示状态 */
    var syncBtn = root.querySelector('[data-act="upd-sync"]');
    if (syncBtn) syncBtn.onclick = function () { syncModules(syncBtn); };
  }

  function check() {
    if (busy) return;
    var root = rootEl();
    if (!root) return;
    var base = getBase();
    currentBase = base;
    currentManifest = null;
    root.innerHTML = '<div class="upd-msg">正在读取更新源…</div>';
    if (!base) {
      /* 未配置时尝试同源 update.json；失败则提示配置 */
      base = "";
    }
    var url = base ? joinBase(base, "update.json") : "update.json";
    var started = Date.now();
    busy = true;
    L().fetchText(url).then(function (text) {
      busy = false;
      var manifest;
      try { manifest = JSON.parse(text); } catch (e) { throw new Error("update.json 不是合法 JSON"); }
      if (!manifest || typeof manifest !== "object") throw new Error("update.json 内容无效");
      if (manifest.schema != null && Number(manifest.schema) !== 1) throw new Error("update.json 协议版本不受支持：" + manifest.schema);
      renderManifest(manifest, base);
    }).catch(function (e) {
      busy = false;
      root.innerHTML = '<div class="upd-msg err">读取更新源失败：' + esc(e && e.message ? e.message : "网络错误") + '</div>' +
        '<div class="upd-note">请检查：① 更新源地址是否为 http(s) 目录且末尾能访问 update.json；② 远程是否允许跨域（CORS）；③ 当前是否联网。</div>';
    });
  }

  function syncModules(btn) {
    if (busy || !currentManifest) return;
    var manifest = currentManifest;
    var base = currentBase;
    var mods = Array.isArray(manifest.modules) ? manifest.modules : [];
    var list = [];
    mods.forEach(function (m) {
      if (!m || !m.id || !moduleInfo(m.id)) return;
      if (cmp(m.version, moduleCurrent(m.id)) > 0) list.push(m);
    });
    if (!list.length) { liveMsg("没有需要同步的模块。"); return; }
    busy = true;
    if (btn) { btn.disabled = true; btn.textContent = "同步中…"; }
    var i = 0, done = 0, failed = 0;
    function next() {
      if (i >= list.length) {
        busy = false;
        liveMsg("已同步 " + done + " 个模块" + (failed ? "，" + failed + " 个失败" : "") + "。点击下面按钮刷新页面以启用。", failed ? "err" : "ok");
        var root = rootEl();
        if (root) {
          var old = root.querySelector('[data-act="upd-refresh"]');
          if (old) old.remove();
          var b = document.createElement("button");
          b.className = "btn sm primary";
          b.type = "button";
          b.dataset.act = "upd-refresh";
          b.textContent = "刷新页面启用";
          b.onclick = function () { location.reload(); };
          root.appendChild(b);
        }
        if (btn) { btn.disabled = false; btn.textContent = "同步模块（" + list.length + "）"; }
        return;
      }
      var m = list[i++];
      var info = moduleInfo(m.id) || {};
      var file = m.file || info.file || ("modules/" + m.id + "/" + m.id + ".js");
      var url = joinBase(base, file);
      liveMsg("正在下载 " + m.id + " " + m.version + "（" + (i) + "/" + list.length + "）…");
      L().fetchText(url).then(function (code) {
        if (!code || !code.length) throw new Error("内容为空");
        var hashPromise = (m.sha256 && L().sha256) ? L().sha256(code) : Promise.resolve(null);
        return hashPromise.then(function (h) {
          if (m.sha256 && h && String(h).toLowerCase() !== String(m.sha256).toLowerCase()) {
            throw new Error("SHA-256 校验失败");
          }
          return L().saveOverride({ id: m.id, version: m.version, file: file, code: code, sha256: h || m.sha256 || "", updatedAt: new Date().toISOString() });
        });
      }).then(function () {
        done++;
        next();
      }).catch(function (e) {
        failed++;
        try { console.error("[SC.update]", m.id, e); } catch (x) {}
        next();
      });
    }
    next();
  }

  var domBound = false;
  function bind() {
    if (domBound) return;
    domBound = true;
    var btn = document.getElementById("homeVersionBtn");
    if (btn && !btn.dataset.scBound) {
      btn.dataset.scBound = "1";
      btn.addEventListener("click", function () {
        openSheet();
        check();
      });
    }
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
      if (!t) return;
      var act = t.dataset.act;
      if (act === "upd-save-base") {
        var input = document.getElementById("updBase");
        setBase(input ? input.value : "");
        liveMsg("更新源已保存。点击「重新检查」测试。", "ok");
      } else if (act === "upd-recheck") {
        var inp = document.getElementById("updBase");
        if (inp) setBase(inp.value);
        check();
      } else if (act === "upd-reset") {
        if (!L().clearOverrides) return;
        L().clearOverrides().then(function () {
          liveMsg("已清除下载的覆盖模块，刷新页面后恢复内置版本。", "ok");
        });
      } else if (act === "upd-copy-apk") {
        copyText(t.dataset.url || "").then(function () { toast("安装包链接已复制"); }).catch(function () { toast("复制失败，请长按链接复制", "warn"); });
      }
    });
  }

  SC.update = {
    open: function () { openSheet(); check(); },
    check: function () { if (!rootEl()) openSheet(); check(); },
    getSource: getBase,
    setSource: setBase
  };

  document.addEventListener("DOMContentLoaded", bind);
  window.addEventListener("sc:modules-ready", bind);
})();
