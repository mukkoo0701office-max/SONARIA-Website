#!/usr/bin/env python3
"""楽譜の権利の一次分類（Phase 0・PR 0-c）。

公開中の全版を「高・要確認・低」に分ける一覧を作る。**権利ステータス（rights.status）・公開の設定は変えない。**
判定の基準は既存の公開基準 `tools/score-migration/RIGHTS_CRITERIA.md`（日本と米国の両方で保護期間が終わっていること）を
そのまま使い、統合マスター仕様 v1.0（PR #93）で求められた地域差の参考として「没後 70 年の地域」の列を加える。

- 自動の一次分類であり、法的な判断ではない。公開の可否は管理者が版ごとに目視で決める（マスター仕様 §5）
- 著作権表記の年は OCR の文字から「Copyright／©／renewed」の直後の年だけを拾う（本文の数字を年と誤らないため）

使い方:
  python3 tools/score-rights/triage.py            # 一覧（CSV）と要約（Markdown）を docs/audits/ に書き出す
  python3 tools/score-rights/triage.py --check    # 書き出し済みの一覧が最新か確かめる（CI 用）
"""
from __future__ import annotations

import csv
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "frontend/src/data/scores/catalog.json"
COMPOSERS = ROOT / "frontend/src/data/scores/composers.json"
OUT_CSV = ROOT / "docs/audits/score-rights-triage-20261201.csv"
OUT_MD = ROOT / "docs/audits/SCORE_RIGHTS_TRIAGE_20261201.md"

# 基準の年（RIGHTS_CRITERIA.md 第 1・2 節）
JP_US_COMPOSER_DIED_BY = 1965  # 日本（没後 50 年＋戦時加算）を満たす没年
US_PUBLISHED_BY = 1930  # 米国で保護期間が終わっている出版年（1931 年以降は要確認）
LIFE70_DIED_BY = 1955  # 没後 70 年の地域で 2026 年に保護期間が終わっている没年

# RIGHTS_CRITERIA.md で「初版が 1931 年以降」「帰属に疑い」として保留と書かれている作品
KNOWN_HOLD = {
    "bartok-violin-concerto-2": "初版が 1931 年以降（RIGHTS_CRITERIA.md で保留）",
    "respighi-ancient-airs-and-dances": "第 3 組曲は 1932 年（RIGHTS_CRITERIA.md で保留）",
    "sibelius-andante-festivo": "弦楽版は 1931 年以降（RIGHTS_CRITERIA.md で保留）",
    "roussel-string-trio": "Op.58 は 1931 年以降（RIGHTS_CRITERIA.md で保留。© 1937 の表記あり）",
    "caccini-ave-maria": "実際はヴァヴィロフ作（1970 年頃）とされる（RIGHTS_CRITERIA.md で保留）",
}
# 近代の原典版・出版社（RIGHTS_CRITERIA.md 第 2 節）
MODERN_PUBLISHERS = ("henle", "bärenreiter", "barenreiter", "wiener urtext", "zen-on", "全音", "音楽之友", "ドレミ")
# 版によっては新しい校訂を含む出版社（要確認）
REVIEW_PUBLISHERS = ("international music", "universal edition", "ricordi")
# 第三者の浄書・配布サイトの印（PDF の作成情報）
ENGRAVING_SIGNS = ("free-scores", "lilypond", "sibelius version", "finale", "musescore", "dvips", "partition gratuite")

NOTICE_YEAR = re.compile(r"(?:copyright|©|\(c\)|renewed)[^0-9]{0,40}?((?:1[89]|20)\d\d)", re.IGNORECASE)


def load():
    works = json.loads(CATALOG.read_text(encoding="utf-8"))["works"]
    comps = json.loads(COMPOSERS.read_text(encoding="utf-8"))
    if isinstance(comps, dict):
        comps = comps.get("composers", [dict(id=k, **v) for k, v in comps.items()])
    died = {}
    for c in comps:
        try:
            died[c["id"]] = int(str(c.get("died"))[:4])
        except (TypeError, ValueError):
            died[c["id"]] = None
    return works, died


def evidence_of(edition: dict) -> list[str]:
    return [str(x) for x in edition.get("rights", {}).get("evidence", [])]


