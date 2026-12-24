import type { NavGroupKey, NavItemKey } from "@/data/navigation";
import type { ContactTopic } from "@/data/contact";
import type { BudgetRange, PerformanceEnsemble, ScheduleMode, TimeSlot } from "@/data/orders/performance";
import type { ImageKey } from "@/data/images";
import type { ServiceKey } from "@/data/services";
import type { HeroSlideKey, PageKey } from "@/data/site";
import type { Audience, Instrument, InstrumentCategory, LessonFormat } from "@/data/teachers";
import type { CommentErrorCode } from "@/lib/scoreFeedback";
import type { PhotoError } from "@/lib/teachers/photo";
import type { Genre, Part, Scoring } from "@/data/scores/types";
import type { TopicId } from "@/data/scores/topics";
import type { Era, Formation, Genre as ScoreGenre, Instrument as ScoreInstrument } from "@/data/works";

// 仮ページ（未完成のページ）の文言
export type PlaceholderCopy = {
  title: string;
  lead: string;
  body: readonly string[];
};

// 内容のあるサービス・紹介ページの文言（見出しごとの段落・箇条書き）
export type ContentSection = {
  heading: string;
  paragraphs?: readonly string[];
  items?: readonly string[];
  ordered?: boolean; // 手順など番号付きの箇条書きにする
  links?: readonly { label: string; href: string }[]; // 外部の規約などへのリンク（別のタブで開く）
  ledger?: "history" | "affiliations" | "works"; // 管理人の実績の台帳（data/achievements.json）から箇条書きを出す。管理人について（/about/#curator）だけで使う
  note?: string; // 箇条書きの下に添える注記
};

export type ContentCopy = {
  title: string;
  lead: string;
  sections: readonly ContentSection[];
  footnote?: string;
};

