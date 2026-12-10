"use client";

// 個人向けのページの「載せたい内容を選んでみる」。標準に含む内容と、追加のお見積もりになる内容を並べ、
// 選んだ内容が標準の料金に収まるかをその場で示す。表示のためだけの選択で、どこにも送信しない（申込フォームの送信データは変えない）。
// 文言は data/webSales.ts の contents から受け取る（部品は文言を持たない）
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md（チップは pill・選択中はネイビー）
import Link from "next/link";
import { useState } from "react";
import Chip from "@/components/ui/Chip";

type Props = {
  standardHeading: string;
  standard: readonly string[];
  extraHeading: string;
  extra: readonly string[];
  hint: string;
  allStandard: string;
  hasExtra: string;
  extraLink: string;
  extraHref: string;
};

export default function ContentPicker({ standardHeading, standard, extraHeading, extra, hint, allStandard, hasExtra, extraLink, extraHref }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (x: string) => setPicked((p) => (p.includes(x) ? p.filter((y) => y !== x) : [...p, x]));
  const anyExtra = picked.some((x) => extra.includes(x));

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-[2fr_1fr]">
      <div role="group" aria-labelledby="ws-contents-standard">
        <h3 id="ws-contents-standard" className="text-[14px] font-bold">
          {standardHeading}
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {standard.map((x) => (
            <Chip key={x} size="lg" pressed={picked.includes(x)} onClick={() => toggle(x)}>
              {x}
            </Chip>
          ))}
        </div>
      </div>
      <div role="group" aria-labelledby="ws-contents-extra">
        <h3 id="ws-contents-extra" className="text-[14px] font-bold">
          {extraHeading}
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {extra.map((x) => (
            <Chip key={x} size="lg" pressed={picked.includes(x)} onClick={() => toggle(x)}>
              {x}
            </Chip>
          ))}
        </div>
      </div>
      {/* 結果は読み上げにも伝える。何も選んでいないときは使い方だけ */}
      <div aria-live="polite" className="rounded-control border border-line bg-paper p-4 text-[14px] leading-relaxed md:col-span-2">
        {picked.length === 0 && <p className="text-muted">{hint}</p>}
        {picked.length > 0 && !anyExtra && <p className="font-semibold text-navy">{allStandard}</p>}
        {anyExtra && (
          <p>
            {hasExtra}{" "}
            <Link href={extraHref} className="font-semibold text-navy underline">
              {extraLink}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
