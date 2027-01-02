// サイトで使う画像の一覧。
// public/images/site/ は旧サイト（https://www.mukkoo0701music.jp/）で使っていた写真（運営者の指示で流用。文字入りのバナーは使わない）。
// lesson-desk-music-stand / recording-studio-mic / concert-hall-stage は運営者から提供された写真（2026-11-27）。
// public/images/placeholders/ は抽象的な仮画像。写真に替えるときは、この一覧の src・width・height（と focus）だけを書き換える。
// 画像の代替テキスト（alt）は dictionaries 側（images.alt）で日英それぞれ管理する。
export type ImageKey = "home" | "scores" | "bowing" | "lessons" | "recording" | "performance" | "community" | "profile" | "web" | "webAi";

export type SiteImage = {
  src: string; // public/ からのパス（basePath は withBasePath で付ける）
  srcMobile?: string; // トップのスライドで、正方形で出す幅（768px 未満）だけ別の構図にするときの正方形の画像
  width: number;
  height: number;
  // 細長く切り抜くとき（下層ページの見出し画像）に残したい位置（CSS の object-position。例: "50% 30%"）
  focus?: string;
};

export const siteImages: Record<ImageKey, SiteImage> = {
  // 2026-12-05: 運営者が生成 AI で作った写真に差し替え（assets/photos/build_generated.py。人物の顔なし）
  home: { src: "/images/site/recital-room-bright.jpg", width: 1536, height: 1024, focus: "62% 58%" },
  // 2026-12-05 運営者の指示: ボウイングと同じ写真だったので、本棚のラウンジ（ライブラリ）に差し替え（生成 AI・顔なし）
  scores: { src: "/images/site/library-lounge.jpg", width: 1536, height: 1024, focus: "35% 50%" },
  // 弓の写っている下の方を残す
  bowing: { src: "/images/site/violin-and-bow-on-score.jpg", width: 750, height: 1107, focus: "50% 88%" },
  // 横長の写真はスマホのスライド（縦長）で左右が切れる。主役（譜面台・マイク）が残る位置を focus で指定
  lessons: { src: "/images/site/lesson-desk-music-stand.jpg", width: 1920, height: 640, focus: "12% 50%" },
  recording: { src: "/images/site/recording-studio-mic.jpg", width: 1920, height: 640, focus: "85% 45%" },
  performance: { src: "/images/site/hall-piano-chairs.jpg", width: 1536, height: 1024, focus: "72% 55%" },
  community: { src: "/images/placeholders/community.svg", width: 1600, height: 900 },
  profile: { src: "/images/site/violin-scroll-score.jpg", width: 960, height: 640, focus: "50% 45%" },
  // ピックアップ「ホームページ制作」（Web 事業。生成 AI・顔なし）
  web: { src: "/images/site/web-desk.jpg", width: 1536, height: 1024, focus: "55% 60%" },
  // トップのスライド「ホームページ制作・AI導入」（2026-12-22）。画面の中は、公開している見本サイトの実物（assets/photos/build_web_ai_hero.py で組む）
  webAi: { src: "/images/site/web-ai-devices.jpg", srcMobile: "/images/site/web-ai-devices-sp.jpg", width: 1536, height: 1024 },
};

