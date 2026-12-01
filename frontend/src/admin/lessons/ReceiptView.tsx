"use client";

// 領収書の印刷画面（2026-12-01）。「印刷・PDF に保存」で PDF にし、メールに添付して送る（生徒側には公開しない）。
// 載せる項目: 宛名・金額（税込）・但し書き・発行日・番号・発行者（屋号・氏名・住所。発行時点の登録内容）。
// 印刷のときは管理画面の枠（上のバー・メニュー）とボタンを隠す（AdminShell の print:hidden）
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { adminRoutes, BackButton, buttonDanger, buttonPrimary, buttonSecondary, LoadState } from "../ui";
import { lessonAdminCopy } from "./copy";

export default function ReceiptView() {
  const id = useSearchParams()?.get("id") ?? "";
  const { locale, repo } = useAdmin();
  const ja = locale !== "en";
  const t = lessonAdminCopy(locale).receipt;
  const data = useAdminData((r) => r.lessons.getReceipt(id), [id]);
  const r = data.data;
  const [busy, setBusy] = useState(false);
  const date = (d: string) => new Intl.DateTimeFormat(ja ? "ja-JP" : "en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(`${d}T00:00:00`));
  const mailto = r ? `mailto:${encodeURIComponent(r.studentEmail)}?subject=${encodeURIComponent(t.mailSubject(r.receiptNo))}&body=${encodeURIComponent(t.mailBody(r.studentName, r.receiptNo))}` : "";

  return (
    <div className="grid gap-4">
      <div className="print:hidden">
        <BackButton fallback={r ? `${adminRoutes.students}detail/?id=${encodeURIComponent(r.studentId)}` : adminRoutes.students} label={t.backToStudent} />
      </div>
      <LoadState status={data.status} onRetry={data.reload}>
        {r && (
          <>
            <div className="grid gap-2 print:hidden">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => window.print()} className={`${buttonPrimary} min-h-[44px]`}>
                  {t.print}
                </button>
                {r.studentEmail && (
                  <a href={mailto} className={`${buttonSecondary} min-h-[44px]`}>
                    {t.mail}
                  </a>
                )}
              </div>
              <p className="text-[12px] text-muted">{t.printHelp}</p>
            </div>

            {/* 領収書本体（A5 ほどの大きさ。印刷では余白なしで中央に） */}
            <article aria-label={t.title} className="relative mx-auto w-full max-w-[640px] overflow-hidden rounded-card border border-line bg-white p-6 text-ink sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
              {r.voidedAt && (
                <p aria-hidden="true" className="pointer-events-none absolute inset-0 grid -rotate-12 place-items-center text-[72px] font-bold tracking-[0.3em] text-[#dc3c3d]/25">
                  {t.voided}
                </p>
              )}
              <div className="flex items-start justify-between gap-4">
                <h1 className="font-brand text-[28px] tracking-[0.2em]">{t.heading}</h1>
                <p className="text-right text-[12px] leading-relaxed">
                  {t.no} <span className="font-mono">{r.receiptNo}</span>
                  <br />
                  {date(r.issuedOn)}
                </p>
              </div>
              <p className="mt-8 border-b border-ink pb-1 text-[20px]">{r.payerName}</p>
              <p className="mt-8 rounded-control bg-paper px-4 py-4 text-center text-[30px] font-bold tabular-nums print:bg-white print:ring-1 print:ring-ink">
                ¥{r.amount.toLocaleString("ja-JP")}-<span className="ml-1 text-[14px] font-normal">{t.taxIncluded}</span>
              </p>
              <p className="mt-4 text-[15px]">
                {t.descLabel}　{r.description}
              </p>
              <p className="mt-2 text-[14px]">{t.received}</p>
              {(r.paidOn || r.paidMethod) && (
                <p className="mt-2 text-[13px] text-muted">
                  {[r.paidOn ? date(r.paidOn) : null, r.paidMethod ? t.methods[r.paidMethod] : null].filter(Boolean).join("・")}
                </p>
              )}
              <div className="mt-10 grid justify-end text-right text-[14px] leading-relaxed">
                <p className="font-brand text-[18px] tracking-[0.12em]">{r.issuer.name}</p>
                <p>{r.issuer.owner}</p>
                <p className="whitespace-pre-wrap">{r.issuer.address}</p>
                {r.issuer.contact && <p className="text-[12px]">{r.issuer.contact}</p>}
              </div>
            </article>

            {!r.voidedAt && (
              <div className="print:hidden">
                <button
                  type="button"
                  disabled={busy}
                  className={buttonDanger}
                  onClick={async () => {
                    if (!repo || !window.confirm(t.voidConfirm)) return;
                    const reason = window.prompt(t.voidReason) ?? "";
                    setBusy(true);
                    try {
                      await repo.lessons.voidReceipt(r.id, reason);
                      data.reload();
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t.void}
                </button>
              </div>
            )}
            <div className="print:hidden">
              <Link href={`${adminRoutes.students}detail/?id=${encodeURIComponent(r.studentId)}`} className="text-[13px] text-navy underline">
                {t.backToStudent}
              </Link>
            </div>
          </>
        )}
      </LoadState>
    </div>
  );
}
