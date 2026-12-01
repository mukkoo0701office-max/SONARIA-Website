"use client";

// 生徒へのメールを、管理人がメールアプリで送る（送信元の独自ドメインが用意できるまで。運営者の決定 2026-12-01）
// 文面はサーバーが作って記録済み。ここでは宛先・件名・本文を入れたメールアプリを開き、送ったら記録する
import { useState } from "react";
import { mailtoLink } from "../replies/engine";
import { buttonPrimary, buttonSecondary } from "../ui";
import type { MailRecord } from "./types";

export default function ManualMail({ mail, labels, onMarked }: { mail: Pick<MailRecord, "id" | "toEmail" | "subject" | "body">; labels: { open: string; mark: string; note: string }; onMarked: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-2 rounded-control border border-navy bg-subtle p-3">
      <p className="text-[13px]">{labels.note}</p>
      <p className="text-[13px] font-semibold">{mail.subject}</p>
      <p className="break-all text-[12px] text-muted">{mail.toEmail}</p>
      <div className="flex flex-wrap gap-2">
        <a href={mailtoLink(mail.toEmail, mail.subject, mail.body)} className={`${buttonPrimary} min-h-[44px]`}>
          {labels.open}
        </a>
        <button
          type="button"
          disabled={busy}
          className={`${buttonSecondary} min-h-[44px]`}
          onClick={async () => {
            setBusy(true);
            try {
              await onMarked();
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.mark}
        </button>
      </div>
    </div>
  );
}
