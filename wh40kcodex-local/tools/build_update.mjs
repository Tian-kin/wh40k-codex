#!/usr/bin/env node
/*
 * 生成 update.json（更新清单）
 * 用法示例：
 *   node tools/build_update.mjs --version=1.3.1 --only=cards,builder --app-version=1.3.0
 *   node tools/build_update.mjs --version=1.3.1 --app-version=1.3.1 \
 *     --apk-url=https://github.com/你的账号/仓库/releases/download/v1.3.1/app.apk --apk-size=1234567
 *
 * 说明：
 * - --version        本次发布版本号（写入被更新的模块；配合 --only 可只升部分模块）
 * - --only          逗号分隔的模块 id；省略表示全部模块
 * - --app-version   应用外壳/安装包版本（用于「检查版本」里提示 APK 升级）
 * - --apk-url       安装包下载地址（可留空，之后手动把链接发给用户）
 * - --apk-size      安装包字节数（可选）
 * - --notes         版本说明（可选）
 * - --file-base     可选：把模块 file 字段写成绝对地址前缀 + 相对路径
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORDER = ["core", "army", "share", "rail", "home", "cards", "builder", "rules", "admin", "armies", "egg", "update", "router", "live-sync"];
const args = {};
for (const a of process.argv.slice(2)) {
  const m = /^--([^=]+)=(.*)$/.exec(a);
  if (m) args[m[1]] = m[2];
}
const manifestPath = path.join(ROOT, "update.json");
let manifest = { schema: 1, app: { version: "1.3.0" }, modules: [], apk: { version: "1.3.0", url: "", size: 0, notes: "" } };
if (fs.existsSync(manifestPath)) {
  try {
    const old = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (old && typeof old === "object") manifest = { ...manifest, ...old, app: { ...manifest.app, ...(old.app || {}) }, apk: { ...manifest.apk, ...(old.apk || {}) } };
  } catch (e) {
    console.error("现有 update.json 无法解析，将重新生成：" + e.message);
  }
}
const oldById = Object.fromEntries((manifest.modules || []).filter(m => m && m.id).map(m => [m.id, m]));
const nextVersion = args.version || (manifest.app && manifest.app.version) || "1.3.0";
const only = args.only ? args.only.split(",").map(s => s.trim()).filter(Boolean) : null;
const fileBase = String(args["file-base"] || "").replace(/\/+$/, "");

const modules = [];
for (const id of ORDER) {
  const rel = `modules/${id}/${id}.js`;
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    console.error("缺少模块文件，跳过：" + rel);
    continue;
  }
  const code = fs.readFileSync(abs);
  const old = oldById[id] || {};
  const version = only ? (only.includes(id) ? nextVersion : (old.version || nextVersion)) : nextVersion;
  const sha256 = crypto.createHash("sha256").update(code).digest("hex");
  modules.push({
    id,
    version,
    file: fileBase ? `${fileBase}/${rel}` : rel,
    sha256,
    note: (args.notes && (only ? only.includes(id) : true)) ? args.notes : (old.note || "")
  });
}
if (args["app-version"]) manifest.app = { ...manifest.app, version: args["app-version"] };
manifest.schema = 1;
manifest.modules = modules;
manifest.apk = {
  ...manifest.apk,
  version: args["apk-version"] || args["app-version"] || manifest.app.version,
  url: args["apk-url"] != null ? args["apk-url"] : (manifest.apk.url || ""),
  size: args["apk-size"] != null ? Number(args["apk-size"]) : (manifest.apk.size || 0),
  notes: args["apk-notes"] != null ? args["apk-notes"] : (args.notes && args["apk-version"] ? args.notes : (manifest.apk.notes || ""))
};
manifest.updatedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("已生成 " + manifestPath);
console.log("应用版本：" + manifest.app.version + "，模块数：" + modules.length + "，APK：" + (manifest.apk.url || "未提供链接"));
console.log("提示：把整个项目与 update.json 上传到同一目录（或把本文件内容连同模块文件放到更新源目录）。");
