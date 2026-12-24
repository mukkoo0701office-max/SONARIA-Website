import type { ImageKey } from "@/data/images";

// ページの一覧。ナビ・スライド・フッター・仮ページはここを参照する
export type PageKey =
  | "home"
  | "scores"
  | "bowing"
  | "lessons"
  | "recording"
  | "performance"
  | "community"
  | "profile"
  | "teachers"
  | "teacherRegister"
  | "about"
  | "contact"
  | "apply"
  | "privacy"
  | "commerce"
  | "scoreTerms"
  | "webTerms";

export const pagePaths: Record<PageKey, string> = {
  home: "/",
  scores: "/scores/",
  bowing: "/bowing/",
  lessons: "/lessons/",
  recording: "/recording/",
  performance: "/performance/",
  community: "/community/",
  profile: "/profile/",
  teachers: "/teachers/",
  teacherRegister: "/teachers/register/",
  about: "/about/",
  contact: "/contact/",
  apply: "/apply/",
  privacy: "/legal/privacy/",
  // 特定商取引法に基づく表示（決済の導入に合わせて追加）
  commerce: "/legal/commerce/",
  // 楽譜の利用条件・権利者の方へ（2026-12-08。公開停止の依頼の窓口）
  scoreTerms: "/legal/scores/",
  // ホームページ制作の利用規約（2026-12-10。docs/decisions/0013。申込フォームは日本語のみのため本文は日本語）
  webTerms: "/legal/web/",
};

// ヘッダーのナビ（トップページ改修指示書 v1.0 §2 をもとに、2026-12-03 運営者の指示で変更）
// - 「向山弦楽コミュニティ」はトップの主要導線にしない。レッスン・管理人のページとフッターから案内する
// - 初めての人が探す「STRAURAについて」「お問い合わせ」をヘッダーに出す
// - 「ホーム」はロゴがトップへのリンクを兼ねるため外す（項目数を 9 のまま保ち、PC の横並びに収める）
// - 管理人のレッスンは講師検索より優先度が高い（運営者の決定）ため、無料の柱（楽譜・講師）の直後に置く
export const headerNav: readonly PageKey[] = [
  "scores",
  "teachers", // 2026-11-29 運営者の指示で追加（無料サービスの柱）
  "lessons",
  "bowing",
  "recording",
  "performance",
  // 2026-12-05 運営者の指示: 「管理人について」は「STRAURAについて」に統合（同じページで説明する）
  "about",
  "contact",
];

// トップページのメインビジュアル（指示書 §3 の順序）。文言は dictionaries の hero.slides
// "web" はホームページ制作・AI導入（Web 事業）。日本語・英語のページしかないため、ほかの言語では英語のページへ（ピックアップと同じ）
export type HeroSlideKey = PageKey | "web";
export const heroSlides: readonly { key: HeroSlideKey; image: ImageKey }[] = [
  // 2026-12-24 運営者の指示（docs/decisions/0034）: 「STRAURAについて」（key: home）は「管理人について」と、「楽譜を探す」はすぐ下の検索と重なるので外した
  // 2026-12-03: 管理人のレッスンを有料サービスの先頭にする（運営者の決定）
  { key: "lessons", image: "lessons" },
  { key: "bowing", image: "bowing" },
  { key: "recording", image: "recording" },
  { key: "performance", image: "performance" },
  // 「向山弦楽コミュニティ」は 2026-12-03 運営者の指示でメインビジュアルから外した（レッスン・管理人のページから案内）
  { key: "profile", image: "profile" },
  // 2026-12-22 運営者の指示（docs/decisions/0023）: ホームページ制作・AI導入を載せる。
  // 終わりなく回る並びなので、いちばん後ろに置くと、開いた画面で最初の画像のすぐ左に見える（音楽のサービスより前には出さない）
  { key: "web", image: "webAi" },
];

// メインビジュアルの下に並ぶ小窓の画像（2026-12-22 運営者の指示「小窓を見れば、どんなサービスがあるか分かるように」）。
// 大きな画像の縮小ではなく、サービスの目印になる物だけに寄った専用の切り抜き（assets/photos/build_hero_thumbs.py）。
// 小窓の短い名前は dictionaries の hero.thumbs
export const heroThumbSize = { width: 360, height: 270 };
export const heroThumbSrc = (key: HeroSlideKey) => `/images/site/hero-thumbs/${key}.jpg`;

// 「管理人について」への導線は、統合先（STRAURAについて）の管理人のセクションへ
export const curatorPath = `${pagePaths.about}#curator`;

// 音楽サービスのまとめのページ（2026-12-13 claude-hub Issue #261。上部メニューの「音楽サービス」の見出しの行き先）。
// PageKey には入れない（入れるとメインビジュアルなど全言語の辞書に項目が要るため）。sitemap には sitemap.ts で足す
export const musicServicesPath = "/services/music/";

// フッターのサイト内リンク
export const footerNav: readonly PageKey[] = [
  "scores",
  "teachers",
  "bowing",
  "lessons",
  "recording",
  "performance",
  "community",
  "about",
];

// SNS。url が null のものはリンクにしない（クリックしても移動しない）
// 2026-12-03 運営者の指示: X は @2108113。Instagram・YouTube は使わないので載せない
export type SocialKey = "x";
export const socialLinks: readonly { key: SocialKey; label: string; url: string | null }[] = [
  { key: "x", label: "X @2108113", url: "https://x.com/2108113" },
];

// 管理人の執筆・発信の場（管理人プロフィールのページだけで使う。CLAUDE.md: 個人を前面に出すのはプロフィールのみ）
// 運営者の指示（2026-11-27）。X の URL は共有用の「?s=11」を除いた正規の形にしている
export const curatorChannels = [
  { key: "note", url: "https://note.com/2108113" },
  { key: "x", url: "https://x.com/2108113" },
] as const;
export type CuratorChannelKey = (typeof curatorChannels)[number]["key"];

// 外部サイト
export const externalLinks = {
  // 向山弦楽コミュニティの既存サイト（docs/SONARIA_PROJECT_VISION.md §5）
  community: "https://mukstrings.mints.ne.jp/",
} as const;
