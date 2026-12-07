"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Dictionary } from "@/data/dictionaries/types";
import type { Locale } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import { withBasePath } from "@/lib/paths";
import { decodeList, encodeList, loadList, NAME_MAX, saveList, type ListIndex, type ShareList } from "@/lib/shareList";

type Copy = Dictionary["shareList"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

// 楽譜リストの画面。
// - URL に ?i= があれば「共有されたリスト」（読むだけ。各パートの PDF・作品ページ・メトロノームへ）
// - なければ「自分のリスト」（端末に保存。担当の名前・テンポ・基準ピッチを付けてリンクを作る）
// 作品名や PDF の URL は、開いたときに索引（/data/{言語}/list-index.json）を読んで ID から引く
export default function ShareListView({ copy, locale, links }: { copy: Copy; locale: Locale; links: { scores: string; tuner: string } }) {
  const [shared, setShared] = useState<ShareList | null>(null);
  const [mine, setMine] = useState<ShareList>({ items: [] });
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState<ListIndex | null>(null);
  const [indexError, setIndexError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setShared(decodeList(window.location.search));
    setMine(loadList());
    setCanShare(typeof navigator.share === "function");
    setReady(true);
    fetch(withBasePath(`/data/${locale}/list-index.json`))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setIndex)
      .catch(() => setIndexError(true));
  }, [locale]);

  function update(next: ShareList) {
    setMine(next);
    saveList(next);
  }

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || mine.items.length === 0) return "";
    const u = new URL(window.location.href);
    u.search = encodeList(mine);
    u.hash = "";
    return u.toString();
  }, [mine]);

  const trackShare = (method: string) => trackEvent("share", { method, content_type: "score_list", items: mine.items.length });

  async function copyLink() {
    trackShare("copy");
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(copy.copy, shareUrl);
    }
  }

  function editShared() {
    if (!shared) return;
    update(shared);
    setShared(null);
    window.history.replaceState(null, "", window.location.pathname);
  }

  if (!ready) return <p className="text-sm text-muted">{copy.loading}</p>;

  const list = shared ?? mine;
  const metronomeHref = list.bpm ? `${links.tuner}?bpm=${list.bpm}${list.ref ? `&ref=${list.ref}` : ""}` : null;
  const btn =
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{shared ? copy.sharedTitle : copy.pageTitle}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{shared ? copy.sharedLead : copy.lead}</p>

      {indexError && (
        <p role="alert" className="mt-6 rounded-card border border-error bg-error-bg p-4 text-sm text-error">
          {copy.loadError}
        </p>
      )}

      {/* 共有されたリストの設定（テンポ・基準ピッチ） */}
      {shared && (list.bpm || list.ref) && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-card p-4 text-sm">
          {list.ref && <span className="font-semibold text-navy">{fill(copy.reference, { ref: list.ref })}</span>}
          {metronomeHref && (
            <Link href={metronomeHref} className={`${btn} border-navy bg-navy text-white hover:brightness-95`}>
              {fill(copy.openMetronome, { bpm: list.bpm! })}
            </Link>
          )}
        </div>
      )}

      {list.items.length === 0 ? (
        <div className="mt-8 rounded-card border border-line bg-card p-6 text-center">
          <p className="text-sm text-muted">{copy.empty}</p>
          <Link href={links.scores} className={`${btn} mt-4 border-navy bg-navy text-white hover:brightness-95`}>
            {copy.findScores}
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-6 text-xs font-semibold text-muted">{fill(copy.count, { n: list.items.length })}</p>
          <ul className="mt-2 grid gap-2.5">
            {list.items.map((it, i) => {
              const w = index?.[it.w];
              const asset = w?.e[it.e]?.a[it.a];
              const url = asset ? (asset[1].startsWith("/") ? withBasePath(asset[1]) : asset[1]) : null;
              return (
                <li key={`${it.w}~${it.e}~${it.a}~${i}`} className="rounded-card border border-line bg-card p-4">
                  {index && !asset ? (
                    <p className="text-sm text-muted">{copy.missing}</p>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        {shared && it.who && <p className="text-xs font-bold text-navy">{it.who}</p>}
                        <p className="text-sm font-bold text-ink">{asset ? asset[0] : "…"}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {w ? (
                            <Link href={w.u} className="underline underline-offset-2 hover:no-underline">
                              {w.c} {w.t}
                            </Link>
                          ) : (
                            it.w
                          )}
                          {asset && <> ・ {fill(copy.pages, { n: asset[2] })}</>}
                        </p>
                      </div>
                      {shared && url && (
                        <a href={url} download className={`${btn} border-navy bg-navy text-white hover:brightness-95`}>
                          {copy.download}
                        </a>
                      )}
                    </div>
                  )}
                  {!shared && (
                    // 担当の名前と削除。ダウンロードは作品ページで行う
                    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                      <label className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-muted">{copy.whoLabel}</span>
                        <input
                          type="text"
                          maxLength={NAME_MAX}
                          value={it.who ?? ""}
                          placeholder={copy.whoPlaceholder}
                          onChange={(e) => update({ ...mine, items: mine.items.map((x, j) => (j === i ? { ...x, who: e.target.value } : x)) })}
                          className="mt-1 w-full rounded-control border border-muted bg-card px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => update({ ...mine, items: mine.items.filter((_, j) => j !== i) })}
                        className={`${btn} border-line bg-card text-muted hover:border-navy hover:text-navy`}
                      >
                        {copy.remove}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {shared && (
        <button type="button" onClick={editShared} className={`${btn} mt-6 border-navy bg-card text-navy hover:bg-subtle`}>
          {copy.editCopy}
        </button>
      )}

      {/* 自分のリスト: テンポ・基準ピッチとリンクの送信 */}
      {!shared && mine.items.length > 0 && (
        <section aria-labelledby="list-send" className="mt-8 rounded-card border border-line bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="block text-xs font-semibold text-muted">{copy.tempoLabel}</span>
              <input
                type="number"
                inputMode="numeric"
                min={30}
                max={300}
                value={mine.bpm ?? ""}
                placeholder="BPM"
                onChange={(e) => update({ ...mine, bpm: e.target.value ? Number(e.target.value) : undefined })}
                className="mt-1 w-full rounded-control border border-muted bg-card px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy"
              />
            </label>
            <label>
              <span className="block text-xs font-semibold text-muted">{copy.referenceLabel}</span>
              <select
                value={mine.ref ?? ""}
                onChange={(e) => update({ ...mine, ref: e.target.value ? (Number(e.target.value) as 440 | 442) : undefined })}
                className="mt-1 w-full rounded-control border border-muted bg-card px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy"
              >
                <option value="">{copy.none}</option>
                <option value="440">A = 440 Hz</option>
                <option value="442">A = 442 Hz</option>
              </select>
            </label>
          </div>

          <h2 id="list-send" className="mt-6 text-sm font-bold text-navy">
            {copy.linkHeading}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {canShare && (
              <button type="button" onClick={() => {
                  trackShare("native");
                  navigator.share({ title: copy.pageTitle, url: shareUrl }).catch(() => {});
                }} className={`${btn} border-navy bg-navy text-white hover:brightness-95`}>
                {copy.native}
              </button>
            )}
            <button type="button" onClick={copyLink} className={`${btn} border-navy bg-card text-navy hover:bg-subtle`}>
              <span aria-live="polite">{copied ? copy.copied : copy.copy}</span>
            </button>
            <a
              href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackShare("line")}
              className={`${btn} border-navy bg-card text-navy hover:bg-subtle`}
            >
              {copy.line}
            </a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">{copy.privacy}</p>

          <button
            type="button"
            onClick={() => update({ items: [] })}
            className="mt-5 text-xs font-semibold text-muted underline underline-offset-2 hover:text-navy"
          >
            {copy.clear}
          </button>
        </section>
      )}
    </div>
  );
}
