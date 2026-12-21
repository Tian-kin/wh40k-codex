# 集结部队 · 离线资料库（APK 解包还原版 + 本地同步服务）

把 `base.apk(1).1` 里的「集结部队」App 解码成可在这台电脑直接运行的网页。
原 App 本质上是一个 WebView 壳：加载 `appassets.local/index.html`。还原后的站点已拆分为“壳层 + 样式 + 数据 + 14 个功能模块”，不依赖构建工具；通过本地服务访问时提供联网同步与实时更新，APK 内则使用手动「检查版本」更新模块。

## GitHub 仓库

- 仓库地址：<https://github.com/Tian-kin/wh40k-codex>
- 站点位于仓库的 `wh40kcodex-local/`，Android apktool 壳工程位于 `android/`
- 已签名安装包见 Releases：<https://github.com/Tian-kin/wh40k-codex/releases>
- 「检查版本」的 GitHub Raw 更新源目录（留末尾 `/`）：
  `https://raw.githubusercontent.com/Tian-kin/wh40k-codex/main/wh40kcodex-local/`
- 若本机无法解析/访问 `raw.githubusercontent.com`，可用 jsDelivr 镜像目录：
  `https://cdn.jsdelivr.net/gh/Tian-kin/wh40k-codex@main/wh40kcodex-local/`

## 快速启动

**方式一（推荐）：双击 `start.bat`**

- 会用 Python 启动本地服务（默认 `http://127.0.0.1:8765`），并自动打开默认浏览器。
- 若 8765 被占用会自动换下一个端口（8766、8767…）。
- 也可以手动执行：

```bat
python serve.py
python serve.py --port 9000
python serve.py --no-open
python serve.py --host 0.0.0.0
```

- 默认只监听 `127.0.0.1`；加 `--host 0.0.0.0` 可让局域网内的手机/其他电脑访问（`http://<电脑IP>:8765`），使用前请先改管理员密码。
- 数据文件：`data/store.json`（首次启动由 `data/seed.json` 初始化），保存后自动原子写盘。
- 管理员密码：环境变量 `SC_ADMIN_PASSWORD` > `config.json` 的 `adminPassword` > 默认 `sc-tmg-admin`。

**方式二：直接双击 `index.html`**

页面同样可以离线运行（通过 `file://` 打开时自动进入离线模式，不连接同步服务）。一般不推荐，因为部分浏览器会限制 `file://` 下的 localStorage 行为，本机数据保存不如 HTTP 方式稳定。

> 页面已实测：桌面 1440×1000、移动端 390×844 渲染正常；118 张卡牌、详情、搜索、写表器、规则书、数据管理均可打开。离线模式无外部网络请求；在线同步模式只访问同一个本地服务的 `/api/*`；只有用户主动点击「检查版本」时才会访问更新源。

## 目录结构

```
wh40kcodex-local/
├─ index.html        站点壳层（约 2.5 KB）：导航、视图占位、壳脚本
├─ assets/css/app.css 全部样式
├─ assets/js/boot.js  启动探测：在线服务模式 / APK 内嵌模式 / 手机手动刷新模式
├─ assets/js/loader.js 模块加载器：按顺序加载内置模块，优先使用 IndexedDB 中已下载的覆盖模块
├─ assets/js/data/    数据模块：cards / presets / keywords / voices / tags
├─ modules/<id>/<id>.js 14 个功能模块（core/army/share/rail/home/cards/builder/rules/admin/armies/egg/update/router/live-sync）
├─ update.json        模块清单与版本/哈希（「检查版本」的默认同源更新源）
├─ tools/build_update.mjs 生成 update.json 的维护脚本
├─ serve.py          本地服务：静态文件 + 同步 API + SSE 推送（默认 127.0.0.1:8765）
├─ data/seed.json    初始数据快照（59 单位 + 59 战术）
├─ data/store.json   当前运行数据（自动生成，保存修改时更新）
├─ config.json       本地配置（管理员密码；不会通过静态服务对外暴露，仓库中不提交）
├─ config.example.json 配置文件样例（复制为 config.json 后修改）
├─ manifest.json     HBuilderX / 5+App 项目清单（应用名“集结部队”，版本 1.0.0）
├─ start.bat         Windows 一键启动
├─ icons/            从原 APK 提取的启动图标（48/72/96/144/192）
├─ docs/             数据比对报告与比对脚本、数据快照
└─ screenshots/      本地运行截图（含最新侧栏、升级、移动端弹层与实时同步）
```

