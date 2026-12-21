"""トップのメインビジュアル「ホームページ制作・AI導入」の画像を組む（2026-12-22）。
実行: python3 assets/photos/build_web_ai_hero.py（リポジトリのルートで。Pillow と numpy だけ）

- 画面の中は、体験版として公開している見本サイト（web-kit/samples/ の shop・artist・school）を実際に撮ったもの（assets/photos/web-ai/sample-*.jpg）
- 背景は、運営者が生成 AI で作った写真（generated/studio-desk-piano-original.jpg）を、ぼかして紺に寄せたもの
- 人物の顔・弦楽器の本体は入れない。文字は見本サイトの中の文字だけ
- パソコン用は 16:9（y 80〜944）で切り抜かれる。下の 4 割は文字が重なるので、物を置かない
- スマホ用は正方形。見出しが 2 行になり、下の 6 割に文字が重なるので、機器を小さくして上の 3 分の 1 に収める
出力: frontend/public/images/site/web-ai-devices.jpg（1536×1024）と web-ai-devices-sp.jpg（800×800。スマホ幅）
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos"
OUT = ROOT / "frontend" / "public" / "images" / "site" / "web-ai-devices.jpg"
OUT_SP = OUT.with_name("web-ai-devices-sp.jpg")
K = 2  # 2 倍で描いて最後に縮める
W, H = 1536 * K, 1024 * K
NAVY = np.array([24, 43, 69], dtype=np.float32)  # #182B45


def s(*v):
    return tuple(round(x * K) for x in v)


def background() -> Image.Image:
    bg = Image.open(SRC / "generated" / "studio-desk-piano-original.jpg").convert("RGB").resize((W, H), Image.LANCZOS)
    a = np.asarray(bg.filter(ImageFilter.GaussianBlur(15 * K)), dtype=np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    # 紺を主に、写真の明るさと色を少しだけ残す
    toned = NAVY[None, None, :] * (0.55 + 1.05 * (lum[..., None] / 255.0))
    mix = toned * 0.72 + a * 0.28
    # 下へ行くほど暗く（文字が重なる所を静かにする）
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    mix *= 1.0 - 0.45 * np.clip((y - 0.45) / 0.55, 0, 1)
    return Image.fromarray(np.clip(mix, 0, 255).astype(np.uint8))


def rounded(size, radius) -> Image.Image:
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return m


def shadow(img: Image.Image, box, radius, blur, alpha, dy=0):
    sh = Image.new("L", img.size, 0)
    x0, y0, x1, y1 = box
    ImageDraw.Draw(sh).rounded_rectangle((x0, y0 + dy, x1, y1 + dy), radius=radius, fill=alpha)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    img.paste(Image.new("RGB", img.size, (6, 12, 22)), (0, 0), sh)


def shot(name, w, h) -> Image.Image:
    return Image.open(SRC / "web-ai" / f"{name}.jpg").convert("RGB").resize(s(w, h), Image.LANCZOS)


def laptop(img: Image.Image, x, y, w):
    """画面の幅 w のノートパソコン（正面）。画面は 16:10"""
    h = w * 859 / 1374
    b = 11  # 枠
    box = s(x - b, y - b, x + w + b, y + h + b)
    shadow(img, box, 18 * K, 30 * K, 190, 16 * K)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, radius=16 * K, fill=(18, 20, 24), outline=(92, 98, 108), width=2)
    img.paste(shot("sample-shop-desktop", w, h), s(x, y), rounded(s(w, h), 4 * K))
    # 手前の台（薄い板）
    yb = y + h + b
    over = 58
    base = s(x - over, yb, x + w + over, yb + 17)
    shadow(img, s(x - over, yb + 4, x + w + over, yb + 20), 8 * K, 16 * K, 170, 10 * K)
    plate = Image.new("RGB", (base[2] - base[0], base[3] - base[1]))
    grad = np.linspace(0, 1, plate.size[1])[:, None, None]
    col = np.array([206, 210, 216]) * (1 - grad) + np.array([120, 126, 136]) * grad
    plate = Image.fromarray(np.broadcast_to(col, (plate.size[1], plate.size[0], 3)).astype(np.uint8))
    mask = Image.new("L", plate.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, -14 * K, plate.size[0] - 1, plate.size[1] - 1), radius=13 * K, fill=255)
    img.paste(plate, base[:2], mask)
    cx = x + w / 2
    d.rounded_rectangle(s(cx - 52, yb, cx + 52, yb + 6), radius=5 * K, fill=(150, 156, 166))


def phone(img: Image.Image, x, y, w):
    h = w * 992 / 484
    b = 8
    box = s(x - b, y - b, x + w + b, y + h + b)
    shadow(img, box, 30 * K, 9 * K, 150, 10 * K)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, radius=30 * K, fill=(16, 18, 22), outline=(120, 126, 136), width=3)
    img.paste(shot("sample-school-phone", w, h), s(x, y), rounded(s(w, h), 23 * K))


def window(img: Image.Image, x, y, w):
    """奥に置くページ（枠なしの 1 枚）。少し紺に沈める"""
    h = w * 859 / 1374
    shadow(img, s(x, y, x + w, y + h), 10 * K, 26 * K, 170, 12 * K)
    im = shot("sample-artist-desktop", w, h)
    im = Image.blend(im, Image.new("RGB", im.size, tuple(int(v) for v in NAVY)), 0.22)
    img.paste(im, s(x, y), rounded(s(w, h), 10 * K))


def main():
    img = background()
    window(img, 150, 214, 420)
    laptop(img, 418, 150, 600)
    phone(img, 1044, 196, 188)
    img = img.resize((1536, 1024), Image.LANCZOS)
    img.save(OUT, quality=84, optimize=True, progressive=True)
    print(OUT.relative_to(ROOT), img.size, OUT.stat().st_size // 1024, "KB")

    sp = background()
    window(sp, 366, 96, 300)
    laptop(sp, 548, 52, 430)
    phone(sp, 1026, 74, 128)
    sp = sp.crop(s(256, 0, 1280, 1024)).resize((800, 800), Image.LANCZOS)
    sp.save(OUT_SP, quality=84, optimize=True, progressive=True)
    print(OUT_SP.relative_to(ROOT), sp.size, OUT_SP.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
