"""トップのメインビジュアルの下に並ぶ小窓（サムネイル）の画像を切り出す（2026-12-22。docs/decisions/0023）。
実行: python3 assets/photos/build_hero_thumbs.py（リポジトリのルートで。Pillow だけ）

- 大きな画像をそのまま縮めると、スマホの小窓（幅 80px ほど）では何の写真か分からない。
  サイトで使っている写真から、サービスの目印になる物（マイク・譜面・弓など）だけに寄って切り出す
- 出すときは、スマホは真ん中の正方形（左右が 1/8 ずつ切れる）、md 以上は 16:9（上下が 1/8 ずつ切れる）。主役は真ん中に置く
- 人物の顔は入れない。弦楽器は、サイトですでに使っている写真の切り抜きだけ（新しく描かせない）
- ほかの AI の絵が届いたら、同じ名前・同じ大きさのファイルを置けば差し替わる
出力: frontend/public/images/site/hero-thumbs/<スライドの key>.jpg（360×270）
"""
from pathlib import Path

from PIL import Image, ImageEnhance

SITE = Path(__file__).resolve().parents[2] / "frontend" / "public" / "images" / "site"
OUT = SITE / "hero-thumbs"
SIZE = (360, 270)

# key: (元の写真, 左, 上, 幅, 明るさ)。高さは幅の 3/4
CROPS = {
    "home": ("recital-room-bright.jpg", 560, 165, 900, 1.0),
    "scores": ("home-card-scores.jpg", 330, 60, 440, 1.0),
    "lessons": ("lesson-desk-music-stand.jpg", 0, 0, 640, 1.35),
    "bowing": ("violin-and-bow-on-score.jpg", 0, 480, 750, 1.0),
    "recording": ("recording-studio-mic.jpg", 1270, 0, 640, 1.15),
    "performance": ("concert-hall-stage.jpg", 700, 0, 853, 1.25),
    "profile": ("violin-scroll-score.jpg", 250, 110, 560, 1.0),
    "web": ("web-ai-devices.jpg", 187, 0, 1226, 1.1),
}


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for key, (name, x, y, w, light) in CROPS.items():
        photo = Image.open(SITE / name).convert("RGB")
        h = round(w * 3 / 4)
        assert x + w <= photo.width and y + h <= photo.height, f"{key}: 写真からはみ出す"
        thumb = photo.crop((x, y, x + w, y + h)).resize(SIZE, Image.LANCZOS)
        ImageEnhance.Brightness(thumb).enhance(light).save(OUT / f"{key}.jpg", quality=80, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
