#!/usr/bin/env python3
"""下書き（works.json・composers.json）と、届いた PDF のフォルダから、登録データを組み立てる（2027-01-02）。

できること: IMSLP の番号で PDF を照らし、SHA-256 とページ数を入れて、次の4つに書き足す。
  intake_approvals.json（前からある作品に版を足すときは、その作品が載っている承認ファイル）・composers.json・workTexts.json・translations/status.json
しないこと: PDF の中身の検品、権利の判断、カラーの直し、コミット。IMSLP には接続しない。

使い方（リポジトリの根で）:
  python3 tools/score-acquisition/apply_prep.py --pdf-dir <PDFのフォルダ>                 … 何がそろっているかを見る（書かない）
  python3 tools/score-acquisition/apply_prep.py --pdf-dir <…> --keys rest-000,new-030 --date 2027-01-03 --write
  合本（1つの PDF にピアノ譜とパート譜が入る物）は --splits <JSON> で分け方を渡す:
    {"399330": {"piano": "1-5", "violin": "6-7"}}   … 分けた PDF は --split-dir に作る（元の PDF は変えない）
--write は、検品して載せると決めた key だけを --keys で渡す。
"""
import argparse, glob, hashlib, json, os, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
PREP = os.path.join(ROOT, "docs", "score-acquisition", "prep-20270102")
DATA = os.path.join(ROOT, "frontend", "src", "data", "scores")
INTAKE = os.path.join(ROOT, "tools", "score-acquisition", "intake_approvals.json")
LEGACY = os.path.join(ROOT, "tools", "score-migration", "approvals.json")
STATUS = os.path.join(ROOT, "frontend", "translations", "status.json")
PART_RANK = ["piano", "violin", "viola", "cello", "bass"]


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def style(p):
    """元のファイルの字下げと、最後の改行の有無（差分を小さくするため、書くときに合わせる）"""
    s = open(p, encoding="utf-8").read()
    m = re.match(r"[\[{]\n( +)", s)
    return (len(m.group(1)) if m else None), s.endswith("\n")


def save(p, obj, st):
    with open(p, "w", encoding="utf-8") as f:
        f.write(json.dumps(obj, ensure_ascii=False, indent=st[0]) + ("\n" if st[1] else ""))


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def pages(p):
    out = subprocess.run(["pdfinfo", p], capture_output=True, text=True).stdout
    m = re.search(r"^Pages:\s+(\d+)", out, re.M)
    if not m:
        raise ValueError("PDF として開けない: " + os.path.basename(p))
    return int(m.group(1))


