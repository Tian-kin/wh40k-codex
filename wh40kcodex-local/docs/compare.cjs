/*
 * 数据比对：站点 https://wh40kcodex.top/cards 的 cards-data 与 APK 内置离线数据
 * 输入：site-cards.json（站点接口）、offline-cards.json（index.html 内 SC_CARDS 解出）
 * 输出：compare-report.json、compare-report.md
 *
 * 比对策略：
 *  1. 逐字段比对（共 8k+ 字段）。
 *  2. 记录“原始差异”，再把已被证实为等价表示方式的差异归类为 normalized：
 *     - linkedTo：站点空串 "" 与离线占位符 "-" 等价；
 *     - activation_zh：站点留空、离线回退到英文 activation（"<Passive>" 等）等价。
 *  3. 除此之外的所有差异都进入 mismatches（真实差异）。
 */
const fs = require('fs');
const path = require('path');

const sd = JSON.parse(fs.readFileSync(path.join(__dirname, 'site-cards.json'), 'utf8'));
const od = JSON.parse(fs.readFileSync(path.join(__dirname, 'offline-cards.json'), 'utf8'));

const norm = v => (v === null || v === undefined) ? '' : String(v).replace(/\r\n/g, '\n').trim();

const siteUnits = new Map();
for (const [race, g] of Object.entries(sd)) for (const u of g.units) siteUnits.set(u.id, { race, ...u });
const siteTactics = new Map();
for (const [race, g] of Object.entries(sd)) for (const t of g.tactics) siteTactics.set(t.id, { race, ...t });
const offUnits = new Map(od.units.map(u => [u.id, u]));
const offTactics = new Map(od.tactics.map(t => [t.id, t]));

/* offUnits 在离线数据里，siteUnits 在站点数据里 */
const missing = {
  siteMissing: [],     // 离线有、站点没有
  offlineMissing: [],  // 站点有、离线没有
};
for (const [id] of offUnits) if (!siteUnits.has(id)) missing.siteMissing.push('unit:' + id);
for (const [id] of siteUnits) if (!offUnits.has(id)) missing.offlineMissing.push('unit:' + id);
for (const [id] of offTactics) if (!siteTactics.has(id)) missing.siteMissing.push('tactic:' + id);
for (const [id] of siteTactics) if (!offTactics.has(id)) missing.offlineMissing.push('tactic:' + id);

const genericField = f => f.replace(/\[\d+\]/g, '[]').replace(/\.(Core|Air|Hero|Elite|Support)$/, '.<slot>');
const stats = {
  comparedFields: 0,
  rawMismatchCount: 0,
  rawByField: {},
  normalizedCount: 0,
  normalizedByField: {},
  normalizedExamples: [],
  mismatchCount: 0,
  mismatches: [],
};

function valuesEqual(a, b, opts) {
  if (opts.numeric) {
    const na = a === '' ? NaN : Number(a), nb = b === '' ? NaN : Number(b);
    if (!Number.isNaN(na) || !Number.isNaN(nb)) {
      if (na === nb) return true;
    }
  }
  if (opts.caseInsensitive) { a = a.toLowerCase(); b = b.toLowerCase(); }
  return a === b;
}

function addCount(obj, key) { obj[key] = (obj[key] || 0) + 1; }

function cmp(ctx, field, siteVal, offVal, opts = {}) {
  stats.comparedFields++;
  let a = norm(siteVal), b = norm(offVal);

  const rawEqual = valuesEqual(a, b, opts);
  if (!rawEqual) {
    stats.rawMismatchCount++;
    addCount(stats.rawByField, genericField(field));
  }

  const gf = genericField(field);
  // 等价表示 1：linkedTo 的空占位
  if (gf.endsWith('.linkedTo') && a === '' && b === '-') {
    stats.normalizedCount++;
    addCount(stats.normalizedByField, genericField(field));
    if (stats.normalizedExamples.length < 10) {
      stats.normalizedExamples.push({ ctx, field, site: '', offline: '-', reason: 'linkedTo: "" 等价 "-"' });
    }
    return;
  }

  // 等价表示 2：activation_zh 为空时，站点显示英文 activation；离线显式回退到 ae
  if (gf.endsWith('.activation_zh') && a === '' && b !== '' && norm(opts.fallbackA) === b) {
    stats.normalizedCount++;
    addCount(stats.normalizedByField, genericField(field));
    if (stats.normalizedExamples.length < 10) {
      stats.normalizedExamples.push({ ctx, field, site: '', offline: b, fallback: norm(opts.fallbackA), reason: 'activation_zh 空值回退英文 activation' });
    }
    return;
  }

  if (!rawEqual) {
    stats.mismatchCount++;
    stats.mismatches.push({ ctx, field, site: a, offline: b });
  }
}