def classify(work: dict, edition: dict, died: dict) -> dict:
    ev = evidence_of(edition)
    joined = " ".join(ev)
    low = joined.lower()
    d = died.get(work["composerId"])
    reasons_high: list[str] = []
    reasons_review: list[str] = []
    basis_ok: list[str] = []

    # 1. 作品（作曲者・初版）
    if d is None:
        reasons_review.append("作曲者の没年が不明")
    elif d > JP_US_COMPOSER_DIED_BY:
        reasons_high.append(f"作曲者が {d} 年没（{JP_US_COMPOSER_DIED_BY} 年より後）")
    elif d > US_PUBLISHED_BY:
        reasons_review.append(f"作曲者が {d} 年没。初版が {US_PUBLISHED_BY} 年以前か確認が必要")
    if work["id"] in KNOWN_HOLD:
        reasons_high.append(KNOWN_HOLD[work["id"]])

    # 2. 版（著作権表記・出版社・浄書・校訂／編曲）
    # 著作権表記の行だけを見る（PDF の作成情報にあるソフトの著作権表記を年と誤らない）。
    # 「renewed（更新）」の年は出版年ではないので分けて扱う（例: 1915 年の版の 1943 年の更新）
    notice_text = " ".join(p for p in ev if p.startswith("著作権表記"))
    notice_years: set[int] = set()
    renewal_years: set[int] = set()
    for m in NOTICE_YEAR.finditer(notice_text):
        (renewal_years if "renew" in m.group(0).lower() else notice_years).add(int(m.group(1)))
    notice_years -= renewal_years
    late = sorted(y for y in notice_years if y > US_PUBLISHED_BY)
    if late:
        reasons_high.append("著作権表記に " + "・".join(map(str, late)) + " 年（1931 年以降）")
    late_renewal = sorted(y for y in renewal_years if y > US_PUBLISHED_BY)
    if late_renewal:
        reasons_review.append("著作権の更新の表記 " + "・".join(map(str, late_renewal)) + " 年（元の出版年と、校訂者・作曲者の権利の確認が必要）")
    notice_years = sorted(notice_years)
    pubs = [p.split(":", 1)[1].strip().lower() for p in ev if p.startswith("出版社")]
    pub_text = ", ".join(pubs)
    if any(m in low for m in MODERN_PUBLISHERS):
        reasons_high.append("近代の原典版・出版社の表記")
    elif any(r in pub_text for r in REVIEW_PUBLISHERS):
        reasons_review.append(f"新しい校訂を含む場合がある出版社（{pub_text}）")
    producers = [p for p in ev if p.startswith("PDF の作成情報")]
    if any(s in p.lower() for p in producers for s in ENGRAVING_SIGNS):
        reasons_high.append("第三者の浄書・配布サイトの PDF（" + producers[0].split(":", 1)[1].strip()[:40] + "）")
    editors = [p.split(":", 1)[1].strip() for p in ev if p.startswith("校訂・編曲の表記")]
    title = work["title"]["ja"] + " " + work["title"]["en"]
    if re.search(r"編）|編\)|arr\.|transcr", title, re.IGNORECASE):
        reasons_review.append("編曲作品（編曲者の没年の確認が必要）")
    if editors:
        reasons_review.append("校訂・編曲の表記（" + "／".join(sorted(set(editors)))[:60] + "）。校訂者の没年の確認が必要")

    # 版を特定できる材料
    imslp_pd = any("IMSLP の著作権表示: Public Domain" in p for p in ev)
    if imslp_pd:
        basis_ok.append("IMSLP: Public Domain")
    if pubs:
        basis_ok.append(f"出版社: {pub_text}")
    early = [y for y in notice_years if y <= US_PUBLISHED_BY]
    if early and not late:
        basis_ok.append("著作権表記 " + "・".join(map(str, early)) + " 年")
    if not basis_ok and not reasons_high:
        reasons_review.append("版を特定できる材料（出版社・著作権表記・IMSLP）が見つからない")

    level = "高" if reasons_high else "要確認" if reasons_review else "低"
    # 地域差（参考）: 没後 70 年の地域
    life70 = "不明" if d is None else ("保護期間内の可能性" if d > LIFE70_DIED_BY else "作品は満了")
    return {
        "level": level,
        "work_id": work["id"],
        "composer": work["composerId"],
        "died": "" if d is None else str(d),
        "title": work["title"]["ja"],
        "edition_id": edition.get("id", ""),
        "source": edition.get("source", {}).get("type", ""),
        "files": str(len(edition.get("assets", []))),
        "reasons": " ／ ".join(reasons_high + reasons_review),
        "basis": " ／ ".join(basis_ok),
        "life70_regions": life70,
        "rights_status": edition.get("rights", {}).get("status", ""),
    }


FIELDS = ["level", "work_id", "composer", "died", "title", "edition_id", "source", "files", "reasons", "basis", "life70_regions", "rights_status"]
HEADER = ["区分", "作品ID", "作曲者", "没年", "曲名", "版ID", "出典", "ファイル数", "理由（高・要確認）", "版を特定できる材料", "没後70年の地域（参考）", "現在の権利ステータス"]
ORDER = {"高": 0, "要確認": 1, "低": 2}