def text_hash(t):
    """translation-status.mjs の sourceHash と同じ計算"""
    src = {"original": t.get("original") or "", "aliases": t.get("aliases") or [], "en": (t.get("summary") or {}).get("en") or ""}
    return hashlib.sha256(json.dumps(src, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()[:16]


def is_combined(a):
    """下書きで「piano-violin」のように書いた合本（va-piano・piano-no1・piano-g5 などは別のファイル）"""
    return a["part"] == "piano" and re.match(r"^piano-(violin|viola|cello|bass|parts)", a["id"]) is not None


def page_list(spec, total):
    out = []
    for r in str(spec).split(","):
        a, _, b = r.strip().partition("-")
        out += range(int(a), int(b or a) + 1)
    if not out or min(out) < 1 or max(out) > total:
        raise ValueError(f"ページの指定が範囲の外: {spec}（全{total}ページ）")
    return out


def split_pdf(src, spec, dest):
    from pypdf import PdfReader, PdfWriter
    rd, wr = PdfReader(src), PdfWriter()
    for n in page_list(spec, len(rd.pages)):
        wr.add_page(rd.pages[n - 1])
    with open(dest, "wb") as f:
        wr.write(f)


def unique_asset_ids(edition, used):
    """migrate.py は（作品 ID・ファイル ID）で照らすので、1つの作品の中でファイル ID を重ねない"""
    pre = {"viola-piano": "va-", "cello-piano": "vc-", "violin-piano": "vn-"}.get(edition.get("arrangement") or "", "")
    for a in edition["assets"]:
        base = a["id"]
        cands = [base] + ([pre + base] if pre else []) + [f"{base}-{edition['id'].replace('imslp-', '')}", f"{base}-{a['imslpFileId']}"]
        a["id"] = next((c for c in cands if c not in used), None)
        if a["id"] is None:
            raise ValueError(f"ファイル ID が重なる: {edition['id']} {base}")
        used.add(a["id"])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pdf-dir", required=True, action="append")
    ap.add_argument("--keys", default="")
    ap.add_argument("--date")
    ap.add_argument("--splits")
    ap.add_argument("--split-dir")
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args()
    keys = [k for k in a.keys.split(",") if k]
    if a.write and not (keys and re.fullmatch(r"\d{4}-\d\d-\d\d", a.date or "")):
        sys.exit("--write には --keys と --date（YYYY-MM-DD）が要る")
    works = {w["key"]: w for w in load(os.path.join(PREP, "works.json"))}
    bad = [k for k in keys if k not in works]
    if bad:
        sys.exit(f"下書きに無い key: {bad}")
    # 番号 → PDF。同じ番号で中身の違う PDF があれば、どちらか決められないので使わない
    found = {}
    for d in a.pdf_dir:
        for p in sorted(glob.glob(os.path.join(d, "**", "*"), recursive=True)):
            m = re.match(r"IMSLP0*(\d+)", os.path.basename(p))
            if m and p.lower().endswith(".pdf") and os.path.isfile(p):
                found.setdefault(m.group(1), {}).setdefault(sha256(p), p)
    splits = {str(k).lstrip("0"): v for k, v in (load(a.splits) if a.splits else {}).items()}
    intake, legacy = load(INTAKE), load(LEGACY)
    where = {w["id"]: (w, f) for f, d in ((LEGACY, legacy), (INTAKE, intake)) for w in d["works"]}
    seen = {x["sha256"]: w["id"] for w, _ in where.values() for e in w["editions"] for x in e["assets"] if x.get("sha256")}
    composers, texts, status = load(os.path.join(DATA, "composers.json")), load(os.path.join(DATA, "workTexts.json")), load(STATUS)
    have = {c["id"] for c in composers}
    newc = {c["id"]: c for c in load(os.path.join(PREP, "composers.json"))}
    touched, done, ready, wait, stop = set(), [], [], [], []
    for k in keys or works:
        r = works[k]
        if r["decision"] != "ok":
            stop.append((k, r["title_ja"], f"{r['decision']}: {r['reason']}"))
            continue
        nums = sorted({str(x["imslpFileId"]).lstrip("0") for e in r["work"]["editions"] for x in e["assets"]})
        miss = [n for n in nums if n not in found]
        if miss:
            wait.append((k, r["title_ja"], "足りない番号 " + ", ".join("#" + n for n in miss) + f"（{len(nums)}中{len(miss)}）", len(miss) < len(nums)))
            continue
        try:
            dup = [n for n in nums if len(found[n]) > 1]
            if dup:
                raise ValueError("同じ番号で中身の違う PDF が複数ある: " + ", ".join(dup))
            w = json.loads(json.dumps(r["work"]))
            add = r["mode"] == "add_edition"
            tid = r["target"] if add else w["id"]
            if add and tid not in where:
                raise ValueError(f"足す先の作品 {tid} がまだ無い（先にその作品を入れる）")
            if not add and tid in where:
                raise ValueError(f"作品 {tid} はもう登録済み")
            if add and {e["id"] for e in w["editions"]} & {e["id"] for e in where[tid][0]["editions"]}:
                raise ValueError("同じ版がもう登録済み")
            if w["composerId"] not in have and w["composerId"] not in newc:
                raise ValueError("作曲家のデータが無い: " + w["composerId"])
            made, shas = [], {}
            used = {x["id"] for e in where[tid][0]["editions"] for x in e["assets"]} if add else set()
            for e in w["editions"]:
                out = []
                for x in e["assets"]:
                    n = str(x["imslpFileId"]).lstrip("0")
                    src = next(iter(found[n].values()))
                    if is_combined(x):
                        if n not in splits:
                            raise ValueError(f"#{n} は合本。--splits で分け方を渡す（全{pages(src)}ページ）")
                        for part, spec in splits[n].items():
                            name = re.sub(r"\.pdf$", "", os.path.basename(src), flags=re.I) + f"_p{str(spec).replace(',', '_')}.pdf"
                            if not a.split_dir:
                                raise ValueError("合本を分けるには --split-dir が要る")
                            dest = os.path.join(a.split_dir, name)
                            if a.write:
                                os.makedirs(a.split_dir, exist_ok=True)
                                split_pdf(src, spec, dest)
                            made.append(dest)
                            page_list(spec, pages(src))
                            out.append({"id": part, "part": part, "intake_file": name, "sha256": sha256(dest) if a.write else None, "pages": len(page_list(spec, pages(src))), "imslpFileId": x["imslpFileId"]})
                    else:
                        y = {"id": x["id"], "part": x["part"], "intake_file": os.path.basename(src), "sha256": sha256(src), "pages": pages(src), "imslpFileId": x["imslpFileId"]}
                        if x.get("label"):
                            y["label"] = x["label"]
                        out.append(y)
                e["assets"] = out
                unique_asset_ids(e, used)
                for y in out:
                    if y["sha256"] and y["sha256"] in seen:
                        raise ValueError(f"#{y['imslpFileId']} は同じ PDF がもう登録済み（{seen[y['sha256']]}）")
                    if y["sha256"] and y["sha256"] in shas:
                        raise ValueError(f"#{y['imslpFileId']} と #{shas[y['sha256']]} が同じ PDF")
                    shas[y["sha256"]] = y["imslpFileId"]
        except ValueError as ex:
            stop.append((k, r["title_ja"], str(ex)))
            continue
        ready.append((k, r["title_ja"], r["checks"]))
        if not add:
            head = {f: w[f] for f in ("id", "composerId", "title", "catalog", "scoring", "players", "instruments", "genre", "era") if f in w}
            dates = {"publishedAt": a.date, "updatedAt": a.date}
            entry = {**head, **dates, **{f: v for f, v in w.items() if f not in head and f != "editions" and f not in dates}, "editions": w["editions"]}
            where[tid] = (entry, INTAKE)
            intake["works"].append(entry)
            touched.add(INTAKE)
            t = {f: v for f, v in r["text"].items() if v}
            texts["works"][tid] = t
            have_rows = {(u["id"], u["locale"]) for u in status["units"]}
            for loc in ("de", "fr", "es", "it"):
                if ("work:" + tid, loc) not in have_rows:
                    status["units"].append({"id": "work:" + tid, "locale": loc, "source": "workText:" + tid, "sourceHash": text_hash(t), "status": "published"})
        else:
            cur, f = where[tid]
            cur["editions"] += w["editions"]
            cur["updatedAt"] = a.date
            touched.add(f)
        if w["composerId"] not in have:
            composers.append(newc[w["composerId"]])
            have.add(w["composerId"])
        seen.update({s: tid for s in shas if s})
        done.append(k)
    print(f"そろっていて組み立てられる: {len(ready)}")
    for k, t, c in ready:
        print(f"  {k} {t}" + "".join(f"\n      見る: {x}" for x in c))
    print(f"PDF が足りない: {len(wait)}（一部だけ届いた物 {sum(x[3] for x in wait)}）")
    for k, t, m, part in wait:
        if part or keys:
            print(f"  {k} {t}｜{m}")
    print(f"止めた物: {len(stop)}")
    for k, t, m in stop:
        print(f"  {k} {t}｜{m}")
    if a.write:
        if len(done) != len(keys):
            sys.exit("組み立てられない key があるので、何も書かなかった（作った分けた PDF は残る）")
        paths = {INTAKE: intake, LEGACY: legacy}
        for p in touched:
            save(p, paths[p], style(p))
        for p, o in ((os.path.join(DATA, "composers.json"), composers), (os.path.join(DATA, "workTexts.json"), texts), (STATUS, status)):
            save(p, o, style(p))
        print(f"書いた: {len(done)} 作品。intake_approvals.json の note に1文足すこと")


if __name__ == "__main__":
    main()
