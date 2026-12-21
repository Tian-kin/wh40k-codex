/* SC module: cards | version 1.3.0 | generated from single-file build */
/* view:cards（由 index.html 壳层占位 + 本模块注入） */
(function () {
  var el = document.querySelector('.view[data-view="cards"]');
  if (el) el.innerHTML = "\n<main class=\"page\">\n<div class=\"eyebrow\">UNIT DATABASE</div>\n  <h1 style=\"font-size:clamp(24px,3.4vw,34px);font-weight:900;margin:6px 0 8px\">单位数据</h1>\n\n  <div class=\"toolbar\">\n    <div class=\"seg\" data-group=\"race\">\n      <button data-v=\"all\" class=\"on\">全部<span class=\"n\" id=\"nAll\">0</span></button>\n      <button data-v=\"Terran\">人族<span class=\"n\" id=\"nTerran\">0</span></button>\n      <button data-v=\"Zerg\">虫族<span class=\"n\" id=\"nZerg\">0</span></button>\n      <button data-v=\"Protoss\">神族<span class=\"n\" id=\"nProtoss\">0</span></button>\n    </div>\n    <div class=\"seg\" data-group=\"type\">\n      <button data-v=\"all\" class=\"on\">全部</button>\n      <button data-v=\"unit\">单位卡</button>\n      <button data-v=\"tactic\">战术卡</button>\n    </div>\n    <label class=\"field\">\n      <svg viewBox=\"0 0 24 24\"><circle cx=\"11\" cy=\"11\" r=\"7\"></circle><path d=\"M20 20l-3.5-3.5\"></path></svg>\n      <input id=\"q\" type=\"search\" placeholder=\"搜索卡名、关键词、武器、能力…\" autocomplete=\"off\">\n    </label>\n    <select id=\"fac\">\n      <option value=\"all\">全部子阵营</option>\n      <option value=\"none\">无子阵营</option>\n    </select>\n    <select id=\"sort\">\n      <option value=\"default\">默认顺序</option>\n      <option value=\"name\">按名称</option>\n      <option value=\"cost\">按矿物 / 瓦斯</option>\n      <option value=\"hp\">按生命值</option>\n    </select>\n  </div>\n\n  <div class=\"searchhint\" id=\"hint\"></div>\n  <div class=\"cardgrid\" id=\"grid\"></div>\n</main>\n";
})();

/* ============================================================
   卡牌数据库：筛选、检索、排序、详情
   ============================================================ */
