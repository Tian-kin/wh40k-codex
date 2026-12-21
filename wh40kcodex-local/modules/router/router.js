/* SC module: router | version 1.3.0 | generated from single-file build */
/* ---------- 单文件版路由 ---------- */
(function () {
  "use strict";
  function viewsList() { return Array.prototype.slice.call(document.querySelectorAll(".view[data-view]")); }
  function linksList() { return Array.prototype.slice.call(document.querySelectorAll(".navlinks a[data-view]")); }
  function namesList() { return viewsList().map(function (v) { return v.dataset.view; }); }

  function hashParts() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    var qi = h.indexOf("?");
    var name = qi < 0 ? h : h.slice(0, qi);
    var qs = qi < 0 ? "" : h.slice(qi + 1);
    var known = namesList().indexOf(name) >= 0;
    return { name: known ? name : "home", qs: qs };
  }
  function apply(name, qs) {
    var p = new URLSearchParams(qs || "");
    if (name === "cards" && p.get("open") && window.SC_openCard) {
      window.SC_openCard(p.get("open"));
    }
    if (name === "builder" && qs && window.SC_builderApply) {
      window.SC_builderApply(qs);
    }
    if (name === "rules") {
      var jump = p.get("jump");
      if (jump) {
        setTimeout(function () {
          try {
            var el = document.getElementById(decodeURIComponent(jump));
            if (el) el.scrollIntoView();
          } catch (e) {}
        }, 120);
      }
    }
  }
  function show(name, qs) {
    try { if (window.SC && SC.closeSheet) SC.closeSheet(true); } catch (e) {}
    var views = viewsList();
    if (!views.some(function (v) { return v.dataset.view === name; })) name = "home";
    views.forEach(function (v) {
      var on = v.dataset.view === name;
      v.hidden = !on;
      if (on) {
        var def = window.SC && SC.ext && SC.ext.views ? SC.ext.views[name] : null;
        if (def && typeof def.render === "function") {
          try {
            var holder = def.renderTarget ? def.renderTarget(v) : (v.querySelector("[data-ext-view]") || v);
            def.render(holder, qs);
          } catch (e) { console.error("[SC.ext]", e); }
        }
      }
    });
    linksList().forEach(function (a) { a.classList.toggle("cur", a.dataset.view === name); });
    window.scrollTo(0, 0);
    if (name === "rules") {
      setTimeout(function () { window.dispatchEvent(new Event("scroll")); }, 80);
    }
    apply(name, qs);
  }
  function go(name) {
    var ov = document.querySelector(".overlay.open");
    if (ov) {
      try {
        if (window.SC && SC.closeSheet) SC.closeSheet(true);
        history.replaceState(null, "", location.pathname + location.search + "#/" + name);
      } catch (e) {}
      show(name, "");
      return;
    }
    if (location.hash !== "#/" + name) location.hash = "#/" + name;
    show(name, "");
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var armies = t.closest("[data-armies]");
    if (armies) {
      e.preventDefault();
      if (window.SC && SC.openArmies) SC.openArmies();
      return;
    }
    var a = t.closest("a[data-view]");
    if (!a) return;
    e.preventDefault();
    go(a.dataset.view);
  });
  window.addEventListener("hashchange", function () {
    var hp = hashParts();
    show(hp.name, hp.qs);
  });
  document.addEventListener("DOMContentLoaded", function () {
    var hp = hashParts();
    show(hp.name, hp.qs);
  });
  /* 深链进入模块时，在下面补一层“总览”历史，保证最后返回回到总览页 */
  (function () {
    var hp0 = hashParts();
    if (hp0.name !== "home") {
      var target = location.href;
      try {
        history.replaceState(null, "", location.pathname + location.search);
        history.pushState(null, "", target);
      } catch (e) {}
    }
  })();
  window.SC_ROUTER = {
    show: show,
    go: go,
    hashParts: hashParts,
    refresh: function () { var hp = hashParts(); show(hp.name, hp.qs); },
    views: viewsList
  };
  (function () {
    var hp = hashParts();
    show(hp.name, hp.qs);
  })();
})();

/* 弹层内跳转到其他模块：替换当前历史记录，避免返回时卡在弹层占位 */
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null;
  if (!a) return;
  var ov = document.querySelector(".overlay.open");
  if (!ov) return;
  if (a.hasAttribute("data-view") || a.hasAttribute("data-armies") || a.hasAttribute("data-army-new")) return;
  e.preventDefault();
  location.replace(a.getAttribute("href"));
});
