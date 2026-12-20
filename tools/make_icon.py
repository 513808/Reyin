#!/usr/bin/env python3
"""生成 Reyin 启动图标：深墨渐变底 + 一张带照片信息的白色印片。"""
from PIL import Image, ImageDraw
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'android', 'res')
SS = 4  # 超采样倍数

# 颜色
BG_TOP = (0x26, 0x2A, 0x34)
BG_BOTTOM = (0x12, 0x14, 0x19)
PAPER = (255, 253, 248, 255)
PHOTO = (26, 28, 34, 255)
SUN = (240, 160, 60, 255)
INK = (28, 27, 24, 255)


def make_bg_gradient(size):
    img = Image.new('RGB', (size, size))
    px = img.load()
    denom = float(2 * (size - 1)) if size > 1 else 1.0
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            px[x, y] = (
                int(BG_TOP[0] * (1 - t) + BG_BOTTOM[0] * t),
                int(BG_TOP[1] * (1 - t) + BG_BOTTOM[1] * t),
                int(BG_TOP[2] * (1 - t) + BG_BOTTOM[2] * t),
            )
    return img


def draw_glyph(canvas, S):
    """在 108 设计单位的坐标系中绘制印片图形（S 为画布像素边长）。"""
    d = ImageDraw.Draw(canvas)

    def U(v):
        return v * S / 108.0

    # 白色相纸
    d.rounded_rectangle([U(33.5), U(27.5), U(74.5), U(80.5)], radius=U(7.0), fill=PAPER)

    # 照片区域（深色小窗）
    d.rounded_rectangle([U(37.5), U(31.5), U(70.5), U(64.0)], radius=U(3.2), fill=PHOTO)

    # 太阳
    d.ellipse([U(62.5 - 4.2), U(41.0 - 4.2), U(62.5 + 4.2), U(41.0 + 4.2)], fill=SUN)

    # 山
    d.polygon([
        (U(37.5), U(64.0)), (U(46.5), U(52.0)), (U(54.0), U(59.5)),
        (U(60.5), U(50.5)), (U(70.5), U(64.0)),
    ], fill=PAPER)

    # 相纸下方的文字占位（深色字条 + 橙色短条）
    d.rounded_rectangle([U(44.5), U(70.8), U(56.5), U(73.8)], radius=U(1.5), fill=INK)
    d.rounded_rectangle([U(58.5), U(70.8), U(63.5), U(73.8)], radius=U(1.5), fill=SUN)


def render_icon(size, with_background, rounded_bg=True):
    S = size * SS
    canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if with_background:
        bg = make_bg_gradient(S).convert('RGBA')
        if rounded_bg:
            mask = Image.new('L', (S, S), 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
            canvas.paste(bg, (0, 0), mask)
        else:
            canvas = bg
    draw_glyph(canvas, S)
    return canvas.resize((size, size), Image.LANCZOS)


DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def main():
    for name, k in DENSITIES.items():
        folder = os.path.join(RES, 'mipmap-' + name)
        os.makedirs(folder, exist_ok=True)
        legacy_size = int(48 * k)
        fg_size = int(108 * k)
        render_icon(legacy_size, True, rounded_bg=True).save(os.path.join(folder, 'ic_launcher.png'))
        render_icon(fg_size, False).save(os.path.join(folder, 'ic_launcher_fg.png'))

    # 预览图（仅用于检查）：旧版图标、圆形遮罩、方形遮罩
    if len(sys.argv) > 1 and sys.argv[1] == '--preview':
        out_dir = os.path.join(ROOT, 'test-output')
        os.makedirs(out_dir, exist_ok=True)
        size = 512
        legacy = render_icon(size, True, rounded_bg=True)
        fg = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        draw_glyph(fg, size)
        bg = make_bg_gradient(size).convert('RGBA')

        circle = Image.new('L', (size, size), 0)
        ImageDraw.Draw(circle).ellipse([0, 0, size - 1, size - 1], fill=255)
        circle_icon = bg.copy()
        circle_icon.paste(fg, (0, 0), fg)
        circle_icon.putalpha(circle)

        sq_mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(sq_mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.24), fill=255)
        sq_icon = bg.copy()
        sq_icon.paste(fg, (0, 0), fg)
        sq_icon.putalpha(sq_mask)

        sheet = Image.new('RGB', (size * 3 + 80, size + 40), (244, 241, 234))
        for i, icon in enumerate([legacy, circle_icon, sq_icon]):
            sheet.paste(icon, (20 + i * (size + 20), 20), icon)
        sheet.save(os.path.join(out_dir, 'icon-preview.png'))
        # 48px 小图放大查看
        small = render_icon(48, True, rounded_bg=True)
        small.resize((192, 192), Image.NEAREST).save(os.path.join(out_dir, 'icon-48-zoom.png'))
    print('icons generated ->', RES)


if __name__ == '__main__':
    main()
