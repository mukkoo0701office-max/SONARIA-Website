#!/usr/bin/env python3
"""市区町村の一覧と位置のデータを作る（講師検索の地域の部品で使う。claude-hub Issue #232 段階2・2026-12-13 運営者の決定）。

出典（どちらも公的なデータ。利用条件は docs/teachers/PLACES_DATA.md）:
- 位置と名前: 国土交通省「国土数値情報（行政区域データ）」N03（CC BY 4.0）
  市区町村ごとのいちばん大きい面（島を除いた本土側）の重心を、その市区町村の位置にする
- 読み（カナ）: 総務省「全国地方公共団体コード」（政府標準利用規約 第2.0版＝CC BY 4.0 互換）

書き出し: frontend/public/data/municipalities.json
  {"source": {...}, "prefs": {"13": [lat, lng], ...},
   "items": [["13113", "渋谷区", "シブヤク", 35.66, 139.70, ""], ["14118", "横浜市都筑区", "…", 35.5, 139.5, "14100"], ...]}
  - 6 つ目は政令指定都市の区の親（市全体のコード）。区でなければ ""
  - 政令指定都市は、市全体（例 14100 横浜市）と区（例 14101 横浜市鶴見区）の両方を入れる
  - 座標は小数 3 桁（約 100 m。検索の並べ替えには十分）
  - 都道府県の位置は、都道府県庁のある市区町村の位置（地域コードを持たない講師の位置に使う。
    市区町村の位置の平均だと、東京都は伊豆諸島・小笠原に、北海道は北方領土に引っぱられて海の上になるため）

使い方（GitHub Actions の「市区町村データを作る」から動かす。手元では）:
  python3 tools/places/build_municipalities.py --n03 N03-20240101_GML.zip --kana 000925835.xlsx
ネットワークに出るのはワークフローの中だけ（このスクリプトはファイルを読むだけ）。
"""
from __future__ import annotations

import argparse
import io
import json
import math
import re
import sys
import zipfile
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend" / "public" / "data" / "municipalities.json"


def ring_area_centroid(ring):
    """多角形の外周（[lng, lat] の並び）の面積（符号つき・度の2乗）と重心"""
    a = 0.0
    cx = 0.0
    cy = 0.0
    n = len(ring)
    for i in range(n - 1):
        x0, y0 = ring[i][0], ring[i][1]
        x1, y1 = ring[i + 1][0], ring[i + 1][1]
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if a == 0:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, (sum(xs) / len(xs), sum(ys) / len(ys))
    a *= 0.5
    return abs(a), (cx / (6 * a), cy / (6 * a))


def polygons_of(geom):
    t = geom.get("type")
    if t == "Polygon":
        return [geom["coordinates"]]
    if t == "MultiPolygon":
        return geom["coordinates"]
    return []


def read_n03_features(path: Path):
    """N03 の zip から (属性, 外周の並び) を順に返す。GeoJSON があればそれを、無ければシェープファイルを読む"""
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        gj = [n for n in names if n.lower().endswith(".geojson")]
        if gj:
            data = json.loads(z.read(gj[0]).decode("utf-8"))
            for f in data["features"]:
                for poly in polygons_of(f.get("geometry") or {}):
                    yield f["properties"], poly[0]
            return
        shp = [n for n in names if n.lower().endswith(".shp")]
        if not shp:
            sys.exit("N03 の zip に .geojson も .shp もありません: " + ", ".join(names[:20]))
        import shapefile  # pyshp（ワークフローで入れる）

        base = shp[0][:-4]
        enc = "utf-8"
        cpg = [n for n in names if n == base + ".cpg"]
        if cpg:
            enc = z.read(cpg[0]).decode("ascii", "ignore").strip() or enc
        r = shapefile.Reader(
            shp=io.BytesIO(z.read(base + ".shp")),
            dbf=io.BytesIO(z.read(base + ".dbf")),
            shx=io.BytesIO(z.read(base + ".shx")),
            encoding=enc,
        )
        fields = [f[0] for f in r.fields[1:]]
        for sr in r.iterShapeRecords():
            props = dict(zip(fields, sr.record))
            pts = sr.shape.points
            parts = list(sr.shape.parts) + [len(pts)]
            for i in range(len(parts) - 1):
                ring = [list(p) for p in pts[parts[i] : parts[i + 1]]]
                if len(ring) >= 4:
                    yield props, ring


def build_positions(path: Path):
    """市区町村コード → (都道府県名, 市区町村の名前, 緯度, 経度)。区は「横浜市鶴見区」の形"""
    best = {}  # code -> (area, (lng, lat))
    names = {}
    for props, ring in read_n03_features(path):
        code = str(props.get("N03_007") or "").strip()
        if not re.fullmatch(r"\d{5}", code) or code.endswith("000"):
            continue  # 所属未定地（都道府県のコード）など
        city = (props.get("N03_004") or "").strip()
        ward = (props.get("N03_005") or "").strip()
        name = city + ward if ward and not city.endswith(ward) else city
        if not name:
            continue
        names[code] = ((props.get("N03_001") or "").strip(), name, city if ward else "")
        area, c = ring_area_centroid(ring)
        if code not in best or area > best[code][0]:
            best[code] = (area, c)
    out = {}
    for code, (_, (lng, lat)) in best.items():
        pref, name, city = names[code]
        out[code] = (pref, name, city, lat, lng)
    return out


