/* SC module: share | version 1.3.0 | generated from single-file build */
/* ============================================================
   补丁 21：数据扩展接口 + 卡牌十六进制编号 + 军表分享码
   ============================================================ */
(function () {
  "use strict";
  var SC = window.SC = window.SC || {};
  var TAG_RE = /^[0-9A-F]{2,3}$/;
  var BASE_RACES = ["Terran", "Zerg", "Protoss"];
  var BASE_SCALES = ["skirmish", "standard", "grand"];

  function normTag(v) {
    v = String(v == null ? "" : v).trim().toUpperCase();
    return (TAG_RE.test(v) && v !== "00") ? v : null;
  }
  function tagsRoot() {
    var t = window.SC_CARD_TAGS || (window.SC_CARD_TAGS = {});
    if (!t.units) t.units = {};
    if (!t.tactics) t.tactics = {};
    return t;
  }
  function usedTags() {
    var T = tagsRoot(), used = {};
    ["units", "tactics"].forEach(function (k) {
      Object.keys(T[k] || {}).forEach(function (id) {
        var v = normTag(T[k][id]);
        if (v) used[v] = true;
      });
    });
    return used;
  }
  function randTag(used) {
    var pool = [], i, h;
    for (i = 1; i <= 255; i++) {
      h = (i < 16 ? "0" : "") + i.toString(16).toUpperCase();
      if (!used[h]) pool.push(h);
    }
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    pool = [];
    for (i = 256; i <= 4095; i++) {
      h = i.toString(16).toUpperCase();
      if (!used[h]) pool.push(h);
    }
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    throw new Error("卡牌编号已用尽");
  }
  function ensureTagsForData(data) {
    if (!data || !Array.isArray(data.units) || !Array.isArray(data.tactics)) return data;
    var T = tagsRoot();
    var dt = (data.tags && typeof data.tags === "object") ? data.tags : (data.tags = {});
    if (!dt.units) dt.units = {};
    if (!dt.tactics) dt.tactics = {};
    var used = usedTags();
    ["units", "tactics"].forEach(function (kind) {
      (data[kind] || []).forEach(function (card) {
        var id = card && card.id;
        if (!id) return;
        var v = normTag(dt[kind][id]) || normTag(T[kind][id]);
        if (!v) { v = randTag(used); if (v === undefined) v = randTag(used); }
        if (!v) throw new Error("无法分配卡牌编号");
        dt[kind][id] = v;
        T[kind][id] = v;
        used[v] = true;
      });
      Object.keys(T[kind] || {}).forEach(function (id) {
        if (!dt[kind][id] && normTag(T[kind][id])) dt[kind][id] = T[kind][id];
      });
    });
    return data;
  }
  function tagOf(kind, id) {
    var T = tagsRoot(), key = kind === "unit" ? "units" : "tactics";
    var v = normTag(T[key][id]);
    if (v) return v;
    v = randTag(usedTags());
    T[key][id] = v;
    return v;
  }
  function idByTag(kind, tag) {
    var data = SC.data.get();
    var arr = kind === "unit" ? data.units : data.tactics;
    var T = tagsRoot(), key = kind === "unit" ? "units" : "tactics";
    for (var i = 0; i < arr.length; i++) {
      if (normTag(T[key][arr[i].id]) === tag) return arr[i].id;
    }
    return null;
  }
  function hx(n) {
    n = Number(n);
    if (n < 0 || n > 255 || n !== Math.floor(n)) throw new Error("分享码数值超出范围");
    return (n < 16 ? "0" : "") + n.toString(16).toUpperCase();
  }
  function utf8Bytes(str) {
    var s = unescape(encodeURIComponent(String(str))), out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 255);
    return out;
  }
  function utf8Decode(arr) {
    var s = "";
    for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  }
  function checksum(tokens) {
    var h = 0x811c9dc5, str = tokens.join(" ");
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return [(h >>> 8) & 255, h & 255];
  }
  function upgToken(key) {
    var m = /^w(\d+)$/.exec(key);
    if (m) return hx(Number(m[1]) + 1);
    m = /^a(\d+)$/.exec(key);
    if (m) return hx(0x80 | (Number(m[1]) + 1));
    throw new Error("未知强化：" + key);
  }
  function encodeArmy(s) {
    if (!s) throw new Error("没有军表");
    var data = SC.data.get();
    ensureTagsForData({ units: data.units, tactics: data.tactics, tags: tagsRoot() });
    var out = ["48", "53", "43", "31"];
    var nb = utf8Bytes(s.name || "");
    if (nb.length > 255) throw new Error("军表名称过长");
    out.push(hx(nb.length));
    nb.forEach(function (b) { out.push(hx(b)); });
    var ri = BASE_RACES.indexOf(s.race), si = BASE_SCALES.indexOf(s.scale);
    if (ri < 0 || si < 0) throw new Error("未知种族或规模");
    out.push(hx(ri + 1), hx(si + 1));
    out.push(s.faction ? tagOf("tactic", s.faction) : "00");
    var idx = Army.idx();
    var uids = Object.keys(s.units || {}).filter(function (id) { return s.units[id] && Number(s.units[id].qty) > 0; });
    if (uids.length > 255) throw new Error("单位种类过多");
    out.push(hx(uids.length));
    uids.forEach(function (id) {
      var u = idx.units[id], ent = s.units[id];
      if (!u) throw new Error("未知单位：" + id);
      var qty = Number(ent.qty) || 0;
      if (qty < 1 || qty > 255) throw new Error("单位数量不合法");
      var size = ent.size === "lg" ? "lg" : "sm";
      var ups = Army.upgradesFor(u, size).filter(function (g) { return ent.upg && ent.upg[g.key]; });
      if (ups.length > 127) throw new Error("强化数量过多");
      out.push(tagOf("unit", id), size === "lg" ? "02" : "01", hx(qty), hx(ups.length));
      ups.forEach(function (g) { out.push(upgToken(g.key)); });
    });
    var tids = Object.keys(s.tactics || {}).filter(function (id) { return Number(s.tactics[id]) > 0; });
    if (tids.length > 255) throw new Error("战术卡种类过多");
    out.push(hx(tids.length));
    tids.forEach(function (id) { out.push(tagOf("tactic", id), hx(Number(s.tactics[id]))); });
    var cs = checksum(out);
    out.push(hx(cs[0]), hx(cs[1]));
    return out.join(" ");
  }
  function decodeArmy(code) {
    var raw = String(code == null ? "" : code).trim().toUpperCase();
    if (!raw) throw new Error("请输入分享码");
    var toks = raw.split(/\s+/).filter(Boolean);
    if (toks.length < 8) throw new Error("分享码不完整");
    if (toks.slice(0, 4).join(" ") !== "48 53 43 31") throw new Error("不是「集结部队」军表分享码");
    var body = toks.slice(0, -2);
    var cs = checksum(body);
    if (toks[toks.length - 2] !== hx(cs[0]) || toks[toks.length - 1] !== hx(cs[1])) throw new Error("分享码校验失败，请确认复制完整");
    var pos = 4;
    function nx() {
      if (pos >= body.length) throw new Error("分享码不完整");
      var t = body[pos++];
      if (!/^[0-9A-F]{2}$/.test(t)) throw new Error("分享码格式错误");
      return parseInt(t, 16);
    }
    function tg() {
      if (pos >= body.length) throw new Error("分享码不完整");
      var t = body[pos++];
      if (!TAG_RE.test(t)) throw new Error("分享码格式错误");
      return t;
    }
    var nl = nx();
    if (nl > 64) throw new Error("军表名称过长");
    var nb = [];
    for (var i = 0; i < nl; i++) nb.push(nx());
    var name = utf8Decode(nb);
    var ri = nx(), si = nx();
    if (ri < 1 || ri > BASE_RACES.length || si < 1 || si > BASE_SCALES.length) throw new Error("分享码中的种族或规模无效");
    var s = Army.newArmy(BASE_RACES[ri - 1], BASE_SCALES[si - 1]);
    s.name = name;
    var ftag = tg();
    if (ftag !== "00") {
      var fid = idByTag("tactic", ftag);
      if (!fid) throw new Error("分享码中的阵营卡在当前数据中不存在：" + ftag);
      s.faction = fid;
    }
    var data = SC.data.get();
    var uc = nx();
    for (var u = 0; u < uc; u++) {
      var ut = tg(), uid = idByTag("unit", ut);
      if (!uid) throw new Error("分享码中的单位在当前数据中不存在：" + ut);
      var unit = data.units.filter(function (x) { return x.id === uid; })[0];
      var st = nx();
      if (st !== 1 && st !== 2) throw new Error("分享码中的单位规模无效");
      var size = st === 2 ? "lg" : "sm";
      if (!Army.hasSize(unit, size)) throw new Error("该单位不支持此规模：" + (unit.zh || uid));
      var qty = nx();
      if (qty < 1) throw new Error("分享码中的单位数量无效");
      var upn = nx();
      if (upn > 127) throw new Error("分享码中的强化数量无效");
      var upg = {}, byKey = {};
      Army.upgradesFor(unit, size).forEach(function (g) { byKey[g.key] = g; });
      for (var k = 0; k < upn; k++) {
        var tok = nx(), key;
        if (tok & 0x80) key = "a" + ((tok & 0x7F) - 1);
        else key = "w" + (tok - 1);
        if (!byKey[key]) throw new Error("分享码中包含无效强化");
        upg[key] = true;
      }
      s.units[uid] = { size: size, qty: qty, upg: upg };
    }
    var tc = nx();
    for (var t = 0; t < tc; t++) {
      var tt = tg(), tid = idByTag("tactic", tt);
      if (!tid) throw new Error("分享码中的战术卡在当前数据中不存在：" + tt);
      var q = nx();
      if (q < 1) throw new Error("分享码中的战术卡数量无效");
      s.tactics[tid] = q;
    }
    if (pos !== body.length) throw new Error("分享码包含多余数据");
    return s;
  }

  // ---------- 数据与扩展接口 ----------
  SC.data = SC.data || {};
  SC.data.get = function () { return window.SC_CARDS || { units: [], tactics: [] }; };
  SC.data.tags = function () { return tagsRoot(); };
  SC.data.extra = function () { return window.SC_DATA_EXTRA || {}; };
  SC.data.rev = function () {
    if (window.SC_SERVER_MODE) return Number(window.SC_SERVER_REV) || 0;
    try { var d = SC.local && SC.local.read(); return d ? Number(d.rev) || 0 : 0; } catch (e) { return 0; }
  };
  SC.data.snapshot = function () {
    if (SC.local && SC.local.snapshot) return SC.local.snapshot();
    var d = SC.data.get();
    return {
      rev: SC.data.rev(), updatedAt: new Date().toISOString(),
      units: JSON.parse(JSON.stringify(d.units || [])),
      tactics: JSON.parse(JSON.stringify(d.tactics || [])),
      tags: JSON.parse(JSON.stringify(tagsRoot()))
    };
  };
  SC.data.ensureTags = ensureTagsForData;
  SC.data.setRefreshUrl = function (u) {
    u = String(u || "").trim();
    window.SC_DATA_URL = u;
    try { if (u) localStorage.setItem("sc_data_url", u); else localStorage.removeItem("sc_data_url"); } catch (e) {}
    return u;
  };

  SC.share = {
    encodeArmy: encodeArmy,
    decodeArmy: decodeArmy,
    ensureTagsForData: ensureTagsForData,
    tagsRoot: tagsRoot,
    tagOf: tagOf,
    idByTag: idByTag
  };

  var hooks = [];
  SC.ext = SC.ext || {};
  SC.ext.views = {};
  SC.ext.features = {};
  SC.ext.dataHooks = hooks;
  SC.ext.registerView = function (def) {
    if (!def || !def.name || !def.title) throw new Error("registerView 需要 name 和 title");
    if (SC.ext.views[def.name]) throw new Error("视图已存在：" + def.name);
    SC.ext.views[def.name] = def;
    if (typeof document === "undefined" || !document.body) return def;
    var sec = document.createElement("section");
    sec.className = "view";
    sec.dataset.view = def.name;
    sec.hidden = true;
    sec.innerHTML = def.html || ('<main class="page"><section class="hero small"><h1>' + SC.esc(def.title) + '</h1></section><div class="ext-view" data-ext-view="' + SC.esc(def.name) + '"></div></main>');
    var foot = document.querySelector("footer");
    if (foot && foot.parentNode === document.body) document.body.insertBefore(sec, foot);
    else document.body.appendChild(sec);
    if (def.nav !== false) {
      var nav = document.querySelector(".navlinks");
      if (nav) {
        var a = document.createElement("a");
        a.href = "#/" + def.name;
        a.dataset.view = def.name;
        a.textContent = def.title;
        nav.appendChild(a);
      }
    }
    if (typeof def.init === "function") {
      try { def.init(sec); } catch (e) { console.error("[SC.ext]", e); }
    }
    setTimeout(function () { if (window.SC_ROUTER) window.SC_ROUTER.refresh(); }, 0);
    return def;
  };
  SC.ext.registerFeature = function (id, def) { SC.ext.features[id] = def; return def; };
  SC.ext.registerDataHook = function (fn) {
    if (typeof fn === "function") hooks.push(fn);
    return fn;
  };
  SC.ext.onData = SC.ext.registerDataHook;
  SC.ext.emitData = function (reason) {
    hooks.forEach(function (fn) {
      try { fn(SC.data.get(), reason || "refresh"); } catch (e) { console.error("[SC.ext]", e); }
    });
  };

  // ---------- 手动刷新数据（总览页按钮 / 手机 APK） ----------
  SC.refreshData = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var btn = document.getElementById("homeRefreshBtn");
      if (btn && btn.disabled) return resolve(false);
      var old = btn ? btn.textContent : "";
      function restore() { if (btn) { btn.disabled = false; btn.textContent = old || "刷新数据"; } }
      if (btn) { btn.disabled = true; btn.textContent = "刷新中…"; }
      function flash(msg) { try { sessionStorage.setItem("sc_flash", msg); } catch (e) {} }
      function fail(msg) {
        restore();
        try { if (SC.toast) SC.toast("刷新失败：" + msg, "warn"); else alert("刷新失败：" + msg); } catch (e) {}
        if (opts.throw) throw new Error(msg);
        resolve(false);
      }
      function applyAndReload(data) {
        if (!data || !Array.isArray(data.units) || !Array.isArray(data.tactics)) return fail("数据格式不正确");
        var ready = ensureTagsForData(data);
        if (window.SC_SERVER_MODE && !window.SC_EMBEDDED) {
          if (Number(ready.rev) === (Number(window.SC_SERVER_REV) || 0)) {
            restore();
            try { if (SC.toast) SC.toast("已是最新数据"); } catch (e) {}
            return resolve(false);
          }
          flash("数据已更新，正在刷新…");
          setTimeout(function () { location.reload(); }, 30);
          return resolve(true);
        }
        try { if (SC.local) SC.local.write(ready); } catch (e) {}
        flash("数据已刷新");
        try { history.replaceState(null, "", location.pathname + location.search + (location.hash || "#/home")); } catch (e) {}
        setTimeout(function () { location.reload(); }, 30);
        resolve(true);
      }
      var src = window.SC_SERVER_MODE ? "/api/data" : (window.SC_DATA_URL || "");
      if (!src) {
        flash("已重新加载本地数据");
        try { history.replaceState(null, "", location.pathname + location.search + (location.hash || "#/home")); } catch (e) {}
        setTimeout(function () { location.reload(); }, 30);
        return resolve(true);
      }
      fetch(src, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(applyAndReload)
        .catch(function (e) { fail(e && e.message || "网络错误"); });
    });
  };
})();
