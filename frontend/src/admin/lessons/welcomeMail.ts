// 生徒登録への返事の文例「登録のお礼と予約のご案内」（2026-12-19 運営者の依頼。体験レッスンの入り口はなくした）
// 文面は管理画面「生徒管理」で登録し、サーバーの設定に保存する（住所・電話番号が入るのでリポジトリに置かない）
// 純粋な関数だけを置く（Node のテストから直接読む）

export type WelcomeMail = { subject: string; body: string };

/** 件名を空のまま保存したときに使う件名 */
export const welcomeDefaultSubject = { ja: "【STRAURA】生徒登録ありがとうございます", en: "[STRAURA] Thank you for registering" } as const;

// 宛名の差し込み: 「{お名前}」と、運営者の文例の「○○ ○○○」（○ か 〇 が 2 つ以上続き、空白をはさんで続いてもよい）
const NAME_TOKENS = /\{お名前\}|[○〇]{2,}(?:[ \u3000]+[○〇]{2,})*/g;

/** 文例に生徒の氏名を入れる。見えない文字（ゼロ幅の空白など）は取る */
export function fillWelcome(text: string, fullName: string): string {
  return text.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(NAME_TOKENS, fullName.trim());
}

/** 送れる文面か（本文が空なら送れない） */
export function hasWelcome(v: WelcomeMail | null | undefined): v is WelcomeMail {
  return !!v && v.body.trim().length > 0;
}
