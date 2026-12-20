/* Reyin 1.0.2 — 离线照片印框 */
(function () {
  'use strict';

  var VERSION = '1.0.2';
  var STORAGE_KEY = 'reyin.options.v1';
  var PREVIEW_MAX = 1200;
  // 「原始尺寸」超过该像素数时会自动等比缩小，避免 WebView 内存不足
  var ORIGINAL_PIXEL_LIMIT = 48000000;
  var HARD_PIXEL_LIMIT = 100000000;
  var CHUNK_SIZE = 384 * 1024;
  var BRAND_KEYS = ['hasselblad', 'fujifilm', 'panasonic', 'olympus', 'pentax', 'nikon', 'canon', 'leica', 'ricoh', 'sigma', 'sony'];

  // 文字内容块：界面只展示中文名称和实际效果，不暴露任何占位符语法
  var LINE_TYPES = {
    camera: { label: '品牌 · 型号', add: '＋ 品牌 · 型号', empty: '未读取到品牌和型号', template: '{Make} {Model}' },
    params: { label: '拍摄参数', add: '＋ 拍摄参数', empty: '未读取到拍摄参数', template: '{FocalLengthIn35mmFormat}mm f/{FNumber} {ExposureTime}s ISO{ISO}' },
    lens: { label: '镜头', add: '＋ 镜头', empty: '未读取到镜头型号', template: '{LensModel}' },
    date: { label: '拍摄日期', add: '＋ 日期', empty: '未读取到拍摄日期', template: '{DateTimeOriginal}' },
    signature: { label: '个性签名', add: '＋ 签名', empty: '还没有填写签名', template: '{PersonalSign}' },
    text: { label: '自定义文字', add: '＋ 自定义文字', empty: '', template: '' }
  };
  var LINE_TYPE_ORDER = ['camera', 'params', 'lens', 'date', 'signature', 'text'];
  var BRANDS = [
    { key: 'canon', name: 'Canon', label: '佳能' },
    { key: 'nikon', name: 'Nikon', label: '尼康' },
    { key: 'sony', name: 'Sony', label: '索尼' },
    { key: 'panasonic', name: 'Panasonic', label: '松下' },
    { key: 'olympus', name: 'Olympus', label: '奥林巴斯' },
    { key: 'fujifilm', name: 'Fujifilm', label: '富士' },
    { key: 'leica', name: 'Leica', label: '徕卡' },
    { key: 'hasselblad', name: 'Hasselblad', label: '哈苏' },
    { key: 'pentax', name: 'Pentax', label: '宾得' },
    { key: 'ricoh', name: 'Ricoh', label: '理光' },
    { key: 'sigma', name: 'Sigma', label: '适马' }
  ];

  var EXPOSURE_PROGRAM = {
    '1': '手动', 'manual': '手动', 'manualdirectexposure': '手动',
    '2': '程序自动', 'normalprogram': '程序自动', 'program': '程序自动',
    '3': '光圈优先', 'aperturepriority': '光圈优先',
    '4': '快门优先', 'shutterpriority': '快门优先',
    '5': '创意', 'creativeprogram': '创意',
    '6': '运动', 'actionprogram': '运动',
    '7': '人像', 'portraitmode': '人像',
    '8': '风景', 'landscapemode': '风景'
  };
  var METERING_MODE = {
    '0': '未知', 'unknown': '未知', '1': '平均测光', 'average': '平均测光',
    '2': '中央重点测光', 'centerweightedaverage': '中央重点测光',
    '3': '点测光', 'spot': '点测光', 'spotlight': '点测光',
    '4': '多点测光', 'multispot': '多点测光',
    '5': '评价测光', 'pattern': '评价测光',
    '6': '局部测光', 'partial': '局部测光'
  };
  var WHITE_BALANCE = { '0': '自动', 'auto': '自动', '1': '手动', 'manual': '手动' };

  var PRESETS = {
    classic: [
      { type: 'camera', size: 3, bold: true, italic: false },
      { type: 'params', size: 2.2, bold: true, italic: false }
    ],
    minimal: [
      { type: 'camera', size: 3, bold: true, italic: false }
    ],
    full: [
      { type: 'camera', size: 3, bold: true, italic: false },
      { type: 'lens', size: 2.2, bold: false, italic: false },
      { type: 'params', size: 2.2, bold: true, italic: false }
    ]
  };

  /* ================= 工具函数 ================= */
  function $(sel) { return document.querySelector(sel); }
  function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function trimStr(v) { return v == null ? '' : String(v).trim(); }

  function fmtNumber(v, digits) {
    if (v === null || v === undefined || v === '') return '';
    var n = Number(v);
    if (!isFinite(n)) return String(v).trim();
    var s;
    if (digits === 0) { s = String(Math.round(n)); return s; }
    if (typeof digits === 'number') s = n.toFixed(digits); else s = String(n);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }

  function fmtExposure(v) {
    if (v === null || v === undefined || v === '') return '';
    var n = Number(v);
    if (!isFinite(n)) return String(v).trim();
    if (n <= 0) return '';
    if (n < 1) return '1/' + Math.round(1 / n);
    return fmtNumber(n, 1);
  }

  function positiveIntStr(v) {
    if (v === null || v === undefined || v === '') return '';
    var n = Number(v);
    if (isFinite(n)) return n > 0 ? String(Math.round(n)) : '';
    return String(v).trim();
  }

  function positiveNumStr(v, digits) {
    if (v === null || v === undefined || v === '') return '';
    var n = Number(v);
    if (isFinite(n)) return n > 0 ? fmtNumber(n, digits) : '';
    return String(v).trim();
  }

  function fmtDateTime(v) {
    if (v === null || v === undefined || v === '') return '';
    if (v instanceof Date && !isNaN(v.getTime())) {
      var p = function (n) { return n < 10 ? '0' + n : '' + n; };
      return v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate());
    }
    var s = String(v).trim();
    var m = s.match(/^(\d{4})[:\-.\/](\d{1,2})[:\-.\/](\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    return s;
  }

  function enumLabel(v, table) {
    if (v === null || v === undefined || v === '') return '';
    var norm = String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (Object.prototype.hasOwnProperty.call(table, norm)) return table[norm];
    var num = Number(v);
    if (isFinite(num) && Object.prototype.hasOwnProperty.call(table, String(num))) return table[String(num)];
    return String(v).trim();
  }

  function normalizeExif(x) {
    x = x || {};
    var f = {};
    f.Make = trimStr(x.Make);
    f.Model = trimStr(x.Model);
    f.LensMake = trimStr(x.LensMake);
    f.LensModel = trimStr(x.LensModel);
    f.FocalLength = positiveIntStr(x.FocalLength);
    f.FocalLengthIn35mmFormat = positiveIntStr(x.FocalLengthIn35mmFormat);
    f.FNumber = positiveNumStr(x.FNumber, 1);
    f.ExposureTime = fmtExposure(x.ExposureTime);
    f.ISO = positiveIntStr(x.ISO);
    f.DateTimeOriginal = fmtDateTime(x.DateTimeOriginal);
    f.ExposureProgram = enumLabel(x.ExposureProgram, EXPOSURE_PROGRAM);
    if (x.ExposureCompensation != null && x.ExposureCompensation !== '' && isFinite(Number(x.ExposureCompensation))) {
      var ev = Number(x.ExposureCompensation);
      f.ExposureCompensation = (ev > 0 ? '+' : '') + fmtNumber(ev, 1) + 'EV';
    } else {
      f.ExposureCompensation = trimStr(x.ExposureCompensation);
    }
    f.MeteringMode = enumLabel(x.MeteringMode, METERING_MODE);
    f.WhiteBalance = enumLabel(x.WhiteBalance, WHITE_BALANCE);
    return f;
  }

  function dimsFromExif(x) {
    x = x || {};
    var w = Number(x.ImageWidth || x.ExifImageWidth || x.PixelXDimension || 0);
    var h = Number(x.ImageHeight || x.ExifImageHeight || x.PixelYDimension || 0);
    if (!w || !h) return null;
    var orient = Number(x.Orientation) || 1;
    if (orient >= 5 && orient <= 8) { var t = w; w = h; h = t; }
    return { w: w, h: h };
  }

  /* ================= 颜色 / Logo ================= */
  function hexToRgb(hex) {
    var m = String(hex || '').match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    var s = m[1];
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }
  function normalizeHexColor(hex) {
    var m = String(hex || '').match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return '';
    var s = m[1];
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return '#' + s.toLowerCase();
  }
  function isLightColor(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return true;
    return (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.56;
  }

  var logos = new Map();

  function preloadLogos() {
    var src = window.REYIN_LOGOS || {};
    var jobs = [];
    Object.keys(src).forEach(function (key) {
      ['w', 'b'].forEach(function (v) {
        var uri = src[key] && src[key][v];
        if (!uri) return;
        jobs.push(new Promise(function (resolve) {
          var img = new Image();
          img.onload = function () { logos.set(key + ':' + v, img); resolve(); };
          img.onerror = function () { resolve(); };
          img.src = uri;
        }));
      });
    });
    return Promise.all(jobs);
  }

  function matchBrandText(text) {
    var raw = String(text || '');
    // 中文品牌名也能识别（手动填写或部分相机 EXIF）
    var CN_BRANDS = [
      ['佳能', 'canon'], ['尼康', 'nikon'], ['索尼', 'sony'], ['松下', 'panasonic'],
      ['奥林巴斯', 'olympus'], ['富士', 'fujifilm'], ['徕卡', 'leica'], ['哈苏', 'hasselblad'],
      ['宾得', 'pentax'], ['理光', 'ricoh'], ['适马', 'sigma']
    ];
    for (var c = 0; c < CN_BRANDS.length; c++) {
      if (raw.indexOf(CN_BRANDS[c][0]) >= 0) return CN_BRANDS[c][1];
    }
    var lc = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!lc) return null;
    // 常见别名：LUMIX → 松下；OM Digital / OM System → 奥林巴斯
    if (lc.indexOf('lumix') >= 0) return 'panasonic';
    if (lc.indexOf('omdigital') >= 0 || lc.indexOf('omsystem') >= 0) return 'olympus';
    for (var i = 0; i < BRAND_KEYS.length; i++) {
      if (lc.indexOf(BRAND_KEYS[i]) >= 0) return BRAND_KEYS[i];
    }
    // 没有厂商信息时，用常见的系列名兜底（微单 / 单反 / CCD 卡片机都适用）
    if (lc.indexOf('eos') >= 0 || lc.indexOf('powershot') >= 0 || lc.indexOf('ixus') >= 0) return 'canon';
    if (lc.indexOf('coolpix') >= 0) return 'nikon';
    if (lc.indexOf('ilce') >= 0) return 'sony';
    if (lc.indexOf('finepix') >= 0) return 'fujifilm';
    return null;
  }

  function logoKeyForMake(make, model) {
    var byMake = matchBrandText(make);
    if (byMake) return byMake;
    // 只有厂商缺失时才用型号系列兜底，避免手机/其他厂商照片误套相机品牌
    if (!trimStr(make)) return matchBrandText(model);
    return null;
  }

  // 使用品牌 Logo 时，去掉型号开头重复的品牌词：NIKON D60 → D60、Canon EOS R5 → EOS R5
  function stripBrandFromModel(model, make) {
    var m = trimStr(model);
    if (!m) return m;
    var words = m.split(/\s+/);
    var first = (words[0] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!first) return m;
    var makeWords = trimStr(make).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    var brandKey = logoKeyForMake(trimStr(make), m);
    var matched = makeWords.indexOf(first) >= 0 || (!!brandKey && first === brandKey);
    if (matched) {
      words.shift();
      if (words.length) return words.join(' ');
    }
    return m;
  }

  function findLogoForMake(make, model, textColor) {
    var key = logoKeyForMake(make, model);
    if (!key) return null;
    // 文字是浅色 → 用白色 Logo；文字是深色 → 用黑色 Logo
    var variant = isLightColor(textColor) ? 'w' : 'b';
    return logos.get(key + ':' + variant) || logos.get(key + (variant === 'b' ? 'w' : 'b')) || null;
  }

  function resolveLineColor(ln, autoColor) {
    if (ln.color === 'white') return '#ffffff';
    if (ln.color === 'black') return '#000000';
    if (ln.color === 'custom') return normalizeHexColor(ln.customColor) || autoColor;
    return autoColor;
  }

  /* ================= 文字排版 ================= */
  function fontString(ln, fontSize, family) {
    return (ln.italic ? 'italic ' : '') + (ln.bold ? '700 ' : '400 ') + fontSize.toFixed(2) + 'px ' + family;
  }

  function pushTextItem(items, raw) {
    if (raw === null || raw === undefined || raw === '') return;
    var s = String(raw).replace(/\s+/g, ' ');
    if (!s) return;
    items.push({ type: 'text', value: s });
  }

  function buildItems(template, fields, color) {
    var items = [];
    var re = /\{([A-Za-z0-9_]+)\}/g;
    var last = 0;
    var m;
    var hadPlaceholder = false;
    var produced = 0;
    var makeVal = trimStr(fields.Make);
    var brandKey = logoKeyForMake(makeVal, fields.Model);
    while ((m = re.exec(template))) {
      pushTextItem(items, template.slice(last, m.index));
      last = re.lastIndex;
      var key = m[1];
      hadPlaceholder = true;
      var before = items.length;
      if (key === 'Make') {
        var logo = brandKey ? findLogoForMake(makeVal, fields.Model, color) : null;
        if (logo) items.push({ type: 'img', img: logo });
        else pushTextItem(items, makeVal);
      } else if (key === 'Model') {
        var modelVal = trimStr(fields.Model);
        // 用品牌 Logo 时去掉型号里重复的品牌名（NIKON D60 → D60）
        if (brandKey) modelVal = stripBrandFromModel(modelVal, makeVal);
        pushTextItem(items, modelVal);
      } else if (key === 'PersonalSign') {
        pushTextItem(items, trimStr(fields.PersonalSign));
      } else {
        pushTextItem(items, trimStr(fields[key]));
      }
      if (items.length > before) produced++;
    }
    pushTextItem(items, template.slice(last));

    // 与壹印一致：整行只有占位符、却一个值都没有时，整行不显示
    if (hadPlaceholder && produced === 0) return [];

    // 清理首尾空白
    while (items.length && items[0].type === 'text' && !items[0].value.trim()) items.shift();
    while (items.length && items[items.length - 1].type === 'text' && !items[items.length - 1].value.trim()) items.pop();
    if (items.length && items[0].type === 'text') items[0].value = items[0].value.replace(/^\s+/, '');
    if (items.length && items[items.length - 1].type === 'text') items[items.length - 1].value = items[items.length - 1].value.replace(/\s+$/, '');
    return items.filter(function (it) { return it.type === 'img' || (it.value && it.value.length); });
  }

  function lineTemplate(ln) {
    if (!ln) return '';
    if (ln.type === 'text') return ln.text == null ? '' : String(ln.text);
    var def = LINE_TYPES[ln.type];
    if (def) return def.template;
    return ln.template == null ? '' : String(ln.template);
  }

  function lineItemsFor(ln, fields, color) {
    if (!ln) return [];
    if (ln.type === 'text') {
      var items = [];
      pushTextItem(items, ln.text == null ? '' : String(ln.text));
      return items;
    }
    if (ln.type === 'params') {
      // 只拼接真正读取到的参数，避免出现 "f/  s ISO" 之类的残缺文字
      var parts = [];
      if (trimStr(fields.FocalLengthIn35mmFormat)) parts.push('{FocalLengthIn35mmFormat}mm');
      var cam = [];
      if (trimStr(fields.FNumber)) cam.push('f/{FNumber}');
      if (trimStr(fields.ExposureTime)) cam.push('{ExposureTime}s');
      if (trimStr(fields.ISO)) cam.push('ISO{ISO}');
      if (cam.length) parts.push(cam.join(' '));
      if (!parts.length) return [];
      return buildItems(parts.join(' '), fields, color);
    }
    if (LINE_TYPES[ln.type]) return buildItems(LINE_TYPES[ln.type].template, fields, color);
    return buildItems(ln.template == null ? '' : String(ln.template), fields, color);
  }

  function linePreviewText(ln, fields) {
    if (!ln) return '';
    if (ln.type === 'camera') {
      var make = trimStr(fields.Make);
      var model = trimStr(fields.Model);
      if (!make && !model) return '';
      var brandKey = logoKeyForMake(make, model);
      if (brandKey) {
        var bname = make;
        for (var bi = 0; bi < BRANDS.length; bi++) if (BRANDS[bi].key === brandKey) { bname = BRANDS[bi].name; break; }
        return [bname, stripBrandFromModel(model, make)].filter(Boolean).join(' ');
      }
      return [make, model].filter(Boolean).join(' ');
    }
    if (ln.type === 'lens') return trimStr(fields.LensModel);
    if (ln.type === 'date') return trimStr(fields.DateTimeOriginal);
    if (ln.type === 'signature') return trimStr(fields.PersonalSign);
    if (ln.type === 'text') return trimStr(ln.text);
    if (ln.type === 'params') {
      var parts = [];
      if (trimStr(fields.FocalLengthIn35mmFormat)) parts.push(trimStr(fields.FocalLengthIn35mmFormat) + 'mm');
      var cam = [];
      if (trimStr(fields.FNumber)) cam.push('f/' + trimStr(fields.FNumber));
      if (trimStr(fields.ExposureTime)) cam.push(trimStr(fields.ExposureTime) + 's');
      if (trimStr(fields.ISO)) cam.push('ISO' + trimStr(fields.ISO));
      if (cam.length) parts.push(cam.join(' '));
      return parts.join(' ');
    }
    return '';
  }

  function inferLegacyLineType(tpl) {
    var t = String(tpl == null ? '' : tpl).trim();
    if (!t) return null;
    if (t === '{Make} {Model}') return 'camera';
    if (t === '{LensModel}') return 'lens';
    if (t === '{DateTimeOriginal}') return 'date';
    if (t === '{PersonalSign}') return 'signature';
    if (t.indexOf('{FocalLengthIn35mmFormat}') >= 0 && t.indexOf('{FNumber}') >= 0 &&
        t.indexOf('{ExposureTime}') >= 0 && t.indexOf('{ISO}') >= 0) return 'params';
    if (!/\{[A-Za-z0-9_]+\}/.test(t)) return 'text';
    return null;
  }

  var measureCanvas = document.createElement('canvas');
  var measureCtx = measureCanvas.getContext('2d');

  /* ================= 版式计算（复刻壹印） ================= */
  function buildGeometry(srcW, srcH, fields, options) {
    var W = Math.max(1, srcW);
    var H = Math.max(1, srcH);

    var resetW = W;
    var resetH = H;
    var rateStr = options.bgRate;
    if (rateStr && rateStr !== 'auto') {
      var parts = String(rateStr).split(':');
      var rw = Number(parts[0]);
      var rh = Number(parts[1]);
      if (rw > 0 && rh > 0) {
        var rate = rw / rh;
        if (W >= H) resetH = Math.round(W / rate);
        else resetW = Math.round(H * rate);
      }
    }
    if (options.landscape && resetW < resetH) { var t = resetW; resetW = resetH; resetH = t; }
    var whRate = resetW / resetH;
    var mainRate = clamp((Number(options.mainWidth) || 90) / 100, 0.1, 1);

    function calcBg(height) {
      var bgH = height;
      var bgW = Math.ceil(bgH * whRate);
      if (W / bgW > mainRate) {
        bgW = Math.ceil(W / mainRate);
        bgH = Math.ceil(bgW / whRate);
      }
      return { bgW: bgW, bgH: bgH };
    }

    var bg = calcBg(H);
    var initialBgH = bg.bgH;
    var initialBgW = bg.bgW;
    var maxLineW = initialBgW * 0.94;

    var autoColor = options.bgMode === 'solid' ? (isLightColor(options.solidColor) ? '#000000' : '#ffffff') : '#ffffff';
    var family = options.fontFamily === 'serif' ? 'serif' : 'sans-serif';

    var lines = [];
    var textH = 0;

    function measureLine(ln, fontSize, color) {
      var items = lineItemsFor(ln, fields, color);
      if (!items.length) return null;

      var font = fontString(ln, fontSize, family);
      measureCtx.font = font;
      var sample = measureCtx.measureText('QSOPNYuiyl90');
      var ascent = sample.actualBoundingBoxAscent > 0 ? sample.actualBoundingBoxAscent : fontSize * 0.8;
      var descent = sample.actualBoundingBoxDescent > 0 ? sample.actualBoundingBoxDescent : fontSize * 0.2;

      var totalW = 0;
      items.forEach(function (it) {
        if (it.type === 'img') {
          var iw = it.img.naturalWidth || it.img.width || 1;
          var ih = it.img.naturalHeight || it.img.height || 1;
          it.width = ascent * (iw / ih);
        } else {
          measureCtx.font = font;
          var mt = measureCtx.measureText(it.value);
          var bbw = (mt.actualBoundingBoxLeft || 0) + (mt.actualBoundingBoxRight || 0);
          it.width = Math.max(Math.ceil(Math.max(bbw, 0)), Math.ceil(mt.width || 0));
        }
        totalW += it.width;
      });
      if (!(totalW > 0)) return null;

      var marginEach = initialBgH * Math.max(0, Number(options.textMargin) || 0) / 100;
      var lineH = Math.ceil(Math.max(ascent + descent + marginEach * 2, fontSize));
      return { items: items, font: font, color: color, fontSize: fontSize, ascent: ascent, descent: descent, height: lineH, totalW: totalW, top: 0 };
    }

    (options.lines || []).forEach(function (ln) {
      if (!ln || !ln.enabled) return;
      var fontSize = initialBgH * (Number(ln.size) || 2.2) / 100;
      if (!(fontSize > 0.4)) return;

      var color = resolveLineColor(ln, autoColor);
      var line = measureLine(ln, fontSize, color);
      if (!line) return;

      // 单行超宽时自动缩小字号，保证文字完整显示在画面内
      for (var fit = 0; fit < 2 && line.totalW > maxLineW && line.fontSize > 0.6; fit++) {
        var nextSize = line.fontSize * (maxLineW / line.totalW) * 0.995;
        if (!(nextSize > 0.4)) break;
        var nextLine = measureLine(ln, nextSize, color);
        if (!nextLine) break;
        line = nextLine;
      }

      lines.push(line);
      textH += line.height;
    });

    var shadowBlur = options.shadowOn ? Math.ceil(H * Math.max(0, Number(options.shadow) || 0) / 100) : 0;
    var minMargin = Math.max(0, Number(options.minMargin) || 0);

    var contentTop = Math.ceil(initialBgH * minMargin / 100);
    var mainOffset = contentTop * 2;
    if (options.shadowOn) {
      contentTop = Math.max(contentTop, shadowBlur);
      mainOffset = contentTop * 2;
    }
    var textBottomOffset = initialBgH * 0.027;
    if (lines.length) mainOffset = mainOffset * 3 / 4 + textBottomOffset;
    var contentH = Math.ceil(textH + H + mainOffset);

    var fin = calcBg(contentH);
    var finalW = fin.bgW;
    var finalH = fin.bgH;

    var radius = options.radiusOn
      ? Math.min(Math.ceil(H * Math.max(0, Number(options.radius) || 0) / 100), Math.min(W, H) / 2)
      : 0;

    var main = {
      x: Math.round((finalW - W) / 2),
      y: contentTop + Math.round((finalH - contentH) / 2),
      w: W, h: H, radius: radius
    };

    var y = finalH - textBottomOffset;
    for (var i = lines.length - 1; i >= 0; i--) {
      lines[i].top = y - lines[i].height;
      y = lines[i].top;
    }

    return {
      bgW: finalW, bgH: finalH, main: main, shadowBlur: shadowBlur,
      lines: lines, textH: textH, fields: fields, options: options, autoColor: autoColor
    };
  }

  function planRender(srcW, srcH, fields, options, capEdge) {
    var full = buildGeometry(srcW, srcH, fields, options);
    var maxSide = Math.max(full.bgW, full.bgH);
    var k = capEdge && capEdge > 0 ? Math.min(1, capEdge / maxSide) : 1;
    if (k >= 0.999) {
      return { layout: full, outW: full.bgW, outH: full.bgH, fullW: full.bgW, fullH: full.bgH, scale: 1 };
    }
    var sw = Math.max(1, Math.round(srcW * k));
    var sh = Math.max(1, Math.round(srcH * k));
    var scaled = buildGeometry(sw, sh, fields, options);
    // 取整可能让长边超出上限 1~2px，迭代收紧
    for (var pass = 0; pass < 4; pass++) {
      var side = Math.max(scaled.bgW, scaled.bgH);
      if (!(side > capEdge)) break;
      k = k * (capEdge - 0.01) / side;
      sw = Math.max(1, Math.round(srcW * k));
      sh = Math.max(1, Math.round(srcH * k));
      scaled = buildGeometry(sw, sh, fields, options);
    }
    return { layout: scaled, outW: scaled.bgW, outH: scaled.bgH, fullW: full.bgW, fullH: full.bgH, scale: k };
  }

  // 决定本次输出的长边上限：
  //   - 选了 4096 / 3072 / 2048 → 原样使用
  //   - 选了「原始尺寸」但输出超过约 4800 万像素 → 自动等比缩到安全范围
  function resolveOutputCap(srcW, srcH, fields, options, requestedCap) {
    if (requestedCap > 0) return { cap: requestedCap, autoCapped: false };
    var full = planRender(srcW, srcH, fields, options, 0);
    var area = full.outW * full.outH;
    if (area <= ORIGINAL_PIXEL_LIMIT) return { cap: 0, autoCapped: false };
    var k = Math.sqrt(ORIGINAL_PIXEL_LIMIT / area) * 0.995;
    var cap = Math.max(1, Math.floor(Math.max(full.outW, full.outH) * k));
    for (var i = 0; i < 4; i++) {
      var p = planRender(srcW, srcH, fields, options, cap);
      if (p.outW * p.outH <= ORIGINAL_PIXEL_LIMIT) return { cap: cap, autoCapped: true };
      cap = Math.max(1, Math.floor(cap * 0.99));
    }
    return { cap: cap, autoCapped: true };
  }

  /* ================= 绘制 ================= */
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (r <= 0) { ctx.rect(x, y, w, h); return; }
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawRoundedShadow(ctx, rect, blur) {
    if (!(blur > 0)) return;
    try {
      var pad = blur * 3;
      var fullW = rect.w + pad * 2;
      var fullH = rect.h + pad * 2;
      var s = Math.min(1, 900 / Math.max(fullW, fullH));
      var cw = Math.max(1, Math.ceil(fullW * s));
      var ch = Math.max(1, Math.ceil(fullH * s));
      var c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      var cc = c.getContext('2d');
      cc.shadowColor = 'rgba(0,0,0,0.9)';
      cc.shadowBlur = Math.max(1, blur * s);
      cc.fillStyle = '#000';
      roundRectPath(cc, pad * s, pad * s, rect.w * s, rect.h * s, rect.radius * s);
      cc.fill();
      ctx.drawImage(c, rect.x - pad, rect.y - pad, fullW, fullH);
    } catch (e) { /* 阴影失败不影响主体 */ }
  }

  function averageBrightness(ctx, W, H) {
    try {
      var sw = 24;
      var sh = Math.max(1, Math.round(sw * H / W));
      var c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      var cc = c.getContext('2d');
      cc.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, 0, 0, sw, sh);
      var d = cc.getImageData(0, 0, sw, sh).data;
      var sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
      return sum / (d.length / 4);
    } catch (e) { return 128; }
  }

  function drawCover(ctx, bitmap, W, H) {
    var bw = bitmap.width || bitmap.naturalWidth;
    var bh = bitmap.height || bitmap.naturalHeight;
    var scale = Math.max(W / bw, H / bh);
    var dw = bw * scale;
    var dh = bh * scale;
    ctx.drawImage(bitmap, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function drawBlurBackground(ctx, bitmap, W, H, options) {
    var intensity = Math.max(0, Number(options.blurLevel) || 0) / 100;
    var radius = Math.min(W, H) * 0.022 * intensity;

    if (radius <= 0.5) {
      drawCover(ctx, bitmap, W, H);
    } else {
      var maxSide = 720;
      var s = Math.min(1, maxSide / Math.max(W, H));
      var sw = Math.max(16, Math.round(W * s));
      var sh = Math.max(16, Math.round(H * s));
      var small = document.createElement('canvas');
      small.width = sw; small.height = sh;
      var sc = small.getContext('2d');
      var r = Math.max(0.5, radius * s);
      var m = Math.ceil(r * 3.2);
      var bw = bitmap.width || bitmap.naturalWidth;
      var bh = bitmap.height || bitmap.naturalHeight;
      var scale = Math.max((sw + 2 * m) / bw, (sh + 2 * m) / bh);
      var dw = bw * scale;
      var dh = bh * scale;
      var dx = (sw - dw) / 2;
      var dy = (sh - dh) / 2;

      if (typeof sc.filter === 'string') {
        sc.filter = 'blur(' + r + 'px)';
        sc.drawImage(bitmap, dx, dy, dw, dh);
      } else {
        var f = Math.max(2, Math.round(r / 2));
        var tw = Math.max(4, Math.round(sw / f));
        var th = Math.max(4, Math.round(sh / f));
        var tiny = document.createElement('canvas');
        tiny.width = tw; tiny.height = th;
        var tctx = tiny.getContext('2d');
        var tscale = Math.max(tw / bw, th / bh);
        tctx.drawImage(bitmap, (tw - bw * tscale) / 2, (th - bh * tscale) / 2, bw * tscale, bh * tscale);
        sc.imageSmoothingEnabled = true;
        sc.imageSmoothingQuality = 'high';
        sc.drawImage(tiny, 0, 0, tw, th, 0, 0, sw, sh);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, sw, sh, 0, 0, W, H);
    }

    if (options.darken) {
      var avg = averageBrightness(ctx, W, H);
      var col;
      if (avg < 15) col = 'rgba(180,180,180,0.2)';
      else if (avg < 20) col = 'rgba(158,158,158,0.2)';
      else if (avg < 40) col = 'rgba(128,128,128,0.2)';
      else col = 'rgba(0,0,0,0.2)';
      ctx.fillStyle = col;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawLine(ctx, line, bgW) {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    var x = (bgW - line.totalW) / 2;
    var baselineY = line.top + line.ascent + (line.height - line.ascent) / 2;
    line.items.forEach(function (it) {
      if (it.type === 'text') {
        ctx.font = line.font;
        ctx.fillStyle = line.color;
        ctx.fillText(it.value, x, baselineY);
      } else {
        var imgH = line.ascent;
        var imgW = it.width;
        var imgY = line.top + (line.height - line.ascent) / 2 + line.ascent * 0.03;
        ctx.drawImage(it.img, x, imgY, imgW, imgH);
      }
      x += it.width;
    });
    ctx.restore();
  }

  function drawRender(canvas, bitmap, geom, options) {
    var ctx = canvas.getContext('2d');
    var W = geom.bgW;
    var H = geom.bgH;

    if (options.bgMode === 'solid') {
      ctx.fillStyle = normalizeHexColor(options.solidColor) || '#ffffff';
      ctx.fillRect(0, 0, W, H);
    } else {
      drawBlurBackground(ctx, bitmap, W, H, options);
    }

    if (geom.shadowBlur > 0) drawRoundedShadow(ctx, geom.main, geom.shadowBlur);

    ctx.save();
    roundRectPath(ctx, geom.main.x, geom.main.y, geom.main.w, geom.main.h, geom.main.radius);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, geom.main.x, geom.main.y, geom.main.w, geom.main.h);
    ctx.restore();

    geom.lines.forEach(function (line) { drawLine(ctx, line, W); });
  }

  /* ================= 图片读取 ================= */
  function decodeImage(blob) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      function done(v, err) {
        if (settled) return;
        settled = true;
        if (err) reject(err); else resolve(v);
      }
      (async function () {
        if (window.createImageBitmap) {
          try {
            var bmp;
            try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
            catch (e1) { bmp = await createImageBitmap(blob); }
            done(bmp);
            return;
          } catch (e2) { /* 继续走 Image 兜底 */ }
        }
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); done(img); };
        img.onerror = function () { URL.revokeObjectURL(url); done(null, new Error('无法解码这张图片')); };
        img.src = url;
      })();
    });
  }

  async function makeThumb(file) {
    var bmp = null;
    var closeLater = false;
    try {
      bmp = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: 260, resizeQuality: 'low' });
      closeLater = true;
    } catch (e) {
      bmp = await decodeImage(file);
      closeLater = !!(bmp && bmp.close);
    }
    var w = bmp.width || bmp.naturalWidth || 1;
    var h = bmp.height || bmp.naturalHeight || 1;
    var max = 260;
    var tw = w, th = h;
    if (Math.max(w, h) > max) {
      var k = max / Math.max(w, h);
      tw = Math.max(1, Math.round(w * k));
      th = Math.max(1, Math.round(h * k));
    }
    var c = document.createElement('canvas');
    c.width = tw; c.height = th;
    c.getContext('2d').drawImage(bmp, 0, 0, tw, th);
    var url = c.toDataURL('image/jpeg', 0.72);
    if (closeLater && bmp.close) { try { bmp.close(); } catch (e) {} }
    return url;
  }

  var bitmapCache = { photoId: null, bitmap: null };
  var bitmapPromise = null;
  var bitmapPromiseId = null;

  function closeCache() {
    if (bitmapCache.bitmap && bitmapCache.bitmap.close) { try { bitmapCache.bitmap.close(); } catch (e) {} }
    bitmapCache = { photoId: null, bitmap: null };
    bitmapPromise = null;
    bitmapPromiseId = null;
  }

  function getActiveBitmap(photo) {
    if (bitmapCache.photoId === photo.id && bitmapCache.bitmap) return Promise.resolve(bitmapCache.bitmap);
    if (bitmapPromise && bitmapPromiseId === photo.id) return bitmapPromise;
    var p = (async function () {
      var bmp = await decodeImage(photo.file);
      if (state.activeId !== photo.id) {
        if (bmp && bmp.close) { try { bmp.close(); } catch (e) {} }
        return null;
      }
      if (bitmapCache.bitmap && bitmapCache.bitmap !== bmp && bitmapCache.bitmap.close) {
        try { bitmapCache.bitmap.close(); } catch (e) {}
      }
      bitmapCache = { photoId: photo.id, bitmap: bmp };
      return bmp;
    })();
    bitmapPromise = p;
    bitmapPromiseId = photo.id;
    p.then(function () {}, function () {});
    p.then(function () { if (bitmapPromise === p) { bitmapPromise = null; bitmapPromiseId = null; } },
           function () { if (bitmapPromise === p) { bitmapPromise = null; bitmapPromiseId = null; } });
    return p;
  }

  /* ================= 状态 ================= */
  function defaultLine(type, size, bold, italic, color, text) {
    return {
      id: uid('ln'), enabled: true,
      type: LINE_TYPES[type] ? type : 'text',
      text: text || '',
      size: size, bold: !!bold, italic: !!italic,
      color: color || 'auto', customColor: '#ffffff'
    };
  }

  function defaultOptions() {
    return {
      bgMode: 'blur',
      solidColor: '#f2eee6',
      blurLevel: 100,
      darken: true,
      bgRate: 'auto',
      mainWidth: 90,
      minMargin: 0,
      textMargin: 0.4,
      radiusOn: true,
      radius: 2.1,
      shadowOn: true,
      shadow: 6,
      landscape: false,
      fontFamily: 'sans',
      signature: '',
      maxEdge: 4096,
      format: 'jpeg',
      quality: 100,
      lines: [
        defaultLine('camera', 3, true, false),
        defaultLine('params', 2.2, true, false)
      ]
    };
  }

  function loadOptions() {
    var def = defaultOptions();
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return def;
    var o = Object.assign({}, def, raw);
    if (!Array.isArray(o.lines)) o.lines = def.lines;
    var hadRawLines = Array.isArray(raw.lines) && raw.lines.length > 0;
    var migrated = [];
    o.lines.forEach(function (l) {
      if (!l || typeof l !== 'object') return;
      // 旧版本保存的是 {Make} 这类模板；这里自动迁移成中文内容块
      var type = LINE_TYPES[l.type] ? l.type : inferLegacyLineType(l.template);
      if (!type) return;
      var textVal = '';
      if (type === 'text') {
        if (l.text != null) textVal = String(l.text);
        else if (l.template != null && !/\{[A-Za-z0-9_]+\}/.test(String(l.template))) textVal = String(l.template);
      }
      var color = (l.color === 'white' || l.color === 'black' || l.color === 'custom') ? l.color : 'auto';
      migrated.push({
        id: l.id || uid('ln'),
        enabled: l.enabled !== false,
        type: type,
        text: textVal,
        size: clamp(Number(l.size) || 2.2, 0.2, 30),
        bold: !!l.bold,
        italic: !!l.italic,
        color: color,
        customColor: normalizeHexColor(l.customColor) || '#ffffff'
      });
    });
    if (hadRawLines && migrated.length === 0) migrated = def.lines;
    o.lines = migrated;
    var ranges = [['blurLevel', 0, 200], ['mainWidth', 50, 100], ['minMargin', 0, 10], ['textMargin', 0, 3], ['radius', 0, 10], ['shadow', 0, 20], ['quality', 60, 100]];
    ranges.forEach(function (r) {
      var v = Number(o[r[0]]);
      if (!isFinite(v)) v = def[r[0]];
      o[r[0]] = clamp(v, r[1], r[2]);
    });
    if (o.maxEdge !== 0) {
      var me = Number(o.maxEdge);
      if (me <= 2048) o.maxEdge = 2048;
      else if (me <= 3072) o.maxEdge = 3072;
      else o.maxEdge = 4096;
    } else { o.maxEdge = 0; }
    if (o.bgMode !== 'blur' && o.bgMode !== 'solid') o.bgMode = 'blur';
    if (o.format !== 'jpeg' && o.format !== 'png') o.format = 'jpeg';
    if (o.fontFamily !== 'serif' && o.fontFamily !== 'sans') o.fontFamily = 'sans';
    if (!normalizeHexColor(o.solidColor)) o.solidColor = def.solidColor;
    if (o.bgRate !== 'auto' && !/^\d+:\d+$/.test(String(o.bgRate))) o.bgRate = 'auto';
    if (typeof o.signature !== 'string') o.signature = '';
    return o;
  }

  var state = {
    options: loadOptions(),
    photos: [],
    activeId: null,
    tab: 'layout',
    adding: false,
    saving: false,
    saveDone: 0,
    saveTotal: 0
  };

  var saveTimer = 0;
  function saveOptions() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.options)); } catch (e) {}
    }, 200);
  }

  /* ================= DOM 引用 ================= */
  var els = {};
  var previewTimer = 0;
  var previewToken = 0;
  var toastTimer = 0;
  var errorTimer = 0;
  var addSeq = 0;
  var overrideInputs = [];

  function cacheEls() {
    els.errorBanner = $('#errorBanner');
    els.emptyState = $('#emptyState');
    els.previewWrap = $('#previewWrap');
    els.previewCanvas = $('#previewCanvas');
    els.previewBusy = $('#previewBusy');
    els.previewName = $('#previewName');
    els.previewDim = $('#previewDim');
    els.stripSection = $('#stripSection');
    els.strip = $('#strip');
    els.editor = $('#editor');
    els.lineList = $('#lineList');
    els.addLineRow = $('#addLineRow');
    els.brandChips = $('#brandChips');
    els.fileInput = $('#fileInput');
    els.btnAdd = $('#btnAdd');
    els.btnSave = $('#btnSave');
    els.btnPickEmpty = $('#btnPickEmpty');
    els.btnResetOptions = $('#btnResetOptions');
    els.btnClearOverrides = $('#btnClearOverrides');
    els.overrideGrid = $('#overrideGrid');
    els.toast = $('#toast');
    els.sync = $('#inpSignature');
    overrideInputs = Array.prototype.slice.call(document.querySelectorAll('#overrideGrid [data-key]'));
  }

  /* ================= 提示 ================= */
  function showToast(msg, ms) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, ms || 2600);
  }
  function showError(msg) {
    if (!els.errorBanner) return;
    els.errorBanner.textContent = msg;
    els.errorBanner.hidden = false;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(function () { els.errorBanner.hidden = true; }, 10000);
  }
  function clearError() { if (els.errorBanner) els.errorBanner.hidden = true; }

  /* ================= 照片管理 ================= */
  function getActivePhoto() {
    if (!state.activeId) return null;
    for (var i = 0; i < state.photos.length; i++) if (state.photos[i].id === state.activeId) return state.photos[i];
    return null;
  }

  function mergedFields(photo, options) {
    var f = Object.assign({}, photo.fields, photo.overrides || {});
    f.PersonalSign = (options || state.options).signature || '';
    return f;
  }

  async function parseExif(file) {
    if (!window.exifr || !window.exifr.parse) return null;
    try {
      return await window.exifr.parse(file, {
        pick: ['Make', 'Model', 'LensMake', 'LensModel', 'FNumber', 'ExposureTime', 'ISO', 'FocalLength',
          'FocalLengthIn35mmFormat', 'DateTimeOriginal', 'ExposureProgram', 'ExposureCompensation',
          'MeteringMode', 'WhiteBalance', 'Orientation', 'ImageWidth', 'ImageHeight', 'ExifImageWidth', 'ExifImageHeight'],
        translateValues: true,
        reviveValues: false
      });
    } catch (e) {
      console.warn('EXIF 解析失败', e);
      return null;
    }
  }

  async function addFiles(fileList) {
    if (state.adding || state.saving) { showToast('正在处理，请稍候'); return; }
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f && (/^image\//i.test(f.type || '') || /\.(jpe?g|png|webp|heic|heif|bmp|gif|tiff?)$/i.test(f.name || ''));
    });
    if (!files.length) { showToast('没有可用的图片文件'); return; }
    state.adding = true;
    updateBottomBar();
    var firstNewId = null;
    try {
      for (var i = 0; i < files.length; i++) {
        var file = files[i];
        var id = 'p_' + (++addSeq) + '_' + Date.now().toString(36);
        var raw = await parseExif(file);
        var fields = normalizeExif(raw);
        var dims = dimsFromExif(raw);
        var thumbUrl = '';
        var decodeError = false;
        try { thumbUrl = await makeThumb(file); } catch (e) { decodeError = true; console.warn('缩略图失败', e); }
        var photo = {
          id: id, file: file, name: file.name || ('photo_' + addSeq + '.jpg'),
          exifRaw: raw || null, fields: fields, overrides: {},
          width: dims ? dims.w : null, height: dims ? dims.h : null,
          thumbUrl: thumbUrl, decodeError: decodeError
        };
        state.photos.push(photo);
        if (!firstNewId) firstNewId = id;
      }
      var failedCount = 0;
      for (var k = 0; k < state.photos.length; k++) {
        if (state.photos[k].decodeError) failedCount++;
      }
      if (failedCount) showToast(failedCount + ' 张照片无法解码（可能是 HEIC 等格式），建议换用 JPG/PNG', 4000);
      if (firstNewId) state.activeId = firstNewId;
      syncOverrideInputs();
      updateVisibility();
      renderStrip();
      updateBottomBar();
      schedulePreview(30);
    } catch (e) {
      console.error(e);
      showError('读取照片出错：' + (e && e.message ? e.message : e));
    } finally {
      state.adding = false;
      updateBottomBar();
    }
  }

  function selectPhoto(id) {
    if (state.saving) { showToast('正在保存，请稍候'); return; }
    if (state.activeId === id) return;
    state.activeId = id;
    renderStrip();
    syncOverrideInputs();
    updateVisibility();
    schedulePreview(10);
  }

  function removePhoto(id) {
    if (state.saving) { showToast('正在保存，请稍候'); return; }
    var idx = -1;
    for (var i = 0; i < state.photos.length; i++) if (state.photos[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var wasActive = state.activeId === id;
    state.photos.splice(idx, 1);
    if (wasActive) {
      state.activeId = state.photos.length ? state.photos[Math.min(idx, state.photos.length - 1)].id : null;
      closeCache();
    }
    updateVisibility();
    renderStrip();
    syncOverrideInputs();
    updateBottomBar();
    if (state.activeId) schedulePreview(10);
  }

  /* ================= 界面渲染 ================= */
  function updateVisibility() {
    var has = state.photos.length > 0;
    if (els.emptyState) els.emptyState.hidden = has;
    if (els.previewWrap) els.previewWrap.hidden = !has;
    if (els.stripSection) els.stripSection.hidden = !has;
    if (els.editor) els.editor.hidden = !has;
  }

  function renderStrip() {
    if (!els.strip) return;
    els.strip.innerHTML = '';
    state.photos.forEach(function (p) {
      var el = document.createElement('div');
      el.className = 'thumb' + (p.id === state.activeId ? ' active' : '');
      el.dataset.id = p.id;
      var img = document.createElement('img');
      img.alt = p.name;
      if (p.thumbUrl) img.src = p.thumbUrl;
      el.appendChild(img);
      if (!p.thumbUrl) {
        var fail = document.createElement('div');
        fail.className = 'thumb-fail';
        fail.textContent = '无法解码';
        el.appendChild(fail);
      }
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'thumb-del';
      del.setAttribute('aria-label', '移除这张照片');
      del.textContent = '×';
      del.addEventListener('click', function (ev) { ev.stopPropagation(); removePhoto(p.id); });
      el.appendChild(del);
      el.addEventListener('click', function () { selectPhoto(p.id); });
      els.strip.appendChild(el);
    });
    var activeEl = els.strip.querySelector('.thumb.active');
    if (activeEl && els.stripSection) {
      var left = activeEl.offsetLeft - els.stripSection.clientWidth / 2 + activeEl.clientWidth / 2;
      try { els.stripSection.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); } catch (e) {}
    }
  }

  function syncOverrideInputs() {
    var p = getActivePhoto();
    overrideInputs.forEach(function (inp) {
      var key = inp.dataset.key;
      inp.disabled = !p;
      inp.value = p ? (p.overrides[key] || '') : '';
      inp.placeholder = p ? (p.fields[key] || '—') : '';
    });
    updateBrandChips();
    updateLinePreviews();
  }

  function updateBottomBar() {
    if (!els.btnAdd || !els.btnSave) return;
    els.btnAdd.disabled = state.adding || state.saving;
    els.btnAdd.textContent = state.adding ? '读取中…' : '＋ 照片';
    els.btnSave.disabled = !state.photos.length || state.adding || state.saving;
    if (state.saving) {
      els.btnSave.textContent = '保存中 ' + state.saveDone + '/' + state.saveTotal + '…';
    } else if (state.photos.length) {
      els.btnSave.textContent = '保存到相册 · ' + state.photos.length + ' 张';
    } else {
      els.btnSave.textContent = '保存到相册';
    }
  }

  function setPreviewBusy(on) {
    if (els.previewBusy) els.previewBusy.hidden = !on;
  }

  function schedulePreview(delay) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () { renderPreviewNow(); }, delay == null ? 60 : delay);
  }

  async function renderPreviewNow() {
    var photo = getActivePhoto();
    if (!photo) return;
    updateLinePreviews();
    var token = ++previewToken;
    setPreviewBusy(true);
    try {
      var bmp = await getActiveBitmap(photo);
      if (!bmp) { if (token === previewToken) setPreviewBusy(false); return; }
      if (token !== previewToken) return;
      photo.width = bmp.width || bmp.naturalWidth || photo.width;
      photo.height = bmp.height || bmp.naturalHeight || photo.height;
      var fields = mergedFields(photo, state.options);
      var outCap = state.options.maxEdge === 0 ? 0 : Number(state.options.maxEdge);
      var capInfo = resolveOutputCap(photo.width, photo.height, fields, state.options, outCap);
      var outPlan = planRender(photo.width, photo.height, fields, state.options, capInfo.cap);
      var prevPlan = (outPlan.outW > PREVIEW_MAX || outPlan.outH > PREVIEW_MAX)
        ? planRender(photo.width, photo.height, fields, state.options, PREVIEW_MAX)
        : outPlan;
      // 先在离屏 canvas 上绘制，再拷到页面 canvas：
      // 保证预览与导出使用同一套字体解析（附着在页面上的 canvas 可能按页面语言选字）。
      var off = document.createElement('canvas');
      off.width = prevPlan.outW;
      off.height = prevPlan.outH;
      drawRender(off, bmp, prevPlan.layout, state.options);
      var canvas = els.previewCanvas;
      canvas.width = prevPlan.outW;
      canvas.height = prevPlan.outH;
      var pctx = canvas.getContext('2d');
      pctx.clearRect(0, 0, canvas.width, canvas.height);
      pctx.drawImage(off, 0, 0);
      els.previewName.textContent = photo.name + ' · ' + photo.width + '×' + photo.height;
      els.previewDim.textContent = '输出 ' + outPlan.outW + ' × ' + outPlan.outH + (capInfo.autoCapped ? ' · 已限缩' : '');
      clearError();
      if (photo.decodeError) photo.decodeError = false;
    } catch (e) {
      console.error(e);
      if (token === previewToken) {
        if (els.previewDim) els.previewDim.textContent = '无法预览';
        try { els.previewCanvas.width = 1; els.previewCanvas.height = 1; } catch (e2) {}
        showError('预览失败：' + (e && e.message ? e.message : e) + '。可以试试其他照片，或换用 JPG/PNG 格式。');
      }
    } finally {
      if (token === previewToken) {
        setPreviewBusy(false);
        window.__reyinPreviewTick = (window.__reyinPreviewTick || 0) + 1;
      }
    }
  }

  /* ================= 导出 ================= */
  function canvasToBlob(canvas, mime, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        try {
          canvas.toBlob(function (b) {
            if (b) resolve(b);
            else reject(new Error('图片太大，浏览器无法生成输出文件'));
          }, mime, quality);
          return;
        } catch (e) { /* 继续兜底 */ }
      }
      try {
        var dataUrl = canvas.toDataURL(mime, quality);
        var bin = atob(dataUrl.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: mime }));
      } catch (e) { reject(e); }
    });
  }

  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result)); };
      fr.onerror = function () { reject(new Error('读取导出数据失败')); };
      fr.readAsDataURL(blob);
    });
  }

  async function saveBlob(blob, fileName, mime) {
    var bridge = window.ReyinAndroid;
    if (bridge && typeof bridge.beginSave === 'function') {
      if (!bridge.beginSave(fileName, mime)) throw new Error('无法在相册中创建文件');
      try {
        for (var offset = 0; offset < blob.size; offset += CHUNK_SIZE) {
          var part = blob.slice(offset, Math.min(blob.size, offset + CHUNK_SIZE));
          var dataUrl = await blobToDataURL(part);
          var b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
          var n = bridge.writeChunk(b64);
          if (n < 0) throw new Error('写入相册失败');
        }
        if (blob.size === 0) {
          // 空文件理论上不会出现，仍然结束
        }
        var res = bridge.endSave();
        if (!res) throw new Error('保存到相册失败');
        return { path: String(res), fileName: fileName };
      } catch (e) {
        try { bridge.cancelSave(); } catch (e2) {}
        throw e;
      }
    }
    // 浏览器环境：触发下载
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    return { path: 'download', fileName: fileName };
  }

  async function exportPhoto(photo, capOverride) {
    if (!photo) throw new Error('没有可导出的照片');
    var options = state.options;
    var fields = mergedFields(photo, options);
    var bmp = null;
    var ephemeral = false;
    if (bitmapCache.photoId === photo.id && bitmapCache.bitmap) {
      bmp = bitmapCache.bitmap;
    } else {
      bmp = await decodeImage(photo.file);
      ephemeral = true;
    }
    try {
      var w = bmp.width || bmp.naturalWidth;
      var h = bmp.height || bmp.naturalHeight;
      if (!w || !h) throw new Error('图片尺寸异常');
      photo.width = w;
      photo.height = h;
      var cap = capOverride != null ? capOverride : (state.options.maxEdge === 0 ? 0 : Number(state.options.maxEdge));
      var capInfo = resolveOutputCap(w, h, fields, options, cap);
      var outPlan = planRender(w, h, fields, options, capInfo.cap);
      var pixels = outPlan.outW * outPlan.outH;
      if (pixels > HARD_PIXEL_LIMIT) {
        throw new Error('输出尺寸约 ' + Math.round(pixels / 1e6) + ' 百万像素，超过安全范围；请在「输出」里把尺寸调小');
      }
      var canvas = document.createElement('canvas');
      canvas.width = outPlan.outW;
      canvas.height = outPlan.outH;
      drawRender(canvas, bmp, outPlan.layout, options);
      var mime = options.format === 'png' ? 'image/png' : 'image/jpeg';
      var quality = clamp((Number(options.quality) || 100) / 100, 0.6, 1);
      var blob = await canvasToBlob(canvas, mime, quality);
      canvas.width = 1; canvas.height = 1;
      var ext = options.format === 'png' ? 'png' : 'jpg';
      var base = String(photo.name || 'photo').replace(/\.[^.]+$/, '');
      var fileName = base + '_Reyin.' + ext;
      var res = await saveBlob(blob, fileName, mime);
      res.photoId = photo.id;
      res.width = outPlan.outW;
      res.height = outPlan.outH;
      res.autoCapped = capInfo.autoCapped;
      return res;
    } finally {
      if (ephemeral && bmp && bmp.close) { try { bmp.close(); } catch (e) {} }
    }
  }

  async function saveAll() {
    if (state.saving || state.adding || !state.photos.length) return;
    state.saving = true;
    state.saveDone = 0;
    state.saveTotal = state.photos.length;
    updateBottomBar();
    var list = state.photos.slice();
    var ok = 0;
    var errors = [];
    for (var i = 0; i < list.length; i++) {
      state.saveDone = i;
      updateBottomBar();
      try {
        await exportPhoto(list[i]);
        ok++;
      } catch (e) {
        console.error('导出失败', list[i].name, e);
        errors.push(list[i].name + '：' + (e && e.message ? e.message : e));
      }
      await new Promise(function (r) { setTimeout(r, 30); });
    }
    state.saveDone = list.length;
    state.saving = false;
    updateBottomBar();
    if (errors.length) {
      showToast('已保存 ' + ok + '/' + list.length + ' 张，' + errors.length + ' 张失败：' + errors[0], 5000);
    } else {
      var hasBridge = !!(window.ReyinAndroid && typeof window.ReyinAndroid.beginSave === 'function');
      showToast(hasBridge ? ('已保存 ' + ok + ' 张到相册 Pictures/Reyin') : ('已导出 ' + ok + ' 张（浏览器下载）'), 3200);
    }
  }

  /* ================= 文字内容编辑器 ================= */
  function autoGrowTextarea(el) {
    if (!el || !document.contains(el)) return;
    el.style.height = 'auto';
    el.style.height = Math.min(160, Math.max(38, el.scrollHeight)) + 'px';
  }

  function autoGrowAllTemplateInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('.line-text'), autoGrowTextarea);
  }

  function updateLinePreviews() {
    if (!els.lineList) return;
    var p = getActivePhoto();
    var fields = p ? mergedFields(p, state.options) : {};
    Array.prototype.forEach.call(els.lineList.querySelectorAll('.line-card'), function (card) {
      var ln = null;
      for (var i = 0; i < state.options.lines.length; i++) {
        if (state.options.lines[i].id === card.dataset.id) { ln = state.options.lines[i]; break; }
      }
      if (!ln) return;
      var el = card.querySelector('.line-preview');
      if (!el) return;
      if (ln.type === 'text') { el.hidden = true; return; }
      el.hidden = false;
      var text = p ? linePreviewText(ln, fields) : '';
      var def = LINE_TYPES[ln.type] || {};
      el.textContent = text || (p ? (def.empty || '未读取到信息') : '');
      el.classList.toggle('is-empty', !text);
    });
  }

  function renderLineList() {
    if (!els.lineList) return;
    els.lineList.innerHTML = '';
    var lines = state.options.lines;
    lines.forEach(function (ln, idx) {
      var def = LINE_TYPES[ln.type] || LINE_TYPES.text;
      var card = document.createElement('div');
      card.className = 'line-card' + (ln.enabled ? '' : ' disabled');
      card.dataset.id = ln.id;
      card.innerHTML =
        '<div class="line-top">' +
          '<input type="checkbox" class="switch line-enable" aria-label="启用这一项">' +
          '<div class="line-head">' +
            '<span class="line-title"></span>' +
            '<span class="line-preview"></span>' +
          '</div>' +
          '<button type="button" class="mini-btn line-up" title="上移" aria-label="上移">↑</button>' +
          '<button type="button" class="mini-btn line-down" title="下移" aria-label="下移">↓</button>' +
          '<button type="button" class="mini-btn line-del" title="删除" aria-label="删除">×</button>' +
        '</div>' +
        (ln.type === 'text'
          ? '<textarea class="text-input line-template line-text" rows="1" spellcheck="false" autocapitalize="off" placeholder="写一行你想显示的文字"></textarea>'
          : '') +
        '<div class="line-opts">' +
          '<label>字号 <input type="number" class="num line-size" min="0.3" max="20" step="0.1" inputmode="decimal"> <span class="unit">%</span></label>' +
          '<span class="fmt-group">' +
            '<button type="button" class="fmt-btn line-bold" title="粗体" aria-label="粗体" aria-pressed="false"><b>B</b></button>' +
            '<button type="button" class="fmt-btn line-italic" title="斜体" aria-label="斜体" aria-pressed="false"><i>I</i></button>' +
          '</span>' +
          '<label>颜色 <select class="line-color"><option value="auto">自动</option><option value="white">白</option><option value="black">黑</option><option value="custom">自定义</option></select></label>' +
          '<input type="color" class="line-color-custom" aria-label="自定义颜色">' +
        '</div>';

      var enable = card.querySelector('.line-enable');
      var title = card.querySelector('.line-title');
      var tpl = card.querySelector('.line-text');
      var size = card.querySelector('.line-size');
      var bold = card.querySelector('.line-bold');
      var italic = card.querySelector('.line-italic');
      var color = card.querySelector('.line-color');
      var custom = card.querySelector('.line-color-custom');
      var up = card.querySelector('.line-up');
      var down = card.querySelector('.line-down');
      var del = card.querySelector('.line-del');

      title.textContent = def.label;
      enable.checked = !!ln.enabled;
      if (tpl) tpl.value = ln.text || '';
      size.value = ln.size;
      bold.classList.toggle('active', !!ln.bold);
      bold.setAttribute('aria-pressed', ln.bold ? 'true' : 'false');
      italic.classList.toggle('active', !!ln.italic);
      italic.setAttribute('aria-pressed', ln.italic ? 'true' : 'false');
      color.value = ln.color;
      custom.value = normalizeHexColor(ln.customColor) || '#ffffff';
      custom.hidden = ln.color !== 'custom';
      up.disabled = idx === 0;
      down.disabled = idx === lines.length - 1;

      enable.addEventListener('change', function () {
        ln.enabled = enable.checked;
        card.classList.toggle('disabled', !ln.enabled);
        onOptionsChanged();
      });
      if (tpl) {
        tpl.addEventListener('input', function () {
          ln.text = tpl.value;
          autoGrowTextarea(tpl);
          onOptionsChanged();
        });
        tpl.addEventListener('focus', function () { autoGrowTextarea(tpl); });
      }
      size.addEventListener('input', function () {
        var v = parseFloat(size.value);
        if (!isFinite(v)) return;
        ln.size = clamp(v, 0.2, 30);
        onOptionsChanged();
      });
      bold.addEventListener('click', function () {
        ln.bold = !ln.bold;
        bold.classList.toggle('active', !!ln.bold);
        bold.setAttribute('aria-pressed', ln.bold ? 'true' : 'false');
        onOptionsChanged();
      });
      italic.addEventListener('click', function () {
        ln.italic = !ln.italic;
        italic.classList.toggle('active', !!ln.italic);
        italic.setAttribute('aria-pressed', ln.italic ? 'true' : 'false');
        onOptionsChanged();
      });
      color.addEventListener('change', function () {
        ln.color = color.value;
        custom.hidden = ln.color !== 'custom';
        onOptionsChanged();
      });
      custom.addEventListener('input', function () {
        ln.customColor = custom.value;
        onOptionsChanged();
      });
      up.addEventListener('click', function () {
        if (idx <= 0) return;
        var arr = state.options.lines;
        var t = arr[idx - 1]; arr[idx - 1] = arr[idx]; arr[idx] = t;
        renderLineList(); onOptionsChanged();
      });
      down.addEventListener('click', function () {
        var arr = state.options.lines;
        if (idx >= arr.length - 1) return;
        var t = arr[idx + 1]; arr[idx + 1] = arr[idx]; arr[idx] = t;
        renderLineList(); onOptionsChanged();
      });
      del.addEventListener('click', function () {
        state.options.lines.splice(idx, 1);
        renderLineList(); onOptionsChanged();
      });

      els.lineList.appendChild(card);
      if (tpl) autoGrowTextarea(tpl);
    });
    updateLinePreviews();
    requestAnimationFrame(autoGrowAllTemplateInputs);
  }

  function applyPreset(name) {
    var defs = PRESETS[name];
    if (!defs) return;
    state.options.lines = defs.map(function (d) { return defaultLine(d.type, d.size, d.bold, d.italic, 'auto'); });
    renderLineList();
    onOptionsChanged();
    showToast('已套用「' + ({ classic: '经典', minimal: '极简', full: '参数控' }[name] || name) + '」排版');
  }

  function addLineOfType(type) {
    if (!LINE_TYPES[type]) return;
    var lines = state.options.lines;
    if (type !== 'text') {
      var exists = false;
      for (var i = 0; i < lines.length; i++) if (lines[i].type === type) { exists = true; break; }
      if (exists) { showToast('「' + LINE_TYPES[type].label + '」已经在列表里了'); return; }
    }
    var defaults = {
      camera: [3, true], params: [2.2, true], lens: [2.2, false],
      date: [2, false], signature: [2, false], text: [2.2, false]
    }[type];
    var ln = defaultLine(type, defaults[0], defaults[1], false);
    lines.push(ln);
    renderLineList();
    onOptionsChanged();
    var card = els.lineList.querySelector('.line-card[data-id="' + ln.id + '"]');
    if (card) {
      var ta = card.querySelector('.line-text');
      if (ta) { ta.focus(); autoGrowTextarea(ta); }
    }
  }

  function buildBrandChips() {
    if (!els.brandChips) return;
    els.brandChips.innerHTML = '';
    BRANDS.forEach(function (brand) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip brand-chip';
      btn.dataset.brand = brand.key;
      btn.textContent = brand.label;
      btn.title = brand.name + ' Logo';
      btn.addEventListener('click', function () {
        var p = getActivePhoto();
        if (!p) { showToast('先添加并选中一张照片'); return; }
        var mergedNow = mergedFields(p, state.options);
        var active = logoKeyForMake(mergedNow.Make, mergedNow.Model) === brand.key;
        var currentOverride = (p.overrides.Make || '').trim();
        var overrideIsBrand = currentOverride && logoKeyForMake(currentOverride, '') === brand.key;
        if (overrideIsBrand || (active && currentOverride && currentOverride.toLowerCase() === brand.name.toLowerCase())) {
          delete p.overrides.Make;
          showToast('已恢复自动识别品牌');
        } else {
          p.overrides.Make = brand.name;
          showToast('已套用 ' + brand.label + ' Logo');
        }
        syncOverrideInputs();
        schedulePreview(10);
      });
      els.brandChips.appendChild(btn);
    });
    updateBrandChips();
  }

  function updateBrandChips() {
    if (!els.brandChips) return;
    var p = getActivePhoto();
    var activeKey = null;
    if (p) {
      var merged = mergedFields(p, state.options);
      activeKey = logoKeyForMake(merged.Make, merged.Model);
    }
    Array.prototype.forEach.call(els.brandChips.querySelectorAll('.brand-chip'), function (btn) {
      btn.classList.toggle('active', !!activeKey && btn.dataset.brand === activeKey);
    });
  }

  /* ================= 选项控件 ================= */
  var RANGE_KEYS = {
    inpBlurLevel: 'blurLevel', inpMainWidth: 'mainWidth', inpMinMargin: 'minMargin',
    inpTextMargin: 'textMargin', inpRadius: 'radius', inpShadow: 'shadow', inpQuality: 'quality'
  };
  var CHECK_KEYS = { inpDarken: 'darken', inpRadiusOn: 'radiusOn', inpShadowOn: 'shadowOn', inpLandscape: 'landscape' };
  var SELECT_KEYS = { selBgRate: 'bgRate', selFont: 'fontFamily', selMaxEdge: 'maxEdge' };

  function updateOutputFor(id) {
    var key = RANGE_KEYS[id];
    if (!key) return;
    var out = document.querySelector('output[data-out="' + id + '"]');
    if (!out) return;
    out.textContent = key === 'quality' ? String(state.options[key]) : state.options[key] + '%';
  }

  function updateDependentRows() {
    var o = state.options;
    var show = function (sel, on) { var el = $(sel); if (el) el.hidden = !on; };
    show('#rowSolidColor', o.bgMode === 'solid');
    show('#rowBlur', o.bgMode === 'blur');
    show('#rowDarken', o.bgMode === 'blur');
    show('#rowRadius', !!o.radiusOn);
    show('#rowShadow', !!o.shadowOn);
    show('#rowQuality', o.format === 'jpeg');
  }

  function setSegActive(segId, value) {
    var seg = $('#' + segId);
    if (!seg) return;
    Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
      b.classList.toggle('active', b.dataset.v === String(value));
    });
  }

  function syncControls() {
    var o = state.options;
    Object.keys(RANGE_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.value = o[RANGE_KEYS[id]];
      updateOutputFor(id);
    });
    Object.keys(CHECK_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (el) el.checked = !!o[CHECK_KEYS[id]];
    });
    Object.keys(SELECT_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (el) el.value = String(o[SELECT_KEYS[id]] == null ? '' : o[SELECT_KEYS[id]]);
    });
    var sc = $('#inpSolidColor');
    if (sc) sc.value = normalizeHexColor(o.solidColor) || '#f2eee6';
    var sct = $('#solidColorText');
    if (sct) sct.textContent = o.solidColor;
    if (els.sync) els.sync.value = o.signature || '';
    setSegActive('segBgMode', o.bgMode);
    setSegActive('segFormat', o.format);
    updateDependentRows();
  }

  function onOptionsChanged() {
    saveOptions();
    updateDependentRows();
    schedulePreview();
  }

  function switchTab(tab) {
    state.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    ['layout', 'text', 'output'].forEach(function (t) {
      var p = $('#panel-' + t);
      if (p) p.hidden = t !== tab;
    });
    if (tab === 'text') {
      setTimeout(function () {
        autoGrowAllTemplateInputs();
        updateLinePreviews();
      }, 0);
    }
  }

  function bindControls() {
    Object.keys(RANGE_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', function () {
        var key = RANGE_KEYS[id];
        state.options[key] = Number(el.value);
        updateOutputFor(id);
        onOptionsChanged();
      });
    });
    Object.keys(CHECK_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('change', function () {
        state.options[CHECK_KEYS[id]] = el.checked;
        onOptionsChanged();
      });
    });
    Object.keys(SELECT_KEYS).forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('change', function () {
        var key = SELECT_KEYS[id];
        state.options[key] = key === 'maxEdge' ? Number(el.value) : el.value;
        onOptionsChanged();
      });
    });
    var solid = $('#inpSolidColor');
    if (solid) solid.addEventListener('input', function () {
      state.options.solidColor = normalizeHexColor(solid.value) || '#f2eee6';
      var sct = $('#solidColorText');
      if (sct) sct.textContent = state.options.solidColor;
      onOptionsChanged();
    });
    if (els.sync) els.sync.addEventListener('input', function () {
      state.options.signature = els.sync.value;
      // 第一次填写签名时自动加上「个性签名」内容块，不用再手动点添加
      if (els.sync.value.trim()) {
        var hasSignature = false;
        for (var i = 0; i < state.options.lines.length; i++) {
          if (state.options.lines[i].type === 'signature') { hasSignature = true; break; }
        }
        if (!hasSignature) {
          state.options.lines.push(defaultLine('signature', 2, false, false));
          renderLineList();
        }
      }
      onOptionsChanged();
    });

    [['segBgMode', 'bgMode'], ['segFormat', 'format']].forEach(function (pair) {
      var seg = $('#' + pair[0]);
      if (!seg) return;
      seg.addEventListener('click', function (ev) {
        var btn = ev.target.closest('button[data-v]');
        if (!btn) return;
        state.options[pair[1]] = btn.dataset.v;
        setSegActive(pair[0], btn.dataset.v);
        onOptionsChanged();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (btn) {
      btn.addEventListener('click', function () { applyPreset(btn.dataset.preset); });
    });

    if (els.addLineRow) els.addLineRow.addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-type]');
      if (!btn) return;
      addLineOfType(btn.dataset.type);
    });

    overrideInputs.forEach(function (inp) {
      inp.addEventListener('input', function () {
        var p = getActivePhoto();
        if (!p) return;
        var key = inp.dataset.key;
        var v = inp.value.trim();
        if (v) p.overrides[key] = v; else delete p.overrides[key];
        if (key === 'Make') updateBrandChips();
        schedulePreview();
      });
    });

    if (els.btnClearOverrides) els.btnClearOverrides.addEventListener('click', function () {
      var p = getActivePhoto();
      if (!p) return;
      p.overrides = {};
      syncOverrideInputs();
      schedulePreview(10);
      showToast('已清空当前照片的手动参数');
    });

    if (els.btnResetOptions) els.btnResetOptions.addEventListener('click', function () {
      state.options = defaultOptions();
      syncControls();
      renderLineList();
      syncOverrideInputs();
      saveOptions();
      schedulePreview(10);
      showToast('已恢复默认设置');
    });

    if (els.fileInput) els.fileInput.addEventListener('change', function () {
      var files = Array.prototype.slice.call(els.fileInput.files || []);
      els.fileInput.value = '';
      if (files.length) addFiles(files);
    });

    [els.btnAdd, els.btnPickEmpty].forEach(function (btn) {
      if (btn) btn.addEventListener('click', function () { els.fileInput.click(); });
    });

    if (els.btnSave) els.btnSave.addEventListener('click', function () { saveAll(); });
  }

  /* ================= 启动 ================= */
  async function init() {
    cacheEls();
    buildBrandChips();
    bindControls();
    syncControls();
    renderLineList();
    updateVisibility();
    updateBottomBar();
    syncOverrideInputs();
    await preloadLogos();

    window.addEventListener('error', function (ev) {
      console.error('全局错误', ev.message || ev.error);
      showError('发生错误：' + (ev.message || '未知错误'));
    });
    window.addEventListener('unhandledrejection', function (ev) {
      console.error('未处理的 Promise 错误', ev.reason);
    });

    // 调试/测试钩子（本地页面，不含敏感信息）
    window.Reyin = {
      version: VERSION,
      state: state,
      addFiles: addFiles,
      getActivePhoto: getActivePhoto,
      renderPreviewNow: renderPreviewNow,
      exportActive: async function (cap) { return exportPhoto(getActivePhoto(), cap); },
      exportPhoto: exportPhoto,
      saveAll: saveAll,
      normalizeExif: normalizeExif,
      buildGeometry: buildGeometry,
      planRender: planRender,
      resolveOutputCap: resolveOutputCap,
      mergedFields: mergedFields,
      logoKeyForMake: logoKeyForMake,
      linePreviewText: linePreviewText,
      getOptions: function () { return JSON.parse(JSON.stringify(state.options)); },
      photosSummary: function () {
        return state.photos.map(function (p) {
          return { id: p.id, name: p.name, width: p.width, height: p.height, fields: p.fields, thumb: !!p.thumbUrl };
        });
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
