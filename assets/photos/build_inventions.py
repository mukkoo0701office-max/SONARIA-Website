"""管理人のページの「発明品」（/about/#inventions）のバナーと小窓の画像を作る（2026-12-30。docs/decisions/0039）。
実行: python3 assets/photos/build_inventions.py（リポジトリのルートで。Pillow だけ）

- 絵はどれも実物の画面。inventions/ の元は、確認用のページを開いて撮った写真
  （pyoko-*.png は scripts/screenshots.mjs の invention-src-pyoko-*、metronome.png は /tools/tuner/ のメトロノームのテンポの部分）
- バナーは下の半分に見出しと暗い影が重なるので、見せたい物（カエル・テンポ）を上の 6 割に置く
- 小窓は、スマホは真ん中の正方形、md 以上は 16:9 で出る。1 つの物だけに寄る
出力: frontend/public/images/site/invention-<名前>.jpg（1280×720）、-sp.jpg（750×750）、invention-thumbs/<名前>.jpg（360×270）
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SRC = HERE / "inventions"
SITE = HERE.parents[1] / "frontend" / "public" / "images" / "site"
WIDE, SQUARE, THUMB = (1280, 720), (750, 750), (360, 270)


def save(img, size, path):
    path.parent.mkdir(exist_ok=True)
    img.resize(size, Image.LANCZOS).save(path, quality=84, optimize=True, progressive=True)


def lake(name, box, ratio):
    """画面の box を切り出し、下に水面の続き（いちばん下の色）を足して、縦横の比を合わせる"""
    crop = Image.open(SRC / name).convert("RGB").crop(box)
    h = round(crop.width / ratio)
    out = Image.new("RGB", (crop.width, h))
    # いちばん下の 1 列を横にぼかして伸ばす
    row = crop.crop((0, crop.height - 1, crop.width, crop.height)).resize((8, 1), Image.BOX).resize((crop.width, 1), Image.BICUBIC)
    out.paste(row.resize((crop.width, h)), (0, 0))
    mask = Image.new("L", crop.size, 255)
    fade = 40
    ImageDraw.Draw(mask).rectangle((0, crop.height - fade, crop.width, crop.height), fill=0)
    for y in range(fade):
        mask.paste(255 - round(255 * y / fade), (0, crop.height - fade + y, crop.width, crop.height - fade + y + 1))
    out.paste(crop, (0, 0), mask)
    return out


def on_hall(size, card_w, center):
    """ぼかしたホールの写真の上に、テンポの画面を白い札にして載せる（メトロノームのページと同じ組み合わせ）"""
    s = 2
    w, h = size[0] * s, size[1] * s
    hall = Image.open(SITE / "concert-hall-stage.jpg").convert("RGB")
    crop_w = round(hall.height * w / h)
    left = (hall.width - crop_w) // 2
    base = hall.crop((left, 0, left + crop_w, hall.height)).resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9 * s))
    panel = Image.open(SRC / "metronome.png").convert("RGB")
    cw = card_w * s
    ch = round(cw * panel.height / panel.width)
    panel = panel.resize((cw, ch), Image.LANCZOS)
    pad = round(cw * 0.02)
    card = Image.new("RGB", (cw + pad * 2, ch + pad * 2), panel.getpixel((4, 4)))
    # 札の余白の色を画面の地の色になじませる
    card.paste(panel.resize(card.size).filter(ImageFilter.GaussianBlur(60)), (0, 0))
    card.paste(panel, (pad, pad))
    mask = Image.new("L", card.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, card.width - 1, card.height - 1), radius=26 * s, fill=255)
    x, y = round(w * center[0] - card.width / 2), round(h * center[1] - card.height / 2)
    shadow = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shadow).rounded_rectangle((x, y + 12 * s, x + card.width, y + card.height + 12 * s), radius=26 * s, fill=130)
    base.paste((10, 14, 22), (0, 0), shadow.filter(ImageFilter.GaussianBlur(18 * s)))
    base.paste(card, (x, y), mask)
    return base


def main() -> None:
    save(lake("pyoko-wide.png", (14, 185, 1612, 905), 16 / 9), WIDE, SITE / "invention-pyoko-minimal.jpg")
    save(lake("pyoko-square.png", (14, 330, 1194, 1205), 1), SQUARE, SITE / "invention-pyoko-minimal-sp.jpg")
    save(Image.open(SRC / "pyoko-wide.png").convert("RGB").crop((1213, 303, 1553, 558)), THUMB, SITE / "invention-thumbs" / "pyoko-minimal.jpg")

    save(on_hall(WIDE, 700, (0.5, 0.30)), WIDE, SITE / "invention-metronome.jpg")
    save(on_hall(SQUARE, 640, (0.5, 0.25)), SQUARE, SITE / "invention-metronome-sp.jpg")
    # 「120 BPM」だけに寄る
    save(Image.open(SRC / "metronome.png").convert("RGB").crop((430, 0, 950, 390)), THUMB, SITE / "invention-thumbs" / "metronome.jpg")


if __name__ == "__main__":
    main()
