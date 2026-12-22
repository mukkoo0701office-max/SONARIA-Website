"""運営者が生成 AI（ChatGPT の画像生成）で作った写真（assets/photos/generated/*-original.jpg・2026-12-05 提供）を整える。
実行: python3 assets/photos/build_generated.py（リポジトリのルートで）

- 人物の顔が写った 2 枚は使わない（運営者の方針「人物の顔は出さない」・講師ディレクトリの「架空の講師を作らない」）
- 鍵盤の並び（黒鍵の 2 本・3 本のまとまり）が崩れている写真・読める架空の楽譜が大きく写る写真は使わない
- marble-desk-violin はヴァイオリンと楽譜が不自然なので、右側（花・ノートパソコン・窓）だけを切り抜いて使う
出力:
  templates/images/          … ホームページテンプレート（体験版・配布版）の写真
  frontend/public/images/site/ … SONARIA 本体の写真
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos" / "generated"
TPL = ROOT / "templates" / "images"
SITE = ROOT / "frontend" / "public" / "images" / "site"
TPL.mkdir(parents=True, exist_ok=True)


def load(name: str) -> Image.Image:
    return Image.open(SRC / f"{name}-original.jpg").convert("RGB")


def save_jpg(img: Image.Image, path: Path, width: int | None = None, quality: int = 80):
    if width and img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(path, quality=quality, optimize=True, progressive=True)
    print(path.relative_to(ROOT), img.size)


# テンプレート用（幅 1536 のまま。JPEG の画質 80）
for name in ["studio-desk-piano", "hall-piano-chairs", "piano-hands", "lounge-bookshelf", "dark-lounge-piano", "recital-room-bright", "desk-headphones-laptop", "daw-studio-desk"]:
    save_jpg(load(name), TPL / f"{name}.jpg")
save_jpg(load("marble-desk-violin").crop((420, 0, 1536, 640)), TPL / "marble-desk-flowers.jpg")
# SONARIA 本体: ホームページ制作（個人向け）の見出し画像（2026-12-22）。バイオリンのケースと生成の楽譜が入らない右上だけ
save_jpg(load("marble-desk-violin").crop((480, 0, 1536, 515)), SITE / "web-personal-desk.jpg", quality=82)

# SONARIA 本体: トップのスライド（home）と演奏依頼（performance）
save_jpg(load("recital-room-bright"), SITE / "recital-room-bright.jpg", quality=82)
save_jpg(load("hall-piano-chairs"), SITE / "hall-piano-chairs.jpg", quality=82)

# SONARIA 本体: トップのスライド「楽譜を探す」（本棚のラウンジ＝ライブラリ）と、ピックアップ「ホームページ制作」（窓辺の机）
# 2026-12-05 運営者の指示: 「楽譜を探す」と「ボウイング・運指」が同じ写真なのを解消し、Web 事業をピックアップに出す
save_jpg(load("lounge-bookshelf"), SITE / "library-lounge.jpg", quality=82)
save_jpg(load("desk-headphones-laptop"), SITE / "web-desk.jpg", quality=82)

# SONARIA 本体: トップの「講師を探す」カード（3:2。WebP と JPEG を幅 640 と元の幅で）
hands = load("piano-hands")
for w in (640, hands.width):
    r = hands.resize((w, round(hands.height * w / hands.width)), Image.LANCZOS) if w != hands.width else hands
    suffix = "" if w == hands.width else f"-{w}"
    r.save(SITE / f"home-card-piano-hands{suffix}.jpg", quality=84, optimize=True, progressive=True)
    r.save(SITE / f"home-card-piano-hands{suffix}.webp", quality=80, method=6)
    print("home-card-piano-hands", w)
