<div align="center">

<img src="docs/icon.png" width="96" alt="Reyin 图标">

# Reyin · 照片印框

**由 AI（DeepSeek）克隆开发的 Android 离线照片印框工具**

功能与品牌 Logo 素材基于开源项目 [ggchivalrous/yiyin（壹印）](https://github.com/ggchivalrous/yiyin)（GPL-3.0）

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Android](https://img.shields.io/badge/Android-8%2B-3DDC84.svg)](#下载与安装)
[![Version](https://img.shields.io/badge/version-1.0.4-b45309.svg)](https://github.com/513808/Reyin/releases)
[![AI cloned](https://img.shields.io/badge/AI--cloned-DeepSeek-6f42c1.svg)](#ai-声明与来源)

</div>

> **AI 声明与来源**
>
> 本项目由 **AI（DeepSeek）** 在用户指导下**克隆开发**：功能、版式规则和品牌 Logo 素材参考开源桌面软件 **壹印**（[ggchivalrous/yiyin](https://github.com/ggchivalrous/yiyin)，GPL-3.0）；Android 端的 Java 壳、网页界面和 Canvas 渲染引擎由 AI 重新编写。
>
> 它**不是**原项目的官方 Android 版，与原项目作者无关。请支持原项目：<https://github.com/ggchivalrous/yiyin>

Reyin 是一个完全离线的安卓照片印框工具：选择照片 → 自动读取 EXIF 相机参数 → 实时预览版式 → 批量保存到相册。适合给相机照片、CCD 照片加上带相机 Logo、参数和签名信息的边框。无广告、无网络权限、不需要账号。

## 效果

<p align="center">
  <img src="docs/screenshots/01-home.png" width="195" alt="首页">
  <img src="docs/screenshots/02-editor.png" width="195" alt="版式与删除照片按钮">
  <img src="docs/screenshots/03-content.png" width="195" alt="文字内容">
</p>

<p align="center">
  <img src="docs/screenshots/04-info.png" width="195" alt="照片信息（全部照片 / 仅当前照片）">
  <img src="docs/screenshots/05-border.png" width="195" alt="边框大小">
  <img src="docs/screenshots/06-output.png" width="195" alt="输出">
</p>

<p align="center">
  <img src="docs/screenshots/07-delete.png" width="195" alt="选择要删除的照片（多选，二次确认）">
</p>

<p align="center">
  <img src="docs/demo-dog.jpg" width="400" alt="示例原图：Nikon D60 拍摄的狗">
  <img src="docs/screenshots/sample-output.jpg" width="400" alt="Reyin 生成效果">
</p>
<p align="center"><sub>示例原图：<code>DSC_0257.JPG</code>（Nikon D60，由项目作者提供） → Reyin 生成效果</sub></p>

## 下载与安装

- 最新版 APK：[Releases · Reyin](https://github.com/513808/Reyin/releases/latest)
- 文件：`Reyin-v1.0.4.apk`（约 145 KB）
- 包名：`com.dsh.reyin` ｜ 最低 Android 8（minSdk 26）｜ targetSdk 34
- 权限：Android 10+ 不申请任何权限，没有网络权限，也没有存储权限（选图走系统文件选择器，保存走 MediaStore）；Android 8/9 没有网络权限，首次保存时申请一次「存储」权限用来写入 `Pictures/Reyin`
- 输出目录：相册 `Pictures/Reyin`，不会改动原图

安装步骤：下载 APK → 在手机「文件」里点开 → 如系统提示，允许安装未知来源应用 → 安装并打开。

> 安装包是自签名 APK，不在任何应用商店上架。**v1.0.3 起使用新的本地签名钥，与 v1.0.2 及更早版本不兼容**：如果手机上装过 v1.0.2 或更早版本，请先卸载旧版再安装 v1.0.4（或 v1.0.3）。**v1.0.4 与 v1.0.3 使用同一把签名钥，可以直接覆盖升级。** 卸载不会删除相册里的原图或已经保存的印框照片，但会清空 App 内设置。之后同一把签名钥构建的版本才能互相覆盖；自行从源码构建会生成另一把本地签名钥，同样需要先卸载再安装。

## 主要功能

- **批量选图与设置**：一次选多张，按顺序读取 EXIF 并逐张生成；版式、文字、输出和照片信息的批量修改会立即作用于当前所有照片，照片信息里单张的单独设置优先。
- **EXIF 读取**：品牌、型号、镜头、焦距、等效焦距、光圈、快门、ISO、拍摄日期、曝光档位、曝光补偿、测光模式、白平衡。读不到的字段会自动留空，不会出现 `f/0`、`0mm` 之类的残缺参数。
- **版式调整**：模糊背景 / 纯色背景、模糊强度、背景压暗、背景比例（1:1、4:3、3:4、3:2、2:3、16:9、9:16）、边框大小（仅「自动」背景比例，0–200%，默认 100%）、主图宽度占比、上下最小边距、文字间距、圆角、阴影、横屏输出。
  - 边框大小只缩放画面四周的外留白，不改变照片、文字及其间距；调小会收紧画布，调大会放大画布。固定背景比例时滑块自动隐藏。
- **文字内容**：不再使用 `{Make}`、`{ISO}` 这类占位符，改成清晰的中文内容块：
  - 品牌 · 型号 / 拍摄参数 / 镜头 / 拍摄日期 / 个性签名 / 自定义文字
  - 每块下方实时显示当前照片的实际效果；可开关、上下排序、删除、调字号（相对画面高度的百分比）、粗体 / 斜体、颜色。
  - 点虚线按钮添加内容；填写「个性签名」时自动加上签名块。「经典 / 极简 / 参数控」是一键排版预设。
- **照片信息**：集中管理品牌、型号、镜头、焦距、等效焦距、光圈、快门、ISO 和拍摄日期；留空的字段自动使用各照片自己的 EXIF。
  - 顶部可切换「全部照片」（默认）和「仅当前照片」。全局值会作用于当前这一批的每张照片，单张设置优先；单张时可一键「用当前照片的信息应用到全部（N 张）」。
  - 全局值只对本次打开有效，清空照片或重开 App 后会重置；不会写入相册原图。
  - 老相机、CCD 相机或没有 EXIF 的照片：在「照片信息」里点选相机品牌即可套用 Logo，也可以手动填写或覆盖各字段。
- **全局信息操作更利落**：连续填写照片信息时合并预览重绘，不再每次输入都重写范围提示；切换范围不改变当前照片的有效信息。有单张覆盖时，范围提示和「应用 / 清空」反馈会显示剩余单张覆盖数量；规则不变：全局值只对本次打开有效，单张覆盖优先。
- **相机品牌 Logo**：内置 11 个海外相机品牌（白 / 黑两套 SVG，随背景自动配色）：佳能 Canon、尼康 Nikon、索尼 Sony、松下 Panasonic（显示 LUMIX）、奥林巴斯 Olympus、富士 Fujifilm、徕卡 Leica、哈苏 Hasselblad、宾得 Pentax、理光 Ricoh、适马 Sigma。
  - 支持常见别名：LUMIX → 松下，OM Digital Solutions / OM System → 奥林巴斯；没有厂商信息时按系列名识别：佳能 EOS / PowerShot / IXUS / IXY / ELPH / Kiss，尼康 COOLPIX / Nikon 1 / D 系列 / DF / Z 系列，松下 DMC / DC 及 FZ / LX / TZ / ZS / FS / FP / FH / FT / SZ / LZ / LS / GX / GH / GF / GM，奥林巴斯 Camedia / Stylus / Tough / OM-D / PEN / mju / μ、E- / XZ / TG / SZ / FE / SP / C- 等。
  - 其它品牌也有对应识别：索尼 DSC / ILCE / NEX / SLT / Alpha，富士 FinePix / GFX / X 系列 / X100 / X70 / X80 / XQ，宾得 K / 645 / Q / *ist，理光 GR / GXR / Theta，适马 DP / SD / fp，徕卡 D / V / C-LUX / Digilux / M 系列 / Q2 / Q3，哈苏 X1D / X2D / 907X / HxD / Lunar / Stellar。
  - 用了品牌 Logo 时，会自动去掉型号里重复的品牌词（`NIKON D60` → Logo + `D60`）。
- **删除照片**：照片条上方有独立的「删除照片」按钮，点开后进入多选列表，二次确认后才移除。只从当前编辑列表移除，不会删除相册原图；缩略图上不再有 `×` 按钮。
- **输出**：长边 4096 / 3072 / 2048 / 原始尺寸；JPG（质量 60–100）/ PNG。选择「原始尺寸」时按完整尺寸输出，不再在 4800 万像素时自动缩小；超过约 1 亿像素仍会提示内存风险并拦截，避免手机内存不足。
- **不完整的文字自动处理**：单行超宽时自动缩小字号，保证完整显示；整行没有有效信息时自动隐藏。
- **保存**：逐张生成并通过 JS 桥分块写入相册 `Pictures/Reyin`。Android 10+ 无需存储权限；Android 8/9 在首次保存前申请存储权限，拒绝时不会写入。版式、文字和输出设置自动保存；照片只存在内存里，不保存副本。

### 1.0.4 的更新

- 最低版本从 Android 10 降到 Android 8（minSdk 26）；Android 8/9 首次保存前申请存储权限，Android 10+ 仍然不申请存储权限、没有网络权限。
- 「原始尺寸」不再在 4800 万像素时自动缩小，也不再有「已限缩」提示；保留约 1 亿像素的硬上限保护，超过时会拦截并提示把尺寸调小。
- 优化「照片信息」连续输入、范围切换和实时预览：输入时合并重绘、不反复重写范围提示；应用 / 清空与范围提示会显示剩余单张覆盖数量。全局值仅本次打开有效、单张覆盖优先的规则不变。
- 兼容 Android 8 自带的旧 WebView：补上 `Object.fromEntries` 回退，并移除 EXIF 库中仅 Node 使用的动态 `import` 写法。
- v1.0.4 沿用 v1.0.3 的签名钥，可直接覆盖升级；v1.0.2 及更早仍需先卸载。

### 1.0.3 的更新

- 删除照片改为独立按钮：多选 + 二次确认，移除缩略图上的 `×`。
- 照片信息集中到「照片信息」页签，支持「全部照片 / 仅当前照片」，单张覆盖优先。
- 「版式」里新增边框大小滑块（仅自动背景比例）；去掉顶部的批量说明条，界面更简洁。
- 扩展奥林巴斯、松下、尼康卡片机及冷门机型的系列识别。
- 1.0.2 的界面改进继续保留：深墨渐变应用图标、吸顶页签、长文件名换行、紧凑的文字按钮和内容块实时预览。

## 从源码构建

不需要 Gradle，直接使用 Android SDK 工具手工打包：

```bash
# 依赖：JDK 17+、Android SDK platform 34 + build-tools 34.0.0（ANDROID_HOME 可指定）、
#       Node.js 18+、zip、unzip；系统没有 aapt2 / zipalign / apksigner 时会使用 SDK 自带版本。
#       重新生成图标需要 Python 3 + Pillow。

export ANDROID_HOME=/path/to/android-sdk
node tools/build_assets.mjs      # 把 CSS/JS/Logo 内联成 android/assets/index.html
python3 tools/make_icon.py       # 可选：重新生成图标（加 --preview 输出预览图）
bash tools/build.sh              # aapt2 → javac → d8 → zip → zipalign → apksigner
```

产物在 `dist/Reyin-v1.0.4.apk`。

签名可用环境变量指定：

```bash
export REYIN_KEYSTORE=/path/to/your.jks
export REYIN_KEY_ALIAS=reyin
export REYIN_KEY_PASS=your-password
export REYIN_VERSION=1.0.4
```

不设置 `REYIN_KEYSTORE` 时，脚本会生成一个仅供本地测试的 `dist/reyin-local.jks`（口令为本地默认值），**不要用它发布正式版本**。

> Linux arm64 主机：Google 官方 SDK 的 aapt2 / zipalign 是 x86_64 二进制，脚本会优先使用系统自带的 arm64 版本（`apt install aapt2 zipalign apksigner`）。

## 项目结构

```
web/                页面源码
  index.html        界面结构
  style.css         样式
  app.js            Canvas 印框引擎、EXIF 处理、UI 逻辑
  vendor/           exifr 7.1.3（MIT）及许可
  logos/            品牌 Logo SVG（来自壹印仓库，GPL-3.0）及许可
android/            Android 工程
  AndroidManifest.xml
  src/.../MainActivity.java   WebView 壳、文件选择器、MediaStore 分块保存桥
  res/              mipmap 图标、自适应图标、主题
  assets/           构建时生成的内联页面（不提交）
tools/              构建与图标脚本
docs/               README 使用的截图、图标与示例照片
```

## 已知限制

- 最低 Android 8（minSdk 26）；Android 8/9 首次保存需要存储权限。Android 8 自带的旧 WebView 可能缺少 flex `gap` 等较新的 CSS 特性，界面间距会偏紧；本项目未在 Android 8/9 真机上验证。
- HEIC 等浏览器无法解码的格式会提示失败，建议使用 JPG / PNG。
- 「原始尺寸」按完整尺寸输出，不再在 4800 万像素时自动缩小；超过约 1 亿像素会报错拦截。输出长边可能因取整少 1 像素。
- 自签名 APK；v1.0.3 起使用新的签名钥，v1.0.4 与 v1.0.3 同钥可覆盖升级，但与 v1.0.2 及更早版本不兼容。之后要用同一把签名钥构建才能互相覆盖；如果要和朋友保持可覆盖升级，也需要继续用同一把签名钥。
- 照片信息里的「全部照片」值只在本次运行有效：清空照片或重开 App 后会重置；版式、文字和输出设置会自动保存。
- 本项目由 AI 生成代码，虽经过本地测试（无头浏览器渲染、导出与 APK 校验），但未在所有机型上验证；使用前请自行备份原图。
- 只处理照片，不处理 RAW 格式；不包含修图、裁剪功能。

## 许可、署名与商标

- 本项目以 **GNU General Public License v3.0** 发布，见 [LICENSE](LICENSE)。可选择任何更高版本（GPL-3.0-or-later）。
- **原项目**：壹印 / yiyin，作者 ggchivalrous，GPL-3.0，<https://github.com/ggchivalrous/yiyin>。本仓库是其功能的 Android 克隆实现，并延续 GPL-3.0。
- **AI 声明**：代码与文档由 AI（DeepSeek）在用户指导下生成 / 改写；界面、页脚与本文档均注明了 AI 克隆来源。
- **Logo 素材**：`web/logos/*.svg` 来自壹印仓库的 `web/public/logo/`，依 GPL-3.0 使用，许可文本见 `web/logos/LICENSE-yiyin.txt`。
- **EXIF 解析**：exifr 7.1.3，MIT 许可，见 `web/vendor/EXIFR-LICENSE.txt`。
- 品牌名称与 Logo 是其各自所有者的商标；这里仅用于标识 EXIF 中的相机品牌，与本项目没有关联或背书关系。
- 完整第三方声明见 [NOTICE](NOTICE)。

## English

**Reyin** is an offline Android photo-frame / watermark app: pick photos, read EXIF, preview live, and batch-save frames with camera-brand logos, camera settings and a signature to the gallery.

> **AI-cloned disclosure**: This project was cloned and rewritten by AI (DeepSeek) under user direction, based on the open-source desktop app [yiyin](https://github.com/ggchivalrous/yiyin) by ggchivalrous (GPL-3.0). It is an independent Android implementation, not an official Android port, and is not affiliated with or endorsed by the original author. Brand logo SVGs come from the original repository. Licensed under GPL-3.0.

Features: batch processing, EXIF parsing, blurred/solid backgrounds, adjustable margins/rounded corners/shadows, editable text content blocks (camera+model, exposure settings, lens, date, signature, custom text), 11 built-in camera-brand logos, manual metadata override, output caps (long edge 4096/3072/2048/original; original is no longer auto-shrunk at 48 MP and a hard error guard remains around 100 MP), JPG/PNG, saves to `Pictures/Reyin`; Android 10+ needs no storage permission, Android 8/9 asks for storage permission before the first save, and no network permission is requested.

In 1.0.4: the minimum Android version is lowered to 8 (minSdk 26). Metadata entry, scope switching and live preview are lighter: previews are coalesced, the scope hint is only rewritten when needed, and apply / clear feedback plus the hint show how many per-photo overrides remain. The rule is unchanged: global values last for the current session only and per-photo overrides take precedence. Original-size output no longer auto-shrinks at 48 MP; a hard error guard remains around 100 MP. Old-WebView compatibility includes an `Object.fromEntries` fallback and removal of a Node-only dynamic import from the bundled EXIF library.

In 1.0.3: batch metadata with "all photos / current photo only" scope (global batch values last for the current session only; per-photo values take precedence), a dedicated multi-select "Delete photos" button with a second confirmation (removes entries from the edit list only, never gallery originals), an adjustable frame-border size for the automatic aspect-ratio mode, and extended model-series recognition for Olympus, Panasonic, Nikon compact and other camera lines. The top batch hint bar is gone.

> **Signing note**: v1.0.3 introduced a new local signing key and cannot be installed as an upgrade over v1.0.2 or earlier. v1.0.4 shares the v1.0.3 key and can upgrade directly from v1.0.3. For v1.0.2 or earlier, uninstall the old version first; gallery photos and saved frames are not affected, but app settings will be cleared.

Read the Chinese sections above for installation, build steps and limitations.
