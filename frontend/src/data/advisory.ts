// Web・AI 顧問の申込ページと、楽譜ページの直販広告の文言（日本語だけ。ホームページ制作の申込と同じ扱い: docs/decisions/0013 #6）
// 販売ページ（LP）・利用規約・特定商取引法の表示の文言は別の作業（claude-hub Issue #177）。ここは支払いの画面に要る文言だけ
// 価格はここに書かない（データベースの advisory_offer() から読む）
// 設計: docs/payments/ADVISORY_DESIGN.md

/** 申込ページと広告枠の支払いの戻り先（日本語だけ） */
export const advisoryApplyPath = "/business/web/advisory/apply/";
export const advisoryAdReturnPath = "/business/web/advisory/ad/";

/** 利用規約のページ（#177 が作る）。受付を始める前に公開する。申込フォームは受付中のときだけ出すので、規約より先にリンクが表に出ることはない */
export const advisoryTermsPath = "/ja/legal/advisory/";
export const privacyPath = "/ja/legal/privacy/";

export const advisoryApplyCopy = {
  meta: { title: "Web・AI 顧問のお申し込み", description: "Web・AI 顧問（月額）のお申し込み。払い方を選び、カードでお支払いいただきます。" },
  title: "Web・AI 顧問のお申し込み",
  lead: "払い方を選んで、お申し込みください。お支払いはクレジットカードだけです。お申し込みの後、Stripe の安全な画面でカード情報を入力します。",
  table: {
    caption: "払い方と料金（税込）",
    plan: "払い方",
    perMonth: "1か月あたり",
    total: "お支払いの総額（1回分）",
    saving: "月払いとの差額",
    none: "—",
    names: { monthly: "月払い", semiannual: "6か月払い（前払い）", annual: "12か月払い（前払い）" },
    every: { monthly: "毎月", semiannual: "6か月ごと", annual: "12か月ごと" },
    lessThanMonthly: (yen: string) => `月払いより${yen}少ない`,
  },
  notes: [
    "どの払い方も、期間ごとに自動で更新し、同じ金額を請求します。",
    "止めるときは、次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから手続きできます。今の期間の最後の日まで使え、その日で終わります。",
    "払い方を変えるときは、今の期間が終わった時点で切り替えます。お問い合わせからご連絡ください。",
    "お客様のご都合で解約した場合、お支払いいただいた料金は返金しません（前払いの残りの期間の分も同じです）。",
  ],
  minTerm: (months: number) => `月払いは、最初の${months}か月が契約期間です。途中で止める手続きをしても、${months}か月目の最後の日まで毎月の請求が続きます。`,
  // 送る前の確認（特定商取引法 12条の6 の最終確認画面。Stripe の決済画面にも同じ要点を出す: supabase/functions/_shared/advisory.ts）
  confirm: {
    heading: "ご契約の内容（お支払いの前にご確認ください）",
    plan: "払い方",
    now: "今回のお支払い",
    next: "その後の請求",
    nextValue: (every: string, yen: string) => `${every}、同じ日に${yen}（自動で更新）`,
    term: "最初の契約期間",
    termMonthly: (months: number, total: string) => `${months}か月（最低支払総額 ${total}）`,
    termPrepaid: (months: number, yen: string) => `${months}か月（${yen}を一括で前払い）`,
    termNone: "1か月",
    start: "サービス開始日",
    startValue: "お支払いが完了した日",
    cancel: "解約のしかたと期限",
    cancelValue: "次の請求日の前日までに、お支払いの管理画面（Stripe）かお問い合わせから。今の期間の最後の日で終わります。",
    refund: "返金",
    refundValue: "お客様のご都合で解約した場合、お支払いいただいた料金は返金しません。",
  },
  loading: "料金を読み込んでいます…",
  loadFailed: "料金を読み込めませんでした。時間をおいて、ページを開き直してください。",
  closed: "現在、新しいお申し込みを受け付けていません。",
  form: {
    labels: { required: "必須", optional: "任意" },
    plan: "払い方",
    business: "事業者名（屋号・店名）",
    contact: "ご担当者のお名前",
    email: "メールアドレス",
    emailHelp: "お支払いの控えと、顧問のご連絡に使います。",
    // 同意の文は「Web・AI 顧問の〈利用規約〉と〈プライバシーポリシー〉に同意します」（〈〉はリンク）
    consentBefore: "Web・AI 顧問の",
    consentMiddle: "と",
    consentAfter: "に同意します",
    termsLabel: "利用規約",
    privacyLabel: "プライバシーポリシー",
    submit: (yen: string) => `${yen}のお支払いへ進む`,
    submitNoPlan: "お支払いへ進む",
    sending: "お支払いの画面を準備しています…",
    errors: {
      plan: "払い方を選んでください。",
      business: "事業者名を入力してください（120文字まで）。",
      contact: "ご担当者のお名前を入力してください（80文字まで）。",
      email: "メールアドレスの形を確かめてください。",
      consent: "利用規約とプライバシーポリシーへの同意が必要です。",
    },
  },
  result: {
    price_changed: "料金が変わりました。新しい料金を確かめて、もう一度お申し込みください。",
    // 契約の有無を第三者に知らせないよう、ほかの断りと同じ言い方にする
    already_active: "このお申し込みはお受けできませんでした。ご契約中の方の払い方の変更は、お問い合わせからご連絡ください。",
    closed: "現在、新しいお申し込みを受け付けていません。",
    card_unavailable: "ただいまカードのお支払いを準備しています。時間をおいてお試しください。",
    rate_limited: "短い時間にお申し込みが続きました。時間をおいてお試しください。",
    error: "お申し込みを受け付けられませんでした。時間をおいてお試しください。",
  },
  back: {
    success: "お支払いの手続きが終わりました。確認ができしだい、ご登録のメールアドレスにご連絡します。",
    cancel: "お支払いは完了していません。もう一度お申し込みいただけます。",
    ref: "お申し込み番号",
    portal: "お支払いの管理画面（Stripe）",
  },
} as const;

export const advisoryAdReturnCopy = {
  meta: { title: "広告枠のお支払い" },
  title: "広告枠のお支払い",
  success: "お支払いの手続きが終わりました。広告の画像と文の確認ができしだい、楽譜ページに掲載します。",
  cancel: "お支払いは完了していません。お送りしたリンクから、もう一度お手続きいただけます。",
  ref: "ご契約番号",
} as const;

/** 円の表示（税込みの数字だけ。¥ は付けず「円」を付ける） */
export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
