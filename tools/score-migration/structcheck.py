#!/usr/bin/env python3
"""
楽譜 PDF の壊れ方を見つける（2026-12-11 運営者の指摘: ゲーゼの総譜が真っ白）。

調べること
- ページ構造: pdfinfo（poppler）と pikepdf（qpdf）で読めるページ数が同じか。
  Adobe Acrobat の Paper Capture で作られた一部の PDF はページの木構造が壊れていて、
  pikepdf で保存し直すと読めないページが消える（ベートーヴェン弦楽四重奏 第11・12番、ゲーゼ Op.53 の総譜で発生）
- 描画: 全ページを低解像度で描画し、画像の壊れ（Bad image parameters など）を出さないか
- 白紙: 全ページのうち白紙が多すぎないか（1 ページの表紙裏などの白紙は問題にしない）
- 楽譜が小さすぎる: 印刷部分がページの 15% 未満のページが多くないか（ページの隅に小さく表示される壊れ方）

使い方: python structcheck.py a.pdf b.pdf ...
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys
import tempfile

import pikepdf
from PIL import Image

# 描画のときにこの文言が出たら、楽譜が表示されない壊れ方とみなす
FATAL_RENDER = ("Bad image parameters", "Kid object", "Invalid page count", "Couldn't read xref")


def poppler_pages(pdf: str) -> int:
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True, timeout=120).stdout
    for line in out.splitlines():
        if line.startswith("Pages:"):
            return int(line.split()[1])
    return 0


def pikepdf_pages(pdf: str) -> int:
    try:
        with pikepdf.open(pdf) as p:
            return len(p.pages)
    except Exception:
        return -1


def repair(src: str, dst: str) -> bool:
    """ページの木構造が壊れた PDF を、poppler（pdfseparate / pdfunite）でページを 1 枚ずつ書き出して作り直す。
    作り直したファイルのページ数が poppler で数えた元のページ数と同じで、inspect に問題がなければ True"""
    want = poppler_pages(src)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdfseparate", src, os.path.join(tmp, "p-%05d.pdf")], capture_output=True, timeout=900)
        parts = sorted(glob.glob(os.path.join(tmp, "p-*.pdf")))
        if not parts:
            return False
        subprocess.run(["pdfunite", *parts, dst], capture_output=True, timeout=900)
    if not os.path.exists(dst) or pikepdf_pages(dst) != want:
        return False
    return inspect(dst)["ok"]


def box_mismatch(pdf: str) -> list[int]:
    # MediaBox が CropBox より極端に大きいページ（表示する道具によって楽譜が隅に小さく出る）
    out = []
    try:
        with pikepdf.open(pdf) as p:
            for i, pg in enumerate(p.pages, 1):
                if "/CropBox" in pg.obj:
                    mb = [float(x) for x in pg.obj.MediaBox]
                    cb = [float(x) for x in pg.obj.CropBox]
                    if (mb[2] - mb[0]) > (cb[2] - cb[0]) * 1.5 or (mb[3] - mb[1]) > (cb[3] - cb[1]) * 1.5:
                        out.append(i)
    except Exception:
        pass
    return out


def inspect(pdf: str) -> dict:
    n_pop, n_pk = poppler_pages(pdf), pikepdf_pages(pdf)
    boxes = box_mismatch(pdf)
    blank, small = [], []
    with tempfile.TemporaryDirectory() as tmp:
        r = subprocess.run(["pdftoppm", "-r", "15", "-gray", "-png", pdf, os.path.join(tmp, "p")],
                           capture_output=True, text=True, timeout=900)
        fatal = sorted({m for m in FATAL_RENDER if m in r.stderr})
        files = sorted(glob.glob(os.path.join(tmp, "p*.png")))
        for i, f in enumerate(files, 1):
            with Image.open(f) as im:
                g = im.convert("L")
                w, h = g.size
                hist = g.histogram()
                dark = sum(hist[:128]) / (w * h)
                box = g.point(lambda v: 255 if v < 128 else 0).getbbox()
                area = ((box[2] - box[0]) * (box[3] - box[1]) / (w * h)) if box else 0
            if dark < 0.002:
                blank.append(i)
            elif area < 0.15:
                small.append(i)
    n = max(n_pop, 1)
    problems = []
    if n_pop != n_pk:
        problems.append(f"ページ構造の壊れ（poppler {n_pop} ページ / pikepdf {n_pk} ページ）")
    if fatal:
        problems.append("描画エラー: " + ", ".join(fatal))
    if len(blank) > max(1, n // 4):
        problems.append(f"白紙のページが多い（{len(blank)} / {n}）")
    if boxes:
        problems.append(f"ページの枠（MediaBox）が表示範囲より極端に大きい（{len(boxes)} ページ）")
    if len(small) > max(1, n // 4):
        problems.append(f"楽譜がページの隅に小さいページが多い（{len(small)} / {n}）")
    return {"pages": n_pop, "pikepdf_pages": n_pk, "blank_pages": blank, "small_pages": small,
            "render_errors": fatal, "box_mismatch_pages": boxes, "problems": problems, "ok": not problems}


def main() -> int:
    bad = 0
    for pdf in sys.argv[1:]:
        r = inspect(pdf)
        bad += not r["ok"]
        print(("ok    " if r["ok"] else "BROKEN ") + os.path.basename(pdf), json.dumps(r["problems"], ensure_ascii=False))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
