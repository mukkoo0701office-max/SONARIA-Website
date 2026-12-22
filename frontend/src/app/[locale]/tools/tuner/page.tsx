import type { Metadata } from "next";
import AdSenseSlot from "@/components/ads/AdSenseSlot";
import TunerMetronome from "@/components/tools/TunerMetronome";
import { getDictionary } from "@/data/dictionaries";
import { pageBanners } from "@/data/images";
import { toolPaths } from "@/data/tools";
import { isLocale, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).tools.tuner;
  return pageMetadata({ locale, path: toolPaths.tuner, title: t.pageTitle, description: t.lead });
}

// 無料のチューナー・メトロノーム。音はすべてブラウザの中で作り、サーバーには何も送らない。
// 2026-12-07 運営者の指示: このページだけ Apple の最新 OS のような見た目にする。
// ホールの写真を大きくぼかして敷き、その上にすりガラスの面を重ねる（ほかのページの PageHero は使わない）
export default async function TunerPage({ params }: Props) {
  const { locale } = await params;
  const t = getDictionary(locale as Locale).tools.tuner;
  return (
    <div className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <img src={withBasePath(pageBanners.tuner.src)} alt="" className="h-full w-full scale-125 object-cover opacity-80 blur-3xl" />
        {/* 写真の上に白い幕を重ねる。見出しと説明は写真の上に直に載るので、写真のどんなに暗い所でも 4.5:1 以上になる濃さ（75%）から始め、下はページの地（白）に溶かす */}
        <div className="absolute inset-0 bg-gradient-to-b from-page/75 via-page/80 to-page" />
      </div>
      <div className="mx-auto max-w-5xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight text-navy sm:text-[40px]">{t.pageTitle}</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed">{t.lead}</p>
        <div className="mt-7">
          <TunerMetronome copy={t} />
        </div>
        {/* 広告は操作部から離し、下のシェアボタンとも間をあける（広告の枠に区切り線があるため、ここでは線を引かない） */}
        <div className="mb-10 mt-12">
          <AdSenseSlot unit="tools-tuner-bottom" t={getDictionary(locale as Locale).library.adsense} />
        </div>
      </div>
    </div>
  );
}
