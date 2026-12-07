import type { Metadata } from "next";
import PageHero from "@/components/layout/PageHero";
import TunerMetronome from "@/components/tools/TunerMetronome";
import { getDictionary } from "@/data/dictionaries";
import { pageBanners } from "@/data/images";
import { toolPaths } from "@/data/tools";
import { isLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).tools.tuner;
  return pageMetadata({ locale, path: toolPaths.tuner, title: t.pageTitle, description: t.lead });
}

// 無料のチューナー（基準音）・メトロノーム。音はすべてブラウザの中で作り、サーバーには何も送らない
export default async function TunerPage({ params }: Props) {
  const { locale } = await params;
  const t = getDictionary(locale as Locale).tools.tuner;
  return (
    <PageHero image={pageBanners.tuner} alt="" title={t.pageTitle} lead={t.lead}>
      <TunerMetronome copy={t} />
    </PageHero>
  );
}
