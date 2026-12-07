"""楽譜プレビューの小さな画像（作品ページの PDF 一覧に出す 80px 幅の表示用・2 倍解像度の 160px）を作る（2026-12-08）。

元のプレビュー（600px 幅・平均 85KB）は作品ページで 80px 幅に縮めて表示していたため、1 ページで数百 KB を無駄に読み込んでいた。
同じ見た目のまま、表示に必要な大きさの画像（約 1/8 の容量）を別に用意する。元の画像はシェア用カードと検索エンジン向けに残す。

  python tools/og/thumbs.py          # まだ小さな画像がないプレビューだけ作る
  python tools/og/thumbs.py --all    # すべて作り直す
"""
import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SCORES = ROOT / "frontend" / "public" / "scores"
WIDTH = 160


def thumb_path(p: Path) -> Path:
    return p.with_name(p.stem + "-thumb.jpg")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()
    made = 0
    for p in sorted(SCORES.glob("*/*.jpg")):
        if p.stem.endswith("-thumb"):
            continue
        out = thumb_path(p)
        if out.exists() and not args.all:
            continue
        im = Image.open(p).convert("RGB")
        h = round(im.height * WIDTH / im.width)
        im.resize((WIDTH, h), Image.LANCZOS).save(out, "JPEG", quality=78, optimize=True, progressive=True)
        made += 1
    print(f"thumbs: {made} made")


if __name__ == "__main__":
    main()
