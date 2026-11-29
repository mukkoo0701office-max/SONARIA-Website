"""運営者から提供された写真（assets/photos/*-original.jpg）を、トップのカード用に整える。
実行: python3 assets/photos/build_photos.py（リポジトリのルートで）
- lesson-room: 他の教室名の看板・人物写真が入らない位置で 3:2 に切り抜き、ピアノのメーカー名を周りの黒で塗る
- WebP と JPEG の両方を幅 640 と元の幅で出す
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos"
OUT = ROOT / "frontend" / "public" / "images" / "site"


def export(img: Image.Image, name: str):
    widths = sorted({640, img.width})
    for w in widths:
        h = round(img.height * w / img.width)
        r = img.resize((w, h), Image.LANCZOS) if w != img.width else img
        suffix = "" if w == img.width else f"-{w}"
        r.save(OUT / f"{name}{suffix}.jpg", quality=84, optimize=True, progressive=True)
        r.save(OUT / f"{name}{suffix}.webp", quality=80, method=6)
        print(name, w, h)


# 楽譜と弓（そのまま。3:2）
export(Image.open(SRC / "score-card-original.jpg").convert("RGB"), "home-card-scores")

# レッスン室
im = Image.open(SRC / "lesson-room-original.jpg").convert("RGB").crop((400, 180, 1290, 773))
a = np.asarray(im).copy()
y0, y1, x0, x1 = 330, 342, 226, 278  # メーカー名の文字（切り抜き後の座標）
fill = np.median(a[y0 - 6 : y0 - 2, x0:x1].reshape(-1, 3), axis=0).astype(np.uint8)
a[y0:y1, x0:x1] = fill
export(Image.fromarray(a), "home-card-teachers")
