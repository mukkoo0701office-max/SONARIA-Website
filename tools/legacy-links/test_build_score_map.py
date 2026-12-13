#!/usr/bin/env python3
"""旧サイトの記事 → STRAURA の作品の対応表のテスト。python3 tools/legacy-links/test_build_score_map.py"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_score_map as b  # noqa: E402


def check(cond, msg):
    if not cond:
        raise SystemExit("失敗：" + msg)


def main():
    data = b.build()
    e = data["entries"]
    js = b.WIDGET.read_text(encoding="utf-8")
    check(set(e) == set(b.auto_paths(js)), "AUTO_PLACE の全記事が対応表にある")
    # 埋め込みと JSON がそろっている（作り直したあとに実行したか）
    b.check()
    catalog = json.loads(b.CATALOG.read_text(encoding="utf-8"))["works"]
    public = {w["id"] for w in catalog if b.is_public(w)}
    for p, x in e.items():
        if x["confidence"] == "高":
            check(x["work"] in public, f"{p} の行き先 {x['work']} がカタログに無いか非公開")
        else:
            check(x["work"] is None, f"{p} は確かさが高くないのに行き先がある")
    # 行き先の作品が非公開（権利の状態が rejected など）になったら、確かめで止まる
    import copy
    some = next(x["work"] for x in e.values() if x["work"])
    hidden = copy.deepcopy(catalog)
    for w in hidden:
        if w["id"] == some:
            for ed in w["editions"]:
                ed["rights"]["status"] = "rejected"
    check(b.missing_targets(data, hidden) == [some], "非公開になった作品への案内を見逃している")
    check(b.missing_targets(data, catalog) == [], "公開中の作品なのにリンク切れ扱いになっている")
    # 倉庫（一覧）のページは曲ごとにしない
    check(all(x["work"] is None for p, x in e.items() if "倉庫" in p), "倉庫のページに行き先が付いている")
    # 移行の記録が別の曲を指していた例（ドビュッシーの記事 → ベートーヴェンの作品）は対応させない
    check(e["/2019/01/01/ドビュッシー-ピアノ三重奏曲/"]["work"] is None, "作曲家の食い違いを見逃している")
    # 1つの記事に2作品の記録がある例は、題名に合う方だけを選ぶ
    check(e["/2016/11/01/ポッパー-チェロ協奏曲第１-2-3-5番/"]["work"] == "popper-cello-concertos", "ポッパーの記事の選び方が違う")
    # 番号の食い違いを見逃さない
    check(not b.numbers_agree(b.slug_numbers("ベートーヴェン-ヴァイオリンソナタ第５番-春-op-24"), {"op": {"23"}, "nth": {"4"}})[0], "番号の食い違いを見逃している")
    check(b.numbers_agree(b.slug_numbers("ショパン-スケルツォ-no-1-op-20"), {"op": {"20"}, "nth": {"1"}}) == (True, 2), "番号の一致を数えられない")
    # 曲名は HTML に入れる前にウィジェット側で escape する
    check("function esc(" in js and "esc(work.t)" in js, "曲名の escape が無い")
    print("ok")


if __name__ == "__main__":
    main()
