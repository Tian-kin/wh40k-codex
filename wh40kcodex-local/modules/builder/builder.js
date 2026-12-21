/* SC module: builder | version 1.3.0 | generated from single-file build */
/* view:builder（由 index.html 壳层占位 + 本模块注入） */
(function () {
  var el = document.querySelector('.view[data-view="builder"]');
  if (el) el.innerHTML = "\n<main class=\"page\">\n<div class=\"eyebrow\">ARMY BUILDER</div>\n  <h1 style=\"font-size:clamp(24px,3.4vw,34px);font-weight:900;margin:6px 0 8px\">军队写表器</h1>\n\n  <div class=\"builder-layout\">\n    <div>\n      <div class=\"steps\" id=\"steps\"></div>\n\n      <!-- 步骤 1：战前准备（种族 + 规模 + 阵营卡） -->\n      <div class=\"step-body on\" data-step=\"1\">\n        <div class=\"prep-grid\">\n          <div class=\"prep-block\">\n            <h3 class=\"sec-title\">① 选择种族</h3>\n            <p class=\"sec-sub\">三个种族各自独立成军，卡牌不跨种族混编。</p>\n            <div class=\"racegrid\" id=\"races\"></div>\n          </div>\n          <div class=\"prep-block\">\n            <h3 class=\"sec-title\">② 选择接战规模</h3>\n            <p class=\"sec-sub\">规模决定矿物上限，瓦斯上限固定为矿物的 10%。</p>\n            <div class=\"scalegrid\" id=\"scales\"></div>\n          </div>\n        </div>\n\n        <h3 class=\"sec-title\" style=\"margin-top:14px\">③ 选择阵营卡</h3>\n        <p class=\"sec-sub\">阵营卡开局必选且只能选 1 张。它提供初始槽位，并决定你能带哪些单位与战术卡——卡上的每个子阵营标签都必须出现在阵营卡上。</p>\n        <div class=\"pickgrid\" id=\"facgrid\"></div>\n\n        <div class=\"step-bar\">\n          <button class=\"btn primary\" id=\"go2\" disabled>下一步：集结部队 →</button>\n          <a class=\"btn\" href=\"#/rules?jump=9-1-军队组建\" target=\"_blank\" rel=\"noopener\">看规则书 §9.1</a>\n        </div>\n      </div>\n\n      <!-- 步骤 2：集结部队 -->\n      <div class=\"step-body\" data-step=\"2\">\n        <div class=\"panel\">\n          <div style=\"display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px\">\n            <div class=\"seg\" id=\"shopTab\">\n              <button data-v=\"unit\" class=\"on\">单位与升级</button>\n              <button data-v=\"tactic\">战术卡</button>\n            </div>\n            <label class=\"field\" style=\"max-width:260px\">\n              <svg viewBox=\"0 0 24 24\"><circle cx=\"11\" cy=\"11\" r=\"7\"></circle><path d=\"M20 20l-3.5-3.5\"></path></svg>\n              <input id=\"shopq\" type=\"search\" placeholder=\"搜索卡名 / 关键词\" autocomplete=\"off\">\n            </label>\n            <span class=\"searchhint\" id=\"shopHint\"></span>\n          </div>\n          <div class=\"seg\" id=\"slotFilter\" style=\"flex-wrap:wrap;margin-bottom:12px\">\n            <button data-v=\"all\" class=\"on\">全部槽位</button>\n            <button data-v=\"Core\">核心</button>\n            <button data-v=\"Elite\">精英</button>\n            <button data-v=\"Support\">支援</button>\n            <button data-v=\"Air\">空中</button>\n            <button data-v=\"Hero\">英雄</button>\n          </div>\n          <div class=\"pickgrid\" id=\"shop\"></div>\n        </div>\n\n        <div class=\"panel\" style=\"margin-top:14px\">\n          <h4>已选单位</h4>\n          <div id=\"selUnits\"></div>\n          <h4 style=\"margin-top:18px\">已选战术卡</h4>\n          <div id=\"selTacs\"></div>\n        </div>\n\n        <div style=\"margin-top:20px;display:flex;gap:10px;flex-wrap:wrap\">\n          <button class=\"btn ghost\" data-go=\"1\">← 返回战前准备</button>\n          <button class=\"btn primary\" id=\"go3\">下一步：为艾尔而战 →</button>\n        </div>\n      </div>\n\n      <!-- 步骤 3：为艾尔而战 -->\n      <div class=\"step-body\" data-step=\"3\">\n        <div class=\"panel\">\n          <h4>校验结果</h4>\n          <div class=\"vlist\" id=\"checkList\" style=\"max-height:none\"></div>\n        </div>\n        <div class=\"panel\" style=\"margin-top:14px\">\n          <h4>军表文本</h4>\n          <pre id=\"armyText\" class=\"mono\" style=\"white-space:pre-wrap;font-size:12px;line-height:1.9;color:#cfd8e6;margin:0\"></pre>\n          <div style=\"display:flex;gap:10px;flex-wrap:wrap;margin-top:16px\">\n            <button class=\"btn primary\" id=\"btnSave\">保存到军表库</button>\n            <button class=\"btn\" id=\"btnCopy\">复制分享链接</button>\n            <button class=\"btn\" id=\"btnExport\">导出 .txt</button>\n            <button class=\"btn danger\" id=\"btnClear\">清空重来</button>\n          </div>\n        </div>\n        <div style=\"margin-top:20px\"><button class=\"btn ghost\" data-go=\"2\">← 回去调整集结部队</button></div>\n      </div>\n    </div>\n\n    <!-- 侧栏 -->\n    <aside class=\"side\">\n      <div id=\"builderRail\" class=\"rail-slot\"></div>\n      <div class=\"panel\">\n        <h4>军表信息</h4>\n        <label class=\"field\" style=\"margin-bottom:10px\">\n          <input id=\"armyName\" type=\"text\" placeholder=\"给军表起个名字\" maxlength=\"40\">\n        </label>\n        <div class=\"muted\" style=\"font-size:11.5px\" id=\"armyMeta\">尚未选择种族</div>\n      </div>\n\n      <div class=\"panel\" style=\"margin-top:12px\">\n        <h4>预算</h4>\n        <div class=\"budget\">\n          <div class=\"bl\"><span>矿物</span><b id=\"bm\">0 / 2000</b></div>\n          <div class=\"bar\"><i id=\"bmb\" style=\"width:0%\"></i></div>\n        </div>\n        <div class=\"budget\">\n          <div class=\"bl\"><span>瓦斯</span><b id=\"bg\">0 / 200</b></div>\n          <div class=\"bar gas\"><i id=\"bgb\" style=\"width:0%\"></i></div>\n        </div>\n        <h4 style=\"margin-top:16px\">槽位占用</h4>\n        <div class=\"slotbox\" id=\"slots\"></div>\n      </div>\n\n      <div class=\"panel\" style=\"margin-top:12px\">\n        <h4>校验</h4>\n        <div class=\"vlist\" id=\"vlist\"></div>\n      </div>\n\n      <div class=\"panel\" style=\"margin-top:12px\">\n        <h4>军表库</h4>\n        <div class=\"liblist\" id=\"lib\"></div>\n      </div>\n\n      <div class=\"panel\" style=\"margin-top:12px\">\n        <h4>示例军表</h4>\n        <div class=\"liblist\" id=\"presets\"></div>\n      </div>\n    </aside>\n  </div>\n</main>\n";
})();

