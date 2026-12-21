/* SC module: admin | version 1.3.0 | generated from single-file build */
/* view:admin（由 index.html 壳层占位 + 本模块注入） */
(function () {
  var el = document.querySelector('.view[data-view="admin"]');
  if (el) el.innerHTML = "\n<main class=\"page\">\n<div class=\"hero admin-hero\">\n    <div class=\"eyebrow\">DATA ADMIN</div>\n    <h1>数据管理后台</h1>\n    <p class=\"muted\" id=\"modeTip\"></p>\n  </div>\n\n  <!-- 登录（仅本地服务模式需要） -->\n  <section id=\"loginCard\" class=\"panel adm-panel\" hidden>\n    <h3>管理员登录</h3>\n    <p class=\"muted\">密码在服务器根目录的 <code>config.json</code> 里（默认 <code>sc-tmg-admin</code>，请尽快改掉）。</p>\n    <form id=\"loginForm\" class=\"adm-login\">\n      <input type=\"password\" id=\"pwd\" placeholder=\"管理员密码\" autocomplete=\"current-password\" required>\n      <button class=\"btn\" type=\"submit\">登录</button>\n    </form>\n    <div class=\"adm-msg\" id=\"loginMsg\"></div>\n  </section>\n\n  <!-- 主体 -->\n  <section id=\"dash\" hidden>\n    <div class=\"toolbar adm-toolbar\">\n      <div class=\"seg\" id=\"tabs\">\n        <button data-tab=\"unit\" class=\"on\">单位卡 <span class=\"cnt\" id=\"nUnit\">0</span></button>\n        <button data-tab=\"tactic\">战术卡 <span class=\"cnt\" id=\"nTac\">0</span></button>\n      </div>\n      <label class=\"field\"><div class=\"fico\">⌕</div><input id=\"admQ\" placeholder=\"搜索中文名 / 英文名 / id\"></label>\n      <div class=\"adm-actions\">\n        <button class=\"btn ghost\" id=\"btnExportJSON\">导出 JSON</button>\n        <button class=\"btn ghost\" id=\"btnImport\">导入 JSON</button>\n        <button class=\"btn ghost danger\" id=\"btnReset\">恢复初始</button>\n        <button class=\"btn ghost\" id=\"btnLogout\">退出</button>\n      </div>\n    </div>\n    <div class=\"adm-meta\"><span id=\"revInfo\">…</span><span class=\"adm-saved\" id=\"savedTip\"></span></div>\n    <div id=\"list\" class=\"adm-list\"></div>\n    <input type=\"file\" id=\"fileIn\" accept=\".json\" hidden>\n  </section>\n</main>\n";
})();

