// 一般のお問い合わせフォームの選択肢（運営者の決定 2026-12-01: Web/DX の紹介ページの相談はお問い合わせページで受ける）。
// 申し込み・購入・決済はここで受けない（サービスの申し込みは各サービスのフォーム）。
// 注: 受付関数の検証（supabase/functions/_shared/validate.ts の CONTACT_TOPICS）と同じ並び・同じ値にする（tests/contact.test.mjs で確認）
export const contactTopics = ["general", "scores", "teachers", "lessons", "services", "business", "web", "other"] as const;
export type ContactTopic = (typeof contactTopics)[number];

export const contactMessageMax = 3000;

/** URL の ?topic= を選択肢として読む（事業紹介ページの「ご相談」から business を選んだ状態で開く） */
export function topicFromQuery(search: string): ContactTopic | null {
  const v = new URLSearchParams(search).get("topic");
  return (contactTopics as readonly string[]).includes(v ?? "") ? (v as ContactTopic) : null;
}
