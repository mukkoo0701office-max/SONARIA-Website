// ホームページ制作の入口（/business/web/）・個人向けのページ（/business/web/personal/）と申込フォーム（/business/web/apply/）のデータと文言。
// 決定: docs/decisions/0013-web-service-redesign-20261210.md、設計: docs/web-business/01・02・10
//
// 不変ルール:
//   - 受付状況の人数は、データベースの public.web_campaign_status() が返す実数だけを表示する。仮の数字・作った数字を出さない。
//     読み込めないときは数字を出さず「受付状況を読み込めませんでした」と出す
//   - 価格の正本はデータベース（web_campaign_tiers）。価格・定員の数字はこのファイルにも静的な HTML にも持たない
//     （料金表も、受付状況を読み込めたときだけデータベースの値で出す）。申込の金額はサーバーが確定する
//   - 支払いはクレジットカードか銀行振込（後払いもできる。2026-12-25、docs/decisions/0036）。振込先（口座）はこのファイルにも公開ページにも出さず、
//     申し込んだ人にだけメールで案内する。後払いの日数は書かない（期限は案内のメールで伝える）
//   - 申込フォームは日本語だけ（0013 #6）。英語のページには申込フォームを出さない
//   - 実績・ご感想の掲載は任意で、価格や対応に影響しないことを販売ページと確認画面に書く
//   - 代表・向山有輝の名前は /business/web/ 以下でだけ出してよい（0013 #1。CLAUDE.md の例外）
//   - 標準の範囲で運営者が決めたのは「修正 1 回」「通話・ビデオ通話・対面のいずれかでアドバイス 1 回（最大 2 時間。2026-12-25）」だけ。
//     アカウントの作成と、サービスどうしをつなぐ設定は料金に含まない（お客様のメールアドレス・パスワードが要るため。追加の見積もりもしない。2026-12-25）。
//     ページ数・写真の枚数・文章量・質問の期間の数字は [提案]（docs/web-business/01 §1.2）のため、ここには書かない
//   - 法人は未設立。法人格を名乗らない
// 注: Node のテストからも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

/** 入口（2 択だけ）。data/business.ts の businessPaths.web と同じ */
export const webIndexPath = "/business/web/";
/** 個人向けのページ（旧 /business/web/ の販売ページの中身を移した。2026-12-10 の整理） */
export const webSalesPath = "/business/web/personal/";
export const webApplyPath = "/business/web/apply/";
// 利用規約・特定商取引法の表示のパスは data/site.ts の pagePaths.webTerms・pagePaths.commerce を使う

/** 仮受付の日数（データベースの web_campaigns.hold_days の初期値と同じ。tests/webSales.test.mjs で確認）。
 *  画面では、受付状況を読み込めたときはデータベースの値を使い、読み込む前の説明文だけこの値を使う */
export const webHoldDays = 7;

// ── 申込フォームの選択肢。受付関数の検証（supabase/functions/_shared/validate.ts の WEB_ORDER_*）と同じ値にする ──
export const webOrderTemplates = ["classic", "modern", "natural", "undecided"] as const;
export type WebOrderTemplate = (typeof webOrderTemplates)[number];
export const webOrderMaterials = ["", "ready", "partial", "none", "undecided"] as const;
export type WebOrderMaterials = (typeof webOrderMaterials)[number];
export const webOrderLaunch = ["", "within1m", "within3m", "within6m", "undecided"] as const;
export type WebOrderLaunch = (typeof webOrderLaunch)[number];
/** どこから来たか（個人向けのページ・体験版・比較ページ（旧。2026-12-10 に個人向けへ統合）・トップ）。分析と対応の参考 */
export const webOrderFrom = ["sales", "demo", "compare", "home"] as const;
export type WebOrderFrom = (typeof webOrderFrom)[number];
/** 支払い方法。値は受付関数・データベースと同じ（supabase/functions/_shared/validate.ts の WEB_ORDER_PAYMENTS） */
export const webOrderPayments = ["card", "bank_transfer"] as const;
export type WebOrderPayment = (typeof webOrderPayments)[number];
export const webOrderLimits = { business: 100, industry: 100, phone: 30, purpose: 300, pages: 300, message: 2000 } as const;

/** 申込フォームへのリンク（デザインを選んだ状態で開く） */
export function applyHref(localizedApplyPath: string, template?: WebOrderTemplate, from?: WebOrderFrom): string {
  const q = new URLSearchParams();
  if (template && template !== "undecided") q.set("template", template);
  if (from) q.set("from", from);
  const s = q.toString();
  return s ? `${localizedApplyPath}?${s}` : localizedApplyPath;
}

/** URL の ?template= / ?from= を、許可した値のときだけ読む */
export function readApplyQuery(search: string): { template: WebOrderTemplate | null; from: WebOrderFrom | null } {
  const q = new URLSearchParams(search);
  const t = q.get("template") ?? "";
  const f = q.get("from") ?? "";
  return {
    template: (webOrderTemplates as readonly string[]).includes(t) ? (t as WebOrderTemplate) : null,
    from: (webOrderFrom as readonly string[]).includes(f) ? (f as WebOrderFrom) : null,
  };
}

/** 円の表示（日本語） */
export const yenJa = (n: number) => `${n.toLocaleString("ja-JP")}円`;

// キャンセルの扱い（docs/web-business/02 §2.7。2026-12-10 運営者が一任 → この文言を採用。2026-12-25 後払いに合わせて、区切りを「制作を始める前か、あとか」にそろえた）
const cancellationJa =
  "制作を始める前は、いつでも無料で取りやめられます。お支払い済みの場合は、全額を返金します（Stripe の手数料を含め、STRAURA が負担します）。制作を始めたあとの取りやめは返金できず、後払いでまだお支払いいただいていない場合は、料金をお支払いいただきます。取りやめた枠は、次にお申し込みの方に引き継がれます。";
const optionalJa = "キャンペーン価格でも、制作実績への掲載やご感想の提出は任意です。価格や対応には影響しません。";

