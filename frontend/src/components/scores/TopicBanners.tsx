"use client";

import type { Dictionary } from "@/data/dictionaries/types";
import { topicIds, topicPhotoOf, topicPhotos, type TopicId, type TopicPhoto } from "@/data/scores/topics";
import { withBasePath } from "@/lib/paths";

/** 辞書の名前から、折り返しの印（\u200b・\u00ad）を取った物 */
export const plainTopicName = (name: string): string => name.replace(/[\u200b\u00ad]/g, "");

// 写真の置き方。高さ（84px・sm から 104px）に合わせ、下と左は枠で切れる
const photoClass: Record<TopicPhoto, string> = {
  violin: "left-3 top-[-16%] h-[150%] w-auto rotate-[24deg] sm:left-4",
  // スマホは名前の場所を空けるため、少し左へ寄せる
  cello: "-left-5 top-0 h-full w-auto sm:left-0",
  piano: "-left-4 top-0 h-full w-auto [mask-image:linear-gradient(to_right,#000_30%,transparent_85%)] sm:left-0 sm:[mask-image:linear-gradient(to_right,#000_35%,transparent_82%)]",
};

// 楽譜検索の「編成から選ぶ」入口（2026-12-24 運営者の指示。docs/decisions/0027）。
// 旧サイトで親しまれていた、編成ごとに色の違う写真の入口を、角の丸いバナーにした物。型: ホバーリフト（card-lift。globals.css）。
// - 押すと、その編成の楽譜だけになり、下の一覧へ移る。もう一度押すと外れる
// - スマホは 2 列（先頭の弦楽四重奏だけ横いっぱい）、640px から 3 列
// - 選んでいることは、色だけでなく枠・印（✓）・aria-pressed でも示す
export default function TopicBanners({ t, value, counts, onSelect }: { t: Dictionary["scores"]; value: "all" | TopicId; counts: ReadonlyMap<string, number>; onSelect: (v: "all" | TopicId) => void }) {
  return (
    <section aria-labelledby="score-topics" className="my-5">
      <h2 id="score-topics" className="text-[15px] font-bold">
        {t.topicHeading}
      </h2>
      <ul className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {topicIds.map((id, i) => {
          const pressed = value === id;
          const n = counts.get(id) ?? 0;
          const kind = topicPhotoOf(id);
          const photo = topicPhotos[kind];
          return (
            <li key={id} className={i === 0 ? "col-span-2 sm:col-span-1" : undefined}>
              <button
                type="button"
                aria-pressed={pressed}
                disabled={n === 0 && !pressed}
                onClick={() => onSelect(pressed ? "all" : id)}
                className={`topic-${id} topic-surface card-lift relative block h-[84px] w-full overflow-hidden rounded-banner border text-right disabled:pointer-events-none disabled:opacity-50 sm:h-[104px]`}
              >
                {/* 飾りの写真（何の入口かは右の文字で伝える） */}
                <img src={withBasePath(photo.src)} alt="" width={photo.width} height={photo.height} decoding="async" className={`pointer-events-none absolute max-w-none ${photoClass[kind]}`} />
                {/* 選んだ印の枠。指を乗せたときの影（card-lift）やフォーカスの枠と取り合わないよう、内側に重ねる */}
                {pressed && <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] border-[3px] border-[color:var(--topic-ink)]" />}
                <span className="absolute inset-y-0 right-3 flex max-w-[64%] flex-col items-end justify-center gap-1 max-[359px]:right-2.5 max-[359px]:max-w-[70%] sm:right-4">
                  {/* 幅 360px 未満のスマホは「ヴァイオリン」が 1 行に収まる大きさにする */}
                  <span className="text-[14px] font-bold leading-[1.35] [word-break:keep-all] max-[359px]:text-[12px] sm:text-[15px]">{t.topicOptions[id]}</span>
                  <span className="text-[12px] font-semibold tabular-nums">
                    {pressed && <span aria-hidden="true">✓ </span>}
                    {t.topicCount(n)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
