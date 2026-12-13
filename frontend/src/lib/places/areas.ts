// 地域（都道府県・市区町村）の共通の部品。講師検索・トップの簡易検索・講師登録の地域欄と、
// 地域で出し分ける広告枠から使う（claude-hub Issue #232 段階2・2026-12-13 運営者の決定）。
//
// 決まり:
// - 地域で講師を隠さない。並べ替えるだけ（同じ市区町村 → 同じ都道府県 → 近い → その他）。「該当なし」は出さない
// - 位置は公的なデータ（国土数値情報 行政区域・CC BY 4.0）から作った市区町村の代表点。出典は docs/teachers/PLACES_DATA.md
// - データは frontend/public/data/municipalities.json（tools/places/build_municipalities.py が作る）。使うときに 1 回だけ読む
import { normalizeForSearch } from "@/lib/normalize";
import { withBasePath } from "@/lib/paths";

export type Municipality = {
  /** 全国地方公共団体コードの 5 桁（検査数字なし） */
  code: string;
  /** 都道府県コード 2 桁（code の先頭 2 桁） */
  pref: string;
  /** 「渋谷区」「横浜市鶴見区」の形 */
  name: string;
  /** 読み（カタカナ。無いこともある） */
  kana: string;
  lat: number;
  lng: number;
  /** 政令指定都市の区なら、市全体のコード（例 14118 横浜市都筑区 → 14100）。区でなければ null */
  parent: string | null;
};

export type PlacesData = {
  prefs: Readonly<Record<string, readonly [number, number]>>;
  items: readonly Municipality[];
  byCode: ReadonlyMap<string, Municipality>;
  source: { positions: string; kana: string };
};

/** 講師などの「どこにいるか」。muni は無くてもよい（都道府県の代表点を使う） */
export type AreaRef = { pref: string; muni?: string | null };

export type AreaTier = "same_municipality" | "same_prefecture" | "near" | "other";
export const areaTiers: readonly AreaTier[] = ["same_municipality", "same_prefecture", "near", "other"];

/** 「近い」とみなす直線距離（km）。都道府県をまたいでも、この範囲なら「近い」の段に入れる */
export const NEAR_KM = 40;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** municipalities.json の中身を読む。形が違えば null */
export function parsePlaces(v: unknown): PlacesData | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const prefsIn = o.prefs;
  const itemsIn = o.items;
  if (typeof prefsIn !== "object" || prefsIn === null || !Array.isArray(itemsIn)) return null;
  const prefs: Record<string, readonly [number, number]> = {};
  for (const [k, p] of Object.entries(prefsIn as Record<string, unknown>)) {
    if (/^\d{2}$/.test(k) && Array.isArray(p) && isNum(p[0]) && isNum(p[1])) prefs[k] = [p[0], p[1]];
  }
  const items: Municipality[] = [];
  for (const r of itemsIn) {
    if (!Array.isArray(r)) continue;
    const [code, name, kana, lat, lng, parent] = r as unknown[];
    if (typeof code !== "string" || !/^\d{5}$/.test(code) || typeof name !== "string" || !name || !isNum(lat) || !isNum(lng)) continue;
    items.push({ code, pref: code.slice(0, 2), name, kana: typeof kana === "string" ? kana : "", lat, lng, parent: typeof parent === "string" && /^\d{5}$/.test(parent) ? parent : null });
  }
  if (items.length === 0) return null;
  const src = (typeof o.source === "object" && o.source !== null ? o.source : {}) as Record<string, unknown>;
  return {
    prefs,
    items,
    byCode: new Map(items.map((m) => [m.code, m])),
    source: { positions: typeof src.positions === "string" ? src.positions : "", kana: typeof src.kana === "string" ? src.kana : "" },
  };
}

let shared: Promise<PlacesData | null> | null = null;

/** データを読む（1 回のページ表示で 1 回だけ）。読めなければ null（地域の並べ替えは都道府県だけで行う） */
export function loadPlaces(): Promise<PlacesData | null> {
  if (!shared) {
    shared = fetch(withBasePath("/data/municipalities.json"))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => parsePlaces(j))
      .catch(() => null)
      .then((d) => {
        if (!d) shared = null; // 次に呼ばれたら読み直す
        return d;
      });
  }
  return shared;
}

