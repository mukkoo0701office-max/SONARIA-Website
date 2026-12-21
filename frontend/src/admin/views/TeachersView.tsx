"use client";

import { usePlaces } from "@/lib/places/usePlaces";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getDictionary } from "@/data/dictionaries";
import { prefectures } from "@/data/prefectures";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtDate } from "../i18n";
import { teacherTone } from "../theme";
import type { TeacherApplication, TeacherApplicationStatus, TeacherDirectoryState, TeacherDocStatus, TeacherProfile } from "../types";
import { teacherPhotoUrl } from "@/lib/teachers/runtime";
import { Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, Field, inputClass, jumpTo, LoadState, PageTitle, Segmented } from "../ui";
import DeleteDialog from "../DeleteDialog";

// 絞り込み（2026-12-01 運営者の指示）: すべて・申請中・公開中・非公開・却下。
// 新規申請・審査中・修正依頼・承認済み（未公開）は「申請中」にまとめる（内部の状態はそのまま持つ）
// 2026-12-10（決定 0014）: 「要確認」を足す（AI が判断できなかった内容・写真、講師本人の未反映の変更）
type Filter = "all" | "attention" | "pending" | "published" | "unpublished" | "rejected";
const pendingStatuses: TeacherApplicationStatus[] = ["submitted", "under_review", "changes_requested", "approved"];
const needsAttention = (a: TeacherApplication) =>
  !!a.directory && a.status !== "rejected" && (a.directory.contentReview === "needs_admin" || a.directory.photoReview === "needs_admin" || !!a.directory.pending);
const inFilter = (a: TeacherApplication, f: Filter) => {
  const s: string = a.status;
  return f === "all" ? true : f === "attention" ? needsAttention(a) : f === "pending" ? (pendingStatuses as string[]).includes(s) || s === "new" : s === f;
};
// 講師本人の変更で、今の内容と違う項目だけを並べる
const profileRows = (p: TeacherProfile): [string, string][] => [
  ["displayName", p.displayName],
  ["nameKana", p.nameKana],
  ["school", [p.education.school, p.education.department, p.education.enrollment].filter(Boolean).join(" / ")],
  ["instruments", p.instruments.join(", ")],
  ["prefecture", p.prefectureCode],
  ["municipality", p.municipalityCode ?? ""],
  ["station", p.station ?? ""],
  ["travel", p.travel.minutes ? String(p.travel.minutes) : ""],
  ["formats", p.formats.join(", ")],
  ["ageGroup", p.ageGroup ?? ""],
  ["intro", p.intro.ja],
  ["links", p.externalLinks.join("\n")],
];

// 状態ごとに取れる操作（管理者が承認した講師だけを公開する）
const nextActions: Record<TeacherApplicationStatus, TeacherApplicationStatus[]> = {
  submitted: ["under_review", "rejected"],
  under_review: ["approved", "changes_requested", "rejected"],
  changes_requested: ["under_review", "rejected"],
  approved: ["published", "under_review"],
  published: ["unpublished"],
  unpublished: ["published"],
  rejected: ["under_review"],
};