// Web・AI の売り場ごとの見出し画像（2026-12-22 向山さんの依頼「ヘッダーに中身に合う画像を」）。
// 何の売り場か分かるよう、ページごとに別の絵にする。どれも人物の顔・弦楽器の本体なし。読める文字は、実物の画面と、受付の画面の作業の名前だけ。装飾なので alt は空。
// web-ai-devices は見本サイトの実物の画面。ほかは運営者が生成 AI で作った写真（templates/IMAGE_CREDITS.md）。
// 新しい画像が届いたら、ここの src・width・height・focus だけを書き換える（頼み文は claude-hub の Issue）。
export type BusinessHeroKey = "hub" | "entry" | "personal" | "company" | "advisory" | "dx";
export const businessHeroImages: Record<BusinessHeroKey, SiteImage> = {
  // Web・AI 事業のご案内：相談の席（本棚のあるラウンジの机）
  hub: { src: "/images/site/lounge-bookshelf.jpg", width: 1536, height: 1024, focus: "45% 62%" },
  // ホームページ制作の入口：パソコンとスマホに映る見本のホームページ
  entry: { src: "/images/site/web-ai-devices.jpg", width: 1536, height: 1024, focus: "50% 36%" },
  // 個人向け：窓辺の机でノートパソコンに自分のホームページを開いている手元。2026-12-23 Muse の生成画像（claude-hub #531。顔なし・文字なし、ケースと弓だけで弦楽器の本体なし）
  personal: { src: "/images/site/web-lp-hero-desk.jpg", width: 1536, height: 1024, focus: "42% 56%" },
  // 企業・事業者向け：修理と調整を受け付けている楽器店の受付。入口のカード（webEntryCardImages.company）と同じ写真（2026-12-26 向山さんの「はい」。教室の受付から楽器店の受付に替えた：docs/decisions/0044）
  company: { src: "/images/site/web-entry-company.jpg", width: 1280, height: 720, focus: "15% 42%" },
  // Web・AI 顧問：窓辺の机のノートパソコン（自分の手で直す）
  advisory: { src: "/images/site/web-desk.jpg", width: 1536, height: 1024, focus: "62% 58%" },
  // 業務DX：画面とスピーカーのある仕事机
  dx: { src: "/images/site/daw-studio-desk.jpg", width: 1536, height: 1024, focus: "42% 42%" },
};

// トップの主要カードの写真（運営者から提供・2026-11-29。仮の採用）。原本は assets/photos/、加工は assets/photos/build_photos.py
// base に「-640.webp / -640.jpg / .webp / .jpg」が付いたファイルがある
// wideSizes: パソコンの左の列で、写真を縦いっぱいに広げて出すときの幅（譜面のような細かい絵で、小さい方のファイルが選ばれてぼけるのを防ぐ）
export type CardPhoto = { base: string; width: number; height: number; focus?: string; wideSizes?: string };
export const homeCardPhotos: Record<"scores" | "teachers", CardPhoto> = {
  // 2026-12-26 運営者の指示: 生成 AI の崩れた譜面を、本物の譜面（ブラームス《雨の歌》Op.78 のヴァイオリンのパート譜・ジムロック 1880 年初版）に替えた。
  // 紙・弓・布は元の写真のまま（assets/photos/build_score_card.py）
  scores: { base: "/images/site/home-card-scores", width: 1600, height: 1068, focus: "76% 50%", wideSizes: "1150px" },
  // 2026-12-05: 運営者が生成 AI で作った写真（ピアノを弾く手元。顔なし）に差し替え。旧: home-card-teachers
  teachers: { base: "/images/site/home-card-piano-hands", width: 1536, height: 1024, focus: "45% 60%" },
};

// 弦楽コミュニティのページの見出し画像（運営者から提供・2026-11-29）。文字入りのバナーなので切り抜かずに全体を表示する。
// 原本は assets/brand/community-header-original.png（assets/brand/build_icons.py で縮小）。トップのスライドには使わない（切り抜かれるため）
export const communityHeader: SiteImage = { src: "/images/site/community-header.jpg", width: 1600, height: 533 };

// 管理人の写真（管理人プロフィールのページだけで使う。CLAUDE.md: 個人を前面に出すのはプロフィールと法定表示のみ）
export const curatorPortrait: SiteImage = { src: "/images/site/curator-portrait.jpg", width: 495, height: 400 };