// ── 受付状況の表示（販売ページ・申込フォームで共通） ──
export type CampaignStatusCopy = {
  heading: string;
  campaignName: string;
  loading: string;
  error: string;
  paused: string;
  ended: (regularPrice: string) => string;
  tierLine: (label: string, price: string) => string;
  confirmed: (n: number, capacity: number) => string;
  pending: (n: number) => string;
  total: (n: number, capacity: number) => string;
  current: (label: string, price: string) => string;
  /**
   * 値段の一かたまり（2026-12-26 向山さんの決定：先着の第1期・第2期は残し、通常価格は買い切り）。
   * priceLabel は、いま申し込んだら払う値段の見出し（段階の名前はデータベースの値）。regularAfter は先着の段階のときだけ添える
   */
  priceLabel: (label: string) => string;
  /** 2つの塊で表示し、塊の中では折り返さない（「…ありませ／ん」と1字だけの行を出さないため） */
  oneTimeNote: readonly [string, string];
  regularAfter: (price: string) => string;
  /** 買い切りに何が入っているか（値段のすぐ下に出す） */
  oneTimeIncludes: string;
  optional: string;
};

const statusJa: CampaignStatusCopy = {
  heading: "キャンペーンの受付状況",
  campaignName: "ホームページ制作スタートキャンペーン",
  loading: "受付状況を読み込んでいます…",
  error: "受付状況を読み込めませんでした。時間をおいて、もう一度ページを開いてください。",
  paused: "現在、新しいお申し込みを停止しています。",
  ended: (p) => `キャンペーンは終了しました。通常価格は買い切りで ${p}`,
  tierLine: (l, p) => `${l} ${p}`,
  confirmed: (n, c) => `${n} / ${c}名 受付済み`,
  pending: (n) => `（ほか${n}名お手続き中）`,
  total: (n, c) => `全体 ${n} / ${c}名`,
  current: (l, p) => `いまお申し込みいただくと：${l} ${p}`,
  priceLabel: (l) => `いまの価格（${l}）`,
  oneTimeNote: ["買い切り・税込み。", "STRAURA への月額はありません"],
  regularAfter: (p) => `先着の枠が埋まったあとは、通常価格 ${p}（買い切り）`,
  oneTimeIncludes: "制作・公開前の修正 1 回・相談 1 回（最大 2 時間）・手順書と AI への指示書が、すべて入っています",
  optional: optionalJa,
};

// ── 個人向けのページ（/business/web/personal/） ──
// 並び（2026-12-22 当時。いまの並びは personal/page.tsx の「読む順」）: 1 メッセージ → 2 AI の使用例 → 3 制作内容 → 4 料金 → 5 公開後の更新のしかた → 6 事例 → 7 よくある質問 → 8 お申し込み
// 申込ボタンは最初の画面と最後の 2 か所だけ（デザインのカードの「このデザインで申し込む」は選んだ状態で開くリンクとして残す）
export type WebSalesCopy = {
  meta: { title: string; description: string };
  /** titleParts は見出しの改行できる切れ目（スマホで単語の途中で切れないように。つなげると title と同じ） */
  hero: { eyebrow: string; title: string; titleParts: readonly string[]; lead: string; badges: readonly string[]; apply: string; pausedNote: string };
  /**
   * 最初の画面の「何をしたら、何が手に入るか」（2026-12-22 向山さんの依頼。いちばん伝えたい約束を最初に、単純明快に）。
   * when は順番を言う短い言葉（番号ではなく「申し込むと」など）。get が手に入ること。言い過ぎない（tests/webSales.test.mjs）
   */
  /** get は文節ごとに分けた文。画面では文節の切れ目でだけ折り返す（つなげると1文。Safari でも1〜2字だけの行が出ないように） */
  promise: { heading: string; items: readonly { when: string; get: readonly string[]; note?: string }[] };
  /**
   * 頼み方・アイデアの相談（制作者の向山）。料金に込みの「アドバイス 1 回」の範囲だけを約束する。
   * 回数を増やす・別料金の相談は、運営者が決めるまで書かない
   */
  consult: { heading: string; lead: string; topics: readonly string[]; scope: string; more: string; moreLink: string };
  /**
   * ひと目でわかる全体（2026-12-26 向山さんの依頼：サービスの構造を分かりやすく）。
   * 型：3列カード（STRAURA がすること／かかるお金／あなたがすること）と、直し方の比べ表（無料の AI／有料の Claude／更新サポート）。
   * 値段の数字は持たない（かかるお金の列は、データベースのいまの値段〈買い切り〉を部品が読む）
   */
  overview: {
    heading: string;
    /** 並びは「もらえる物（STRAURA がすること）→ いくら → あなたがすること」。公開後は下の比べ表 */
    gets: { title: string; items: readonly string[] };
    cost: { title: string; items: readonly string[] };
    yours: { title: string; items: readonly string[] };
    waysHeading: string;
    waysHead: { way: string; effort: string; cost: string };
    ways: readonly { label: string; effort: string; cost: string; easy?: boolean; soon?: boolean }[];
  };
  status: CampaignStatusCopy;
  /**
   * AI の使用例。会話は架空の例で、そのことを note で必ず示す。AI の返事は実際の手順どおりにする
   * （無料の AI：変更案を作る → ご自身が GitHub で貼り替えて保存／有料の Claude：直して確認用のページを作る → ご自身が公開のボタンを押す）。
   * ways は使う AI ごとの手間（2026-12-25 向山さんの依頼：有料の Claude なら貼り替えも要らない楽さを伝える）。via は AI の吹き出しの名前（無ければ aiLabel）
   */
  aiExamples: {
    heading: string;
    lead: string;
    /** more の例は畳む（読まなくていい物は畳む。2026-12-25 向山さんの依頼） */
    moreLabel: string;
    saveNote: string;
    note: string;
    userLabel: string;
    aiLabel: string;
    items: readonly { user: string; ai: string; via?: string; more?: boolean }[];
  };
  includes: { heading: string; lead: string; items: readonly { title: string; body: string }[] };
  /** 載せたい内容の選択（表示のためだけの選択。送信しない） */
  contents: {
    heading: string;
    lead: string;
    standardHeading: string;
    standard: readonly string[];
    extraHeading: string;
    extra: readonly string[];
    hint: string;
    allStandard: string;
    hasExtra: string;
    extraLink: string;
  };
  /** 公開後の更新のしかた（AI対応の中身）。AI が自動で直す・勝手に公開する、とは書かない。paid は有料の Claude を使う場合（tests/webSales.test.mjs） */
  update: { heading: string; lead: string; freeLabel: string; steps: readonly string[]; paidLabel: string; paid: string; recovery: string; caution: readonly string[] };
  /**
   * 使うサービス（2026-12-25 向山さんの依頼：お客が使うサービスを明朗に）。web-kit と手順書で実際に使う物だけ。
   * 登録と設定はお客様ご自身（メールアドレス・パスワードが要るため。料金に含まない）
   */
  services: { heading: string; lead: string; requiredHeading: string; required: readonly { name: string; body: string }[]; optionalHeading: string; optional: readonly { use: string; name: string; body: string }[]; note: string };
  excludes: { heading: string; notIncludedHeading: string; notIncluded: readonly string[]; costsHeading: string; costs: readonly string[] };
  /** arrange は「〇〇のような雰囲気に」と頼めば見本から組み替えられること（2026-12-25 向山さんの依頼）。content.js で変えられる範囲だけを書く */
  designs: { heading: string; lead: string; arrange: string; demo: string };
  flow: { heading: string; steps: readonly { title: string; body: string }[] };
  pricing: { heading: string; lead: string; tier: string; price: string; seats: string; capacity: (n: number) => string; unlimited: string; now: string; custom: string; customLink: string; note: string };
  /** 事例: いまは STRAURA 自身のサイトだけ（お客様の案件とは書かない）。お客様の声は 0 件のため出さない */
  works: { heading: string; lead: string; siteName: string; siteBody: string; creatorHeading: string; creatorName: string; creatorRole: string; creatorBody: string };
  faq: { heading: string; items: readonly { q: string; a: string }[] };
  cta: { heading: string; body: string; button: string; custom: string };
  legal: { terms: string; commerce: string };
  yen: (n: number) => string;
};

