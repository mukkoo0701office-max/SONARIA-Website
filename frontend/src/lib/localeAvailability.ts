// 一部の言語にしかないページの一覧（パス → あるページの言語）。言語の切り替えで、無いページへのリンクを作らないために使う。
// サーバー側（レイアウト）で計算し、ヘッダー・フッターの切り替えに渡す。全言語にあるページは含めない（一覧を小さく保つ）
import { categories, categoryLocales, composerLocales, publishedComposers, workLocales, works } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { blogLocales, blogMonths, blogPaths, blogPosts } from "@/data/blog";
import { businessLocales, businessPaths } from "@/data/business";
import { templateSalesPath } from "@/data/webTemplates";
import { webConsultPath } from "@/data/webConsult";
import { webApplyPath } from "@/data/webSales";
import { webQuestionsPath } from "@/data/webQuestions";
import { advisoryAdReturnPath, advisoryApplyPath } from "@/data/advisory";
import { advisoryTermsPagePath } from "@/data/advisoryTerms";
import { supportApplyPath } from "@/data/support";
import { supportTermsPagePath } from "@/data/supportTerms";
import { adApplyPath } from "@/data/adApply";
import { adTermsPagePath } from "@/data/adTerms";
import { webCompanyGuidePath } from "@/data/webCompany";
import { lessonLocales } from "@/data/lessonBooking";
import { locales, type Locale } from "@/lib/i18n";
import type { PartialLocalePaths } from "@/lib/localeSwitch";


export function partialLocalePaths(): PartialLocalePaths {
  const out: Record<string, readonly Locale[]> = {};
  const add = (path: string, available: readonly Locale[]) => {
    if (available.length < locales.length) out[path] = available;
  };
  for (const w of works) add(libraryPaths.work(w.id), workLocales(w));
  for (const c of publishedComposers) add(libraryPaths.composer(c.id), composerLocales(c));
  for (const cat of categories) add(libraryPaths.category(cat.id), categoryLocales(cat.id));
  // カテゴリの一覧ページ（/scores/category/）は存在しないので、さらに上（楽譜の一覧）へ移動させる
  add("/scores/category/", []);
  // レッスンの生徒登録・予約（日本語・英語だけ）
  add("/lessons/register/", lessonLocales);
  add("/lessons/book/", lessonLocales);
  // 予約の管理ページ（確定のメールのリンクから開く。2026-12-21）
  add("/lessons/manage/", lessonLocales);
  // 管理人ブログ（日本語だけ。docs/decisions/0037）。ほかの言語へ切り替えたときはトップへ移動させる
  if (blogPosts.length > 0) {
    add(blogPaths.index, blogLocales);
    add(blogPaths.archive, []);
  }
  for (const m of blogMonths) add(blogPaths.month(m.id), blogLocales);
  for (const p of blogPosts) add(blogPaths.post(p.slug), blogLocales);
  // 事業紹介（日本語・英語だけ）
  for (const path of Object.values(businessPaths)) add(path, businessLocales);
  // 旧ホームページテンプレートの比較ページ・旧制作相談のページ（2026-12-10 に統合して転送だけ。日本語・英語だけ）
  add(templateSalesPath, businessLocales);
  add(webConsultPath, businessLocales);
  // 企業・事業者向けのサービス資料（印刷用）は日本語だけ
  add(webCompanyGuidePath, ["ja"]);
  // ホームページ制作の申込フォームは日本語だけ（docs/decisions/0013 #6）
  add(webApplyPath, ["ja"]);
  // 事前の質問フォームも日本語だけ（docs/web-business/12-questionnaire.md）
  add(webQuestionsPath, ["ja"]);
  // Web・AI 顧問の申込と、広告枠の支払いの戻り先も日本語だけ（docs/payments/ADVISORY_DESIGN.md）
  add(advisoryApplyPath, ["ja"]);
  add(advisoryAdReturnPath, ["ja"]);
  // 顧問の販売ページ（/business/web/advisory/）は 2026-12-13 に作った（日本語・英語。上の businessPaths で登録済み）
  // Web・AI 顧問の利用規約は日本語だけ（申込が日本語だけのため。claude-hub Issue #177）
  add(advisoryTermsPagePath, ["ja"]);
  // ホームページの更新サポートの申込と利用規約も日本語だけ（claude-hub Issue #206）
  add(supportApplyPath, ["ja"]);
  // 更新サポートの案内ページはまだ無い（申込ページだけ）。言語の切り替えは /business/web/ まで上がる
  add("/business/web/support/", []);
  add(supportTermsPagePath, ["ja"]);
  // 楽譜ページの広告枠（広告枠だけの申込。決定 0019）の申込と利用規約も日本語だけ。案内ページ（/business/web/ads/）は businessPaths で登録済み
  add(adApplyPath, ["ja"]);
  add(adTermsPagePath, ["ja"]);
  // 法務のページの一覧（/legal/）は無いので、規約が無い言語ではさらに上（トップ）へ移動させる
  add("/legal/", []);
  return out;
}