// 2026-12-05 運営者の指示「各ページに写真付きのバナーで色合いを出す」: 見出し画像が無かったページのバナー。
// 装飾として使う（alt=""）。既存の写真の使い回し（人物の顔なし）。差し替えるときはここだけを書き換える
export type BannerKey = "about" | "contact" | "apply" | "business" | "composers" | "teacherRegister" | "tuner" | "blog";
export const pageBanners: Record<BannerKey, SiteImage> = {
  about: siteImages.home,
  contact: { src: "/images/site/violin-scroll-score.jpg", width: 960, height: 640, focus: "50% 40%" },
  apply: { src: "/images/site/lesson-desk-music-stand.jpg", width: 1920, height: 640, focus: "30% 50%" },
  business: siteImages.web,
  composers: { src: "/images/site/home-card-scores.jpg", width: 1600, height: 1068, focus: "60% 50%" },
  teacherRegister: { src: "/images/site/home-card-teachers.jpg", width: 890, height: 593, focus: "50% 50%" },
  // チューナー・メトロノーム（運営者提供のホールの写真）
  tuner: { src: "/images/site/concert-hall-stage.jpg", width: 1920, height: 640, focus: "50% 55%" },
  // 管理人ブログ（2026-12-26）。机の上のノートとペン。奥にグランドピアノ
  blog: { src: "/images/site/studio-desk-piano.jpg", width: 1536, height: 1024, focus: "50% 84%" },
};

/**
 * 個人向けホームページ制作の LP の中の挿絵（2026-12-23 Muse の生成画像。claude-hub #531）。
 * 顔なし・文字なし・弦楽器の本体なし。生成画像なので、実在の人物や場所の写真として扱わない。
 */
export const personalLpImages: Record<"ask" | "consult", SiteImage & { alt: string }> = {
  ask: {
    src: "/images/site/web-lp-ask-ai.jpg",
    width: 1536,
    height: 1024,
    focus: "50% 34%",
    alt: "ノートパソコンで AI に言葉で頼んでいる手元。画面は対話の吹き出しの形だけ",
  },
  consult: {
    src: "/images/site/web-lp-consult.jpg",
    width: 1536,
    height: 1024,
    focus: "50% 42%",
    alt: "机をはさんで、ホームページを見ながら相談している2人の手元とノート",
  },
};

/**
 * ホームページ制作の入口（/business/web/）のカードの写真（2026-12-24 向山さんの依頼「内容1つに画像1枚。個人向けと企業向けの差が分かる、リアルな物」）。
 * 1 枚ごとに場所・道具・光を変えて、文字を読む前に見分けられるようにする。生成 AI の写真で、人物の顔なし。実在の店・お客さまの写真として扱わない。
 * - personal：個人向け＝自宅のピアノの部屋・木の机・ノートパソコン・窓からの暖かい光（画面は公開している見本サイトの実物）
 * - company：企業・事業者向け＝楽器店の受付・大きな画面の修理の一覧・試し弾きの部屋のピアノ・昼の白い光
 * - advisory：顧問＝机をはさんで 2 人で画面を見ている手元（個人向けの LP の相談の写真と同じ）
 * - ads：広告＝楽譜を探す人の手元（画面は、その人が使う楽譜検索のページの実物。広告枠が出るのは検索の先の作品ページ）
 * base に「.jpg / .webp / -640.jpg / -640.webp」が付いたファイルがある。作り方は assets/photos/build_web_entry_cards.py
 * focus は横長（幅 640px 以上）、focusSmall は正方形に近い形（スマホ）で切り抜くときに残す位置
 */
export type WebEntryCardKey = "personal" | "company" | "advisory" | "ads";
export type WebEntryCardImage = { base: string; width: number; height: number; focus: string; focusSmall: string };
export const webEntryCardImages: Record<WebEntryCardKey, WebEntryCardImage> = {
  personal: { base: "/images/site/web-entry-personal", width: 1280, height: 720, focus: "50% 45%", focusSmall: "24% 50%" },
  company: { base: "/images/site/web-entry-company", width: 1280, height: 720, focus: "50% 62%", focusSmall: "12% 50%" },
  advisory: { base: "/images/site/web-lp-consult", width: 1536, height: 1024, focus: "50% 52%", focusSmall: "18% 50%" },
  ads: { base: "/images/site/web-entry-ads", width: 1280, height: 720, focus: "50% 62%", focusSmall: "38% 50%" },
};
