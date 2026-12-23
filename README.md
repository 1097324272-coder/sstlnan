# sstlnan

一个个人影视 / 短剧播放器 Android App（内置网页应用 + WebView 壳）。

## 功能

- **首页**：剧集热播（TVMaze 公开接口）、动漫热门（AniList 公开接口）
- **搜索**：同时搜索 TVMaze 剧集、AniList 动漫、本机片源
- **详情**：海报、评分、类型、简介，可跳转官方页面
- **我的片源**：添加自己的合法视频链接（支持 `mp4` / `m3u8`），可绑定到某部剧集/动漫，也可独立使用
- **短剧**：全屏上下滑动的短剧播放流（使用你添加的短剧片源）
- **播放器**：内置 HTML5 播放器，支持 HLS（m3u8）与全屏播放
- **我的**：最近播放、收藏夹、导出/导入 JSON（包含片源、历史记录和收藏）、清除数据

## 免责声明

本应用不提供、不存储、不抓取任何影视资源。
影视元数据来自 TVMaze 与 AniList 的公开接口；所有片源均由用户自行添加，请确保拥有合法播放权。

## 技术结构

- Android 部分：`app/src/main/java/com/sstlnan/app/MainActivity.java`
  - 仅使用系统 API（无 AndroidX / 第三方依赖），minSdk 24，targetSdk 34
  - 通过 `https://appassets.androidplatform.net/` 拦截请求加载 `assets/www` 下的网页应用
  - 支持 HTML5 视频全屏、返回键处理、外部链接用系统浏览器打开
- 网页应用：`app/src/main/assets/www/`
  - `index.html` / `style.css` / `app.js`
  - `hls.min.js`（hls.js 1.5.17）
  - 数据（片源、历史记录、收藏）保存在本机 localStorage，不上传

## 构建

### GitHub Actions（推荐）

仓库已包含 `.github/workflows/build.yml`。推送到 `main` 或 `master` 分支后会自动：

1. 安装 JDK 17、Gradle 8.9
2. 执行 `gradle assembleDebug`
3. 上传 `sstlnan-debug-apk` artifact
4. 尝试创建 Release（需要仓库 Actions 有写入权限）

仓库 Settings → Actions → General → Workflow permissions 建议选择 **Read and write permissions**。

### 开发分支

`dev/**` 分支推送代码时也会触发 APK 构建，便于在合并到 `main` 前验证改动。

## 本地 Android Studio

用 Android Studio 打开本目录，等待 Gradle 同步完成后：

- 菜单 Build → Build App Bundle(s) / APK(s) → Build APK(s)
- 或命令行：`gradle assembleDebug`
- 输出：`app/build/outputs/apk/debug/app-debug.apk`

## 使用提示

- 在“我的”或首页“我的片源”里添加片源：标题、分类、视频地址（mp4 / m3u8）。
- 在剧集/动漫详情页可“添加我的片源”，把片源绑定到该条目。
- 分类选“短剧”的片源会出现在“短剧”页，支持上下滑动切换。
- 本机数据在卸载 App 后清除，建议在“我的 → 导出数据”备份 JSON。

## 免费正版专区

- 底部「免费」入口提供电影、电视剧、动漫、短剧、纪录片五类公开资源目录。
- 目录链接指向 Internet Archive、Wikimedia Commons、Blender Studio、NASA、央视网等官方或开放媒体资源入口。
- 目录只提供发现与跳转，不代表每项内容均免费、可下载或允许第三方 APP 播放。
- 使用前必须查看具体作品/文件页面的版权状态、许可条件、署名要求及地区限制。
- 只有明确允许外部播放或再利用的媒体文件，才可作为本机片源添加；不绕过 DRM、会员或访问限制。

