"use client";

// ホームページ制作のキャンペーン（docs/web-business/02 §2.9）。
// - WebCampaignCard: 「料金」の画面の欄。段階ごとの 受付済み／お手続き中／残り と売上、枠の一覧、受付の停止・再開、定員・通常価格の変更、操作の履歴
// - WebSlotPanel: 案件の詳細の欄。枠の状態・期限・延長（1 回）・範囲の確認済み・辞退／キャンセル／完了
// 操作はすべてデータベースの関数が検証し、履歴（キャンペーンは web_campaign_events、枠は案件の対応記録）を残す。
// 枠の延長・解放は、案件の中身を見ながら判断できるよう案件の詳細に置く（一覧からは案件へ移動する）
import Link from "next/link";
import { useState } from "react";
import { useAdmin, useAdminData } from "../../AdminContext";
import { fmtDate } from "../../i18n";
import type { Tone } from "../../theme";
import type { Inquiry, WebSlot, WebSlotStatus } from "../../types";
import { adminRoutes, Badge, buttonDanger, buttonPrimary, buttonSecondary, Card, Field, inputClass, LoadState, Table } from "../../ui";

const yen = (n: number) => `¥${n.toLocaleString("en-US")}`;
const slotTone: Record<WebSlotStatus, Tone> = { held: "warn", confirmed: "good", expired: "neutral", withdrawn: "neutral", cancelled: "neutral", consumed: "info" };

function Flash({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={`mt-2 rounded-control border px-3 py-2 text-[13px] ${message.ok ? "border-[#9fd9a9] bg-[#eefaf0]" : "border-[#e0a0a0] bg-[#fdeeee]"}`}>
      {message.text}
    </p>
  );
}

function errorText(e: unknown, map: Record<string, string>, fallback: string) {
  const m = e instanceof Error ? e.message : "";
  for (const [k, v] of Object.entries(map)) if (m.includes(k)) return v;
  return fallback;
}