## 功能页面

| 页面 | 说明 |
| --- | --- |
| 总览 | 功能入口；标题下提供「刷新数据」「数据管理」「检查版本」按钮（APK 里也能直接进入数据管理）；状态胶囊显示“离线可用”或“在线同步 · rev N” |
| 单位数据 | 118 张卡（59 单位卡 + 59 战术卡，其中 12 张阵营卡），支持种族/类型筛选、搜索、排序、详情弹层 |
| 军队写表器 | 三步流程：「战前准备」（种族 + 规模 + 阵营卡合并）→「集结部队」（编制）→「为艾尔而战」（复核）；带矿、瓦斯、补给和槽位预算，军表本地保存 |
| 核心规则 | 13 章规则全文、目录、全文搜索（含插图） |
| 我的军表 | 保存的军表、导出文本/链接、按阶段查看技能；每个已保存军表可「分享军表 / 打开分享的军表」，用一串十六进制分享码交换并还原军表 |
| 数据管理 | 从总览页按钮/页脚均可进入；通过 `serve.py` 访问时是在线同步编辑（服务端存储）；直接打开 `index.html` 或 APK 内运行时退化为浏览器本地修改 |

**数据管理默认口令：`sc-tmg-admin`**。这是本机服务的默认口令，请修改 `config.json` 或设置环境变量后重启；服务端不会把 `config.json` 与 `data/` 作为静态文件公开。

## 第四轮更新（2026-12-21）：模块分包、写表器合并与「检查版本」

- **模块分包**：原来 9.8 MB 的单个 `index.html` 拆成约 2.5 KB 壳层 + `assets/css/app.css` + `assets/js/data/*` + 14 个 `modules/<id>/<id>.js`。每个功能模块自己携带视图 HTML 和脚本，由 `assets/js/loader.js` 按固定顺序加载；规则书的大体积图片仍保留在 `modules/rules/rules.js` 内，单独升级规则模块时不需要重下整站。
- **写表器合并**：把原来的「种族与规模」和「阵营卡」合并为第一步「战前准备」（同一屏内选择种族、规模、阵营卡，整体高度更紧凑）；「编制」更名为「集结部队」，「复核」更名为「为艾尔而战」。写表器流程仍为 3 步，校验、保存、草稿、示例、分享等接口不变。
- **手机不实时更新**：手机 UA、APK/内嵌环境不建立 SSE、不轮询；桌面浏览器连接 `serve.py` 时仍保持实时同步。APK 里的总览页不再显示“离线版 · 手动刷新”提示。
- **总览页「检查版本」**：只有用户点击时才联网读取更新清单（默认同源 `update.json`，可在弹层填写 GitHub Raw / 静态目录 / 中台地址，保存在 `localStorage: sc_update_base`）。
  - 模块更新：清单列出各模块当前版本与源版本；点击「同步模块」逐个下载、校验 SHA-256 后写入 IndexedDB（`sc_update_db`），用户点「刷新页面启用」后由加载器优先执行覆盖版本。模块版本号高于内置版本才生效；「恢复内置模块」可清除覆盖。
  - 安装包升级：清单的 `apk.version / url / size / notes` 会在应用版本较旧时显示「下载/更新安装包」与「复制链接」。APK 内用系统浏览器打开链接，由用户手动安装；网页端新标签页打开。**不会静默自动更新，也不会强制刷新**。
  - 不做手动检查时，页面不会访问更新源，也不会改变当前数据/模块。
