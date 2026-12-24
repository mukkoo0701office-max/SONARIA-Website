import Link from "next/link";
import { getDictionary } from "@/data/dictionaries";
import { navItemHref } from "@/data/navigation";
import type { Locale } from "@/lib/i18n";

// トップのチューナー・メトロノームのバナー（2026-12-24 運営者の指示。docs/decisions/0034）。型: ホバーリフト（card-lift）。
// サイトの淡い面に、白いカードで大きな「A・442 Hz」「120 BPM」を並べ、文字を読む前に何の道具か分かるようにする。
// この値は、行き先のページを開いた直後の表示と同じ値（components/tools/TunerMetronome の初期値）。
// ここでは音を鳴らさない飾りなので、読み上げには出さない。バナー全体が 1 つのリンク
export default function TunerBanner({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.homeTuner;
  const panel = "rounded-card border border-line bg-card px-3 py-4 text-center sm:py-6";
  return (
    <section aria-labelledby="tuner-banner" data-reveal="">
      <Link
        href={navItemHref("tuner", locale)}
        className="card-lift block overflow-hidden rounded-card border border-line"
      >
        {/* 淡い面は季節の色の移り変わり（season-colors.css の transition）を持つので、浮く動きを持つ外側のリンクとは分ける */}
        <div className="grid gap-4 bg-paper p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 sm:p-8 lg:gap-x-12 lg:px-10">
          <div className="min-w-0 sm:self-end">
            <h2 id="tuner-banner" className="font-brand text-[22px] leading-snug text-navy max-[359px]:text-[20px] sm:text-[28px]">
              {dict.tools.tuner.pageTitle}
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed [text-wrap:pretty] [word-break:auto-phrase] sm:text-[15px]">{t.body}</p>
          </div>

          <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:w-[300px] sm:self-center lg:w-[420px] lg:gap-4">
            <div className={panel}>
              <p className="text-[40px] font-semibold leading-none tracking-tight text-navy lg:text-[56px]">A</p>
              <p className="mt-2 text-[13px] font-semibold tabular-nums text-muted">442 Hz</p>
            </div>
            <div className={panel}>
              <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-navy lg:text-[56px]">120</p>
              <p className="mt-2 text-[13px] font-semibold text-muted">BPM</p>
            </div>
          </div>

          <span className="tactile inline-flex min-h-11 w-fit items-center justify-center gap-2 self-start rounded-button border border-navy bg-navy px-5 text-[14px] font-semibold text-white">
            {t.cta}
            <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </section>
  );
}
