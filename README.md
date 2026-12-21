# 集结部队 · 战锤 40K 中文离线资料库

来自 [wh40kcodex.top](https://wh40kcodex.top/cards) 的单位卡、战术卡与规则数据，解包还原为可在本机运行的模块化 Web 资料库，并附带 Android（5+App WebView）壳工程。

## 预览

![写表器与移动端适配](wh40kcodex-local/screenshots/update4-builder.png)
![检查版本](wh40kcodex-local/screenshots/update4-check-version.png)

## 仓库结构

| 路径 | 说明 |
| --- | --- |
| `wh40kcodex-local/` | 站点主体与本地同步服务：`index.html` 壳、`assets/` 样式与数据、`modules/` 14 个功能模块、`serve.py`（静态服务 + 同步 API + SSE）、`data/seed.json`、`update.json` 更新清单 |
| `android/` | apktool 2.11.1 安卓壳工程（AndroidManifest、smali、res、original） |
| `wh40kcodex-local/docs/` | 数据比对报告、数据快照、各轮自动化测试结果 |
| `wh40kcodex-local/screenshots/` | 桌面与移动端实际运行截图 |

## 快速开始

需要 Python 3.10+（无需安装第三方依赖）。

```bat
cd wh40kcodex-local
copy config.example.json config.json
start.bat
```

默认打开 `http://127.0.0.1:8765/`。首次启动会由 `data/seed.json` 生成 `data/store.json`。也可以直接双击 `wh40kcodex-local/index.html` 离线运行（数据管理会退化为浏览器本地修改）。

- 数据管理默认口令：`sc-tmg-admin`（修改 `config.json` 或环境变量 `SC_ADMIN_PASSWORD`）
- 局域网访问：`python serve.py --host 0.0.0.0`
- 详细说明见 [`wh40kcodex-local/README.md`](wh40kcodex-local/README.md)

## 功能概览

- **单位数据**：118 张卡（59 单位卡 + 59 战术卡，其中 12 张阵营卡），支持种族/类型筛选、搜索、排序与详情
- **军队写表器**：三步「战前准备」→「集结部队」→「为艾尔而战」，带矿物/瓦斯/补给/槽位预算
- **核心规则**：13 章全文、目录与全文搜索（含插图）
- **我的军表**：保存、导出，按阶段查看技能；支持十六进制分享码交换军表
- **数据管理**：离线本地修改或经 `serve.py` 在线同步修改；关键词可点击查看规则释义
- **检查版本**：按模块下载功能更新；可从 GitHub Raw 等静态源读取 `update.json`，不自动检查、不强制升级
- **APK**：手动「检查版本」，更新包通过系统浏览器下载安装

## 从 GitHub 更新

在站点「总览 → 检查版本 → 更新源目录」填入下面地址（**是目录，保留末尾 `/`**），然后点击「重新检查」和「同步模块」：

```text
https://raw.githubusercontent.com/Tian-kin/wh40k-codex/main/wh40kcodex-local/
```

如果本机访问 `raw.githubusercontent.com` 失败（国内网络常见），改用 jsDelivr 镜像目录：

```text
https://cdn.jsdelivr.net/gh/Tian-kin/wh40k-codex@main/wh40kcodex-local/
```

`update.json` 中的 `apk.url` 指向本仓库 Releases 里的已签名安装包。

## Android 安装包

- 发布页：<https://github.com/Tian-kin/wh40k-codex/releases>
- 当前版本：v1.3.0，包名 `com.sctmg.wiki.local2`，versionCode 4
- 构建方式：把 `wh40kcodex-local/` 的 `index.html`、`update.json`、`assets/`、`modules/` 同步到 `android/assets/site/`，再用 apktool 打包并签名。详见 [`android/README.md`](android/README.md)。

## 数据来源与合规

卡牌与规则数据整理自 [wh40kcodex.top](https://wh40kcodex.top/cards)。本项目是非官方中文资料库，数据比对结果见 [`wh40kcodex-local/docs/compare-report.md`](wh40kcodex-local/docs/compare-report.md)。如相关权利人要求下架，请提交 Issue。
