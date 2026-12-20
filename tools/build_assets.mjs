import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'web');
const logoDir = path.join(webDir, 'logos');
const outDir = path.join(root, 'android', 'assets');

/* 1. 由 SVG 生成 logos.js（base64 data URI） */
const svgFiles = fs.readdirSync(logoDir).filter(f => /^[a-z0-9]+-[wb]\.svg$/i.test(f));
const logos = {};
for (const f of svgFiles) {
  const m = f.match(/^([a-z0-9]+)-([wb])\.svg$/i);
  if (!m) continue;
  const key = m[1].toLowerCase();
  const variant = m[2].toLowerCase();
  const b64 = fs.readFileSync(path.join(logoDir, f)).toString('base64');
  if (!logos[key]) logos[key] = {};
  logos[key][variant] = 'data:image/svg+xml;base64,' + b64;
}
const logosJs = 'window.REYIN_LOGOS = ' + JSON.stringify(logos) + ';\n';
fs.writeFileSync(path.join(webDir, 'logos.js'), logosJs);
console.log('[assets] logos.js ->', Object.keys(logos).length, 'brands');

/* 2. 内联为单文件 index.html，供 APK assets 使用 */
let html = fs.readFileSync(path.join(webDir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(webDir, 'style.css'), 'utf8');
const exifr = fs.readFileSync(path.join(webDir, 'vendor', 'exifr.umd.js'), 'utf8');
const app = fs.readFileSync(path.join(webDir, 'app.js'), 'utf8');

function safeScript(s) {
  return s.replace(/<\/script/gi, '<\\/script');
}
function inlineCss(s) {
  return '<style>\n' + s.replace(/<\/style/gi, '<\\/style') + '\n</style>';
}
function inlineJs(s) {
  return '<script>\n' + safeScript(s) + '\n</script>';
}

html = html.replace(/<link\s+rel="stylesheet"\s+href="style\.css"\s*\/?>/i, () => inlineCss(css));
html = html.replace(/<script\s+src="vendor\/exifr\.umd\.js"\s*><\/script>/i, () => inlineJs(exifr));
html = html.replace(/<script\s+src="logos\.js"\s*><\/script>/i, () => inlineJs(logosJs));
html = html.replace(/<script\s+src="app\.js"\s*><\/script>/i, () => inlineJs(app));

if (/(src|href)="(style\.css|app\.js|logos\.js|vendor\/exifr\.umd\.js)"/.test(html)) {
  console.warn('[assets] 警告：仍有未内联的外部引用');
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log('[assets] android/assets/index.html ->', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
if (!fs.existsSync(path.join(webDir, 'logos.js'))) throw new Error('logos.js 生成失败');
