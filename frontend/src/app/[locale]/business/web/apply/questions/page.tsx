import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import WebQuestionsForm from "@/components/forms/WebQuestionsForm";
import { pageBanners } from "@/data/images";
import { webQuestionsCopy } from "@/data/webQuestions";

// ホームページ制作の事前の質問フォーム（docs/web-business/12-questionnaire.md・決定 0018）。日本語だけ。
// 「その人だけが開けるリンク」（#t=<合言葉>）から開く。合言葉は URL のハッシュに置き、読んだらすぐ消す。
// - 検索エンジンに載せない・リンクをたどらせない（index:false, follow:false）
// - リファラーを送らない（ほかのサイトへ移っても URL を渡さない）
// - 広告（/business/ 以下は出さない）と解析（lib/noTracking.ts）を読み込まない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（フォーム部品は既存の FormParts を使う）
export function generateStaticParams() {
  return [{ locale: "ja" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = webQuestionsCopy().meta;
  return { title: t.title, description: t.description, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function Page() {
  const t = webQuestionsCopy();
  return (
    <PageHero image={pageBanners.business} alt="" title={t.title} lead={t.lead}>
      <div className="mt-8">
        <WebQuestionsForm />
      </div>
    </PageHero>
  );
}
