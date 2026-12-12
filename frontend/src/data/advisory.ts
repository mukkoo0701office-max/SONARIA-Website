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
  meta: { title: "Web・AI 顧問のお申し込み | STRAURA", description: "Web・AI 顧問（月額）のお申し込み。払い方を選び、カードでお支払いいただきます。" },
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
    // スマホの枠では2行に分けて出す（「月払いより」／「13,200円少ない」）
    savingPrefix: "月払いより",
    savingAmount: (yen: string) => `${yen}少ない`,
  },
  notes: [
    "どの払い方も、期間ごとに自動で更新します。",
    "止めるときは、お支払いの管理画面（Stripe）からいつでも手続きできます。今の期間の終わりで解約になります。",
    "払い方を変えるときは、今の期間が終わった時点で切り替えます。お問い合わせからご連絡ください。",
  ],
  minTerm: (months: number) => `月払いは、最初の${months}か月が最低期間です。最低期間の途中で止める手続きをした場合、最低期間の終わりに解約になります。`,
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
  meta: { title: "広告枠のお支払い | STRAURA" },
  title: "広告枠のお支払い",
  success: "お支払いの手続きが終わりました。広告の画像と文の確認ができしだい、楽譜ページに掲載します。",
  cancel: "お支払いは完了していません。お送りしたリンクから、もう一度お手続きいただけます。",
  ref: "ご契約番号",
} as const;

/** 円の表示（税込みの数字だけ。¥ は付けず「円」を付ける） */
export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
