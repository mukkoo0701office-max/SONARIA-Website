import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import LessonManage from "@/components/lessons/LessonManage";
import { getDictionary } from "@/data/dictionaries";
import { siteImages } from "@/data/images";
import { lessonCopy, lessonLocales } from "@/data/lessonBooking";
import { isLocale, type Locale } from "@/lib/i18n";
import { lessonIcons } from "@/data/brandIcons";

type Props = { params: Promise<{ locale: string }> };

// 予約の管理ページ（確定のメールのリンク /lessons/manage/?t=<合言葉> から開く。2026-12-21 運営者の指示）。
// 生徒が自分でレッスンのキャンセルと希望日の出し直し（日程の変更の依頼）をする。日本語・英語のページだけ作る（予約ページと同じ）
// - 静的書き出し。合言葉はページを開いてからブラウザで読み、受付（Edge Function lesson）に問い合わせる
// - 検索エンジンに載せない・リンクをたどらせない（index:false, follow:false）
// - リファラーを送らない（ほかのページへ移っても URL を渡さない）。解析は読み込まない（lib/noTracking.ts）
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（予約ページ lessons/book と同じ作り）
export function generateStaticParams() {
  return lessonLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = lessonCopy(locale).manage;
  return { title: t.title, description: t.metaDescription, robots: { index: false, follow: false }, referrer: "no-referrer", ...lessonIcons };
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = lessonCopy(locale).manage;
  return (
    <PageHero image={siteImages.lessons} alt={getDictionary(locale).images.alt.lessons} title={t.title} lead={t.lead}>
      <div className="mt-8">
        <LessonManage locale={locale} />
      </div>
    </PageHero>
  );
}
