// 生徒登録への返事の文例「登録のお礼」（2026-12-19 運営者の依頼。体験レッスンの入り口はなくし、予約の案内も外した）
// 標準の文面は運営者が採用した文（2026-12-20）。住所・電話番号はリポジトリに置かないので、
// 「{レッスン場所の案内}」は管理画面の「自宅のレッスン場所」、「{署名}」は「メールの署名」をその場で差し込む。
// 管理画面「生徒管理」で文面を保存したときは、保存した文面を使う（同じ差し込みが効く）。
// 純粋な関数だけを置く（Node のテストから直接読む）

export type WelcomeMail = { subject: string; body: string };

/** 件名を空のまま保存したときに使う件名 */
export const welcomeDefaultSubject = { ja: "【STRAURA】生徒登録ありがとうございます", en: "[STRAURA] Thank you for registering" } as const;

/** 標準の文面（運営者が採用した文。住所・署名は差し込み） */
export const welcomeDefault: WelcomeMail = {
  subject: welcomeDefaultSubject.ja,
  body: [
    "{お名前}さま",
    "",
    "この度は、レッスンにご興味をお持ちいただき、ありがとうございます！",
    "",
    "ご登録と、レッスンのご希望日程を確かに受け取りました。",
    "日程を確認のうえ、確定しましたら改めてご案内をお送りします。",
    "",
    "初回のレッスンは1,000円です。",
    "2回目以降の料金は、初回のあとにご案内いたします。",
    "",
    "{レッスン場所の案内}",
    "",
    "当日はいろいろとお話しできればと思っております。お会いできることを楽しみにしております！",
    "",
    "引き続き、どうぞよろしくお願いいたします。",
    "",
    "{署名}",
  ].join("\n"),
};

// 宛名の差し込み: 「{お名前}」と、運営者の文例の「○○ ○○○」（○ か 〇 が 2 つ以上続き、空白をはさんで続いてもよい）
const NAME_TOKENS = /\{お名前\}|[○〇]{2,}(?:[ \u3000]+[○〇]{2,})*/g;

/** 自宅の場所の文章（1 行目＝場所の名前、2 行目から＝住所）から「レッスンは、〇〇にて行います。」の段落を作る。空なら空 */
export function homePlaceSentence(home: string): string {
  const lines = home
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return "";
  return [`レッスンは、${lines[0]}にて行います。`, ...lines.slice(1)].join("\n");
}

/** 文例に生徒の氏名・自宅の場所・署名を入れる。見えない文字（ゼロ幅の空白など）は取る。差し込む値が空なら、その行ごと外す */
export function fillWelcome(text: string, fullName: string, extra: { home?: string; signature?: string } = {}): string {
  const place = homePlaceSentence(extra.home ?? "");
  const sig = (extra.signature ?? "").trim();
  return text
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(NAME_TOKENS, fullName.trim())
    .replace(/\{レッスン場所の案内\}/g, place)
    .replace(/\{署名\}/g, sig)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 登録のお礼を出す生徒か: 「初回1,000円」の文が入るので、データベースが初回にする生徒（新規の印）だけ。未選択・既存には出さない */
export function welcomeOffered(studentType: string | null | undefined): boolean {
  return studentType === "new";
}

/** 送れる文面か（本文が空なら送れない） */
export function hasWelcome(v: WelcomeMail | null | undefined): v is WelcomeMail {
  return !!v && v.body.trim().length > 0;
}

/** 使う文面: 保存した文面があればそれ、無ければ標準の文面 */
export function welcomeToUse(v: WelcomeMail | null | undefined): WelcomeMail {
  return hasWelcome(v) ? { subject: v.subject.trim() || welcomeDefaultSubject.ja, body: v.body } : welcomeDefault;
}
