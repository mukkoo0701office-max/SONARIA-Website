"""ホームページのデザインを選ぶ所（個人向けのページの #designs）の画像を切り出す（2026-12-22）。
実行: python3 assets/photos/build_design_slides.py（リポジトリのルートで。Pillow だけ）

- 中身は、公開している見本サイト（web-kit/samples/ の shop・artist・school）の実物の画面。新しく描いた物は無い
- web-designs/<見本>-phone.jpg は、本番の見本（https://straura.jp/sample-site/<見本>/）を、スマホ用の並びになる幅 485px で開いた画面
  （2026-12-21 撮影。school は 2027-01-01 に、個人の講師向けに替えたときの確認用の画面で撮り直し）。見本を作り替えたら、同じ幅で撮り直して差し替える
- 小窓は、すでに使っているパソコンの画面（<デザイン>-preview.jpg）から、いちばん目立つ所に寄って切り出す
出力: frontend/public/images/templates/<デザイン>-phone.jpg（485×679）・<デザイン>-thumb.jpg（360×270）
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos" / "web-designs"
OUT = ROOT / "frontend" / "public" / "images" / "templates"
PHONE = (485, 679)  # 5:7。スマホで見せる幅（243px ほど）の 2 倍
THUMB = (360, 270)

# デザイン: (見本, スマホの画面の上端〈px〉, 小窓の左・上・幅〈960×600 の画像の px〉)
CROPS = {
    "classic": ("shop", 105, (496, 134, 400)),
    "modern": ("artist", 221, (5, 84, 660)),
    "natural": ("school", 122, (285, 95, 390)),
}


def main() -> None:
    for design, (sample, top, (x, y, w)) in CROPS.items():
        phone = Image.open(SRC / f"{sample}-phone.jpg").convert("RGB")
        assert phone.width == PHONE[0] and top + PHONE[1] <= phone.height, f"{design}: 画面の大きさが違う"
        phone.crop((0, top, PHONE[0], top + PHONE[1])).save(OUT / f"{design}-phone.jpg", quality=82, optimize=True, progressive=True)
        wide = Image.open(OUT / f"{design}-preview.jpg").convert("RGB")
        h = round(w * 3 / 4)
        assert x + w <= wide.width and y + h <= wide.height, f"{design}: 画像からはみ出す"
        wide.crop((x, y, x + w, y + h)).resize(THUMB, Image.LANCZOS).save(OUT / f"{design}-thumb.jpg", quality=82, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
