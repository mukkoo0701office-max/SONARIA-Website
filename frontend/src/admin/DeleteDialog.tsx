"use client";

// 削除の確認（生徒・講師・予約申請・案件で共通。2026-12-01 運営者の指示）。
// 削除ボタン →「本当に削除しますか？」（対象の氏名・案件名を表示）→「削除する」→ 完了。管理番号の入力やパスワードの再入力はしない。
// これからの確定レッスンがあれば、それも取り消されること（生徒へのお知らせは送らないこと）を表示して、意図しない取り消しを防ぐ
import { useEffect, useState } from "react";
import { useAdmin } from "./AdminContext";
import type { DeleteImpact } from "./lessons/types";
import { buttonDanger, buttonSecondary, Modal } from "./ui";

export default function DeleteDialog({
  open,
  names,
  loadImpact,
  showKept = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  /** 対象の氏名・案件名（まとめて削除するときは複数） */
  names: string[];
  /** これからの確定レッスン（予約申請・生徒のとき） */
  loadImpact?: () => Promise<DeleteImpact>;
  /** 会計・領収書の記録が残ることを添えるか */
  showKept?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const { t, locale } = useAdmin();
  const [impact, setImpact] = useState<DeleteImpact>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setImpact([]);
    loadImpact?.().then(setImpact, () => setImpact([]));
    // loadImpact は開いたときに 1 回だけ読む
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const fmt = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  async function run() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch {
      setError(t.del.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={t.del.title} onClose={() => !busy && onClose()}>
      <div className="grid gap-3">
        <p className="text-[16px] font-bold">{t.del.question}</p>
        <ul className="grid gap-1 rounded-control border border-line bg-subtle px-3 py-2 text-[15px] font-semibold">
          {names.map((n, i) => (
            <li key={`${n}-${i}`} className="break-words">
              {n}
            </li>
          ))}
        </ul>
        {impact.length > 0 && (
          <div role="note" className="rounded-control border border-[#e8c26a] bg-[#fff7e6] px-3 py-2 text-[14px]">
            <p className="font-semibold">{t.del.upcoming}</p>
            <ul className="mt-1 grid gap-0.5 tabular-nums">
              {impact.map((b) => (
                <li key={b.startsAt}>・{fmt(b.startsAt)}</li>
              ))}
            </ul>
          </div>
        )}
        {showKept && <p className="text-[13px] text-muted">{t.del.kept}</p>}
        {error && (
          <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[14px] font-semibold">
            {error}
          </p>
        )}
        <div className="mt-1 grid grid-cols-2 gap-2">
          <button type="button" className={buttonSecondary} onClick={onClose} disabled={busy}>
            {t.common.cancel}
          </button>
          <button type="button" className={buttonDanger} onClick={run} disabled={busy}>
            {busy ? t.del.deleting : t.del.confirm}
          </button>
        </div>
      </div>
    </Modal>
  );
}