// 日英の文言は必ずこの型に沿って同じ構造で持つ（CLAUDE.md: 日英の文言は同じ構造のデータで持つ）
// 関数を含むため、サーバーコンポーネントからクライアントコンポーネントへ辞書を props で渡さない。
// クライアント側では getDictionary(locale) を直接呼ぶ。
export type Dictionary = {
  meta: {
    siteTitle: string;
    siteDescription: string;
    /** トップページの title（ブランド名の後ろに付ける。検索で何のサイトか分かる語を入れる） */
    homeTitle: string;
  };
  common: {
    tagline: string;
    languageLabel: string;
    languageNames: { ja: string; en: string };
    comingSoon: string;
    skipToContent: string;
    learnMore: string;
    externalSite: string;
    backToHome: string;
    backToTop: string;
    // AI 翻訳で公開している言語（de・fr・es・it）だけに置く注記。ja・en は持たない（2026-12-03）
    translationNotice?: { text: string; english: string; japanese: string };
  };
  // ページ名（ナビ・パンくず・フッターで共通）
  pages: Record<PageKey, string>;
  header: {
    mainNavLabel: string;
    menuOpen: string;
    menuClose: string;
    homeLinkLabel: string;
    // 2026-12-07: 上部のアイコン付きメニュー（data/navigation.ts）
    search: string;
    about: string;
    contact: string;
    groups: Record<NavGroupKey, { label: string; lead: string }>;
    // 2026-12-13 claude-hub Issue #261: 見出しの横の ▼（下の一覧を開閉するボタン）の読み上げ名・サブナビの名前・ヘッダーの楽譜検索
    groupMenu: (label: string) => string;
    subnavLabel: (label: string) => string;
    searchLabel: string;
    searchPlaceholder: string;
    searchOpen: string;
    searchClose: string;
    items: Record<NavItemKey, { label: string; desc: string }>;
  };
  // 音楽サービスのまとめのページ（/services/music/。2026-12-13 claude-hub Issue #261）。料金は書かない
  musicServices: {
    title: string;
    lead: string;
    /** 各サービスのページへのリンクの文言（引数はサービスの見出し） */
    more: (name: string) => string;
    items: Record<"lessons" | "bowing" | "recording" | "performance", { heading: string; body: string }>;
  };
  footer: {
    siteLinksHeading: string;
    supportHeading: string;
    snsHeading: string;
    snsPending: string;
    /** 事業紹介（Web/DX）への入口。日本語・英語以外では英語のページへ案内するので、その旨を添える */
    businessLink: string;
    copyright: string;
  };
  images: {
    alt: Record<ImageKey, string>;
    curatorPortrait: string;
    communityHeader: string;
    homeCardScores: string;
    homeCardTeachers: string;
  };
  hero: {
    label: string;
    prev: string;
    next: string;
    pause: string;
    play: string;
    goTo: (index: number, title: string) => string;
    slideOf: (index: number, total: number) => string;
    slides: Record<HeroSlideKey, { title: string; catchCopy: string; cta: string }>;
    // 下の小窓に付ける短い名前（スマホで 1 行・幅 75px ほどに収まる長さ）。heroSlides に載せるものだけ
    thumbs: Partial<Record<HeroSlideKey, string>>;
  };
  homeScoreSearch: {
    heading: string;
    lead: string;
    leadWithCount: (n: number) => string;
    keyword: string;
    placeholder: string;
    submit: string;
    detailLink: string;
    byComposer: string;
    freeNote: string;
    kicker: string; // 「無料楽譜ライブラリ」
    narrow: string; // 「楽器・編成・種類で絞る」
    resultCount: (n: number, total: number) => string;
    submitWithCount: (n: number) => string;
    clear: string;
    noMatch: string;
    // 入力補完
    suggestLabel: string; // 候補一覧の名前（読み上げ用）
    suggestComposers: string;
    suggestFacets: string; // 入力補完の小見出し（編成・楽器・種類・時代・人数。2026-12-05）
    suggestWorks: string;
    suggestComposerCount: (n: number) => string;
    suggestSearchAll: (q: string) => string;
    suggestHint: string; // 操作方法（読み上げ用）
    suggestForms: string; // 曲種のまとまりの見出し
    suggestRecent: string; // 入力欄が空のとき: この端末での最近の検索
    suggestClearRecent: string;
    suggestTop: string; // 入力欄が空のとき: 収録作品の多い作曲家（人気の数値は作らない）
    suggestDidYouMean: string;
    suggestNumbers: string; // 作曲家・曲種を選んだ後の作品の見出し（第6番など）
    suggestOtherWorks: string; // 曲種を判定できない作品の見出し
    suggestSubmit: string; // 検索欄の下の検索ボタン（楽譜検索ページ）
    suggestClear: string; // 検索欄の中身を消す × の読み上げ名（2026-12-13）
    suggestClose: string; // 予測候補の一覧を畳むボタン（2026-12-13）
    looseNote: string; // すべての語に当たる作品が無く、一部の語に当たる作品を出しているときの断り（2026-12-13）
  };
  // トップページの見える見出し（h1）と、主要な入口へのジャンプ（2026-12-03）
  homeIntro: {
    title: string;
    lead: (scoreCount: number) => string;
  };
  homeTeacherSearch: {
    heading: string;
    lead: string;
    instrument: string;
    region: string;
    format: string;
    formatAny: string;
    formatInPerson: string;
    formatOnline: string;
    visiting: string;
    submit: string;
    detailLink: string;
    freeNote: string;
    // 講師がまだ公開されていないときに、検索フォームの代わりに出す案内
    noneYetHeading: string;
    noneYetBody: string;
  };
  // トップページのピックアップ（2026-12-07: まとまりごとに複数並べる）
  homePickups: {
    open: { heading: string; lead: string };
    newest: { heading: string; lead: string; more: string };
    music: { heading: string; lead: string };
    web: { heading: string; lead: string };
    openItems: Record<"scores" | "teachers" | "composers" | "tuner", { title: string; body: string }>;
    webItems: Record<"personal" | "company" | "dx", { title: string; body: string }>;
  };
  servicesPickup: {
    heading: string;
    lead: string;
    prev: string;
    next: string;
    note: string;
    items: Record<ServiceKey, { title: string; body: string }>;
  };
  scores: {
    /** 曲種の絞り込み（曲名から自動判定） */
    kind: string;
    pageTitle: string;
    headline: string;
    subtitle: string;
    searchLabel: string;
    placeholder: string;
    instrument: string; // 「自分の楽器」で探す
    instrumentHelp: string;
    instrumentOptions: Record<ScoreInstrument, string>;
    /** 編成から選ぶ入口（色つきの写真バナー。data/scores/topics.ts）。\u200b は折り返してよい所、\u00ad は語の途中で切ってよい所 */
    topicHeading: string;
    topicOptions: Record<TopicId, string>;
    topicCount: (n: number) => string;
    formation: string;
    formationOptions: Record<Formation, string>;
    /** 編成のまとまり（弦楽器だけ／ピアノと／管弦楽・その他） */
    formationGroups: Record<"strings" | "piano" | "orchestra", string>;
    /** 件数の表示。total は収録作品の総数（実データから） */
    showing: (n: number, total: number) => string;
    allCount: (total: number) => string;
    keywordChip: (q: string) => string;
    emptyTitle: string;
    emptyBody: string;
    showAll: string;
    advancedActive: (n: number) => string;
    // スマホで絞り込みを折りたたむボタン（2026-12-05）と、開いた絞り込みの下の「結果を見る」ボタン
    filterToggle: string;
    filterActive: (n: number) => string;
    showResults: (n: number) => string;
    genre: string;
    genreOptions: Record<ScoreGenre, string>;
    players: string; // 演奏人数
    playersOptions: Record<"1" | "2" | "3" | "4" | "5", string>;
    sheet: string; // 譜面の種類
    sheetHelp: string;
    sheetOptions: Record<"score" | "parts" | "both", string>;
    composer: string;
    composerAll: string;
    all: string;
    active: string; // 選択中の条件
    removeFilter: (label: string) => string;
    showMore: string;
    showLess: string;
    advanced: string;
    era: string;
    eraOptions: Record<"all" | Era, string>;
    works: string;
    reset: string;
    sort: string;
    sortOptions: { title: string; composer: string };
    view: string;
    viewShort: string; // 検索結果カードのボタン（狭い場所用）
    close: string;
    details: string;
    detailText: string;
    download: string;
    empty: string;
    demo: string;
    saved: string;
    favorite: string;
    pdf: string;
    pagePrev: string;
    pageNext: string;
    resultsLabel: string;
  };
  teachers: {
    pageTitle: string;
    headline: string;
    lead: string;
    keyword: string;
    keywordPlaceholder: string;
    showResults: (n: number) => string; // スマホで開いた絞り込みの下の「N 人を表示」（2026-12-05）
    category: string;
    categoryAll: string;
    categories: Record<InstrumentCategory, string>;
    instruments: Record<Instrument, string>;
    prefecture: string;
    prefectureAll: string;
    format: string;
    formats: Record<LessonFormat, string>;
    gender: string;
    genderOptions: { any: string; female: string; male: string };
    audience: string;
    audiences: Record<Audience, string>;
    advanced: string;
    count: string;
    reset: string;
    sort: string;
    sortOptions: { name: string; area: string };
    viewProfile: string;
    empty: string;
    emptyHint: string;
    noneYet: string;
    // 講師が見つからないとき・まだいないときの代わりの案内（管理人のレッスン。運営者の決定 2026-12-03）
    lessonFallback: { text: string; link: string };
    // 使い方（承認済み B案の導線: 検索 → 簡易プロフィール → 講師本人のサイト・SNS で直接連絡）
    howItWorks: { heading: string; steps: readonly string[] };
    demoNotice: string;
    rules: readonly string[];
    travel: (minutes: number) => string;
    nearestStation: (station: string) => string;
    online: string;
    pagePrev: string;
    pageNext: string;
    resultsLabel: string;
    demoBadge: string;
    // 講師はページを開いたときに読む（決定 0014）。読み込み中・失敗の表示
    loading: string;
    loadError: string;
    retry: string;
  };
  teacherProfile: {
    pageTitle: string;
    breadcrumbLabel: string;
    notFound: string;
    instruments: string;
    area: string;
    formats: string;
    audiences: string;
    education: string;
    selfDeclared: string;
    // 公開されているページに記載がある（AI の照合）／管理人が確認した、を分けて事実だけを書く（決定 0014）
    verifiedPage: string;
    verifiedAdmin: string;
    ageGroup: string;
    intro: string;
    externalLinks: string;
    externalNote: string;
    noExternalLinks: string;
    backToSearch: string;
    photoAlt: (name: string) => string;
  };
  about: {
    pageTitle: string;
    headline: string;
    body: string;
  };
  // 準備中のページ
  placeholders: Record<"performance" | "contact" | "privacy", PlaceholderCopy>;
  // 内容のあるページ（旧サイト https://www.mukkoo0701music.jp/ の文章をもとに作成）
  contentPages: Record<"bowing" | "lessons" | "recording" | "community" | "profile" | "privacy" | "commerce" | "scoreTerms" | "webTerms", ContentCopy>;
  // 管理人プロフィールの「執筆・発信活動」と「お問い合わせ」
  profileChannels: {
    heading: string;
    lead: string;
    channels: Record<"note" | "x", { name: string; description: string; cta: string }>;
    newTab: string;
    contactHeading: string;
    contactBody: string;
    contactCta: string;
  };
  contentCta: {
    register: string; // レッスンのページ: 生徒登録へ（2026-12-19 体験レッスンの入り口をなくした）
    contact: string;
    profile: string;
    teachers: string;
    apply: string;
  };
  community: {
    externalLinkLabel: string;
  };
  services: {
    priceLater: string;
  };
  // 楽譜ライブラリ（作品・作曲家・カテゴリの自動生成ページ）
  // 申込・問い合わせフォームの共通の文言（演奏依頼の見積もり・講師登録）
  forms: {
    /** 手続きの進み具合（入力 → 確認 → 完了） */
    steps: { label: string; edit: string; confirm: string; done: string; current: string };
    required: string;
    optional: string;
    contactHeading: string;
    name: string;
    email: string;
    consent: string;
    privacyLink: string;
    honeypot: string;
    submitting: string;
    back: string;
    copy: string;
    copied: string;
    fixErrors: string;
    errors: { name: string; email: string; consent: string };
    result: { notConnectedTitle: string; notConnectedBody: string; errorTitle: string; errorBody: string; receiptNote: string };
  };
  // 一般のお問い合わせ（src/data/contact.ts）。申し込み・購入はここで受けない
  contactForm: {
    pageTitle: string;
    pageLead: string;
    formHeading: string;
    topic: { heading: string; options: Record<ContactTopic, string> };
    message: { heading: string; help: string };
    /** サービスの申し込みは各ページのフォームへ、という案内 */
    ordersNote: string;
    review: string;
    submit: string;
    note: string;
    confirm: { heading: string; lead: string };
    result: { sentTitle: string; sentBody: string };
    errors: { topic: string; message: string };
  };
  // 演奏依頼の見積もり（PR #24 §1）
  performanceQuote: {
    pageTitle: string;
    pageLead: string;
    points: readonly string[];
    formHeading: string;
    schedule: {
      heading: string;
      modes: Record<ScheduleMode, string>;
      date: string;
      candidate: (n: number) => string;
      slot: string;
      slots: Record<TimeSlot, string>;
      time: string;
      timePlaceholder: string;
      add: string;
      remove: string;
      period: string;
      periodPlaceholder: string;
    };
    budget: { heading: string; options: Record<BudgetRange, string>; note: string };
    ensemble: { heading: string; options: Record<PerformanceEnsemble, string>; notes: Record<PerformanceEnsemble, string>; instruments: string; instrumentsPlaceholder: string };
    remarks: { heading: string; help: string; placeholder: string };
    /** お支払い方法の説明（演奏依頼は見積もりの確定後に支払い） */
    paymentNote: { card: string; bank: string };
    review: string;
    submit: string;
    note: string;
    confirm: { heading: string; lead: string };
    result: { sentTitle: string; sentBody: string };
    errors: { schedule: string; dates: string; budget: string; ensemble: string };
  };
  // 地域の共通の部品（都道府県 → 市区町村。claude-hub #232 段階2）
  areaPicker: {
    prefecture: string;
    prefectureSelect: string;
    municipality: string;
    optional: string;
    municipalityPlaceholder: string;
    municipalityHint: string;
    loading: string;
    unavailable: string;
    /** 講師検索で地域を選んだときの段の見出し（同じ市区町村 → 同じ都道府県 → 近く → そのほか） */
    tiers: Record<"same_municipality" | "same_prefecture" | "near" | "other", string>;
    sortNote: string;
    /** 国土数値情報（CC BY 4.0）と総務省（政府標準利用規約）の出典の表示 */
    credit: string;
  };
  // 講師登録の申請（PR #24 §2）。料金の項目は作らない（CLAUDE.md）
  teacherRegister: {
    cta: { heading: string; body: string; button: string };
    pageTitle: string;
    pageLead: string;
    stepsHeading: string;
    steps: readonly string[];
    rulesHeading: string;
    rules: readonly string[];
    meritsHeading: string;
    merits: readonly string[];
    message: { label: string; heading: string; paragraphs: readonly string[]; signature: string; more: string };
    publicHeading: string;
    publicHelp: string;
    privateHeading: string;
    privateHelp: string;
    displayName: string;
    displayNamePlaceholder: string;
    nameKana: string;
    nameKanaPlaceholder: string;
    nameRomaji: string;
    nameRomajiPlaceholder: string;
    instruments: string;
    instrumentsHelp: string;
    prefecture: string;
    prefectureSelect: string;
    station: string;
    stationPlaceholder: string;
    travel: string;
    travelOptions: Record<"none" | "30" | "60" | "90", string>;
    formats: string;
    /** 出張レッスンを先に「する／しない」で聞く（claude-hub #232 段階3） */
    visiting: string;
    visitingOptions: { yes: string; no: string };
    /** 出張以外の形態（教室・オンライン） */
    formatsOther: string;
    formatsOtherHelp: string;
    /** 教室・オンラインの選択肢の表示（共通の「対面」は出張も含んで見えるので、このフォームでは「教室」と書く） */
    formatsOtherOptions: { in_person: string; online: string };
    /** 任意の項目のまとまり */
    optionalHeading: string;
    optionalHelp: string;
    audiences: string;
    ageGroup: string;
    ageGroupOptions: Record<"undisclosed" | "10s" | "20s" | "30s" | "40s" | "50s" | "60plus", string>;
    gender: string;
    genderOptions: Record<"undisclosed" | "female" | "male" | "other", string>;
    school: string;
    schoolPlaceholder: string;
    schoolHelp: string;
    enrollment: string;
    enrollmentOptions: Record<"student" | "graduate", string>;
    department: string;
    departmentPlaceholder: string;
    intro: string;
    introHelp: (max: number) => string;
    introPlaceholder: string;
    links: string;
    linksHelp: string;
    linkLabel: (n: number) => string;
    // AI（Gemini）による確認の説明と、登録内容の変更ページへの案内
    aiNote: string;
    editLink: { text: string; link: string };
    legalName: string;
    legalNameHelp: string;
    emailHelp: string;
    // 電話番号（必須・非公開。決定 0014）
    phone: string;
    phoneHelp: string;
    phonePlaceholder: string;
    documentsNote: string;
    // プロフィール写真（任意。確認後に公開。決定 0014）
    photo: string;
    photoHelp: string;
    photoChoose: string;
    photoChange: string;
    photoRemove: string;
    photoUndoRemove: string;
    photoProcessing: string;
    photoPreviewAlt: string;
    photoSelected: string;
    photoNone: string;
    /** 写真の権利の確認（写真を選んだときだけ出す。2026-12-13） */
    photoRights: string;
    photoUploadFailed: string;
    photoErrors: Record<PhotoError, string>;
    eligibility: string;
    publish: string;
    review: string;
    submit: string;
    note: string;
    confirm: { heading: string; lead: string };
    result: { sentTitle: string; sentBody: string };
    errors: {
      displayName: string;
      nameKana: string;
      nameRomaji: string;
      instruments: string;
      prefecture: string;
      formats: string;
      visiting: string;
      audiences: string;
      school: string;
      enrollment: string;
      intro: string;
      links: string;
      legalName: string;
      photoRights: string;
      phone: string;
      eligibility: string;
      publish: string;
    };
  };
  // 講師登録の内容の変更（/teachers/edit/。決定 0014）
  teacherEdit: {
    pageTitle: string;
    lead: string;
    sending: string;
    saving: string;
    emailStep: { heading: string; lead: string; help: string; submit: string };
    codeStep: { heading: string; lead: string; label: string; help: string; submit: string; resend: string; back: string };
    editStep: { heading: string; leadPublished: string; leadPending: string; pendingNote: string; privateHelp: string; save: string; saveNote: string };
    done: { title: string; body: string; bodyReviewing: string; back: string };
    photoReviewing: string;
    photoRejected: string;
    // 保存のときに時間切れになったら、入力を残したまま、その場でコードを受け取り直す
    resumeReady: string;
    errors: { code: string; session: string; rateLimited: string; notConnected: string; mailNotConfigured: string; failed: string };
  };
  paymentResult: { pageTitle: string; successTitle: string; successBody: string; cancelTitle: string; cancelBody: string; unknownBody: string; receipt: string; back: string };
  orderForm: {
    pageTitle: string;
    pageLead: string;
    tabsLabel: string;
    tabs: Record<"lesson" | "bowing" | "recording", string>;
    estimateNote: string;
    taxNote: string;
    required: string;
    optional: string;
    /** 請求先の国・地域（通貨が決まる。言語とは無関係） */
    billing: { heading: string; options: Record<"jp" | "intl", string>; provisional: string; autoNote: string; unknownNote: string };
    /** 支払い方法（銀行振込は日本のみ）と支払いの時期 */
    payment: { heading: string; options: Record<"card" | "bank_transfer", string>; cardNote: string; bankNote: string; intlNote: string; timing: string; preparing: string; laterNote: string; checking: string };
    /** 確認画面のカード入力（Stripe の入力欄）。{amount} は金額、{receipt} は受付番号 */
    cardPay: {
      heading: string;
      brands: string;
      loading: string;
      loadError: string;
      genericError: string;
      secureTitle: string;
      securePoints: readonly string[];
      commerceLink: string;
      payButton: string;
      paying: string;
      amountChanged: string;
      retryNote: string;
      unavailable: string;
    };
    /** フォーム下の合計と確認ボタン */
    bottomBar: { total: string };
    lessonCurrencyNote: string;
    lesson: {
      heading: string;
      regularNote: string; // 継続のレッスンは予約フォームへ（この申込フォームは体験レッスンだけ）
      regularLink: string;
      trialQuestion: string;
      trialYes: string;
      trialNo: string;
      trialUsedNote: string;
      plan: string;
      plans: Record<"trial" | "single" | "intensive" | "visiting", string>;
      minutes: (m: number) => string;
      firstTimeOnly: string;
      candidates: string;
      candidatesHelp: string;
      dayLabel: (month: number, day: number, weekday: string) => string;
      weekdays: readonly string[];
      today: string;
      selected: string;
      priority: (n: number) => string;
      moveUp: string;
      moveDown: string;
      remove: string;
      endsLateNote: string;
      noCandidates: string;
      candidatesMax: (n: number) => string;
      notBooking: string;
    };
    bowing: {
      heading: string;
      type: string;
      types: Record<"bowing" | "fingering" | "both", string>;
      perPage: (yen: string) => string;
      setDeal: (list: string, set: string, save: string) => string;
      pages: string;
      score: string;
      scorePlaceholder: string;
      /** 楽譜 PDF の添付（任意・PDF のみ・1 ファイル 20 MB・3 ファイルまで） */
      upload: {
        label: string;
        help: string;
        choose: string;
        uploading: string;
        uploaded: string;
        remove: string;
        files: string;
        waiting: string;
        /** 大きいファイル・PDF 以外は転送サービスの URL を備考欄へ（2026-11-29 運営者の要望） */
        transferNote: string;
        errors: Record<"not_connected" | "pdf_only" | "too_large" | "rate_limited" | "failed" | "too_many", string>;
      };
    };
    recording: {
      heading: string;
      instruments: Record<"violin" | "viola" | "cello" | "other", string>;
      perTrack: (yen: string) => string;
      outsourced: string;
      tracks: string;
      otherDetail: string;
      otherDetailPlaceholder: string;
      noTracks: string;
    };
    delivery: {
      heading: string;
      options: Record<"nextDay" | "twoDays" | "threePlus", string>;
      factor: (x: string) => string;
      startNote: string;
    };
    common: {
      heading: string;
      name: string;
      email: string;
      emailInvalid: string;
      remarks: string;
      remarksPlaceholder: string;
      consent: string;
      privacyLink: string;
      consentRequired: string;
      nameRequired: string;
    };
    summary: {
      heading: string;
      subtotal: string;
      base: string;
      deliveryFactor: string;
      total: string;
      lineBowing: (type: string, unit: string, pages: number) => string;
      lineTrack: (inst: string, unit: string, tracks: number) => string;
      lineLesson: (plan: string) => string;
      empty: string;
    };
    stepper: { decrease: string; increase: string };
    actions: { review: string; back: string; submit: string; submitPay: string; submitting: string; copy: string; copied: string; fixErrors: string };
    confirm: { heading: string; lead: string; leadPay: string; leadCard: string };
    result: {
      notConnectedTitle: string;
      notConnectedBody: string;
      sentTitle: string;
      sentBody: string;
      /** 支払いへ進めなかった申込（支払いは未完了） */
      sentUnpaidBody: string;
      errorTitle: string;
      errorBody: string;
      /** 申込の直後のカード決済（Stripe へ移動） */
      /** フォーム内のカード入力で支払いまで完了 */
      paidTitle: string;
      paidBody: string;
      payRedirectTitle: string;
      payRedirectBody: string;
      payOpen: string;
      /** 申込の直後の銀行振込（完了画面に振込先を出す）。{receipt} は受付番号 */
      bankTitle: string;
      bankBody: string;
      bankLabels: { account: string; amount: string; due: string; name: string };
      bankNameValue: string;
      bankNotes: readonly string[];
      bankCopy: string;
      bankCopied: string;
    };
  };
  library: {
    breadcrumb: string;
    backToSearch: string; // 作品ページの上の「楽譜検索に戻る」（2026-12-13）
    home: string;
    scores: string;
    composers: string;
    sampleNotice: string;
    onlyJapanese: string;
    parts: Record<Part, string>;
    scoring: Record<Scoring, string>;
    genre: Record<Genre, string>;
    instruments: Record<string, string>;
    work: {
      metaTitle: (composer: string, title: string, catalog: string) => string;
      metaDescription: (composer: string, title: string, catalog: string, files: string) => string;
      facts: string;
      composer: string;
      catalogNumber: string;
      key: string;
      composed: string;
      instrumentation: string;
      movements: string;
      duration: string;
      durationValue: (minutes: number) => string;
      difficulty: string;
      difficultyLevels: Record<1 | 2 | 3 | 4 | 5, string>;
      faqTitle: string;
      summaryReference: string; // 概要の参考資料の見出し（「参考」）
      curatorNote: string; // 管理人の監修メモの見出し（curatorNotes.json）
      contents: string;
      contentsValue: (scores: number, parts: number) => string;
      printVolume: string;
      printVolumeValue: (files: number, pages: number) => string;
      qContents: string;
      aContents: (score: string | null, parts: string[]) => string;
      scoreItem: (pages: number) => string;
      partItem: (label: string, pages: number) => string;
      qPlayers: string;
      playersByScoring: Partial<Record<Scoring, string>>;
      soloWithPiano: (solo: string) => string;
      soloWithEnsemble: string;
      qPrint: string;
      aPrint: (total: number, files: number, perPlayer: string | null) => string;
      perPlayer: (label: string, pages: number) => string;
      qMovements: string;
      aMovements: (n: number, list: string) => string;
      qFree: string;
      aFree: (title: string, files: number, rightsConfirmed: boolean) => string;
      scoresTitle: string;
      scoresLead: string;
      scoresLeadRemote: string;
      arrangementsNav: string; // 楽器違いの版がある作品の、楽器ごとの欄へ飛ぶリンクの見出し
      publisher: string;
      year: string;
      editor: string;
      source: string;
      sourceTypes: { imslp: string; own: string; other: string };
      license: string;
      rightsBasis: string;
      pages: (n: number) => string;
      preview: string;
      closePreview: string;
      open: string;
      download: string;
      previewAlt: (label: string) => string;
      iframeTitle: (label: string) => string;
      overview: string;
      features: string;
      performanceTips: string;
      videos: string;
      // 演奏動画（YouTube。押したときだけ読み込む。src/components/library/WorkVideo.tsx）
      performanceVideo: {
        title: string;
        play: (title: string) => string; // 再生ボタンの読み上げ
        iframeTitle: (title: string) => string;
        channel: string;
        watchOnYouTube: string;
        note: string; // 押すと YouTube から読み込むことの説明
      };
      // 「役に立った」とコメント（決定 0032。src/components/library/HelpfulBar.tsx・ScoreComments.tsx）
      feedback: {
        helpful: string;
        helpfulCount: (n: number) => string; // 数の読み上げ
        helpfulFailed: string;
        helpfulLimited: string; // 回数の上限で受け取れないとき
        commentsLink: (n: number) => string; // 曲名の下からコメントの欄へのリンク
        title: string;
        empty: string;
        showAll: (n: number) => string;
        hide: string;
        write: string;
        cancel: string;
        more: string;
        loading: string;
        loadFailed: string;
        retry: string;
        anonymous: string;
        report: string; // 問い合わせページへ
        nameLabel: string;
        bodyLabel: string;
        rulesReview: string; // 確認してから載せるとき
        rulesInstant: string; // すぐ載せるとき
        rulesLink: string;
        submit: string;
        sending: string;
        sentReview: string;
        sentPublished: string;
        errors: Record<CommentErrorCode, string>;
      };
      sources: string;
      published: string;
      updated: string;
      changelog: string;
      reportTitle: string;
      reportLead: string;
      reportCta: string;
      related: string;
      explore: string; // 作品ページ下部の回遊ナビの見出し
      moreByComposer: (name: string, n: number) => string;
      sameComposerTitle: (name: string) => string;
      sameScoringTitle: (scoring: string) => string;
      backToSearch: string;
      newest: string;
      pendingRights: string;
      remoteNote: string;
    };
    composer: {
      metaTitle: (name: string) => string;
      metaDescription: (name: string, works: number) => string;
      lifespan: string;
      nationality: string;
      position: string;
      life: string;
      style: string;
      notableWorks: string;
      worksInLibrary: (n: number) => string;
      related: string;
      portraitAlt: (name: string) => string;
      portraitCredit: string;
      sources: string;
      indexTitle: string;
      indexLead: string;
    };
    category: {
      metaTitle: (name: string) => string;
      metaDescription: (name: string, works: number) => string;
      works: (n: number) => string;
    };
    browse: {
      byComposer: string;
      byCategory: string;
      newest: string;
      featured: string;
    };
    bowing: {
      title: string;
      lead: string;
      // 料金は料金マスタから（地域に応じて円／ドル）。文言だけを辞書に持つ。{price} に金額が入る
      // 注: クライアント部品に渡すため関数にしない（サーバー部品から関数は渡せない）
      priceLines: Record<"fingering" | "bowing" | "both", string>;
      priceNote: Record<"jp" | "intl" | "unknown", string>;
      cta: string;
      note: string;
    };
    ad: {
      label: string;
      placeholder: string;
      amazonHeading: string;
      amazonDisclosure: string;
    };
    // Google AdSense の枠（クライアント部品に渡すため関数を含めない）
    adsense: { label: string; previewNote: string };
    // 関数を含むため、ad（クライアント部品にも渡す共通の広告文言）とは分ける
    amazonSearch: {
      heading: string;
      lead: string;
      kindsLabel: string;
      kinds: Record<"score" | "parts" | "pocket" | "books", string>;
      keywordLabel: string;
      cta: string;
      newWindow: string;
      bannerKicker: string;
      bannerHeading: (composer: string) => string;
      bannerLead: string;
      bannerCta: string;
      bannerKeyword: (composer: string) => string; // バナーの検索語
    };
  };
  // 無料のツール（2026-12-07: チューナー・メトロノーム）
  tools: {
    tuner: {
      pageTitle: string;
      lead: string;
      toneHeading: string;
      toneHelp: string;
      modeLabel: string;
      modeOpen: string;
      modeChromatic: string;
      pitchLabel: string;
      octaveLabel: string;
      referenceLabel: string;
      playTone: string;
      metronomeHeading: string;
      bpmLabel: string;
      slower: string;
      faster: string;
      playClick: string;
      stop: string;
      unsupported: string;
      failed: string;
      notesHeading: string;
      notes: string[];
    };
  };
  // 月替わりの背景・土日と記念日のひとこと（2026-12-07）
  seasonal: {
    weekend: string;
    weekendScores: string;
    weekendTuner: string;
    musicDays: Record<"musicDay" | "internationalMusicDay", string>;
    birthday: string; // {composer}・{year} を置き換える（クライアント部品に渡すため関数にしない）
    dismiss: string;
  };
  // 各ページのシェアボタン（2026-12-07）
  share: {
    heading: string;
    native: string;
    copy: string;
    copied: string;
    x: string;
    line: string;
    facebook: string;
  };
  // ホーム画面から開いたとき（単独表示）だけ出す下の操作バー（2026-12-11 運営者の指示）
  standaloneNav: {
    label: string; // nav の名前（読み上げ用）
    back: string;
    home: string; // 戻る履歴が無いとき、トップページへ移る
    address: string; // アドレス欄のラベル
    placeholder: string;
    share: string; // 共有シート（ここから Safari で開ける）。使えないときはリンクをコピー
    copied: string;
    expand: string; // 縮んだ小さな丸（住所だけ）を押して、バーを広げるボタン
    reload: string; // ページを読み込み直すボタン（2026-12-12。ホーム画面から開くと Safari の更新ボタンが無い）
  };
  // 楽譜リスト（2026-12-08）。{n}・{bpm}・{ref} は画面で置き換える
  shareList: {
    add: string;
    added: string;
    viewList: string;
    pageTitle: string;
    lead: string;
    sharedTitle: string;
    sharedLead: string;
    empty: string;
    findScores: string;
    whoLabel: string;
    whoPlaceholder: string;
    remove: string;
    clear: string;
    linkHeading: string;
    copy: string;
    copied: string;
    line: string;
    native: string;
    privacy: string;
    download: string;
    pages: string;
    openWork: string;
    editCopy: string;
    missing: string;
    loading: string;
    loadError: string;
    count: string;
  };
};
