"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdmin } from "../../AdminContext";
import { describeSubmission, type Facts } from "../../replies/describe";
import { buildReply, deliveryTerm, inputsByPurpose, mailtoLink, purposesByKind, type InputKey, type Purpose } from "../../replies/engine";
import { bankLines } from "../../bank";
import { questionsLinkEvent, questionsLinkKey, useWebQuestionsUnanswered, WebQuestionsScheduleWarning } from "../payments/WebQuestions";
import { checkReply, joinWhen, splitWhen } from "../../replies/guard";
import { caseStatuses, type InquiryPatch } from "../../repository";
import type { BankAccount, CaseStatus, Inquiry } from "../../types";
import { adminRoutes, buttonPrimary, buttonSecondary, Card, Field, inputClass } from "../../ui";

// webAccepted: ホームページ制作の枠が正式受付（または納品済み）か。仮受付のままでは、銀行振込の案内と制作開始を出さない（ほかの種類では使わない）
type Props = { inq: Inquiry & { raw: NonNullable<Inquiry["raw"]> }; onRecorded: () => void; request?: { purpose: Purpose; n: number }; webAccepted?: boolean; openCard?: boolean; openBank?: boolean };

// ホームページ制作の後払いで、振込の期限の欄に最初から入れておく日数（案内を送る日から）。送る前に変えられる。公開ページには書かない
export const WEB_BANK_PAY_DAYS = 14;

// 返信の目的ごとの、送ったあとの案件の状態（前へ進めるときだけ使う。お礼・フォローなどは変えない）
const statusAfterReply: Partial<Record<Purpose, CaseStatus>> = {
  quote: "quoted",
  payment_card: "awaiting_payment",
  payment_bank: "awaiting_payment",
  booking: "booked",
  reschedule: "booked",
  work_started: "in_progress",
  delivery: "delivered",
  cancel: "cancelled",
  decline: "cancelled",
};

// 「送りましたか？」の確認を、メールアプリから戻ったときにも出せるよう、案件ごとに覚えておく
const pendingKey = (id: string) => `sonaria-admin-pending-send-${id}`;
// 振込案内の記録（支払い記録）に使う ID。返信の記録とは別の ID にし、再試行しても 1 件にまとめる
const noticeKey = (id: string) => `sonaria-admin-pending-notice-${id}`;

// 運営者が入力した値を、返信の言語に合わせた表示に直す（見積金額・日時は運営者の入力だけ）。
// 自動で入れるもの: 確定金額（「料金・お支払い」で確定した値）、振込先（「料金」に登録した値）、納品の予定（納期の条件）
type Extra = { confirmed?: { amount: number; currency: "JPY" | "USD" }; bank?: BankAccount | null; deliveryHours?: number };

