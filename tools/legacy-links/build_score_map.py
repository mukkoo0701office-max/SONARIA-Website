#!/usr/bin/env python3
"""旧サイト（Jimdo）の楽譜の記事 → STRAURA の同じ作品のページ、の対応表を作る。

使い方（リポジトリのいちばん上で）：
  python3 tools/legacy-links/build_score_map.py           # 対応表を作り直し、ウィジェットに埋め込む
  python3 tools/legacy-links/build_score_map.py --check   # 埋め込みと対応表がそろっているか・行き先の作品があるかだけ確かめる（CI 用）

対応の取り方（docs/legacy-site/MIGRATION_WIDGET.md の「曲ごとの案内」）：
  1. 旧サイトの記事の一覧は、ウィジェットの AUTO_PLACE.paths（楽譜の記事164件＋倉庫ページ9件）
  2. 候補は、catalog.json の版の oldSiteUrl（移行のときに記録した元の記事）がその記事と同じ作品。
     サイトに作品ページがある作品（権利の状態が approved か pending の版にファイルがある）だけ
  3. 記事の題名（URL の最後の部分）と照らし合わせる
       - 作曲家：題名に、その作品の作曲家の名前（composers.json の short・aliases）が入っていること
       - 番号：題名の作品番号（op・K・D・BWV・RV）と「第N番」が、作品の番号・題名と食い違わないこと
  4. 1つの記事に候補が2つ以上残ったら、題名の番号が合う方を選ぶ。決めきれなければ対応させない
  5. 確かさ「高」だけを案内に使う。それ以外（倉庫ページ・候補なし・食い違い）は、今までどおり楽譜ライブラリの入口へ
旧サイトそのものは読みに行かない（catalog.json の記録と記事の URL だけで決める）。
"""
import argparse
import json
import re
import sys
import unicodedata
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WIDGET = ROOT / "frontend/public/widgets/legacy-migration.js"
MAP_JSON = ROOT / "frontend/public/widgets/legacy-score-map.json"
CATALOG = ROOT / "frontend/src/data/scores/catalog.json"
COMPOSERS = ROOT / "frontend/src/data/scores/composers.json"
BEGIN = "  // <legacy-score-map> この区切りの中は tools/legacy-links/build_score_map.py が書く。手で直さない"
END = "  // </legacy-score-map>"
# サイトに作品ページができる条件（frontend/src/data/scores/catalog.ts の visibleStatuses と同じ。決定 0004）
VISIBLE_STATUSES = {"approved", "pending"}


def is_public(w: dict) -> bool:
    """権利の状態が approved か pending で、ファイルが1つ以上ある版を持つ作品だけが、サイトに作品ページを持つ。"""
    return any(e.get("rights", {}).get("status") in VISIBLE_STATUSES and e.get("assets") for e in w.get("editions", []))


def norm(s: str) -> str:
    """全角→半角、小文字、記号と空白を取る（「サン-サーンス」と「サンサーンス」をそろえる）。"""
    s = unicodedata.normalize("NFKC", s).lower()
    return re.sub(r"[\s\-・･.,、。・‐–—()（）「」《》'\"]", "", s)


def auto_paths(js: str) -> list:
    m = re.search(r"var AUTO_PLACE = \{ variant: \"scores\", paths: (\[.*?\]) \};", js)
    if not m:
        raise SystemExit("ウィジェットの AUTO_PLACE.paths が見つからない")
    return json.loads(m.group(1))


def old_path(url: str) -> str:
    p = urllib.parse.unquote(urllib.parse.urlparse(url).path)
    return p if p.endswith("/") else p + "/"


def slug_of(path: str) -> str:
    parts = [x for x in path.strip("/").split("/") if x]
    # /年/月/日/題名/（同じ題名の2本目の記事は /年/月/日/題名/数字/）
    words = [x for x in parts[3:] if not x.isdigit()] if len(parts) > 3 else parts
    return words[0] if words else ""


NUM_RE = {
    "op": r"op\.?\s*-?\s*(\d+)",
    "k": r"(?<![a-z])kv?\s*-?\s*(\d+)",
    "d": r"(?<![a-z])d\s*-?\s*(\d+)",
    "bwv": r"bwv\s*-?\s*(\d+)",
    "rv": r"rv\s*-?\s*(\d+)",
}


def slug_numbers(slug: str) -> dict:
    s = unicodedata.normalize("NFKC", slug).lower()
    out = {}
    for t, rx in NUM_RE.items():
        nums = re.findall(rx, s)
        if nums:
            out[t] = set(nums)
    nth = re.findall(r"第\s*(\d+)\s*番", s) + re.findall(r"no\.?\s*-?\s*(\d+)", s)
    if nth:
        out["nth"] = set(nth)
    return out


def work_numbers(w: dict) -> dict:
    out = {}
    for c in w.get("catalog", []):
        t = c.get("type")
        if t in NUM_RE:
            out.setdefault(t, set()).update(re.findall(r"\d+", c.get("value", "")))
    title = unicodedata.normalize("NFKC", w["title"]["ja"] + " " + w["title"]["en"]).lower()
    nth = re.findall(r"第\s*(\d+)\s*番", title) + re.findall(r"no\.?\s*(\d+)", title)
    if nth:
        out["nth"] = set(nth)
    return out


