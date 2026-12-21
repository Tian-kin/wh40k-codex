/* SC module: core | version 1.3.0 | generated from single-file build */
/* ============================================================
   公共工具：导航、存储、详情弹层、回到顶部
   ============================================================ */
(function () {
  "use strict";
  const SC = (window.SC = window.SC || {});

  SC.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  };
  SC.num = n => (n == null ? "–" : String(n));
  SC.fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  /* ------------------------------------------------------------
     术语汉化：原始数据里有一批字段保留英文（阵营关键词、武器
     关键词、阶段、目标等），展示前统一过一遍这张对照表。
     ------------------------------------------------------------ */
  const TERMS = [
    ["Psionic Energy", "灵能能量"], ["Command Points", "指挥点"], ["Command Point", "指挥点"],
    ["Templar Caste", "圣堂武士阶级"], ["Nova Covert Ops", "诺娃隐秘行动"],
    ["Raynor's Raiders", "雷诺的游骑兵"], ["Kerrigan's Swarm", "凯瑞甘的虫群"],
    ["Zagara's Swarm", "扎加拉的虫群"], ["Stukov's Forces", "斯图科夫的部队"],
    ["Tal'darim", "塔达林"], ["Nerazim", "奈拉齐姆"], ["Khalai", "卡莱"],
    ["CONCENTRATED FIRE", "集火"], ["CRITICAL HIT", "致命一击"], ["INDIRECT FIRE", "间接射击"],
    ["BURST FIRE", "爆发射击"], ["ANTI-EVADE", "反闪避"], ["LONG RANGE", "长射程"],
    ["LOCKED IN", "锁定"], ["SIEGE MODE", "攻城模式"],
    ["PIERCE", "穿透"], ["PINPOINT", "精准"], ["SIDEARM", "副武器"],
    ["SPECIALIST", "专精"], ["INSTANT", "瞬间"], ["BULKY", "笨重"],
    ["Any Phase", "任意阶段"], ["Biomass", "生物质"],
    ["<Active>", "〈主动〉"], ["<Passive>", "〈被动〉"], ["<Reaction>", "〈反应〉"],
    ["Terran", "人族"], ["Zerg", "虫族"], ["Protoss", "神族"],
    ["Armoured", "装甲"], ["Biological", "生物"], ["Mechanical", "机械"], ["Infested", "感染"],
    ["Psionic", "灵能"], ["Light", "轻型"], ["Flying", "飞行"], ["Ground", "地面"],
    ["Unique", "唯一"], ["Status", "状态"], ["Energy", "能量"],
    ["Structure", "建筑"], ["All", "全部"], ["Air", "空中"], ["Vespene", "瓦斯"],
    ["Minerals", "矿物"], ["Mineral", "矿物"], ["Supply", "补给"], ["Damage", "伤害"]
  ].sort((a, b) => b[0].length - a[0].length);

  const TERM_MAP = {};
  TERMS.forEach(p => { TERM_MAP[p[0].toLowerCase()] = p[1]; });
  const TERM_RE = new RegExp(
    "(?<![A-Za-z])(" + TERMS.map(p => p[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-z])", "gi");

  SC.zh = function (s) {
    if (s == null || s === "") return "";
    return String(s).replace(TERM_RE, m => TERM_MAP[m.toLowerCase()] || m);
  };
  /* 目标栏里的 E 指接战距离 */
  SC.zhTgt = function (t) {
    if (t == null) return "";
    return String(t).trim() === "E" ? "接战" : SC.zh(t);
  };
  SC.zhList = function (arr) {
    return (arr || []).map(SC.zh).join("、");
  };

  /* 本地存储（无 localStorage 时静默降级） */
  const mem = {};
  SC.store = {
    get(k, d) {
      try { const v = localStorage.getItem("sc_" + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return k in mem ? mem[k] : d; }
    },
    set(k, v) {
      try { localStorage.setItem("sc_" + k, JSON.stringify(v)); } catch (e) { mem[k] = v; }
    },
    del(k) { try { localStorage.removeItem("sc_" + k); } catch (e) { delete mem[k]; } }
  };

  /* 当前页导航高亮 */
  document.addEventListener("DOMContentLoaded", function () {
    const here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll(".navlinks a").forEach(a => {
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (href === here || (here === "" && href === "index.html")) a.classList.add("cur");
    });

    /* 「我的军表」入口 */
    document.querySelectorAll("[data-armies]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        openArmies();
      });
    });

    /* 回到顶部 */
    const btn = document.querySelector(".toTop");
    if (btn) {
      const onScroll = () => btn.classList.toggle("show", window.scrollY > 600);
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
      btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    }
  });

  /* ------------------------------------------------------------
     我的军表：导航栏 / 规则页侧栏共用的入口
     ------------------------------------------------------------ */
  function openArmies() {
    const list = SC.store.get("armies", []) || [];
    const rows = list.length ? list.map((a, i) => `<div class="army-row" data-i="${i}">
        <div class="ar-main"><b>${SC.esc(a.name || "未命名军表")}</b><span>${SC.esc(a.meta || "")}</span></div>
        <button class="btn sm" type="button" data-act="load">载入</button>
        <button class="btn sm ghost" type="button" data-act="del">删除</button>
      </div>`).join("")
      : '<p class="muted">还没有保存的军表。去「军队写表器」配一份，复核页点「保存到军表库」。</p>';
    openSheet(`<div class="sheet-head"><div><h2>我的军表</h2><div class="en">共 ${list.length} 份 · 存在本机浏览器</div></div><button class="sheet-close" aria-label="关闭">✕</button></div>
      <div class="sheet-body">
        <div class="army-list">${rows}</div>
        <div class="army-foot"><a class="btn" href="#/builder" data-army-new="1">＋ 新建军表</a></div>
      </div>`, "paper");
    const sheet = document.querySelector(".overlay .sheet");
    if (!sheet) return;
    sheet.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-army-new]")) {
        ev.preventDefault();
        if (document.querySelector('.view[data-view]')) { location.replace("#/builder"); }
        else { location.href = "builder.html"; }
        return;
      }
      const row = ev.target.closest(".army-row");
      const act = ev.target.closest("[data-act]");
      if (!row || !act) return;
      const i = +row.dataset.i;
      const arr = SC.store.get("armies", []) || [];
      if (act.dataset.act === "del") {
        arr.splice(i, 1);
        SC.store.set("armies", arr);
        openArmies();
        return;
      }
      const item = arr[i];
      if (!item) return;
      if (document.querySelector('.view[data-view]')) { location.replace("#/builder?code=" + encodeURIComponent(item.code)); }
      else { location.href = "builder.html?code=" + encodeURIComponent(item.code); }
    });
  }
  SC.openArmies = openArmies;

  /* 详情弹层 */
  function ensureOverlay() {
    let ov = document.querySelector(".overlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.className = "overlay";
    ov.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"></div>';
    ov.addEventListener("click", e => { if (e.target === ov) closeSheet(); });
    document.body.appendChild(ov);
    return ov;
  }
  function openSheet(html, cls) {
    const ov = ensureOverlay();
    const sheet = ov.querySelector(".sheet");
    const wasOpen = ov.classList.contains("open");
    sheet.className = "sheet" + (cls ? " " + cls : "");
    sheet.innerHTML = html;
    ov.classList.add("open");
    document.body.style.overflow = "hidden";
    const close = ov.querySelector(".sheet-close");
    if (close) close.addEventListener("click", function () { closeSheet(); });
    sheet.scrollTop = 0;
    ov.scrollTop = 0;
    /* 为弹层单独压入一条历史记录：手机返回先关弹层，留在当前模块 */
    if (!wasOpen && !(history.state && history.state.scSheet)) {
      try { history.pushState({ scSheet: true }, "", location.href); } catch (e) {}
    }
  }
  function closeSheet(silent) {
    const ov = document.querySelector(".overlay");
    if (ov) ov.classList.remove("open");
    document.body.style.overflow = "";
    /* 用户点关闭/点遮罩/按 Esc 时把弹层的历史记录一起退回 */
    if (silent !== true && history.state && history.state.scSheet) {
      try { history.back(); } catch (e) {}
    }
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  /* 数据卡里的能力/强化折叠 */
  document.addEventListener("click", function (e) {
    const head = e.target.closest(".ds-ab-head");
    if (!head) return;
    const box = head.parentElement;
    box.classList.toggle("open");
    head.setAttribute("aria-expanded", box.classList.contains("open") ? "true" : "false");
  });
  SC.openSheet = openSheet;
  SC.closeSheet = closeSheet;

  /* 小工具 */
  SC.raceMeta = rid => (window.Army ? Army.RACES[rid] : { zh: rid, mark: "?" });
  SC.slotZh = k => (window.Army ? Army.SLOT_ZH[k] : k);
  SC.badgeClass = utz => ({ "核心": "core", "精英": "elite", "支援": "support", "英雄": "hero" })[utz] || "other";

  SC.tagClass = function (t) {
    if (/生物/.test(t)) return "bio";
    if (/装甲/.test(t)) return "arm";
    if (/灵能/.test(t)) return "psy";
    if (/机械/.test(t)) return "mech";
    return "";
  };

  SC.query = function (name) {
    return new URLSearchParams(location.search).get(name);
  };

  /* ------------------------------------------------------------
     离线数据：单文件版 / file:// 直接打开时，把后台改过的数据
     存在 localStorage 里，启动时覆盖 window.SC_CARDS。
     有本地服务时不会覆盖（数据以服务端 store.json 为准）。
     ------------------------------------------------------------ */
  function deepMerge(dst, src) {
    Object.keys(src).forEach(k => {
      const v = src[k];
      if (v && typeof v === "object" && !Array.isArray(v) && dst[k] && typeof dst[k] === "object") deepMerge(dst[k], v);
      else dst[k] = v;
    });
    return dst;
  }

  const LS_KEY = "sc.tmg.data";
  const local = {
    key: LS_KEY,
    deepMerge: deepMerge,
    read() {
      try { const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    },
    write(obj) {
      try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; }
    },
    clear() { try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ } },
    snapshot() {
      const base = window.SC_CARDS || { units: [], tactics: [] };
      const t = window.SC_CARD_TAGS || {};
      const out = {
        rev: 0,
        updatedAt: new Date().toISOString(),
        units: JSON.parse(JSON.stringify(base.units || [])),
        tactics: JSON.parse(JSON.stringify(base.tactics || [])),
        tags: {
          units: JSON.parse(JSON.stringify(t.units || {})),
          tactics: JSON.parse(JSON.stringify(t.tactics || {}))
        }
      };
      const ex = window.SC_DATA_EXTRA;
      if (ex && typeof ex === "object") {
        Object.keys(ex).forEach(function (k) {
          if (!(k in out)) out[k] = JSON.parse(JSON.stringify(ex[k]));
        });
      }
      return out;
    },
    apply() {
      const d = this.read();
      if (!d || !window.SC_CARDS) return false;
      if (Array.isArray(d.units) && d.units.length) window.SC_CARDS.units = d.units;
      if (Array.isArray(d.tactics) && d.tactics.length) window.SC_CARDS.tactics = d.tactics;
      if (d.tags && typeof d.tags === "object") {
        window.SC_CARD_TAGS = window.SC_CARD_TAGS || { units: {}, tactics: {} };
        ["units", "tactics"].forEach(function (k) {
          const src = d.tags[k] || {};
          const dst = window.SC_CARD_TAGS[k] = window.SC_CARD_TAGS[k] || {};
          Object.keys(src).forEach(function (id) {
            const v = String(src[id] || "").toUpperCase();
            if (/^[0-9A-F]{2,3}$/.test(v)) dst[id] = v;
          });
        });
      }
      const ex = {};
      Object.keys(d).forEach(function (k) {
        if (["rev", "updatedAt", "units", "tactics", "tags"].indexOf(k) < 0) ex[k] = d[k];
      });
      window.SC_DATA_EXTRA = ex;
      return true;
    },
    /** 改一张卡并落盘，返回新 rev */
    patch(kind, id, patch) {
      const cur = this.read() || this.snapshot();
      const arr = kind === "unit" ? cur.units : cur.tactics;
      const item = arr.find(x => x.id === id);
      if (!item) return null;
      deepMerge(item, patch);
      cur.rev = (cur.rev || 0) + 1;
      cur.updatedAt = new Date().toISOString();
      this.write(cur);
      return cur.rev;
    }
  };
  /* file:// 或单文件版（显式 SC_LOCAL_ONLY）才覆盖；走服务时不生效 */
  local.enabled = location.protocol === "file:" || window.SC_LOCAL_ONLY === true;
  local.applied = local.enabled ? local.apply() : false;
  SC.local = local;
})();


/* ---------- 轻提示（保存告警等） ---------- */
(function () {
  "use strict";
  var SC = window.SC || (window.SC = {});
  SC.toast = function (msg, kind) {
    var box = document.getElementById("scToast");
    if (!box) {
      box = document.createElement("div");
      box.id = "scToast";
      document.body.appendChild(box);
    }
    box.className = "sc-toast show" + (kind ? " " + kind : "");
    box.textContent = msg;
    clearTimeout(SC._toastTimer);
    SC._toastTimer = setTimeout(function () { box.className = "sc-toast"; }, 4600);
  };
})();


/* 返回键：有关闭的弹层就先关弹层 */
window.addEventListener("popstate", function () {
  var ov = document.querySelector(".overlay.open");
  if (ov && window.SC && SC.closeSheet) SC.closeSheet(true);
});

;
