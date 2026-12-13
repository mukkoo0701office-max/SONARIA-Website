#!/usr/bin/env python3
"""
受け取った楽譜 PDF を整える（2026-12-10 運営者の指示: カラーは白黒に、傾きは補正してから掲載する）。

- カラーのスキャン（colorcheck.py の判定）は、グレーにして紙の黄ばみを白に寄せる
- 各ページの傾きを測り、DESKEW_MIN 度以上なら回転して補正する（ImageMagick の -deskew）
- --erase-pencil を付けたときは、鉛筆の書き込みなど薄い手書きの跡を控えめに消す（2026-12-13 運営者の指示）。
  グレーのページで、明るさ PENCIL_WHITE 以上の画素を白にする。印刷の音符・記号・指番号・強弱（濃い黒）は残る。
  白黒 2 値のスキャンは鉛筆と印刷の区別がつかないので触らない。消しすぎていないか、直す前と後を数ページ見比べて検品すること
- どれも不要なファイルは、そのまま（変更しない）
- ページの大きさ（寸法）は元の PDF と同じにする。解像度はスキャンの解像度（上限 400dpi）
- 元のファイルは変更しない。出力は別ファイル（同じファイル名で別のフォルダ）

使い方: python clean_scan.py <入力PDF> <出力フォルダ> [--erase-pencil]
出力: 変更した場合だけ JSON（何をしたか・元の SHA-256）を標準出力に出す
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import tempfile

import img2pdf

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "score-migration"))
import colorcheck  # noqa: E402

DESKEW_MIN = 0.5  # 度。これ未満の傾きは直さない（直すと線がわずかににじむだけで得が無い）
DESKEW_MAX = 3.0  # 度。これを超える値は表紙の飾りなどの誤検出とみなして直さない
PENCIL_WHITE = "60%"  # これより明るい灰色（薄い鉛筆・紙のしみ）を白にする。上げるほど控えめ（消える量が減る）


def run(cmd: list[str]) -> str:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=600, check=True).stdout


def page_info(pdf: str) -> list[tuple[float, float]]:
    # 各ページの寸法（pt）
    # 表示される向きの寸法（/Rotate が 90°・270° のページは縦横を入れ替える。描画結果はその向きになるため）
    out = run(["pdfinfo", "-f", "1", "-l", "100000", pdf])
    sizes, rots = [], []
    for line in out.splitlines():
        if line.startswith("Page") and "size:" in line:
            parts = line.split("size:")[1].split()
            sizes.append((float(parts[0]), float(parts[2])))
        elif line.startswith("Page") and "rot:" in line:
            rots.append(int(line.split("rot:")[1].split()[0]) % 360)
    return [(h, w) if (rots[i] if i < len(rots) else 0) in (90, 270) else (w, h) for i, (w, h) in enumerate(sizes)]


def scan_ppi(pdf: str, page: int) -> int:
    rows = run(["pdfimages", "-list", "-f", str(page), "-l", str(page), pdf]).splitlines()[2:]
    ppis = [int(r.split()[12]) for r in rows if len(r.split()) > 13 and r.split()[12].isdigit()]
    return min(max(ppis or [300]), 400)


def angle_of(png: str) -> float:
    a = run(["convert", png, "-deskew", "40%", "-format", "%[deskew:angle]", "info:"]).strip()
    try:
        return float(a)
    except ValueError:
        return 0.0


def bilevel(pdf: str, page: int) -> bool:
    rows = run(["pdfimages", "-list", "-f", str(page), "-l", str(page), pdf]).splitlines()[2:]
    return bool(rows) and all(r.split()[7] == "1" for r in rows if len(r.split()) > 7)


def main() -> int:
    args_in = [a for a in sys.argv[1:] if not a.startswith("--")]
    erase_pencil = "--erase-pencil" in sys.argv[1:]
    src, out_dir = args_in[0], args_in[1]
    col = colorcheck.inspect(src)
    sizes = page_info(src)
    with tempfile.TemporaryDirectory() as tmp:
        # まず傾きを測る（低解像度で速く）
        angles = []
        for i in range(1, len(sizes) + 1):
            stem = os.path.join(tmp, f"m{i}")
            run(["pdftoppm", "-r", "100", "-gray", "-f", str(i), "-l", str(i), "-singlefile", "-png", src, stem])
            angles.append(angle_of(stem + ".png"))
            os.remove(stem + ".png")
        fix_pages = [i + 1 for i, a in enumerate(angles) if DESKEW_MIN <= abs(a) <= DESKEW_MAX]
        # 鉛筆の跡を消すのは、2 値ではないページだけ（2 値は鉛筆と印刷の区別がつかない）
        pencil_pages = [i for i in range(1, len(sizes) + 1) if erase_pencil and (col.get("color") or not bilevel(src, i))]
        if not col.get("color") and not fix_pages and not pencil_pages:
            return 0
        # 作り直すページ: カラーなら全ページ、そうでなければ傾いたページと鉛筆を消すページだけ（ほかのページは元のまま残す）
        redo = list(range(1, len(sizes) + 1)) if col.get("color") else sorted(set(fix_pages) | set(pencil_pages))
        images = {}
        for i in redo:
            ppi = scan_ppi(src, i)
            stem = os.path.join(tmp, f"p{i}")
            run(["pdftoppm", "-r", str(ppi), "-gray", "-f", str(i), "-l", str(i), "-singlefile", "-png", src, stem])
            png = stem + ".png"
            w_pt, h_pt = sizes[i - 1]
            W, H = round(w_pt / 72 * ppi), round(h_pt / 72 * ppi)
            ops = []
            if i in fix_pages:
                ops += ["-background", "white", "-deskew", "40%", "+repage"]
            if i in pencil_pages:
                # 薄い灰色（鉛筆の書き込み）を白に。濃い印刷は残す。カラーの -level より先にかけ、元の明るさで判定する
                ops += ["-white-threshold", PENCIL_WHITE]
            if col.get("color"):
                # 紙の黄ばみ（明るい灰色）を白に、インクを黒に寄せる
                ops += ["-level", "8%,82%"]
            # 回転で広がった分を元の寸法に戻す（中央で切り抜く）
            ops += ["-gravity", "center", "-background", "white", "-extent", f"{W}x{H}"]
            if bilevel(src, i) and not col.get("color"):
                # もとが白黒 2 値のスキャンは 2 値（CCITT G4）のまま保つ。ファイルが大きくならない
                out = stem + "-o.tif"
                run(["convert", png, *ops, "-threshold", "55%", "-type", "bilevel", "-compress", "Group4", out])
            else:
                out = stem + "-o.jpg"
                run(["convert", png, *ops, "-quality", "80", out])
            images[i] = (out, w_pt, h_pt)
            os.remove(png)
        os.makedirs(out_dir, exist_ok=True)
        dst = os.path.join(out_dir, os.path.basename(src))
        # ページを組み立てる: 作り直したページは新しい画像、それ以外は元の PDF のページをそのまま使う
        args = []
        for i in range(1, len(sizes) + 1):
            if i in images:
                img, w_pt, h_pt = images[i]
                p = os.path.join(tmp, f"o{i}.pdf")
                with open(p, "wb") as f:
                    f.write(img2pdf.convert(img, layout_fun=img2pdf.get_layout_fun((w_pt, h_pt))))
                args += [p, "1"]
            else:
                args += [src, str(i)]
        run(["qpdf", "--empty", "--pages", *args, "--", dst])
    print(json.dumps({
        "file": os.path.basename(src),
        "original_sha256": hashlib.sha256(open(src, "rb").read()).hexdigest(),
        "grayscale": bool(col.get("color")),
        "deskewed_pages": fix_pages,
        "pencil_erased_pages": pencil_pages,
        "max_angle": round(max((abs(a) for a in angles), default=0), 2),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
