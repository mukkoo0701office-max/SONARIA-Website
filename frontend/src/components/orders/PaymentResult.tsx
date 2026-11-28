"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/data/dictionaries/types";

// 支払い後の表示（URL の status=success / cancel と受付番号）。ここでは入金済みにしない
export default function PaymentResult({ t, homeHref }: { t: Dictionary["paymentResult"]; homeHref: string }) {
  const [state, setState] = useState<{ status: "success" | "cancel" | null; receipt: string | null }>({ status: null, receipt: null });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // Stripe.js の本人認証（3D セキュア）で移動してきた場合は redirect_status が付く
    const rs = q.get("redirect_status");
    const s = q.get("status") ?? (rs === "succeeded" || rs === "processing" ? "success" : rs ? "cancel" : null);
    const r = q.get("r");
    setState({ status: s === "success" ? "success" : s === "cancel" ? "cancel" : null, receipt: r && /^SN-\d{6}-[A-Z0-9]{5}$/.test(r) ? r : null });
  }, []);
  const ok = state.status === "success";
  return (
    <div className="rounded-card border border-line bg-card p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-navy">{ok ? t.successTitle : state.status === "cancel" ? t.cancelTitle : t.pageTitle}</h1>
      <p className="mt-3 text-[15px] leading-relaxed">{ok ? t.successBody : state.status === "cancel" ? t.cancelBody : t.unknownBody}</p>
      {state.receipt && (
        <p className="mt-3 text-[14px]">
          {t.receipt}: <span className="font-bold tabular-nums">{state.receipt}</span>
        </p>
      )}
      <Link href={homeHref} className="mt-6 inline-flex min-h-11 items-center rounded-button border border-navy px-4 text-[14px] font-semibold text-navy hover:bg-subtle">
        {t.back}
      </Link>
    </div>
  );
}