export default function TeachersView() {
  const { t, locale, repo } = useAdmin();
  const site = getDictionary(locale).teachers; // 楽器・形式の表示名は公開サイトの辞書と共通
  const data = useAdminData((r) => r.listTeacherApplications());
  // ?id= で開いた講師（ホームの「やること」・案件の画面から）。その人が見えるよう絞り込みは「すべて」にする（2026-12-21）
  const sp = useSearchParams();
  const [linkedId] = useState(() => sp?.get("id") ?? null);
  const [filter, setFilter] = useState<Filter>(linkedId ? "all" : "pending");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 市区町村の名前（講師検索と同じデータ。読めなければコードのまま出す）
  const places = usePlaces();
  const [selected, setSelected] = useState<string | null>(linkedId);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // 申請中・要確認の件数（バッジ）
  const waiting = (data.data ?? []).filter((a) => inFilter(a, "pending")).length;
  const attention = (data.data ?? []).filter((a) => inFilter(a, "attention")).length;
  const list = (data.data ?? []).filter((a) => inFilter(a, filter));
  // 申請中が無く要確認だけあるときは、要確認から開く（気づけるように）
  const [autoFilter, setAutoFilter] = useState(!linkedId);
  useEffect(() => {
    if (!autoFilter || !data.data) return;
    setAutoFilter(false);
    if (waiting === 0 && attention > 0) setFilter("attention");
  }, [autoFilter, data.data, waiting, attention]);
  // 選んだ講師を URL に残す（戻る・再読み込みで同じ人）
  // 開いた直後は書き戻さない（移ってきた直後は URL がまだ前の画面のことがあるため。選び直したときだけ書く）
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) {
      setTouched(true);
      return;
    }
    window.history.replaceState(null, "", `${window.location.pathname}${selected ? `?id=${encodeURIComponent(selected)}` : ""}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  // ?id= で開いたら、スマホでは詳しい内容まで動かす
  const [jumped, setJumped] = useState(false);
  useEffect(() => {
    if (jumped || !linkedId || !data.data) return;
    setJumped(true);
    if (window.innerWidth < 1024 && data.data.some((a) => a.id === linkedId)) window.setTimeout(() => jumpTo("t-public"), 50);
  }, [jumped, linkedId, data.data]);
  const current: TeacherApplication | undefined = (data.data ?? []).find((a) => a.id === selected) ?? list[0];
  useEffect(() => setNote(current?.private.reviewerNote ?? ""), [current?.id, current?.private.reviewerNote]);
  useEffect(() => setPreviewUrl(null), [current?.id, current?.directory?.photoUploadPath]);

  // 講師ディレクトリの操作（決定 0014）。失敗したら画面に出す
  async function run(f: () => Promise<void>) {
    if (!current) return;
    setBusy(true);
    setActionError(false);
    try {
      await f();
      setSelected(current.id);
      data.reload();
    } catch {
      setActionError(true);
    } finally {
      setBusy(false);
    }
  }

  async function act(status: TeacherApplicationStatus) {
    // 処理中は二度押しを受けない（2回送られていた。2026-12-21）
    if (!repo || !current || busy) return;
    setBusy(true);
    setActionError(false);
    try {
      await repo.setTeacherStatus(current.id, status, note || undefined);
    } catch {
      // データベースが止めた操作（在籍・卒業を確かめていない講師の公開など）も、画面に出す
      setActionError(true);
    }
    setBusy(false);
    setSelected(current.id);
    data.reload();
  }
  // 自己申告だけの講師は公開できない（2026-12-13 運営者の決定。データベースでも止める）
  const cannotPublish = !!current?.directory && current.directory.verification === "self_declared";

  const label = (s: TeacherApplicationStatus) =>
    ({ under_review: t.teachers.startReview, approved: t.teachers.approve, changes_requested: t.teachers.requestChanges, rejected: t.teachers.reject, published: t.teachers.publish, unpublished: t.teachers.unpublish, submitted: "" })[s];
  const instName = (i: string) => (site.instruments as Record<string, string>)[i] ?? i;
  const formatName = (f: string) => (site.formats as Record<string, string>)[f] ?? f;

  return (
    <>
      <PageTitle title={t.teachers.title} lead={t.teachers.lead} />
      <div className="mb-4 overflow-x-auto">
        <Segmented
          label={t.inquiries.status}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setSelected(null);
          }}
          options={[
            { value: "all", label: t.common.all },
            { value: "attention", label: t.teachers.filterAttention, badge: attention },
            { value: "pending", label: t.teachers.filterPending, badge: waiting },
            { value: "published", label: t.teacherStatus.published },
            { value: "unpublished", label: t.teacherStatus.unpublished },
            { value: "rejected", label: t.teacherStatus.rejected },
          ]}
        />
      </div>
      <LoadState status={data.status === "loading" && !data.data ? "loading" : data.status} empty={list.length === 0} onRetry={data.reload}>
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <ul className="grid content-start gap-2">
            {list.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(a.id);
                    // スマホは一覧の下に詳しい内容が出るので、そこまで動かす（押しても何も変わらないように見えていた）
                    if (window.innerWidth < 1024) window.setTimeout(() => jumpTo("t-public"), 50);
                  }}
                  aria-pressed={current?.id === a.id}
                  className={`w-full rounded-card border p-3 text-left ${current?.id === a.id ? "border-navy bg-card" : "border-line bg-card hover:border-muted"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{a.profile.displayName}</span>
                    <Badge tone={teacherTone[a.status]}>{t.teacherStatus[a.status]}</Badge>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">
                    {a.profile.instruments.map(instName).join("・")}・{prefectures.find((p) => p.code === a.profile.prefectureCode)?.[locale]}
                  </p>
                  <p className="text-[11px] text-muted">
                    {t.teachers.submittedAt}: {fmtDate(a.submittedAt, locale)}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {current && (
            <div className="grid min-w-0 content-start gap-4">
              <Card title={t.teachers.publicInfo} id="t-public" actions={<Badge tone={teacherTone[current.status]}>{t.teacherStatus[current.status]}</Badge>}>
                <dl className="grid gap-0 text-[14px]">
                  {(
                    [
                      [t.teachers.instruments, current.profile.instruments.map(instName).join("、")],
                      [t.teachers.area, [prefectures.find((p) => p.code === current.profile.prefectureCode)?.[locale] ?? "", current.profile.municipalityCode ? places?.byCode.get(current.profile.municipalityCode)?.name ?? current.profile.municipalityCode : "", current.profile.station ?? ""].filter(Boolean).join(" ")],
                      [t.teachers.education, [current.profile.education.school, current.profile.education.department, current.profile.education.enrollment === "student" ? "在学中 / student" : "卒業 / graduate"].filter(Boolean).join(" / ")],
                      [t.teachers.formats, current.profile.formats.map(formatName).join("、")],
                      [t.teachers.travel, current.profile.travel.available ? `○ ${current.profile.travel.minutes ?? ""}min` : "—"],
                      [t.teachers.links, current.profile.externalLinks.join("\n") || "—"],
                      ["JA", current.profile.intro.ja],
                      ["EN", current.profile.intro.en],
                    ] as [string, string][]
                  ).map(([k, v]) => (
                    <div key={k} className="grid gap-1 border-b border-line py-2 last:border-0 sm:grid-cols-[140px_1fr]">
                      <dt className="text-muted">{k}</dt>
                      <dd className="whitespace-pre-wrap break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
              <Card title={t.teachers.privateInfo} id="t-private">
                <dl className="grid gap-0 text-[14px]">
                  <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[140px_1fr]">
                    <dt className="text-muted">Name</dt>
                    <dd>{current.private.legalName}</dd>
                  </div>
                  <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[140px_1fr]">
                    <dt className="text-muted">Email</dt>
                    <dd className="break-all">{current.private.email}</dd>
                  </div>
                  <div className="grid gap-1 border-b border-line py-2 sm:grid-cols-[140px_1fr]">
                    <dt className="text-muted">{t.teachers.phone}</dt>
                    <dd className="break-all">{current.private.phone ?? "—"}</dd>
                  </div>
                  <div className="grid gap-1 py-2 sm:grid-cols-[140px_1fr]">
                    <dt className="text-muted">{t.teachers.verification}</dt>
                    <dd>{current.directory ? t.teachers.verificationLabel[current.directory.verification] : current.private.verification}</dd>
                  </div>
                </dl>
              </Card>
              <Card title={t.teachers.directory} id="t-directory">
                {!current.directory ? (
                  <p className="text-[13px] leading-relaxed text-muted">{t.teachers.noDirectory}</p>
                ) : (
                  <DirectoryPanel app={current} busy={busy} previewUrl={previewUrl} onPreview={async (path) => setPreviewUrl(await repo!.teacherPhotoPreviewUrl(path))} run={run} />
                )}
                {actionError && (
                  <p role="alert" className="mt-3 text-[13px] font-semibold text-[#b42318]">
                    {t.teachers.actionFailed}
                  </p>
                )}
              </Card>
              <Card title={t.teachers.actions} id="t-actions">
                <Field label={t.teachers.reviewerNote} htmlFor="t-note">
                  <textarea id="t-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
                </Field>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(nextActions[current.status] ?? nextActions.submitted).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => act(s)}
                      disabled={busy || (s === "published" && cannotPublish)}
                      aria-describedby={s === "published" && cannotPublish ? "t-publish-blocked" : undefined}
                      className={s === "rejected" || s === "unpublished" ? buttonDanger : s === "approved" || s === "published" ? buttonPrimary : buttonSecondary}
                    >
                      {label(s)}
                    </button>
                  ))}
                </div>
                {cannotPublish && (nextActions[current.status] ?? []).includes("published") && (
                  <p id="t-publish-blocked" className="mt-2 text-[13px] font-semibold text-navy">
                    {t.teachers.publishNeedsVerify}
                  </p>
                )}
                {actionError && (
                  <p role="alert" className="mt-2 text-[13px] font-semibold text-[#b42318]">
                    {t.teachers.actionFailed}
                  </p>
                )}
                <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.teachers.publishNote}</p>
                <div className="mt-3 flex justify-end">
                  <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-[44px] rounded-button px-3 text-[14px] font-semibold text-[#b42318] underline">
                    {t.teachers.deleteTeacher}
                  </button>
                </div>
              </Card>
              <DeleteDialog
                open={confirmDelete}
                names={[current.profile.displayName || current.private.legalName]}
                onClose={() => setConfirmDelete(false)}
                onConfirm={async () => {
                  await repo!.deleteTeacher(current.id);
                  setConfirmDelete(false);
                  setSelected(null);
                  data.reload();
                }}
              />
            </div>
          )}
        </div>
      </LoadState>
      {/* 掲載のスイッチ・AI の利用額はめったに触らないので、一覧の下に置く（2026-12-21） */}
      <div className="mt-6">
        <ListingPanel onChanged={data.reload} />
      </div>
    </>
  );
}

