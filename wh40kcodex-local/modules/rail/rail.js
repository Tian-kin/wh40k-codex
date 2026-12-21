/* SC module: rail | version 1.3.0 | generated from single-file build */
/* ============================================================
   补丁 20：极简当前军表侧栏（写表器 / 我的军表共用）
   仅显示名字、已选强化、分数；桌面在右侧栏，移动端固定右侧可收起
   ============================================================ */
(function () {
  "use strict";

  function railCollapsed() {
    var v = SC.store.get("railCollapsed", null);
    if (v === true || v === false) return v;
    return !!(window.matchMedia && window.matchMedia("(max-width: 1080px)").matches);
  }

  SC.armyRailCollapsed = railCollapsed;

  SC.armyRailHtml = function (S) {
    var esc = SC.esc;
    var I = Army.idx();
    var c = S ? Army.calc(S) : null;
    var unitRows = [];
    var tacRows = [];
    var collapsed = railCollapsed();

    function costHtml(mineral, gas) {
      var out = '<span class="ari-cost">' + mineral + '<em>矿</em>';
      if (gas) out += '<span class="g">' + gas + '<em>气</em></span>';
      out += '</span>';
      return out;
    }

    function tacRow(t, q, isFac) {
      var gas = (t.cost || 0) * q;
      return '<div class="ari">' +
        '<span class="ari-name" title="' + esc(t.zh) + '">' + esc(t.zh) + (isFac ? '<i>阵营</i>' : (q > 1 ? '<i>×' + q + '</i>' : '')) + '</span>' +
        costHtml(0, gas) +
      '</div>';
    }

    if (S) {
      Object.keys(S.units || {}).forEach(function (id) {
        var u = I.units[id], e = S.units[id];
        if (!u || !e || !(e.qty > 0)) return;
        var chosen = Army.upgradesFor(u, e.size).filter(function (g) {
          return e.upg && e.upg[g.key];
        });
        var per = Army.costOf(u, e.size) + chosen.reduce(function (a, g) { return a + g.cost; }, 0);
        var line = per * e.qty;
        var ups = chosen.map(function (g) {
          return esc(g.zh) + (g.cost ? ' <b>+' + g.cost + '</b>' : '');
        }).join(' · ');
        unitRows.push(
          '<div class="ari">' +
            '<span class="ari-name" title="' + esc(u.zh) + '">' + esc(u.zh) + '<i>×' + e.qty + '</i></span>' +
            costHtml(line, 0) +
            (ups ? '<span class="ari-up" title="' + esc(chosen.map(function (g) { return g.zh; }).join("、")) + '">' + ups + '</span>' : '') +
          '</div>'
        );
      });

      var facSeen = {};
      if (S.faction && I.tactics[S.faction]) {
        facSeen[S.faction] = true;
        tacRows.push(tacRow(I.tactics[S.faction], 1, true));
      }
      Object.keys(S.tactics || {}).forEach(function (id) {
        var t = I.tactics[id], q = S.tactics[id];
        if (!t || !(q > 0) || facSeen[id]) return;
        tacRows.push(tacRow(t, q, !!t.fac));
      });
    }

    var name = S && S.name ? esc(S.name) : "未命名";
    var totals = c ? (c.mineral + "矿/" + c.gas + "气") : "0矿/0气";
    var totalHtml = c
      ? '<span>矿 <b>' + c.mineral + '<em>/' + c.mineralMax + '</em></b></span><span>气 <b>' + c.gas + '<em>/' + c.gasMax + '</em></b></span>'
      : '<span>矿 <b>0</b></span><span>气 <b>0</b></span>';
    return '' +
      '<div class="army-rail' + (collapsed ? " collapsed" : "") + '" data-army-rail>' +
        '<button class="army-rail-head" type="button" data-rail-toggle aria-expanded="' + (collapsed ? "false" : "true") + '" title="展开/收起当前军表">' +
          '<span class="arh-mini">军表</span>' +
          '<span class="arh-title">当前军表</span>' +
          '<span class="arh-sub">' + name + ' · ' + totals + '</span>' +
          '<i class="arh-chev">' + (collapsed ? "▸" : "▾") + '</i>' +
        '</button>' +
        '<div class="army-rail-body">' +
          '<div>' +
            '<div class="ar-group-h">单位 <span>' + unitRows.length + '</span></div>' +
            (unitRows.length ? '<div class="ar-list">' + unitRows.join("") + '</div>' : '<div class="ar-empty">还没有加入单位。</div>') +
          '</div>' +
          '<div>' +
            '<div class="ar-group-h">战术 / 阵营 <span>' + tacRows.length + '</span></div>' +
            (tacRows.length ? '<div class="ar-list">' + tacRows.join("") + '</div>' : '<div class="ar-empty">还没有选择战术卡或阵营卡。</div>') +
          '</div>' +
          '<div class="ar-total">' + totalHtml + '</div>' +
        '</div>' +
      '</div>';
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-rail-toggle]") : null;
    if (!t) return;
    var next = !railCollapsed();
    SC.store.set("railCollapsed", next);
    document.querySelectorAll(".army-rail").forEach(function (el) {
      el.classList.toggle("collapsed", next);
      var b = el.querySelector(".army-rail-head");
      if (!b) return;
      b.setAttribute("aria-expanded", next ? "false" : "true");
      var chev = b.querySelector(".arh-chev");
      if (chev) chev.textContent = next ? "▸" : "▾";
    });
  });
})();
