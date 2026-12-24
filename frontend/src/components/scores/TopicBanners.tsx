"use client";

import { Chevron } from "@/components/search/Disclosure";
import type { Dictionary } from "@/data/dictionaries/types";
import { topicIds, topicPhotoOf, topicPhotos, type TopicId, type TopicPhoto } from "@/data/scores/topics";
import { withBasePath } from "@/lib/paths";

// 写真の置き方。高さ（84px・sm から 104px）に合わせ、下と左は枠で切れる。スマホは名前の場所を空けるため左へ寄せる
const photoClass: Record<TopicPhoto, string> = {
  violin: "left-0 top-[-16%] h-[150%] w-auto rotate-[24deg] sm:left-4",
  cello: "-left-8 top-0 h-full w-auto sm:left-0",
  piano: "-left-6 top-0 h-full w-auto sm:left-0",
};
// 名前の下に写真が来ないよう、写真は右へ行くほど薄くして消す（長い名前・幅 320px のスマホ・6 言語でも読めるように）
const photoFade: Record<TopicPhoto, string> = {
  violin: "[mask-image:linear-gradient(to_right,#000_30%,transparent_56%)] sm:[mask-image:linear-gradient(to_right,#000_44%,transparent_72%)]",
  cello: "[mask-image:linear-gradient(to_right,#000_30%,transparent_56%)] sm:[mask-image:linear-gradient(to_right,#000_40%,transparent_62%)]",
  // 鍵盤は横に広く続くので、いちばん早く消す
  piano: "[mask-image:linear-gradient(to_right,#000_24%,transparent_52%)] sm:[mask-image:linear-gradient(to_right,#000_28%,transparent_56%)]",
};

// 楽譜検索の「編成から選ぶ」入口（2026-12-24 運営者の指示。docs/decisions/0027）。
// 旧サイトで親しまれていた、編成ごとに色の違う写真の入口を、角の丸いバナーにした物。型: ホバーリフト（card-lift。globals.css）。
// - 押すと、その名前が検索欄に入り、その編成の楽譜だけになる。もう一度押すと外れる（docs/decisions/0032）
// - 条件が入っている間は見出しだけに畳み（folded）、検索欄のすぐ下に結果を出す。見出しを押すと開いて、別の編成に替えられる
// - スマホは 2 列（先頭の弦楽四重奏だけ横いっぱい）、640px から 3 列
// - 選んでいることは、色だけでなく枠・印（✓）・aria-pressed でも示す
// - selectedCount は、選んでいる入口に出す件数（下の一覧の件数と必ず同じにする）
type Props = {
  t: Dictionary["scores"];
  value: "all" | TopicId;
  counts: ReadonlyMap<string, number>;
  selectedCount: number;
  onSelect: (v: "all" | TopicId) => void;
  folded: boolean;
  open: boolean; // 畳んでいるときに、押して開いているか
  onToggle: () => void;
  headingLevel?: 2 | 3; // 上に h2 の見出しがある画面（トップ）では 3
};

export default function TopicBanners({ t, value, counts, selectedCount, onSelect, folded, open, onToggle, headingLevel = 2 }: Props) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <section aria-labelledby="score-topics" className={folded ? "mb-1 mt-3" : "my-5"}>
      <Heading className="text-[15px] font-bold">
        {folded ? (
          <button
            type="button"
            id="score-topics"
            aria-expanded={open}
            aria-controls="score-topic-list"
            onClick={onToggle}
            className="tactile flex min-h-[44px] w-full items-center justify-between gap-2 border-y border-line text-left text-ink hover:text-navy"
          >
            {t.topicHeading}
            <Chevron open={open} />
          </button>
        ) : (
          <span id="score-topics">{t.topicHeading}</span>
        )}
      </Heading>
      <ul id="score-topic-list" className={folded && !open ? "hidden" : "mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"}>
        {topicIds.map((id, i) => {
          const pressed = value === id;
          const n = pressed ? selectedCount : (counts.get(id) ?? 0);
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
                <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${photoFade[kind]}`}>
                  {/* 横いっぱいの先頭は場所に余裕があるので、楽器を枠で切らない */}
                  <img src={withBasePath(photo.src)} alt="" width={photo.width} height={photo.height} loading="lazy" decoding="async" className={`absolute max-w-none ${photoClass[kind]} ${i === 0 ? "translate-x-4 sm:translate-x-0" : ""}`} />
                </span>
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