- **模块开发与扩展接口**：`SC.ext.registerView / registerFeature / registerDataHook`、`SC.share.*`、`SC.data.*`、`SC_LOADER.*` 均保持稳定；新增模块只需在 `assets/js/loader.js` 的 `ORDER` 中登记，并在 `modules/<id>/<id>.js` 内自行注入视图与绑定事件。模块文件遵循当前单文件 IIFE 写法，不要求打包工具。
- **更新源发布**：
  ```bat
  :: 重新生成清单哈希（当前所有模块保持 1.3.0）
  node tools\build_update.mjs
  :: 发布某个模块的新版本（示例：只升级 cards 到 1.3.1）
  node tools\build_update.mjs --version=1.3.1 --only=cards --app-version=1.3.0
  ```
  把 `update.json` 与 `modules/` 目录放到同一个 http(s) 静态目录即可；如使用 GitHub，可放在仓库 `docs/`/`update/` 目录并用 raw 链接，需允许跨域（CORS）。`update.json` 支持 `schema:1`、`app{version}`、`modules[{id,version,file,sha256,note}]`、`apk{version,url,size,notes}`。
- **验证记录**：`docs/update4-result.json`（模块加载 14/14、检查版本/模块下载覆盖/刷新生效、APK 升级链接发现、file:// 内嵌模式，均通过）、`docs/modules-smoke-result.json`（单位数据、卡牌详情、我的军表、规则、数据管理、写表器三步流程，控制台 0 错误）。

## 移动端与军表侧栏（2026-12-19 第二轮更新）

- **详情弹层**：≤820px 时占满视口，标题和底部按钮固定，中间内容区独立滚动；图片位/图片占位不再固定在内容区外，而是随正文一起滚动。单位卡/战术卡的武器表、技能表不会撑出横向滚动条。
- **当前军表侧栏**：
  - 桌面放在「军队写表器」和「我的军表」的右侧；宽度 ≤1080px 时改为右侧悬浮抽屉，展开宽度 `min(82vw, 300px)`，收起后缩成右边缘一条竖向的「军表」小标签（约 30px 宽）。
  - 极简列表：每个单位只显示「名称 ×数量」和右侧矿物/瓦斯分数；已选强化以小标签显示在单位下一行（如 `AGG-12 +10`）；战术卡/阵营卡按行显示名称与瓦斯分数；底部固定一条合计：矿物合计/上限、瓦斯合计/上限。
  - 侧栏跟随当前军表/草稿实时刷新；点击标题折叠/展开，折叠状态记在 `localStorage` 的 `sc_railCollapsed`。
- **按阶段看技能**：改为更大的标准按钮（桌面 16px、移动端 15.5px，按钮高度约 50px），折叠箭头仍在。
- **写表器升级**：
  - 升级列表改为紧凑行（每行约 32px，6 项约 200px 高），去掉大段空白。
  - 勾选升级后，已选单位行内会显示升级 chip 和加价（如 `AGG-12 +10 矿`），侧栏中同步更新，预算/校验一起重算。
  - 修复了写表器与军表模块共用 `[data-upg]` 导致写表器勾选升级时误入军表变更处理器的问题。
- **返回逻辑**：打开单位/战术/升级详情时向浏览器历史压入一个弹层记录；手机返回键或浏览器返回先关闭弹层并停留在当前模块（如「我的军表」），再返回才回到上一级（如总览）。从弹层内跳转到其他模块时使用替换当前历史记录，避免返回时卡在弹层占位。
- 回归测试：桌面 1440×1000、移动端 390×844；写表器增删单位/勾选强化、保存到军表库、切换军表、折叠侧栏、阶段筛选、移动端返回键、实时同步等均通过，控制台无异常。测试结果见 `docs/update2-test-result.json`。
- 新增截图：`screenshots/update2-builder-rail.png`、`update2-builder-upgrades.png`、`update2-builder-upgrades-selected.png`、`update2-card-detail.png`、`update2-mobile-builder-collapsed.png`、`update2-mobile-builder-expanded.png`、`update2-mobile-card-sheet.png`、`update2-sync.png`。

## 第三轮更新（2026-12-19）：刷新按钮、扩展接口、军表分享、关键词修复

