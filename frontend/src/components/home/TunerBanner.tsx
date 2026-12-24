import Link from "next/link";
import { getDictionary } from "@/data/dictionaries";
import { pageBanners } from "@/data/images";
import { navItemHref } from "@/data/navigation";
import type { Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";

// トップのチューナー・メトロノームのバナー（2026-12-24 運営者の指示。docs/decisions/0034）。型: ホバーリフト（card-lift）。
// 見た目は行き先のページ（app/[locale]/tools/tuner）と同じ：ぼかしたホールの写真に白い幕を重ね、すりガラスの面を置く。
// 面の「A・442 Hz」「120 BPM」は、そのページを開いた直後の表示と同じ値（components/tools/TunerMetronome の初期値）。
// ここでは音を鳴らさない飾りなので、読み上げには出さない。バナー全体が 1 つのリンク
export default function TunerBanner({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.homeTuner;
  const panel = "rounded-banner border border-white/80 bg-white/80 px-3 py-4 text-center shadow-[0_12px_32px_-20px_rgb(var(--rgb-navy)/0.4)] sm:py-6";
  return (
    <section aria-labelledby="tuner-banner" data-reveal="">
      <Link
        href={navItemHref("tuner", locale)}
        className="card-lift group relative isolate grid gap-4 overflow-hidden rounded-card border border-line bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 sm:p-8 lg:gap-x-12 lg:px-10"
      >
        <span aria-hidden="true" className="absolute inset-0 -z-10">
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img src={withBasePath(pageBanners.tuner.src)} alt="" width={pageBanners.tuner.width} height={pageBanners.tuner.height} loading="lazy" decoding="async" className="h-full w-full scale-125 object-cover opacity-80 blur-2xl" />
          {/* 白い幕は行き先のページと同じ 75%（写真のどんなに暗い所でも、上の文字が 4.5:1 以上になる濃さ） */}
          <span className="absolute inset-0 bg-page/75" />
        </span>

        <div className="min-w-0 sm:self-end">
          <h2 id="tuner-banner" className="font-brand text-[22px] leading-snug text-navy max-[359px]:text-[20px] sm:text-[28px]">
            {dict.tools.tuner.pageTitle}
          </h2>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed sm:text-[15px]">{t.body}</p>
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

        <span className="tactile inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-navy bg-navy px-5 text-[14px] font-semibold text-white sm:w-fit sm:self-start">
          {t.cta}
          <span aria-hidden="true">→</span>
        </span>
      </Link>
    </section>
  );
}
