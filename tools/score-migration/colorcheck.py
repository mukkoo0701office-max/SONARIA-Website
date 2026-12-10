#!/usr/bin/env python3
"""
カラーの楽譜 PDF を見つける（2026-12-10 運営者の指示: カラーの楽譜は受け入れない）。

- 各ページを低解像度の RGB で描画し、画素ごとの彩度（RGB の最大値−最小値、0〜255）を測る
- 白黒・グレーのスキャンは彩度がほぼ 0（実測: 掲載中の 1,197 ファイルで中央値 0〜5）。
  黄ばんだ紙をカラーで撮ったスキャンは中央値 30 以上（実測 33〜42）。境目に十分な余裕がある
- 1 ページでもカラーなら、そのファイルをカラーとする（白黒の版の後ろにカラーの写しが付いたファイルがあったため）
- 図書館の印だけが付いたページは彩度の高い画素がごく少ないので、割合で見てカラー扱いしない

使い方（ファイルを調べる）: python colorcheck.py a.pdf b.pdf ...
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageChops

# ページをカラーとみなす基準
MEDIAN_CHROMA = 15      # 紙全体の色味（彩度の中央値）
SATURATED_LEVEL = 40    # これ以上の彩度を「色が付いた画素」とする
SATURATED_RATIO = 0.02  # 色が付いた画素の割合


def page_count(pdf: str) -> int:
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True, timeout=120).stdout
    for line in out.splitlines():
        if line.startswith("Pages:"):
            return int(line.split()[1])
    return 0


def pages_to_check(n: int, k: int = 8) -> list[int]:
    if n <= k:
        return list(range(1, n + 1))
    return sorted({1 + round(i * (n - 1) / (k - 1)) for i in range(k)})


def measure(pdf: str, page: int, tmp: str) -> dict | None:
    stem = os.path.join(tmp, f"p{page}")
    subprocess.run(["pdftoppm", "-r", "40", "-f", str(page), "-l", str(page), "-singlefile", "-png", pdf, stem],
                   capture_output=True, timeout=300)
    path = stem + ".png"
    if not os.path.exists(path):
        return None
    with Image.open(path) as im:
        r, g, b = im.convert("RGB").split()
    hi = ImageChops.lighter(ImageChops.lighter(r, g), b)
    lo = ImageChops.darker(ImageChops.darker(r, g), b)
    hist = ImageChops.difference(hi, lo).histogram()
    total = sum(hist)
    acc, median = 0, 0
    for v, cnt in enumerate(hist):
        acc += cnt
        if acc * 2 >= total:
            median = v
            break
    ratio = sum(hist[SATURATED_LEVEL:]) / total if total else 0.0
    os.remove(path)
    return {"page": page, "chroma_median": median, "saturated_ratio": round(ratio, 4),
            "color": median >= MEDIAN_CHROMA or ratio >= SATURATED_RATIO}


def inspect(pdf: str, pages: int | None = None) -> dict:
    n = pages or page_count(pdf)
    with tempfile.TemporaryDirectory() as tmp:
        ms = [m for m in (measure(pdf, p, tmp) for p in pages_to_check(n)) if m]
    if not ms:
        return {"error": "描画できない"}
    return {
        "color": any(m["color"] for m in ms),
        "color_pages": [m["page"] for m in ms if m["color"]],
        "chroma_median_max": max(m["chroma_median"] for m in ms),
        "saturated_ratio_max": max(m["saturated_ratio"] for m in ms),
        "pages_checked": [m["page"] for m in ms],
    }


def main() -> int:
    bad = 0
    for pdf in sys.argv[1:]:
        r = inspect(pdf)
        bad += bool(r.get("color") or r.get("error"))
        print(("COLOR " if r.get("color") else "ok    ") + os.path.basename(pdf), json.dumps(r, ensure_ascii=False))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
