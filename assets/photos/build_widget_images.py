"""旧ホームページ（Jimdo）に貼る移行ウィジェット用の写真を、サイトで使っている写真から軽く切り出す。
実行: python3 assets/photos/build_widget_images.py（リポジトリのルートで）
- 旧サイトの表示を重くしないよう、幅を絞った WebP だけを出す（ウィジェットは Shadow DOM を使うので、WebP 非対応のブラウザは元々対象外）
- 出力先: frontend/public/widgets/img/（本番では https://straura.jp/widgets/img/）
- 写真はすべて人物の顔なし（サイトと同じ）
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "frontend" / "public" / "images" / "site"
OUT = ROOT / "frontend" / "public" / "widgets" / "img"
OUT.mkdir(parents=True, exist_ok=True)


def crop_ratio(img: Image.Image, ratio: float, fx: float = 0.5, fy: float = 0.5) -> Image.Image:
    """幅/高さ = ratio になるよう、(fx, fy) の位置を残して切り抜く"""
    w, h = img.size
    if w / h > ratio:
        nw = round(h * ratio)
        x = round((w - nw) * fx)
        return img.crop((x, 0, x + nw, h))
    nh = round(w / ratio)
    y = round((h - nh) * fy)
    return img.crop((0, y, w, y + nh))


def export(img: Image.Image, name: str, width: int, quality: int = 76):
    h = round(img.height * width / img.width)
    img.resize((width, h), Image.LANCZOS).save(OUT / f"{name}.webp", quality=quality, method=6)
    print(name, width, h, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


def load(name: str) -> Image.Image:
    return Image.open(SITE / name).convert("RGB")


# トップ用の大きな写真（明るいリサイタルルーム。サイトのトップ・STRAURAについてと同じ写真）
export(crop_ratio(load("recital-room-bright.jpg"), 16 / 9, 0.55, 0.6), "hero", 1280)
# レッスン（譜面台のある部屋）。左の譜面台を残す
export(crop_ratio(load("lesson-desk-music-stand.jpg"), 3 / 2, 0.1, 0.5), "lessons", 720)
# 無料楽譜ライブラリ（楽譜と弓。トップの「楽譜」カードと同じ写真）
export(crop_ratio(load("home-card-scores.jpg"), 3 / 2, 0.6, 0.5), "scores", 720)