export function WebCampaignCard() {
  const { t, locale, repo } = useAdmin();
  const w = t.web;
  const data = useAdminData((r) => r.getWebCampaign(), []);
  const c = data.data;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [capTier, setCapTier] = useState("");
  const [capValue, setCapValue] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");

  async function run(fn: () => Promise<void>) {
    if (!repo) return;
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      setMessage({ ok: true, text: w.saved });
      setNote("");
      data.reload();
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, w.errors, w.errors.generic) });
    } finally {
      setBusy(false);
    }
  }

  const active = (c?.tiers ?? []).filter((x) => x.active);
  const limited = active.filter((x) => x.capacity != null);
  const regular = active.find((x) => x.capacity == null);
  const capNum = /^\d+$/.test(capValue.trim()) ? Number(capValue.trim()) : null;
  const priceNum = /^\d+$/.test(price.trim().replace(/[,¥]/g, "")) ? Number(price.trim().replace(/[,¥]/g, "")) : null;

  return (
    <Card title={w.campaignTitle} id="web-campaign">
      <LoadState status={data.status} onRetry={data.reload}>
        {c && (
          <div className="grid gap-4 text-[14px]">
            <p className="text-[12px] text-muted">{w.campaignHelp}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={c.status === "open" ? "good" : "warn"}>{w.status[c.status]}</Badge>
              {c.status === "open" ? (
                <button type="button" disabled={busy} className={buttonSecondary} onClick={() => window.confirm(w.pauseConfirm) && run(() => repo!.setWebCampaignStatus("paused", note.trim() || undefined))}>
                  {w.pause}
                </button>
              ) : (
                <button type="button" disabled={busy} className={buttonPrimary} onClick={() => window.confirm(w.openConfirm) && run(() => repo!.setWebCampaignStatus("open", note.trim() || undefined))}>
                  {w.open}
                </button>
              )}
              <span className="text-[13px]">
                {w.revenue}: <span className="font-bold tabular-nums">{yen(c.revenueJpy)}</span>
              </span>
            </div>

            <Table
              head={
                <tr>
                  <th scope="col">{w.tier}</th>
                  <th scope="col" className="text-right">{w.price}</th>
                  <th scope="col" className="text-right">{w.confirmed}</th>
                  <th scope="col" className="text-right">{w.pending}</th>
                  <th scope="col" className="text-right">{w.remaining}</th>
                </tr>
              }
            >
              {c.tiers.map((x) => (
                <tr key={x.id} className={x.active ? "" : "text-muted"}>
                  <td>
                    {x.label} {!x.active && <Badge tone="neutral">{w.closedTier}</Badge>}
                  </td>
                  <td className="text-right tabular-nums">{yen(x.priceJpy)}</td>
                  <td className="text-right tabular-nums">{x.confirmed}</td>
                  <td className="text-right tabular-nums">{x.pending}</td>
                  <td className="text-right tabular-nums">{x.capacity == null ? w.unlimited : Math.max(x.capacity - x.confirmed - x.pending, 0)}</td>
                </tr>
              ))}
            </Table>

            <section aria-labelledby="web-slots">
              <h3 id="web-slots" className="text-[13px] font-bold">{w.slots}</h3>
              {c.slots.length === 0 ? (
                <p className="mt-1 text-[13px] text-muted">{w.noSlots}</p>
              ) : (
                <ul className="mt-1 grid gap-1.5">
                  {c.slots.map((s) => (
                    <li key={s.id} className="rounded-control border border-line px-3 py-2 text-[13px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={adminRoutes.inquiry(s.inquiryId)} className="font-semibold text-navy underline">
                          {s.receiptNo} {s.name}
                        </Link>
                        <span className="flex flex-wrap items-center gap-2">
                          {s.isTest && <Badge tone="info">{w.test}</Badge>}
                          <span>{s.tierLabel}</span>
                          <span className="tabular-nums">{yen(s.priceJpy)}</span>
                          <Badge tone={slotTone[s.status]}>{w.slotStatus[s.status]}</Badge>
                        </span>
                      </div>
                      {s.status === "held" && s.heldUntil && (
                        <p className="mt-0.5 text-[12px] text-muted">
                          {w.heldUntil}: {fmtDate(s.heldUntil, locale, true)} {s.extended && `（${w.extendedMark}）`}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <details className="rounded-control border border-line bg-paper p-3">
              <summary className="cursor-pointer text-[13px] font-bold">{w.capacityTitle}</summary>
              <div className="mt-2 grid gap-2">
                <p className="text-[12px] text-muted">{w.capacityHelp}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Field label={w.tier} htmlFor="web-cap-tier">
                    <select id="web-cap-tier" value={capTier} onChange={(e) => { setCapTier(e.target.value); setCapValue(String(limited.find((x) => x.id === e.target.value)?.capacity ?? "")); }} className={inputClass}>
                      <option value="">—</option>
                      {limited.map((x) => (
                        <option key={x.id} value={x.id}>{x.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={w.capacity} htmlFor="web-cap-value">
                    <input id="web-cap-value" inputMode="numeric" value={capValue} onChange={(e) => setCapValue(e.target.value)} aria-invalid={capValue !== "" && capNum == null} className={inputClass} />
                  </Field>
                </div>
                <button type="button" disabled={busy || !capTier || capNum == null} className={`${buttonSecondary} justify-self-start`} onClick={() => run(() => repo!.setWebTierCapacity(capTier, capNum as number, note.trim() || undefined))}>
                  {w.capacitySave}
                </button>
              </div>
            </details>

            {regular && (
              <details className="rounded-control border border-line bg-paper p-3">
                <summary className="cursor-pointer text-[13px] font-bold">{w.priceTitle}</summary>
                <div className="mt-2 grid gap-2">
                  <p className="text-[12px] text-muted">{w.priceHelp}</p>
                  <Field label={`${regular.label}（${yen(regular.priceJpy)}）`} htmlFor="web-regular-price">
                    <input id="web-regular-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={price !== "" && priceNum == null} className={inputClass} />
                  </Field>
                  <button
                    type="button"
                    disabled={busy || priceNum == null || priceNum < 1}
                    className={`${buttonSecondary} justify-self-start`}
                    onClick={() => window.confirm(w.priceConfirm.replace("{price}", yen(priceNum as number))) && run(async () => { await repo!.setWebRegularPrice(priceNum as number, note.trim() || undefined); setPrice(""); })}
                  >
                    {w.priceSave}
                  </button>
                </div>
              </details>
            )}

            <Field label={w.note} htmlFor="web-campaign-note">
              <input id="web-campaign-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={inputClass} />
            </Field>
            <Flash message={message} />

            {c.events.length > 0 && (
              <section aria-labelledby="web-history">
                <h3 id="web-history" className="text-[13px] font-bold">{w.history}</h3>
                <ul className="mt-1 grid gap-0.5 text-[12px]">
                  {c.events.map((e, i) => (
                    <li key={`${e.createdAt}-${i}`}>
                      <span className="tabular-nums text-muted">{fmtDate(e.createdAt, locale, true)}</span> {w.actions[e.action]}: {String(e.data.from ?? "—")} → {String(e.data.to ?? "—")}
                      {e.note && <span className="text-muted">（{e.note}）</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </LoadState>
    </Card>
  );
}

/** 案件の詳細: キャンペーンの枠 */
export function WebSlotPanel({ inquiry, onChanged }: { inquiry: Inquiry; onChanged: () => void }) {
  const { t, locale, repo } = useAdmin();
  const w = t.web;
  const slot = useAdminData((r) => r.getWebSlot(inquiry.id), [inquiry.id, inquiry.updatedAt]);
  const campaign = useAdminData((r) => r.getWebCampaign(), []);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const s: WebSlot | null | undefined = slot.data;
  const now = Date.now();
  const live = !!s && s.status === "held" && !!s.heldUntil && new Date(s.heldUntil).getTime() > now;
  const scopeConfirmed = !!inquiry.billing?.confirmed;

  async function run(fn: () => Promise<void>, confirmText?: string) {
    if (!repo || (confirmText && !window.confirm(confirmText))) return;
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      setReason("");
      setMessage({ ok: true, text: w.saved });
      slot.reload();
      onChanged();
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, w.slotErrors, w.slotErrors.generic) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={w.slotTitle} id="d-web-slot">
      <LoadState status={slot.status} empty={slot.status === "ready" && !s} onRetry={slot.reload}>
        {s && (
          <div className="grid gap-3 text-[14px]">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-muted">{w.slotTier}</dt>
              <dd>
                {s.tierLabel} <span className="font-bold tabular-nums">{yen(s.priceJpy)}</span>
              </dd>
              <dt className="text-muted">{w.slotStatusLabel}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <Badge tone={slotTone[s.status]}>{w.slotStatus[s.status]}</Badge>
                {s.isTest && <Badge tone="info">{w.test}</Badge>}
              </dd>
              {s.status === "held" && s.heldUntil && (
                <>
                  <dt className="text-muted">{w.heldUntil}</dt>
                  <dd>
                    {fmtDate(s.heldUntil, locale, true)} {s.extended && `（${w.extendedMark}）`}
                  </dd>
                </>
              )}
              {inquiry.billing?.confirmed && (
                <>
                  <dt className="text-muted">{w.confirmed_amount}</dt>
                  <dd className="tabular-nums">{yen(inquiry.billing.confirmed.amount)}</dd>
                </>
              )}
            </dl>
            <p className="text-[12px] text-muted">{inquiry.billing?.paymentMethod === "bank_transfer" ? (s.status === "confirmed" || s.status === "consumed" ? w.bankAccepted : w.bankHelp) : w.cardHelp}</p>

            {live && !scopeConfirmed && (
              <div className="rounded-control border border-line bg-paper p-3">
                <p className="text-[12px] text-muted">{w.confirmScopeHelp}</p>
                <button type="button" disabled={busy} className={`${buttonPrimary} mt-2`} onClick={() => run(() => repo!.confirmWebScope(s.id))}>
                  {w.confirmScope}
                </button>
              </div>
            )}
            {/* 銀行振込（後払い）の正式受付。範囲の確認のあとだけ。カードを選んだ人が変えたいときも、ここで変えられる */}
            {live && scopeConfirmed && (
              <div className="rounded-control border border-line bg-paper p-3">
                <p className="text-[12px] text-muted">{w.acceptBankHelp}</p>
                <button type="button" disabled={busy} className={`${inquiry.billing?.paymentMethod === "bank_transfer" ? buttonPrimary : buttonSecondary} mt-2`} onClick={() => run(() => repo!.acceptWebBank(s.id), w.acceptBankConfirm)}>
                  {w.acceptBank}
                </button>
              </div>
            )}
            {live && !s.extended && (
              <div>
                <p className="text-[12px] text-muted">{w.extendHelp.replace("{days}", String(campaign.data?.holdDays ?? 7))}</p>
                <button type="button" disabled={busy} className={`${buttonSecondary} mt-1`} onClick={() => run(() => repo!.extendWebSlot(s.id, reason.trim() || undefined))}>
                  {w.extend}
                </button>
              </div>
            )}

            {(s.status === "held" || s.status === "confirmed") && (
              <div className="grid gap-2 border-t border-line pt-3">
                <Field label={w.reason} htmlFor={`web-reason-${s.id}`}>
                  <input id={`web-reason-${s.id}`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className={inputClass} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {s.status === "held" && (
                    <button type="button" disabled={busy || !reason.trim()} className={buttonDanger} onClick={() => run(() => repo!.setWebSlotStatus(s.id, "withdrawn", reason.trim()), w.withdrawConfirm)}>
                      {w.withdraw}
                    </button>
                  )}
                  {s.status === "confirmed" && (
                    <>
                      <button type="button" disabled={busy} className={buttonSecondary} onClick={() => run(() => repo!.setWebSlotStatus(s.id, "consumed", reason.trim() || undefined), w.consumeConfirm)}>
                        {w.consume}
                      </button>
                      <button type="button" disabled={busy || !reason.trim()} className={buttonDanger} onClick={() => run(() => repo!.setWebSlotStatus(s.id, "cancelled", reason.trim()), w.cancelConfirm)}>
                        {w.cancel}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            <Flash message={message} />
          </div>
        )}
      </LoadState>
    </Card>
  );
}
