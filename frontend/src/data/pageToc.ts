// 縦に長い案内ページの目次（2026-12-22 運営者の指示「そこのページにジャンプできるような目次」）。
// 付けるページ: スマホ（390×844）で 6 画面分を超える案内ページだけ。目次を付ける前に測った結果（2026-12-22 の撮影）は
//   個人向け 14.3・Web・AI 顧問 8.8（英 9.6）・企業向け 7.7（英 8.2）・運指運弓 6.5・録音 6.3。
//   レッスン 4.8・演奏依頼 5.1・広告 4.6・入口 3.6・コミュニティ 3.3 と、個人向けの英語（案内だけ 4.6）には付けない
// 運指運弓・録音は、ページの見出し（辞書の contentPages）をそのまま並べるので、ここには持たない。
// 売り場の 3 ページは見出しが文になっていて一覧で探しにくいため、短い呼び名を持つ。id はそのページの見出しの id
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

export type TocItem = { id: string; label: string };

type TocCopy = { button: string; heading: string; close: string };

const copy: Record<Locale, TocCopy> = {
  ja: { button: "目次", heading: "このページの目次", close: "目次を閉じる" },
  en: { button: "Contents", heading: "On this page", close: "Close contents" },
  de: { button: "Inhalt", heading: "Auf dieser Seite", close: "Inhalt schließen" },
  fr: { button: "Sommaire", heading: "Sur cette page", close: "Fermer le sommaire" },
  es: { button: "Índice", heading: "En esta página", close: "Cerrar el índice" },
  it: { button: "Indice", heading: "In questa pagina", close: "Chiudi l’indice" },
};

export function pageTocCopy(locale: Locale): TocCopy {
  return copy[locale];
}

/** 個人向けのホームページ制作（日本語だけ。英語のページは短い案内なので付けない） */
export const personalToc: readonly TocItem[] = [
  { id: "ws-overview", label: "ひと目でわかる" },
  { id: "ws-ai", label: "AI への頼み方" },
  { id: "ws-consult", label: "相談できること" },
  { id: "ws-works", label: "作っている人" },
  { id: "ws-designs", label: "3つのデザインと体験版" },
  { id: "ws-pricing", label: "料金" },
  { id: "ws-includes", label: "料金に含まれるもの" },
  { id: "ws-contents", label: "載せたい内容を確かめる" },
  { id: "ws-services", label: "使うサービス" },
  { id: "ws-excludes", label: "含まれないもの" },
  { id: "ws-update", label: "公開後の更新" },
  { id: "ws-faq", label: "よくある質問" },
  { id: "ws-flow", label: "流れとお申し込み" },
];

export const advisoryToc: Record<"ja" | "en", readonly TocItem[]> = {
  ja: [
    { id: "wa-benefits", label: "顧問で変わること" },
    { id: "wa-start", label: "最初の1か月" },
    { id: "wa-monthly", label: "毎月やること" },
    { id: "wa-excludes", label: "含まれないこと" },
    { id: "wa-pricing", label: "料金と払い方" },
    { id: "wa-flow", label: "始めるまでの流れ" },
    { id: "wa-faq", label: "よくある質問" },
  ],
  en: [
    { id: "wa-benefits", label: "What changes" },
    { id: "wa-start", label: "The first month" },
    { id: "wa-monthly", label: "Every month" },
    { id: "wa-excludes", label: "Not included" },
    { id: "wa-pricing", label: "Prices and payment" },
    { id: "wa-flow", label: "How to start" },
    { id: "wa-faq", label: "Questions" },
  ],
};

export const companyToc: Record<"ja" | "en", readonly TocItem[]> = {
  ja: [
    { id: "wc-capabilities", label: "対応できること" },
    { id: "wc-price", label: "料金" },
    { id: "wc-works", label: "事例と制作者" },
    { id: "wc-flow", label: "ご依頼の流れ" },
    { id: "wc-estimate", label: "見積もりを依頼する" },
  ],
  en: [
    { id: "wc-capabilities", label: "What we can build" },
    { id: "wc-price", label: "Pricing" },
    { id: "wc-works", label: "Our work" },
    { id: "wc-flow", label: "How it works" },
    { id: "wc-estimate", label: "Request a quote" },
  ],
};