const salesJa: WebSalesCopy = {
  meta: {
    title: "個人向けホームページ制作（AI対応ホームページ制作パッケージ）",
    description: "STRAURA の個人向けホームページ制作。3つのデザインをもとに、制作から公開、使い始めまでをお手伝いします。公開後は、無料の ChatGPT・Claude に変更案を作ってもらうか、有料の Claude に頼んで、ご自身で直していけます。お支払いはクレジットカードか銀行振込です。",
  },
  hero: {
    eyebrow: "STRAURA ホームページ制作 個人向け",
    title: "自分のホームページを、自分のAIで、思いどおりに。",
    titleParts: ["自分の", "ホームページを、", "自分のAIで、", "思いどおりに。"],
    lead: "作るのは STRAURA。直すのは、あなた。業者の更新を待つ必要はありません。",
    badges: ["1 回払いの買い切り", "STRAURA への月額なし", "制作を始める前はキャンセル無料"],
    apply: "申し込む",
    pausedNote: "受付を停止している間は、申込フォームを送信できません。",
  },
  promise: {
    heading: "することと、手に入るもの",
    items: [
      { when: "申し込むと", get: ["あなたの活動に", "合わせた", "ホームページが、", "あなたの", "持ち物として", "公開されます"] },
      { when: "公開したら", get: ["直したいところは、", "あなたの AI に", "言葉で頼んで", "直せます"] },
      { when: "迷ったら", get: ["頼み方や", "アイデアは、", "作った向山に", "相談できます"], note: "料金に含まれる相談 1 回（最大 2 時間）" },
    ],
  },
  consult: {
    heading: "頼み方に迷ったら、作った本人に聞ける",
    lead: "どう頼めば思いどおりになるのか。どんなホームページにしたいのか。AI への頼み文の書き方や、デザイン・載せる内容のアイデアを、制作者の向山に相談できます。",
    topics: ["AI への頼み文の書き方", "デザインや載せる内容のアイデア", "更新の手順でつまずいたところ"],
    scope: "料金には、通話・ビデオ通話・対面のいずれかで 1 回分の相談（アドバイス 1 回・最大 2 時間）が含まれます。",
    more: "毎月続けて相談したい方には、月額の Web・AI 顧問があります。",
    moreLink: "Web・AI 顧問のページへ",
  },
  status: statusJa,
  overview: {
    heading: "ひと目でわかる、このサービス",
    gets: { title: "STRAURA がすること", items: ["3つのデザインをもとに作って、公開まで進める", "直し方の手順書と AI への指示書を渡す"] },
    cost: { title: "かかるお金", items: ["独自ドメインを使うなら、その年額", "有料の AI を使うなら、その利用料"] },
    yours: { title: "あなたがすること", items: ["手順書のとおりに GitHub と Cloudflare のアカウントを作る", "確認用のページを見て、公開のボタンを押す"] },
    waysHeading: "公開したあとの直し方は、3つから選べます",
    waysHead: { way: "直し方", effort: "あなたの手間", cost: "費用" },
    ways: [
      { label: "無料の ChatGPT・Claude", effort: "指示書とファイルを貼って頼み、出てきた内容を GitHub の画面で貼り替えて保存します", cost: "無料" },
      { label: "有料の Claude（Pro など）", effort: "頼むだけです。Claude が直して、確認用のページまで作るので、見て公開のボタンを押します", cost: "Claude の利用料（ご自身で契約）", easy: true },
      { label: "更新サポート（準備中）", effort: "文章・写真・料金の差し替えを、任せられるようにする予定です。アカウントの設定も、お手伝いする予定です", cost: "月額（受付の開始は、このページでお知らせします）", soon: true },
    ],
  },
  aiExamples: {
    heading: "直したいことが、そのまま頼み文になる",
    lead: "変えたいところを、AI に言葉で伝えるだけです。お渡しする指示書があるので、AI は決まりを守って直します。",
    moreLabel: "ほかの頼み方の例",
    saveNote: "どちらの方法でも、ご自身が保存するか公開のボタンを押すまで、公開中のページは変わりません。",
    note: "会話は架空の例です。実際の AI の答えは、使う AI や頼み方によって変わります。",
    userLabel: "あなた",
    aiLabel: "AI",
    items: [
      { user: "プロフィールを更新して。オンラインのレッスンも始めました。", ai: "プロフィールに、オンラインのレッスンの一文を足した変更後の内容を作りました。GitHub の画面で同じファイルを開き、貼り替えて保存してください。" },
      { more: true, user: "料金表を変更して。体験レッスンの行を足したい。", ai: "料金表に体験レッスンの行を足しました。金額が合っているか確かめてから、GitHub の画面で貼り替えて保存してください。" },
      { more: true, user: "お知らせを追加して。年末年始はお休みします。", ai: "お知らせの先頭に、年末年始のお休みの案内を足しました。日付を確かめて、GitHub の画面で貼り替えて保存してください。" },
      { user: "カフェのような、明るくてやわらかい雰囲気にしたい。", via: "有料の Claude", ai: "デザインを Natural に、最初の画面を写真が大きく出る形に、ボタンを落ち着いた緑に変えて、確認用のページを作りました。見て、よければ公開のボタンを押してください。" },
    ],
  },
  includes: {
    heading: "料金に含まれるもの",
    lead: "次の内容がすべて含まれます。プランは分けていません。",
    items: [
      { title: "STRAURA と同じ土台", body: "STRAURA を表示しているのと同じ仕組み（Cloudflare から配信する、表示が速く壊れにくい静的なサイト）で作ります。" },
      { title: "デザイン", body: "Classic・Modern・Natural のどれかをもとに、事業に合わせて見出しや並び順、ボタンの文言を整えます。" },
      { title: "文章と写真の配置", body: "ご用意いただいた文章を整え、写真の大きさや形式を調整して配置します。" },
      { title: "スマートフォンとパソコンの表示確認", body: "iPhone・Android・パソコンのブラウザで表示を確かめます。" },
      { title: "基本的な検索対策", body: "ページごとのタイトルと説明文、SNS で共有したときの表示、検索エンジン向けの設定を行います。" },
      { title: "公開までの手順書", body: "GitHub・Cloudflare のアカウント作成から公開、独自ドメインの接続まで、1画面ずつの手順書をお渡しします。設定はご自身で行います。" },
      { title: "修正 1 回", body: "プレビューを見ていただき、修正点をまとめてお伝えいただいたものを 1 回反映します。" },
      { title: "アドバイス 1 回（最大 2 時間）", body: "通話・ビデオ通話・対面のいずれかで 1 回。操作の説明や、更新のしかた、頼み方のご相談を含みます。" },
      { title: "更新の手順書と AI への指示書", body: "公開後にご自身で直すための手順書と、ChatGPT・Claude に貼る指示書、有料の Claude が自分で読む決まりをお渡しします。表示が崩れたときに前の版へ戻す手順も入っています。" },
    ],
  },
  contents: {
    heading: "載せたい内容が、標準に入るか確かめる",
    lead: "載せたい内容を押すと、標準の料金に含まれるかどうかがわかります。ここで選んだ内容は送信されません。",
    standardHeading: "標準に含む",
    standard: ["プロフィール", "写真ギャラリー", "活動実績", "お知らせ", "料金案内", "SNS リンク", "お問い合わせ（1つ）", "レッスン案内"],
    extraHeading: "標準に含まない",
    extra: ["予約", "カートと決済の仕組み", "会員", "多言語"],
    hint: "載せたい内容を押してください。もう一度押すと外れます。",
    allStandard: "選んだ内容は、すべて標準の料金に含まれます。",
    hasExtra: "予約・カートと決済の仕組み・会員・多言語は、この料金には含まれません。必要な方は、企業・事業者向けのページをご覧ください。",
    extraLink: "企業・事業者向けのページへ",
  },
  update: {
    heading: "公開したあとの直し方",
    lead: "無料の ChatGPT・Claude に変更案を作ってもらい、ご自身が GitHub の画面で反映する運用です。有料の Claude なら、頼むだけで済みます。手順は、必要なときに開いてください。",
    freeLabel: "無料の AI で直す手順",
    // 手順はお渡しする手順書（web-kit/guide/update.html の「流れ」）と同じ順番にする
    steps: [
      "お渡しする指示書と、文章や料金をまとめたファイル（content.js）を、無料の ChatGPT や Claude に貼り付けて、変えたいところを伝えます。",
      "変更したあとのファイルの全文を、AI に出してもらいます。",
      "AI の答えを確かめます。頼んだところだけが変わっているかを見ます。",
      "GitHub の画面で同じファイルを開き、全文を貼り替えて保存します。",
      "保存すると自動の検査が走り、通れば数分ほどで公開中のホームページに反映されます。誤りが見つかったときは公開されず、前の表示のままです。",
    ],
    paidLabel: "有料の Claude で直す手順",
    paid: "有料の Claude（Pro など）を使う場合は、最初に一度 Claude と GitHub をつなげば、あとは頼むだけです。Claude が直して検査を通し、確認用のページまで用意します。公開のボタンは、ご自身で押します。手順は手順書に入っています。",
    recovery: "表示が崩れたときは、前の版に戻せます。戻し方は手順書に入っています。",
    caution: [
      "AI が勝手にホームページを公開することはありません。保存や公開のボタンは、いつもご自身で押します。",
      "無料の AI だけで更新できるように作っています。無料プランには利用回数などの制限があり、内容が変わることもあります。",
      "AI の答えが間違っていることもあります。公開したあとは、ホームページの表示を確かめてください。",
    ],
  },
  excludes: {
    heading: "含まれないものと、別にかかる費用",
    notIncludedHeading: "含まれないもの",
    notIncluded: [
      "月額の保守や、継続的な更新の代行（文章・写真・料金の差し替えを任せたい方向けに、別のお申し込みで月額の「更新サポート」を準備しています。受付の開始は、このページでお知らせします）",
      "予約・会員・ネットショップの決済など、独自のシステム開発",
      "2 回目以降の修正、3つ以外のデザイン、ロゴ制作や写真撮影",
      "アカウントの作成と、サービスどうしをつなぐ設定（独自ドメイン・カード決済・アクセス解析・フォーム・AI のプランなど）。お客様のメールアドレスとパスワードで行う設定なので、手順書を見ながらご自身でお願いしています",
      "楽譜・講師の検索とライブラリ、レッスンの予約、管理画面など、STRAURA 独自の仕組み",
    ],
    costsHeading: "お客様のご負担になる費用",
    costs: [
      "ドメインの取得・更新の費用",
      "サーバーなど有料サービスの料金（Cloudflare Pages の無料の範囲で足りない場合）",
      "AI の有料プランの利用料（有料プランを使う場合）",
      "フォームや予約サービスなどの有料プラン",
    ],
  },
  services: {
    heading: "使うサービス",
    lead: "どれもお客様ご自身のアカウントで使います。",
    requiredHeading: "必ず使う",
    required: [
      { name: "GitHub", body: "ホームページのデータの置き場所。無料" },
      { name: "Cloudflare", body: "ホームページを公開する所。無料の範囲で使えます" },
      { name: "AI（Claude）", body: "公開したあとに直すときに使います。無料版で直せます。有料版なら頼むだけ。ほかの AI（ChatGPT など）でも直せます" },
    ],
    optionalHeading: "場合により",
    optional: [
      { use: "独自ドメイン", name: "Cloudflare", body: "ドメインの取得と更新に年額の費用がかかります" },
      { use: "カード決済", name: "Stripe", body: "Stripe で作った支払いのページへ、ボタンでつなぎます。決済ごとに Stripe の手数料がかかります" },
      { use: "アクセス解析", name: "Cloudflare Web Analytics", body: "Cloudflare の画面で入れるだけ。無料" },
      { use: "お問い合わせフォーム", name: "Formspree", body: "送られた内容をメールで受け取ります（ほかのフォームのサービスでも可）。無料の範囲に件数の上限があります" },
    ],
    note: "登録と設定は、メールアドレスとパスワードが要るため、ご自身でお願いしています。準備中の月額の「更新サポート」では、こうした設定もお手伝いする予定です（パスワードはご自身で入力していただき、お預かりしません）。",
  },
  designs: {
    heading: "3つのデザインから、雰囲気に合うものを",
    lead: "デザインごとに、実際の制作と同じ作りの見本のホームページを用意しています。見本の店・教室・人物はすべて架空です。どのデザインも、業種に合わせて文言や並び順を整えます。",
    arrange: "見本のままでなくても大丈夫です。公開したあとも「〇〇のような雰囲気にして」と AI に頼めば、3つのデザイン・最初の画面の形・ボタンの色・並び順を組み替えて、好みに近づけられます。ほかのホームページの文や写真を写すのではなく、雰囲気を寄せる形です。",
    demo: "体験版を見る",
  },
  flow: {
    heading: "申し込みから公開まで、順番にご案内します",
    steps: [
      { title: "お申し込み", body: "フォームを送ると仮受付になり、枠を確保します。この時点ではお支払いは発生しません。" },
      { title: "ヒアリング", body: "ご要望をうかがい、標準の範囲に収まるかを確かめます。" },
      { title: "お支払い", body: `カードは、範囲を確認したあと、お申し込みから ${webHoldDays} 日以内にお支払いいただきます。銀行振込は後払いでき、ホームページができあがってからで大丈夫です。` },
      { title: "アカウントの用意", body: "手順書を見ながら、ご自身で GitHub と Cloudflare のアカウントを作り、STRAURA を招待します。" },
      { title: "制作", body: "お客様のリポジトリに、STRAURA がホームページを作ります。" },
      { title: "確認と修正", body: "プレビューを見ていただき、修正を 1 回反映します。" },
      { title: "公開", body: "お客様のアカウントで公開します。独自ドメインをつなぐ設定は、手順書でご自身で行います。" },
      { title: "使い方の説明", body: "通話・ビデオ通話・対面のいずれかで、最大 2 時間、更新のしかたをご説明します。" },
    ],
  },
  pricing: {
    heading: "いくらで、何が入って、何が入らないか",
    lead: "お支払いは 1 回だけの買い切りで、STRAURA への月額はありません。価格はお申し込みの順番で決まり、表示はすべて税込みです。作った本人への相談 1 回（アドバイス 1 回・最大 2 時間）も、この料金に含まれます。",
    tier: "段階",
    price: "価格（税込み）",
    seats: "定員",
    capacity: (n) => `先着 ${n} 名`,
    unlimited: "—",
    now: "いまの価格",
    custom: "予約などの機能が要る方は、企業・事業者向けのページをご覧ください。",
    customLink: "企業・事業者向けのページへ",
    note: "お申し込みの金額は、送信の時点でサーバーが確定し、確認画面と同じ金額でご請求します。",
  },
  works: {
    heading: "作るのは、現場を知る演奏家です",
    lead: "いまご紹介できるのは、STRAURA 自身のサイトです。お客様の案件ではなく、自社サイトの事例です。",
    siteName: "STRAURA（straura.jp）",
    siteBody: "楽譜と講師の検索、レッスンの予約、カード決済の仕組み、管理画面を備えたサイトです。日本語・英語など 6 言語で公開しています。",
    creatorHeading: "制作者",
    creatorName: "向山 有輝",
    creatorRole: "STRAURA 代表",
    creatorBody: "東京藝術大学音楽学部器楽科を卒業したヴァイオリニストです。2026年に STRAURA を設計・開発して公開し、いまも運用しています。ヒアリングから制作、公開後のご説明まで、同じ担当者が対応します。",
  },
  faq: {
    heading: "申し込む前の、よくある質問",
    items: [
      { q: "無料の AI で足りますか。", a: "足ります。有料の Claude を使うと、頼むだけで済むので楽です（利用料はご負担）。写真は、ご自身で GitHub に入れてから AI に頼みます。" },
      { q: "パソコンや GitHub に慣れていなくても大丈夫ですか。", a: "大丈夫です。1画面ずつの手順書のとおりに進めます。迷ったところは、料金に含まれる相談で聞けます。" },
      { q: "公開したあとに、STRAURA への月額はかかりますか。", a: "STRAURA への月額はかかりません。かかるのは、独自ドメインの年額と、有料の AI を使う場合の利用料だけです。" },
      { q: "公開前の修正は何回できますか。", a: "1 回です。直してほしいところを、まとめてお伝えください。公開したあとは、ご自身の AI で直せます。" },
      { q: "キャンセルはできますか。", a: cancellationJa },
      { q: "支払い方法は何がありますか。", a: `クレジットカード（Stripe による決済）か、銀行振込です。カードは、ヒアリングのあと、お申し込みから ${webHoldDays} 日以内。銀行振込は後払いでき、ホームページができあがってからで大丈夫です。` },
    ],
  },
  cta: {
    heading: "申し込みは、ここから",
    body: "フォームの送信で仮受付になります。内容をうかがって範囲を確認してから、お支払いのご案内をします。",
    button: "申込フォームへ進む",
    custom: "予約・決済などの機能が必要な方は、企業・事業者向けのページへ",
  },
  legal: { terms: "ホームページ制作の利用規約", commerce: "特定商取引法に基づく表示" },
  yen: yenJa,
};