/* ============================================================
   军队写表器：分步编辑 + 实时校验 + 军表库
   ============================================================ */
(function () {
  "use strict";
  const esc = SC.esc;
  const I = Army.idx();
  const RACES = Army.RACES, SCALES = Army.SCALES, SLOTS = Army.SLOT_TYPES, SLOT_ZH = Army.SLOT_ZH;

  let S = emptyArmy();
  let STEP = 1;
  let TAB = "unit", SLOTF = "all", Q = "";
  const UPG_OPEN = {};

  function emptyArmy() {
    return { v: 1, name: "", race: null, scale: "standard", faction: null, tactics: {}, units: {} };
  }
  const faction = () => (S.faction ? I.tactics[S.faction] : null);
  const provSet = () => { const f = faction(); return f ? Army.provides(f) : null; };
  const unlocked = card => { const p = provSet(); return !!p && Army.needTags(card).every(t => p.has(t)); };
  const subsOf = c => [...new Set(([(c.kw || ""), ( c.ft || []).join(","), "ut" in c ? "" : (c.tags || "")].join(","))
    .split(",").map(s => s.trim()).filter(Boolean).filter(s => !["Terran", "Zerg", "Protoss"].includes(s)))];

  function hay(c) {
    if (c._hs) return c._hs;
    c._hs = [c.zh, c.name, c.kw, c.tagsZh, c.tags, (c.ft || []).join(" "),
      (c.w || []).map(w => w.zh + " " + w.en).join(" "),
      (c.a || []).map(a => a.zh + " " + a.en).join(" "),
      (c.b || []).map(b => b.zh + " " + b.en).join(" ")].join(" ").toLowerCase();
    return c._hs;
  }

  function saveDraft() { SC.store.set("draft", S); }
  function note(msg) {
    const el = document.getElementById("shopHint");
    if (!el) return;
    el.innerHTML = msg;
    clearTimeout(note._t);
    note._t = setTimeout(() => renderShopHint(), 4200);
  }

  /* ---------------- 步骤 ---------------- */
  const STEP_DEF = [[1, "战前准备"], [2, "集结部队"], [3, "为艾尔而战"]];
  function renderSteps() {
    document.getElementById("steps").innerHTML = STEP_DEF.map(([n, t]) =>
      `<button class="st ${STEP === n ? "on" : ""} ${n < STEP ? "done" : ""}" data-go="${n}" ${(n > 1 && (!S.race || !S.faction)) ? "disabled" : ""}>
        <span class="no">${n < STEP ? "✓" : n}</span>${t}</button>`).join("");
    document.querySelectorAll(".step-body").forEach(b => b.classList.toggle("on", +b.dataset.step === STEP));
  }
  function go(n) {
    n = Math.max(1, Math.min(3, +n || 1));
    if (n > 1 && (!S.race || !S.faction)) return;
    STEP = n; render(); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- 步骤 1 ---------------- */
  function renderRaces() {
    document.getElementById("races").innerHTML = ["Terran", "Zerg", "Protoss"].map(r => {
      const m = RACES[r];
      return `<div class="racecard ${S.race === r ? "on" : ""}" data-race="${r}" data-act="race">
        <div class="ri">${m.mark}</div>
        <div class="rn">${m.zh}</div>
        ${S.race === r ? '<span class="tick">✓</span>' : ""}
      </div>`;
    }).join("");
  }
  function renderScales() {
    document.getElementById("scales").innerHTML = Object.keys(SCALES).map(k => {
      const s = SCALES[k];
      return `<div class="scalecard ${S.scale === k ? "on" : ""}" data-act="scale" data-v="${k}">
        <b>${s.zh}</b><div class="s1">${s.note}</div>
        <div class="s2">矿物 ${s.mineral} · 瓦斯 ${s.gas}</div>
        <div class="s2">战场 ${s.board}</div>
      </div>`;
    }).join("");
  }

  /* ---------------- 步骤 2 ---------------- */
  function renderFac() {
    const grid = document.getElementById("facgrid");
    if (!S.race) { grid.innerHTML = '<div class="empty" style="grid-column:1/-1">请先选择种族。</div>'; return; }
    const list = I.tacticList.filter(t => t.fac && t.f === S.race);
    grid.innerHTML = list.map(t => {
      const slotTxt = SLOTS.filter(k => t.slots && t.slots[k]).map(k => `${SLOT_ZH[k]} ${t.slots[k]}`).join(" · ") || "无槽位";
      return `<div class="pick ${S.faction === t.id ? "on" : ""}" data-act="fac" data-id="${t.id}" role="button" tabindex="0">
        <div class="pn">${esc(t.zh)}</div>
        <div class="pe">${esc(t.name)}</div>
        <div class="pm"><span>${slotTxt}</span></div>
        <div class="pm">${subsOf(t).map(s => `<span>${esc(SC.zh(s))}</span>`).join("") || "<span>通用</span>"}</div>
      </div>`;
    }).join("");
    const btn = document.getElementById("go2");
    if (btn) btn.disabled = !(S.race && S.faction);
  }

  /* ---------------- 步骤 3：商店 ---------------- */
  function shopList() {
    if (!S.race) return [];
    if (TAB === "unit") {
      let list = I.unitList.filter(u => u.f === S.race && !Army.isSummon(u));
      if (SLOTF !== "all") list = list.filter(u => Army.slotOf(u) === SLOTF);
      if (Q) list = list.filter(u => hay(u).includes(Q));
      return list;
    }
    let list = I.tacticList.filter(t => t.f === S.race && !t.fac);
    if (Q) list = list.filter(t => hay(t).includes(Q));
    return list;
  }

  function renderShopHint() {
    const el = document.getElementById("shopHint");
    if (!el) return;
    const n = shopList().length;
    el.innerHTML = TAB === "unit"
      ? `可加入 <b>${n}</b> 个单位（召唤单位不在列表中）`
      : `可加入 <b>${n}</b> 张战术卡`;
  }

  function renderShop() {
    const grid = document.getElementById("shop");
    document.querySelectorAll("#slotFilter button").forEach(b => b.classList.toggle("on", b.dataset.v === SLOTF));
    document.getElementById("slotFilter").style.display = TAB === "unit" ? "flex" : "none";
    const list = shopList();
    const p = provSet() || new Set();
    const why = c => "缺少阵营标签：" + SC.zhList(Army.needTags(c).filter(t => !p.has(t)));
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1">没有可用卡牌。</div>';
    } else if (TAB === "unit") {
      grid.innerHTML = list.map(u => {
        const ok = unlocked(u);
        const sl = Army.slotOf(u);
        const picked = S.units[u.id]
        ? `<span style="color:var(--accent-2)">已选 ${S.units[u.id].qty}</span><button class="pick-del" data-act="rmUnit" data-id="${u.id}" title="移除" type="button">×</button>`
        : "";
        const cost = u.sm.m ? u.sm.c : u.lg.c;
        return `<div class="pick ${ok ? "" : "locked"} ${S.units[u.id] ? "on" : ""}" data-act="addUnit" data-id="${u.id}" role="button" tabindex="0"
          title="${ok ? "点击加入" : why(u)}">
          <div class="pn">${esc(u.zh)}</div>
          <div class="pe">${esc(u.name)}</div>
          <div class="pm">${sl ? `<span>${SLOT_ZH[sl]}槽</span>` : ""}<i>${cost} 矿</i><span>补给 ${u.sm.m ? u.sm.s : u.lg.s}</span>${picked}</div>
        </div>`;
      }).join("");
    } else {
      grid.innerHTML = list.map(t => {
        const ok = unlocked(t);
        const picked = S.tactics[t.id] ? `<span style="color:var(--accent-2)">已选 ${S.tactics[t.id]}</span>` : "";
        return `<div class="pick ${ok ? "" : "locked"} ${S.tactics[t.id] ? "on" : ""}" data-act="addTac" data-id="${t.id}" role="button" tabindex="0"
          title="${ok ? "点击加入" : why(t)}">
          <div class="pn">${esc(t.zh)} ${t.uniq ? '<span class="chip unique" style="font-size:9px">唯一</span>' : ""}</div>
          <div class="pe">${esc(t.name)}</div>
          <div class="pm"><em>${t.cost} 瓦斯</em>${t.res ? `<span>资源 ${t.res}</span>` : ""}${picked}</div>
        </div>`;
      }).join("");
    }
    renderShopHint();
  }

  function unitRow(u, e) {
    const sl = Army.slotOf(u);
    const upgs = Army.upgradesFor(u, e.size);
    const chosen = upgs.filter(g => e.upg && e.upg[g.key]);
    const per = Army.costOf(u, e.size) + chosen.reduce((a, g) => a + g.cost, 0);
    const open = !!UPG_OPEN[u.id];
    return `<div class="unitrow">
      <div class="u-main">
        <div class="u-name">${esc(u.zh)} <span class="badge ${SC.badgeClass(u.utz)}">${esc(u.utz)}</span>${u.uniq ? '<span class="chip unique" style="font-size:9px">唯一</span>' : ""}</div>
        <div class="u-meta">${e.size === "lg" ? "大队" : "小队"} ${Army.modelsOf(u, e.size)} 模型 · 补给 ${Army.supplyOf(u, e.size)} · ${sl ? SLOT_ZH[sl] + " +" + Army.supplyOf(u, e.size) : "不占槽"}</div>
        ${chosen.length ? `<div class="u-selupgs">${chosen.map(g => `<span class="chip">${esc(g.zh)}<i>${g.cost ? "+" + g.cost + " 矿" : "替换"}</i></span>`).join("")}</div>` : ""}
        ${upgs.length ? `<div class="upgtoggle" data-act="upgtoggle" data-id="${u.id}">升级 ${chosen.length ? "（已选 " + chosen.length + "，+" + chosen.reduce((a, g) => a + g.cost, 0) + " 矿）" : "（" + upgs.length + " 项可选）"} ${open ? "▴" : "▾"}</div>` : ""}
        <div class="upglist ${open ? "open" : ""}" data-upg="${u.id}">
          ${upgs.map(g => `<label class="upgrow"><input type="checkbox" data-act="upg" data-id="${u.id}" data-key="${g.key}" ${e.upg && e.upg[g.key] ? "checked" : ""}>
            <span class="upg-main"><span class="upg-name">${esc(g.zh)}${g.replace ? ' <span class="muted">（替换 ' + esc(g.replace) + "）</span>" : ""}</span>
            ${g.desc ? `<span class="upg-desc">${esc(g.desc)}</span>` : ""}</span><span class="uc">+${g.cost}</span></label>`).join("")}
        </div>
      </div>
      <div class="u-ctl">
        ${Army.hasSize(u, "sm") && Army.hasSize(u, "lg") ? `<div class="sizeseg">
          <button data-act="size" data-id="${u.id}" data-size="sm" class="${e.size === "sm" ? "on" : ""}">小队</button>
          <button data-act="size" data-id="${u.id}" data-size="lg" class="${e.size === "lg" ? "on" : ""}">大队</button>
        </div>` : `<div class="sizeseg single">${e.size === "lg" ? "大队" : "小队"}</div>`}
        <div class="stepper">
          <button data-act="dec" data-id="${u.id}">−</button><span>${e.qty}</span><button data-act="inc" data-id="${u.id}">+</button>
        </div>
        <div class="u-cost">${per * e.qty} 矿</div>
        <button class="btn sm danger" data-act="del" data-id="${u.id}">移除</button>
      </div>
    </div>`;
  }

  function renderSel() {
    const ue = Object.keys(S.units).filter(id => S.units[id] && S.units[id].qty > 0);
    const box = document.getElementById("selUnits");
    box.innerHTML = ue.length
      ? ue.map(id => unitRow(I.units[id], S.units[id])).join("")
      : '<div class="muted" style="font-size:12px;padding:6px 2px">还没有加入单位。</div>';

    const te = Object.keys(S.tactics).filter(id => S.tactics[id] > 0);
    document.getElementById("selTacs").innerHTML = te.length
      ? te.map(id => {
        const t = I.tactics[id], q = S.tactics[id];
        const slotTxt = SLOTS.filter(k => t.slots && t.slots[k]).map(k => SLOT_ZH[k] + "+" + t.slots[k] * q).join(" ");
        return `<div class="armyrow">
          <div><div class="an">${esc(t.zh)}${t.uniq ? ' <span class="chip unique" style="font-size:9px">唯一</span>' : ""}</div>
          <div class="am">${slotTxt || "无槽位"}${t.cls ? " · " + (t.cls === "creep" ? "菌毯" : "病毒") : ""}</div></div>
          <div class="stepper"><button data-act="tdec" data-id="${id}">−</button><span>${q}</span><button data-act="tinc" data-id="${id}">+</button></div>
          <div class="ac">${t.cost * q} 瓦斯</div>
          <button class="btn sm danger" data-act="tdel" data-id="${id}">移除</button>
        </div>`;
      }).join("")
      : '<div class="muted" style="font-size:12px;padding:6px 2px">还没有加入战术卡。战术卡用瓦斯购买，并提供槽位。</div>';
  }

  /* ---------------- 侧栏 ---------------- */
  function renderSide() {
    const c = Army.calc(S);
    const nameEl = document.getElementById("armyName");
    if (document.activeElement !== nameEl) nameEl.value = S.name || "";

    document.getElementById("armyMeta").textContent = S.race
      ? `${RACES[S.race].zh} · ${c.scale.zh} · ${c.fac ? c.fac.zh : "未选阵营卡"}`
      : "尚未选择种族";

    const mp = Math.min(100, (c.mineral / c.mineralMax) * 100);
    const gp = Math.min(100, (c.gas / c.gasMax) * 100);
    document.getElementById("bm").textContent = `${c.mineral} / ${c.mineralMax}`;
    document.getElementById("bg").textContent = `${c.gas} / ${c.gasMax}`;
    const mb = document.getElementById("bmb"), gb = document.getElementById("bgb");
    mb.style.width = mp + "%"; mb.classList.toggle("over", c.over.mineral);
    gb.style.width = gp + "%"; gb.classList.toggle("over", c.over.gas);

    document.getElementById("slots").innerHTML = SLOTS.map(k => {
      const over = c.use[k] > c.prov[k];
      return `<div class="slotrow ${over ? "over" : ""}"><span>${SLOT_ZH[k]}</span><b>${c.use[k]}/${c.prov[k]}</b></div>`;
    }).join("");

    renderV(document.getElementById("vlist"));
    const railEl = document.getElementById("builderRail");
    if (railEl) railEl.innerHTML = SC.armyRailHtml(S);
  }

  function renderV(box) {
    if (!S.race) { box.innerHTML = '<div class="vitem warn">先选择种族与规模。</div>'; return; }
    const issues = Army.validate(S);
    box.innerHTML = issues.map(x =>
      `<div class="vitem ${x.level}"><span>${esc(x.msg)}</span>${x.ref ? `<span class="ref">${esc(x.ref)}</span>` : ""}</div>`).join("");
  }

  /* ---------------- 步骤 4 ---------------- */
  function renderReview() {
    document.getElementById("armyText").textContent = Army.toText(S);
    renderV(document.getElementById("checkList"));
  }

  /* ---------------- 军表库 / 示例 ---------------- */
  function renderLib() {
    const list = SC.store.get("armies", []);
    const box = document.getElementById("lib");
    box.innerHTML = list.length ? list.map((a, i) => `
      <div class="libitem"><div style="flex:1;min-width:0">
        <div class="ln">${esc(a.name || "未命名")}</div>
        <div class="lm">${esc(a.meta || "")}</div>
      </div>
      <button class="btn sm" data-act="loadArmy" data-i="${i}">载入</button>
      <button class="btn sm danger" data-act="delArmy" data-i="${i}">×</button></div>`).join("")
      : '<div class="muted" style="font-size:11.5px">还没有保存的军表。</div>';

    const pr = window.SC_PRESETS || [];
    document.getElementById("presets").innerHTML = pr.map((p, i) => `
      <div class="libitem"><div style="flex:1;min-width:0">
        <div class="ln">${esc(p.zh)}</div><div class="lm">${esc(p.tag || "")}</div>
      </div>
      <button class="btn sm" data-act="loadPreset" data-i="${i}">载入</button></div>`).join("");
  }

  /* ---------------- 渲染总入口 ---------------- */
  function render() {
    renderSteps();
    renderRaces();
    renderScales();
    renderFac();
    renderShop();
    renderSel();
    renderSide();
    renderReview();
    renderLib();
    saveDraft();
  }

  /* ---------------- 数据操作 ---------------- */
  function setRace(r) {
    if (S.race === r) return;
    const had = Object.keys(S.units).length + Object.keys(S.tactics).length;
    S.race = r;
    if (had) { S.units = {}; S.tactics = {}; }
    const f = faction();
    if (f && f.f !== r) S.faction = null;
    render();
  }
  function addUnit(id) {
    const u = I.units[id];
    if (!u) return;
    if (!unlocked(u)) return note(`<span style="color:#ff9aa3">「${esc(u.zh)}」缺少阵营标签：${esc(SC.zhList(Army.needTags(u).filter(t => !provSet().has(t))))}</span>`);
    if (Army.isUnique(u) && S.units[id]) return note(`<span style="color:#ff9aa3">「${esc(u.zh)}」是唯一单位，只能带 1 个。</span>`);
    const size = Army.hasSize(u, "sm") ? "sm" : "lg";
    if (!S.units[id]) S.units[id] = { size: size, qty: 1, upg: {} };
    else S.units[id].qty += 1;
    render();
  }
  function addTac(id) {
    const t = I.tactics[id];
    if (!t) return;
    if (!unlocked(t)) return note(`<span style="color:#ff9aa3">「${esc(t.zh)}」缺少阵营标签：${esc(SC.zhList(Army.needTags(t).filter(x => !provSet().has(x))))}</span>`);
    const cur = S.tactics[id] || 0;
    if (t.uniq && cur >= 1) return note(`<span style="color:#ff9aa3">「${esc(t.zh)}」是唯一卡，只能选 1 张。</span>`);
    S.tactics[id] = cur + 1;
    render();
  }

  /* ---------------- 事件 ---------------- */
  function bind() {
    document.addEventListener("click", e => {
      const goEl = e.target.closest("[data-go]");
      if (goEl) { go(+goEl.dataset.go); return; }

      const el = e.target.closest("[data-act]");
      if (!el) return;
      const act = el.dataset.act, id = el.dataset.id;

      switch (act) {
        case "race": setRace(el.dataset.race); break;
        case "scale": S.scale = el.dataset.v; render(); break;
        case "fac":
          S.faction = S.faction === id ? null : id;
          render();
          break;
        case "rmUnit": { const e = S.units[id]; if (!e) break; e.qty -= 1; if (e.qty <= 0) delete S.units[id]; saveDraft(); render(); break; }
        case "addUnit": addUnit(id); break;
        case "addTac": addTac(id); break;
        case "size": S.units[id].size = el.dataset.size; S.units[id].upg = {}; render(); break;
        case "inc": S.units[id].qty += 1; render(); break;
        case "dec":
          S.units[id].qty -= 1;
          if (S.units[id].qty <= 0) delete S.units[id];
          render(); break;
        case "del": delete S.units[id]; delete UPG_OPEN[id]; render(); break;
        case "tinc": S.tactics[id] = (S.tactics[id] || 0) + 1; render(); break;
        case "tdec":
          S.tactics[id] = (S.tactics[id] || 0) - 1;
          if (S.tactics[id] <= 0) delete S.tactics[id];
          render(); break;
        case "tdel": delete S.tactics[id]; render(); break;
        case "upgtoggle": UPG_OPEN[id] = !UPG_OPEN[id]; render(); break;
        case "loadArmy": {
          const a = SC.store.get("armies", [])[+el.dataset.i];
          const st = a && Army.decode(a.code);
          if (st) { S = st; STEP = 3; render(); }
          break;
        }
        case "delArmy": {
          const list = SC.store.get("armies", []);
          list.splice(+el.dataset.i, 1);
          SC.store.set("armies", list); renderLib();
          break;
        }
        case "loadPreset": {
          const p = (window.SC_PRESETS || [])[+el.dataset.i];
          const st = p && Army.decodePack(p.p);
          if (st) { S = st; STEP = 3; render(); }
          break;
        }
      }
    });

    document.addEventListener("change", e => {
      const el = e.target;
      if (el.dataset && el.dataset.act === "upg") {
        const id = el.dataset.id, key = el.dataset.key;
        if (!S.units[id]) return;
        S.units[id].upg = S.units[id].upg || {};
        if (el.checked) S.units[id].upg[key] = true; else delete S.units[id].upg[key];
        render();
      }
    });

    document.getElementById("go2").addEventListener("click", () => { if (S.race && S.faction) go(2); });
    document.getElementById("go3").addEventListener("click", () => go(3));

    document.getElementById("shopTab").addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      TAB = b.dataset.v;
      document.querySelectorAll("#shopTab button").forEach(x => x.classList.toggle("on", x === b));
      renderShop();
    });
    document.getElementById("slotFilter").addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      SLOTF = b.dataset.v; renderShop();
    });
    document.getElementById("shopq").addEventListener("input", e => {
      Q = e.target.value.trim().toLowerCase();
      renderShop();
    });
    document.getElementById("armyName").addEventListener("input", e => {
      S.name = e.target.value; saveDraft();
      const pr = document.getElementById("builderRail");
      if (pr) pr.innerHTML = SC.armyRailHtml(S);
    });

    document.getElementById("btnSave").addEventListener("click", () => {
      const c = Army.calc(S);
      const list = SC.store.get("armies", []);
      list.unshift({
        name: S.name || `${RACES[S.race] ? RACES[S.race].zh : ""}${c.scale.zh}军表`,
        meta: `${S.race ? RACES[S.race].zh : ""} · ${c.scale.zh} · 矿物 ${c.mineral}/${c.mineralMax}`,
        code: Army.encode(S), at: Date.now()
      });
      SC.store.set("armies", list.slice(0, 30));
      renderLib();
      const vs = (Army.validate ? Army.validate(S) : []);
      const errs = vs.filter(v => v.level === "err");
      if (SC.toast) SC.toast(errs.length
        ? "已保存到军表库，但这份军表还不合法：" + errs[0].msg
        : "已保存到军表库", errs.length ? "warn" : "ok");
      const b = document.getElementById("btnSave");
      b.textContent = "已保存 ✓";
      setTimeout(() => (b.textContent = "保存到军表库"), 1600);
    });

    document.getElementById("btnCopy").addEventListener("click", () => {
      const url = location.href.split(/[?#]/)[0] + "?code=" + Army.encode(S);
      const done = () => {
        const b = document.getElementById("btnCopy");
        b.textContent = "已复制 ✓";
        setTimeout(() => (b.textContent = "复制分享链接"), 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(() => copyFallback(url, done));
      } else copyFallback(url, done);
    });

    document.getElementById("btnExport").addEventListener("click", () => {
      const blob = new Blob([Army.toText(S)], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (S.name || "星际争霸军表") + ".txt";
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    });

    document.getElementById("btnClear").addEventListener("click", () => {
      if (!confirm("清空当前军表？已保存的军表库不受影响。")) return;
      S = emptyArmy(); STEP = 1; render();
    });

    document.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const el = e.target.closest && e.target.closest('[data-act][role="button"]');
      if (!el) return;
      e.preventDefault();
      el.click();
    });
  }

  function copyFallback(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (err) { prompt("复制这个链接：", text); }
    ta.remove();
  }

  /* ---------------- 深链 / 初始化 ---------------- */
  function switchRace(r) {
    if (S.race && S.race !== r) { S.units = {}; S.tactics = {}; S.faction = null; S.name = ""; }
    S.race = r;
  }

  function fromUrl(get) {
    get = get || (SC.query || function () { return null; });
    var stepQ = get("step");
    get = get || SC.query;
    const code = get("code");
    if (code) { const st = Army.decode(code); if (st) { S = st; STEP = 3; } }

    const r = get("race");
    if (r && RACES[r]) switchRace(r);

    const fac = get("fac");
    if (fac && I.tactics[fac] && I.tactics[fac].fac) {
      switchRace(I.tactics[fac].f);
      S.faction = fac;
      STEP = 2;
    }
    if (stepQ) { var _n = +stepQ; if (_n >= 1 && _n <= 3) STEP = _n; }

    const add = get("add");
    if (add) {
      const [kind, raw] = add.split(":");
      const id = decodeURIComponent(raw || "");
      const card = kind === "unit" ? I.units[id] : I.tactics[id];
      if (card) {
        switchRace(card.f);
        /* 深链未指定阵营卡时，自动挑一张覆盖该卡标签的阵营卡，避免卡在"未解锁" */
        if (!S.faction) {
          const fit = I.tacticList.filter(t => t.fac && t.f === card.f)
            .find(t => { const pv = Army.provides(t); return Army.needTags(card).every(x => pv.has(x)); });
          if (fit) S.faction = fit.id;
        }
        if (kind === "unit") addUnit(id); else addTac(id);
        STEP = 2;
      }
    }

    const preset = get("preset");
    if (preset && window.SC_PRESETS) {
      const p = window.SC_PRESETS.find(x => x.id === preset);
      if (p) { const st = Army.decodePack(p.p); if (st) { S = st; STEP = 3; } }
    }
  }

  /* 供单文件版路由调用：#/builder?add=unit:marine */
  window.SC_builderApply = function (qs) {
    const p = new URLSearchParams(qs || "");
    fromUrl(k => p.get(k));
    render();
  };

  function init() {
    /* 带深链参数时从干净军表开始，避免和上次草稿串味 */
    const link = ["code", "race", "fac", "add", "preset"].some(k => SC.query(k));
    const draft = SC.store.get("draft", null);
    if (draft && draft.race && !link) S = draft;
    fromUrl();
    bind();
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