def build():
    works, died = load()
    rows = [classify(w, e, died) for w in works for e in w["editions"]]
    rows.sort(key=lambda r: (ORDER[r["level"]], r["composer"], r["work_id"]))
    buf = io.StringIO()
    wr = csv.writer(buf, lineterminator="\n")
    wr.writerow(HEADER)
    for r in rows:
        wr.writerow([r[f] for f in FIELDS])
    return rows, buf.getvalue()


def summary(rows: list[dict]) -> str:
    n = Counter(r["level"] for r in rows)
    files = Counter()
    for r in rows:
        files[r["level"]] += int(r["files"])
    reason_count = Counter()
    for r in rows:
        for part in filter(None, r["reasons"].split(" ／ ")):
            key = re.sub(r"[0-9・]+ 年", "N 年", re.sub(r"（[^）]*）", "", part)).strip()
            reason_count[key] += 1
    life70 = sum(1 for r in rows if r["life70_regions"] == "保護期間内の可能性")
    lines = [
        "# 楽譜の権利の一次分類（2026-12-01）",
        "",
        "- 作成: `tools/score-rights/triage.py`（自動の一次分類）。一覧: [`score-rights-triage-20261201.csv`](./score-rights-triage-20261201.csv)",
        "- **権利ステータス（rights.status）・公開の設定は変えていない。** 現在は全版が `pending` で公開中（決定 0004）",
        "- 基準: 既存の公開基準 [`tools/score-migration/RIGHTS_CRITERIA.md`](../../tools/score-migration/RIGHTS_CRITERIA.md)（日本と米国の両方で保護期間が終わっていること）。"
        "参考として、没後 70 年の地域（欧州など）での作品の状態の列を加えた",
        "- **法的な判断ではない。** 公開の可否は管理者が版ごとに目視で決める（統合マスター仕様 §5）。著作権表記の年は OCR から拾っており、誤読がありうる",
        "- 注意: `RIGHTS_CRITERIA.md` の「現在の状態」（本番は approved だけを表示）は決定 0004 より前の記述で、今は pending も本番で公開している",
        "",
        "## 件数",
        "",
        "| 区分 | 意味 | 版 | ファイル |",
        "|---|---|---|---|",
        f"| 高 | 基準を満たさない材料がある（公開を止める候補） | {n['高']} | {files['高']} |",
        f"| 要確認 | 自動では判断できない（校訂者・編曲者・初版年・版の特定） | {n['要確認']} | {files['要確認']} |",
        f"| 低 | 自動の確認では問題が見つからない（目視の確認で approved にできる候補） | {n['低']} | {files['低']} |",
        f"| 計 | | {len(rows)} | {sum(files.values())} |",
        "",
        f"没後 70 年の地域で作品が保護期間内の可能性がある版: {life70}（日本・米国の基準では区分に含めていない。配布地域の制御を作るまでの扱いは運営者が判断）",
        "",
        "## 理由の内訳（1 つの版に複数の理由がありうる）",
        "",
        "| 理由 | 版 |",
        "|---|---|",
    ]
    for k, v in reason_count.most_common():
        lines.append(f"| {k} | {v} |")
    lines += ["", "## 「高」の版", "", "| 作品ID | 作曲者（没年） | 理由 |", "|---|---|---|"]
    for r in rows:
        if r["level"] == "高":
            lines.append(f"| `{r['work_id']}` | {r['composer']}（{r['died'] or '不明'}） | {r['reasons']} |")
    lines += [
        "",
        "## 次の段階（運営者の承認が必要）",
        "",
        "1. 「高」の版を非公開にするか決める（承認後、別 PR で `rights.status` を変更）",
        "2. 「低」の版を管理者が目視で確認し、確認できたものから `approved` に（証拠・確認者・日付を記録）",
        "3. 「要確認」は校訂者・編曲者の没年、初版年を調べてから 1 か 2 へ",
        "4. 公開条件を「approved だけ」に切り替える時期を決める（Phase 0 監査 §8）",
        "",
    ]
    return "\n".join(lines)


def main():
    rows, text = build()
    md = summary(rows)
    if "--check" in sys.argv:
        ok = OUT_CSV.exists() and OUT_CSV.read_text(encoding="utf-8-sig") == text and OUT_MD.read_text(encoding="utf-8") == md
        print("最新です" if ok else "一覧が古い: python3 tools/score-rights/triage.py を実行してください")
        sys.exit(0 if ok else 1)
    # Excel でそのまま開けるよう BOM 付きの UTF-8 にする
    OUT_CSV.write_text(text, encoding="utf-8-sig")
    OUT_MD.write_text(md, encoding="utf-8")
    n = Counter(r["level"] for r in rows)
    print(f"高 {n['高']} / 要確認 {n['要確認']} / 低 {n['低']}（計 {len(rows)}）")


if __name__ == "__main__":
    main()
