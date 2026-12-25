"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getDictionary } from "@/data/dictionaries";
import { pagePaths } from "@/data/site";
import { localizedPath, type Locale } from "@/lib/i18n";
import {
  COMMENT_BODY_MAX, COMMENT_NAME_MAX, COMMENT_PAGE, WRITE_EVENT, loadComments, loadFeedback, sendComment,
  type CommentErrorCode, type ScoreComment, type ScoreFeedback,
} from "@/lib/scoreFeedback";

type Props = { workId: string; locale: Locale }; // 辞書に関数を含むため、文言はこのコンポーネント内で取得する

// 「楽譜の利用条件」のページの「コメントと『役に立った』」の見出し（5 番目。ContentPage が section-番号 を付ける。tests/scoreFeedback.test.mjs で確かめる）
const RULES_SECTION = "section-5";
const outline = "inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50";
const clear = "scroll-mt-[11.5rem] sm:scroll-mt-[8.5rem]"; // 画面を送ったときに、上の帯に隠れない余白（globals.css の h2[id] と同じ）
const field = "w-full rounded-control border border-muted bg-card p-3 text-base text-ink";

/** ページのいちばん上から測った位置（画面を送っても変わらない） */
const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;

/** スマホ（画面にキーボードが出る、指で使う端末）でだけ、上の帯を画面に留めるのをやめる（SiteHeader の data-score-typing） */
function unpinHeader() {
  if (window.matchMedia("(max-width: 639px) and (pointer: coarse)").matches) document.documentElement.dataset.scoreTyping = "";
}