// 英語の個人向けページ: 申込フォームは日本語だけのため、サービスの概要・3つのデザイン・日本語のページへの案内だけを出す
// [要決定] 英語でも販売ページ全体を出すか（0013 は申込フォームを日本語だけと決めた）
export type WebSalesEnNotice = {
  meta: { title: string; description: string };
  title: string;
  lead: string;
  body: readonly string[];
  japanese: string;
  consult: string;
  designsHeading: string;
  designsLead: string;
  demo: string;
  terms: string;
  commerce: string;
};

const salesEn: WebSalesEnNotice = {
  meta: {
    title: "AI-ready website package for individuals (Japanese only)",
    description: "STRAURA builds websites for individuals from three designs, with a step-by-step guide to publish them yourself. Applications are accepted in Japanese only.",
  },
  title: "AI-ready website package",
  lead: "We build your website from one of three designs. A step-by-step guide shows you how to publish it yourself, and we explain how to keep it up to date.",
  body: [
    "Applications, the initial consultation and support are available in Japanese only.",
    "After launch, you can update the site yourself: the free version of ChatGPT or Claude drafts the change, and you apply it on the GitHub website. With a paid Claude plan, you just ask: Claude makes the change and prepares a preview, and you press the publish button.",
    "Payment is by credit card or bank transfer within Japan. There are introductory prices for the first customers; see the Japanese page for the current price.",
  ],
  japanese: "Open the Japanese page",
  consult: "Need booking, payments or other features? Ask for a quote",
  designsHeading: "Three designs",
  designsLead: "Each design has a sample website built the same way as the sites we deliver (in Japanese; all names are fictional). Forms in the samples do not send anything.",
  demo: "View the demo",
  terms: "Terms for website production (Japanese)",
  commerce: "Specified Commercial Transactions Act notice",
};

