import Container from "@/components/layout/Container";
import { withBasePath } from "@/lib/paths";

type Img = { src: string; width: number; height: number; focus?: string };

// 下層ページの見出し（画像＋ページタイトル＋説明）。ContentPage・演奏依頼の見出しと同じ寸法にそろえる:
// 幅は wide、画像は PC 6:1・スマホ 3:1、タイトルは 24px（PC 30px）、上下の余白は py-8（PC py-12 の上側）
export default function PageHero({ image, alt, title, lead, children }: { image: Img; alt: string; title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <Container width="wide" className="pt-8 lg:pt-12">
      <div className="overflow-hidden rounded-card border border-line bg-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
        <img
          src={withBasePath(image.src)}
          width={image.width}
          height={image.height}
          alt={alt}
          decoding="async"
          style={image.focus ? { objectPosition: image.focus } : undefined}
          className="aspect-[3/1] w-full object-cover sm:aspect-[6/1]"
        />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {lead && <p className="mt-3 max-w-3xl text-sm leading-relaxed sm:text-base">{lead}</p>}
          {children}
        </div>
      </div>
    </Container>
  );
}