// 日付だけ（YYYY-MM-DD）か日時（YYYY-MM-DDTHH:mm）を、日本時間の表示にする
function fmtWhen(v: string, lang: "ja" | "en"): string {
  const loc = lang === "ja" ? "ja-JP" : "en-US";
  const withTime = v.includes("T");
  const d = new Date(withTime ? `${v}:00+09:00` : `${v}T00:00:00+09:00`);
  return new Intl.DateTimeFormat(loc, { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(d);
}


function formatInputs(inputs: Partial<Record<InputKey, string>>, lang: "ja" | "en", extra: Extra = {}): Partial<Record<InputKey, string>> {
  const loc = lang === "ja" ? "ja-JP" : "en-US";
  const out: Partial<Record<InputKey, string>> = {};
  const { confirmed, bank, deliveryHours } = extra;
  if (confirmed) {
    out.confirmed_amount = new Intl.NumberFormat(loc, { style: "currency", currency: confirmed.currency, minimumFractionDigits: confirmed.currency === "JPY" ? 0 : 2 }).format(confirmed.currency === "JPY" ? confirmed.amount : confirmed.amount / 100);
  }
  if (inputs.pay_by) out.pay_by = fmtWhen(inputs.pay_by, lang);
  if (inputs.payment_link?.trim()) out.payment_link = inputs.payment_link.trim();
  if (inputs.questions_link?.trim()) out.questions_link = inputs.questions_link.trim();
  if (bank) out.bank_account = bankLines(bank, lang);
  const amount = Number(inputs.quote_amount);
  if (inputs.quote_amount && Number.isFinite(amount) && amount >= 0) out.quote_amount = new Intl.NumberFormat(loc, { style: "currency", currency: "JPY", maximumFractionDigits: 0 }).format(amount);
  if (inputs.deadline) {
    out.deadline = fmtWhen(inputs.deadline, lang);
    out.delivery_plan = lang === "ja" ? `${out.deadline} まで` : `by ${out.deadline}`;
  } else if (deliveryHours) out.delivery_plan = deliveryTerm(deliveryHours, lang);
  if (inputs.booking_datetime) out.booking_datetime = fmtWhen(inputs.booking_datetime, lang);
  return out;
}

// 日本時間で n 日後の hh:00（YYYY-MM-DDTHH:mm）
function jstAt(daysAfter: number, hour: number): string {
  const d = new Date(Date.now() + 9 * 3600e3 + daysAfter * 86400e3).toISOString().slice(0, 10);
  return `${d}T${String(hour).padStart(2, "0")}:00`;
}
// 日本時間で今から h 時間後（分は切り上げて次の正時）
function jstAfterHours(h: number): string {
  const t = new Date(Date.now() + 9 * 3600e3 + h * 3600e3);
  if (t.getUTCMinutes() > 0 || t.getUTCSeconds() > 0) t.setUTCHours(t.getUTCHours() + 1, 0, 0, 0);
  return t.toISOString().slice(0, 16);
}

export default function ReplyComposer({ inq, onRecorded, request, webAccepted = false, openCard = false, openBank = false }: Props) {
  const { t, repo } = useAdmin();
  const raw = inq.raw;
  // 銀行振込は日本国内（円）のお客さまだけ。カード払いを選んだお客さまには振込先を出さない
  const yen = (inq.billing?.confirmed?.currency ?? inq.billing?.currency ?? "JPY") === "JPY" && inq.billing?.region !== "intl";
  // ホームページ制作は、カードと振込の案内を同時に出さない（片方の未払いの請求が残っていれば、もう片方の目的を隠す）
  const purposes = purposesByKind[raw.kind].filter(
    (p) =>
      (p !== "payment_bank" || (yen && inq.billing?.paymentMethod !== "card")) &&
      (raw.kind !== "web_order" || ((webAccepted || (p !== "payment_bank" && p !== "work_started")) && !(p === "payment_bank" && openCard) && !(p === "payment_card" && openBank))),
  );
  // 振込先（「料金」で登録したもの）。未登録なら銀行振込の案内は送れない
  const [bank, setBank] = useState<BankAccount | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    repo?.getBankAccount().then(
      (a) => alive && setBank(a),
      () => alive && setBank(null),
    );
    return () => {
      alive = false;
    };
  }, [repo]);
  const [purpose, setPurpose] = useState<Purpose>(purposes[0]);
  // ホームページ制作: 未回答のまま予約の確定（日程）を送ろうとしたら警告だけ出す（止めない。決定 0018 #3）。
  // 注: いまのホームページ制作の返信の目的に「予約の確定」は無い（最初の連絡・フォローだけ）。目的を足したときに効く
  const wqUnanswered = useWebQuestionsUnanswered({ id: inq.id, kind: inq.kind });
  const [lang, setLang] = useState<"ja" | "en">(raw.locale);
  const [selected, setSelected] = useState<string[] | undefined>(undefined);
  const [inputs, setInputs] = useState<Partial<Record<InputKey, string>>>({});
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [edited, setEdited] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "failed"; at?: string }>({ state: "idle" });
  const [askSent, setAskSent] = useState(false);
  const [copied, setCopied] = useState<"subject" | "body" | null>(null);
  const requestId = useRef<string>("");
  const askRef = useRef<HTMLDivElement>(null);
  // 確認が出たら見える位置まで動かす（スマホで下の方を見ていても気づけるように）
  useEffect(() => {
    if (askSent) askRef.current?.scrollIntoView({ block: "center" });
  }, [askSent]);

  // お客さんの言語で差し込む値を作る（表示の言語とは別）
  // 事前の質問フォームに回答済みなら、お願いの部品を自動では選ばない（回答の中身は差し込まない）
  const facts = useMemo<Facts>(() => {
    const f: Facts = { ...describeSubmission({ ...raw, locale: lang }, lang).facts };
    if (inq.questionsAnswered) f.questions_answered = "1";
    // ホームページ制作の後払い: まだ入金も振込の案内も無ければ、制作開始のメールに後払いの一文を入れる
    if (raw.kind === "web_order" && inq.billing?.paymentMethod === "bank_transfer" && !openBank && inq.caseStatus !== "paid" && inq.payment?.status !== "paid") f.pay_later = "1";
    return f;
  }, [raw, lang, inq.questionsAnswered, inq.billing?.paymentMethod, inq.caseStatus, inq.payment?.status, openBank]);
  const deliveryHours = Number(facts.delivery_hours) || undefined;
  const formatted = useMemo(() => formatInputs(inputs, lang, { confirmed: inq.billing?.confirmed, bank, deliveryHours }), [inputs, lang, inq.billing?.confirmed, bank, deliveryHours]);
  const built = useMemo(() => buildReply({ kind: raw.kind, purpose, locale: lang, facts, inputs: formatted, selected }), [raw.kind, purpose, lang, facts, formatted, selected]);

  // 初期値の自動入力（その場で変えられる）: 支払い期限 = 登録済みの期限か「返信の 2 日後 18:00」、作業開始の納期 = 登録済みの納期か「今から納期の時間後」
  // カードの案内と振込の案内では期限の決め方が違う。お支払いの案内から別の目的に変えたら、前の期限は引き継がない
  const lastPurpose = useRef<Purpose | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const needs = inputsByPurpose[purpose] ?? [];
    const from = lastPurpose.current;
    lastPurpose.current = purpose;
    const dropPayBy = from !== null && from !== purpose && (from === "payment_card" || from === "payment_bank");
    setInputs((cur) => {
      const x = dropPayBy ? { ...cur, pay_by: undefined } : cur;
      const next = { ...x };
      // 案件に記録済みの期限（日付と時刻）を優先する。メールで案内した時刻と同じにするため
      if (needs.includes("pay_by") && !x.pay_by) next.pay_by = joinWhen(inq.payment?.dueDate, inq.payment?.dueTime, "18:00") || jstAt(purpose === "payment_bank" && raw.kind === "web_order" ? WEB_BANK_PAY_DAYS : 2, 18);
      // 納期は入金の確認から数える（入金を記録した時点でサーバーが案件の納期に入れる）。無いときだけ今から数える
      if (purpose === "work_started" && !x.deadline) next.deadline = joinWhen(inq.dueDate, inq.dueTime, "18:00") || (deliveryHours ? jstAfterHours(deliveryHours) : "");
      return next.pay_by === cur.pay_by && next.deadline === cur.deadline ? cur : next;
    });
  }, [purpose, loaded, raw.kind, inq.payment?.dueDate, inq.payment?.dueTime, inq.dueDate, inq.dueTime, deliveryHours]);

  // 案件の「次にやること」から目的を指定して開いたとき（作業開始・納品の連絡）
  useEffect(() => {
    if (!request || !(purposes as string[]).includes(request.purpose)) return;
    setPurpose(request.purpose);
    setSelected(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.n]);

  // ホームページ制作: 開いている間に、もう片方の方法の請求ができたら、この案内は送らせない（最初の目的に戻す）
  useEffect(() => {
    if (raw.kind !== "web_order" || !((purpose === "payment_bank" && openCard) || (purpose === "payment_card" && openBank))) return;
    setPurpose(purposes[0]);
    setSelected(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw.kind, purpose, openCard, openBank]);

  // 保存していた下書きを開く
  useEffect(() => {
    let alive = true;
    (async () => {
      const d = repo ? await repo.getReplyDraft(inq.id).catch(() => null) : null;
      if (!alive) return;
      if (d && (purposes as string[]).includes(d.purpose)) {
        setPurpose(d.purpose as Purpose);
        setLang(d.locale);
        setSelected(d.selected.length ? d.selected : undefined);
        setInputs(d.inputs);
        setSubject(d.subject);
        setBody(d.body);
        // 本文は手で直したときだけ保存している。空なら、今のデータで組み立て直す（古い金額や決済リンクのまま固まらないように）
        setEdited(Boolean(d.body));
        setNotice(t.reply.restored);
      }
      try {
        if (sessionStorage.getItem(pendingKey(inq.id))) setAskSent(true);
      } catch {
        // 何もしない
      }
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inq.id, repo]);

  // 事前の質問フォーム: 管理画面で作ったばかりのリンク（このタブの中だけに置いたもの）を入れる。合言葉はデータベースから取り出せないため
  useEffect(() => {
    if (!loaded || raw.kind !== "web_order") return;
    const fill = () => {
      try {
        const link = sessionStorage.getItem(questionsLinkKey(inq.id));
        if (link) setInputs((x) => (x.questions_link === link ? x : { ...x, questions_link: link }));
      } catch {
        // 何もしない
      }
    };
    fill();
    window.addEventListener(questionsLinkEvent, fill);
    return () => window.removeEventListener(questionsLinkEvent, fill);
  }, [loaded, raw.kind, inq.id]);

  // カード決済の案内: 作成済みの決済リンク（未払い）と有効期限の日付を入れる（運営者が入力していなければ）
  useEffect(() => {
    if (purpose !== "payment_card" || !repo || inputs.payment_link) return;
    let alive = true;
    repo
      .listPayments(inq.id)
      .then((list) => {
        const open = [...list].reverse().find((x) => x.method === "card" && x.status === "pending" && x.checkoutUrl);
        if (!alive || !open?.checkoutUrl) return;
        const payBy = open.expiresAt ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date(open.expiresAt)) : undefined;
        setInputs((x) => (x.payment_link ? x : { ...x, payment_link: open.checkoutUrl, ...(payBy && !x.pay_by ? { pay_by: payBy } : {}) }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purpose, inq.id, repo]);

  // 手で直していない間は、目的・部品・入力値に合わせて本文を組み立て直す
  useEffect(() => {
    if (!loaded || edited) return;
    setSubject(built.subject);
    setBody(built.body);
  }, [built, edited, loaded]);

  // 下書きに残す中身。件名・本文は手で直したときだけ残す（自動で組んだ本文を残すと、次に開いたとき手で直した扱いになり、
  // 金額・口座・決済リンクが変わっても組み立て直されなくなるため。2026-12-14）
  const draftOf = () => ({ purpose, locale: lang, selected: selected ?? [], inputs: inputs as Record<string, string>, subject: edited ? subject : "", body: edited ? body : "" });

  // 自動保存（変更から 1.2 秒後）
  const firstSave = useRef(true);
  useEffect(() => {
    if (!loaded || !repo) return;
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    setSave({ state: "saving" });
    const timer = setTimeout(async () => {
      try {
        await repo.saveReplyDraft(inq.id, draftOf());
        setSave({ state: "saved", at: new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) });
      } catch {
        setSave({ state: "failed" });
      }
    }, 1200);
    return () => clearTimeout(timer);
    // draftOf は下の値から作るので、値そのものを並べる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purpose, lang, selected, inputs, subject, body, edited, loaded, repo, inq.id]);

  // 別のアプリへ移る・画面を閉じるときは、待たずにすぐ保存する（iPhone で書きかけが消えないように）
  const latest = useRef<() => void>(() => {});
  latest.current = () => {
    if (!loaded || !repo || firstSave.current) return;
    void repo.saveReplyDraft(inq.id, draftOf()).catch(() => undefined);
  };
  useEffect(() => {
    const flush = () => document.visibilityState === "hidden" && latest.current();
    const onHide = () => latest.current();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  // メールアプリから戻ってきたら「送りましたか？」を出す
  useEffect(() => {
    const onVisible = () => {
      try {
        if (document.visibilityState === "visible" && sessionStorage.getItem(pendingKey(inq.id))) setAskSent(true);
      } catch {
        // 何もしない
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [inq.id]);

  const markPending = () => {
    requestId.current = requestId.current || crypto.randomUUID();
    try {
      sessionStorage.setItem(pendingKey(inq.id), requestId.current);
      if (!sessionStorage.getItem(noticeKey(inq.id))) sessionStorage.setItem(noticeKey(inq.id), crypto.randomUUID());
    } catch {
      // 何もしない
    }
  };
  const clearPending = () => {
    try {
      sessionStorage.removeItem(pendingKey(inq.id));
      sessionStorage.removeItem(noticeKey(inq.id));
    } catch {
      // 何もしない
    }
  };

  // 記録の状態。返信の記録に失敗したら記録しない（もう一度押せる）。期限・振込案内の記録だけ失敗したら、再試行のボタンを出す（黙って抜けない）
  const [record, setRecord] = useState<{ busy: boolean; error?: string; retry?: () => Promise<void> }>({ busy: false });

  // 返信の記録のあとに行う記録: 送った期限を案件に（同じ期限を 2 回入力しない）、銀行振込の案内なら支払い記録にも（「振込案内を記録」を別に押さない）
  const followUp = useCallback(
    async (p: Purpose, inp: Partial<Record<InputKey, string>>, noticeRid: string) => {
      if (!repo) return;
      const patch: InquiryPatch = {};
      const pay = splitWhen(inp.pay_by);
      const due = splitWhen(inp.deadline);
      if ((p === "payment_bank" || p === "payment_card") && pay.date) {
        const st = inq.payment?.status;
        patch.payment = { ...(inq.payment ?? {}), status: st && st !== "none" && st !== "unbilled" ? st : "billed", dueDate: pay.date, dueTime: pay.time };
      }
      if (due.date && ["quote", "payment_bank", "payment_card", "work_started"].includes(p)) {
        patch.dueDate = due.date;
        patch.dueTime = due.time;
      }
      // 返信に入れた日時・見積金額を案件にも残す（カレンダー・料金欄で打ち直さない。2026-12-21）
      if ((p === "booking" || p === "reschedule") && inp.booking_datetime) {
        // 入力は日本時間（メール本文と同じ）。端末の時間帯に関係なく日本時間として読む
        const when = new Date(`${inp.booking_datetime.slice(0, 16)}:00+09:00`);
        if (!Number.isNaN(when.getTime())) patch.scheduledAt = when.toISOString();
      }
      const amount = Number(inp.quote_amount);
      if (p === "quote" && inp.quote_amount && Number.isFinite(amount) && amount >= 0) {
        // メール本文の金額は円なので、円として残す
        patch.quote = { ...(inq.quote ?? {}), amount, currency: "JPY", issuedAt: new Date().toISOString() };
      }
      if (Object.keys(patch).length) await repo.updateInquiry(inq.id, patch, "返信の内容から期限・日時・金額を記録");
      // 送った返信の目的に合わせて、案件の状態を前へ進める（戻しはしない。手で選び直さなくて済むように。2026-12-21）
      const next = statusAfterReply[p];
      // 入金待ちのあいだは、入金済みより先（予約確定・納品など）へ自動で進めない（ホームの「入金待ち」から消えないように）。取り消しは進める
      // ホームページ制作の後払い（正式受付済み）の作業開始は、入金を待たずに進める
      const payLaterStart = p === "work_started" && raw.kind === "web_order" && webAccepted && inq.billing?.paymentMethod === "bank_transfer";
      const holdForPayment = !payLaterStart && inq.caseStatus === "awaiting_payment" && next !== "cancelled" && !!next && caseStatuses.indexOf(next) > caseStatuses.indexOf("paid");
      if (next && !holdForPayment && caseStatuses.indexOf(next) > caseStatuses.indexOf(inq.caseStatus) && inq.caseStatus !== "cancelled") {
        try {
          await repo.updateInquiry(inq.id, { caseStatus: next }, "返信の目的から状態を自動で更新");
        } catch (e) {
          // 入金の確認前は「制作中」に進めない決まり（サーバーが断る）。そのときは状態をそのままにする
          if (!String((e as Error)?.message ?? e).includes("payment_required")) throw e;
        }
      }
      if (p === "payment_bank" && inq.billing?.confirmed?.currency === "JPY") {
        try {
          await repo.recordBankNotice(inq.id, noticeRid);
        } catch (e) {
          // 支払い済みなら案内の記録は要らない
          if (!String((e as Error)?.message ?? e).includes("already_paid")) throw e;
        }
      }
    },
    [repo, inq.id, inq.payment, inq.billing?.confirmed?.currency, inq.billing?.paymentMethod, inq.quote, inq.caseStatus, raw.kind, webAccepted],
  );

  const recordSent = useCallback(async () => {
    if (!repo || record.busy) return;
    let rid = requestId.current;
    let noticeRid = "";
    try {
      rid = sessionStorage.getItem(pendingKey(inq.id)) || rid;
      noticeRid = sessionStorage.getItem(noticeKey(inq.id)) || "";
    } catch {
      // 何もしない
    }
    rid = rid || crypto.randomUUID();
    noticeRid = noticeRid || crypto.randomUUID();
    setRecord({ busy: true });
    // 実際の送信日時は分からないので occurredAt は空（記録した日時だけを残す）
    try {
      await repo.addActivity(inq.id, { kind: "reply_sent", requestId: rid, data: { purpose, locale: lang, subject, body, to: inq.requester.email } });
    } catch {
      // 記録できていない。同じ ID なので、もう一度押しても 1 件になる
      setRecord({ busy: false, error: t.reply.recordFailed });
      return;
    }
    const p = purpose;
    const inp = { ...inputs };
    clearPending();
    requestId.current = "";
    setAskSent(false);
    setEdited(false);
    setSelected(undefined);
    setInputs({});
    try {
      await followUp(p, inp, noticeRid);
      setRecord({ busy: false });
      setNotice(t.reply.sentSaved);
    } catch {
      const retry = async () => {
        setRecord((r) => ({ ...r, busy: true }));
        try {
          await followUp(p, inp, noticeRid);
          setRecord({ busy: false });
          setNotice(t.reply.sentSaved);
          onRecorded();
        } catch {
          setRecord({ busy: false, error: t.reply.followUpFailed, retry });
        }
      };
      setRecord({ busy: false, error: t.reply.followUpFailed, retry });
    }
    onRecorded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, record.busy, inq.id, purpose, lang, subject, body, inq.requester.email, onRecorded, t, inputs, followUp]);

  // 管理画面から直接送る（2026-12-21）。送信元が設定済みのときだけ出す。送れたら、これまでの「送った」の記録をそのまま続ける
  const [mailReady, setMailReady] = useState(false);
  const [sending, setSending] = useState<{ busy: boolean; error?: string }>({ busy: false });
  useEffect(() => {
    let alive = true;
    void repo?.replyMailReady().then((v) => alive && setMailReady(v), () => undefined);
    return () => {
      alive = false;
    };
  }, [repo]);
  const sendDirect = async () => {
    if (!repo || sending.busy || record.busy) return;
    // 送ると取り消せないので、宛先を見せて 1 回だけ確かめる
    if (!window.confirm(t.reply.sendConfirm(inq.requester.name, inq.requester.email))) return;
    markPending();
    setSending({ busy: true });
    let r: { status: "sent" | "not_ready" | "failed"; error?: string };
    try {
      r = await repo.sendReplyMail(inq.id, { subject, body, requestId: requestId.current });
    } catch (e) {
      r = { status: "failed", error: String((e as Error)?.message ?? e) };
    }
    if (r.status === "sent") {
      setSending({ busy: false });
      // 記録に失敗したときに「送った」を押し直せるよう、確認を出しておく（記録できたら閉じる。メールはもう送れている）
      setAskSent(true);
      await recordSent();
      return;
    }
    // 送れなかった。送信 ID は残す（押し直しても 2 通にならない）。「送りましたか？」は出さない
    clearPending();
    if (r.status === "not_ready") setMailReady(false);
    setSending({ busy: false, error: r.status === "not_ready" ? t.reply.sendNotReady : t.reply.sendFailed(r.error ?? "") });
  };

  const copy = async (what: "subject" | "body") => {
    try {
      await navigator.clipboard.writeText(what === "subject" ? subject : body);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // クリップボードが使えない環境では、テキスト欄から手で選んでコピーする
    }
  };

  const toggleBlock = (key: string) => {
    const current = new Set(built.available.filter((a) => a.selected).map((a) => a.key));
    if (current.has(key)) current.delete(key);
    else current.add(key);
    setSelected(built.available.map((a) => a.key).filter((k) => current.has(k)));
  };

  const neededInputs = built.inputs;
  // 送る前の点検（replies/guard.ts）。手で直した本文・外した部品・開き直した下書きでも同じように点検する
  const issues = checkReply(purpose, { subject, body }, {
    confirmed_amount: formatted.confirmed_amount,
    pay_by: formatted.pay_by,
    payment_link: formatted.payment_link,
    deadline: formatted.deadline,
    bank_number: purpose === "payment_bank" ? bank?.accountNumber : undefined,
  });
  const nameOf = (k: string) => t.reply.missingNames[k] ?? k;
  const issueLines = [
    ...(issues.some((i) => i.kind === "placeholder") ? [built.missing.length && !edited ? `${t.reply.missing}${built.missing.map(nameOf).join("、")}` : t.reply.guardPlaceholder] : []),
    ...(issues.some((i) => i.kind === "missing") ? [t.reply.guardMissing(issues.flatMap((i) => (i.kind === "missing" ? [nameOf(i.key)] : [])).join("、"))] : []),
    ...(issues.some((i) => i.kind === "mismatch") ? [t.reply.guardMismatch(issues.flatMap((i) => (i.kind === "mismatch" ? [nameOf(i.key)] : [])).join("、"))] : []),
  ];
  // 足りない・食い違う・【要入力】が残る返信は、メールアプリで開けず、記録もできない（誤った案内を防ぐ）
  const blocked = issues.length > 0;

  return (
    <Card title={t.reply.title} id="d-reply">
      {askSent && (
        <div ref={askRef} role="alertdialog" aria-labelledby="ask-sent-title" className="mb-4 rounded-card border border-navy bg-subtle p-4">
          <p id="ask-sent-title" className="text-[15px] font-bold">
            {t.reply.askSent}
          </p>
          <p className="mt-1 text-[12px] text-muted">{t.reply.askSentNote}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={recordSent} disabled={record.busy} className={`${buttonPrimary} px-6 py-3 disabled:opacity-50`}>
              {record.busy ? t.reply.recording : t.reply.yesSent}
            </button>
            <button
              type="button"
              onClick={() => {
                clearPending();
                setAskSent(false);
              }}
              className={`${buttonSecondary} px-6 py-3`}
            >
              {t.reply.notYet}
            </button>
          </div>
        </div>
      )}
      {record.error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">
          <span className="min-w-0 flex-1">{record.error}</span>
          {record.retry && (
            <button type="button" disabled={record.busy} onClick={() => void record.retry?.()} className={`${buttonPrimary} px-4 py-2`}>
              {t.reply.retry}
            </button>
          )}
        </div>
      )}
      {notice && (
        <p role="status" className="mb-3 rounded-control border border-[#9fd9a9] bg-[#eefaf0] px-3 py-2 text-[13px]">
          {notice}
        </p>
      )}

      <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.reply.purpose} htmlFor="r-purpose">
            <select
              id="r-purpose"
              value={purpose}
              onChange={(e) => {
                setPurpose(e.target.value as Purpose);
                setSelected(undefined);
              }}
              className={inputClass}
            >
              {purposes.map((p) => (
                <option key={p} value={p}>
                  {t.reply.purposes[p] ?? p}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.reply.language} htmlFor="r-lang">
            <select id="r-lang" value={lang} onChange={(e) => setLang(e.target.value as "ja" | "en")} className={inputClass}>
              <option value="ja">{t.reply.languages.ja}</option>
              <option value="en">{t.reply.languages.en}</option>
            </select>
          </Field>
        </div>
        {wqUnanswered && purpose === "booking" && <WebQuestionsScheduleWarning id="r-purpose-wq" />}

        {neededInputs.length > 0 && (
          <div className="grid gap-3 rounded-control border border-line bg-paper p-3 sm:grid-cols-2">
            {neededInputs.map((k) => (
              <Field key={k} label={t.reply.inputs[k]} htmlFor={`r-in-${k}`}>
                {k === "payment_link" || k === "questions_link" ? (
                  <input id={`r-in-${k}`} type="url" inputMode="url" placeholder="https://" value={inputs[k] ?? ""} onChange={(e) => setInputs((x) => ({ ...x, [k]: e.target.value }))} className={inputClass} />
                ) : (
                <input
                  id={`r-in-${k}`}
                  type={k === "quote_amount" ? "number" : "datetime-local"}
                  inputMode={k === "quote_amount" ? "numeric" : undefined}
                  min={k === "quote_amount" ? 0 : undefined}
                  step={k === "quote_amount" ? 1000 : undefined}
                  value={inputs[k] ?? ""}
                  onChange={(e) => setInputs((x) => ({ ...x, [k]: e.target.value }))}
                  className={inputClass}
                />
                )}
              </Field>
            ))}
            {(purpose === "payment_bank" || purpose === "payment_card") && <p className="text-[12px] text-muted sm:col-span-2">{t.reply.deadlineHint}</p>}
            <p className="text-[12px] text-muted sm:col-span-2">{t.reply.inputsNote}</p>
          </div>
        )}

        {/* 振込先（自動で入る。登録が無ければ送れない） */}
        {purpose === "payment_bank" &&
          (bank ? (
            <div className="rounded-control border border-line p-3 text-[13px]">
              <p className="text-[12px] text-muted">{t.reply.bankAuto}</p>
              <p className="mt-1 whitespace-pre-wrap">{bankLines(bank, lang)}</p>
            </div>
          ) : bank === null ? (
            <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] p-3 text-[13px]">
              {t.reply.bankMissing}{" "}
              <Link href={adminRoutes.prices} className="font-semibold text-navy underline">
                {t.reply.bankSetup}
              </Link>
            </p>
          ) : null)}

        <details className="rounded-control border border-line p-3" open={false}>
          <summary className="cursor-pointer text-[13px] font-semibold">{t.reply.blocks}</summary>
          <ul className="mt-2 grid gap-1">
            {built.available.map((a) => (
              <li key={a.key}>
                <label className="flex items-center gap-2 text-[14px]">
                  <input type="checkbox" checked={a.selected} onChange={() => toggleBlock(a.key)} className="h-5 w-5" />
                  {a.title}
                </label>
              </li>
            ))}
          </ul>
        </details>

        {issueLines.length > 0 && (
          <div id="r-issues" role="alert" className="grid gap-1 rounded-control border border-[#f5cf7a] bg-[#fff8e6] p-3 text-[13px]">
            {issueLines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </div>
        )}
        {edited && (
          <p className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
            {t.reply.edited}
            <button
              type="button"
              className="text-navy underline"
              onClick={() => {
                if (window.confirm(t.reply.rebuildConfirm)) {
                  setEdited(false);
                  setNotice(null);
                }
              }}
            >
              {t.reply.rebuild}
            </button>
          </p>
        )}

        <Field label={t.reply.subject} htmlFor="r-subject">
          <input
            id="r-subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setEdited(true);
            }}
            maxLength={300}
            className={inputClass}
          />
        </Field>
        <Field label={t.reply.body} htmlFor="r-body">
          <textarea
            id="r-body"
            rows={14}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setEdited(true);
            }}
            maxLength={20000}
            className={`${inputClass} text-[15px] leading-relaxed`}
          />
        </Field>
        <p className="text-[12px] text-muted" aria-live="polite">
          {save.state === "saving" ? t.reply.autosaving : save.state === "saved" ? t.reply.autosaved(save.at ?? "") : save.state === "failed" ? t.reply.autosaveFailed : ""}
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" disabled={blocked} onClick={() => copy("subject")} className={`${buttonSecondary} py-3 disabled:opacity-50`}>
            {copied === "subject" ? t.reply.copied : t.reply.copySubject}
          </button>
          <button type="button" disabled={blocked} onClick={() => copy("body")} className={`${buttonSecondary} py-3 disabled:opacity-50`}>
            {copied === "body" ? t.reply.copied : t.reply.copyBody}
          </button>
        </div>
        {mailReady && (
          <>
            <button type="button" id="r-send" disabled={blocked || sending.busy || record.busy} onClick={() => void sendDirect()} className={`${buttonPrimary} block w-full py-3 text-center text-[15px] disabled:opacity-50`}>
              {sending.busy ? t.reply.sending : t.reply.sendDirect}
            </button>
            <p className="text-[12px] text-muted">{t.reply.sendDirectNote(inq.requester.email)}</p>
            {sending.error && (
              <p role="alert" className="rounded-control border border-[#e0a0a0] bg-[#fdeeee] px-3 py-2 text-[13px]">
                {sending.error}
              </p>
            )}
          </>
        )}
        {/* 送信元が無いとき・送れなかったときの予備: メールアプリで開いて送り、戻って記録する */}
        {blocked ? (
          <button type="button" id="r-open-mail" disabled className={`${mailReady ? buttonSecondary : buttonPrimary} block w-full py-3 text-center text-[15px] opacity-50`}>
            {t.reply.openMail}
          </button>
        ) : (
          <a id="r-open-mail" href={mailtoLink(inq.requester.email, subject, body)} onClick={markPending} className={`${mailReady ? buttonSecondary : buttonPrimary} block py-3 text-center text-[15px]`}>
            {t.reply.openMail}
          </a>
        )}
        <p className="text-[12px] text-muted">{t.reply.openMailNote}</p>
        <button
          type="button"
          disabled={blocked}
          onClick={() => {
            markPending();
            setAskSent(true);
          }}
          className="justify-self-start text-[13px] text-navy underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t.reply.markSent}
        </button>
      </div>
    </Card>
  );
}