export function webSalesCopy(): WebSalesCopy {
  return salesJa;
}
export function webSalesEnNotice(): WebSalesEnNotice {
  return salesEn;
}

// ── 入口（/business/web/）: 「個人向け」「企業・事業者向け」の 2 択だけ ──
export type WebEntryCopy = {
  meta: { title: string; description: string };
  eyebrow: string;
  title: string;
  lead: string;
  /** 2026-12-13（claude-hub Issue #177）: 商品を「作る」と「作ったあと」の2つのまとまりに分けて並べる */
  groups: { make: string; grow: string };
  choices: Record<"personal" | "company" | "advisory" | "ads", { label: string; title: string; body: string; badges: readonly string[]; link: string }>;
  note: string;
};

const entryJa: WebEntryCopy = {
  meta: {
    title: "ホームページ制作",
    description: "STRAURA のホームページ制作。個人向けの買い切りの制作、企業・事業者向けの個別のお見積もり、ご自身の AI でサイトを直せるようになる Web・AI 顧問、楽譜ページの広告をご案内しています。",
  },
  eyebrow: "STRAURA ホームページ制作",
  title: "音楽の仕事を、届けたい人へ。",
  // 2026-12-22 向山さんの依頼：個人向けの LP と同じ約束（公開したあとは自分の AI で直せる・頼み方は相談できる）を先頭で伝える（docs/decisions/0024）
  lead: "教室・演奏家・楽器店など、音楽に関わる小さな事業者のためのホームページ制作です。個人向けは、公開したあとも、あなたが AI に話しかけて自分の手で直していけます。頼み方は、作った本人に相談できます。当てはまる入り口をお選びください。",
  groups: { make: "ホームページを作る", grow: "作ったあと" },
  choices: {
    personal: {
      label: "個人向け",
      title: "自分の AI で、思いどおりに直せるホームページ",
      body: "教室・演奏家・個人のお店向け。3つのデザインから選ぶ、1 回払いの買い切りの制作です。頼み方は、作った本人に相談できます。",
      badges: ["1 回払いの買い切り", "STRAURA への月額なし"],
      link: "個人向けを見る",
    },
    company: {
      label: "企業・事業者向け",
      title: "予約も決済も、事業の形に合わせて作る",
      body: "ホームページから予約管理、業務の効率化、AI の導入まで。必要な機能に合わせて構成をご提案し、個別にお見積もりします。",
      badges: ["個別お見積もり（無料）"],
      link: "企業・事業者向けを見る",
    },
    advisory: {
      label: "Web・AI 顧問（月額）",
      title: "いまのサイトを、業者に頼まず自分で直す",
      body: "ご自身の AI でホームページを直せるよう、直し方をお伝えして毎月見守ります。ほかの会社で作ったホームページからの乗り換えも歓迎します。",
      badges: ["月額", "相談 月1回45分"],
      link: "Web・AI 顧問を見る",
    },
    ads: {
      label: "広告",
      title: "楽譜を探す人に、お店の名前を届ける",
      body: "STRAURA の楽譜ページに、楽器店・工房の広告を出せます。ほかのサービスのご契約がなくても、広告だけでお申し込みいただけます。",
      badges: ["広告だけで申込可"],
      link: "広告の案内を見る",
    },
  },
  note: "どれが合うか迷ったときは、企業・事業者向けの見積もりフォームからご相談ください。",
};

