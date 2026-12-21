"use client";

// 確定のときのレッスン場所（2026-12-19 運営者の指示）。
// 「自宅」か「その他」の2択で、基本は自宅。その他は管理人が場所の名前や住所を打ち、打ったものは覚えて次から選べる（確定したときにサーバーが覚える）。
// 自宅の文章は「生徒管理」の設定の画面で登録する（住所はリポジトリに置かない）。未登録のまま自宅は選べない
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin } from "../AdminContext";
import { adminRoutes, inputClass } from "../ui";
import { lessonAdminCopy } from "./copy";
import type { LessonPlaceChoice, SavedPlace } from "./types";

/** 選んだ場所で確定してよいか（自宅は登録済み、その他は空でない） */
export function placeReady(p: LessonPlaceChoice, home: string | null): boolean {
  return p.kind === "home" ? !!home?.trim() : p.text.trim().length > 0;
}

export default function PlacePicker({ idPrefix, value, onChange, onHome }: { idPrefix: string; value: LessonPlaceChoice; onChange: (v: LessonPlaceChoice) => void; onHome?: (home: string | null) => void }) {
  const { locale, repo } = useAdmin();
  const t = lessonAdminCopy(locale).place;
  const [home, setHome] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<SavedPlace[]>([]);
  const otherText = value.kind === "other" ? value.text : "";

  useEffect(() => {
    if (!repo) return;
    let alive = true;
    Promise.all([repo.lessons.getLessonHome().catch(() => null), repo.lessons.listPlaces().catch(() => [])]).then(([h, list]) => {
      if (!alive) return;
      setHome(h);
      setSaved(list);
      setLoaded(true);
      onHome?.(h);
    });
    return () => {
      alive = false;
    };
    // onHome は親が渡す固定の関数。読み直しは repo が変わったときだけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  const option = (on: boolean) => `flex min-h-[44px] items-center gap-2 rounded-control border px-3 text-[15px] ${on ? "border-navy bg-navy/5 font-semibold" : "border-line bg-card"}`;

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-[12px] font-semibold text-muted">{t.title}</legend>
      <label className={option(value.kind === "home")}>
        <input type="radio" name={`${idPrefix}-place`} checked={value.kind === "home"} onChange={() => onChange({ kind: "home" })} className="h-5 w-5 accent-navy" />
        {t.home}
      </label>
      {value.kind === "home" && loaded && (
        home ? (
          <p className="whitespace-pre-wrap rounded-control bg-subtle px-3 py-2 text-[13px]">{home}</p>
        ) : (
          <p role="alert" className="text-[13px] font-semibold text-[#8a1c1c]">
            {t.homeMissing}{" "}
            <Link href={`${adminRoutes.studentSettings}#lesson-home`} className="underline">
              {t.homeSet}
            </Link>
          </p>
        )
      )}
      <label className={option(value.kind === "other")}>
        <input type="radio" name={`${idPrefix}-place`} checked={value.kind === "other"} onChange={() => onChange({ kind: "other", text: otherText })} className="h-5 w-5 accent-navy" />
        {t.other}
      </label>
      {value.kind === "other" && (
        <div className="grid gap-2 pl-1">
          {saved.length > 0 && (
            <div className="grid gap-1">
              <p className="text-[12px] text-muted">{t.saved}</p>
              <ul className="flex flex-wrap gap-2">
                {saved.map((p) => (
                  <li key={p.id} className="flex items-center rounded-full border border-line bg-card">
                    <button type="button" aria-pressed={otherText.trim() === p.label} onClick={() => onChange({ kind: "other", text: p.label })} className={`min-h-[40px] rounded-full px-3 text-[14px] ${otherText.trim() === p.label ? "bg-navy text-white" : ""}`}>
                      {p.label.split("\n")[0]}
                    </button>
                    <button
                      type="button"
                      aria-label={t.forget(p.label.split("\n")[0])}
                      onClick={async () => {
                        await repo?.lessons.hidePlace(p.id).catch(() => undefined);
                        setSaved((xs) => xs.filter((x) => x.id !== p.id));
                      }}
                      className="min-h-[40px] min-w-[40px] rounded-full text-[14px] text-muted"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <label htmlFor={`${idPrefix}-place-text`} className="text-[12px] font-semibold text-muted">
            {t.otherLabel}
          </label>
          <textarea id={`${idPrefix}-place-text`} rows={2} maxLength={300} value={otherText} placeholder={t.otherPlaceholder} onChange={(e) => onChange({ kind: "other", text: e.target.value })} className={`${inputClass} text-[16px] text-ink`} />
          <p className="text-[12px] text-muted">{t.otherHelp}</p>
        </div>
      )}
    </fieldset>
  );
}
