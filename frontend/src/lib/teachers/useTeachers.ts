"use client";
// 講師の一覧を読む（講師検索・プロフィール・トップの簡易検索で共通。決定 0014）。
// - 最初の描画（静的書き出しの HTML）はプレビューのデモ講師だけ。本番は空で、読み込み中の表示になる
// - 1 回のページ表示で 1 回だけ読む（同じページの複数の部品で共有する）
import { useEffect, useState } from "react";
import { demoTeachers, type Teacher } from "@/data/teachers";
import { fetchPublishedTeachers } from "./runtime";

export type TeachersState = {
  /** loading: 読み込み中 / ready: 読めた / error: 読めなかった / offline: 未接続（Supabase の設定なし） */
  status: "loading" | "ready" | "error" | "offline";
  teachers: readonly Teacher[];
  retry: () => void;
};

let shared: Promise<Teacher[] | "not_connected" | null> | null = null;

export function useTeachers(): TeachersState {
  const [status, setStatus] = useState<TeachersState["status"]>("loading");
  const [live, setLive] = useState<readonly Teacher[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!shared) shared = fetchPublishedTeachers();
    shared.then((r) => {
      if (!alive) return;
      if (r === "not_connected") {
        setStatus("offline");
      } else if (r === null) {
        shared = null; // 次の「もう一度読み込む」で読み直す
        setStatus("error");
      } else {
        setLive(r);
        setStatus("ready");
      }
    });
    return () => {
      alive = false;
    };
  }, [attempt]);

  return {
    status,
    // 掲載中の講師のあとに、プレビューだけデモ講師を並べる（本番の demoTeachers は空）
    teachers: [...live, ...demoTeachers],
    retry: () => {
      setStatus("loading");
      setAttempt((n) => n + 1);
    },
  };
}
