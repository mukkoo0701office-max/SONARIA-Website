"use client";

// 広告枠（Web・AI 顧問のオプション）の決済画面からの戻り先。表示だけで、支払いの判定はしない（判定は Webhook）
// 設計: docs/payments/ADVISORY_DESIGN.md「4. 広告枠」
import { useEffect, useState } from "react";
import { advisoryAdReturnCopy as t } from "@/data/advisory";

export default function AdPaymentReturn() {
  const [state, setState] = useState<{ status: "success" | "cancel"; ref: string | null } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("status");
    const r = q.get("r");
    if (s === "success" || s === "cancel") setState({ status: s, ref: r && /^AD-\d{6}-[0-9A-F]{4}$/.test(r) ? r : null });
  }, []);
  if (!state) return null;
  return (
    <div role="status" className="rounded-card border border-line bg-card p-5 text-[15px]">
      <p className="font-bold">{state.status === "success" ? t.success : t.cancel}</p>
      {state.ref && (
        <p className="mt-2 text-[14px] text-muted">
          {t.ref}: <span className="font-mono text-ink">{state.ref}</span>
        </p>
      )}
    </div>
  );
}