- **总览页按钮**：标题下方新增「刷新数据」「数据管理」；APK（`https://appassets.local` / `file://` 等内嵌环境）同样显示，不再依赖页脚链接才能发现数据管理。
  - 刷新数据按钮调用 `SC.refreshData()`：在线服务模式拉取 `GET /api/data`，`rev` 变化才写入并刷新；离线/APK 模式重新加载本地数据；手机浏览器只做手动刷新，不再自动弹出同步刷新。
- **手机不实时更新**：当 UA 为手机或处于 APK/内嵌环境时，不建立 SSE、不启用轮询（`SC_LIVE_SYNC=false`），只在初始加载取一次数据；桌面浏览器 + `serve.py` 的在线模式仍保持原来的实时推送。
- **数据管理**：数据管理视图不再只挂在页脚；总览页按钮和页脚都可进入。APK/内嵌环境跳过 `/api/info` 探测，直接使用本地数据管理（修改保存在 WebView 的 localStorage）。
- **关键词点击修复**：
  - 军表单位弹层里的武器关键词原先直接把翻译后的文本当 `data-kw`，如 `专精`、`长程 (18")`、`LONG RANGE (18")`，与关键词字典键（`专家`、`远射程` 等）对不上，点击无反应。现在统一走 `SC.kwChip`/`SC.findKw`，并补充了别名（长射程/长程→远射程、专精→专家、爆发射击→连射、集火→集中火力）。
  - 弹层正文里的关键词高亮现在统一用 `SC.kwify`（已导出到 `window.SC.kwify`），技能描述里能点的关键词都能弹出释义。
  - 修正了武器“克制”列误用 `SC.zh(w.kw)` 的问题，改为读取 `w.srg`。
- **军表分享**（见下文“军表分享码”）：已保存军表的详情工具栏新增「分享军表」「打开分享的军表」两个按钮；分享弹层显示十六进制码并可一键复制，接收端粘贴代码即可在当前数据上还原并保存为新军表（重名也不覆盖）。
- **卡牌 hex 编号**：为每张单位卡、战术卡随机分配唯一十六进制编号，写进 `window.SC_CARD_TAGS`，同时保存在服务端 `data.store.json` 的 `tags.units/tactics` 中；`serve.py` 的新增/导入/重置逻辑都会保留并补齐编号。
- 新增截图：`screenshots/update3-home.png`、`update3-share.png`、`update3-keyword.png`、`update3-admin.png`、`update3-mobile-home.png`、`update3-preview.png`。
- 第三轮测试记录：`docs/update3-result.json`（桌面在线模式：刷新、数据管理、分享/打开分享、扩展接口、关键词点击均通过）、`docs/update3-kw-result.json`（关键词弹层单独验证）、`docs/update3-embed-result.json`（`file://` 模拟 APK 内嵌：总览按钮、离线数据管理 59 单位/59 战术、分享码、刷新重载均通过，无外部请求）。桌面端与移动端控制台均无异常。

### 扩展接口（给后续新功能留的口子）

页面现在把“数据 / 视图 / 功能 / 数据变更钩子”都暴露成稳定的挂载点，后续加新功能不必再改路由或数据层：

```js
// 1) 注册一个新页面（自动出现在顶部导航 + 生成 <section data-view>）
SC.ext.registerView({
  name: "my-tool",          // 路由：#/my-tool
  title: "我的工具",         // 导航文字
  html: "<div id='myToolRoot'></div>", // 可选；不传则自己往 section 里填
  init: function (section) { /* section = 新建的视图节点 */ }
});

// 2) 注册一个功能（供其他模块/扩展发现或调用）
SC.ext.registerFeature("my-feature", { /* 任意对象 */ });

// 3) 数据变化钩子（刷新/重新加载数据后触发；也可手动 emitData）
SC.ext.registerDataHook(function (data, reason) { /* ... */ });
SC.ext.emitData("manual");

// 4) 读取当前数据快照 / 顶层扩展数据 / 版本号 / 标签表
SC.data.get();        // {units, tactics}
SC.data.extra();      // 服务端数据里除 rev/updatedAt/units/tactics/tags 之外的顶层字段
SC.data.rev();        // 当前数据版本号
SC.data.tags();       // {units:{id:hex}, tactics:{id:hex}}
SC.data.snapshot();   // 完整快照（包含 tags 与顶层扩展字段）
// 5) 手动刷新源的覆盖（默认：在线 http 用 /api/data，APK/离线留空=重新加载本地数据）
SC.data.setRefreshUrl("https://your-middle-platform.example/api/data");
```

