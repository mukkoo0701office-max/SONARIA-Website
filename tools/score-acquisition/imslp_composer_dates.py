"""作曲家の生没年月日を IMSLP の作曲家カテゴリのページから読む（GitHub Actions 専用）。

- 読むのは IMSLP の API（api.php の action=parse）だけ。1 リクエストごとに 3 秒あける
- ページの見出しにある「(生年月日 — 没年月日)」の表記をそのまま記録する。読めなければ空にする（推測で埋めない）
使い方: python imslp_composer_dates.py --names "Holst, Gustav" "Suk, Josef" --out composer_dates.json
"""
from __future__ import annotations

import argparse
import json
import re
import time

import requests

API = "https://imslp.org/api.php"
UA = "SONARIA-score-library/1.0 (composer dates check; contact via site owner)"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--names", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    s = requests.Session()
    s.headers["User-Agent"] = UA
    out = {}
    for name in a.names:
        time.sleep(3)
        text = ""
        try:
            r = s.get(API, params={"action": "parse", "page": "Category:" + name, "prop": "text", "format": "json"}, timeout=60)
            html = ((r.json().get("parse") or {}).get("text") or {}).get("*", "") if r.ok else ""
            text = re.sub(r"<[^>]+>", " ", html)
            text = re.sub(r"\s+", " ", text)
        except (requests.RequestException, ValueError):
            pass
        m = re.search(r"\(\s*(\d{1,2}\s+[A-Z][a-z]+\s+\d{4})\s*[—–-]+\s*(\d{1,2}\s+[A-Z][a-z]+\s+\d{4})\s*\)", text)
        out[name] = {"born": m.group(1) if m else "", "died": m.group(2) if m else "", "url": "https://imslp.org/wiki/Category:" + name.replace(" ", "_"), "excerpt": text[:300]}
        print(name, out[name]["born"], out[name]["died"], flush=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