(function () {
  "use strict";
  const esc = SC.esc;
  const UNITS = SC_CARDS.units.slice();
  const TACS = SC_CARDS.tactics.slice();
  const RACE_ZH = { Terran: "人族", Zerg: "虫族", Protoss: "神族" };
  const SLOTS = ["Core", "Elite", "Support", "Air", "Hero"];
  const SLOT_ZH = Army.SLOT_ZH;

  const state = { race: "all", type: "all", q: "", fac: "all", sort: "default" };


  function subfactionOf(card) {
    // 单位：子阵营写在 kw 里（tags 是生物/轻型/地面这类战斗标签）；战术卡：ft + tags
    const raw = [card.kw || "", (card.ft || []).join(","), "ut" in card ? "" : (card.tags || "")].join(",");
    return [...new Set(raw.split(",").map(s => s.trim()).filter(Boolean)
      .filter(s => !["Terran", "Zerg", "Protoss"].includes(s)))];
  }

  /* ---------- 子阵营下拉 ---------- */
  function buildFacSelect() {
    const sel = document.getElementById("fac");
    const facCards = TACS.filter(t => t.fac);
    ["Terran", "Zerg", "Protoss"].forEach(r => {
      const rows = facCards.filter(t => t.f === r);
      if (!rows.length) return;
      const g = document.createElement("optgroup");
      g.label = RACE_ZH[r];
      rows.forEach(t => {
        const n = UNITS.filter(u => subfactionOf(u).includes(t.name)).length +
          TACS.filter(x => !x.fac && subfactionOf(x).includes(t.name)).length;
        const o = document.createElement("option");
        o.value = t.name;
        o.textContent = t.zh + "（" + n + " 张）";
        g.appendChild(o);
      });
      sel.appendChild(g);
    });
  }

  /* ---------- 过滤 ---------- */
  function haystack(c) {
    if (c._hs) return c._hs;
    let s = [c.zh, c.name, c.kw, c.tagsZh, c.tags, (c.ft || []).join(" "),
      (c.sq || []).map(x => x.tier).join(" ")].join(" ");
    (c.w || []).forEach(w => (s += " " + [w.zh, w.en, w.dz, w.kw, w.rng, w.tgt].join(" ")));
    (c.a || []).forEach(a => (s += " " + [a.zh, a.en, a.dz].join(" ")));
    (c.b || []).forEach(b => (s += " " + [b.zh, b.en, b.dz].join(" ")));
    c._hs = s.toLowerCase();
    return c._hs;
  }

  function visible(c) {
    if (state.race !== "all" && c.f !== state.race) return false;
    if (state.fac !== "all") {
      const subs = subfactionOf(c);
      if (state.fac === "none") { if (subs.length) return false; }
      else if (!subs.includes(state.fac)) return false;
    }
    if (state.q) {
      const qs = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      const hs = haystack(c);
      if (!qs.every(k => hs.includes(k))) return false;
    }
    return true;
  }

  function sortList(list, isTac) {
    const arr = list.slice();
    if (state.sort === "name") arr.sort((a, b) => String(a.zh).localeCompare(String(b.zh), "zh"));
    else if (state.sort === "cost") arr.sort((a, b) => {
      const ca = isTac ? (a.cost || 0) : Math.min(...[a.sm && a.sm.m ? a.sm.c : 1e9, a.lg && a.lg.m ? a.lg.c : 1e9]);
      const cb = isTac ? (b.cost || 0) : Math.min(...[b.sm && b.sm.m ? b.sm.c : 1e9, b.lg && b.lg.m ? b.lg.c : 1e9]);
      return ca - cb;
    });
    else if (state.sort === "hp") arr.sort((a, b) => ((b.st && b.st.HP) || 0) - ((a.st && a.st.HP) || 0));
    return arr;
  }

  /* ---------- 卡片 ---------- */
  function statBar(u) {
    const s = u.st;
    const cells = [["生命", s.HP], ["闪避", s.Evade], ["护甲", s.Armour], ["速度", s.Speed], ["体型", s.Size], ["护盾", s.Shield]];
    return '<div class="statbar">' + cells.map(([k, v]) =>
      `<div class="stat" title="${k}"><b>${esc(v == null || v === "" ? "–" : v)}</b><span>${k}</span></div>`).join("") + "</div>";
  }

  function unitCard(u) {
    const sl = Army.slotOf(u);
    const tags = (u.tagsZh || "").split(/[,，]/).map(t => t.trim()).filter(Boolean);
    const subs = subfactionOf(u);
    const costTxt = (u.sm && u.sm.m ? `<span class="min">${u.sm.c} 矿</span>` : "") +
      (u.lg && u.lg.m ? (u.sm && u.sm.m ? '<span class="sep">·</span>' : "") + `<span class="min">${u.lg.c} 矿</span><span class="sep">/大队</span>` : "") ||
      '<span class="muted">召唤单位</span>';
    return `<article class="card" data-race="${u.f}" data-id="${u.id}" data-kind="unit" tabindex="0">
      <div class="card-head">
        <div class="names"><h3>${esc(u.zh)}</h3><div class="en">${esc(u.name)}</div></div>
        <span class="badge ${SC.badgeClass(u.utz)}">${esc(u.utz)}</span>
      </div>
      <div class="card-badges">
        <span class="chip">${RACE_ZH[u.f] || u.f}</span>
        ${u.uniq ? '<span class="chip unique">唯一</span>' : ""}
        ${sl ? `<span class="slot-pill">${SLOT_ZH[sl]}槽</span>` : '<span class="slot-pill">不占槽</span>'}
        ${u.cr ? `<span class="slot-pill">交战 <b>${esc(u.cr)}</b></span>` : ""}
      </div>
      ${statBar(u)}
      <div class="tagrow">
        ${tags.map(t => `<span class="tag ${SC.tagClass(t)}">${esc(t)}</span>`).join("")}
        ${subs.map(t => `<span class="tag">${esc(SC.zh(t))}</span>`).join("")}
      </div>
      <div class="costline">${costTxt}
        <span class="sep">·</span>补给 ${u.sm && u.sm.m ? u.sm.s : (u.lg.s || "–")}
        <span class="sep">·</span>${u.sm && u.sm.m ? u.sm.m : u.lg.m} 模型
        ${u.w.length ? `<span class="sep">·</span>${u.w.length} 武器` : ""}
      </div>
    </article>`;
  }

  function slotPills(slots) {
    return SLOTS.filter(k => slots && slots[k]).map(k =>
      `<span class="slot-pill">${SLOT_ZH[k]} <b>+${slots[k]}</b></span>`).join("");
  }

  function tacticCard(t) {
    const subs = subfactionOf(t);
    return `<article class="card" data-race="${t.f}" data-id="${t.id}" data-kind="tactic" tabindex="0">
      <div class="card-head">
        <div class="names"><h3>${esc(t.zh)}</h3><div class="en">${esc(t.name)}</div></div>
        <span class="badge ${t.fac ? "hero" : "support"}">${t.fac ? "阵营卡" : (t.cls === "creep" ? "菌毯" : t.cls === "virus" ? "病毒" : "战术卡")}</span>
      </div>
      <div class="card-badges">
        <span class="chip">${RACE_ZH[t.f] || t.f}</span>
        ${t.uniq ? '<span class="chip unique">唯一</span>' : ""}
        ${t.res ? `<span class="chip accent">资源 ${t.res}</span>` : ""}
      </div>
      ${t.slots && SLOTS.some(k => t.slots[k]) ? `<div class="slotline">${slotPills(t.slots)}</div>` : '<div class="slotline"><span class="slot-pill">不提供槽位</span></div>'}
      ${t.b && t.b[0] ? `<div class="boost"><div class="bn">${esc(t.b[0].zh)}</div><div class="bd">${esc((t.b[0].dz || "").replace(/\s+/g, " ").slice(0, 92))}${(t.b[0].dz || "").length > 92 ? "…" : ""}</div></div>` : ""}
      ${subs.length ? `<div class="tagrow">${subs.map(s => `<span class="tag">${esc(SC.zh(s))}</span>`).join("")}</div>` : ""}
      <div class="costline">
        ${t.cost ? `<span class="gas">${t.cost} 瓦斯</span>` : '<span class="muted">免费</span>'}
        <span class="sep">·</span>${t.fac ? "开局必选 1 张" : "购买后提供槽位"}
      </div>
    </article>`;
  }

  /* ---------- 详情 ---------- */
  function kv(rows) {
    return '<div class="kv">' + rows.map(([k, v]) =>
      `<div><b>${esc(v == null || v === "" ? "–" : v)}</b><span>${esc(k)}</span></div>`).join("") + "</div>";
  }

  const STAT_RE = /^(射程|目标|射速|命中|伤害|克制)\s*[:：]/;
  /* 武器英文名 → 该单位的中文名（"替换 C-14 Rifle" 这类提示用）
     注意数据里 lk 与 en 大小写不一致（"C-14 Rifle" vs "C-14 rifle"），统一小写比对 */
  const normName = s => String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " ");
  const enZh = (u, en) => {
    const hit = (u.w || []).find(x => normName(x.en) === normName(en));
    return hit && hit.zh ? hit.zh : SC.zh(en);
  };
  function cleanDesc(dz) {
    if (!dz) return "";
    return dz.split("\n").map(l => l.trim()).filter(l => l && !STAT_RE.test(l)).join("\n");
  }

  function weaponRows(u, size) {
    return u.w.map(w => {
      const cost = size === "lg" ? (w.cl || w.cs) : (w.cs || w.cl);
      const stats = [["射程", w.rng], ["目标", SC.zhTgt(w.tgt)], ["射速", w.roa],
        ["命中", w.hit], ["伤害", w.dmg], ["克制", SC.zh(w.srg)]]
        .filter(([, v]) => v != null && v !== "" && v !== "-");
      const kws = SC.zh(w.kw || "");
      const isUpgW = !!(cost || (w.lk && w.lk !== "-"));
      const desc = cleanDesc(w.dz);
      return `<div class="wpn">
        <div class="wpn-head">
          <span class="wpn-name">${esc(w.zh)}</span>
          ${w.pz ? `<span class="wpn-phase">${esc(SC.zh(w.pz))}</span>` : ""}
          ${cost ? `<span class="wpn-cost">+${cost} 矿</span>` : ""}
          ${w.lk && w.lk !== "-" ? `<span class="wpn-phase">替换 ${esc(enZh(u, w.lk))}</span>` : ""}
        </div>
        ${stats.length ? `<div class="wpn-stats">${stats.map(([k, v]) => `<span><i>${k}</i><b>${esc(v)}</b></span>`).join("")}</div>` : ""}
        ${kws && !isUpgW ? `<div class="wpn-kw"><i>关键词</i>${kws.split(/[,，]\s*/).filter(Boolean).map(kwChip).join("")}</div>` : ""}
        ${desc ? `<div class="wpn-desc">${kwify(desc)}</div>` : ""}
      </div>`;
    }).join("");
  }

  /* ---------------- 数据卡：黑图书馆式排版 ---------------- */
  const diaSub = t => `<div class="ds-sub">${esc(t)}</div>`;
  const dsBar = (icon, title, extra) =>
    `<div class="ds-bar"><span class="ds-ico">${icon}</span><span>${title}</span>${extra ? `<span class="ds-bar-x">${extra}</span>` : ""}</div>`;
  const dsTable = (heads, rows) => `<table class="ds-table"><thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  function weaponBlock(u, w, size) {
    const cost = size === "lg" ? (w.cl || w.cs) : (w.cs || w.cl);
    const linked = w.lk && w.lk !== "-";
    const cols = [["射程", String(w.rng || "").trim() === "E" ? "接战" : w.rng], ["目标", SC.zhTgt(w.tgt)], ["射速", w.roa],
      ["命中", w.hit], ["伤害", w.dmg], ["克制", SC.zh(w.srg)]]
      .filter(([, v]) => v != null && v !== "" && v !== "-");
    const kws = SC.zh(w.kw || "");
    const isUpgW = !!(cost || linked);
    const desc = cleanDesc(w.dz);
    return `<div class="ds-wpn">
      <div class="ds-sub">${esc(w.zh)}${linked ? `<span class="ds-chip">替换 ${esc(enZh(u, w.lk))}</span>` : ""}${cost ? `<span class="ds-chip gold">+${cost} 矿</span>` : ""}</div>
      ${cols.length ? dsTable(cols.map(c => c[0]), [cols.map(c => esc(c[1]))]) : ""}
      ${kws && !isUpgW ? `<div class="ds-kw"><b>武器关键词</b>${kws.split(/[,，]\s*/).filter(Boolean).map(kwChip).join("")}</div>` : ""}
      ${desc ? `<div class="ds-desc">${kwify(desc)}</div>` : ""}
    </div>`;
  }

  function abilityCard(a) {
    const meta = [];
    if (a.pz) meta.push(SC.zh(a.pz));
    if (a.az) meta.push(SC.zh(a.az).replace(/\s*\n\s*/g, " · "));
    const cost = a.cs || a.cl;
    return `<div class="ds-ab open">
      <button class="ds-ab-head" type="button" aria-expanded="true">
        <span class="ds-dia">◆</span><span class="ab-n">${esc(a.zh)}</span>
        ${a.pz ? `<em class="ds-tag phase">《${esc(SC.zh(a.pz))}》</em>` : ""}
        ${meta.filter(Boolean).map(m => `<em class="ds-tag">${esc(m)}</em>`).join("")}
        ${cost ? `<em class="ds-tag gold">+${cost} 矿</em>` : ""}
        <span class="chev">⌄</span>
      </button>
      <div class="ds-ab-body">${kwify(a.dz || "")}</div>
    </div>`;
  }

  /* ---------------- 关键词气泡与速查表 ---------------- */
  const KW = (typeof window !== "undefined" && window.SC_KEYWORDS) || {};
  const KW_KEYS = Object.keys(KW).sort((a, b) => b.length - a.length);

  /* 词表键里带占位符（穿透[标签]、反闪避(X)、增益[属性](X)），
     卡面写法是「穿透 装甲 (2)」这种，所以先抽出「核心名」再匹配。 */
  const coreOf = s => String(s || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/[(（][^)）]*[)）]/g, "")
    .replace(/\s+/g, "")
    .trim();
  const KW_INDEX = KW_KEYS
    .map(k => ({ key: k, core: coreOf(k) }))
    .filter(x => x.core)
    .sort((a, b) => b.core.length - a.core.length);

  const KW_ALIAS = {
    "长射程": "远射程", "长程": "远射程",
    "专精": "专家", "爆发射击": "连射", "集火": "集中火力"
  };
  function findKw(text) {
    const raw = String(text || "").trim();
    if (!raw || raw === "-") return null;
    if (KW[raw]) return raw;
    const flat = raw.replace(/\s+/g, "");
    const bare = coreOf(raw);
    const alias = KW_ALIAS[raw] || KW_ALIAS[bare] || KW_ALIAS[flat];
    if (alias && KW[alias]) return alias;
    const exact = KW_INDEX.find(x => x.core === flat || x.core === bare);
    if (exact) return exact.key;
    const head = KW_INDEX.find(x => flat.indexOf(x.core) === 0 || bare.indexOf(x.core) === 0);
    if (head) return head.key;
    const inside = KW_INDEX.find(x => flat.includes(x.core));
    return inside ? inside.key : null;
  }

  let kwRe = null;
  function kwRegex() {
    if (kwRe) return kwRe;
    const parts = KW_INDEX.map(x => x.core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    kwRe = new RegExp("(" + parts.join("|") + ")", "g");
    return kwRe;
  }

  /* 把一段纯文本里的关键词包成可点的 chip（先转义再加标签） */
  function kwify(text) {
    const s = String(text == null ? "" : text);
    if (!s.trim()) return "";
    const safe = esc(s);
    if (!KW_INDEX.length) return safe;
    let re;
    try { re = kwRegex(); } catch (e) { return safe; }
    re.lastIndex = 0;
    const out = [];
    let last = 0, m;
    while ((m = re.exec(safe)) !== null) {
      const hit = m[1];
      const key = findKw(hit);
      if (!key) { re.lastIndex = m.index + Math.max(1, hit.length); continue; }
      out.push(safe.slice(last, m.index));
      out.push('<span class="kwtap has" data-kw="' + esc(key) + '">' + hit + "</span>");
      last = m.index + hit.length;
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    out.push(safe.slice(last));
    return out.join("");
  }

  function kwChip(text) {
    const raw = String(text || "").trim();
    if (!raw || raw === "-") return "";
    const key = findKw(raw);
    return `<span class="kwtap${key ? " has" : ""}" data-kw="${esc(key || "")}">${esc(raw)}</span>`;
  }

  let popEl = null;
  function ensurePop() {
    if (popEl) return popEl;
    popEl = document.createElement("div");
    popEl.className = "kwpop";
    popEl.hidden = true;
    document.body.appendChild(popEl);
    document.addEventListener("click", e => {
      if (!popEl.hidden && !popEl.contains(e.target) && !e.target.closest(".kwtap")) popEl.hidden = true;
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") popEl.hidden = true; });
    return popEl;
  }

  function showKw(el, key) {
    const rec = KW[key];
    if (!rec) return;
    const pop = ensurePop();
    pop.innerHTML = `<div class="kwp-h"><b>${esc(rec.zh)}</b>${rec.en ? `<i>${esc(rec.en)}</i>` : ""}</div>
      <div class="kwp-b">${esc(rec.text || "")}</div>
      <a class="kwp-link" href="#/rules?jump=%23PART-11">第 11 章：关键词汇表 →</a>`;
    pop.hidden = false;
    const r = el.getBoundingClientRect();
    const w = 300;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - w - 12));
    pop.style.width = w + "px";
    pop.style.left = left + "px";
    pop.style.top = "0px";
    const ph = pop.offsetHeight || 160;
    let top = r.top - ph - 10;
    if (top < 8) top = r.bottom + 10;
    pop.style.top = top + window.scrollY + "px";
  }

  function kwIndex(filter) {
    const q = String(filter || "").trim().toLowerCase();
    const rows = KW_KEYS.filter(k => {
      const r = KW[k];
      if (!q) return true;
      return (k + " " + (r.en || "") + " " + (r.text || "")).toLowerCase().includes(q);
    });
    return `<div class="kwidx">
      <div class="kwi-top">
        <input id="kwiQ" type="search" placeholder="搜索关键词（如 精准 / 隐蔽 / 穿透）" autocomplete="off" value="${esc(filter || "")}">
        <span class="kwi-n">${rows.length} / ${KW_KEYS.length} 条</span>
      </div>
      <div class="kwi-list">${rows.map(k => {
        const r = KW[k];
        return `<div class="kwi"><div class="kwi-h"><b>${esc(k)}</b>${r.en ? `<i>${esc(r.en)}</i>` : ""}</div>
          <div class="kwi-b">${esc(r.text || "")}</div></div>`;
      }).join("") || `<div class="kwi-empty">没有匹配的关键词</div>`}</div>
    </div>`;
  }

  function openKwIndex() {
    SC.openSheet(`<div class="sheet-head"><div><h2>关键词速查</h2><div class="en">共 ${KW_KEYS.length} 条 · 来自规则书第 11 章</div></div>
      <button class="sheet-close" aria-label="关闭">✕</button></div>
      <div class="sheet-body">${kwIndex("")}</div>`, "paper kwsheet");
    const box = document.querySelector(".sheet.kwsheet");
    const input = box && box.querySelector("#kwiQ");
    if (input) {
      input.addEventListener("input", e => {
        const list = box.querySelector(".kwi-list");
        const n = box.querySelector(".kwi-n");
        const frag = document.createElement("div");
        frag.innerHTML = kwIndex(e.target.value);
        const html = frag.querySelector(".kwi-list");
        list.innerHTML = html.innerHTML;
        const nn = frag.querySelector(".kwi-n");
        if (n && nn) n.textContent = nn.textContent;
      });
      setTimeout(() => input.focus(), 80);
    }
  }
  window.SC_kwIndex = openKwIndex;
  try {
    const _SC = window.SC = window.SC || {};
    _SC.kwify = kwify;
    _SC.kwChip = kwChip;
    _SC.findKw = findKw;
    _SC.kwIndex = openKwIndex;
  } catch (e) {}

  /* 深链：直接打开关键词速查（#/kw） */
  function kwHash() {
    if (/[?&]kw=1(?:&|$)/.test(location.hash)) setTimeout(openKwIndex, 80);
  }
  document.addEventListener("DOMContentLoaded", kwHash);
  window.addEventListener("hashchange", kwHash);

  document.addEventListener("click", e => {
    const t = e.target.closest(".kwtap.has");
    if (!t) return;
    const key = t.getAttribute("data-kw");
    if (key && KW[key]) { e.preventDefault(); showKw(t, key); }
  });
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href*="关键词汇表"], a[href*="PART-11"], a[data-kwindex]');
    if (!a) return;
    e.preventDefault();
    openKwIndex();
  });

  function upgradeRows(u, size) {
    const list = [];
    u.w.forEach(w => {
      const c = size === "lg" ? (w.cl || w.cs) : (w.cs || w.cl);
      const linked = w.lk && w.lk !== "-";
      if (!linked && !w.cs && !w.cl) return;
      list.push({ name: w.zh, tie: "武器", note: linked ? "替换 " + enZh(u, w.lk) : "新增武器", cost: c, desc: cleanDesc(w.dz) });
    });
    u.a.forEach(a => {
      const c = size === "lg" ? (a.cl || a.cs) : (a.cs || a.cl);
      if (!a.cs && !a.cl) return;
      list.push({ name: a.zh, tie: "能力", note: SC.zh(a.pz || ""), cost: c, desc: a.dz || "" });
    });
    if (!list.length) return '<div class="ds-desc">该单位没有可购买的升级。</div>';
    return `<div class="ds-upg">${list.map(x => `<div class="ds-upg-row">
      <span class="ds-dia">◆</span>
      <div class="ds-upg-txt"><b>${esc(x.name)}</b><i>${esc(x.tie)} · ${esc(x.note)}</i>
        ${x.desc ? `<p class="ds-upg-desc">${kwify(x.desc)}</p>` : ""}</div>
      <span class="ds-upg-cost">+${x.cost} 矿</span>
    </div>`).join("")}</div>`;
  }

  /* ---------------- 数据卡右侧图片区（用户自行上传，存本机） ---------------- */
  const IMG_KEY = id => "sctmg.img." + id;
  function unitImg(id) {
    try { return localStorage.getItem(IMG_KEY(id)) || ""; } catch (e) { return ""; }
  }
  function dsFigure(u) {
    const src = unitImg(u.id);
    return `<div class="ds-figure${src ? " has" : ""}" data-fig="${esc(u.id)}">
      ${src ? `<img src="${esc(src)}" alt="${esc(u.zh)}">` : `<div class="ds-fig-ph"><b>图片位</b><span>可放单位照片 / 涂装照</span></div>`}
      <div class="ds-fig-act">
        <button type="button" class="ds-fig-btn" data-act="pickimg" data-id="${esc(u.id)}">${src ? "更换图片" : "上传图片"}</button>
        ${src ? `<button type="button" class="ds-fig-btn ghost" data-act="delimg" data-id="${esc(u.id)}">删除</button>` : ""}
      </div>
      <input type="file" accept="image/*" class="ds-fig-file" data-id="${esc(u.id)}" hidden>
    </div>`;
  }
  function compressImg(file, cb) {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 520;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k);
        cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL("image/jpeg", 0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  document.addEventListener("click", e => {
    const pick = e.target.closest('[data-act="pickimg"]');
    if (pick) {
      const box = pick.closest(".ds-figure");
      const inp = box && box.querySelector(".ds-fig-file");
      if (inp) inp.click();
      return;
    }
    const del = e.target.closest('[data-act="delimg"]');
    if (del) {
      try { localStorage.removeItem(IMG_KEY(del.dataset.id)); } catch (err) {}
      const u = I.units[del.dataset.id];
      if (u) SC.openSheet(detailUnit(u), "paper");
    }
  });
  document.addEventListener("change", e => {
    const inp = e.target.closest(".ds-fig-file");
    if (!inp || !inp.files || !inp.files[0]) return;
    const id = inp.dataset.id;
    compressImg(inp.files[0], data => {
      try { localStorage.setItem(IMG_KEY(id), data); } catch (err) { alert("图片太大，换一张小一点的试试。"); return; }
      const u = I.units[id];
      if (u) SC.openSheet(detailUnit(u), "paper");
    });
  });

  function detailUnit(u) {
    const sl = Army.slotOf(u);
    const need = Army.needTags(u);
    const subs = subfactionOf(u);
    const tags = (u.tagsZh || "").split(/[,，]/).map(t => t.trim()).filter(Boolean);
    const color = (Army.RACES[u.f] || {}).color || "#2e6bff";

    const shooters = u.w.filter(w => !w.pz || /突击/.test(w.pz));
    const melee = u.w.filter(w => /近战/.test(w.pz));
    const others = u.w.filter(w => w.pz && !/突击|近战/.test(w.pz));

    const hexes = [["生命", u.st.HP], ["闪避", u.st.Evade], ["护甲", u.st.Armour],
      ["速度", u.st.Speed], ["体型", u.st.Size], ["护盾", u.st.Shield]];

    const compRows = [];
    if (u.sm && u.sm.m) compRows.push(["小队 Small", u.sm.m, u.sm.c, u.sm.s]);
    if (u.lg && u.lg.m) compRows.push(["大队 Large", u.lg.m, u.lg.c, u.lg.s]);

    return `<div class="ds" style="--ds-accent:${color}">
      <div class="ds-top">
        <button class="ds-close sheet-close" aria-label="关闭">✕</button>
        <div class="ds-title">${esc(u.zh)}<span class="ds-badge">${esc(u.utz)}</span></div>
        <div class="ds-en">${esc(u.name)}</div>
        <div class="ds-meta">
          <span>${RACE_ZH[u.f]}</span>
          <span>${sl ? SLOT_ZH[sl] + "槽" : "不占槽"}</span>
          ${u.cr ? `<span>交战 ${esc(u.cr)}</span>` : ""}
          ${u.txt ? "" : ""}
          ${compRows.length ? `<span>小队 ${u.sm.m} 模型</span>` : ""}
        </div>
      </div>

      <div class="ds-body">
        <div class="ds-media-row">
          <div class="ds-hexes">${hexes.map(([k, v]) => `<div class="ds-hex"><i>${esc(v == null || v === "" ? "–" : v)}</i><b>${k}</b></div>`).join("")}</div>
          ${dsFigure(u)}
        </div>
        ${dsBar("◆", "编成与费用")}
        ${compRows.length ? dsTable(["编成", "模型数", "矿物", "补给"], compRows.map(r => [esc(r[0]), r[1], `<b class="gold">${r[2]}</b>`, r[3]])) : '<div class="ds-desc">召唤单位：不计矿物、不占槽位。</div>'}
        ${(segRows(u).length) ? `<div class="ds-kw" style="margin-top:9px"><b>模型分段</b>${segRows(u).map(x => `<span>${esc(x.tier)}：${x.models} 模型 / 补给 ${x.supply}</span>`).join("")}</div>` : ""}

        ${shooters.length ? dsBar("✂", "射击武器", shooters.length) + shooters.map(w => weaponBlock(u, w, "sm")).join("") : ""}
        ${melee.length ? dsBar("⚔", "近战武器", melee.length) + melee.map(w => weaponBlock(u, w, "sm")).join("") : ""}
        ${others.length ? dsBar("✦", "其他武器", others.length) + others.map(w => weaponBlock(u, w, "sm")).join("") : ""}

        ${u.a && u.a.length ? dsBar("✧", "技能", u.a.length) + u.a.map(abilityCard).join("") : ""}

        ${dsBar("↑", "可购升级", "小队价，不占槽位")}
        ${upgradeRows(u, "sm")}

        ${dsBar("❖", "关键词与标签")}
        <div class="ds-pills">
          ${tags.map(t => `<span class="ds-pill">${esc(t)}</span>`).join("")}
          ${subs.map(t => `<span class="ds-pill alt">${esc(SC.zh(t))}</span>`).join("")}
        </div>
        <div class="ds-note">阵营卡必须包含：<b>${esc(SC.zhList(need)) || "无（任何本族阵营卡皆可）"}</b></div>
      </div>

      <div class="ds-foot">
        <a class="ds-cta" href="#/builder?race=${u.f}&add=unit:${encodeURIComponent(u.id)}">在写表器中加入此单位</a>
      </div>
    </div>`;
  }

  function detailTactic(t) {
    const need = Army.needTags(t);
    const subs = subfactionOf(t);
    const color = (Army.RACES[t.f] || {}).color || "#2e6bff";
    const kind = t.fac ? "阵营卡" : (t.cls === "creep" ? "菌毯" : t.cls === "virus" ? "病毒" : "战术卡");
    const slotRows = (t.slots ? SLOTS.filter(k => t.slots[k]) : []).map(k => [SLOT_ZH[k], t.slots[k]]);
    return `<div class="ds" style="--ds-accent:${color}">
      <div class="ds-top">
        <button class="ds-close sheet-close" aria-label="关闭">✕</button>
        <div class="ds-title">${esc(t.zh)}<span class="ds-badge">${kind}</span></div>
        <div class="ds-en">${esc(t.name)}</div>
        <div class="ds-meta">
          <span>${RACE_ZH[t.f]}</span>
          <span>瓦斯 ${t.cost}</span>
          <span>${esc(Army.RACES[t.f].res)} ${t.res || 0}</span>
          ${t.uniq ? "<span>唯一</span>" : ""}
        </div>
      </div>

      <div class="ds-hexes">
        <div class="ds-hex"><i>${t.cost}</i><b>瓦斯费</b></div>
        <div class="ds-hex"><i>${t.res || 0}</i><b>对战资源</b></div>
        <div class="ds-hex"><i>${t.uniq ? "1" : "∞"}</i><b>可用张数</b></div>
      </div>

      <div class="ds-body">
        ${dsBar("❖", "提供的槽位")}
        ${slotRows.length ? dsTable(["槽位类型", "数量"], slotRows.map(r => [esc(r[0]), r[1]])) : '<div class="ds-desc">不提供任何槽位（仅提供强化效果）。</div>'}

        ${t.b && t.b.length ? dsBar("✦", "强化", t.b.length) + t.b.map(b => `<div class="ds-ab open">
          <button class="ds-ab-head" type="button" aria-expanded="true"><span class="ds-dia">◆</span><span class="ab-n">${esc(b.zh)}</span><span class="chev">⌄</span></button>
          <div class="ds-ab-body">${esc(b.dz || "")}</div></div>`).join("") : ""}

        ${dsBar("❖", "阵营与标签")}
        ${subs.length ? `<div class="ds-pills">${subs.map(s => `<span class="ds-pill alt">${esc(SC.zh(s))}</span>`).join("")}</div>` : ""}
        <div class="ds-note">阵营卡必须包含：<b>${esc(SC.zhList(need)) || "无（任何本族阵营卡皆可）"}</b></div>
      </div>

      <div class="ds-foot">
        ${t.fac
          ? `<a class="ds-cta" href="#/builder?race=${t.f}&fac=${encodeURIComponent(t.id)}">用此阵营卡开始写表</a>`
          : `<a class="ds-cta" href="#/builder?race=${t.f}&add=tactic:${encodeURIComponent(t.id)}">在写表器中加入此卡</a>`}
      </div>
    </div>`;
  }

  /* ---------- 渲染：按类别分组的行式列表 ---------- */
  const UNIT_GROUPS = [
    { key: "Hero", title: "英雄", test: u => Army.slotOf(u) === "Hero" },
    { key: "Core", title: "核心部队", test: u => Army.slotOf(u) === "Core" },
    { key: "Elite", title: "精英部队", test: u => Army.slotOf(u) === "Elite" },
    { key: "Support", title: "支援部队", test: u => Army.slotOf(u) === "Support" },
    { key: "Air", title: "空中单位", test: u => Army.slotOf(u) === "Air" },
    { key: "Summon", title: "召唤单位", test: u => Army.isSummon(u) }
  ];

  function unitRow(u) {
    const sl = Army.slotOf(u);
    const color = (Army.RACES[u.f] || {}).color || "#14161a";
    const cost = u.sm && u.sm.m ? u.sm.c : (u.lg && u.lg.c ? u.lg.c : 0);
    const subs = subfactionOf(u).map(SC.zh);
    const bits = [RACE_ZH[u.f], sl ? SLOT_ZH[sl] + "槽" : "召唤", u.cr ? "交战 " + u.cr : "",
      (u.sm && u.sm.m ? u.sm.m : "–") + " 模型", u.w.length + " 武器", u.a.length + " 技能"];
    return `<button class="rowitem" data-kind="unit" data-id="${esc(u.id)}">
      <span class="thumb" style="color:${color}">${esc((u.zh || "?").slice(0, 1))}</span>
      <span class="rmain">
        <span class="rname">${esc(u.zh)}<em>${esc(u.name)}</em></span>
        <span class="rsub"><span class="slotdot"></span>${bits.filter(Boolean).map(esc).join("<i>·</i>")}
          ${subs.map(s => `<i>·</i>${esc(s)}`).join("")}</span>
      </span>
      <span class="rpill ${Army.isSummon(u) ? "alt" : ""}">${Army.isSummon(u) ? "召唤" : cost + " 矿"}</span>
      <span class="chev">›</span>
    </button>`;
  }

  function tacticRow(t) {
    const kind = t.fac ? "阵营卡" : (t.cls === "creep" ? "菌毯" : t.cls === "virus" ? "病毒" : "战术卡");
    const bits = [RACE_ZH[t.f], kind, t.uniq ? "唯一" : ""];
    const slots = SLOTS.filter(k => t.slots && t.slots[k]).map(k => SLOT_ZH[k] + " " + t.slots[k]);
    return `<button class="rowitem" data-kind="tactic" data-id="${esc(t.id)}">
      <span class="thumb" style="color:#b07d10">${esc((t.zh || "?").slice(0, 1))}</span>
      <span class="rmain">
        <span class="rname">${esc(t.zh)}<em>${esc(t.name)}</em></span>
        <span class="rsub">${bits.filter(Boolean).map(esc).join("<i>·</i>")}
          ${slots.length ? `<i>·</i>${slots.join(" / ")}` : ""}
          ${subfactionOf(t).length ? `<i>·</i>${subfactionOf(t).map(SC.zh).join("、")}` : ""}</span>
      </span>
      <span class="rpill ${t.fac ? "fac" : ""}">${t.fac ? "阵营卡" : t.cost + " 瓦斯"}</span>
      <span class="chev">›</span>
    </button>`;
  }

  function groupBar(title, n) {
    return `<div class="listbar">◆ ${esc(title)}<span class="n">${n} 张</span></div>`;
  }

  function render() {
    const grid = document.getElementById("grid");
    const parts = [];
    let nu = 0, nt = 0;
    if (state.type !== "tactic") {
      const list = sortList(UNITS.filter(visible), false);
      nu = list.length;
      UNIT_GROUPS.forEach(g => {
        const rows = list.filter(g.test);
        if (!rows.length) return;
        parts.push(groupBar(g.title, rows.length));
        parts.push(rows.map(unitRow).join(""));
      });
    }
    if (state.type !== "unit") {
      const list = sortList(TACS.filter(visible), true);
      nt = list.length;
      const facs = list.filter(t => t.fac);
      const tacs = list.filter(t => !t.fac);
      if (facs.length) { parts.push(groupBar("阵营卡", facs.length)); parts.push(facs.map(tacticRow).join("")); }
      if (tacs.length) { parts.push(groupBar("战术卡", tacs.length)); parts.push(tacs.map(tacticRow).join("")); }
    }
    if (!nu && !nt) parts.push('<div class="empty" style="padding:30px;text-align:center">没有符合条件的卡牌，试试换个关键词。</div>');
    grid.innerHTML = parts.join("");
    const filtered = state.q || state.race !== "all" || state.type !== "all" || state.fac !== "all";
    document.getElementById("hint").innerHTML = filtered
      ? `筛选结果：<b>${nu}</b> 张单位卡、<b>${nt}</b> 张战术卡` + (state.q ? `，关键词 “${esc(state.q)}”` : "") + "。"
      : `共 <b>${UNITS.length + TACS.length}</b> 张卡牌：<b>${UNITS.length}</b> 张单位卡 · <b>${TACS.length}</b> 张战术卡（其中 ${TACS.filter(t => t.fac).length} 张阵营卡）。点任意一行查看数据卡。`;

    grid.querySelectorAll(".rowitem").forEach(el => {
      const open = () => {
        const kind = el.dataset.kind, id = el.dataset.id;
        const card = (kind === "unit" ? UNITS : TACS).find(x => x.id === id);
        if (!card) return;
        SC.openSheet(kind === "unit" ? detailUnit(card) : detailTactic(card), "paper");
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
  }

  /* ---------- 初始化 ---------- */
  /* 供单文件版路由调用：按 "unit:marine" / "tactic:xxx" 打开数据卡 */
  function SC_openCard(key) {
    const i = String(key).indexOf(":");
    const kind = i > 0 ? key.slice(0, i) : "unit";
    const id = decodeURIComponent(i > 0 ? key.slice(i + 1) : key);
    const card = (kind === "tactic" ? TACS : UNITS).find(x => x.id === id);
    if (!card) return false;
    SC.openSheet(kind === "tactic" ? detailTactic(card) : detailUnit(card), "paper");
    return true;
  }
  window.SC_openCard = SC_openCard;

  /* 模型分段：只保留该单位实际能达到的段（按小队/大队模型数上限裁剪） */
  function segRows(u) {
    const sm = u.sm || {}, lg = u.lg || {};
    const maxM = Math.max(sm.m || 0, lg.m || 0) || 0;
    const maxS = Math.max(sm.s || 0, lg.s || 0) || 0;
    return (u.sq || []).filter(x => (x.models || 0) <= maxM && (maxS ? (x.supply || 0) <= maxS : true));
  }

  function init() {
    const all = UNITS.concat(TACS);
    document.getElementById("nAll").textContent = all.length;
    ["Terran", "Zerg", "Protoss"].forEach(r => {
      document.getElementById("n" + r).textContent = all.filter(c => c.f === r).length;
    });
    const ns = document.getElementById("navStatCards");
    if (ns) ns.textContent = all.length + " 张卡牌 · 3 种族";
    buildFacSelect();

    document.querySelectorAll('.seg[data-group]').forEach(seg => {
      seg.addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b) return;
        seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
        state[seg.dataset.group] = b.dataset.v;
        render();
      });
    });

    let timer = null;
    document.getElementById("q").addEventListener("input", e => {
      const v = e.target.value.trim();
      clearTimeout(timer);
      timer = setTimeout(() => { state.q = v; render(); }, 140);
    });
    document.getElementById("fac").addEventListener("change", e => { state.fac = e.target.value; render(); });
    document.getElementById("sort").addEventListener("change", e => { state.sort = e.target.value; render(); });

    /* 深链：?race=Zerg&q=跳虫 */
    const r = SC.query("race");
    if (r && ["Terran", "Zerg", "Protoss"].includes(r)) {
      state.race = r;
      document.querySelectorAll('.seg[data-group="race"] button').forEach(b => b.classList.toggle("on", b.dataset.v === r));
    }
    const q = SC.query("q");
    if (q) { state.q = q; document.getElementById("q").value = q; }

    /* 深链直接打开详情：?open=unit:marine（单文件版路由也调这个） */
    const openId = SC.query("open");
    if (openId) setTimeout(() => SC_openCard(openId), 120);

    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
