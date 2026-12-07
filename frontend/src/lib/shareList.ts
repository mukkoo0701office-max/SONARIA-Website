// 楽譜リスト（2026-12-08 運営者の決定: シェアすることがシェアする人の役に立つ仕組み）。
// - 講師→生徒: 練習する楽譜（パート）とテンポ・基準ピッチをまとめたリンクを送る
// - 合奏: パートごとに担当者の名前を付けたリンクをグループに貼る
// リストはサーバーに保存しない。作成中のリストは端末（localStorage）、共有するリストは URL のクエリだけに入れる

export const LIST_MAX_ITEMS = 40;
export const NAME_MAX = 20;
export const LIST_STORAGE_KEY = "sonaria-share-list";

export type ListItem = { w: string; e: string; a: string; who?: string };
export type ShareList = { items: ListItem[]; bpm?: number; ref?: 440 | 442 };

const ID = /^[a-z0-9][a-z0-9-]{0,120}$/i;

/** 名前の掃除（改行・制御文字を除き、長さを制限する）。URL に入るので短い呼び名を想定 */
export function cleanName(v: string | undefined | null): string | undefined {
  if (!v) return undefined;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  return s || undefined;
}

export function cleanList(list: ShareList): ShareList {
  const seen = new Set<string>();
  const items: ListItem[] = [];
  for (const it of list.items ?? []) {
    if (!it || !ID.test(it.w) || !ID.test(it.e) || !ID.test(it.a)) continue;
    const key = `${it.w}~${it.e}~${it.a}~${it.who ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ w: it.w, e: it.e, a: it.a, ...(cleanName(it.who) ? { who: cleanName(it.who) } : {}) });
    if (items.length >= LIST_MAX_ITEMS) break;
  }
  const bpm = typeof list.bpm === "number" && Number.isFinite(list.bpm) ? Math.min(300, Math.max(30, Math.round(list.bpm))) : undefined;
  const ref = list.ref === 440 || list.ref === 442 ? list.ref : undefined;
  return { items, ...(bpm ? { bpm } : {}), ...(ref ? { ref } : {}) };
}

/** リストを URL のクエリにする（例: ?i=作品~版~ファイル~名前&i=...&bpm=80&ref=442） */
export function encodeList(list: ShareList): string {
  const c = cleanList(list);
  const q = new URLSearchParams();
  for (const it of c.items) q.append("i", [it.w, it.e, it.a, ...(it.who ? [it.who.replace(/~/g, "-")] : [])].join("~"));
  if (c.bpm) q.set("bpm", String(c.bpm));
  if (c.ref) q.set("ref", String(c.ref));
  return q.toString();
}

export function decodeList(search: string): ShareList | null {
  const q = new URLSearchParams(search);
  const raw = q.getAll("i");
  if (raw.length === 0) return null;
  const items = raw.map((s) => {
    const [w, e, a, ...rest] = s.split("~");
    return { w, e, a, who: rest.join("~") || undefined } as ListItem;
  });
  return cleanList({ items, bpm: q.get("bpm") ? Number(q.get("bpm")) : undefined, ref: Number(q.get("ref")) as 440 | 442 });
}

export function loadList(): ShareList {
  try {
    const v = JSON.parse(window.localStorage.getItem(LIST_STORAGE_KEY) ?? "null");
    return v ? cleanList(v) : { items: [] };
  } catch {
    return { items: [] };
  }
}

export function saveList(list: ShareList) {
  try {
    window.localStorage.setItem(LIST_STORAGE_KEY, JSON.stringify(cleanList(list)));
    // 同じタブの別の部品（作品ページの追加ボタンなど）にも知らせる
    window.dispatchEvent(new Event("sonaria-share-list"));
  } catch {
    // 保存できない環境（プライベートブラウズなど）では何もしない
  }
}

export const sameFile = (x: ListItem, y: { w: string; e: string; a: string }) => x.w === y.w && x.e === y.e && x.a === y.a;

/** 楽譜リストの画面が使う作品の索引（/data/{言語}/list-index.json） */
export type ListIndex = Record<string, { t: string; c: string; u: string; e: Record<string, { l: string; a: Record<string, [label: string, url: string, pages: number]> }> }>;
