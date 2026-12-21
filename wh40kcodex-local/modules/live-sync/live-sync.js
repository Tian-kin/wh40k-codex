/* SC module: live-sync | version 1.3.0 | generated from single-file build */
/* 在线同步：SSE 实时推送 + 轮询兜底；只有通过本地服务访问时才开启 */
(function () {
  "use strict";
  if (!window.SC_SERVER_MODE || !window.SC_LIVE_SYNC || window.SC_MOBILE || window.SC_EMBEDDED) return;
  var rev = Number(window.SC_SERVER_REV) || 0;
  var busy = false;
  function setStat(t) { var el = document.getElementById("navStat"); if (el) el.textContent = t; }
  function own(info) {
    return window.SC_syncOwnRev && typeof info.rev === "number" && info.rev <= window.SC_syncOwnRev;
  }
  function changed(info) {
    if (!info || typeof info.rev !== "number" || busy || window.SC_syncSaving) return;
    if (info.rev === rev) return;
    if (own(info)) { rev = info.rev; return; }
    busy = true;
    try { if (window.SC && SC.toast) SC.toast("数据已更新，正在刷新…"); } catch (e) {}
    setTimeout(function () {
      try { history.replaceState(null, "", location.href); } catch (e) {}
      location.reload();
    }, 260);
  }
  function applyInfo(info) {
    if (!info) return;
    if (typeof info.rev === "number") {
      setStat("在线同步 · rev " + info.rev);
      changed(info);
    }
  }
  function check() {
    fetch("/api/info", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(applyInfo).catch(function () {
      setStat("离线（未连接同步服务）");
    });
  }
  function init() {
    setStat("在线同步 · rev " + rev);
    if (window.EventSource) {
      try {
        var es = new EventSource("/api/events");
        es.onmessage = function (ev) {
          try { applyInfo(JSON.parse(ev.data)); } catch (e) {}
        };
        es.onerror = function () { setStat("同步重连中…"); };
      } catch (e) {}
    }
    setInterval(check, 12000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    window.addEventListener("online", check);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
