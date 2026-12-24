"use client";

import { useState } from "react";
import { withBasePath } from "@/lib/paths";
import { useAdmin, useAdminData } from "../AdminContext";
import DeleteDialog from "../DeleteDialog";
import { fmtDate, fmtNumber } from "../i18n";
import type { ScoreCommentMode, ScoreCommentRow, ScoreCommentStatus } from "../types";
import { Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, LoadState, PageTitle, Segmented } from "../ui";
import { useWorks } from "../works";

// 管理画面「楽譜の反応」。作品ページに届いたコメントを載せる・隠すのと、「役に立った」の多い作品の表（決定 0032）
const statuses: ScoreCommentStatus[] = ["pending", "published", "hidden"];
const modes: ScoreCommentMode[] = ["review", "instant", "closed"];
const TOP = 20;

export default function ReactionsView() {
  const { t: all, locale, repo } = useAdmin();
  const t = all.reactions;
  const data = useAdminData((r) => r.listScoreReactions());
  const works = useWorks(locale);
  const [filter, setFilter] = useState<ScoreCommentStatus>("pending");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<ScoreCommentRow | null>(null);
  const [showAll, setShowAll] = useState(false);
  const d = data.data;
  const n = (v: number) => fmtNumber(v, locale);
  const languages = new Intl.DisplayNames([locale], { type: "language" }); // どの言語のページから書かれたか（「日本語」「英語」）
  const list = d?.comments.filter((c) => c.status === filter) ?? [];
  // サイトに無い作品 ID（でたらめに送られたもの）は表に出さない。作品の一覧を読めていないときは、そのまま出す
  const ranking = d?.helpful.filter((r) => !works?.size || works.has(r.workId)) ?? [];
  const rows = showAll ? ranking : ranking.slice(0, TOP);
  const titleOf = (id: string) => works?.get(id)?.title ?? id;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailed(false);
    try {
      await action();
      data.reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(m: ScoreCommentMode) {
    if (busy || m === d?.mode) return;
    // 確かめていない文が公開のページに出る設定なので、押し間違いを防ぐ
    if (m === "instant" && !window.confirm(t.instantConfirm)) return;
    void run(() => repo!.setScoreCommentMode(m));
  }

  return (
    <>
      <PageTitle title={t.title} />
      <LoadState status={data.status === "loading" && d ? "ready" : data.status} onRetry={data.reload}>
        {d && (
          <div className="grid gap-4">
            <Card title={t.comments} id="reactions-comments">
              <Segmented
                label={t.filter}
                value={filter}
                onChange={setFilter}
                options={statuses.map((s) => ({ value: s, label: s === "pending" ? t.filters[s] : `${t.filters[s]} ${n(d.counts[s])}`, badge: s === "pending" ? d.counts.pending : undefined }))}
              />
              {failed && (
                <p role="alert" className="mt-3 text-[13px] font-semibold text-error">
                  {t.failed}
                </p>
              )}
              {list.length === 0 ? (
                <p className="py-6 text-[14px] text-muted">{t.none[filter]}</p>
              ) : (
                <ul className="mt-2 divide-y divide-line">
                  {list.map((c) => (
                    <li key={c.id} className="py-4">
                      <a href={withBasePath(`/ja/scores/${c.workId}/`)} target="_blank" rel="noopener" aria-label={`${titleOf(c.workId)}（${t.openWork}）`} className="text-[14px] font-bold leading-snug text-navy underline [overflow-wrap:anywhere]">
                        {titleOf(c.workId)}
                      </a>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                        <span className="[overflow-wrap:anywhere]">{c.name ?? t.noName}</span>
                        <span>{fmtDate(c.createdAt, locale, true)}</span>
                        <Badge>{languages.of(c.locale)}</Badge>
                      </p>
                      <p lang={c.locale} className="mt-2 max-w-[68ch] whitespace-pre-line text-[14px] leading-relaxed [overflow-wrap:anywhere]">
                        {c.body}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {c.status !== "published" && (
                          <button type="button" disabled={busy} onClick={() => void run(() => repo!.setScoreComment(c.id, "publish"))} className={buttonPrimary}>
                            {t.publish}
                          </button>
                        )}
                        {c.status !== "hidden" && (
                          <button type="button" disabled={busy} onClick={() => void run(() => repo!.setScoreComment(c.id, "hide"))} className={buttonSecondary}>
                            {t.hide}
                          </button>
                        )}
                        <button type="button" disabled={busy} onClick={() => setRemoving(c)} className={buttonDanger}>
                          {all.del.button}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={t.helpful} id="reactions-helpful">
              {rows.length === 0 ? (
                <p className="py-3 text-[14px] text-muted">{t.helpfulNone}</p>
              ) : (
                <>
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="border-b border-line text-[12px] text-muted">
                        <th scope="col" className="py-2 text-left font-semibold">{t.work}</th>
                        <th scope="col" className="whitespace-nowrap py-2 pl-3 text-right font-semibold">{t.total}</th>
                        <th scope="col" className="whitespace-nowrap py-2 pl-3 text-right font-semibold">{t.recent}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.workId} className="border-b border-line last:border-0">
                          <td className="py-2.5 [overflow-wrap:anywhere]">
                            <a href={withBasePath(`/ja/scores/${r.workId}/`)} target="_blank" rel="noopener" className="text-navy underline">
                              {titleOf(r.workId)}
                            </a>
                            {works?.get(r.workId)?.composer && <span className="block text-[12px] text-muted">{works.get(r.workId)?.composer}</span>}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">{n(r.total)}</td>
                          <td className="py-2.5 pl-3 text-right tabular-nums">{n(r.recent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!showAll && ranking.length > TOP && (
                    <button type="button" onClick={() => setShowAll(true)} className={`${buttonSecondary} mt-3`}>
                      {t.showAll(ranking.length)}
                    </button>
                  )}
                </>
              )}
            </Card>

            {/* めったに変えない設定は、いちばん下に置く */}
            <Card title={t.mode} id="reactions-mode">
              <Segmented label={t.mode} value={d.mode} onChange={changeMode} options={modes.map((m) => ({ value: m, label: t.modes[m] }))} />
              <p className="mt-1.5 text-[13px] text-muted">{t.modeNote[d.mode]}</p>
            </Card>
          </div>
        )}
      </LoadState>

      <DeleteDialog
        open={removing !== null}
        names={removing ? [removing.body.length > 60 ? `${removing.body.slice(0, 60)}…` : removing.body] : []}
        onConfirm={async () => {
          await repo!.setScoreComment(removing!.id, "delete");
          setRemoving(null);
          data.reload();
        }}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
