/* 启动探测 + 服务端数据合并（来自单文件版） */
/* 启动探测：桌面浏览器 + 本地服务时进入在线同步；APK/file/手机等嵌入环境不探测服务 */
(function () {
  var host = location.hostname || "";
  var proto = location.protocol || "";
  var ua = navigator.userAgent || "";
  var embedded = host === "appassets.local" || proto === "file:" || proto === "content:" || !!window.plus;
  var mobile = /Mobi|Android|iPhone|iPad|iPod|Windows Phone/i.test(ua);
  window.SC_EMBEDDED = !!embedded;
  window.SC_MOBILE = !!mobile;
  var d = null;
  try {
    if (!embedded && (proto === "http:" || proto === "https:")) {
      var x = new XMLHttpRequest();
      x.open("GET", "/api/data", false);
      x.send(null);
      if (x.status === 200) {
        var j = JSON.parse(x.responseText);
        if (j && Array.isArray(j.units) && Array.isArray(j.tactics)) d = j;
      }
    }
  } catch (e) {}
  window.SC_SERVER_MODE = !!d;
  window.SC_SERVER_DATA = d;
  window.SC_SERVER_REV = d ? Number(d.rev) || 0 : 0;
  window.SC_LOCAL_ONLY = !d;
  window.SC_LIVE_SYNC = !!d && !embedded && !mobile;
  var extra = {};
  if (d && typeof d === "object") {
    Object.keys(d).forEach(function (k) {
      if (["rev", "updatedAt", "units", "tactics", "tags"].indexOf(k) < 0) extra[k] = d[k];
    });
  }
  window.SC_DATA_EXTRA = extra;
  try { window.SC_DATA_URL = window.SC_DATA_URL || localStorage.getItem("sc_data_url") || ""; }
  catch (e) { window.SC_DATA_URL = window.SC_DATA_URL || ""; }
})();

if (window.SC_SERVER_MODE && window.SC_SERVER_DATA) {
  SC_CARDS.units = window.SC_SERVER_DATA.units;
  SC_CARDS.tactics = window.SC_SERVER_DATA.tactics;
  var _st = window.SC_SERVER_DATA.tags || {};
  var _bt = window.SC_CARD_TAGS || {};
  window.SC_CARD_TAGS = {
    units: Object.assign({}, _bt.units || {}, _st.units || {}),
    tactics: Object.assign({}, _bt.tactics || {}, _st.tactics || {})
  };
  window.SC_LOCAL_ONLY = false;
}
