// 生徒へのメールの文例（確定・日時の変更・取り消し・再調整のお願い・日程変更の提案）の標準（2026-12-21 運営者の指示で「メールの設定」から直せるようにした）
// サーバーの supabase/functions/_shared/lesson.ts の LESSON_MAIL_DEFAULTS と同じにそろえる（tests/lessonRules.test.mjs で確かめる）
// 純粋なデータだけを置く（Node のテストから直接読む）

export type LessonTemplateKind = "confirm" | "move" | "cancel" | "reschedule" | "offer";
export type LessonMailTemplate = { subject: string; body: string };

export const lessonTemplateKinds: LessonTemplateKind[] = ["confirm", "move", "cancel", "reschedule", "offer"];

export const lessonMailDefaults: Record<LessonTemplateKind, LessonMailTemplate> = {
  confirm: {
    subject: "【STRAURA】レッスン日時確定のお知らせ",
    body: "{お名前}さま\n\nご希望の日程から、レッスンの日時が決まりましたのでお知らせします。\n\n【レッスン日時】{日時}\n【レッスン内容】{レッスン内容}\n【レッスン場所】{レッスン場所}\n【料金】{料金}\n\nご都合が悪くなった場合は、お早めにご連絡ください。\n日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。\n\n日程の変更・キャンセルはこちらから：\n{変更・キャンセル}\n\nお会いできることを楽しみにしております！\n当日はどうぞよろしくお願いいたします。\n\n{署名}",
  },
  move: {
    subject: "【STRAURA】レッスン日時変更のお知らせ",
    body: "{お名前}さま\n\n以下のとおり、レッスンの日時を変更いたしました。\n\n【変更前】{変更前}\n【変更後】{日時}\n【レッスン内容】{レッスン内容}\n\n{メッセージ}\n\n日程の変更・キャンセルはこちらから：\n{変更・キャンセル}\n\n当日はどうぞよろしくお願いいたします。\n\n{署名}",
  },
  cancel: {
    subject: "【STRAURA】レッスン取り消しのお知らせ",
    body: "{お名前}さま\n\n{日時} のレッスンを取り消しました。\n{キャンセル料}\n\n{メッセージ}\n\n{署名}",
  },
  reschedule: {
    subject: "【STRAURA】レッスン日程の再調整について",
    body: "{お名前}さま\n\nレッスンのお申し込みありがとうございます。\n\nご希望いただいた日程を確認いたしましたが、あいにく今回の候補日時では調整が難しい状況です。\n\n恐れ入りますが、以下のページより、改めてご都合のよい日時をお知らせいただけますでしょうか。\n\n【日時のご希望はこちら】\n{予約フォーム}\n\nお手数をおかけしますが、どうぞよろしくお願いいたします。\n\n{署名}",
  },
  offer: {
    subject: "【STRAURA】レッスン日程変更のお願い",
    body: "{お名前}さま\n\nレッスンの日時を変更させていただきたく、ご連絡いたしました。\nご都合のよい日時を、下の候補からお選びください。\n\n【今のご予約】{変更前}\n\n【候補の日時】\n{候補}\n\n{メッセージ}\n\nお返事はこちらから：\n{変更・キャンセル}\n\n候補を選ぶと、その日時に決まります。どれも合わない場合は、同じページからご希望の日をお送りください。\n新しい日時が決まるまで、今のご予約はそのまま残ります。\n\nお手数をおかけしますが、どうぞよろしくお願いいたします。\n\n{署名}",
  },
};