(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  /* 单文件版里没有后台页自己的顶栏，取值要容错 */
  const setText = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let TOKEN = sessionStorage.getItem("scadm_token") || "";
  let DATA = null;
  let TAB = "unit";
  let Q = "";
  let MODE = "local";          // "server" | "local"
  let BACKEND = null;

  const STAT_LABEL = {
    HP: "生命", Evade: "闪避", Armour: "护甲", Speed: "速度", Size: "体型", Shield: "护盾"
  };
  const STAT_KEYS = Object.keys(STAT_LABEL);
  const SLOTS = ["Core", "Elite", "Support", "Air", "Hero"];
  const SLOT_ZH = { Core: "核心", Elite: "精英", Support: "支援", Air: "空中", Hero: "英雄" };
  const RACE_ZH = { Terran: "人族", Zerg: "虫族", Protoss: "神族" };

  /* ---------- 服务端后端 ---------- */
  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (TOKEN) headers.Authorization = "Bearer " + TOKEN;
    const res = await fetch("/api" + path, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: text }; }
    if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
    return data;
  }

  const serverBackend = {
    kind: "server",
    async login(pwd) {
      const r = await api("/login", { method: "POST", body: JSON.stringify({ password: pwd }) });
      TOKEN = r.token;
      sessionStorage.setItem("scadm_token", TOKEN);
    },
    hasSession: () => !!TOKEN,
    logout() {
      api("/logout", { method: "POST", body: "{}" }).catch(() => {});
      TOKEN = "";
      sessionStorage.removeItem("scadm_token");
    },
    info: () => api("/info"),
    data: () => api("/data"),
    async patch(kind, id, patch) {
      window.SC_syncSaving = true;
      const body = { patch };
      if (DATA && typeof DATA.rev === "number") body.rev = DATA.rev;
      try {
        const r = await api("/" + (kind === "unit" ? "units" : "tactics") + "/" + encodeURIComponent(id), {
          method: "PATCH", body: JSON.stringify(body)
        });
        if (DATA) DATA.rev = r.rev;
        window.SC_syncOwnRev = r.rev;
        return r.rev;
      } finally { window.SC_syncSaving = false; }
    },
    async reset() {
      window.SC_syncSaving = true;
      try {
        const r = await api("/reset", { method: "POST", body: "{}" });
        window.SC_syncOwnRev = r.rev;
        return r;
      } finally { window.SC_syncSaving = false; }
    },
    exportBlob: async () => {
      const res = await fetch("/api/export", { headers: { Authorization: "Bearer " + TOKEN } });
      if (!res.ok) throw new Error("导出失败");
      return res.blob();
    },
    async importText(text) {
      window.SC_syncSaving = true;
      try {
        const r = await api("/import", { method: "POST", body: text });
        window.SC_syncOwnRev = r.rev;
        return r;
      } finally { window.SC_syncSaving = false; }
    },
    afterSave: rev => "数据版本 rev " + rev + " · 已保存并实时推送"
  };

  /* ---------- 纯本地后端（离线版） ---------- */
  const store = () => window.SC && window.SC.local;

  const localBackend = {
    kind: "local",
    async login() { /* 本地模式不校验 */ },
    hasSession: () => true,
    logout() { /* noop */ },
    async info() {
      const d = store().read() || store().snapshot();
      return { rev: d.rev || 0, units: d.units.length, tactics: d.tactics.length, updatedAt: d.updatedAt };
    },
    async data() {
      const d = store().read() || store().snapshot();
      if (SC.share && SC.share.ensureTagsForData) SC.share.ensureTagsForData(d);
      return d;
    },
    async patch(kind, id, patch) {
      const rev = store().patch(kind, id, patch);
      if (rev == null) throw new Error("找不到这张卡");
      return rev;
    },
    async reset() {
      store().clear();
      return { rev: 0 };
    },
    exportBlob: async () => {
      const d = store().read() || store().snapshot();
      return new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    },
    async importText(text) {
      const obj = JSON.parse(text);
      if (!obj || !Array.isArray(obj.units) || !Array.isArray(obj.tactics)) throw new Error("文件格式不对");
      if (SC.share && SC.share.ensureTagsForData) SC.share.ensureTagsForData(obj);
      store().write(obj);
      return { rev: obj.rev || 1 };
    },
    afterSave: rev => "本地数据 rev " + rev + " · 已保存（刷新页面生效）"
  };

  /* ---------- 登录 ---------- */
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("loginMsg");
    msg.className = "adm-msg";
    msg.textContent = "登录中…";
    try {
      await BACKEND.login($("pwd").value);
      msg.className = "adm-msg ok";
      msg.textContent = "登录成功";
      await boot();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  $("btnLogout").addEventListener("click", () => {
    BACKEND.logout();
    $("dash").hidden = true;
    $("loginCard").hidden = MODE === "local";
    if (MODE === "server") $("loginCard").hidden = false;
  });

  /* ---------- 启动 ---------- */
  async function boot() {
    $("loginCard").hidden = true;
    $("dash").hidden = false;
    await load();
  }

  async function load() {
    const info = await BACKEND.info();
    setText("navState", (MODE === "local" ? "离线 · rev " : "rev ") + (info.rev || 0) + " · " + info.units + " 单位 / " + info.tactics + " 战术");
    DATA = await BACKEND.data();
    $("nUnit").textContent = DATA.units.length;
    $("nTac").textContent = DATA.tactics.length;
    $("revInfo").textContent = (MODE === "local" ? "离线数据 rev " : "数据版本 rev ") + (DATA.rev || 0) +
      (DATA.updatedAt ? " · 更新于 " + new Date(DATA.updatedAt).toLocaleString("zh-CN") : "");
    render();
  }

  /* ---------- 渲染 ---------- */
  function match(o) {
    if (!Q) return true;
    const s = (o.zh + " " + o.name + " " + o.id).toLowerCase();
    return s.indexOf(Q.toLowerCase()) >= 0;
  }

  function unitRow(u) {
    const w = (u.w || []).map((x, i) => {
      const paid = x.cs > 0 || x.cl > 0 || (x.lk && x.lk !== "-");
      if (!paid) return "";
      return `<div class="adm-wpn" data-i="${i}">
        <span>${esc(x.zh || x.en)}<em>${x.lk && x.lk !== "-" ? "替换" : "新增"}</em></span>
        <input type="number" data-k="w.${i}.cs" value="${x.cs || 0}" title="小队价（矿）">
        <input type="number" data-k="w.${i}.cl" value="${x.cl || 0}" title="大队价（矿）">
      </div>`;
    }).join("");
    const a = (u.a || []).map((x, i) => {
      if (!(x.cs > 0 || x.cl > 0)) return "";
      return `<div class="adm-wpn" data-i="${i}">
        <span>${esc(x.zh || x.en)}<em>能力</em></span>
        <input type="number" data-k="a.${i}.cs" value="${x.cs || 0}" title="小队价（矿）">
        <input type="number" data-k="a.${i}.cl" value="${x.cl || 0}" title="大队价（矿）">
      </div>`;
    }).join("");

    return `<article class="adm-row" data-kind="unit" data-id="${esc(u.id)}">
      <div class="adm-head">
        <span class="t">${esc(u.zh)}</span><span class="e">${esc(u.name)}</span>
        <span class="badge">${esc(RACE_ZH[u.f] || u.f)} · ${esc(u.utz || "")}</span>
        <span class="id">${esc(u.id)}</span>
      </div>
      <div class="adm-grid">
        <div><label>中文名</label><input class="wide" data-k="zh" value="${esc(u.zh)}"></div>
        <div><label>英文名</label><input class="wide" data-k="name" value="${esc(u.name)}"></div>
        <div><label>槽位类型</label><input class="wide" data-k="utz" value="${esc(u.utz || "")}"></div>
        <div><label>交战距离</label><input type="number" data-k="cr" value="${u.cr || 0}"></div>
      </div>
      <div class="adm-sec">编成与分数（矿物）</div>
      <div class="adm-grid">
        <div><label>小队 模型</label><input type="number" data-k="sm.m" value="${(u.sm || {}).m || 0}"></div>
        <div><label>小队 矿物</label><input type="number" data-k="sm.c" value="${(u.sm || {}).c || 0}"></div>
        <div><label>小队 补给</label><input type="number" data-k="sm.s" value="${(u.sm || {}).s || 0}"></div>
        <div><label>大队 模型</label><input type="number" data-k="lg.m" value="${(u.lg || {}).m || 0}"></div>
        <div><label>大队 矿物</label><input type="number" data-k="lg.c" value="${(u.lg || {}).c || 0}"></div>
        <div><label>大队 补给</label><input type="number" data-k="lg.s" value="${(u.lg || {}).s || 0}"></div>
      </div>
      <div class="adm-sec">属性</div>
      <div class="adm-grid">
        ${STAT_KEYS.map(k => `<div><label>${STAT_LABEL[k]}</label><input class="wide" data-k="st.${k}" value="${(u.st || {})[k] === undefined ? "" : esc((u.st || {})[k])}" placeholder="如 5+ / 4/7 / -"></div>`).join("")}
      </div>
      ${w || a ? `<div class="adm-sec">升级加价（矿，0 表示不是升级）</div>${w}${a}` : ""}
      <div class="adm-foot">
        <button class="btn" data-act="save">保存这张</button>
        <span class="adm-note">小队/大队分列，武器第一列小队价、第二列大队价</span>
        <span class="adm-ok">已保存</span>
      </div>
    </article>`;
  }

  function tacticRow(t) {
    return `<article class="adm-row" data-kind="tactic" data-id="${esc(t.id)}">
      <div class="adm-head">
        <span class="t">${esc(t.zh)}</span><span class="e">${esc(t.name)}</span>
        <span class="badge">${esc(RACE_ZH[t.f] || t.f)} · ${t.fac ? "阵营卡" : "战术卡"}</span>
        <span class="id">${esc(t.id)}</span>
      </div>
      <div class="adm-grid">
        <div><label>中文名</label><input class="wide" data-k="zh" value="${esc(t.zh)}"></div>
        <div><label>英文名</label><input class="wide" data-k="name" value="${esc(t.name)}"></div>
        <div><label>瓦斯费</label><input type="number" data-k="cost" value="${t.cost || 0}"></div>
        <div><label>对战内资源</label><input type="number" data-k="res" value="${t.res || 0}"></div>
        <div><label>唯一（1/0）</label><input type="number" data-k="uniq" value="${t.uniq ? 1 : 0}"></div>
      </div>
      <div class="adm-sec">提供槽位</div>
      <div class="adm-grid">
        ${SLOTS.map(k => `<div><label>${SLOT_ZH[k]}</label><input type="number" data-k="slots.${k}" value="${(t.slots || {})[k] || 0}"></div>`).join("")}
      </div>
      <div class="adm-foot">
        <button class="btn" data-act="save">保存这张</button>
        <span class="adm-ok">已保存</span>
      </div>
    </article>`;
  }

  function render() {
    const list = $("list");
    if (TAB === "unit") {
      const rows = DATA.units.filter(match).map(unitRow);
      list.innerHTML = rows.join("") || '<div class="adm-note">没有匹配的单位卡</div>';
    } else {
      const rows = DATA.tactics.filter(match).map(tacticRow);
      list.innerHTML = rows.join("") || '<div class="adm-note">没有匹配的战术卡</div>';
    }
  }

  /* ---------- 保存 ---------- */
  function readPatch(row) {
    const patch = { sm: {}, lg: {}, st: {}, slots: {}, w: [], a: [] };
    row.querySelectorAll("input[data-k]").forEach(inp => {
      const k = inp.dataset.k;
      if (k.indexOf(".") < 0) { patch[k] = inp.value; return; }
      const [p1, p2] = k.split(".");
      if (p1 === "w" || p1 === "a") {
        const i = Number(p2), f = k.split(".")[2];
        patch[p1][i] = patch[p1][i] || {};
        patch[p1][i][f] = Number(inp.value) || 0;
        return;
      }
      patch[p1] = patch[p1] || {};
      patch[p1][p2] = p1 === "st" ? inp.value : (Number(inp.value) || 0);
    });
    // 清掉没改动的空块，避免把武器名写坏
    ["sm", "lg", "st", "slots"].forEach(k => {
      if (patch[k] && !Object.keys(patch[k]).length) delete patch[k];
    });
    if (patch.w && !patch.w.length) delete patch.w;
    if (patch.a && !patch.a.length) delete patch.a;
    if (patch.uniq !== undefined) patch.uniq = String(patch.uniq) === "1" || Number(patch.uniq) === 1;
    if (patch.cr !== undefined) patch.cr = Number(patch.cr) || 0;
    if (patch.cost !== undefined) patch.cost = Number(patch.cost) || 0;
    if (patch.res !== undefined) patch.res = Number(patch.res) || 0;
    return patch;
  }

  $("list").addEventListener("click", async e => {
    const btn = e.target.closest('[data-act="save"]');
    if (!btn) return;
    const row = btn.closest(".adm-row");
    const kind = row.dataset.kind, id = row.dataset.id;
    btn.disabled = true;
    try {
      const patch = readPatch(row);
      const rev = await BACKEND.patch(kind, id, patch);
      const tip = row.querySelector(".adm-ok");
      tip.classList.add("on");
      setTimeout(() => tip.classList.remove("on"), 1600);
      $("revInfo").textContent = BACKEND.afterSave(rev);
      if (MODE === "server") window.SC_syncOwnRev = rev;
      setText("navState", (MODE === "local" ? "离线 · rev " : "rev ") + rev + " · 已保存");
      if (MODE === "local") {
        // 离线模式：刷新后前台才会用上新数据
        const bar = $("revInfo");
        bar.dataset.dirty = "1";
        setTimeout(() => { if (bar.dataset.dirty === "1") location.reload(); }, 1100);
      }
    } catch (err) {
      alert("保存失败：" + err.message);
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- 顶部操作 ---------- */
  $("tabs").addEventListener("click", e => {
    const b = e.target.closest("button[data-tab]");
    if (!b) return;
    TAB = b.dataset.tab;
    $("tabs").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    render();
  });
  $("admQ").addEventListener("input", e => { Q = e.target.value.trim(); render(); });

  /* 点进任一输入框就全选，方便直接改数字 */
  $("list").addEventListener("focusin", e => {
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) t.select();
  });

  $("btnExportJSON").addEventListener("click", async () => {
    try {
      const blob = await BACKEND.exportBlob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "sc-tmg-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { alert(e.message); }
  });

  $("btnImport").addEventListener("click", () => $("fileIn").click());
  $("fileIn").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    if (!confirm("导入会覆盖当前全部数据，确定？")) { e.target.value = ""; return; }
    try {
      const text = await f.text();
      const r = await BACKEND.importText(text);
      alert("导入成功：rev " + (r.rev || 1));
      await load();
    } catch (err) { alert("导入失败：" + err.message); }
    e.target.value = "";
  });

  $("btnReset").addEventListener("click", async () => {
    if (!confirm("恢复成初始数据？当前的修改会全部丢失。")) return;
    try {
      const r = await BACKEND.reset();
      alert("已恢复初始数据，rev " + (r.rev || 0));
      if (MODE === "local") location.reload(); else await load();
    } catch (e) { alert(e.message); }
  });

  /* ---------- 初始化：先探测有没有本地服务 ---------- */
  (async function init() {
    if (location.protocol === "file:" || window.SC_EMBEDDED || window.SC_LOCAL_ONLY) {
      MODE = "local";
    } else {
      try {
        const r = await fetch("/api/info", { cache: "no-store" });
        MODE = r.ok ? "server" : "local";
      } catch (e) { MODE = "local"; }
    }
    BACKEND = MODE === "server" ? serverBackend : localBackend;
    document.body.dataset.admMode = MODE;
    const tip = $("modeTip");
    if (tip) {
      tip.textContent = MODE === "server"
        ? "本地服务模式：修改写进 data/store.json，并通过 SSE 实时推送到所有在线页面（自动刷新）。"
        : "离线模式：修改只存在这台设备的浏览器里；换设备请用「导出 JSON」搬过去。";
    }
    if (MODE === "local") { await boot(); return; }
    if (!BACKEND.hasSession()) { $("loginCard").hidden = false; return; }
    try { await boot(); } catch (e) {
      BACKEND.logout();
      $("loginCard").hidden = false;
      $("loginMsg").textContent = "登录已过期，请重新登录";
    }
  })();
})();
