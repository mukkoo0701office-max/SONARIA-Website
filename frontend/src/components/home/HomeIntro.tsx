import { getDictionary } from "@/data/dictionaries";
import { type Locale } from "@/lib/i18n";

type Props = {
  locale: Locale;
};

// トップページの見える見出し（h1）と紹介文（2026-12-03）。
// スライドは自動で切り替わるため、サイトが何かを伝える文はここで固定して出す。
// 2026-12-10 運営者の指示: 見出しの下の入口ボタン（楽譜を探す↓・講師を探す↓・レッスンを受ける→）は削除した。
// 2026-12-24 運営者の指示: 紹介文は機能の説明をやめ、このサイトで何をしたいか（理念と構想）を短く語る（docs/decisions/0034）。
//   何ができるサイトかは、検索結果に出る説明（辞書の meta.siteDescription）と、このすぐ下の画像・検索が伝える。
// 楽譜・講師の検索はこのすぐ下のセクション、レッスンはスライドとナビから入れる。
export default function HomeIntro({ locale }: Props) {
  const t = getDictionary(locale).homeIntro;

  return (
    <div>
      {/* 日本語の見出しは語の切れ目（辞書の \u200b と読点）でだけ折り返す。入りきらないときだけ途中で折る */}
      <h1 className="max-w-4xl text-balance [overflow-wrap:anywhere] [word-break:keep-all] font-brand text-[26px] leading-snug text-navy sm:text-[34px] lg:text-[40px]">{t.title}</h1>
      {/* 文節の切れ目で折り、最後の行に数文字だけ残さない（対応していないブラウザではふつうの折り返し） */}
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted [text-wrap:pretty] [word-break:auto-phrase] sm:text-base">{t.lead}</p>
    </div>
  );
}
