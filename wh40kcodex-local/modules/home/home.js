/* SC module: home | version 1.3.0 | generated from single-file build */
/* view:home（由 index.html 壳层占位 + 本模块注入） */
(function () {
  var el = document.querySelector('.view[data-view="home"]');
  if (el) el.innerHTML = "\n<main class=\"page\">\n<section class=\"hero\">\n    <h1>我得重新集结部队</h1>\n    <p class=\"thanks\">非官方整理 · 卡牌与规则数据来自 wh40kcodex.top</p>\n  </section>\n\n  <div class=\"home-actions\">\n    <button class=\"btn sm\" id=\"homeRefreshBtn\" type=\"button\">刷新数据</button>\n    <a class=\"btn sm ghost\" href=\"#/admin\" data-view=\"admin\">数据管理</a>\n    <button class=\"btn sm ghost\" id=\"homeVersionBtn\" type=\"button\">检查版本</button>\n  </div>\n  <section class=\"modules\">\n    <a class=\"module\" href=\"#/cards\">\n      <span class=\"count\" id=\"mCards\">118 张</span>\n      <div class=\"ico\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3.2\" y=\"5.2\" width=\"11.6\" height=\"14.6\" rx=\"2.2\"/><path d=\"M8.2 5.2V4.2a2 2 0 0 1 2-2h8.4a2.2 2.2 0 0 1 2.2 2.2v10.4a2.2 2.2 0 0 1-2.2 2.2h-1.2\"/></svg></div>\n      <h3>单位数据</h3>\n      <div class=\"go\">进入单位数据 <span>→</span></div>\n    </a>\n    <a class=\"module\" href=\"#/builder\">\n      <span class=\"count\">实时校验</span>\n      <div class=\"ico\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3.5 7h9M18 7h2.5M3.5 17h10.5M20 17h.5M3.5 12h3.5M12.5 12h8\"/><circle cx=\"15.2\" cy=\"7\" r=\"2.1\"/><circle cx=\"16.1\" cy=\"17\" r=\"2.1\"/><circle cx=\"9.4\" cy=\"12\" r=\"2.1\"/></svg></div>\n      <h3>军队写表器</h3>\n      <div class=\"go\">开始写表 <span>→</span></div>\n    </a>\n    <a class=\"module\" href=\"#/rules\">\n      <span class=\"count\" id=\"mRules\">13 章</span>\n      <div class=\"ico\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.5 4.6A2.1 2.1 0 0 1 6.6 2.5H19v14.4H6.6a2.1 2.1 0 0 0-2.1 2.1z\"/><path d=\"M4.5 19a2.1 2.1 0 0 1 2.1-2.1H19v4.6H6.6A2.1 2.1 0 0 1 4.5 19z\"/><path d=\"M8 7h7M8 10.4h5\"/></svg></div>\n      <h3>核心规则</h3>\n      <div class=\"go\">打开规则书 <span>→</span></div>\n    </a>\n  </section>\n\n</main>\n";
})();

/* 首页：用实际数据回填统计与种族卡片 */
(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", function () {
    const U = SC_CARDS.units, T = SC_CARDS.tactics;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("sUnits", U.length);
    set("sTacs", T.length);
    set("mCards", U.length + T.length + " 张");
    set("navStat", U.length + T.length + " 张卡牌 · " + (window.SC_SERVER_MODE ? (window.SC_MOBILE ? "手动刷新" : "在线同步") : "离线可用"));
    const rb = document.getElementById("homeRefreshBtn");
    if (rb) rb.addEventListener("click", function () {
      if (SC.refreshData) SC.refreshData();
    });
    try {
      const fl = sessionStorage.getItem("sc_flash");
      if (fl) {
        sessionStorage.removeItem("sc_flash");
        if (SC.toast) SC.toast(fl);
      }
    } catch (e) {}

    const strip = document.getElementById("raceStrip");
    if (!strip) return;
    strip.innerHTML = ["Terran", "Zerg", "Protoss"].map(r => {
      const m = Army.RACES[r];
      const nu = U.filter(x => x.f === r).length;
      const nt = T.filter(x => x.f === r).length;
      const fac = T.filter(x => x.f === r && x.fac).length;
      return `<a class="module" data-race="${r}" href="#/cards?race=${r}" style="text-decoration:none">
        <span class="count">${nu + nt} 张</span>
        <div class="ico" style="color:${m.color}">${m.mark}</div>
        <h3>${m.zh}</h3>
        <p>${m.desc}</p>
        <div class="go" style="color:${m.color}">
          ${nu} 单位 · ${nt - fac} 战术 · ${fac} 阵营卡 <span>→</span>
        </div>
      </a>`;
    }).join("");
  });
})();