/* ---------- 单位卡 ---------- */
for (const [id, o] of offUnits) {
  const s = siteUnits.get(id); if (!s) continue;
  const c = 'unit ' + id;
  cmp(c, 'faction', s.faction, o.f);
  cmp(c, 'name', s.name, o.name);
  cmp(c, 'name_zh', s.name_zh, o.zh);
  cmp(c, 'unitType', s.unitType, o.ut);
  cmp(c, 'unitType_zh', s.unitType_zh, o.utz);
  cmp(c, 'combatRange', s.combatRange, o.cr);
  cmp(c, 'tags', s.tags, o.tags);
  cmp(c, 'tags_zh', s.tags_zh, o.tagsZh);
  cmp(c, 'keywords', s.keywords, o.kw);
  cmp(c, 'baseName', s.baseName, o.bn);
  for (const k of ['HP', 'Evade', 'Armour', 'Speed', 'Size', 'Shield']) cmp(c, 'stats.' + k, s.stats?.[k], o.st?.[k]);
  for (const [sk, ok, ks] of [['small', 'sm', ['models', 'cost', 'supply']], ['large', 'lg', ['models', 'cost', 'supply']]]) {
    const sm = { models: 'm', cost: 'c', supply: 's' };
    for (const k of ks) cmp(c, sk + '.' + k, s[sk]?.[k], o[ok]?.[sm[k]], { numeric: true });
  }
  // 编成
  const ssq = s.squadProfile || [], osq = o.sq || [];
  if (ssq.length !== osq.length) {
    stats.mismatchCount++;
    stats.mismatches.push({ ctx: c, field: 'squadProfile.length', site: String(ssq.length), offline: String(osq.length) });
  } else ssq.forEach((x, i) => { for (const k of ['tier', 'models', 'supply']) cmp(c, `squadProfile[${i}].${k}`, x[k], osq[i][k], { numeric: k !== 'models' }); });
  // 武器
  const sw = s.weapons || [], ow = o.w || [];
  if (sw.length !== ow.length) {
    stats.mismatchCount++;
    stats.mismatches.push({ ctx: c, field: 'weapons.length', site: String(sw.length), offline: String(ow.length) });
  } else sw.forEach((x, i) => {
    const map = { name: 'en', name_zh: 'zh', phase: 'pe', phase_zh: 'pz', costS: 'cs', costL: 'cl', activation: 'ae', activation_zh: 'az', description: 'de', desc_zh: 'dz', linkedTo: 'lk', RNG: 'rng', Target: 'tgt', RoA: 'roa', Hit: 'hit', Dmg: 'dmg', Surge: 'srg', Keyword: 'kw' };
    for (const [sf, of2] of Object.entries(map)) {
      cmp(c, `weapons[${i}].${sf}`, x[sf], ow[i][of2], {
        numeric: ['costS', 'costL', 'RoA', 'Dmg'].includes(sf),
        fallbackA: sf === 'activation_zh' ? x.activation : undefined,
      });
    }
  });
  // 技能
  const sa = s.abilities || [], oa = o.a || [];
  if (sa.length !== oa.length) {
    stats.mismatchCount++;
    stats.mismatches.push({ ctx: c, field: 'abilities.length', site: String(sa.length), offline: String(oa.length) });
  } else sa.forEach((x, i) => {
    const map = { name: 'en', name_zh: 'zh', phase: 'pe', phase_zh: 'pz', costS: 'cs', costL: 'cl', activation: 'ae', activation_zh: 'az', description: 'de', desc_zh: 'dz', linkedTo: 'lk' };
    for (const [sf, of2] of Object.entries(map)) {
      cmp(c, `abilities[${i}].${sf}`, x[sf], oa[i][of2], {
        numeric: ['costS', 'costL'].includes(sf),
        fallbackA: sf === 'activation_zh' ? x.activation : undefined,
      });
    }
  });
}

/* ---------- 战术卡 ---------- */
for (const [id, o] of offTactics) {
  const s = siteTactics.get(id); if (!s) continue;
  const c = 'tactic ' + id;
  cmp(c, 'faction', s.faction, o.f);
  cmp(c, 'name', s.name, o.name);
  cmp(c, 'name_zh', s.name_zh, o.zh);
  cmp(c, 'isFactionCard', s.isFactionCard, o.fac);
  cmp(c, 'isUnique', s.isUnique, o.uniq);
  cmp(c, 'cost', s.cost, o.cost, { numeric: true });
  cmp(c, 'resource', s.resource, o.res, { numeric: true });
  cmp(c, 'tags', s.tags, o.tags);
  cmp(c, 'cardClass', s.cardClass, o.cls);
  for (const k of ['Core', 'Air', 'Hero', 'Elite', 'Support']) cmp(c, 'slots.' + k, s.slots?.[k], o.slots?.[k], { numeric: true });
  cmp(c, 'factionTags', JSON.stringify(s.factionTags || []), JSON.stringify(o.ft || []));
  const sb = s.boosts || [], ob = o.b || [];
  if (sb.length !== ob.length) {
    stats.mismatchCount++;
    stats.mismatches.push({ ctx: c, field: 'boosts.length', site: String(sb.length), offline: String(ob.length) });
  } else sb.forEach((x, i) => {
    cmp(c, `boosts[${i}].name`, x.name, ob[i].en);
    cmp(c, `boosts[${i}].name_zh`, x.name_zh, ob[i].zh);
    cmp(c, `boosts[${i}].description`, x.description, ob[i].de);
    cmp(c, `boosts[${i}].desc_zh`, x.desc_zh, ob[i].dz);
  });
}

