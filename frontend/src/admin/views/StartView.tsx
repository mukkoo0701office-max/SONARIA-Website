"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAdmin } from "../AdminContext";
import { labApps, startCopy } from "../labEntry";
import { adminRoutes, buttonPrimary } from "../ui";

// ログイン後の入口。管理画面へ進むか、試作品（別サイト）を開くかを選ぶ。
// デモ閲覧（確認用ビルドの見本データ）のときは、試作品を見せずに管理画面へそのまま進む
export default function StartView() {
  const { locale, setLocale, t, session, ready } = useAdmin();
  const router = useRouter();
  const c = startCopy[locale];

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace(adminRoutes.login);
    else if (session.kind === "demo") router.replace(adminRoutes.dashboard);
  }, [ready, session, router]);

  if (!ready || !session || session.kind === "demo") {
    return <div className="min-h-dvh bg-paper" aria-busy="true" />;
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-[520px]">
        <div className="mb-4 flex justify-end">
          <button type="button" onClick={() => setLocale(locale === "ja" ? "en" : "ja")} className="rounded-control border border-line bg-card px-3 py-1.5 text-[13px]">
            {t.langSwitch}
          </button>
        </div>
        {/* 仮: ロゴの原本が来るまでテキストのロゴ（CLAUDE.md） */}
        <p className="text-center font-brand text-2xl tracking-[0.14em] text-navy">STRAURA</p>
        <h1 className="mt-4 text-center text-lg font-bold">{c.title}</h1>
        <p className="mt-1 text-center text-[13px] leading-relaxed text-muted">{c.lead}</p>

        <div className="mt-6 grid gap-4">
          <section className="rounded-card border border-line bg-card p-5" aria-labelledby="start-admin">
            <h2 id="start-admin" className="text-[16px] font-bold">
              {c.adminTitle}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{c.adminNote}</p>
            <Link href={adminRoutes.dashboard} className={`${buttonPrimary} mt-4 block w-full py-3 text-center`}>
              {c.adminButton}
            </Link>
          </section>

          <section className="rounded-card border border-line bg-card p-5" aria-labelledby="start-lab">
            <h2 id="start-lab" className="text-[16px] font-bold">
              {c.labTitle}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{c.labNote}</p>
            <ul className="mt-4 grid gap-2">
              {labApps.map((app) => (
                <li key={app.id}>
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-control border border-navy bg-card px-4 py-3 text-navy hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
                  >
                    <span className="block text-[14px] font-semibold">
                      {app.name[locale]}
                      <span className="sr-only">{c.newTab}</span>
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">{app.note[locale]}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
