#!/usr/bin/env python3
"""
管理人が IMSLP から楽譜をダウンロードするための「まとめ開き」スクリプト（AppleScript）を作る。

- 管理人の Mac の Safari で、パートのページ（Special:ImagefromIndex/<番号>）を別ウィンドウで開いて画面に並べる。
  開くのは管理人本人の操作（スクリプトエディタで実行）で、ダウンロードのクリックも管理人がする。
  Claude が IMSLP にアクセスするのではない（IMSLP の robots.txt はボットによる ImagefromIndex へのアクセスを禁じている）
- PC の負荷を抑えるため、一度に開くのは BATCH 個まで。終わったらボタン 1 つで今のウィンドウを閉じて次を開く
- ウィンドウは同じ大きさで、重ならないように並べる（隠れたウィンドウは Safari がカウントダウンを止めることがあるため。
  リンクの位置もそろうのでマウスの移動が少ない）
- 最後に、ダウンロードフォルダの対象ファイル（IMSLP<番号>-…）だけを zip にしてデスクトップに置く

使い方: python make_opener.py <list.json> <出力.applescript> [--batch 12]
list.json: [{"title": "シューマン／ピアノ五重奏曲 Op.44", "files": [{"label": "Vn1", "n": "228047"}, ...]}, ...]
"""
from __future__ import annotations

import argparse
import json
from datetime import date


