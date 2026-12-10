"""作品の一覧（作曲者・曲名の検索語）から、IMSLP の作品ページ名を探して、imslp_files.py のキュー形式にする（GitHub Actions 専用）。

- 読むのは IMSLP の API（api.php の action=query&list=search）だけ。1 リクエストごとに 3 秒あける
- 候補は「題名に作曲者の『（姓, 名）』を含む」かつ「必須の語（作品番号など）をすべて含む」ページだけ。
  見つからなければ work_url を空にして「見つからない」と記録する（推測でページ名を作らない）
- 出力は imslp_files.py の --queue にそのまま渡せる形（items に id・composer・category・work_title・opus_catalog・work_url）

使い方: python imslp_find_pages.py --works works.json --out queue.json
works.json: [{"id": "holst-st-pauls-suite", "composer": "Holst", "title": "セントポール組曲 Op.29-2",
              "query": "St. Paul's Suite Holst", "must": ["Paul"], "category": "string_orchestra", "opus": ""}, ...]
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.parse

import requests

API = "https://imslp.org/api.php"
UA = "SONARIA-score-library/1.0 (edition file listing for site owner's manual download; contact via site owner)"
DELAY = 3.0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--works", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    works = json.load(open(a.works, encoding="utf-8"))
    s = requests.Session()
    s.headers["User-Agent"] = UA
    items = []
    for w in works:
        time.sleep(DELAY)
        hits: list[str] = []
        try:
            r = s.get(API, params={"action": "query", "list": "search", "srsearch": w["query"], "srnamespace": 0, "srlimit": 20, "format": "json"}, timeout=60)
            hits = [h["title"] for h in (r.json().get("query") or {}).get("search", [])] if r.ok else []
        except (requests.RequestException, ValueError):
            hits = []
        comp = f"({w['composer']},"
        picked = next((t for t in hits if comp in t and all(m.lower() in t.lower() for m in w.get("must", []))), "")
        print(w["id"], "->", picked or "見つからない", "| 候補:", hits[:5], flush=True)
        items.append({
            "id": w["id"], "composer": w["composer"], "category": w.get("category", "string_orchestra"),
            "work_title": w["title"], "opus_catalog": w.get("opus", ""),
            "work_url": f"https://imslp.org/wiki/{urllib.parse.quote(picked.replace(' ', '_'))}" if picked else "",
            "search_hits": hits[:10],
        })
    json.dump({"items": items}, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
