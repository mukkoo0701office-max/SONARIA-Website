import type { ImageKey } from "@/data/images";
import type { PageKey } from "@/data/site";

// トップページ「ピックアップ」に並べる SONARIA の有料サービス。
// サービスを増やすときはこの配列に追加し、dictionaries の services.items に文言を足す。
// price: 料金は詳細ページで後から設定する。null のあいだは表示しない（指示書 §5）
export type ServiceKey = "bowing" | "lessons" | "recording" | "performance" | "web";

export type Service = {
  key: ServiceKey;
  // "web" は Web 事業（ホームページ制作）。日本語・英語のページしかないため、ほかの言語では英語のページへ（ServicePickup）
  page: PageKey | "web";
  image: ImageKey;
  price: null | { amount: number; currency: "JPY" | "USD"; note?: string };
};

// 並び順: 2026-12-03 運営者の決定で、管理人のレッスンを先頭にする（有料サービスの中で最優先）
export const services: readonly Service[] = [
  { key: "lessons", page: "lessons", image: "lessons", price: null },
  { key: "bowing", page: "bowing", image: "bowing", price: null },
  // 2026-12-05 運営者の指示: Web 事業をもう少し前に出す。PC で最初から見える 3 枚目に置く（音楽のサービスより前には出さない）
  { key: "web", page: "web", image: "web", price: null },
  { key: "recording", page: "recording", image: "recording", price: null },
  { key: "performance", page: "performance", image: "performance", price: null },
];
