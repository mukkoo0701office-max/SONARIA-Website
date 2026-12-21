"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SwipeRow, { type SwipeAction } from "../SwipeRow";
import { useEffect, useMemo, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import DeleteDialog from "../DeleteDialog";
import { matchesTodo, todoKeys, type TodoKey } from "../aggregate";
import { fmtDate } from "../i18n";
import { caseStatuses } from "../repository";
import type { Tone } from "../theme";
import { lessonAdminCopy } from "../lessons/copy";
import type { LessonRequest, Student } from "../lessons/types";
import { requestTurn, turnOf, turnOrder, type Turn } from "../turn";
import type { CaseStatus, Inquiry, InquiryBox, InquiryKind } from "../types";
import { adminRoutes, Badge, buttonDanger, CountBadge, buttonPrimary, buttonSecondary, daysUntil, inputClass, LoadState, Modal, PageTitle, Table, useScrollRestore } from "../ui";

// 受信箱の種類: フォームの案件 ＋ レッスンの予約申請・生徒登録（どれもここで見る）
type RowKind = InquiryKind | "lesson_request" | "student";
const kinds: RowKind[] = ["lesson_request", "student", "lesson", "recording", "performance", "teacher", "bowing", "web", "general"];

/** 一覧の 1 行（種類によらず同じ形） */
type Row = {
  key: string;
  href: string;
  kind: RowKind;
  name: string;
  subject: string;
  receiptNo?: string;
  turn: Turn;
  receivedAt: string;
  updatedAt: string;
  dueDate?: string;
  scheduledAt?: string;
  unread: boolean;
  isTest: boolean;
  /** フォームの案件だけ（状態・未読・未返信の絞り込みに使う） */
  inquiry?: Inquiry;
  /** 予約申請・生徒の ID（削除に使う） */
  lessonId?: string;
};
type Sort = "turn" | "receivedAt" | "updatedAt" | "dueDate" | "scheduledAt";
const boxes: InquiryBox[] = ["active", "archive", "trash"];
const turnTone: Record<Turn, Tone> = { mine: "navy", scheduled: "info", waiting: "neutral", done: "good" };

// 絞り込みの状態は URL のクエリに残す（再読み込み・戻る操作で保たれる）
// 画面の中のリンクで移ったときは window.location がまだ前の URL のことがあるので、useSearchParams の値から読む（2026-12-21）
function readQuery(search: string) {
  const p = new URLSearchParams(search);
  return {
    q: p.get("q") ?? "",
    kind: (kinds as string[]).includes(p.get("kind") ?? "") ? (p.get("kind") as RowKind) : "all",
    status: (caseStatuses as readonly string[]).includes(p.get("status") ?? "") ? (p.get("status") as CaseStatus) : "all",
    unread: p.get("unread") === "1",
    unreplied: p.get("unreplied") === "1",
    // 既定の並び: 管理人の番 → 予定 → 相手待ち → 完了（同じ番の中は新しい順）
    sort: (["turn", "receivedAt", "updatedAt", "dueDate", "scheduledAt"].includes(p.get("sort") ?? "") ? p.get("sort") : "turn") as Sort,
    box: ((boxes as string[]).includes(p.get("box") ?? "") ? p.get("box") : "active") as InquiryBox,
    tests: p.get("tests") === "1",
    // ホームの「やること」の数字から来たときの絞り込み
    todo: ((todoKeys as readonly string[]).includes(p.get("todo") ?? "") ? p.get("todo") : null) as TodoKey | null,
    // ホームの「期限が近い」（7 日以内・過ぎた物も含む。終わった案件は除く）
    dueSoon: p.get("due") === "soon",
  };
}

export default function InquiriesView() {
  const { t, locale, repo } = useAdmin();
  // 選んでまとめて整理（削除・アーカイブ・元に戻す・完全に削除）。選択は行のキー（inq-… / req-… / stu-…）
  // 2026-12-01: 予約申請・生徒登録も選んで削除できる（これまで削除の方法が無かった）。削除は確認画面を 1 回だけ挟む
  const [selecting, setSelecting] = useState(false);
  const [delRows, setDelRows] = useState<Row[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => Promise<void> } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const sp = useSearchParams();
  const [f, setF] = useState(() => readQuery(sp?.toString() ?? ""));
  const lc = lessonAdminCopy(locale === "en" ? "en" : "ja");
  const data = useAdminData((repo) => repo.listInquiries(f.box), [f.box]);
  // レッスンの予約申請・生徒登録（読めなくても案件の一覧は出す）
  const les = useAdminData(
    (repo) =>
      Promise.all([repo.lessons.listRequests().catch(() => [] as (LessonRequest & { studentName: string | null })[]), repo.lessons.listStudents().catch(() => [] as Student[])]),
    [],
  );
  useScrollRestore(data.status === "ready");

  useEffect(() => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.kind !== "all") p.set("kind", f.kind);
    if (f.status !== "all") p.set("status", f.status);
    if (f.unread) p.set("unread", "1");
    if (f.unreplied) p.set("unreplied", "1");
    if (f.sort !== "turn") p.set("sort", f.sort);
    if (f.box !== "active") p.set("box", f.box);
    if (f.tests) p.set("tests", "1");
    if (f.todo) p.set("todo", f.todo);
    if (f.dueSoon) p.set("due", "soon");
    const qs = p.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [f]);

  const allRows = useMemo<Row[]>(() => {
    const out: Row[] = (data.data ?? []).map((i) => ({
      key: `inq-${i.id}`,
      href: adminRoutes.inquiry(i.id),
      kind: i.kind,
      name: i.requester.name,
      subject: i.subject,
      receiptNo: i.receiptNo,
      turn: turnOf(i),
      receivedAt: i.receivedAt,
      updatedAt: i.updatedAt,
      dueDate: i.dueDate,
      scheduledAt: i.scheduledAt,
      unread: i.readState === "unread",
      isTest: !!i.isTest,
      inquiry: i,
    }));
    if (f.box === "trash") return out;
    const [requests, students] = les.data ?? [[], []];
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
    // 承認待ちの生徒（生徒登録と一緒に希望日を送った人）の申請は、まずその生徒のページへ（2026-12-21 運営者の指示）
    const pendingStudent = new Set(students.filter((st) => st.status === "pending").map((st) => st.id));
    for (const r of requests) {
      // 申し直し・取り消しはアーカイブの箱に、それ以外は対応中に
      const closed = r.status === "closed" || r.status === "cancelled";
      if ((f.box === "archive") !== closed) continue;
      const last = r.candidates.length ? r.candidates[r.candidates.length - 1].day : null;
      out.push({
        key: `req-${r.id}`,
        href: r.studentId && pendingStudent.has(r.studentId) ? `/admin/students/detail/?id=${encodeURIComponent(r.studentId)}` : `/admin/lessons/detail/?id=${encodeURIComponent(r.id)}`,
        kind: "lesson_request",
        name: r.studentName ?? r.enteredName,
        // 確定後は確定の日時だけ（選ばなかった希望日は出さない）
        subject:
          r.booking && r.booking.status !== "cancelled"
            ? t.inquiries.confirmedAt(new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(r.booking.startsAt)))
            : `${r.status === "unmatched" ? `${t.inquiries.unmatched}・` : ""}${r.replaces ? `${t.inquiries.changeRequest}・` : ""}${t.inquiries.wishDays(r.candidates.length, r.candidates.map((c) => md(c.day)).join(", "))}`,
        receiptNo: r.requestNo,
        turn: requestTurn(r.status, last, today),
        receivedAt: r.createdAt,
        updatedAt: r.createdAt,
        unread: false,
        isTest: !!r.isTest,
        lessonId: r.id,
      });
    }
    for (const st of students) {
      // 承認待ちは対応中、見送りはアーカイブ。在籍中の生徒は「生徒」で見る
      if (f.box === "active" ? st.status !== "pending" : st.status !== "rejected") continue;
      out.push({
        key: `stu-${st.id}`,
        href: `/admin/students/detail/?id=${encodeURIComponent(st.id)}`,
        kind: "student",
        name: st.fullName,
        subject: `${t.inquiries.studentSignup}・${lc.instruments[st.instrument] ?? st.instrument}`,
        turn: st.status === "pending" ? "mine" : "done",
        receivedAt: st.createdAt,
        updatedAt: st.createdAt,
        unread: false,
        isTest: !!st.isTest,
        lessonId: st.id,
      });
    }
    return out;
  }, [data.data, les.data, f.box, t, lc, locale]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    // 状態・未読・未返信はフォームの案件だけが持つ。指定したらフォームの案件だけにする
    const inquiryOnly = f.status !== "all" || f.unread || f.unreplied || !!f.todo || f.dueSoon;
    const isDueSoon = (i: Inquiry) => {
      const n = daysUntil(i.dueDate);
      return n !== null && n <= 7 && !["completed", "cancelled", "delivered"].includes(i.caseStatus);
    };
    const list = allRows.filter(
      (r) =>
        (!q || `${r.name} ${r.subject} ${r.receiptNo ?? ""}`.toLowerCase().includes(q)) &&
        (f.kind === "all" || r.kind === f.kind) &&
        (!inquiryOnly || (!!r.inquiry && (f.status === "all" || r.inquiry.caseStatus === f.status) && (!f.unread || r.inquiry.readState === "unread") && (!f.unreplied || r.inquiry.replyState === "unreplied") && (!f.todo || matchesTodo(r.inquiry, f.todo)) && (!f.dueSoon || isDueSoon(r.inquiry)))) &&
        (f.tests || !r.isTest),
    );
    if (f.sort === "turn") return list.sort((a, b) => turnOrder[a.turn] - turnOrder[b.turn] || b.receivedAt.localeCompare(a.receivedAt));
    const key = (r: Row) => (f.sort === "dueDate" ? r.dueDate ?? "9999" : f.sort === "scheduledAt" ? r.scheduledAt ?? "9999" : f.sort === "updatedAt" ? r.updatedAt : r.receivedAt);
    return list.sort((a, b) => (f.sort === "receivedAt" || f.sort === "updatedAt" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [allRows, f]);

  // 種類ごとの「あなたの番」の件数（チップのバッジ。テストは「テストも表示」のときだけ数える）
  const mineByKind = useMemo(() => {
    const out: Record<string, number> = { all: 0 };
    if (f.box !== "active") return out;
    for (const r of allRows) {
      if (r.turn !== "mine" || (!f.tests && r.isTest)) continue;
      out.all++;
      out[r.kind] = (out[r.kind] ?? 0) + 1;
    }
    return out;
  }, [allRows, f.box, f.tests]);

  const kindLabel = (k: RowKind) => (k === "lesson_request" ? t.inquiries.lessonRequest : k === "student" ? t.inquiries.studentSignup : t.kinds[k]);

  const set = (patch: Partial<typeof f>) => setF((prev) => ({ ...prev, ...patch }));
  // 箱を変えたら選択を解除
  useEffect(() => {
    setSel(new Set());
    setSelecting(false);
  }, [f.box]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(id);
  }, [toast]);
  const toggle = (id: string) =>
    setSel((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // 選んだ行（キー）→ フォームの案件の ID
  const selectedRows = rows.filter((r) => sel.has(r.key));
  const selectedInquiryIds = selectedRows.flatMap((r) => (r.inquiry ? [r.inquiry.id] : []));

  // 削除（確認のあと）: 案件はゴミ箱へ（元に戻せる）、予約申請・生徒は削除（ソフトデリート）
  async function deleteRows(list: Row[]) {
    if (!repo) return;
    let failed = 0;
    for (const r of list) {
      try {
        if (r.inquiry) await repo.trashInquiry(r.inquiry.id, true);
        else if (r.kind === "lesson_request" && r.lessonId) await repo.lessons.deleteRequest(r.lessonId);
        else if (r.kind === "student" && r.lessonId) await repo.lessons.deleteStudent(r.lessonId);
      } catch {
        failed++;
      }
    }
    setSel(new Set());
    setSelecting(false);
    setDelRows(null);
    data.reload();
    les.reload();
    if (failed) throw new Error("failed");
    // 案件だけなら「元に戻す」（ゴミ箱から戻す）。予約申請・生徒は戻せないので確認画面で止めている
    const inquiryIds = list.flatMap((r) => (r.inquiry ? [r.inquiry.id] : []));
    setToast({
      msg: t.inquiries.deletedRows(list.length),
      undo:
        inquiryIds.length === list.length
          ? async () => {
              for (const id of inquiryIds) await repo.trashInquiry(id, false).catch(() => undefined);
              data.reload();
            }
          : undefined,
    });
  }
  // 削除の確認画面に出す、これからの確定レッスン（予約申請・生徒の分をまとめて）
  async function impactOf(list: Row[]) {
    if (!repo) return [];
    const parts = await Promise.all(
      list.map((r) => (r.kind === "lesson_request" && r.lessonId ? repo.lessons.deleteImpact("request", r.lessonId) : r.kind === "student" && r.lessonId ? repo.lessons.deleteImpact("student", r.lessonId) : Promise.resolve([]))),
    );
    return parts.flat().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }

  // ids を渡すと選択とは別に処理する（カードを払ったとき）
  async function bulk(action: "trash" | "archive" | "restore" | "delete", only?: string[]) {
    const ids = only ?? selectedInquiryIds;
    if (!repo || ids.length === 0) return;
    setBusy(true);
    let ok = 0;
    let kept = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        if (action === "trash") await repo.trashInquiry(id, true);
        else if (action === "archive") await repo.archiveInquiry(id, true);
        else if (action === "restore") await (f.box === "trash" ? repo.trashInquiry(id, false) : repo.archiveInquiry(id, false));
        else await repo.deleteInquiry(id);
        ok++;
      } catch (e) {
        if (action === "delete" && String((e as Error)?.message ?? e).includes("has_payments")) kept++;
        else failed++;
      }
    }
    setBusy(false);
    setSel(new Set());
    setSelecting(false);
    setConfirmDel(false);
    data.reload();
    const done = ids.slice(0, ok + kept + failed);
    const undoTrash = async () => {
      for (const id of done) await repo.trashInquiry(id, false).catch(() => undefined);
      data.reload();
    };
    const undoArchive = async () => {
      for (const id of done) await repo.archiveInquiry(id, false).catch(() => undefined);
      data.reload();
    };
    if (failed) setToast({ msg: t.inquiries.bulkFailed });
    else if (action === "trash") setToast({ msg: t.inquiries.movedToTrash(ok), undo: undoTrash });
    else if (action === "archive") setToast({ msg: t.inquiries.archivedN(ok), undo: undoArchive });
    else if (action === "restore" && f.box === "archive")
      setToast({
        msg: t.inquiries.unarchivedN(ok),
        undo: async () => {
          for (const id of done) await repo.archiveInquiry(id, true).catch(() => undefined);
          data.reload();
        },
      });
    else if (action === "restore") setToast({ msg: t.inquiries.restoredN(ok) });
    else setToast({ msg: t.inquiries.deletedN(ok, kept) });
  }

  // スマホのカードを払う操作。フォームの案件だけ（予約申請・生徒登録は開いて対応）。ゴミ箱の中では払えない（完全削除は確認を挟む）
  const swipeActions = (r: Row): { left?: SwipeAction; right?: SwipeAction } => {
    const id = r.inquiry?.id;
    // 予約申請・生徒登録: 左へ払うと削除の確認画面
    if (!id && r.lessonId && !busy && f.box !== "trash") return { left: { label: t.del.button, tone: "danger", run: () => setDelRows([r]) } };
    if (!id || busy || f.box === "trash") return {};
    const trash: SwipeAction = { label: t.inquiries.bulkTrash, tone: "danger", run: () => void bulk("trash", [id]) };
    if (f.box === "archive") return { left: trash, right: { label: t.inquiries.swipeUnarchive, tone: "navy", run: () => void bulk("restore", [id]) } };
    return { left: trash, right: { label: t.inquiries.bulkArchive, tone: "navy", run: () => void bulk("archive", [id]) } };
  };

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${on ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card text-ink hover:bg-subtle"}`;
  // バッジの色は「誰の番か」、文字は分かるときは状態名（入金待ち・入金済み など）。開かなくても支払いの段階が分かるように
  const statusWords: Partial<Record<string, string>> = {
    awaiting_payment: t.caseStatus.awaiting_payment,
    paid: t.caseStatus.paid,
    in_progress: t.caseStatus.in_progress,
    delivered: t.caseStatus.delivered,
    quoted: t.caseStatus.quoted,
    booked: t.caseStatus.booked,
  };
  const badgeText = (r: Row) => {
    const i = r.inquiry;
    // 未読・未返信は状態より先に「あなたの番」（返信が要る）
    if (!i || i.readState === "unread" || i.replyState === "unreplied" || r.turn === "done") return t.inquiries.turn[r.turn];
    return statusWords[i.caseStatus] ?? t.inquiries.turn[r.turn];
  };
  const turnBadge = (r: Row) => <Badge tone={turnTone[r.turn]}>{badgeText(r)}</Badge>;
  // 締切（納品期限）か予定日時。近いものを目立たせる
  const when = (i: Row) => {
    if (i.dueDate) {
      const d = daysUntil(i.dueDate);
      return <span className={d !== null && d <= 3 ? "font-semibold text-[#8a1c1c]" : ""}>{t.inquiries.due} {fmtDate(i.dueDate, locale)}</span>;
    }
    if (i.scheduledAt) return <span>{t.inquiries.scheduledAt} {fmtDate(i.scheduledAt, locale, true)}</span>;
    return null;
  };

  return (
    <>
      <PageTitle title={t.inquiries.title} />
      <div className="grid gap-3">
        {/* 箱: 対応中 / アーカイブ / ゴミ箱 */}
        <div role="group" aria-label={t.inquiries.boxLabel} className="flex gap-2">
          {boxes.map((b) => (
            <button key={b} type="button" aria-pressed={f.box === b} onClick={() => set({ box: b })} className={chip(f.box === b)}>
              {t.inquiries.boxes[b]}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="inq-q">
          {t.common.search}
        </label>
        <input id="inq-q" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t.inquiries.searchPlaceholder} className={`${inputClass} min-h-[44px] text-[16px]`} />
        {/* フォームの種類（横にスクロール） */}
        <div role="group" aria-label={t.inquiries.kindsLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button type="button" aria-pressed={f.kind === "all"} onClick={() => set({ kind: "all" })} className={`${chip(f.kind === "all")} gap-1.5`}>
            {t.common.all}
            <CountBadge n={mineByKind.all} />
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set({ kind: k })} className={`${chip(f.kind === k)} gap-1.5`}>
              {kindLabel(k)}
              <CountBadge n={mineByKind[k] ?? 0} />
            </button>
          ))}
        </div>
        {(f.todo || f.dueSoon) && (
          <p className="flex flex-wrap items-center gap-2 rounded-card border border-navy bg-subtle px-4 py-2 text-[14px] text-navy">
            <span className="font-semibold">{t.inquiries.todoFilter(f.todo ? t.todo[f.todo] : t.dashboard.dueSoon)}</span>
            <button type="button" onClick={() => set({ todo: null, dueSoon: false })} className="min-h-[36px] rounded-button border border-navy bg-card px-3 text-[13px]">
              {t.inquiries.clearTodo}
            </button>
          </p>
        )}
        {/* 細かい条件は閉じておく */}
        <details className="rounded-card border border-line bg-card px-4 py-2" open={f.status !== "all" || f.unread || f.unreplied || f.sort !== "turn" || f.tests}>
          <summary className="min-h-[36px] cursor-pointer py-1.5 text-[14px] font-semibold text-navy">{t.inquiries.moreFilters}</summary>
          <div className="grid gap-3 pb-2 pt-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] text-muted" htmlFor="inq-status">
                {t.inquiries.status}
              </label>
              <select id="inq-status" value={f.status} onChange={(e) => set({ status: e.target.value as CaseStatus | "all" })} className={`${inputClass} text-[16px]`}>
                <option value="all">{t.common.all}</option>
                {caseStatuses.map((st) => (
                  <option key={st} value={st}>
                    {t.caseStatus[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-muted" htmlFor="inq-sort">
                {t.common.sortBy}
              </label>
              <select id="inq-sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as Sort })} className={`${inputClass} text-[16px]`}>
                <option value="turn">{t.inquiries.turn.mine}</option>
                <option value="receivedAt">{t.inquiries.receivedAt}</option>
                <option value="updatedAt">{t.inquiries.updatedAt}</option>
                <option value="dueDate">{t.inquiries.dueDate}</option>
                <option value="scheduledAt">{t.inquiries.scheduledAt}</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] sm:col-span-2">
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.unread} onChange={(e) => set({ unread: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.onlyUnread}
              </label>
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.unreplied} onChange={(e) => set({ unreplied: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.onlyUnreplied}
              </label>
              <label className="flex min-h-[32px] items-center gap-2">
                <input type="checkbox" checked={f.tests} onChange={(e) => set({ tests: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t.inquiries.showTests}
              </label>
            </div>
          </div>
        </details>
        <div className="flex items-center justify-between text-[13px] text-muted">
          <span aria-live="polite">{selecting ? t.inquiries.selectedCount(sel.size) : t.inquiries.count(rows.length)}</span>
          <button type="button" aria-pressed={selecting} onClick={() => { setSelecting((v) => !v); setSel(new Set()); }} className="min-h-[40px] px-2 text-[14px] font-semibold text-navy">
            {selecting ? t.inquiries.selectDone : t.inquiries.select}
          </button>
        </div>
        {selecting && <p className="text-[12px] text-muted">{t.inquiries.selectHint}</p>}
        {f.box === "trash" && <p className="rounded-control border border-line bg-subtle px-4 py-3 text-[13px] leading-relaxed">{t.inquiries.trashNote}</p>}
      </div>

      <div className="mt-3">
        <LoadState status={data.status === "loading" && !data.data ? "loading" : data.status} empty={rows.length === 0} onRetry={data.reload}>
          {/* PC: 表（氏名と要件を先頭に） */}
          <div className={`hidden rounded-card border border-line bg-card p-4 ${selecting ? "" : "md:block"}`}>
            <Table
              caption={t.inquiries.title}
              head={
                <tr>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.requester}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.subject}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.status}</th>
                  <th className="py-2 pr-3 font-semibold">{t.inquiries.receivedAt}</th>
                  <th className="py-2 font-semibold">
                    {t.inquiries.due}／{t.inquiries.scheduledAt}
                  </th>
                </tr>
              }
            >
              {rows.map((i) => (
                <tr key={i.key} className="border-t border-line align-top hover:bg-subtle">
                  <td className="py-3 pr-3">
                    <Link href={i.href} className={`text-[15px] text-navy underline-offset-2 hover:underline ${i.unread ? "font-bold" : "font-semibold"}`}>
                      {i.name}
                    </Link>
                    <span className="block font-mono text-[11px] text-muted">{i.receiptNo ?? ""}</span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block text-[12px] text-muted">
                      {kindLabel(i.kind)}
                      {i.isTest && ` ・${t.inquiries.test}`}
                      {i.inquiry?.questionsAnswered && ` ・${t.web.questions.listMark}`}
                    </span>
                    {i.subject}
                  </td>
                  <td className="py-3 pr-3">{turnBadge(i)}</td>
                  <td className="whitespace-nowrap py-3 pr-3">{fmtDate(i.receivedAt, locale, true)}</td>
                  <td className="whitespace-nowrap py-3">{when(i) ?? "—"}</td>
                </tr>
              ))}
            </Table>
          </div>

          {/* スマホ: カード。1 行目に氏名（大）、2 行目に要件、3 行目に受付日・締切 */}
          {/* grid-cols-1（minmax(0,1fr)）で、長い名前があっても 320px の画面からはみ出さない（2026-12-13） */}
          <ul className={`grid grid-cols-1 gap-2 ${selecting ? "" : "md:hidden"}`}>
            {rows.map((i) => (
              <li key={i.key}>
                {selecting ? (
                  // 選択中: カードを押すと選ぶ（開かない）。予約申請・生徒登録も選べる（削除）
                  <button
                    type="button"
                    aria-pressed={sel.has(i.key)}
                    onClick={() => toggle(i.key)}
                    className={`flex w-full items-start gap-3 rounded-card border bg-card px-4 py-3 text-left ${sel.has(i.key) ? "border-navy ring-2 ring-navy" : "border-line"}`}
                  >
                    <span aria-hidden="true" className={`mt-1 grid h-6 w-6 flex-none place-items-center rounded-full border-2 ${sel.has(i.key) ? "border-navy bg-navy text-white" : "border-line"}`}>
                      {sel.has(i.key) ? "✓" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] font-semibold">{i.name}</span>
                      <span className="mt-0.5 block truncate text-[14px] text-muted">
                        {kindLabel(i.kind)}・{i.subject}
                      </span>
                    </span>
                  </button>
                ) : (
                <SwipeRow {...swipeActions(i)}>
                <Link href={i.href} draggable={false} className="block rounded-card border border-line bg-card px-4 py-3 active:bg-subtle">
                  <div className="flex items-start justify-between gap-3">
                    <p className={`min-w-0 truncate text-[17px] text-ink ${i.unread ? "font-bold" : "font-semibold"}`}>
                      {i.unread && <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 -translate-y-0.5 rounded-full bg-navy" />}
                      {i.name}
                      {i.unread && <span className="sr-only">（{t.readState.unread}）</span>}
                    </p>
                    <span className="flex-none">{turnBadge(i)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[15px] leading-snug">
                    <span className="text-muted">{kindLabel(i.kind)}・</span>
                    {i.subject}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] text-muted">
                    <span>{fmtDate(i.receivedAt, locale, true)}</span>
                    {when(i)}
                    {i.isTest && <span className="font-semibold">【{t.inquiries.test}】</span>}
                    {i.inquiry?.questionsAnswered && <span>{t.web.questions.listMark}</span>}
                  </p>
                </Link>
                </SwipeRow>
                )}
              </li>
            ))}
          </ul>
        </LoadState>
      </div>

      {/* 選択中の操作（画面の下端に固定。ホーム画面から開いたときは下のアドレスバーの上） */}
      {selecting && (
        <div className="sticky bottom-[var(--admin-bottom)] z-30 -mx-4 mt-3 flex flex-wrap items-center gap-2 border-t border-line bg-card/95 px-4 py-3 backdrop-blur lg:bottom-[calc(0.75rem+var(--admin-bottom))] lg:mx-0 lg:rounded-card lg:border">
          {f.box === "trash" ? (
            <>
              <button type="button" disabled={busy || sel.size === 0} onClick={() => bulk("restore")} className={buttonSecondary}>
                {t.inquiries.bulkRestore}
              </button>
              <button type="button" disabled={busy || sel.size === 0} onClick={() => setConfirmDel(true)} className={`${buttonDanger} disabled:opacity-50`}>
                {t.inquiries.bulkDelete}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy || sel.size === 0} onClick={() => setDelRows(selectedRows)} className={`${buttonDanger} disabled:opacity-50`}>
                {t.del.button}
              </button>
              {f.box === "active" ? (
                <button type="button" disabled={busy || selectedInquiryIds.length === 0} onClick={() => bulk("archive")} className={`${buttonSecondary} disabled:opacity-50`}>
                  {t.inquiries.bulkArchive}
                </button>
              ) : (
                <button type="button" disabled={busy || selectedInquiryIds.length === 0} onClick={() => bulk("restore")} className={`${buttonSecondary} disabled:opacity-50`}>
                  {t.inquiries.bulkRestore}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* 結果の表示（元に戻せる操作は「元に戻す」つき） */}
      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-[calc(1rem+var(--admin-bottom))] z-50 mx-auto flex max-w-[520px] items-center gap-3 rounded-card bg-ink px-4 py-3 text-[14px] text-white shadow-lg lg:bottom-[calc(1.5rem+var(--admin-bottom))]">
          <span className="min-w-0 flex-1">{toast.msg}</span>
          {toast.undo && (
            <button
              type="button"
              className="min-h-[36px] font-semibold underline"
              onClick={async () => {
                const u = toast.undo;
                setToast(null);
                await u?.();
              }}
            >
              {t.inquiries.undo}
            </button>
          )}
        </div>
      )}

      {/* 削除の確認（氏名・案件名と、取り消されるこれからの確定レッスン） */}
      <DeleteDialog
        open={!!delRows}
        names={(delRows ?? []).map((r) => `${r.name}（${kindLabel(r.kind)}${r.receiptNo ? `・${r.receiptNo}` : ""}）`)}
        loadImpact={() => impactOf(delRows ?? [])}
        showKept={(delRows ?? []).some((r) => !r.inquiry)}
        onClose={() => setDelRows(null)}
        onConfirm={() => deleteRows(delRows ?? [])}
      />
      <Modal open={confirmDel} title={t.inquiries.bulkDelete} onClose={() => setConfirmDel(false)}>
        <p className="text-[14px]">{t.inquiries.bulkDeleteConfirm(selectedInquiryIds.length)}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonSecondary} onClick={() => setConfirmDel(false)}>
            {t.common.cancel}
          </button>
          <button type="button" disabled={busy} className={buttonDanger} onClick={() => bulk("delete")}>
            {t.inquiries.bulkDelete}
          </button>
        </div>
      </Modal>
    </>
  );
}