服务端 `data.store.json` 采用 `{rev, updatedAt, units, tactics, tags, ...}` 结构：`replace/import` 会保留未知的顶层字段（例如以后新增的 `keywords`、`rules`、`ext` 等），不会在一次导入或重置时被丢掉。`serve.py` 只对 `units/tactics` 做字段级 PATCH；新增顶层数据可复用 `POST /api/import`（完整快照）或在此基础上扩展接口。

### 军表分享码

规则：

- 每个单位/战术卡的编号是 **随机、稳定** 的十六进制数：先随机用 `01`–`FF`（两位，`00` 保留表示“无阵营”）；两位用完后自动使用三位 `100`–`FFF`。当前 118 张卡全部为两位且互不重复。
- 编号表会随数据一起保存（`data/store.json` 的 `tags`，HTML 内置一份 `SC_CARD_TAGS`；新增卡牌时服务端和客户端都会用同一规则补号）。同一条分享码只要双方编号表一致就能还原；如果对端缺少某张卡或该卡编号不同，会明确提示“分享码中的单位/战术卡在当前数据中不存在”。
- 分享码是大写十六进制 token（空格分隔）：
  - 魔数 `48 53 43 31`（`HSC1`）；
  - 军表名称长度（1 字节）+ 名称 UTF-8 字节；
  - 种族序号 1–3、规模序号 1–3；
  - 阵营战术卡编号（`00` 表示无）；
  - 单位数量、每个单位：`编号 规模(01小队/02大队) 数量 强化数 强化码...`；强化码 `wN → N+1`，`aN → 0x80+N+1`；
  - 战术卡数量、每张：`编号 数量`；
  - 末尾 2 字节 FNV-1a 校验。解析端会校验魔数、校验和、编号范围与当前数据中是否存在，并拒绝畸形/多余 token。

JS 接口：`SC.share.encodeArmy(state)`、`SC.share.decodeArmy(code)`、`SC.share.tagOf(kind, id)`、`SC.share.idByTag(kind, tag)`、`SC.share.ensureTagsForData(data)`。

## 联网实时更新（已实现）

本地 `serve.py` 提供了一整套轻量同步服务，桌面浏览器通过同一个地址访问时自动进入在线模式（启动探测 `GET /api/data`）。手机（UA 为手机/平板）和 APK/`file://` 内嵌环境不会建立实时连接，只保留手动刷新。

**工作流程**

1. 桌面页面打开时探测 `/api/data`；有回应则使用服务端数据，否则回退到内嵌数据 + 离线 localStorage 模式。手机和 APK 跳过这一步（APK 走 `appassets.local`，没有联网 API）。
2. 在「数据管理」登录后编辑单位/战术卡，保存时提交 `PATCH /api/units/<id>` 或 `PATCH /api/tactics/<id>`，并带上当前 `rev` 做乐观并发控制（版本冲突返回 HTTP 409 并提示刷新）。
3. 服务端把修改原子写入 `data/store.json`，把 `rev` 加 1，并通过 `GET /api/events`（Server-Sent Events）向所有在线页面广播新版本。
4. 桌面在线页面收到新版本后会提示“数据已更新，正在刷新…”，约 260ms 后刷新页面；刷新后写表器草稿、已保存军表都在 `localStorage` 中，因此不会丢。手机浏览器不会自动刷新，需要时点总览页「刷新数据」。
5. 桌面推送断开时还有兜底：每 12 秒轮询一次 `/api/info`，并在页面重新可见或网络恢复时立刻检查；状态胶囊显示“在线同步 · rev N”或“离线（未连接同步服务）”。手机不会轮询，状态提示为“在线数据 · 手动刷新”。

