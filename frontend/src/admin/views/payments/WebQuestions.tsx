"use client";

// ホームページ制作の事前の質問フォーム（docs/web-business/12-questionnaire.md・決定 0018）。案件の詳細の欄。
// - 回答を読みやすい表で出す（お客さまの確認画面と同じ表。data/webQuestions.ts の summarizeWqAnswers）
// - 未回答なら警告だけ出す。ヒアリングの日程は決められる（止めない。0018 #3）
// - 「新しいリンクを作る」: 合言葉はこの画面で作り、SHA-256 だけをデータベースに送る。作ったリンクは一度だけ表示する。
//   返信文に入れられるよう、このタブの中（sessionStorage）にだけ置く。直前のリンクは使えるまま残る
// - 回答は ChatGPT（OpenAI）に渡さない [確定]。この欄から外部へは何も送らない
import { useState } from "react";
import { useAdmin, useAdminData } from "../../AdminContext";
import { fmtDate } from "../../i18n";
import { toneClass } from "../../theme";
import type { Inquiry } from "../../types";
import { Badge, buttonSecondary, Card, LoadState } from "../../ui";
import { summarizeWqAnswers, webQuestionsLink, webQuestionsPath } from "@/data/webQuestions";
import { localizedPath } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { siteUrl } from "@/lib/seo";

/** 返信文の入力欄へ渡すための置き場所（このタブの中だけ）と、知らせるイベントの名前 */
export const questionsLinkKey = (inquiryId: string) => `sonaria-admin-questions-link-${inquiryId}`;
export const questionsLinkEvent = "sonaria-admin-questions-link";

/** ホームページ制作の案件が、事前の質問フォームに未回答か（admin_web_questions の unanswered_warning）。読めなければ false（警告を出さない） */
export function useWebQuestionsUnanswered(inquiry: Pick<Inquiry, "id" | "kind">): boolean {
  const d = useAdminData((r) => (inquiry.kind === "web" ? r.getWebQuestions(inquiry.id) : Promise.resolve(null)), [inquiry.id, inquiry.kind]);
  return d.status === "ready" && !!d.data && d.data.unansweredWarning;
}

/** 未回答のままヒアリングの日程を決めようとしたときの警告（止めない。決定 0018 #3）。操作のすぐそばに置く */
export function WebQuestionsScheduleWarning({ id }: { id?: string }) {
  const { t } = useAdmin();
  return (
    <p id={id} role="note" className={`rounded-control border px-3 py-2 text-[13px] font-semibold ${toneClass.warn}`}>
      {t.web.questions.scheduleWarning}
    </p>
  );
}

/** 合言葉（32 バイトの乱数を base64url にした 43 字）と、その SHA-256（16 進 64 字） */
async function newKey(): Promise<{ key: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const key = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { key, hash };
}

/** お客さまに送るリンク（本番のサイトの URL があればそれを使う） */
function customerLink(key: string): string {
  const path = localizedPath("ja", webQuestionsPath);
  return siteUrl ? webQuestionsLink(siteUrl, path, key) : webQuestionsLink(window.location.origin, withBasePath(path), key);
}

export function WebQuestionsPanel({ inquiry }: { inquiry: Inquiry }) {
  const { t, locale, repo } = useAdmin();
  const q = t.web.questions;
  const data = useAdminData((r) => r.getWebQuestions(inquiry.id), [inquiry.id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const d = data.data;

  async function reissue() {
    if (!repo || busy || !window.confirm(q.reissueConfirm)) return;
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const { key, hash } = await newKey();
      await repo.reissueWebQuestions(inquiry.id, hash);
      const url = customerLink(key);
      setLink(url);
      try {
        sessionStorage.setItem(questionsLinkKey(inquiry.id), url);
        window.dispatchEvent(new Event(questionsLinkEvent));
      } catch {
        // 保存できなくても、表示したリンクをコピーして使える
      }
      data.reload();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(Object.entries(q.errors).find(([k]) => m.includes(k))?.[1] ?? q.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={q.title} id="d-web-questions">
      <LoadState status={data.status} onRetry={data.reload}>
        {d && (
          <div className="grid gap-3 text-[14px]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={d.answered ? "good" : "warn"}>{d.answered ? q.answered : q.unanswered}</Badge>
              {!d.issued && <Badge tone="neutral">{q.notIssued}</Badge>}
              {d.answered && <Badge tone="neutral">{d.editable ? q.editable : q.readOnly}</Badge>}
            </div>
            {/* 未回答の警告（止めない） */}
            {d.unansweredWarning && (
              <p role="note" className={`rounded-control border px-3 py-2 text-[13px] font-semibold ${toneClass.warn}`}>
                {q.warning}
              </p>
            )}
            {d.reminderDue && (
              <p role="note" className={`rounded-control border px-3 py-2 text-[13px] ${toneClass.warn}`}>
                {q.reminderDue}
              </p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              {d.answeredAt && (
                <>
                  <dt className="text-muted">{q.answeredAt}</dt>
                  <dd>{fmtDate(d.answeredAt, locale, true)}</dd>
                </>
              )}
              {d.updatedAt && d.version > 1 && (
                <>
                  <dt className="text-muted">{q.updatedAt}</dt>
                  <dd>{fmtDate(d.updatedAt, locale, true)}</dd>
                </>
              )}
              {d.answered && (
                <>
                  <dt className="text-muted">{q.version}</dt>
                  <dd className="tabular-nums">{d.version}</dd>
                </>
              )}
              {d.tokenIssuedAt && (
                <>
                  <dt className="text-muted">{q.issuedAt}</dt>
                  <dd>{fmtDate(d.tokenIssuedAt, locale, true)}</dd>
                </>
              )}
            </dl>

            {d.answered ? (
              <div className="grid gap-2">
                {summarizeWqAnswers(d.answers).map((s) => (
                  <section key={s.section} aria-label={s.section} className="rounded-control border border-line p-3">
                    <h3 className="text-[13px] font-bold">{s.section}</h3>
                    <dl className="mt-1 grid gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[180px_1fr]">
                      {s.rows.map(([k, v], i) => (
                        <div key={`${k}-${i}`} className="contents">
                          <dt className="text-muted">{k}</dt>
                          <dd className="whitespace-pre-wrap break-words">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-muted">{q.noAnswers}</p>
            )}

            {(d.slotStatus === "held" || d.slotStatus === "confirmed") && (
              <div className="grid gap-2 rounded-control border border-line bg-paper p-3">
                <div>
                  <button type="button" disabled={busy} onClick={reissue} className={buttonSecondary}>
                    {q.reissue}
                  </button>
                </div>
                <p className="text-[12px] text-muted">{q.reissueNote}</p>
                {link && (
                  <div className="grid gap-2">
                    <label htmlFor="d-web-questions-link" className="text-[12px] font-bold">
                      {q.newLink}
                    </label>
                    <input id="d-web-questions-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-control border border-muted bg-card px-3 py-2 font-mono text-[12px]" />
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        className={buttonSecondary}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(link);
                            setCopied(true);
                          } catch {
                            window.prompt(q.copy, link);
                          }
                        }}
                      >
                        {copied ? q.copied : q.copy}
                      </button>
                      <span role="status" className="text-[12px] text-muted">
                        {q.useInReply}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className={`rounded-control border px-3 py-2 text-[13px] ${toneClass.danger}`}>
                {error}
              </p>
            )}
          </div>
        )}
      </LoadState>
    </Card>
  );
}
