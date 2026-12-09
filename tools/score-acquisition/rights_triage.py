"""楽譜の権利確認の一次仕分け（2026-12-08）。カタログの各版を、記録済みの証拠から 3 段階に分ける。

これは承認の代わりではない。rights.status は変えない（権利ステータスの変更は運営者の承認が必要）。
運営者が確認する順番を決めるための一覧を作る。

- 公有の可能性が高い: IMSLP 由来で、出版が 1925 年以前（「n.d.(ca.1890)」なども含む）、または IMSLP の表示が Public Domain
- 要確認: 出版年が分からない／1926 年以降の版／20 世紀の校訂版（全集版など）／出典が旧サイトだけで特定できない
- 要確認（優先）: 現代の浄書（LilyPond・MuseScore・Finale・Sibelius・配布サイト）、
                    EU などで作曲者の保護期間中（没後 70 年未満）、1930 年以降の © 表記

作曲者: 日本では、1967 年以前に亡くなった作曲者の作品は保護期間が終わっている（2018 年の延長は遡らない。
戦時加算を足しても、収録作曲者で最も遅い 1962 年没でも 2023 年までに満了）。EU は没後 70 年。
版: 日本には版面（組版）そのものの権利はない。編者・校訂者の創作的な寄与（校訂・運指など）は著作物になりうる。

  python tools/score-acquisition/rights_triage.py   # docs/score-acquisition/rights-triage.md と rights-triage.json を作る
"""
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAT = ROOT / "frontend/src/data/scores/catalog.json"
COMP = ROOT / "frontend/src/data/scores/composers.json"
OUT_MD = ROOT / "docs/score-acquisition/rights-triage.md"
OUT_JSON = ROOT / "docs/score-acquisition/rights-triage.json"
# 広告を出さない作品（「要確認（優先）」の版がある作品。2026-12-09 AdSense の審査対策。公開・非公開とは別）
AD_EXCLUDED = ROOT / "frontend/src/data/scores/adExcludedWorks.json"
THIS_YEAR = date.today().year

MODERN = re.compile(r"lilypond|musescore|finale|sibelius|dorico|free-scores|8notes|musopen|noteflight", re.I)
COPY_YEAR = re.compile(r"(?:©|\(c\)|copyright)\s*((?:19[3-9]\d)|(?:20\d\d))", re.I)
EDITORIAL = re.compile(r"全集版|国立音楽出版|Muzgiz|Henle|Bärenreiter|Barenreiter|Wiener Urtext|International Music|校訂|edited by|ed\. by", re.I)


def pub_year(text: str) -> int | None:
    """出版情報から年を拾う（[1870]・ca.1890・1905 など。最も古い年＝元の出版年とみなす）"""
    years = [int(y) for y in re.findall(r"(?<!\d)(1[6-9]\d\d|20[0-2]\d)(?!\d)", text)]
    return min(years) if years else None


def classify(work: dict, ed: dict, comp: dict) -> tuple[str, list[str]]:
    ev = " / ".join(ed["rights"].get("evidence") or [])
    reasons: list[str] = []
    level = "要確認"
    died = int(str(comp.get("died") or "0")[:4] or 0)
    if died and died + 70 >= THIS_YEAR:
        reasons.append(f"作曲者の没年 {died}: EU などでは {died + 70} 年まで保護期間（日本では満了）")
    if MODERN.search(ev):
        reasons.append("現代の浄書・配布サイトの PDF（浄書者・配布元の利用条件を確認）")
    m = COPY_YEAR.search(ev)
    if m:
        reasons.append(f"© {m.group(1)} の表記")
    if reasons:
        return "要確認（優先）", reasons

    src = ed["source"]["type"]
    pub = next((s for s in ed["rights"].get("evidence") or [] if s.startswith("出版情報")), "")
    y = pub_year(pub)
    if EDITORIAL.search(ev):
        return "要確認", ["20 世紀の校訂版・全集版の可能性（編者・校訂者の寄与を確認）" + (f"。出版年 {y}" if y else "")]
    if src == "imslp":
        if "Public Domain" in ev:
            return "公有の可能性が高い", ["IMSLP の表示が Public Domain" + (f"、出版 {y}" if y else "")]
        if y and y <= 1925:
            return "公有の可能性が高い", [f"IMSLP 由来・出版 {y}" + ("（復刻版。復刻で加わった創作がないか表紙を確認）" if "復刻" in ev else "")]
        if y:
            return "要確認", [f"出版 {y}（1926 年以降の版。編者の寄与を確認）"]
        return "要確認", ["IMSLP 由来だが出版年の記録がない（IMSLP のファイルページで確認）"]
    pubname = re.search(r"出版社: (\w+)", ev)
    return "要確認", ["旧サイトから移した版で、元の出典（IMSLP のファイル番号など）が記録されていない" + (f"。推定の出版社: {pubname.group(1)}" if pubname else "")]


