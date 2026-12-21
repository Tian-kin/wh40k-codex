/* SC module: army | version 1.3.0 | generated from single-file build */
/* ============================================================
   军队写表器核心逻辑（无 DOM 依赖，浏览器 / Node 皆可运行）
   ============================================================ */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.Army = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  const RACES = {
    Terran: { zh: "人族", en: "Terran", mark: "T", res: "指挥点 CP", color: "#2e6bff",
      desc: "钢铁、纪律与工业产能：陆战队铺场，攻城坦克与歌利亚把火力压成一条线。" },
    Zerg: { zh: "虫族", en: "Zerg", mark: "Z", res: "生物质 BM", color: "#b14ae8",
      desc: "数量与突变：跳虫蜂群抢标记，刺蛇与腐蚀者在中距离把对手磨干净。" },
    Protoss: { zh: "神族", en: "Protoss", mark: "P", res: "灵能 PE", color: "#d4a017",
      desc: "少量精锐与护盾：狂热者、追猎者依靠高属性与能力以少打多。" }
  };

  const SCALES = {
    skirmish: { zh: "遭遇战", en: "Skirmish", mineral: 1000, gas: 100, board: "36\" × 36\"", note: "快速对局，新手首选" },
    standard: { zh: "标准", en: "Standard", mineral: 2000, gas: 200, board: "36\" × 54\"", note: "官方标准规模" },
    grand: { zh: "大规模", en: "Grand", mineral: 3000, gas: 300, board: "36\" × 72\"", note: "史诗级多人对战" }
  };

  const SLOT_TYPES = ["Core", "Elite", "Support", "Air", "Hero"];
  const SLOT_ZH = { Core: "核心", Elite: "精英", Support: "支援", Air: "空中", Hero: "英雄" };

  let IDX = null;
  function idx() {
    if (IDX) return IDX;
    const D = root.SC_CARDS || { units: [], tactics: [] };
    const units = {}, tactics = {};
    D.units.forEach(u => (units[u.id] = u));
    D.tactics.forEach(t => (tactics[t.id] = t));
    IDX = { D, units, tactics, unitList: D.units, tacticList: D.tactics };
    return IDX;
  }

  const norm = s => String(s || "").replace(/[\u2019']/g, "'");
  const tagsOf = s => norm(s).split(",").map(x => x.trim()).filter(Boolean);

  function isSummon(u) { return u.utz === "其他" || u.ut === "Other"; }

  function needTags(card) {
    const out = new Set();
    if (card.ut) {
      /* 单位：子阵营要求写在 keywords 里；tags 是战斗标签，不参与建军 */
      if (card.kw) tagsOf(card.kw).forEach(t => out.add(t));
    } else {
      if (card.ft) card.ft.forEach(t => out.add(t));
      if (card.tags) tagsOf(card.tags).forEach(t => out.add(t));
    }
    ["Terran", "Zerg", "Protoss"].forEach(r => out.delete(r));
    return Array.from(out);
  }

  function provides(faction) {
    const s = new Set([faction.f]);
    if (faction.ft) faction.ft.forEach(t => s.add(t));
    if (faction.tags) tagsOf(faction.tags).forEach(t => s.add(t));
    return s;
  }

  function slotOf(u) {
    if (isSummon(u)) return null;
    if (tagsOf(u.tagsZh).indexOf("飞行") >= 0) return "Air";
    switch (u.ut) {
      case "Core": return "Core";
      case "Elite": return "Elite";
      case "Support": return "Support";
      case "Hero": return "Hero";
      default: return null;
    }
  }

  function supplyOf(u, size) { return (size === "lg" ? u.lg : u.sm).s || 0; }
  function costOf(u, size) { return (size === "lg" ? u.lg : u.sm).c || 0; }
  function modelsOf(u, size) { return (size === "lg" ? u.lg : u.sm).m || 0; }
  function hasSize(u, size) { return size === "sm" ? !!u.sm.m : !!(u.lg && u.lg.m); }
  function isUnique(u) {
    return /unique/i.test(u.tags || "") || /unique|Unique/.test(u.tagsZh || "") || u.utz === "英雄";
  }

  /* 升级：替换武器(linkedTo) / 付费武器 / 付费能力 */
  function upgradesFor(u, size) {
    const out = [];
    (u.w || []).forEach((w, i) => {
      const linked = w.lk && w.lk !== "-";
      if (!linked && !(w.cs > 0) && !(w.cl > 0)) return;
      const cost = size === "lg" ? (w.cl || w.cs) : (w.cs || w.cl);
      out.push({
        key: "w" + i, kind: "weapon", zh: w.zh, en: w.en, cost: cost || 0,
        replace: linked ? w.lk : null, phase: w.pz, desc: w.dz,
        specialist: /SPECIALIST|专家/i.test((w.kw || "") + (w.dz || "") + (w.de || ""))
      });
    });
    (u.a || []).forEach((a, i) => {
      if (!(a.cs > 0) && !(a.cl > 0)) return;
      const cost = size === "lg" ? (a.cl || a.cs) : (a.cs || a.cl);
      out.push({ key: "a" + i, kind: "ability", zh: a.zh, en: a.en, cost: cost || 0, phase: a.pz, desc: a.dz, specialist: /SPECIALIST|专家/i.test((a.kw || "") + (a.dz || "") + (a.de || "")) });
    });
    return out;
  }

  function newArmy(race, scale) {
    return { v: 1, name: "", race: race || "Terran", scale: scale || "standard", faction: null, tactics: {}, units: {} };
  }

  function cloneArmy(s) { return JSON.parse(JSON.stringify(s)); }

  function factionOf(s) { return s.faction ? idx().tactics[s.faction] : null; }

  /* ------- 计算 ------- */
  function calc(s) {
    const I = idx();
    const scale = SCALES[s.scale] || SCALES.standard;
    const fac = factionOf(s);
    const prov = { Core: 0, Elite: 0, Support: 0, Air: 0, Hero: 0 };
    const use = { Core: 0, Elite: 0, Support: 0, Air: 0, Hero: 0 };
    let mineral = 0, gas = 0, supply = 0, models = 0;

    if (fac && fac.slots) SLOT_TYPES.forEach(k => { prov[k] += fac.slots[k] || 0; });

    Object.keys(s.tactics || {}).forEach(id => {
      const t = I.tactics[id], q = s.tactics[id];
      if (!t || q <= 0) return;
      gas += (t.cost || 0) * q;
      if (t.slots) SLOT_TYPES.forEach(k => { prov[k] += (t.slots[k] || 0) * q; });
    });

    Object.keys(s.units || {}).forEach(id => {
      const u = I.units[id], e = s.units[id];
      if (!u || !e || !e.qty) return;
      const upg = upgradesFor(u, e.size);
      let per = costOf(u, e.size);
      upg.forEach(g => { if (e.upg && e.upg[g.key]) per += g.cost; });
      mineral += per * e.qty;
      const sl = slotOf(u);
      if (sl) use[sl] += supplyOf(u, e.size) * e.qty;
      supply += supplyOf(u, e.size) * e.qty;
      models += modelsOf(u, e.size) * e.qty;
    });

    return {
      mineral, gas, mineralMax: scale.mineral, gasMax: scale.gas,
      prov, use, supply, models, scale, fac,
      over: { mineral: mineral > scale.mineral, gas: gas > scale.gas },
      slotsOver: SLOT_TYPES.filter(k => use[k] > prov[k])
    };
  }

  const CREEP = ["accelerating_creep", "malignant_creep", "reactive_creep"];
  const VIRUS = ["healing_pathogen", "weighted_pustule", "hungering_infestation"];

  /* ------- 校验 ------- */
  function validate(s) {
    const I = idx(), c = calc(s), out = [];
    const push = (level, code, msg, ref) => out.push({ level, code, msg, ref: ref || "" });

    if (!s.faction) push("err", "R0", "还没有选择阵营卡。军队必须且只能选择 1 张阵营卡。", "规则 9.1.2");
    else if (c.fac && c.fac.f !== s.race)
      push("err", "R0b", "所选阵营卡属于其他种族，与本军表种族不符。", "规则 9.1.2");

    if (c.over.mineral) push("err", "R1", "矿物超编：" + c.mineral + " / " + c.mineralMax, "规则 9.1.3");
    if (c.over.gas) push("err", "R2", "瓦斯超支：" + c.gas + " / " + c.gasMax, "规则 9.1.4");

    /* 阵营标签资格 */
    const pv = c.fac ? provides(c.fac) : null;
    if (pv) {
      const missingTac = [], missingUnit = [];
      Object.keys(s.tactics).forEach(id => {
        const t = I.tactics[id];
        if (!t || s.tactics[id] <= 0 || t.fac) return;
        const miss = needTags(t).filter(x => !pv.has(x));
        if (miss.length) missingTac.push(t.zh + "（缺 " + miss.join("、") + "）");
      });
      Object.keys(s.units).forEach(id => {
        const u = I.units[id], e = s.units[id];
        if (!u || !e.qty) return;
        const miss = needTags(u).filter(x => !pv.has(x));
        if (miss.length) missingUnit.push(u.zh + "（缺 " + miss.join("、") + "）");
      });
      if (missingTac.length) push("err", "R3", "战术卡的阵营标签未被阵营卡覆盖：" + missingTac.join("；"), "规则 9.1.2");
      if (missingUnit.length) push("err", "R3", "单位的阵营标签未被阵营卡覆盖：" + missingUnit.join("；"), "规则 9.1.2");
    }

    /* 槽位 */
    SLOT_TYPES.forEach(k => {
      if (c.use[k] > c.prov[k])
        push("err", "R4", SLOT_ZH[k] + "槽位不足：占用 " + c.use[k] + " / 可用 " + c.prov[k], "规则 9.1.5–9.1.6");
    });

    /* 种族一致性 */
    const wrongRace = [];
    Object.keys(s.units).forEach(id => {
      const u = I.units[id], e = s.units[id];
      if (u && e && e.qty && u.f !== s.race) wrongRace.push(u.zh);
    });
    Object.keys(s.tactics).forEach(id => {
      const t = I.tactics[id];
      if (t && s.tactics[id] > 0 && t.f !== s.race) wrongRace.push(t.zh);
    });
    if (wrongRace.length) push("err", "R12", "跨种族卡牌不能写进同一份军表：" + wrongRace.join("、"), "规则 9.1.2");

    /* 唯一卡 */
    Object.keys(s.tactics).forEach(id => {
      const t = I.tactics[id];
      if (t && t.uniq && s.tactics[id] > 1) push("err", "R7", "唯一战术卡不能重复：" + t.zh, "规则 9.1.5");
    });

    /* 召唤单位 */
    Object.keys(s.units).forEach(id => {
      const u = I.units[id], e = s.units[id];
      if (!u || !e.qty) return;
      if (isSummon(u)) push("err", "R10", "召唤单位不能直接写进军表：" + u.zh, "规则 9.1.9");
      if (isUnique(u) && e.qty > 1) push("err", "R7b", "唯一单位只能带 1 个：" + u.zh, "规则 9.1.6");
    });

    /* 虫族菌毯 / 病毒 */
    const has = id => (s.tactics[id] || 0) > 0;
    const creepN = CREEP.filter(has).length, virusN = VIRUS.filter(has).length;
    if (s.race === "Zerg") {
      const stukov = s.faction === "stukov_s_forces";
      if (stukov) {
        if (creepN) push("err", "R11", "斯图科夫的部队不能携带菌毯卡。", "规则 9.1.5");
        if (virusN === 0) push("warn", "R11", "斯图科夫的部队需要恰好 1 张病毒卡完成建军。", "规则 9.1.5");
        else if (virusN > 1) push("err", "R11", "病毒卡只能选 1 张。", "规则 9.1.5");
      } else {
        if (virusN) push("err", "R11", "只有斯图科夫的部队可以使用病毒卡。", "规则 9.1.5");
        if (creepN === 0) push("warn", "R11", "虫族军队需要恰好 1 张菌毯卡。", "规则 9.1.5");
        else if (creepN > 1) push("err", "R11", "菌毯卡只能选 1 张。", "规则 9.1.5");
      }
    } else if (creepN || virusN) {
      push("err", "R11", "菌毯 / 病毒卡只有虫族可以使用。", "规则 9.1.5");
    }

    /* 互斥单位 */
    const hasU = id => s.units[id] && s.units[id].qty > 0;
    if (hasU("nova_assault_mode") && hasU("nova_stealth_mode"))
      push("err", "R14", "诺娃的两种模式互斥，只能选择其中一个。", "单位卡标注");

    if (!out.length) out.push({ level: "ok", code: "OK", msg: "军表合法，可以开局。", ref: "" });
    return out;
  }

  /* ------- 序列化 / 分享 ------- */
  function b64u(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach(b => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function encodePack(s) {
    return { n: s.name, r: s.race, c: s.scale, f: s.faction,
      t: Object.keys(s.tactics).filter(k => s.tactics[k] > 0).map(k => [k, s.tactics[k]]),
      u: Object.keys(s.units).filter(k => s.units[k] && s.units[k].qty > 0).map(k => {
        const e = s.units[k];
        return [k, e.size, e.qty, Object.keys(e.upg || {}).filter(x => e.upg[x])];
      }) };
  }
  function decodePack(p) {
    if (!p) return null;
    const s = newArmy(p.r, p.c);
    s.name = p.n || ""; s.faction = p.f || null;
    (p.t || []).forEach(([id, q]) => (s.tactics[id] = q));
    (p.u || []).forEach(([id, size, qty, upg]) => {
      const e = { size: size || "sm", qty: qty || 1, upg: {} };
      (upg || []).forEach(k => (e.upg[k] = true));
      s.units[id] = e;
    });
    return s;
  }
  function encode(s) { return b64u(JSON.stringify(encodePack(s))); }
  function decode(txt) {
    try { return decodePack(JSON.parse(unb64u(txt))); } catch (e) { return null; }
  }

  /* ------- 导出文本 ------- */
  function toText(s) {
    const I = idx(), c = calc(s);
    const L = [];
    L.push("【" + (s.name || "未命名军表") + "】 " + (RACES[s.race] || {}).zh + " · " + c.scale.zh);
    L.push("阵营卡：" + (c.fac ? c.fac.zh : "（未选）"));
    L.push("矿物 " + c.mineral + " / " + c.mineralMax + "　瓦斯 " + c.gas + " / " + c.gasMax + "　补给 " + c.supply);
    L.push("槽位：" + SLOT_TYPES.map(k => SLOT_ZH[k] + " " + c.use[k] + "/" + c.prov[k]).join("　"));
    L.push("");
    L.push("— 战术卡 —");
    Object.keys(s.tactics).forEach(id => {
      const t = I.tactics[id], q = s.tactics[id];
      if (!t || !q) return;
      L.push("· " + t.zh + " ×" + q + "　瓦斯 " + t.cost * q + (t.uniq ? "　[唯一]" : ""));
    });
    L.push("");
    L.push("— 单位 —");
    Object.keys(s.units).forEach(id => {
      const u = I.units[id], e = s.units[id];
      if (!u || !e.qty) return;
      const upg = upgradesFor(u, e.size).filter(g => e.upg && e.upg[g.key]);
      let per = costOf(u, e.size);
      upg.forEach(g => (per += g.cost));
      L.push("· " + u.zh + " ×" + e.qty + "（" + (e.size === "lg" ? "大队" : "小队") + " " +
        modelsOf(u, e.size) + " 模型 / 补给 " + supplyOf(u, e.size) + "）　矿物 " + per * e.qty +
        (upg.length ? "　升级：" + upg.map(g => g.zh + "(" + g.cost + ")").join("、") : ""));
    });
    return L.join("\n");
  }

  return {
    RACES, SCALES, SLOT_TYPES, SLOT_ZH, CREEP, VIRUS,
    idx, name: "StarCraft TMG Army Builder",
    tagsOf, needTags, provides, slotOf, supplyOf, costOf, modelsOf, hasSize,
    isUnique, isSummon, upgradesFor,
    newArmy, cloneArmy, factionOf, calc, validate,
    encode, decode, encodePack, decodePack, toText
  };
});
