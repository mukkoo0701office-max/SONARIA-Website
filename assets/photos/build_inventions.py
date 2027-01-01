"""管理人のページの「発明品」（/about/#inventions）のバナーと小窓の画像を作る（2026-12-30。docs/decisions/0039・0040・0043）。
実行: python3 assets/photos/build_inventions.py（リポジトリのルートで。Pillow だけ）

- 絵はどれも実物の画面。inventions/ の元は、確認用のページを開いて撮った写真
  （synth-*.png は、ぴょこシンセを鳴らしている画面のキャラクター・波形・つまみだけを広げて撮ったもの。scripts/screenshots.mjs の invention-src-synth-*。
  metro-*.png は、ぴょこメトロを鳴らしている画面の舞台とつまみだけを広げて撮ったもの。scripts/screenshots.mjs の invention-src-metro-*。
  pyoko-*.png は scripts/screenshots.mjs の invention-src-pyoko-*、metronome.png は /tools/tuner/ のメトロノームのテンポの部分）
- バナーは下の半分に見出しと暗い影が重なるので、見せたい物（カエル・キャラクター・テンポ）を上の 6 割に置く
- 小窓は、スマホは真ん中の正方形、md 以上は 16:9 で出る。1 つの物だけに寄る
出力: frontend/public/images/site/invention-<名前>.jpg（1280×720）、-sp.jpg（750×750）、invention-thumbs/<名前>.jpg（360×270）
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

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
    # いちばん下の列の平均の色で塗る（列をそのまま伸ばすと、波紋の色が縦の帯になる）
    out.paste(crop.crop((0, crop.height - 1, crop.width, crop.height)).resize((1, 1), Image.BOX).getpixel((0, 0)), (0, 0, crop.width, h))
    mask = Image.new("L", crop.size, 255)
    fade = 40
    ImageDraw.Draw(mask).rectangle((0, crop.height - fade, crop.width, crop.height), fill=0)
    for y in range(fade):
        mask.paste(255 - round(255 * y / fade), (0, crop.height - fade + y, crop.width, crop.height - fade + y + 1))
    out.paste(crop, (0, 0), mask)
    return out


def stage(name, clear, dark):
    """舞台（カエルやキャラクターと、つまみ）の写真の下側を、アプリの地の色へ沈める。見出しと説明が、つまみの色に重ならないように。clear から dark（高さの割合）まででだんだん暗くする"""
    img = Image.open(SRC / name).convert("RGB")
    mask = Image.new("L", (1, img.height))
    for y in range(img.height):
        k = min(1, max(0, (y / img.height - clear) / (dark - clear)))
        mask.putpixel((0, y), round(238 * k))
    img.paste((22, 13, 8), (0, 0, *img.size), mask.resize(img.size))
    return img


def on_hall(size, card_w, center):
    """ぼかしたホールの写真の上に、「− 120 ＋ BPM」の部分を白い札にして載せる（メトロノームのページと同じ組み合わせ）。
    白い見出しが札に重なると読めないので、札の下の端は、スマホ用で上から 3 分の 1 まで（幅 320 では見出しが 34% から始まる）"""
    s = 2
    w, h = size[0] * s, size[1] * s
    hall = Image.open(SITE / "concert-hall-stage.jpg").convert("RGB")
    crop_w = round(hall.height * w / h)
    left = (hall.width - crop_w) // 2
    base = hall.crop((left, 0, left + crop_w, hall.height)).resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9 * s))
    card = Image.open(SRC / "metronome.png").convert("RGB").crop((200, 25, 1180, 350))
    card = card.resize((card_w * s, round(card_w * s * card.height / card.width)), Image.LANCZOS)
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

    save(stage("metro-wide.png", 0.555, 0.7), WIDE, SITE / "invention-pyoko-metro.jpg")
    save(stage("metro-square.png", 0.39, 0.5), SQUARE, SITE / "invention-pyoko-metro-sp.jpg")
    save(Image.open(SRC / "metro-wide.png").convert("RGB").crop((800, 250, 1332, 649)), THUMB, SITE / "invention-thumbs" / "pyoko-metro.jpg")

    save(stage("synth-wide.png", 0.6, 0.72), WIDE, SITE / "invention-pyoko-synth.jpg")
    save(stage("synth-square.png", 0.4, 0.5), SQUARE, SITE / "invention-pyoko-synth-sp.jpg")
    # さんかくとしかくの 2 人に寄る
    save(Image.open(SRC / "synth-wide.png").convert("RGB").crop((440, 190, 1240, 790)), THUMB, SITE / "invention-thumbs" / "pyoko-synth.jpg")

    save(on_hall(WIDE, 680, (0.5, 0.26)), WIDE, SITE / "invention-metronome.jpg")
    save(on_hall(SQUARE, 600, (0.5, 0.175)), SQUARE, SITE / "invention-metronome-sp.jpg")
    # 「120 BPM」だけに寄る。地がほぼ白で、小窓の列の淡い地に埋もれるので、うすい青を掛ける
    thumb = Image.open(SRC / "metronome.png").convert("RGB").crop((430, 0, 950, 390))
    save(ImageChops.multiply(thumb, Image.new("RGB", thumb.size, (196, 214, 234))), THUMB, SITE / "invention-thumbs" / "metronome.jpg")


if __name__ == "__main__":
    main()