def main() -> None:
    cat = json.loads(CAT.read_text())
    comps = {c["id"]: c for c in json.loads(COMP.read_text())}
    rows = []
    for w in cat["works"]:
        for ed in w["editions"]:
            level, reasons = classify(w, ed, comps[w["composerId"]])
            rows.append({"work": w["id"], "edition": ed["id"], "title": w["title"]["ja"], "composer": (comps[w["composerId"]].get("short") or comps[w["composerId"]]["name"])["ja"],
                         "source": ed["source"]["type"], "status": ed["rights"]["status"], "level": level, "reasons": reasons})
    order = {"要確認（優先）": 0, "要確認": 1, "公有の可能性が高い": 2}
    rows.sort(key=lambda r: (order[r["level"]], r["composer"], r["title"]))
    counts = Counter(r["level"] for r in rows)
    OUT_JSON.write_text(json.dumps({"generated": str(date.today()), "counts": counts, "rows": rows}, ensure_ascii=False, indent=1) + "\n")
    AD_EXCLUDED.write_text(json.dumps({
        "_note": "広告（AdSense）を出さない作品。権利の一次仕分け（docs/score-acquisition/rights-triage.json）で「要確認（優先）」の版がある作品。公開・非公開とは別（rights.status は変えない）。tools/score-acquisition/rights_triage.py で再作成",
        "generated": str(date.today()),
        "works": sorted({r["work"] for r in rows if r["level"] == "要確認（優先）"}),
    }, ensure_ascii=False, indent=1))
    lines = [
        "# 楽譜の権利確認の一次仕分け",
        "",
        f"作成: {date.today()}（`tools/score-acquisition/rights_triage.py` で再作成できる）。**承認ではない。** rights.status は変えていない（変更は運営者の承認が必要）。",
        "",
        "| 区分 | 版の数 | 運営者の作業 |",
        "| --- | --- | --- |",
        f"| 要確認（優先） | {counts['要確認（優先）']} | 理由を見て、公開を続けるか判断する |",
        f"| 要確認 | {counts['要確認']} | 出典（IMSLP のファイル番号・出版年・編者）を確かめてから承認する |",
        f"| 公有の可能性が高い | {counts['公有の可能性が高い']} | 表紙で出版社・年を確かめて承認する（短時間で済む） |",
        "",
        "判断の前提: 日本では 1967 年以前に没した作曲者の作品は保護期間満了。日本には版面（組版）の権利はないが、編者・校訂者の創作的な寄与は著作物になりうる。EU は作曲者の没後 70 年。",
        "",
    ]
    for lv in ["要確認（優先）", "要確認", "公有の可能性が高い"]:
        lines += [f"## {lv}（{counts[lv]}）", "", "| 作曲者 | 作品 | 版 | 理由 |", "| --- | --- | --- | --- |"]
        for r in rows:
            if r["level"] == lv:
                lines.append(f"| {r['composer']} | {r['title']} | `{r['edition']}` | {'；'.join(r['reasons'])} |")
        lines.append("")
    OUT_MD.write_text("\n".join(lines))
    print(dict(counts))


if __name__ == "__main__":
    main()
