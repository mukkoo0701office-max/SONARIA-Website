"""受け入れ前の作品について、IMSLP の作品ページ（題名・作曲年・初版・献呈・編成）と、手元のファイル番号が載っている版の記載を集める（GitHub Actions 専用）。

- 読むのは IMSLP の API（api.php の query と parse）だけ。PDF は取らない。1 リクエストごとに 3 秒あける
- 作品ページは、作曲者のカテゴリの作品一覧から作品番号と題名の語で候補を選び、手元のファイル番号が実際に載っているページだけを採用する
  （載っていなければ見つからないと記録する。推測で決めない）

使い方: python imslp_page_facts.py --spec spec.json --out facts.json
spec.json: [{"key": "...", "cat": "Bruch, Max", "op": "42", "words": "Romance", "nums": ["219438"]}, {"key": "...", "page": "ページ名", "nums": [...]}]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "score-migration"))
from imslp_facts import parse_fields  # noqa: E402
from imslp_files import API, DELAY, editions_from_html, session  # noqa: E402

MAX_PAGES = 10
_last = 0.0


def get(params: dict) -> dict:
    global _last
    for i in range(3):
        wait = DELAY * (1 + 4 * i) - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        try:
            r = session.get(API, params={**params, "format": "json"}, timeout=90)
            if r.ok:
                return r.json()
        except Exception as e:  # noqa: BLE001
            print("  再試行", type(e).__name__)
        finally:
            _last = time.time()
    return {}


def fold(s: str) -> str:
    return unicodedata.normalize("NFKD", (s or "").replace("ß", "ss").replace("ł", "l")).encode("ascii", "ignore").decode().lower()


def members(cat: str, cache: dict) -> list[str]:
    if cat not in cache:
        out, cont = [], {}
        for _ in range(12):
            j = get({"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat, "cmlimit": 500, "cmnamespace": 0, **cont})
            out += [m["title"] for m in (j.get("query") or {}).get("categorymembers", [])]
            cont = j.get("continue") or j.get("query-continue", {}).get("categorymembers") or {}
            if not cont:
                break
        cache[cat] = out
        print(f"カテゴリ {cat}: {len(out)}")
    return cache[cat]


def rank(title: str, op: str, words: str) -> float:
    t = fold(title)
    head = t.rsplit("(", 1)[0]
    score = 0.0
    if op and re.search(r"op\.?\s*" + re.escape(op.lower()) + r"(?![\da-z])", head):
        score += 5
    for w in set(re.findall(r"[a-z]{3,}|\d+", fold(words))):
        if re.search(r"(?<![a-z\d])" + w + r"(?![a-z\d])", head):
            score += 1.5 if w.isdigit() else 1
        elif len(w) > 4 and w[:5] in head:
            score += 0.5
    return score - len(head) / 500


def norm(n: str) -> str:
    return n.lstrip("0")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--spec", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    spec = json.load(open(a.spec, encoding="utf-8"))
    out = json.load(open(a.out, encoding="utf-8")) if os.path.exists(a.out) else {}
    pages: dict[str, dict] = {}
    cats: dict[str, list[str]] = {}

    def page(title: str) -> dict:
        if title not in pages:
            p = get({"action": "parse", "page": title, "prop": "text|wikitext", "redirects": 1}).get("parse") or {}
            html = (p.get("text") or {}).get("*", "")
            pages[title] = {"title": p.get("title") or title, "ok": bool(html), "fields": parse_fields((p.get("wikitext") or {}).get("*", "")), "eds": editions_from_html(html) if html else []}
        return pages[title]

    for s in spec:
        if out.get(s["key"], {}).get("status") == "found":
            continue
        want = {norm(n) for n in s["nums"]}
        if s.get("page"):
            cand = [s["page"].replace("_", " ")]
        else:
            ms = members(s["cat"], cats)
            score = {t: rank(t, s.get("op", ""), s.get("words", "")) for t in ms}
            cand = [t for t in sorted(ms, key=lambda t: -score[t])[:MAX_PAGES] if score[t] > 0.4]
        hits, got = [], set()
        for t in cand:
            p = page(t)
            eds = [dict(e, files=[f for f in e["files"] if norm(f["id"]) in want]) for e in p["eds"] if any(norm(f["id"]) in want for f in e["files"])]
            if eds:
                hits.append({"page": p["title"], "url": "https://imslp.org/wiki/" + p["title"].replace(" ", "_"), "fields": p["fields"], "editions": eds})
                got |= {norm(f["id"]) for e in eds for f in e["files"]}
            if got >= want:
                break
        out[s["key"]] = {"status": "found" if got >= want else "partial" if got else "not_found", "ja": s["ja"], "missing": sorted(want - got), "pages": hits, **({} if got >= want else {"tried": cand})}
        print(s["key"], out[s["key"]]["status"], [h["page"] for h in hits] or cand[:3], sorted(want - got))
        with open(a.out, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
    st: dict[str, int] = {}
    for v in out.values():
        st[v["status"]] = st.get(v["status"], 0) + 1
    print(json.dumps(st))
    return 0


if __name__ == "__main__":
    sys.exit(main())
