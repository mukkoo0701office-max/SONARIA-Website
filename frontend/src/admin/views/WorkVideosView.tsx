"use client";

import { useEffect, useMemo, useState } from "react";
import { withBasePath } from "@/lib/paths";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate, fmtNumber } from "../i18n";
import type { WorkVideoAction, WorkVideoAdminRow } from "../types";
import { Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, Field, inputClass, LoadState, Modal, PageTitle, Segmented, StatTile } from "../ui";

// 管理画面「演奏動画」。作品ページの YouTube の動画を、作品ごとに固定・停止・非表示にする（2026-12-12 運営者の承認）。
// 作品名はサイトが書き出す /data/work-videos.json から読む（カタログ全体を管理画面に読み込ませない）

type WorkInfo = { id: string; title: string; composer: string };
type Filter = "all" | "shown" | "none" | "pinned" | "disabled";

/** YouTube の URL（watch?v=・youtu.be/・shorts/・embed/）か 11 文字の ID から動画 ID を取り出す。読めなければ null */
export function videoIdFrom(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (!/(^|\.)youtube(-nocookie)?\.com$|^youtu\.be$/.test(u.hostname)) return null;
    const v = u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? u.pathname.split("/").filter(Boolean)[1] ?? "";
    return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export default function WorkVideosView() {
  const { t: all, locale, repo } = useAdmin();
  const t = all.videos;
  const data = useAdminData((r) => r.listWorkVideos());
  const [works, setWorks] = useState<WorkInfo[] | null>(null);
  const [listError, setListError] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    fetch(withBasePath("/data/work-videos.json"), { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { works?: { id: string; title?: { ja?: string; en?: string }; composer?: { shortJa?: string; short?: string; en?: string } }[] }) =>
        setWorks(
          (j.works ?? []).map((w) => ({
            id: w.id,
            title: (locale === "ja" ? w.title?.ja : w.title?.en) ?? w.title?.en ?? w.id,
            composer: (locale === "ja" ? w.composer?.shortJa : w.composer?.short) ?? w.composer?.en ?? "",
          })),
        ),
      )
      .catch(() => !ac.signal.aborted && setListError(true));
    return () => ac.abort();
  }, [locale]);

  const d = data.data;
  const rowsById = useMemo(() => new Map((d?.rows ?? []).map((r) => [r.workId, r])), [d]);
  // 作品の一覧（読めなければ、保存されている作品だけ）
  const list = useMemo(() => {
    const base: WorkInfo[] = works ?? (d?.rows ?? []).map((r) => ({ id: r.workId, title: r.workId, composer: "" }));
    const q = query.trim().toLowerCase();
    return base
      .map((w) => ({ w, r: rowsById.get(w.id) }))
      .filter(({ w, r }) => {
        if (q && !`${w.title} ${w.composer} ${w.id}`.toLowerCase().includes(q)) return false;
        if (filter === "shown") return !!r?.shown;
        if (filter === "none") return !r?.shown;
        if (filter === "pinned") return !!r?.pinnedVideoId;
        if (filter === "disabled") return !!r?.blocked;
        return true;
      });
  }, [works, d, rowsById, query, filter]);
  const total = works?.length ?? d?.rows.length ?? 0;

  async function act(workId: string, action: WorkVideoAction, videoId?: string) {
    if (!repo) return;
    setBusy(workId);
    setFailed(false);
    try {
      await repo.setWorkVideo(workId, action, videoId);
      data.reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }
  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    if (!pinFor) return;
    const id = videoIdFrom(pinInput);
    if (!id) {
      setPinError(true);
      return;
    }
    await act(pinFor, "pin", id);
    setPinFor(null);
    setPinInput("");
    setPinError(false);
  }

  const state = (r?: WorkVideoAdminRow): keyof typeof t.states => (r?.blocked ? "disabled" : r?.pinnedVideoId ? "pinned" : r?.shown ? "auto" : "none");
  const n = (v: number) => fmtNumber(v, locale);
  const today = d?.today;

  return (
    <>
      <PageTitle title={t.title} lead={t.lead} />
      <LoadState status={data.status === "loading" && !d ? "loading" : data.status} onRetry={data.reload}>
        <Card title={t.today} id="videos-today">
          {today ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <StatTile label={t.searches} value={today.searchLimit != null ? `${n(today.searchCalls)} / ${n(today.searchLimit)}` : n(today.searchCalls)} />
                <StatTile label={t.units} value={`${n(today.units)} / 10,000`} tone={today.quotaExceeded ? "danger" : "neutral"} />
                <StatTile label={t.checked} value={n(today.worksChecked)} />
              </div>
              {today.quotaExceeded && <p className="mt-3 text-[13px] font-semibold text-[#8a1c1c]">{t.quotaExceeded}</p>}
              {today.lastError && (
                <p className="mt-2 text-[12px] text-muted">
                  {t.lastError}: <span className="font-mono">{today.lastError}</span>
                </p>
              )}
            </>
          ) : (
            <p className="text-[13px] text-muted">{t.noRunToday}</p>
          )}
        </Card>

        <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap sm:items-end">
          <Field label={t.search} htmlFor="videos-q">
            <input id="videos-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={`${inputClass} sm:w-80`} />
          </Field>
          <Segmented label={t.filter} value={filter} onChange={setFilter} options={(Object.keys(t.filters) as Filter[]).map((k) => ({ value: k, label: t.filters[k] }))} />
        </div>
        {listError && <p className="mt-3 text-[12px] text-muted">{t.listUnavailable}</p>}
        {failed && (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-[#8a1c1c]">
            {t.failed}
          </p>
        )}
        <p className="mt-3 text-[12px] text-muted" aria-live="polite">
          {t.count(list.length, total)}
        </p>

        <ul className="mt-2 grid gap-3">
          {list.map(({ w, r }) => {
            const st = state(r);
            return (
              <li key={w.id} className="min-w-0 rounded-card border border-line bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold leading-snug">{w.title}</p>
                    <p className="text-[12px] text-muted">
                      {w.composer && <>{w.composer} ・ </>}
                      <span className="font-mono">{w.id}</span>
                    </p>
                  </div>
                  <Badge tone={st === "disabled" ? "warn" : st === "pinned" ? "info" : st === "auto" ? "good" : "neutral"}>{t.states[st]}</Badge>
                </div>

                {r?.shown && (
                  <div className="mt-2 text-[13px]">
                    <p className="text-[12px] text-muted">{t.shown}</p>
                    <a href={watch(r.shown.videoId)} target="_blank" rel="noopener" className="text-navy underline">
                      {r.shown.title ?? r.shown.videoId}
                    </a>
                    {r.shown.channelTitle && <span className="ml-2 text-[12px] text-muted">{r.shown.channelTitle}</span>}
                  </div>
                )}
                {r && (
                  <p className="mt-1.5 flex flex-wrap gap-1.5 text-[12px] text-muted">
                    {!r.pinnedVideoId && r.sourceFlags.map((f) => <Badge key={f}>{t.flags[f]}</Badge>)}
                    {r.backups.length > 0 && <span>{t.backups(r.backups.length)}</span>}
                    {r.blockedVideoIds.length > 0 && <span>{t.blockedCount(r.blockedVideoIds.length)}</span>}
                    {(r.pinnedVideoId ? r.pinnedCheckedAt : r.checkedAt) && (
                      <span>
                        {t.checkedAt}: {fmtDate(r.pinnedVideoId ? r.pinnedCheckedAt : r.checkedAt, locale, true)}
                      </span>
                    )}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy === w.id} onClick={() => { setPinFor(w.id); setPinInput(""); setPinError(false); }} className={buttonSecondary}>
                    {t.pin}
                  </button>
                  {r?.pinnedVideoId && (
                    <button type="button" disabled={busy === w.id} onClick={() => act(w.id, "unpin")} className={buttonSecondary}>
                      {t.unpin}
                    </button>
                  )}
                  {r?.shown && !r.blocked && (
                    <button type="button" disabled={busy === w.id} title={t.blockConfirm} onClick={() => window.confirm(t.blockConfirm) && act(w.id, "block_current")} className={buttonDanger}>
                      {t.block}
                    </button>
                  )}
                  {r?.blocked ? (
                    <button type="button" disabled={busy === w.id} onClick={() => act(w.id, "enable")} className={buttonPrimary}>
                      {t.enable}
                    </button>
                  ) : (
                    <button type="button" disabled={busy === w.id} onClick={() => act(w.id, "disable")} className={buttonSecondary}>
                      {t.disable}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <Modal open={pinFor !== null} title={t.pin} onClose={() => setPinFor(null)}>
          <form onSubmit={savePin} className="grid gap-3">
            <Field label={t.pinLabel} htmlFor="pin-video">
              <input
                id="pin-video"
                value={pinInput}
                onChange={(e) => { setPinInput(e.target.value); setPinError(false); }}
                required
                maxLength={200}
                inputMode="url"
                autoComplete="off"
                aria-invalid={pinError}
                aria-describedby={pinError ? "pin-error" : undefined}
                className={inputClass}
              />
            </Field>
            {pinError && (
              <p id="pin-error" role="alert" className="text-[13px] text-[#8a1c1c]">
                {t.pinInvalid}
              </p>
            )}
            <button type="submit" disabled={busy !== null} className={buttonPrimary}>
              {t.pinSave}
            </button>
          </form>
        </Modal>
      </LoadState>
    </>
  );
}