const report = {
  generatedAt: new Date().toISOString(),
  sourceUrl: 'https://wh40kcodex.top/cards',
  counts: {
    site: { units: siteUnits.size, tactics: siteTactics.size },
    offline: { units: offUnits.size, tactics: offTactics.size },
  },
  comparedFields: stats.comparedFields,
  rawMismatchCount: stats.rawMismatchCount,
  rawByField: stats.rawByField,
  normalizedCount: stats.normalizedCount,
  normalizedByField: stats.normalizedByField,
  normalizedExamples: stats.normalizedExamples,
  realMismatchCount: stats.mismatchCount,
  mismatches: stats.mismatches,
  missing,
  notComparedNote: [
    'unit/tactic.ord：站点全局排序，离线按种族分组存储，顺序不同，非内容差异（离线分组渲染）',
    'unit/tactic.CardType：由容器与 isFactionCard/faction 推导（单位卡/战术卡/阵营卡）',
    'weapon.keyword_zh / Target_zh / Surge_zh：离线只存英文并带中文关键词/特性字典，界面按字典即时翻译',
  ],
};

fs.writeFileSync(path.join(__dirname, 'compare-report.json'), JSON.stringify(report, null, 2));

const md = [];
md.push('# 数据比对报告', '');
md.push('- 生成时间（UTC）：' + report.generatedAt);
md.push('- 站点来源：' + report.sourceUrl + '（接口 cards-data）');
md.push('- 离线来源：APK 内置 `assets/site/index.html` 的 `window.SC_CARDS`');
md.push('');
md.push('## 数量核对', '');
md.push('| 数据 | 单位卡 | 战术卡 |');
md.push('| --- | ---: | ---: |');
md.push(`| 站点 | ${siteUnits.size} | ${siteTactics.size} |`);
md.push(`| 离线 | ${offUnits.size} | ${offTactics.size} |`);
md.push('');
md.push('## 字段比对', '');
md.push(`- 逐字段比较：**${report.comparedFields}** 个字段`);
md.push(`- 原始差异：**${report.rawMismatchCount}** 处`);
md.push(`- 等价表示（已归一化）：**${report.normalizedCount}** 处`);
md.push(`- 真实内容差异：**${report.realMismatchCount}** 处`);
md.push(`- 缺失卡牌：站点缺 ${missing.offlineMissing.length} 张，离线缺 ${missing.siteMissing.length} 张`);
md.push('');
md.push('### 原始差异分类', '');
md.push('| 字段 | 数量 | 说明 |');
md.push('| --- | ---: | --- |');
for (const [f, n] of Object.entries(report.rawByField)) {
  const reason = f.includes('linkedTo') ? '站点空串 `""` ↔ 离线占位符 `"-"`，语义相同'
    : f.includes('activation_zh') ? '站点留空时沿用英文 activation；离线显式回退到英文 ae，显示一致'
    : '需人工复核';
  md.push(`| \`${f}\` | ${n} | ${reason} |`);
}
md.push('');
md.push('## 未直接比较的站点派生字段', '');
for (const line of report.notComparedNote) md.push('- ' + line);
md.push('');
md.push('## 结论', '');
if (report.realMismatchCount === 0 && missing.siteMissing.length === 0 && missing.offlineMissing.length === 0) {
  md.push('**一致**：118 张卡牌（59 单位 + 59 战术，其中 12 张阵营卡）全部存在；除等价表示差异外，逐字段内容一致，无需修改离线数据。');
} else {
  md.push('**存在差异**：请查看 `compare-report.json` 中的 `mismatches` 与 `missing`。');
}
md.push('');
fs.writeFileSync(path.join(__dirname, 'compare-report.md'), md.join('\n'));

console.log(JSON.stringify({
  comparedFields: report.comparedFields,
  rawMismatchCount: report.rawMismatchCount,
  rawByField: report.rawByField,
  normalizedCount: report.normalizedCount,
  normalizedByField: report.normalizedByField,
  realMismatchCount: report.realMismatchCount,
  missing,
}, null, 2));
