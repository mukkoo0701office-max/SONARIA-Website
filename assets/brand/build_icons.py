"""運営者が承認したブランド画像（2026-12-09 から STRAURA: app・favicon＝白地、admin＝紺地）（assets/brand/*-original.png）から、サイトのアイコン一式を作る。
実行: python3 assets/brand/build_icons.py（リポジトリのルートで）
- 画像は描き直さない。金の枠の外側（白地・影）を切り取り、角の外側を透明にして縮小するだけ
- apple-touch-icon は透明にできない（iOS が黒で埋める）ため、角の外側を白で埋める
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "brand"
OUT = ROOT / "frontend" / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)


def frame_crop(path: Path) -> Image.Image:
    """金の枠（角丸の四角）だけを正方形で切り出し、角の外側を透明にする"""
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gold = (r > 170) & (g > 110) & (b < 120) & (r - b > 80)
    ys, xs = np.where(gold)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max(), ys.max()
    # 枠の角の半径（上辺で金が始まる位置から求める）
    row = np.where(gold[y0 + 3])[0]
    radius = int(row.min() - x0)
    box = im.crop((x0, y0, x1 + 1, y1 + 1)).convert("RGBA")
    w, h = box.size
    mask = Image.new("L", (w * 4, h * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), radius=radius * 4, fill=255)
    box.putalpha(mask.resize((w, h), Image.LANCZOS))
    side = max(w, h)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(box, ((side - w) // 2, (side - h) // 2), box)
    return sq


def save_png(img: Image.Image, size: int, name: str, background=None):
    out = img.resize((size, size), Image.LANCZOS)
    if background is not None:
        bg = Image.new("RGBA", out.size, background)
        bg.alpha_composite(out)
        out = bg.convert("RGB")
    out.save(OUT / name, optimize=True)


app = frame_crop(SRC / "app-icon-original.png")
admin = frame_crop(SRC / "admin-icon-original.png")
fav = frame_crop(SRC / "favicon-original.png")

# 公開サイト（ホーム画面・PWA）
save_png(app, 180, "apple-touch-icon.png", background=(255, 255, 255, 255))
save_png(app, 192, "icon-192.png")
save_png(app, 512, "icon-512.png")
# 管理画面
save_png(admin, 180, "admin-apple-touch-icon.png", background=(255, 255, 255, 255))
save_png(admin, 192, "admin-icon-192.png")
save_png(admin, 512, "admin-icon-512.png")
# ファビコン（公開サイト・管理画面の共通）
save_png(fav, 32, "favicon-32.png")
save_png(fav, 48, "favicon-48.png")
save_png(fav, 96, "favicon-96.png")
fav.resize((256, 256), Image.LANCZOS).save(ROOT / "frontend" / "public" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

# 弦楽コミュニティのヘッダー（文字入りのため切り抜かない。幅だけ縮める）
hdr = Image.open(SRC / "community-header-original.png").convert("RGB")
hdr.resize((1600, round(1600 * hdr.height / hdr.width)), Image.LANCZOS).save(ROOT / "frontend" / "public" / "images" / "site" / "community-header.jpg", quality=86, optimize=True, progressive=True)
print("done")

# レッスン予約のアイコン（2026-12-10 運営者が指定した画像 lesson-icon-original.png。白地の中央に角丸の正方形）。
# 角丸の外の白を、四隅付近の色を広げて埋めた正方形にする（iPhone・Android が自分で角を丸めるため）。縁の白いにじみは内側で切る
from PIL import ImageDraw, ImageFilter, ImageChops  # noqa: E402

def lesson_square(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGB")
    diff = ImageChops.difference(im, Image.new("RGB", im.size, (255, 255, 255))).convert("L").point(lambda v: 255 if v > 40 else 0)
    x0, y0, x1, y1 = diff.getbbox()
    s = max(x1 - x0, y1 - y0)
    sq = im.crop((x0, y0, x0 + s, y0 + s))
    pad = round(s * 0.21)
    corners = [sq.getpixel(p) for p in [(pad, pad), (s - pad, pad), (pad, s - pad), (s - pad, s - pad)]]
    small = Image.new("RGB", (2, 2))
    small.putdata(corners)
    base = small.resize((s, s), Image.BILINEAR)
    inset = round(s * 0.02)
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([inset, inset, s - 1 - inset, s - 1 - inset], radius=round(s * 0.2), fill=255)
    base.paste(sq, (0, 0), mask.filter(ImageFilter.GaussianBlur(3)))
    return base.convert("RGBA")

lesson = lesson_square(SRC / "lesson-icon-original.png")
save_png(lesson, 180, "lesson-apple-touch-icon.png", background=(255, 255, 255, 255))
save_png(lesson, 192, "lesson-icon-192.png")
save_png(lesson, 512, "lesson-icon-512.png")