const entryEn: WebEntryCopy = {
  meta: {
    title: "Website production",
    description: "Website production by STRAURA: one-price websites for individuals, individually quoted websites for companies and businesses, a Web & AI advisory for updating your website with your own AI, and ads on the score pages.",
  },
  eyebrow: "STRAURA website production",
  title: "Bring your music work to the people you want to reach.",
  lead: "Website production for small music businesses such as studios, performers and instrument shops. With the individual package, you can keep updating your site yourself after launch by asking your own AI assistant, and you can ask the person who built it how to word your requests. Choose the option that fits you.",
  groups: { make: "Build a website", grow: "After launch" },
  choices: {
    personal: {
      label: "For individuals",
      title: "A website you can update the way you want, with your own AI",
      body: "A one-price website built from three designs. You can ask the person who built it how to word your requests. Applications in Japanese only.",
      badges: ["One price", "No monthly fee to STRAURA"],
      link: "See the individual package",
    },
    company: {
      label: "For companies and businesses",
      title: "Booking and payments, built around your business",
      body: "From the website itself to booking management, streamlined operations and AI adoption. We propose a structure that fits your business and quote it individually.",
      badges: ["Free individual quote"],
      link: "See the business service",
    },
    advisory: {
      label: "Web & AI advisory (monthly)",
      title: "Fix your current website yourself, no web company needed",
      body: "We teach you to update your website with your own AI and support you every month. Websites built by other companies are welcome. Applications in Japanese only.",
      badges: ["Monthly", "45-min consultation monthly"],
      link: "See the Web & AI advisory",
    },
    ads: {
      label: "Advertising",
      title: "Put your shop in front of people looking for scores",
      body: "Instrument shops and workshops can place ads on STRAURA's score pages. You can apply without any other STRAURA contract. Applications in Japanese only.",
      badges: ["Ads-only contracts welcome"],
      link: "See advertising",
    },
  },
  note: "Not sure which one? Ask us through the quote form on the business page.",
};