**接口一览**

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/info` | 当前 `rev`、是否存在数据等元信息（轮询兜底） |
| GET | `/api/data` | 当前完整数据（`{rev, updatedAt, units, tactics, tags, ...}`；未知顶层字段原样保留） |
| GET | `/api/events` | SSE 实时广播数据变更 |
| GET | `/api/export` | 导出完整数据 JSON（需登录） |
| POST | `/api/login` / `/api/logout` | 管理员登录 / 退出 |
| PATCH | `/api/units/<id>`、`/api/tactics/<id>` | 保存字段补丁（需登录，带 `rev` 乐观锁） |
| POST | `/api/reset` | 恢复初始种子数据（需登录） |
| POST | `/api/import` | 导入完整数据（需登录） |

**手机/多设备同步**

- 在服务器电脑上执行 `python serve.py --host 0.0.0.0`，手机浏览器打开 `http://<电脑IP>:8765`，可共享同一份数据；手机端按需求**不实时更新**，需要时在总览页点「刷新数据」（需系统防火墙放行端口，并先改管理员密码）。
- 数据保存在运行 `serve.py` 的那台机器上；关闭服务后手机/电脑仍可用各自缓存离线浏览，重新打开服务后继续同步。
- 现有 `serve.py` 是单机轻量实现，适合局域网/本机。要接到正式中台，只需让中台（或反向代理）按上表实现同样的 `/api/*` 契约，尤其保留 `rev` 递增与 `/api/events` 的 SSE 广播；页面代码无需改动。若中台使用其他协议（WebSocket、消息队列等），只需在 `modules/live-sync/live-sync.js` 里替换数据源/事件源；APK 想手动刷新远程数据时可在页面里调用 `SC.data.setRefreshUrl("https://.../api/data")`。

## 数据来源与比对

- 来源站点：<https://wh40kcodex.top/cards>（站点 `cards-data` 接口）
- 离线数据：APK 内 `assets/site/assets/js/data/cards.js` 的 `window.SC_CARDS`（桌面版同路径文件）
- 比对快照与报告：`docs/compare-report.md`、`docs/compare-report.json`
- 复现比对（需要 Node.js）：

```bat
node docs\compare.cjs
```

比对结果（2026-12-19）：

- 逐字段比较 **8669** 个字段。
- 数量一致：站点 59 单位 + 59 战术；离线 59 单位 + 59 战术；无缺失卡牌。
- 原始差异 **401** 处，全部是等价表示，归一化后 **真实内容差异 0**：
  - `linkedTo` 330 处：站点空字符串 `""` ↔ 离线占位符 `"-"`（技能 314 + 武器 16）。
  - `activation_zh` 71 处：站点留空时显示英文 activation；离线显式回退到英文 `ae`，页面显示一致。
- 未直接比较的派生字段：`ord`（站点全局排序 / 离线按种族分组）、`CardType`（由容器与 `isFactionCard` 推导）、武器中文关键词/目标/特性（离线只存英文 + 中文字典，界面即时翻译）。

## 在 HBuilderX 中打开 / 运行（HBuilder X 5.39 实测）

**可以打开和编辑：**

1. HBuilderX → 文件 → 导入 → 从本地目录导入，选择本目录（也可以直接 `HBuilderX.exe <本目录>`）。
2. HBuilderX 会把它识别为 **App（5+App）项目**，`manifest.json` 可用可视化编辑器打开，能看到应用名称「集结部队」、AppID、版本、图标、入口 `index.html` 等。
3. CLI 查询结果：`cli project list` 显示 `wh40kcodex-local(App)`。

**不能直接用“运行到浏览器”预览：**

- HBuilderX 5.39 菜单「运行 → 运行到浏览器 → Chrome」会提示：

  > 浏览器运行尚不支持此种类型文件

- CLI `launch web --project ... --pagePath index.html` 返回：

  > 项目 ... 不是 uni-app 项目，暂不支持