/**
 * 政令指定都市の区から、市全体のコード（例 14118 横浜市都筑区 → 14100 横浜市）。区でなければ null。
 * 親はデータ（build_municipalities.py が市ごとにまとめて書き出したもの）で決める。コードの形からは決めない
 */
export function parentCityOf(data: PlacesData | null, code: string): string | null {
  const p = data?.byCode.get(code)?.parent ?? null;
  return p && data?.byCode.has(p) ? p : null;
}

/** 同じ市区町村か（政令指定都市は、市全体と区を同じとみなす。区どうしは別） */
export function sameMunicipality(data: PlacesData | null, a: string, b: string): boolean {
  if (a === b) return true;
  return parentCityOf(data, a) === b || parentCityOf(data, b) === a;
}

/** 位置（緯度・経度）。市区町村があればその代表点、無ければ都道府県の代表点。どちらも無ければ null */
export function positionOf(data: PlacesData | null, ref: AreaRef): readonly [number, number] | null {
  if (!data) return null;
  const m = ref.muni ? data.byCode.get(ref.muni) : undefined;
  if (m && m.pref === ref.pref) return [m.lat, m.lng];
  return data.prefs[ref.pref] ?? null;
}

/** 2 点間の直線距離（km。球面の大円距離） */
export function distanceKm(a: readonly [number, number], b: readonly [number, number]): number {
  const r = 6371;
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 探している場所（origin）から見た相手（target）の段と距離。距離が分からなければ km は Infinity */
export function areaTier(data: PlacesData | null, origin: AreaRef, target: AreaRef): { tier: AreaTier; km: number } {
  const a = positionOf(data, origin);
  const b = positionOf(data, target);
  const km = a && b ? distanceKm(a, b) : Number.POSITIVE_INFINITY;
  if (origin.muni && target.muni && origin.pref === target.pref && sameMunicipality(data, origin.muni, target.muni)) {
    return { tier: "same_municipality", km };
  }
  if (origin.pref === target.pref) return { tier: "same_prefecture", km };
  if (km <= NEAR_KM) return { tier: "near", km };
  return { tier: "other", km };
}

/**
 * 地域の近い順に並べる（隠さない）。段の順 → 距離の順 → 元の並び（安定）。
 * 広告枠など講師以外からも使えるよう、位置の取り出し方（getArea）を受け取る
 */
export function sortByArea<T>(items: readonly T[], data: PlacesData | null, origin: AreaRef, getArea: (item: T) => AreaRef): { item: T; tier: AreaTier; km: number }[] {
  return items
    .map((item, i) => ({ item, i, ...areaTier(data, origin, getArea(item)) }))
    .sort((x, y) => areaTiers.indexOf(x.tier) - areaTiers.indexOf(y.tier) || x.km - y.km || x.i - y.i)
    .map(({ item, tier, km }) => ({ item, tier, km }));
}

/**
 * 市区町村の予測入力の候補。都道府県を選んでいればその中だけ。
 * 名前か読みの先頭が合うものを先に、途中が合うものを後に出す（最大 limit 件）
 */
export function suggestMunicipalities(data: PlacesData | null, query: string, pref: string | null, limit = 8): Municipality[] {
  if (!data) return [];
  const q = normalizeForSearch(query.trim());
  const pool = pref ? data.items.filter((m) => m.pref === pref) : data.items;
  if (!q) return pref ? pool.slice(0, limit) : [];
  const head: Municipality[] = [];
  const mid: Municipality[] = [];
  for (const m of pool) {
    const name = normalizeForSearch(m.name);
    const kana = normalizeForSearch(m.kana);
    // 「横浜市鶴見区」は「鶴見」でも先頭が合うとみなす（区の名前）
    const parent = parentCityOf(data, m.code);
    const ward = parent ? normalizeForSearch(m.name.slice((data.byCode.get(parent)?.name ?? "").length)) : "";
    if (name.startsWith(q) || (kana && kana.startsWith(q)) || (ward && ward.startsWith(q))) head.push(m);
    else if (name.includes(q) || (kana && kana.includes(q))) mid.push(m);
    if (head.length >= limit) break;
  }
  return [...head, ...mid].slice(0, limit);
}