def numbers_agree(sn: dict, wn: dict) -> tuple:
    """(食い違いが無いか, 合った番号の数)。両方にある種類だけを比べる。"""
    hits = 0
    for t, nums in sn.items():
        if t in wn:
            if nums & wn[t]:
                hits += 1
            elif t != "nth":
                return False, 0
            else:
                # 「第N番」は、題名に複数の番号がある記事（第1・2・3・5番 など）があるので、合わなければ食い違いとする
                return False, 0
    return True, hits


def composer_in_slug(w: dict, composers: dict, slug_n: str) -> bool:
    c = composers.get(w["composerId"])
    if not c:
        return False
    names = {c["short"]["ja"], c["short"]["en"], *c.get("aliases", [])}
    return any(norm(n) and norm(n) in slug_n for n in names)


def build() -> dict:
    js = WIDGET.read_text(encoding="utf-8")
    paths = auto_paths(js)
    works = json.loads(CATALOG.read_text(encoding="utf-8"))["works"]
    composers = {c["id"]: c for c in json.loads(COMPOSERS.read_text(encoding="utf-8"))}
    by_old = {}
    for w in works:
        if not is_public(w):
            continue  # 作品ページが無い（非公開の）作品へは案内しない
        for e in w["editions"]:
            if e.get("oldSiteUrl"):
                by_old.setdefault(old_path(e["oldSiteUrl"]), {})[w["id"]] = w

    entries = {}
    for path in paths:
        slug = slug_of(path)
        slug_n = norm(slug)
        if "倉庫" in slug:
            entries[path] = {"work": None, "confidence": "対象外", "reason": "楽譜倉庫（一覧）のページ。入口へ案内"}
            continue
        cands = list(by_old.get(path, {}).values())
        if not cands:
            entries[path] = {"work": None, "confidence": "低", "reason": "移行の記録（oldSiteUrl）が無い。STRAURA に無いか、別の記事。入口へ案内"}
            continue
        sn = slug_numbers(slug)
        ok = []
        notes = []
        for w in cands:
            if not composer_in_slug(w, composers, slug_n):
                notes.append(f"{w['id']}: 作曲家が題名と合わない")
                continue
            agree, hits = numbers_agree(sn, work_numbers(w))
            if not agree:
                notes.append(f"{w['id']}: 番号が題名と食い違う")
                continue
            ok.append((hits, w))
        if not ok:
            entries[path] = {"work": None, "confidence": "低", "reason": "候補が題名と合わない（" + "／".join(notes) + "）。入口へ案内"}
            continue
        ok.sort(key=lambda x: -x[0])
        if len(ok) > 1 and ok[0][0] == ok[1][0]:
            entries[path] = {"work": None, "confidence": "低", "reason": "候補が2つ以上で決めきれない（" + "・".join(w["id"] for _, w in ok) + "）。入口へ案内"}
            continue
        w = ok[0][1]
        c = composers[w["composerId"]]
        entries[path] = {
            "work": w["id"],
            "confidence": "高",
            "reason": "移行の記録あり・作曲家が一致" + ("・番号が一致" if ok[0][0] else "・題名に番号なし（食い違いなし）"),
            "label": f"{c['short']['ja']}「{w['title']['ja']}」",
        }
    return {
        "_説明": "旧サイト（Jimdo）の楽譜の記事 → STRAURA の作品 ID。tools/legacy-links/build_score_map.py が作る。確かさ「高」だけがウィジェットの曲ごとの案内に使われる",
        "entries": entries,
    }


def embed(js: str, data: dict) -> str:
    high = {p: {"w": e["work"], "t": e["label"]} for p, e in data["entries"].items() if e["confidence"] == "高"}
    block = BEGIN + "\n  var WORK_MAP = " + json.dumps(high, ensure_ascii=False, sort_keys=True) + ";\n" + END
    if BEGIN in js:
        return re.sub(re.escape(BEGIN) + r".*?" + re.escape(END), lambda m: block, js, flags=re.S)
    raise SystemExit("ウィジェットに対応表の区切り（<legacy-score-map>）が無い")


def missing_targets(data: dict, works: list) -> list:
    """行き先のうち、サイトに作品ページが無いもの（カタログに無い・非公開）。"""
    public = {w["id"] for w in works if is_public(w)}
    return [e["work"] for e in data["entries"].values() if e["work"] and e["work"] not in public]


def check() -> None:
    data = json.loads(MAP_JSON.read_text(encoding="utf-8"))
    js = WIDGET.read_text(encoding="utf-8")
    if embed(js, data) != js:
        raise SystemExit("ウィジェットに埋め込んだ対応表が legacy-score-map.json とそろっていない。build_score_map.py を実行する")
    gone = missing_targets(data, json.loads(CATALOG.read_text(encoding="utf-8"))["works"])
    if gone:
        raise SystemExit("対応表の行き先の作品が、カタログに無いか非公開（案内がリンク切れになる）: " + ", ".join(gone) + "。build_score_map.py を実行する")
    missing = set(auto_paths(js)) - set(data["entries"])
    if missing:
        raise SystemExit("AUTO_PLACE にあって対応表に無い記事がある。build_score_map.py を実行する")
    print("ok")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.check:
        check()
        return
    data = build()
    MAP_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    WIDGET.write_text(embed(WIDGET.read_text(encoding="utf-8"), data), encoding="utf-8")
    conf = {}
    for e in data["entries"].values():
        conf[e["confidence"]] = conf.get(e["confidence"], 0) + 1
    print(f"記事 {len(data['entries'])} 件：" + "・".join(f"{k} {v}" for k, v in sorted(conf.items())))


if __name__ == "__main__":
    sys.exit(main())