// 講師ディレクトリの状態（AI の確認・根拠・写真・講師本人の未反映の変更）と操作。決定 0014
function DirectoryPanel({
  app,
  busy,
  previewUrl,
  onPreview,
  run,
}: {
  app: TeacherApplication;
  busy: boolean;
  previewUrl: string | null;
  onPreview: (path: string) => Promise<void>;
  run: (f: () => Promise<void>) => Promise<void>;
}) {
  const { t, repo } = useAdmin();
  const d = app.directory!;
  const tt = t.teachers;
  const reason = (r?: string) => (r ? ((tt.reasonLabel as Record<string, string>)[r] ?? r) : "");
  const last = d.lastCheck ?? {};
  const ai = (last.ai ?? {}) as Record<string, unknown>;
  const fetched = (last.fetch ?? {}) as Record<string, string>;
  const photoInfo = (last.photo ?? {}) as Record<string, unknown>;
  const publicPhoto = teacherPhotoUrl(d.photoPublicPath);
  const changed = d.pending ? profileRows(d.pending).filter(([k, v]) => profileRows(app.profile).find(([k2]) => k2 === k)?.[1] !== v) : [];
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid gap-1 border-b border-line py-2 last:border-0 sm:grid-cols-[140px_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap break-words">{value}</dd>
    </div>
  );
  return (
    <div className="grid gap-4 text-[14px]">
      <dl>
        {row(tt.verification, tt.verificationLabel[d.verification])}
        {d.evidence &&
          row(
            tt.evidence,
            <>
              <q className="block">{d.evidence.quote}</q>
              <a href={d.evidence.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-navy underline">
                {tt.evidenceOpen}
              </a>
              <span className="ml-2 text-[12px] text-muted">{[d.evidence.model, d.evidence.checkedAt ? d.evidence.checkedAt.slice(0, 16).replace("T", " ") : ""].filter(Boolean).join(" · ")}</span>
            </>,
          )}
        {row(tt.contentReview, [tt.contentReviewLabel[d.contentReview], reason(d.contentReason)].filter(Boolean).join(" — "))}
        {row(
          tt.aiSummary,
          [
            tt.checkState[d.checkState],
            ...Object.entries(fetched).map(([u, r]) => `${u}: ${r}`),
            typeof ai.reason === "string" && ai.reason ? `AI: ${ai.reason}` : "",
            typeof ai.error === "string" ? `AI: ${ai.error}` : "",
            typeof ai.claimed_quote === "string" ? `${tt.aiClaimed}: ${ai.claimed_quote} (${String(ai.claimed_url ?? "")})` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        )}
      </dl>
      <div className="grid gap-1">
        <label htmlFor="t-docs" className="text-[13px] font-semibold">
          {tt.docStatus}
        </label>
        <select
          id="t-docs"
          value={d.docStatus}
          disabled={busy}
          onChange={(e) => run(() => repo!.setTeacherDocs(d.id, e.target.value as TeacherDocStatus))}
          className={`${inputClass} max-w-[240px]`}
          aria-describedby="t-docs-help"
        >
          {(["none", "requested", "received", "verified"] as const).map((v) => (
            <option key={v} value={v}>
              {tt.docStatusLabel[v]}
            </option>
          ))}
        </select>
        <p id="t-docs-help" className="text-[12px] leading-relaxed text-muted">
          {tt.docStatusHelp}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {d.verification === "admin_verified" || d.verification === "ai_verified" ? (
          <button type="button" disabled={busy} onClick={() => run(() => repo!.setTeacherVerification(d.id, "self_declared"))} className={buttonSecondary}>
            {tt.markSelfDeclared}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={busy || d.docStatus !== "verified"}
              aria-describedby={d.docStatus !== "verified" ? "t-verify-help" : undefined}
              onClick={() => run(() => repo!.setTeacherVerification(d.id, "admin_verified"))}
              className={buttonSecondary}
            >
              {tt.markVerified}
            </button>
            {d.docStatus !== "verified" && (
              <span id="t-verify-help" className="text-[12px] text-muted">
                {tt.markVerifiedNeedsDocs}
              </span>
            )}
          </>
        )}
        <button type="button" disabled={busy} onClick={() => run(() => repo!.recheckTeacher(d.id))} className={buttonSecondary}>
          {tt.recheck}
        </button>
      </div>

      {d.pending && (
        <section className="rounded-control border border-navy p-3">
          <h3 className="font-bold">{tt.pending}</h3>
          <p className="mt-1 text-[12px] text-muted">{tt.pendingLead}</p>
          <dl className="mt-2">{changed.length ? changed.map(([k, v]) => <div key={k}>{row(k, v || "—")}</div>) : <p className="text-[13px] text-muted">—</p>}</dl>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => run(() => repo!.applyTeacherPending(d.id))} className={buttonPrimary}>
              {tt.applyPending}
            </button>
            <button type="button" disabled={busy} onClick={() => run(() => repo!.discardTeacherPending(d.id))} className={buttonSecondary}>
              {tt.discardPending}
            </button>
          </div>
        </section>
      )}

      <section>
        <h3 className="font-bold">{tt.photo}</h3>
        <div className="mt-2 flex flex-wrap items-start gap-4">
          {publicPhoto && (
            <figure className="text-[12px] text-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={publicPhoto} alt="" width={96} height={96} className="h-24 w-24 rounded-full border border-line object-cover" />
              <figcaption className="mt-1">{tt.photoPublic}</figcaption>
            </figure>
          )}
          {d.photoUploadPath && (
            <figure className="text-[12px] text-muted">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" width={96} height={96} className="h-24 w-24 rounded-full border border-line object-cover" />
              ) : (
                <button type="button" onClick={() => onPreview(d.photoUploadPath!)} className={buttonSecondary}>
                  {tt.photoShow}
                </button>
              )}
              <figcaption className="mt-1">
                {tt.photoPending}: {tt.photoReviewLabel[d.photoReview]}
                {d.photoReason ? ` — ${reason(d.photoReason)}` : ""}
                {typeof photoInfo.reason === "string" && photoInfo.reason ? ` — AI: ${photoInfo.reason}` : ""}
              </figcaption>
            </figure>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {d.photoUploadPath && d.photoReview !== "approved" && (
            <>
              <button type="button" disabled={busy} onClick={() => run(() => repo!.setTeacherPhoto(d.id, "approved"))} className={buttonPrimary}>
                {tt.photoApprove}
              </button>
              {d.photoReview !== "rejected" && (
                <button type="button" disabled={busy} onClick={() => run(() => repo!.setTeacherPhoto(d.id, "rejected"))} className={buttonSecondary}>
                  {tt.photoReject}
                </button>
              )}
            </>
          )}
          {publicPhoto && (
            <button type="button" disabled={busy} onClick={() => run(() => repo!.setTeacherPhoto(d.id, "remove"))} className={buttonDanger}>
              {tt.photoRemove}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

// 掲載のスイッチ・掲載待ちの人数・AI の月の利用額（2026-12-13 運営者の決定: 講師の掲載は登録が一定人数そろってから）
function ListingPanel({ onChanged }: { onChanged: () => void }) {
  const { t, repo } = useAdmin();
  const tt = t.teachers;
  const data = useAdminData((r) => r.getTeacherDirectory());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const st: TeacherDirectoryState | undefined = data.data;

  async function toggle() {
    if (!repo || !st) return;
    const open = !st.listingOpen;
    const message = !open ? tt.listingConfirmStop : st.waiting < st.threshold ? tt.listingConfirmEarly(st.waiting, st.threshold) : tt.listingConfirmStart;
    // 目安の人数に届く前でも押せる（押せないようにはしない）。確かめのひと言を出す
    if (!window.confirm(message)) return;
    setBusy(true);
    setFailed(false);
    try {
      await repo.setTeacherListing(open);
      data.reload();
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const usd = (micro: number) => (micro / 1_000_000).toFixed(2);
  return (
    <Card title={tt.listing} id="t-listing" className="mb-4">
      <LoadState status={data.status === "loading" && !st ? "loading" : data.status} onRetry={data.reload}>
        {st && (
          <div className="grid gap-3 text-[14px]">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={st.listingOpen ? "good" : "neutral"}>{st.listingOpen ? tt.listingListed(st.waiting) : tt.listingWaiting(st.waiting, st.threshold)}</Badge>
              <span className="text-muted">{st.listingOpen ? tt.listingOpen : tt.listingClosed}</span>
            </div>
            <div>
              <button type="button" disabled={busy} onClick={toggle} className={st.listingOpen ? buttonDanger : buttonPrimary}>
                {st.listingOpen ? tt.listingStop : tt.listingStart}
              </button>
            </div>
            {failed && (
              <p role="alert" className="text-[13px] font-semibold text-[#b42318]">
                {tt.actionFailed}
              </p>
            )}
            <div>
              <p className="text-[13px] font-semibold">{tt.aiUsage}</p>
              <ul className="mt-1 grid gap-0.5 text-[13px] text-muted">
                {st.aiUsage.length === 0 ? <li>{tt.aiUsageNone}</li> : st.aiUsage.slice(0, 3).map((u) => <li key={u.month}>{tt.aiUsageMonth(u.month.slice(0, 7), usd(u.costMicroUsd), u.calls)}</li>)}
              </ul>
            </div>
          </div>
        )}
      </LoadState>
    </Card>
  );
}