def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace('"', '\\"')


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--batch", type=int, default=12)
    a = ap.parse_args()
    works = json.load(open(a.src, encoding="utf-8"))
    items = [(w["title"], f["label"], str(f["n"])) for w in works for f in w["files"]]
    n = len(items)
    zipname = f"IMSLP_{date.today():%Y%m%d}.zip"
    lines = [
        "-- 楽譜まとめ開き（Safari）",
        f"-- {len(works)} 曲・{n} ファイル。一度に {a.batch} 個ずつ別ウィンドウで開きます",
        "-- 使い方: このファイルをダブルクリック →「スクリプトエディタ」の ▶（実行）を押す",
        "-- 初回だけ「スクリプトエディタが Safari / Finder を操作しようとしています」→「OK」",
        "",
        "set theURLs to {}",
        "set theNames to {}",
    ]
    last = None
    for title, label, num in items:
        if title != last:
            lines.append(f"-- {title}")
            last = title
        lines.append(f'set end of theURLs to "https://imslp.org/wiki/Special:ImagefromIndex/{num}"')
        lines.append(f'set end of theNames to "{esc(title)}　{esc(label)}"')
    lines.append("set theNumbers to {" + ", ".join(f'"{num}"' for _, _, num in items) + "}")
    lines += [
        f"set batchSize to {a.batch}",
        "set n to count of theURLs",
        "",
        "display dialog \"" + f"{n} ファイルを {a.batch} 個ずつ開きます。" + "\" & return & return & ¬",
        "\t\"・各ウィンドウで 15 秒待つと出るリンクを、option キーを押しながらクリックすると、表示せずにそのままダウンロードされます\" & return & ¬",
        "\t\"・最初の 1 枚で注意書き（disclaimer）が出たら同意してください\" ¬",
        "\tbuttons {\"やめる\", \"開始\"} default button \"開始\" with title \"楽譜まとめ開き\"",
        "if button returned of result is \"やめる\" then return",
        "",
        "tell application \"Finder\" to set screenBounds to bounds of window of desktop",
        "set screenW to item 3 of screenBounds",
        "set screenH to (item 4 of screenBounds) - 25",
        "-- 1 回分（最大 batchSize 個）を、同じ大きさのマスに並べる（数が少なければ大きいマスにする）",
        "set m to batchSize",
        "if n < m then set m to n",
        "set cols to ((m * screenW / screenH) ^ 0.5) div 1",
        "if cols * cols < (m * screenW / screenH) then set cols to cols + 1",
        "if cols < 1 then set cols to 1",
        "set rows to (m + cols - 1) div cols",
        "set cellW to screenW div cols",
        "set cellH to screenH div rows",
        "",
        "set startIndex to 1",
        "repeat while startIndex ≤ n",
        "\tset endIndex to startIndex + batchSize - 1",
        "\tif endIndex > n then set endIndex to n",
        "\tset opened to {}",
        "\ttell application \"Safari\"",
        "\t\tactivate",
        "\t\trepeat with i from startIndex to endIndex",
        "\t\t\tset k to i - startIndex",
        "\t\t\tset x to (k mod cols) * cellW",
        "\t\t\tset y to 25 + (k div cols) * cellH",
        "\t\t\tmake new document with properties {URL:item i of theURLs}",
        "\t\t\tset bounds of front window to {x, y, x + cellW, y + cellH}",
        "\t\t\tset end of opened to id of front window",
        "\t\tend repeat",
        "\tend tell",
        "\tset msg to \"\" & startIndex & \"〜\" & endIndex & \" / \" & n & \" を開きました\" & return & return & \"(\" & item startIndex of theNames & \" から)\"",
        "\tif endIndex < n then",
        "\t\tset btn to button returned of (display dialog msg & return & return & \"ダウンロードが終わったら「次へ」。今のウィンドウを閉じて次を開きます\" buttons {\"ここでやめる\", \"次へ\"} default button \"次へ\" with title \"楽譜まとめ開き\")",
        "\telse",
        "\t\tset btn to button returned of (display dialog msg & return & return & \"ダウンロードが終わったら「完了」。ウィンドウを閉じて zip を作ります\" buttons {\"完了\"} default button \"完了\" with title \"楽譜まとめ開き\")",
        "\tend if",
        "\t-- このスクリプトで開いたウィンドウだけを閉じる（ほかのウィンドウには触れない）",
        "\ttell application \"Safari\"",
        "\t\trepeat with wid in opened",
        "\t\t\ttry",
        "\t\t\t\tclose (first window whose id is (contents of wid))",
        "\t\t\tend try",
        "\t\tend repeat",
        "\tend tell",
        "\tif btn is \"ここでやめる\" then exit repeat",
        "\tset startIndex to endIndex + 1",
        "end repeat",
        "",
        "-- ダウンロードフォルダから、今回の番号のファイルだけを zip にしてデスクトップに置く",
        "set pats to \"\"",
        "repeat with num in theNumbers",
        "\tset pats to pats & \" IMSLP\" & num & \"-*.pdf\"",
        "end repeat",
        f"set zipPath to (POSIX path of (path to desktop folder)) & \"{zipname}\"",
        "set dl to POSIX path of (path to downloads folder)",
        "set cmd to \"cd \" & quoted form of dl & \" && ls\" & pats & \" 2>/dev/null | sort -u | zip -q -j \" & quoted form of zipPath & \" -@ ; ls\" & pats & \" 2>/dev/null | sort -u | wc -l\"",
        "set got to (do shell script cmd) as integer",
        "set missing to {}",
        "repeat with i from 1 to n",
        "\tset num to item i of theNumbers",
        "\tif (do shell script \"cd \" & quoted form of dl & \" && ls IMSLP\" & num & \"-*.pdf 2>/dev/null | wc -l\") as integer = 0 then set end of missing to item i of theNames",
        "end repeat",
        "set AppleScript's text item delimiters to return",
        "if (count of missing) = 0 then",
        f"\tdisplay dialog \"全 \" & n & \" ファイルをデスクトップの {zipname} にまとめました。チャットに添付してください\" buttons {{\"OK\"}} default button \"OK\" with title \"楽譜まとめ開き\"",
        "else",
        f"\tdisplay dialog \"\" & got & \" ファイルをデスクトップの {zipname} にまとめました。\" & return & \"まだ無いもの:\" & return & (missing as text) buttons {{\"OK\"}} default button \"OK\" with title \"楽譜まとめ開き\"",
        "end if",
        "try",
        "\ttell application \"Finder\"",
        "\t\treveal (POSIX file zipPath as alias)",
        "\t\tactivate",
        "\tend tell",
        "end try",
    ]
    open(a.out, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(n, "files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