export function webEntryCopy(locale: Locale): WebEntryCopy {
  return locale === "ja" ? entryJa : entryEn;
}
// ── 申込フォーム（日本語だけ） ──
export type WebApplyCopy = {
  meta: { title: string; description: string };
  title: string;
  lead: string;
  template: { heading: string; change: string; options: Record<WebOrderTemplate, string>; notes: Record<WebOrderTemplate, string>; demo: string };
  business: { heading: string; business: string; industry: string; industryPlaceholder: string; phone: string; phoneHelp: string };
  request: {
    heading: string;
    purpose: string;
    purposePlaceholder: string;
    pages: string;
    pagesHelp: string;
    pagesPlaceholder: string;
    materials: string;
    materialsOptions: Record<Exclude<WebOrderMaterials, "">, string>;
    launch: string;
    launchOptions: Record<Exclude<WebOrderLaunch, "">, string>;
    message: string;
    messagePlaceholder: string;
    choose: string;
  };
  /** 支払い方法の選択。notices は「いまはお支払いは発生しない」ことと、方法ごとの時期（入力・確認の両方の画面で出す） */
  payment: { heading: string; options: Record<WebOrderPayment, string>; notes: Record<WebOrderPayment, string>; notices: Record<WebOrderPayment, (days: number) => string> };
  review: string;
  /** 表示用の記号（コンポーネントに直書きしない） */
  symbols: { none: string; open: string; sep: string; close: string; warn: string };
  blocked: { consult: string };
  confirm: {
    heading: string;
    lead: string;
    priceHeading: string;
    price: (label: string, price: string) => string;
    includesHeading: string;
    includes: readonly string[];
    excludesHeading: string;
    excludes: readonly string[];
    cancellationHeading: string;
    cancellation: string;
    optional: string;
    missingHeading: string;
    termsAgree: string;
    termsLink: string;
    commerceLink: string;
    cancellationAgree: string;
    submit: (label: string, price: string) => string;
  };
  status: { loading: string; error: string; paused: string; closed: string };
  errors: {
    business: string;
    industry: string;
    phone: string;
    terms: string;
    cancellation: string;
    priceChanged: (label: string, price: string) => string;
    duplicateEmail: string;
    paused: string;
    closed: string;
    rateLimited: string;
    generic: string;
  };
  done: { title: string; body: string; receipt: (r: string) => string; heldUntil: (d: string) => string; nextHeading: string; next: Record<WebOrderPayment, readonly string[]>; keep: string; questions: string; consult: string; contact: string };
  backToSales: string;
};

