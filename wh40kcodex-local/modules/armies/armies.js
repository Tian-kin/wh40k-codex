/* SC module: armies | version 1.3.0 | generated from single-file build */
/* view:armies（由 index.html 壳层占位 + 本模块注入） */
(function () {
  var el = document.querySelector('.view[data-view="armies"]');
  if (el) el.innerHTML = "\n<main class=\"page\">\n<section class=\"hero small\">\n    <div class=\"eyebrow\">MY ARMIES</div>\n    <h1>我的军表</h1>\n      </section>\n\n  <div class=\"armies-layout\" id=\"armiesLayout\">\n    <div class=\"armies-main\">\n      <div id=\"armyCards\" class=\"army-cards\"></div>\n      <div id=\"armyDetail\" class=\"army-detail\"></div>\n    </div>\n    <aside id=\"armiesRail\" class=\"armies-rail\"></aside>\n  </div>\n</main>\n";
})();

(function () {
  "use strict";
  const esc = s => SC.esc(s == null ? "" : s);
  const PHASES = ["移动阶段", "突击阶段", "近战阶段", "任意阶段"];
  const norm = s => String(s || "").trim().toLowerCase();

  let ARMIES = [];
  let cur = -1;
  let S = null;
  let phase = "";
  let phaseOpen = true;
  let openUpg = {};

  function kw(t) { return window.SC && SC.kwify ? SC.kwify(t) : esc(t); }
  const U = id => (window.SC_CARDS.units || []).find(x => x.id === id);
  const T = id => (window.SC_CARDS.tactics || []).find(x => x.id === id);

  /* 去掉描述里重复的属性行（数据本身带「射程: 12」这类行） */
  const DESC_STAT_RE = /^(射程|目标|射速|命中|伤害|克制|阶段)\s*[:：]/;
  function cleanDesc(s) {
    if (!s) return "";
    return String(s).split(/\r?\n/)
      .map(x => x.trim())
      .filter(x => x && !DESC_STAT_RE.test(x))
      .join("\n");
  }
  /* ---------- 数据 ---------- */
  function phaseOf(pz) {
    const z = SC.zh(pz || "");
    if (/任意/.test(z) || /Any/i.test(pz || "")) return "任意阶段";
    for (const p of PHASES) if (z.indexOf(p) >= 0) return p;
    return "任意阶段";
  }

  function upgradesOf(u, size) {
    const out = [];
    (u.w || []).forEach((w, i) => {
      const linked = w.lk && w.lk !== "-";
      const c = size === "lg" ? (w.cl || w.cs || 0) : (w.cs || w.cl || 0);
      if (!linked && !c) return;
      out.push({ key: "w" + i, kind: "w", raw: w, cost: c, name: w.zh || w.en });
    });
    (u.a || []).forEach((a, i) => {
      const cs = a.cs || 0, cl = a.cl || 0;
      if (!cs && !cl) return;
      out.push({ key: "a" + i, kind: "a", raw: a, cost: size === "lg" ? (cl || cs) : (cs || cl), name: a.zh || a.en });
    });
    return out;
  }

  function effective(u, size, upg) {
    const ups = upgradesOf(u, size);
    const picked = ups.filter(x => upg && upg[x.key]);
    const replaced = new Set(picked.filter(x => x.raw.lk && x.raw.lk !== "-").map(x => norm(x.raw.lk)));
    /* 未购买的升级武器不算在「现有武器」里 */
    const upgW = new Set(ups.filter(x => x.kind === "w").map(x => norm(x.raw.en)));
    const boughtW = new Set(picked.filter(x => x.kind === "w").map(x => norm(x.raw.en)));
    const weapons = (u.w || []).filter(w => !replaced.has(norm(w.en)) && (!upgW.has(norm(w.en)) || boughtW.has(norm(w.en))));
    const abilities = (u.a || []).filter(a => !replaced.has(norm(a.en)));
    picked.forEach(x => {
      if (x.kind === "w") weapons.push(x.raw);
      else abilities.push(x.raw);
    });
    return { weapons, abilities, ups, picked };
  }

  function unitEntries() {
    return Object.keys(S.units || {})
      .filter(id => S.units[id] && S.units[id].qty > 0)
      .map(id => ({ id, e: S.units[id], u: U(id) }))
      .filter(x => x.u);
  }

  function collectSkills() {
    const out = [];
    unitEntries().forEach(({ e, u }) => {
      const eff = effective(u, e.size, e.upg || {});
      eff.abilities.forEach(a => {
        out.push({
          phase: phaseOf(a.pz),
          name: a.zh || a.en,
          src: u.zh + (e.qty > 1 ? " ×" + e.qty : ""),
          desc: a.dz || "",
          cost: (e.size === "lg" ? (a.cl || a.cs) : (a.cs || a.cl)) || 0
        });
      });
    });
    Object.keys(S.tactics || {}).forEach(tid => {
      if (!S.tactics[tid]) return;
      const t = T(tid);
      if (!t) return;
      (t.b || []).forEach(b => {
        const dz = b.dz || b.desc_zh || "";
        let ph = "任意阶段";
        for (const p of PHASES) if (dz.indexOf(p) >= 0) { ph = p; break; }
        out.push({ phase: ph, name: b.zh || b.name_zh || b.name, src: t.zh + "（战术卡）", desc: dz, cost: 0 });
      });
    });
    return out;
  }

  /* ---------- 军表卡片 ---------- */
  function renderCards() {
    const box = document.getElementById("armyCards");
    if (!box) return;
    let html = "";
    if (!ARMIES.length) {
      const presets = (window.SC_PRESETS || []).map((x, i) =>
        `<button class="acard preset" data-preset="${i}" type="button">
          <b>示例 · ${esc(x.zh)}</b><span>${esc(x.tag || "")}</span>
        </button>`).join("");
      html = `<p class="muted army-empty">还没有保存的军表。可以先从示例开始，或去写表器配一份再「保存到军表库」。</p>` + presets;
    } else {
      html = ARMIES.map((a, i) => {
        const st = Army.decode(a.code);
        const c = st ? Army.calc(st) : null;
        return `<button class="acard${i === cur ? " on" : ""}" data-pick="${i}" type="button">
          <b>${esc(a.name || "未命名军表")}</b>
          <span>${esc(a.meta || "")}</span>
          ${c ? `<em class="apill">${c.mineral} 矿</em>` : ""}
        </button>`;
      }).join("");
    }
    html += `<button class="acard new" id="armyNew" type="button"><b>＋ 新建军表</b><span>去写表器配一份</span></button>`;
    box.innerHTML = html;
  }

  function renderRail() {
    const el = document.getElementById("armiesRail");
    if (el) el.innerHTML = SC.armyRailHtml(S);
  }

  /* ---------- 详情 ---------- */
  function renderDetail() {
    const box = document.getElementById("armyDetail");
    if (!box) return;
    renderRail();
    if (!S) {
      box.innerHTML = '<p class="muted army-empty">点上面任意一份军表，查看它的阶段技能与单位数据。</p>';
      return;
    }
    const c = Army.calc(S);
    const skills = collectSkills();
    const counts = {};
    PHASES.forEach(p => (counts[p] = 0));
    skills.forEach(s => (counts[s.phase] = (counts[s.phase] || 0) + 1));
    const list = phase ? skills.filter(s => s.phase === phase) : skills;

    box.innerHTML = `
      <div class="army-head">
        <div class="ah-line">
          <h2>${esc(S.name || "未命名军表")}</h2>
          <span class="muted">${(SC.raceMeta(S.race) || {}).zh || ""} · ${c.scale.zh}${S.faction && T(S.faction) ? " · 阵营卡：" + esc(T(S.faction).zh) : ""}</span>
        </div>
        <div class="army-chips">
          <span class="chip">矿物 <b>${c.mineral}</b> / ${c.mineralMax}</span>
          <span class="chip">瓦斯 <b>${c.gas}</b> / ${c.gasMax}</span>
          <span class="chip">补给 ${c.supply}</span>
          ${Army.SLOT_TYPES.map(k => `<span class="chip">${Army.SLOT_ZH[k]} ${c.use[k]}/${c.prov[k]}</span>`).join("")}
        </div>
        <div class="army-tools">
          <button class="btn sm" data-act="add-units" type="button">添加单位</button>
          <button class="btn sm ghost" data-act="rename" type="button">重命名</button>
          <button class="btn sm ghost" data-act="export" type="button">导出</button>
          <button class="btn sm ghost" data-act="share" type="button">分享军表</button>
          <button class="btn sm ghost" data-act="open-share" type="button">打开分享的军表</button>
          <button class="btn sm ghost danger" data-act="delete" type="button">删除</button>
        </div>
      </div>

      <div class="phase-block${phaseOpen ? "" : " collapsed"}">
        <button class="rail-h rail-toggle phase-toggle" data-phasetoggle="1" type="button" aria-expanded="${phaseOpen ? "true" : "false"}"><span>按阶段看技能</span><i>${phaseOpen ? "▾" : "▸"}</i></button>
        <div class="phasebar" ${phaseOpen ? "" : "hidden"}>
          <button class="phasebtn${phase ? "" : " on"}" data-phase="" type="button">全部 <b>${skills.length}</b></button>
          ${PHASES.map(p => `<button class="phasebtn${phase === p ? " on" : ""}" data-phase="${p}" type="button">《${p}》 <b>${counts[p] || 0}</b></button>`).join("")}
        </div>
        <div class="phase-list" ${phaseOpen ? "" : "hidden"}>
          ${list.length ? list.map(s => `<div class="ph-row">
              <div class="ph-head"><b>${esc(s.name)}</b>
                <em class="ds-tag phase">《${s.phase}》</em>
                <span class="ph-src">${esc(s.src)}</span>
                ${s.cost ? `<span class="ph-cost">+${s.cost} 矿</span>` : ""}
              </div>
              <div class="ph-desc">${kw(s.desc)}</div>
            </div>`).join("") : '<p class="muted">这个阶段没有可用技能。</p>'}
        </div>
      </div>

      <div class="army-units">
        <div class="rail-h">单位</div>
        <div class="ugrid">${unitEntries().map(x => unitRow(x)).join("") || '<p class="muted">没有单位。</p>'}</div>
      </div>

      <div class="army-tacs">
        <div class="rail-h">战术卡与阵营卡</div>
        ${(() => {
          const rows = [];
          Object.keys(S.tactics || {}).forEach(tid => {
            if (!S.tactics[tid]) return;
            const t = T(tid);
            if (!t) return;
            rows.push(`<div class="tac-row"><b>${esc(t.zh)}</b><span>${t.fac ? "阵营卡" : "战术卡"}${t.cost ? " · " + t.cost + " 瓦斯" : ""} × ${S.tactics[tid]}</span>
              <button class="btn sm ghost danger" data-act="tac-remove" data-tid="${tid}" type="button">移除</button></div>`);
          });
          return rows.join("") || '<p class="muted">没有战术卡。</p>';
        })()}
      </div>`;
  }

  /* 单位小卡（常态最小化） */
  function unitRow({ id, e, u }) {
    const upg = e.upg || {};
    const eff = effective(u, e.size, upg);
    const bought = new Set(eff.picked.map(x => norm(x.name)));
    const names = []
      .concat(eff.picked.map(x => "1× " + x.name))
      .concat(eff.weapons.filter(w => !bought.has(norm(w.zh || w.en))).map(w => "1× " + (w.zh || w.en)));
    const lines = names.slice(0, 4);
    const cost = Army.costOf ? Army.costOf(u, e.size) : 0;
    const total = (cost + eff.picked.reduce((n, x) => n + x.cost, 0)) * e.qty;
    return `<div class="ucard" data-open="${id}">
      <span class="uthumb">${esc((u.zh || "?").slice(0, 1))}</span>
      <div class="ubody">
        <div class="utop"><b>${esc(u.zh)}</b><em>${e.size === "lg" ? "大队" : "小队"}</em></div>
        <div class="ulist">${lines.map(esc).join("<br>") || "—"}</div>
        <div class="ucost">${total} 矿 · ${Army.supplyOf ? Army.supplyOf(u, e.size) : ""} 补给 × ${e.qty}</div>
      </div>
      <div class="uops" data-stop="1">
        <button class="btn sm ghost" data-act="minus" data-uid="${id}" type="button">−</button>
        <span class="uqty">${e.qty}</span>
        <button class="btn sm ghost" data-act="plus" data-uid="${id}" type="button">＋</button>
      </div>
    </div>`;
  }

  /* ---------- 单位详情弹层（可编辑） ---------- */
  function unitSheet(uid) {
    const e = S.units[uid], u = U(uid);
    if (!e || !u) return;
    const upg = e.upg || {};
    const eff = effective(u, e.size, upg);
    const hex = [["生命", u.st.HP], ["闪避", u.st.Evade], ["护甲", u.st.Armour], ["速度", u.st.Speed], ["体型", u.st.Size], ["护盾", u.st.Shield]]
      .map(([k, v]) => `<span class="ds-hex"><i>${esc(v || "-")}</i><b>${k}</b></span>`).join("");
    const weapons = eff.weapons.map(w => `<div class="wpn">
        <div class="wpn-head"><b>${esc(w.zh || w.en)}</b><em>${esc(SC.zh(w.pz || ""))}</em></div>
${(w.kw && SC.zh(w.kw)) ? `<div class="wpn-kw"><i>关键词</i>${String(SC.zh(w.kw)).split(/[,，]\s*/).filter(Boolean).map(k => (SC.kwChip ? SC.kwChip(k) : `<span class="kwtap has" data-kw="${esc(k)}">${esc(k)}</span>`)).join("")}</div>` : ""}
        <div class="wpn-stats">${[["射程", w.rng === "E" ? "接战" : w.rng], ["目标", SC.zhTgt(w.tgt)], ["射速", w.roa], ["命中", w.hit], ["伤害", w.dmg], ["克制", SC.zh(w.srg || "")]]
          .map(([k, v]) => `<span><i>${k}</i><b>${esc(v == null || v === "" ? "-" : v)}</b></span>`).join("")}</div>
        ${cleanDesc(w.dz) ? `<div class="wpn-desc">${kw(cleanDesc(w.dz))}</div>` : ""}
      </div>`).join("") || '<p class="muted">没有武器。</p>';
    const abilities = eff.abilities.map(a => `<div class="ab">
        <div class="ab-head"><b>${esc(a.zh || a.en)}</b><em class="ds-tag phase">《${phaseOf(a.pz)}》</em>
          <span class="muted">${esc(SC.zh(a.az || ""))}</span>
          ${(a.cs || a.cl) ? `<span class="upg-cost">+${e.size === "lg" ? (a.cl || a.cs) : (a.cs || a.cl)} 矿</span>` : ""}</div>
        <div class="ab-desc">${kw(a.dz || "")}</div>
      </div>`).join("") || "";
    const upgRows = eff.ups.map(x => `<label class="upg-pick${upg[x.key] ? " on" : ""}">
        <input type="checkbox" data-upg="${x.key}" data-uid="${uid}" ${upg[x.key] ? "checked" : ""}>
        <span>${esc(x.name)}</span><em>${x.cost ? "+" + x.cost + " 矿" : "替换"}</em>
      </label>`).join("");

    SC.openSheet(`<div class="ds" style="--ds-accent:${(SC.raceMeta(u.f) || {}).accent || "#2e6bff"}">
      <div class="ds-top">
        <button class="ds-close sheet-close" aria-label="关闭">✕</button>
        <div class="ds-titlebar"><h2 class="ds-title">${esc(u.zh)}</h2><span class="slot-badge">${Army.SLOT_ZH[Army.slotOf(u)] || "无槽位"}</span></div>
        <div class="ds-en">${esc(u.en)}</div>
        <div class="ds-meta">
          <span class="chip">${(SC.raceMeta(u.f) || {}).zh}</span>
          <span class="chip">${e.size === "lg" ? "大队" : "小队"} ${Army.modelsOf(u, e.size)} 模型</span>
          <span class="chip">补给 ${Army.supplyOf(u, e.size)}</span>
          <span class="chip">× ${e.qty}</span>
        </div>
      </div>
      <div class="ds-hexes">${hex}</div>
      <div class="ds-body">
        <div class="ds-bar"><i>✦</i>武器<i class="n">${eff.weapons.length}</i></div>
        ${weapons}
        ${abilities.length ? `<div class="ds-bar"><i>✧</i>技能<i class="n">${eff.abilities.length}</i></div>${abilities}` : ""}
        <div class="ds-bar"><i>↑</i>可购升级<i class="n">${eff.picked.length}/${eff.ups.length}</i></div>
        <div class="upg-list open">${upgRows || '<p class="muted">没有可购升级。</p>'}</div>
      </div>
      <div class="ds-foot">
        <div class="sheet-ops">
          <button class="btn ghost" data-act="minus" data-uid="${uid}" type="button">−</button>
          <span class="uqty">${e.qty}</span>
          <button class="btn ghost" data-act="plus" data-uid="${uid}" type="button">＋</button>
          ${Army.hasSize(u, "lg") && Army.hasSize(u, "sm") ? `<button class="btn ghost" data-act="size" data-uid="${uid}" data-size="${e.size === "lg" ? "sm" : "lg"}" type="button">切到${e.size === "lg" ? "小队" : "大队"}</button>` : ""}
          <button class="btn ghost danger" data-act="remove" data-uid="${uid}" type="button">移出军表</button>
        </div>
      </div>
    </div>`, "paper");
  }

  /* ---------- 导出 ---------- */
  function exportText() {
    const c = Army.calc(S);
    const lines = [];
    lines.push(`【${S.name || "未命名军表"}】 ${(SC.raceMeta(S.race) || {}).zh || ""} · ${c.scale.zh}`);
    if (S.faction && T(S.faction)) lines.push(`阵营卡：${T(S.faction).zh}`);
    lines.push(`矿物 ${c.mineral} / ${c.mineralMax}　瓦斯 ${c.gas} / ${c.gasMax}　补给 ${c.supply}`);
    lines.push(`槽位：${Army.SLOT_TYPES.map(k => `${Army.SLOT_ZH[k]} ${c.use[k]}/${c.prov[k]}`).join("　")}`);
    lines.push("");
    lines.push("— 战术卡 —");
    Object.keys(S.tactics || {}).forEach(tid => {
      const t = T(tid);
      if (!t || !S.tactics[tid]) return;
      lines.push(`· ${t.zh} ×${S.tactics[tid]}　瓦斯 ${t.cost}${t.uniq ? "　[唯一]" : ""}`);
    });
    lines.push("");
    lines.push("— 单位 —");
    unitEntries().forEach(({ e, u }) => {
      const eff = effective(u, e.size, e.upg || {});
      const base = Army.costOf(u, e.size);
      const add = eff.picked.reduce((n, x) => n + x.cost, 0);
      const total = (base + add) * e.qty;
      const up = eff.picked.length ? "　[" + eff.picked.map(x => x.name + (x.cost ? " +" + x.cost : "")).join("、") + "]" : "";
      lines.push(`· ${u.zh} ×${e.qty}（${e.size === "lg" ? "大队" : "小队"} ${Army.modelsOf(u, e.size)} 模型 / 补给 ${Army.supplyOf(u, e.size)}）　矿物 ${total}${up}`);
    });
    return lines.join("\n");
  }

  function doShare() {
    if (!S) return;
    var code;
    try { code = SC.share.encodeArmy(S); }
    catch (e) { if (SC.toast) SC.toast("生成失败：" + (e.message || "未知错误"), "warn"); return; }
    SC.openSheet(`<div class="ds">
      <div class="ds-top"><button class="ds-close sheet-close" aria-label="关闭">✕</button><h2 class="ds-title">分享军表</h2><div class="ds-en">SHARE ARMY</div>
        <div class="ds-meta"><span class="chip">${esc(S.name || "未命名军表")}</span></div></div>
      <div class="ds-body">
        <p class="muted">把下面这串十六进制代码发给对方，对方在「我的军表 → 打开分享的军表」中粘贴即可还原。</p>
        <textarea id="shareCode" class="share-code" readonly>${esc(code)}</textarea>
        <div class="home-actions"><button class="btn sm" type="button" data-act="share-copy">复制代码</button></div>
        <p class="share-msg" id="shareMsg">代码包含单位、战术卡、规模与已选强化。</p>
      </div></div>`, "paper");
  }
  function openShare() {
    SC.openSheet(`<div class="ds">
      <div class="ds-top"><button class="ds-close sheet-close" aria-label="关闭">✕</button><h2 class="ds-title">打开分享的军表</h2><div class="ds-en">OPEN SHARED ARMY</div></div>
      <div class="ds-body">
        <p class="muted">粘贴对方发来的十六进制分享码，点击还原。</p>
        <textarea id="shareInput" class="share-code" placeholder="48 53 43 31 ..."></textarea>
        <div class="home-actions"><button class="btn sm" type="button" data-act="share-do">还原军表</button></div>
        <p class="share-msg" id="shareMsg"></p>
      </div></div>`, "paper");
  }

  function doExport() {
    const text = exportText();
    try {
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (S.name || "军表") + ".txt";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { /* ignore */ }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    SC.openSheet(`<div class="sheet-head"><div><h2>导出文本</h2><div class="en">已下载 .txt，同时尝试复制到剪贴板</div></div>
      <button class="sheet-close" aria-label="关闭">✕</button></div>
      <div class="sheet-body"><pre class="export-pre">${esc(text)}</pre></div>`, "paper");
  }

  /* ---------- 保存 / 刷新 ---------- */
  function save() {
    if (cur < 0 || !ARMIES[cur]) return;
    const c = Army.calc(S);
    ARMIES[cur].name = S.name || ARMIES[cur].name;
    ARMIES[cur].meta = `${(SC.raceMeta(S.race) || {}).zh || ""} · ${c.scale.zh} · 矿物 ${c.mineral}/${c.mineralMax}`;
    ARMIES[cur].code = Army.encode(S);
    ARMIES[cur].at = Date.now();
    SC.store.set("armies", ARMIES);
  }

  function refresh() { renderCards(); renderDetail(); }
  function refreshSheet(uid) { if (S.units[uid]) unitSheet(uid); }

  /* ---------- 事件 ---------- */
  function bind() {
    document.addEventListener("click", function (e) {
      const act = e.target.closest("[data-act]");
      if (act) {
        const a = act.dataset.act, uid = act.dataset.uid;
        if (a === "rename") {
          const v = prompt("军表名称", S.name || "");
          if (v != null) { S.name = v.trim(); save(); refresh(); }
          return;
        }
        if (a === "delete") {
          if (!confirm("删除「" + (S.name || "未命名军表") + "」？")) return;
          ARMIES.splice(cur, 1);
          SC.store.set("armies", ARMIES);
          cur = ARMIES.length ? 0 : -1;
          S = cur >= 0 ? Army.decode(ARMIES[cur].code) : null;
          refresh(); return;
        }
        if (a === "export") { doExport(); return; }
        if (a === "share") { doShare(); return; }
        if (a === "open-share") { openShare(); return; }
        if (a === "share-copy") {
          var ta = document.getElementById("shareCode");
          var msg = document.getElementById("shareMsg");
          if (!ta) return;
          ta.focus(); ta.select(); try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
          var ok = false;
          try { ok = document.execCommand("copy"); } catch (e) {}
          if (navigator.clipboard && navigator.clipboard.writeText) {
            try { navigator.clipboard.writeText(ta.value).then(function () { if (msg) msg.textContent = "已复制到剪贴板"; }, function () {}); } catch (e) {}
          }
          if (msg) msg.textContent = ok ? "已复制到剪贴板" : "已选中代码，请长按或按 Ctrl+C 复制";
          return;
        }
        if (a === "share-do") {
          var inp = document.getElementById("shareInput");
          var smsg = document.getElementById("shareMsg");
          try {
            var st = SC.share.decodeArmy(inp ? inp.value : "");
            var c0 = Army.calc(st);
            ARMIES.unshift({
              name: st.name || "分享军表", code: Army.encode(st), at: Date.now(),
              meta: `${(SC.raceMeta(st.race) || {}).zh || ""} · ${c0.scale.zh} · 矿物 ${c0.mineral}/${c0.mineralMax}`
            });
            SC.store.set("armies", ARMIES);
            cur = 0; S = st; phase = "";
            refresh();
            SC.closeSheet && SC.closeSheet();
            if (SC.toast) SC.toast("军表已还原并保存");
          } catch (e) {
            if (smsg) { smsg.className = "share-msg err"; smsg.textContent = "还原失败：" + (e.message || "分享码无效"); }
          }
          return;
        }
        if (a === "add-units") {
          const qs = "code=" + encodeURIComponent(Army.encode(S)) + "&step=3";
          if (document.querySelector(".view[data-view]")) location.hash = "#/builder?" + qs;
          else location.href = "builder.html?" + qs;
          return;
        }
        if (a === "tac-remove") {
          delete S.tactics[act.dataset.tid];
          save(); renderDetail(); return;
        }
        if (!uid || !S.units[uid]) return;
        const ent = S.units[uid];
        if (a === "plus") { ent.qty = (ent.qty || 1) + 1; save(); refresh(); refreshSheet(uid); return; }
        if (a === "minus") {
          ent.qty = (ent.qty || 1) - 1;
          if (ent.qty <= 0) { delete S.units[uid]; save(); refresh(); SC.closeSheet && SC.closeSheet(); return; }
          save(); refresh(); refreshSheet(uid); return;
        }
        if (a === "remove") { delete S.units[uid]; save(); refresh(); SC.closeSheet && SC.closeSheet(); return; }
        if (a === "size") {
          ent.size = act.dataset.size; ent.upg = {};
          save(); refresh(); refreshSheet(uid); return;
        }
        return;
      }

      const pick = e.target.closest("[data-pick]");
      if (pick) {
        cur = +pick.dataset.pick;
        const st = Army.decode(ARMIES[cur].code);
        if (st) { st.name = ARMIES[cur].name || st.name; S = st; phase = ""; }
        refresh(); return;
      }
      if (e.target.closest("#armyNew")) {
        /* 新建军表 → 去写表器配一份（单文件版走 hash 路由） */
        if (document.querySelector('.view[data-view]')) location.hash = "#/builder";
        else location.href = "builder.html";
        return;
      }
      const pre = e.target.closest("[data-preset]");
      if (pre) {
        const item = (window.SC_PRESETS || [])[+pre.dataset.preset];
        if (!item) return;
        const st = Army.decodePack(item.p);
        if (!st) return;
        const c0 = Army.calc(st);
        ARMIES.unshift({
          name: item.zh, code: Army.encode(st), at: Date.now(),
          meta: `${(SC.raceMeta(st.race) || {}).zh || ""} · ${c0.scale.zh} · 矿物 ${c0.mineral}/${c0.mineralMax}`
        });
        SC.store.set("armies", ARMIES);
        cur = 0; S = st; phase = "";
        refresh(); return;
      }
      if (e.target.closest("[data-phasetoggle]")) { phaseOpen = !phaseOpen; renderDetail(); return; }
      const ph = e.target.closest("[data-phase]");
      if (ph) { phase = ph.dataset.phase; renderDetail(); return; }

      const row = e.target.closest("[data-open]");
      if (row && !e.target.closest("[data-stop]")) { unitSheet(row.dataset.open); return; }
    });

    document.addEventListener("change", function (e) {
      const cb = e.target.closest("input[data-upg]");
      if (!cb || !cb.dataset.uid || !S || !S.units) return;
      const uid = cb.dataset.uid;
      if (!S.units[uid]) return;
      S.units[uid].upg = S.units[uid].upg || {};
      const lb = cb.closest(".upg-pick");
      if (lb) lb.classList.toggle("on", cb.checked);
      if (cb.checked) S.units[uid].upg[cb.dataset.key] = true;
      else delete S.units[uid].upg[cb.dataset.key];
      save(); renderDetail(); refreshSheet(uid);
    });
  }

  function reload() {
    const keep = S ? (S.name || "") : "";
    ARMIES = SC.store.get("armies", []) || [];
    if (!ARMIES.length) { cur = -1; S = null; phase = ""; refresh(); return; }
    let i = -1;
    if (keep) i = ARMIES.findIndex(x => (x.name || "") === keep);
    cur = i >= 0 ? i : 0;
    S = Army.decode(ARMIES[cur].code) || null;
    if (S) S.name = ARMIES[cur].name || S.name;
    refresh();
  }
  window.SC_reloadArmies = reload;

  function init() {
    ARMIES = SC.store.get("armies", []) || [];
    cur = ARMIES.length ? 0 : -1;
    S = cur >= 0 ? Army.decode(ARMIES[cur].code) : null;
    if (S && ARMIES[cur].name) S.name = ARMIES[cur].name;

    const m = (location.search + "&" + (location.hash || "")).match(/[?&]preset=(\d+)/);
    if (m) {
      const item = (window.SC_PRESETS || [])[+m[1]];
      if (item) {
        const st = Army.decodePack(item.p);
        if (st) {
          const c0 = Army.calc(st);
          const hit = ARMIES.findIndex(a => a.name === item.zh);
          const rec = {
            name: item.zh, code: Army.encode(st), at: Date.now(),
            meta: (SC.raceMeta(st.race) || {}).zh + " · " + c0.scale.zh + " · 矿物 " + c0.mineral + "/" + c0.mineralMax
          };
          if (hit >= 0) ARMIES[hit] = rec; else ARMIES.unshift(rec);
          SC.store.set("armies", ARMIES);
          cur = hit >= 0 ? hit : 0;
          S = st; phase = "";
        }
      }
    }

    bind();
    refresh();
    if (/[?&]export=1/.test(location.search + (location.hash || ''))) setTimeout(doExport, 350);
  }

  window.addEventListener("hashchange", function () {
    if (/armies/.test(location.hash)) reload();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && /armies/.test(location.hash)) reload();
  });

  document.addEventListener("DOMContentLoaded", init);
})();
