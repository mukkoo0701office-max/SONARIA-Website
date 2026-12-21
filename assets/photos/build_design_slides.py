"""ホームページのデザインを選ぶ所（個人向けのページの #designs）の画像を切り出す（2026-12-22）。
実行: python3 assets/photos/build_design_slides.py（リポジトリのルートで。Pillow だけ）

- 中身は、公開している見本サイト（web-kit/samples/ の shop・artist・school）の実物の画面。新しく描いた物は無い
- <見本>-phone.jpg（780×1688）は、幅 390・高さ 844 のスマホの画面を 2 倍の細かさで撮ったもの
  （frontend/scripts/screenshots.mjs の web-design-samples が design-phone-<見本>.png として撮る。見本を作り替えたら差し替える）
- 小窓は、すでに使っているパソコンの画面（<デザイン>-preview.jpg）から、いちばん目立つ所に寄って切り出す
出力: frontend/public/images/templates/<デザイン>-phone.jpg（720×1080）・<デザイン>-thumb.jpg（360×270）
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos" / "web-designs"
OUT = ROOT / "frontend" / "public" / "images" / "templates"
PHONE = (720, 1080)
THUMB = (360, 270)

# デザイン: (見本, スマホの画面の上端〈幅 390 のときの px〉, 小窓の左・上・幅〈960×600 の画像の px〉)
CROPS = {
    "classic": ("shop", 165, (496, 134, 400)),
    "modern": ("artist", 259, (15, 60, 605)),
    "natural": ("school", 112, (285, 95, 390)),
}


def main() -> None:
    for design, (sample, top, (x, y, w)) in CROPS.items():
        phone = Image.open(SRC / f"{sample}-phone.jpg").convert("RGB")
        k = phone.width / 390
        box = (0, round(top * k), phone.width, round((top + 585) * k))  # 390×585 は 2:3
        assert box[3] <= phone.height, f"{design}: 画面からはみ出す"
        phone.crop(box).resize(PHONE, Image.LANCZOS).save(OUT / f"{design}-phone.jpg", quality=82, optimize=True, progressive=True)
        wide = Image.open(OUT / f"{design}-preview.jpg").convert("RGB")
        h = round(w * 3 / 4)
        assert x + w <= wide.width and y + h <= wide.height, f"{design}: 画像からはみ出す"
        wide.crop((x, y, x + w, y + h)).resize(THUMB, Image.LANCZOS).save(OUT / f"{design}-thumb.jpg", quality=82, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
