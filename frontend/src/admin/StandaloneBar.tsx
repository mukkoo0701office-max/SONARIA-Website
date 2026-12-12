"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdmin } from "./AdminContext";

// ホーム画面に追加した管理画面（admin.webmanifest の display: standalone）は、Safari のアドレスバー・戻る・更新が無い。
// その画面のときだけ、ヘッダーの下に「戻る」「アドレス」「更新する」を出す（2026-12-12 運営者の指示）。
// 通常のブラウザで開いたときはブラウザの操作があるので出さない。
function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  // iOS の Safari は navigator.standalone、それ以外は display-mode で判定する
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches;
}

export default function StandaloneBar() {
  const { t } = useAdmin();
  const pathname = usePathname();
  const search = useSearchParams();
  const [standalone, setStandalone] = useState(false);
  const [address, setAddress] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setStandalone(isStandalone());
    const mq = window.matchMedia("(display-mode: standalone)");
    const onChange = () => setStandalone(isStandalone());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // ページを移るたびにアドレスを読み直す（ハッシュも含めて今の場所をそのまま見せる）
  useEffect(() => {
    setAddress(window.location.href);
    setCopied(false);
  }, [pathname, search]);

  if (!standalone) return null;

  const shown = address.replace(/^https?:\/\//, "");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // コピーできない環境（権限なし）では何もしない。アドレスは画面に出ている
    }
  };

  return (
    <div role="toolbar" aria-label={t.standalone.label} className="mx-auto flex max-w-[1400px] items-center gap-2 border-t border-line px-3 py-2 sm:px-4">
      <button
        type="button"
        onClick={() => window.history.back()}
        className="flex-none whitespace-nowrap rounded-control border border-line px-2.5 py-1.5 text-[13px] hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        <span aria-hidden="true">‹ </span>
        {t.standalone.back}
      </button>
      <button
        type="button"
        onClick={copy}
        title={t.standalone.address}
        aria-label={t.standalone.address}
        className="min-w-0 flex-1 truncate rounded-control bg-subtle px-2.5 py-1.5 text-left text-[12px] text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        {copied ? t.standalone.copied : shown}
      </button>
      <span role="status" className="sr-only">
        {copied ? t.standalone.copied : ""}
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="flex-none whitespace-nowrap rounded-control border border-navy px-2.5 py-1.5 text-[13px] text-navy hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        {t.standalone.reload}
      </button>
    </div>
  );
}
