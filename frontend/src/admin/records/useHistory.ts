"use client";

import { useAdminData } from "../AdminContext";
import { lastDays } from "../aggregate";
import type { AdminRepository } from "../repository";
import { fillDays, historyWindows, type DailyTraffic } from "./records";

/** 数え始めから今日までの、日ごとの実数。未接続・GA4 のエラーのときは null（記録の板を出さない。一部だけで「最高」と言わない） */
async function loadHistory(repo: AdminRepository, today: string): Promise<DailyTraffic[] | null> {
  const parts = await Promise.all(historyWindows(today).map((w) => repo.trafficTotals(w.from, w.to).catch(() => null)));
  if (parts.some((p) => p === null)) return null;
  const days = fillDays(parts.flatMap((p) => p?.daily ?? []), today);
  return days.length ? days : null;
}

export function useTrafficHistory() {
  const today = lastDays(new Date(), 1)[0];
  const r = useAdminData((repo) => loadHistory(repo, today), [today]);
  return { loading: r.status === "loading" && r.data === undefined, days: r.data ?? null };
}
