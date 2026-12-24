"use client";

// 返事待ちの日程変更の提案（2026-12-24）: 送った候補を第1候補から出し、「候補を出し直す」「提案を取り下げる」を置く。
// 確定したレッスンの変更シートと、申請の画面で使う
import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { buttonDanger, buttonSecondary } from "../ui";
import { lessonAdminCopy } from "./copy";
import type { LessonOffer } from "./types";

const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

export default function OfferStatus({ requestId, offer, onAgain, onWithdrawn }: { requestId: string; offer: LessonOffer; onAgain?: () => void; onWithdrawn: () => void }) {
  const { locale, repo } = useAdmin();
  const c = lessonAdminCopy(locale);
  const t = c.offer;
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const loc = locale === "en" ? "en-US" : "ja-JP";
  const day = (iso: string) => new Intl.DateTimeFormat(loc, { timeZone: "Asia/Tokyo", month: "long", day: "numeric", weekday: "short" }).format(new Date(iso));

  async function withdraw() {
    setBusy(true);
    setError("");
    try {
      await repo!.lessons.withdrawOffer(requestId);
      onWithdrawn();
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(c.request.errors[Object.keys(c.request.errors).find((x) => m.includes(x)) ?? "generic"]);
      setBusy(false);
    }
  }

  return (
    <section aria-label={t.openTitle} className="grid gap-2 rounded-control border border-navy bg-subtle p-3">
      <p className="text-[15px] font-bold">{t.openTitle}</p>
      <ol className="grid gap-1 text-[15px] tabular-nums">
        {offer.options.map((o) => (
          <li key={o.rank} className="flex flex-wrap gap-x-2">
            <span className="font-semibold">{t.rank(o.rank)}</span>
            <span>{day(o.startsAt)} {hm(o.startsAt)}〜{hm(o.endsAt)}</span>
          </li>
        ))}
      </ol>
      {offer.message && <p className="whitespace-pre-wrap text-[13px]">{offer.message}</p>}
      <p className="text-[12px] text-muted">{t.sentAt(day(offer.createdAt))}</p>
      <p className="text-[13px] leading-relaxed text-muted">{t.openHelp}</p>
      {error && <p role="alert" className="text-[13px] text-[#8a1c1c]">{error}</p>}
      {ask ? (
        <div role="group" aria-label={t.withdraw} className="grid gap-2 border-t border-line pt-2">
          <p className="text-[13px] leading-relaxed">{t.withdrawAsk}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={`${buttonSecondary} min-h-[44px]`} onClick={() => setAsk(false)}>{c.manage.back}</button>
            <button type="button" disabled={busy} className={`${buttonDanger} min-h-[44px]`} onClick={withdraw}>{busy ? c.request.sending : t.withdrawDo}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {onAgain && <button type="button" className={`${buttonSecondary} min-h-[44px]`} onClick={onAgain}>{t.again}</button>}
          <button type="button" className={`${buttonSecondary} min-h-[44px]`} onClick={() => setAsk(true)}>{t.withdraw}</button>
        </div>
      )}
    </section>
  );
}
