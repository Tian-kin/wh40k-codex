# 集结部队 Android 壳（apktool 工程）

这是 `wh40kcodex-local` 站点的安卓 WebView 壳，使用 apktool 2.11.1 解码/重打包，包名 `com.sctmg.wiki.local2`，版本 1.3.0（versionCode 4），minSdk 21 / targetSdk 34。

- `smali/com/sctmg/wiki/MainActivity.smali`：WebView 入口，加载 `https://appassets.local/index.html`，由 `shouldInterceptRequest` 从 `assets/site/` 读取本地文件；外部 http(s) 链接交给系统浏览器打开（供「检查版本」下载 APK）
- `AndroidManifest.xml`：已包含 `INTERNET` 权限
- `apktool.yml`：版本号、包名等重打包参数

## 由于体积原因不提交的目录

`assets/site/` 是站点代码的副本，不随仓库提交。打包前先同步：

```powershell
$root = Split-Path -Parent $PSScriptRoot
$dst  = Join-Path $root 'android\assets\site'
Remove-Item $dst -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $dst -Force | Out-Null
Copy-Item (Join-Path $root 'wh40kcodex-local\index.html') $dst
Copy-Item (Join-Path $root 'wh40kcodex-local\update.json') $dst
Copy-Item (Join-Path $root 'wh40kcodex-local\assets') $dst -Recurse
Copy-Item (Join-Path $root 'wh40kcodex-local\modules') $dst -Recurse
```

## 打包与签名

需要 apktool 2.11.1（或更新）、JDK 17+、Android build-tools 中的 `zipalign` / `apksigner`。

```powershell
cd android
apktool b . -o ..\..\wh40kcodex-local-v130-unsigned.apk
zipalign -p -f 4 ..\..\wh40kcodex-local-v130-unsigned.apk ..\..\wh40kcodex-local-v130-aligned.apk
apksigner sign --ks "$env:USERPROFILE\wh40k-sign.jks" --out ..\..\集结部队-v1.3.0.apk ..\..\wh40kcodex-local-v130-aligned.apk
apksigner verify --print-certs ..\..\集结部队-v1.3.0.apk
```

> 后续升级必须复用同一把签名密钥；首次签名时 keytool 会创建密钥并要求输入密码。

打包完成后可用 `apktool` 或 `aapt dump badging` 核对版本、权限与 `assets/site/index.html` 内容。