const applyJa: WebApplyCopy = {
  meta: {
    title: "ホームページ制作のお申し込み",
    description: "STRAURA のホームページ制作の申込フォームです。送信すると仮受付になり、お支払いはヒアリングのあとで、クレジットカードか銀行振込をお選びいただけます。",
  },
  title: "ホームページ制作のお申し込み",
  lead: "送信すると仮受付になり、枠を確保します。お支払いはヒアリングで範囲を確認したあとです。",
  template: {
    heading: "デザイン",
    change: "デザインを選ぶ",
    options: { classic: "Classic", modern: "Modern", natural: "Natural", undecided: "未定" },
    notes: {
      classic: "上品で落ち着いた、正統派のデザイン",
      modern: "大胆な写真と、シャープな文字組み",
      natural: "明るく、親しみやすい雰囲気",
      undecided: "ヒアリングで一緒に決められます",
    },
    demo: "体験版を見る",
  },
  business: {
    heading: "事業とご連絡先",
    business: "事業者名・屋号",
    industry: "業種",
    industryPlaceholder: "例: ピアノ教室、カフェ、整体院",
    phone: "電話番号",
    phoneHelp: "お電話でのご連絡を希望される場合だけ",
  },
  request: {
    heading: "ご要望",
    purpose: "ホームページの目的",
    purposePlaceholder: "例: 生徒募集、お店の紹介、予約の受付",
    pages: "必要なページ",
    pagesHelp: "ホーム・サービス・料金・紹介・お問い合わせなど。標準の範囲に収まるかは、ヒアリングで確認します。",
    pagesPlaceholder: "例: ホーム、レッスン紹介、料金、講師紹介、お問い合わせ",
    materials: "写真や文章の用意",
    materialsOptions: { ready: "ほぼ用意できている", partial: "一部だけ用意できている", none: "これから用意する", undecided: "わからない" },
    launch: "公開の希望時期",
    launchOptions: { within1m: "1か月以内", within3m: "3か月以内", within6m: "半年以内", undecided: "決まっていない" },
    message: "そのほかのご要望",
    messagePlaceholder: "参考にしたいサイト、気になっていることなど",
    choose: "選択してください",
  },
  payment: {
    heading: "お支払い方法",
    options: { card: "クレジットカード", bank_transfer: "銀行振込（後払いできます）" },
    notes: {
      card: "ヒアリングのあとにお送りするリンクから、お支払いいただきます。",
      bank_transfer: "ホームページができあがってからのお振り込みで大丈夫です。振込先と期限は、メールでご案内します。日本国内の口座からお振り込みください。振込手数料はお客様のご負担です。",
    },
    notices: {
      card: (d) => `いまはお支払いは発生しません。ヒアリングで範囲を確認したあと、カードでお支払いいただきます（${d} 日以内）。`,
      bank_transfer: () => "いまはお支払いは発生しません。ヒアリングで範囲を確認したあと、正式な受付をメールでお知らせし、お支払いの前に制作を始めます。",
    },
  },
  review: "入力内容を確認する",
  symbols: { none: "—", open: "（", sep: "・", close: "）", warn: "⚠" },
  blocked: { consult: "予約・決済などの機能が必要な制作のご相談はこちら" },
  confirm: {
    heading: "入力内容の確認",
    lead: "内容と、適用される価格をご確認ください。",
    priceHeading: "適用される価格",
    price: (l, p) => `${l} ${p}（税込み）`,
    includesHeading: "含まれる範囲",
    includes: ["3つのデザインのどれかをもとにした制作", "公開までの手順書", "修正 1 回", "通話・ビデオ通話・対面のいずれかでアドバイス 1 回（最大 2 時間）", "更新の手順書と AI への指示書"],
    excludesHeading: "含まれないもの",
    excludes: ["ドメイン・サーバー・外部の AI・有料サービスの契約料金", "月額の保守・継続的な更新の代行・独自のシステム開発（文章・写真・料金の差し替えの代行は、準備中の更新サポートで別にお申し込みいただく形になります）", "2 回目以降の修正", "アカウントの作成と、サービスどうしをつなぐ設定（ご自身で行います）"],
    cancellationHeading: "キャンセルの扱い",
    cancellation: cancellationJa,
    optional: optionalJa,
    missingHeading: "送信するには、次を確認してください。",
    termsAgree: "ホームページ制作の利用規約に同意します",
    termsLink: "利用規約を読む",
    commerceLink: "特定商取引法に基づく表示",
    cancellationAgree: "キャンセルの扱いを確認しました",
    submit: (l, p) => `${l} ${p}で申し込む（仮受付）`,
  },
  status: {
    loading: "受付状況を確認しています…",
    error: "受付状況を読み込めませんでした。価格を確かめられないため、送信できません。時間をおいて、もう一度ページを開いてください。",
    paused: "現在、新しいお申し込みを停止しています。",
    closed: "現在、お申し込みを受け付けられる枠がありません。",
  },
  errors: {
    business: "事業者名・屋号を入力してください",
    industry: "業種を入力してください",
    phone: "電話番号を数字で入力してください",
    terms: "利用規約への同意にチェックを入れてください",
    cancellation: "キャンセルの扱いの確認にチェックを入れてください",
    priceChanged: (l, p) => `お申し込みの間に価格が変わりました。現在の価格は ${l} ${p} です。内容をご確認のうえ、もう一度お申し込みください。`,
    duplicateEmail: "このメールアドレスでは、すでにお手続き中のお申し込みがあります。内容の変更は、届いたご連絡への返信でお知らせください。",
    paused: "現在、新しいお申し込みを停止しています。お申し込みは送信されていません。",
    closed: "現在、お申し込みを受け付けられる枠がありません。お申し込みは送信されていません。",
    rateLimited: "短い時間に何度も送信されたため、受け付けられませんでした。しばらくしてからお試しください。",
    generic: "送信を確認できませんでした。通信が途中で切れた可能性があります。少し時間をおいてからもう一度お試しいただくか、お問い合わせフォームからご連絡ください。",
  },
  done: {
    title: "仮受付が完了しました",
    body: "お申し込みありがとうございます。枠を確保しました。",
    receipt: (r) => `受付番号: ${r}`,
    heldUntil: (d) => `仮受付の期限: ${d}`,
    nextHeading: "このあとの流れ",
    next: {
      card: [
        "ヒアリングの日程のご相談を、ご入力のメールアドレスにお送りします。",
        "ヒアリングで範囲を確認したあと、カードでのお支払いをご案内します。",
        "期限までにお支払いがない場合、仮受付は取り消され、枠は次の方に引き継がれます。",
      ],
      bank_transfer: [
        "ヒアリングの日程のご相談を、ご入力のメールアドレスにお送りします。",
        "ヒアリングで範囲を確認したあと、正式な受付をメールでお知らせし、制作を始めます。",
        "振込先とお支払いの期限は、ホームページを納品するときまでにメールでご案内します。",
        "期限までに範囲の確認が済まない場合、仮受付は取り消され、枠は次の方に引き継がれます。",
      ],
    },
    keep: "受付番号と期限は、この画面をスクリーンショットするなどして控えてください。",
    questions: "ご質問は、お問い合わせのページからお送りください。予約などの機能が要る方は、企業・事業者向けのページをご覧ください。",
    consult: "企業・事業者向けのページ",
    contact: "お問い合わせ",
  },
  backToSales: "個人向けホームページ制作のページに戻る",
};

export function webApplyCopy(): WebApplyCopy {
  return applyJa;
}
