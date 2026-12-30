"""作品ページのシェア用カード画像（OGP・1200×630）を作る（2026-12-08 運営者の指示: シェアしたときの見た目）。

- 1 作品につき 1 枚。日本語と英語の曲名を両方載せ、6 言語のページで共通に使う
- 右に楽譜の 1 ページ目（プレビュー画像）、左に作曲家・曲名・STRAURA の文字ロゴ（ロゴ原本が来るまでの仮のテキスト表記）
- 色はデザイントークン（ネイビー・オフホワイト・補足の灰色・区切り線）。ゴールドは装飾の線だけ（文字には使わない）

使い方:
  python tools/og/work_cards.py            # まだカードがない作品だけ作る
  python tools/og/work_cards.py --all      # すべて作り直す
  python tools/og/work_cards.py --only <作品ID> [<作品ID> …]  # 曲名を直した作品だけ作り直す
フォントは Noto Sans/Serif CJK（Ubuntu では apt の fonts-noto-cjk）
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FRONT = ROOT / "frontend"
OUT = FRONT / "public" / "og" / "works"
W, H = 1200, 630
NAVY = (24, 43, 69)
BG = (250, 249, 246)
MUTED = (102, 112, 133)
BORDER = (229, 224, 214)
GOLD = (183, 150, 86)

FONT_DIRS = [Path("/usr/share/fonts/opentype/noto"), Path("/usr/share/fonts/noto-cjk"), Path("/usr/share/fonts/truetype/noto")]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    for d in FONT_DIRS:
        p = d / name
        if p.exists():
            return ImageFont.truetype(str(p), size, index=0)  # index 0 = 日本語（JP）
    raise SystemExit(f"フォントが見つかりません: {name}（fonts-noto-cjk を入れてください）")


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, width: int, max_lines: int) -> list[str]:
    """幅に収まるように折り返す。空白の区切り（「弦楽四重奏曲 変ホ長調 Op.33」など）で優先して改行し、
    1 語が幅に入らないときだけ文字の途中で折る。入りきらなければ最後を「…」にする"""
    words: list[str] = []
    for wd in text.split(" "):
        if not wd:
            continue
        if draw.textlength(wd, font=f) <= width:
            words.append(wd)
            continue
        cur = ""
        for ch in wd:
            if draw.textlength(cur + ch, font=f) > width:
                words.append(cur)
                cur = ch
            else:
                cur += ch
        if cur:
            words.append(cur)
    lines, cur = [], ""
    for wd in words:
        nxt = f"{cur} {wd}" if cur else wd
        if draw.textlength(nxt, font=f) <= width:
            cur = nxt
        else:
            lines.append(cur)
            cur = wd
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines[-1] and draw.textlength(lines[-1] + "…", font=f) > width:
            lines[-1] = lines[-1][:-1]
        lines[-1] += "…"
    return lines


def preview_of(work: dict) -> Path | None:
    assets = [a for e in work["editions"] for a in e["assets"] if a.get("preview")]
    assets.sort(key=lambda a: 0 if a["part"] == "score" else 1)  # 総譜を優先
    for a in assets:
        p = FRONT / "public" / a["preview"]["file"].lstrip("/")
        if p.exists():
            return p
    return None


def card(work: dict, composer: dict, out: Path) -> None:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # 右: 楽譜の 1 ページ目（影を付けて紙のように置く）
    pv = preview_of(work)
    text_w = 1200 - 120
    if pv:
        page = Image.open(pv).convert("RGB")
        ph = 560
        pw = round(page.width * ph / page.height)
        page = page.resize((pw, ph), Image.LANCZOS)
        x, y = W - 64 - pw, (H - ph) // 2 + 12
        shadow = Image.new("L", (W, H), 0)
        ImageDraw.Draw(shadow).rectangle([x + 6, y + 10, x + pw + 6, y + ph + 10], fill=70)
        shadow = shadow.filter(ImageFilter.GaussianBlur(14))
        img.paste((200, 196, 188), mask=shadow)
        img.paste(page, (x, y))
        d.rectangle([x, y, x + pw - 1, y + ph - 1], outline=BORDER)
        text_w = x - 64 - 56

    # 左: 文字
    left = 64
    d.text((left, 58), "STRAURA", font=font("NotoSerifCJK-Bold.ttc", 30), fill=NAVY, spacing=0)
    d.rectangle([left, 104, left + 56, 106], fill=GOLD)

    comp_ja = (composer.get("short") or composer["name"])["ja"]
    comp_en = (composer.get("short") or composer["name"])["en"]
    y = 160
    d.text((left, y), f"{comp_ja}  {comp_en}", font=font("NotoSansCJK-Medium.ttc", 28), fill=MUTED)
    y += 56
    ft = font("NotoSansCJK-Bold.ttc", 50)
    for line in wrap(d, work["title"]["ja"], ft, text_w, 3):
        d.text((left, y), line, font=ft, fill=NAVY)
        y += 66
    y += 8
    fe = font("NotoSansCJK-Regular.ttc", 26)
    for line in wrap(d, work["title"]["en"], fe, text_w, 2):
        d.text((left, y), line, font=fe, fill=MUTED)
        y += 36

    d.text((left, H - 82), "無料の楽譜 PDF ｜ Free sheet music", font=font("NotoSansCJK-Medium.ttc", 22), fill=NAVY)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "JPEG", quality=78, optimize=True, progressive=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="既存のカードも作り直す")
    ap.add_argument("--only", nargs="+", default=[], metavar="ID", help="この作品のカードだけ作り直す")
    args = ap.parse_args()
    catalog = json.loads((FRONT / "src/data/scores/catalog.json").read_text())
    composers = {c["id"]: c for c in json.loads((FRONT / "src/data/scores/composers.json").read_text())}
    unknown = set(args.only) - {w["id"] for w in catalog["works"]}
    if unknown:
        raise SystemExit(f"カタログに無い作品 ID: {', '.join(sorted(unknown))}")
    made = 0
    for w in catalog["works"]:
        out = OUT / f"{w['id']}.jpg"
        if args.only:
            if w["id"] not in args.only:
                continue
        elif out.exists() and not args.all:
            continue
        card(w, composers[w["composerId"]], out)
        made += 1
    print(f"cards: {made} made, {len(list(OUT.glob('*.jpg')))} total")


if __name__ == "__main__":
    main()