def read_kana(path: Path):
    """総務省の一覧（xlsx）から 5 桁コード → 読み（カタカナ）。都道府県の行（000）は除く"""
    import openpyxl  # ワークフローで入れる

    kana = {}
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets:
        for row in ws.iter_rows(values_only=True):
            cells = [("" if v is None else str(v)).strip() for v in row]
            if not cells or not re.fullmatch(r"\d{6}", cells[0]):
                continue
            code5 = cells[0][:5]
            if code5.endswith("000"):
                continue
            # 列: 団体コード・都道府県名（漢字）・市区町村名（漢字）・都道府県名（カナ）・市区町村名（カナ）
            # 2 枚目（政令指定都市の区）は 団体コード・市名＋区名（漢字）・読み の形のことがあるので、カタカナだけの列を探す
            cand = [c for c in cells[1:] if c and re.fullmatch(r"[ァ-ヶー゛゜ｦ-ﾟ\s・]+", c)]
            if cand:
                k = cand[-1]
                import unicodedata

                kana[code5] = unicodedata.normalize("NFKC", k).replace(" ", "").replace("　", "")
    return kana


# 都道府県庁のある市区町村（全国地方公共団体コードの 5 桁。東京都は都庁のある新宿区）
CAPITALS = {
    "01": "01100", "02": "02201", "03": "03201", "04": "04100", "05": "05201", "06": "06201", "07": "07201",
    "08": "08201", "09": "09201", "10": "10201", "11": "11100", "12": "12100", "13": "13104", "14": "14100",
    "15": "15100", "16": "16201", "17": "17201", "18": "18201", "19": "19201", "20": "20201", "21": "21201",
    "22": "22100", "23": "23100", "24": "24201", "25": "25201", "26": "26100", "27": "27100", "28": "28100",
    "29": "29201", "30": "30201", "31": "31201", "32": "32201", "33": "33100", "34": "34100", "35": "35203",
    "36": "36201", "37": "37201", "38": "38201", "39": "39201", "40": "40130", "41": "41201", "42": "42201",
    "43": "43100", "44": "44201", "45": "45201", "46": "46201", "47": "47201",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n03", required=True, type=Path, help="国土数値情報 N03（全国）の zip")
    ap.add_argument("--n03-label", default="", help="出典に書く版の名前（例 N03-20240101）")
    ap.add_argument("--kana", type=Path, help="総務省 全国地方公共団体コードの xlsx（無ければ読みなし）")
    ap.add_argument("--kana-label", default="", help="出典に書く総務省の一覧の日付")
    ap.add_argument("--out", type=Path, default=OUT)
    a = ap.parse_args()

    pos = build_positions(a.n03)
    kana = read_kana(a.kana) if a.kana else {}

    # 政令指定都市の市全体（区の位置の平均）。区は N03 の「市区町村名＋区名」で市ごとにまとめる
    city_parts = defaultdict(list)
    for code, (pref, name, city, lat, lng) in pos.items():
        if city:
            city_parts[(code[:2], city)].append(code)
    # 市全体のコードは、いちばん小さい区のコードの一の位を 0 にしたもの（例 横浜市鶴見区 14101 → 横浜市 14100、相模原市緑区 14151 → 相模原市 14150）。
    # 区の親は、この市ごとのまとまりで決める（コードの形からは決めない。例 横浜市都筑区 14118 の親は 14100）
    parent = {}
    city_codes = {}
    for (pc, city), wards in city_parts.items():
        wards.sort()
        cc = wards[0][:4] + "0"
        if cc in pos:
            sys.exit(f"市全体のコード {cc}（{city}）が区のコードと重なります")
        lat = sum(pos[w][3] for w in wards) / len(wards)
        lng = sum(pos[w][4] for w in wards) / len(wards)
        city_codes[cc] = (city, lat, lng)
        for w in wards:
            parent[w] = cc

    items = []
    for code, (pref, name, city, lat, lng) in pos.items():
        items.append([code, name, kana.get(code, ""), round(lat, 3), round(lng, 3), parent.get(code, "")])
    for code, (city, lat, lng) in city_codes.items():
        items.append([code, city, kana.get(code, ""), round(lat, 3), round(lng, 3), ""])
    items.sort(key=lambda r: r[0])
    by_code = {r[0]: r for r in items}

    # 都道府県の位置は、都道府県庁のある市区町村の位置
    pref_pos = {}
    for pc, cap in sorted(CAPITALS.items()):
        row = by_code.get(cap)
        if not row:
            sys.exit(f"都道府県庁のある市区町村 {cap} がデータにありません")
        pref_pos[pc] = [row[3], row[4]]

    if len(pref_pos) != 47:
        sys.exit(f"都道府県が 47 そろっていません（{len(pref_pos)}）")
    if len(items) < 1700:
        sys.exit(f"市区町村が少なすぎます（{len(items)}）")

    out = {
        "source": {
            "positions": f"国土数値情報（行政区域データ）{a.n03_label}（国土交通省・CC BY 4.0）を加工して作成",
            "kana": f"全国地方公共団体コード {a.kana_label}（総務省）を加工して作成" if kana else "",
            "built": date.today().isoformat(),
        },
        "prefs": pref_pos,
        "items": items,
    }
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    with_kana = sum(1 for r in items if r[2])
    print(f"市区町村 {len(items)} 件（読みあり {with_kana} 件）・都道府県 {len(pref_pos)} → {a.out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