原因：本目录带 `manifest.json`，被识别为 5+App 项目；HBuilderX 的“运行到浏览器”只面向 uni-app / Web 类型项目。5+App 的运行目标是手机或模拟器，或者发行时打包 APK：

- 「运行 → 运行到手机或模拟器」需要已连接的 Android 设备/模拟器和调试基座（本机当前没有可用设备/模拟器，所以这条路径未做实机验证）。
- 「发行 → 原生App-云打包」可以打 APK，但需要登录 DCloud 账号并消耗云打包额度。
- 若只是要浏览器预览，请直接双击 `start.bat` 或把 `index.html` 拖进浏览器；**本地运行不需要 HBuilderX**。
- 如果确实希望在 HBuilderX 里用“运行到浏览器”调试，需要把站点改造成 uni-app 项目（或另建一个 uni-app/Web 项目来承载）；当前版本没有做这层包装，以免额外依赖和改变原站点行为。

## 原 APK 信息

- 包名：`com.sctmg.wiki`，应用名：集结部队，版本 1.0
- `minSdkVersion 21`，`targetSdkVersion 34`，主 Activity 是一个 WebView：`https://appassets.local/index.html`
- 入口文件：`assets/site/index.html`（原始版本为单文件离线站点，`window.SC_LOCAL_ONLY = true`）
- 原 APK 未申请 INTERNET 权限；v1.2.0 起的重打包版本已加入 `INTERNET` 权限，供「检查版本」从 GitHub/静态源下载模块和安装包，以及通过系统浏览器打开升级链接

## 隐私与离线说明

- 离线模式：站点数据与模块全部内嵌在本地文件（APK 为 `assets/site/`），规则页的插图也是内嵌的 base64 数据，不需要联网；数据管理中的修改只写入当前浏览器的 localStorage，不会上传。只有手动点击「检查版本」才会按需访问更新源，点击「同步模块」才会下载模块脚本。
- 在线同步模式（通过 `serve.py` 以 `http://` 访问时）：管理员保存的修改写入本机的 `data/store.json`，只在本机/局域网内传播，不会发送到公网；管理员口令与数据目录不会被静态文件服务暴露。
- 清除浏览器站点数据或点击「恢复初始」会回到初始数据；在线模式下「恢复初始」需要管理员登录。需要迁移修改时，在数据管理页使用「导出 JSON / 导入 JSON」。

## APK 构建

**当前状态（2026-12-21 第四轮）**

- 已签名安装包：Releases 中的 `wh40k-codex-v1.3.0.apk`（7,113,345 bytes，SHA-256 `98AAB4EED701534E5D320757A8D705181D2F0574E0F477E1098AB3427E010083`；包名 `com.sctmg.wiki.local2`，版本 1.3.0 / versionCode 4）。
- Android 壳源码位于仓库 `android/`；`assets/site/` 由 `wh40kcodex-local/` 的 `index.html`、`update.json`、`assets/`、`modules/` 同步而来（不提交，打包前复制；步骤见 `android/README.md`）。
- APK 壳沿用 `https://appassets.local` 拦截读取 `assets/site/`，支持模块子目录；已加入 `INTERNET` 权限，且 WebView 遇到外部 http(s) 链接会交给系统浏览器打开（用于「检查版本」的安装包下载与更新源访问）。
- APK 内不会连接 `serve.py`，也不会自动检查更新；模块更新通过总览页「检查版本」手动触发，下载的模块覆盖版本保存在 WebView IndexedDB 中，刷新页面生效。默认同源更新地址指向 APK 内嵌的 `update.json`（即保持内置版本），要联网更新需在弹层里填写 GitHub Raw 或静态目录地址。
- 注意：APK 内的更新源访问受 CORS 限制，请使用允许跨域的静态源（如 GitHub Raw / 支持 CORS 的中台）；`update.json` 中的 `apk.url` 指向可下载的 APK 地址。

**工具**

- apktool 2.11.1 重打包
- zipalign、apksigner（Android build-tools）；JDK 17+