// 型: 開閉（ディスクロージャー）を 2 つ。「全〇件のコメントを表示」と「コメントを書く」。ふだんはどちらも畳んでおく（決定 0033）
// - コメントの中身は、開いたときに初めて読む。載っているのは管理人が確かめたもの（受け方が「すぐ載せる」のときを除く）
// - 文はただの文字として出す（リンクにしない・HTML として読まない）
// - 「コメントを書く」は、曲名の下のものも、ここのものも、1 回押すだけで書く欄を開く（2026-12-26 運営者の指示）。そのまま打てるよう、本文にカーソルも置く
// - 出典・更新日の前に置き、広告の枠とは出典を挟む（送信のボタンを広告の隣に置かない）
export default function ScoreComments({ workId, locale }: Props) {
  const t = getDictionary(locale).library.work.feedback;
  const uid = useId();
  const [data, setData] = useState<ScoreFeedback | null>(null);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ScoreComment[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error" | "done">("idle"); // done: 最後まで読んだ
  const [asked, setAsked] = useState(false); // 「続きを表示」「もう一度読み込む」を押した（読んでいる間もボタンを残し、キーボードの位置を失わないようにする）
  const focusAt = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState<"pending" | "published" | null>(null); // 送ったあとの知らせ。もう一度「書く」を押すと消える
  const sentRef = useRef<HTMLParagraphElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const shownAt = useRef({ page: 0, form: 0 }); // 書く欄を画面に出したときの、画面の位置と、ページの中での欄の位置

  useEffect(() => {
    if (!sent) return;
    sentRef.current?.focus({ preventScroll: true });
    sentRef.current?.scrollIntoView({ block: "nearest" });
  }, [sent]);

  // キーボードが下半分を隠す端末では欄を画面の上に、マウスの画面では見えていなければ見える所まで送る
  const show = useCallback(() => {
    const box = formRef.current;
    if (!box) return;
    box.scrollIntoView({ block: window.matchMedia("(pointer: coarse)").matches ? "start" : "nearest" });
    shownAt.current = { page: window.scrollY, form: pageTop(box) };
  }, []);
  // iPhone は、指で押した処理の中で focus() したときだけキーボードを出す。flushSync で欄をその場で出し、すぐカーソルを置く。
  const openForm = useCallback(() => {
    flushSync(() => {
      setSent(null);
      setWriting(true);
    });
    unpinHeader();
    formRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
    show();
  }, [show]);
  useEffect(() => {
    window.addEventListener(WRITE_EVENT, openForm);
    return () => window.removeEventListener(WRITE_EVENT, openForm);
  }, [openForm]);

  // スマホ: キーボードが出ると、上の帯（約 160px）と欄だけで画面が埋まる。書いている間だけ帯を留めない（楽譜の検索欄と同じ。docs/decisions/0035）。
  // 帯を戻すのは、欄が画面の外へ出たときと、欄を閉じたとき。カーソルを残して欄へ戻ってきたら、また外す
  // （ほかのアプリから戻ったときも focus は出るので、欄が画面の外なら帯はそのままにする）
  function onFormFocus() {
    const r = formRef.current?.getBoundingClientRect();
    if (r && r.bottom > 0 && r.top < window.innerHeight) unpinHeader();
  }
  useEffect(() => {
    const box = formRef.current;
    if (!writing || !box) return;
    const pin = () => delete document.documentElement.dataset.scoreTyping;
    const seen = new IntersectionObserver((e) => {
      if (!e.at(-1)?.isIntersecting) pin();
      else if (box.contains(document.activeElement)) unpinHeader();
    });
    seen.observe(box);
    // 上の「演奏動画」は、ページを開いて少し後に差し込まれる。その前に押していると、欄が下へずれて画面から消えるので、見る人が動かしていなければ出し直す。
    // 欄の中や下で高さが変わっただけ（一覧を開く・誤りの文が出る・欄を広げる）なら、欄の位置は変わらないので何もしない
    const moved = new ResizeObserver(() => {
      const { page, form } = shownAt.current;
      if (Math.abs(pageTop(box) - form) > 1 && Math.abs(window.scrollY - page) < 100) show();
    });
    moved.observe(document.body);
    return () => {
      seen.disconnect();
      moved.disconnect();
      pin();
    };
  }, [writing, show]);

  useEffect(() => {
    let alive = true;
    void loadFeedback(workId).then((r) => alive && setData(r));
    return () => {
      alive = false;
    };
  }, [workId]);

  // 続きを読んだら、増えた最初のコメントへキーボードの位置を移す（読み上げもそこから続く）
  useEffect(() => {
    if (focusAt.current === null) return;
    (listRef.current?.children[Math.min(focusAt.current, list.length - 1)] as HTMLElement | undefined)?.focus();
    focusAt.current = null;
  }, [list]);

  async function read(from: ScoreComment[], more = false) {
    setAsked(more);
    setState("loading");
    const page = await loadComments(workId, from.at(-1)?.id);
    if (!page) {
      setState("error");
      return;
    }
    if (more) focusAt.current = from.length;
    setList([...from, ...page]);
    setState(page.length < COMMENT_PAGE ? "done" : "idle");
  }
  function toggle() {
    if (!open && list.length === 0) void read([]);
    setOpen(!open);
  }
  function write(e: React.MouseEvent<HTMLButtonElement>) {
    if (!writing) return openForm();
    const button = e.currentTarget;
    flushSync(() => setWriting(false));
    button.scrollIntoView({ block: "nearest" }); // 戻った上の帯に隠れないようにする
  }
  function done(status: "pending" | "published") {
    setWriting(false);
    setSent(status);
    if (status !== "published") return;
    // すぐ載せる設定のときは、書いたコメントをそのまま一覧に出す
    setData((d) => d && { ...d, comments: d.comments + 1 });
    setOpen(true);
    void read([]);
  }

  // 数を読めない・コメントが無く受け付けてもいないときは、欄ごと出さない
  if (!data || (data.comments === 0 && data.mode === "closed")) return null;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <section aria-labelledby="comments" className="mt-8 max-w-[68ch] print:hidden">
      <h2 id="comments" className="heading-rule text-lg font-bold leading-snug text-navy">
        {t.title}
      </h2>
      {data.comments === 0 && <p className="mt-2 text-[14px] text-muted">{t.empty}</p>}
      <div className="mt-3 flex flex-wrap gap-2.5">
        {data.comments > 0 && (
          <button type="button" onClick={toggle} aria-expanded={open} aria-controls={`${uid}-list`} className={outline}>
            {open ? t.hide : t.showAll(data.comments)}
            <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-3.5 w-3.5 fill-none stroke-current transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3.5 6 4.5 4.5L12.5 6" />
            </svg>
          </button>
        )}
        {data.mode !== "closed" && (
          <button type="button" onClick={write} aria-expanded={writing} aria-controls={`${uid}-form`} className={`${outline} ${clear}`}>
            {writing ? t.cancel : t.write}
          </button>
        )}
      </div>

      {/* 書く欄は一覧の上に出す（コメントが多いときに、押しても画面の外に出て気づかないのを防ぐ） */}
      <div ref={formRef} id={`${uid}-form`} hidden={!writing} onFocus={onFormFocus} className={`${clear} scroll-mb-4 max-sm:[html[data-score-typing]_&]:scroll-mt-3`}>
        {data.mode !== "closed" && <CommentForm workId={workId} locale={locale} review={data.mode === "review"} onSent={done} />}
      </div>
      {sent && (
        <p ref={sentRef} tabIndex={-1} role="status" className={`${clear} mt-4 rounded-card border border-line bg-paper p-4 text-[14px] leading-relaxed`}>
          {sent === "pending" ? t.sentReview : t.sentPublished}
        </p>
      )}

      <div id={`${uid}-list`} hidden={!open} aria-busy={state === "loading"}>
        <ul ref={listRef} className="mt-4 divide-y divide-line border-y border-line">
          {list.map((c) => (
            <li key={c.id} tabIndex={-1} className="py-4">
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[13px]">
                <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{c.name ?? t.anonymous}</span>
                <time dateTime={c.createdAt} className="text-muted">
                  {date.format(new Date(c.createdAt))}
                </time>
              </p>
              <p lang={c.locale || undefined} className="mt-1.5 whitespace-pre-line text-[15px] leading-[1.8] [overflow-wrap:anywhere]">
                {c.body}
              </p>
            </li>
          ))}
        </ul>
        <div role="status" className="text-[13px] text-muted">
          {state === "loading" && <p className="mt-3">{t.loading}</p>}
          {state === "error" && <p className="mt-3 text-error">{t.loadFailed}</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          {(state === "error" || (state === "idle" && list.length > 0) || (state === "loading" && asked)) && (
            <button type="button" aria-disabled={state === "loading"} onClick={() => state !== "loading" && void read(list, true)} className={`${outline} aria-disabled:opacity-60`}>
              {state === "error" ? t.retry : t.more}
            </button>
          )}
          <Link href={`${localizedPath(locale, pagePaths.contact)}?topic=scores`} className="inline-flex min-h-11 items-center text-[13px] text-navy underline underline-offset-2">
            {t.report}
          </Link>
        </div>
      </div>
    </section>
  );
}

function CommentForm({ workId, locale, review, onSent }: { workId: string; locale: Locale; review: boolean; onSent: (status: "pending" | "published") => void }) {
  const t = getDictionary(locale).library.work.feedback;
  const uid = useId();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); // 人には見えない欄。自動の書き込みはここにも入れてくる
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ code: CommentErrorCode; field?: "name" } | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const fail = (code: CommentErrorCode, field?: "name") => {
      setError({ code, field });
      (field ? nameRef : bodyRef).current?.focus();
    };
    if (!body.trim()) return fail("empty");
    setSending(true);
    setError(null);
    const r = await sendComment({ work: workId, name, body, locale, website });
    setSending(false);
    if (r.status === "error") return fail(r.error, r.field);
    setName("");
    setBody("");
    onSent(r.status);
  }

  const bad = error && !error.field;
  return (
    <form onSubmit={submit} noValidate className="relative mt-4 grid gap-4 rounded-card border border-line bg-card p-4 sm:p-5">
      <div>
        <label htmlFor={`${uid}-name`} className="block text-[14px] font-semibold">
          {t.nameLabel}
        </label>
        <input
          ref={nameRef}
          id={`${uid}-name`}
          name="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={COMMENT_NAME_MAX}
          autoComplete="off"
          aria-invalid={Boolean(error?.field)}
          aria-describedby={error?.field ? `${uid}-error` : undefined}
          className={`${field} mt-1.5 sm:max-w-[320px]`}
        />
      </div>
      <div>
        <label htmlFor={`${uid}-body`} className="block text-[14px] font-semibold">
          {t.bodyLabel}
        </label>
        <textarea
          ref={bodyRef}
          id={`${uid}-body`}
          name="comment"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          maxLength={COMMENT_BODY_MAX}
          required
          aria-invalid={Boolean(bad)}
          aria-describedby={`${uid}-rules${bad ? ` ${uid}-error` : ""}`}
          className={`${field} mt-1.5 leading-relaxed`}
        />
        <p className="text-right text-xs tabular-nums text-muted" aria-hidden="true">
          {body.length} / {COMMENT_BODY_MAX}
        </p>
      </div>
      {/* 自動の書き込みをふるい分ける欄。画面にも読み上げにも出さない */}
      <div aria-hidden="true" className="absolute h-px w-px overflow-hidden opacity-0">
        <label htmlFor={`${uid}-website`}>Website</label>
        <input id={`${uid}-website`} name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <p id={`${uid}-rules`} className="text-[13px] leading-relaxed text-muted">
        {review ? t.rulesReview : t.rulesInstant}{" "}
        <Link href={`${localizedPath(locale, pagePaths.scoreTerms)}#${RULES_SECTION}`} className="text-navy underline underline-offset-2">
          {t.rulesLink}
        </Link>
      </p>
      {error && (
        <p id={`${uid}-error`} role="alert" className="text-[14px] font-semibold text-error">
          {t.errors[error.code]}
        </p>
      )}
      <div>
        <button type="submit" disabled={sending} className="tactile min-h-11 rounded-button bg-navy px-6 text-[15px] font-semibold text-white disabled:opacity-60">
          {sending ? t.sending : t.submit}
        </button>
      </div>
    </form>
  );
}
