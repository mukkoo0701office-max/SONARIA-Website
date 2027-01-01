import Container from "@/components/layout/Container";
import { withBasePath } from "@/lib/paths";

type Img = { src: string; width: number; height: number; focus?: string };

// 下層ページの共通の枠（画像バナー＋ページタイトル＋説明＋本文）。ContentPage と同じ見た目にそろえる
// （2026-12-05 運営者の指示: 講師を探す・楽譜を探すのレイアウトを他のページと統一）:
// - 幅は wide の白いカード 1 枚。画像は PC 6:1・スマホ 3:1
// - 本文は中央寄せの max-w-3xl（ContentPage と同じ読みやすい幅）。検索・フォームなどの本文は children で受け取る
export default function PageHero({ image, alt, title, lead, children, before, bleed }: { image: Img; alt: string; title: string; lead?: string; children?: React.ReactNode; before?: React.ReactNode; bleed?: boolean }) {
  return (
    <Container width="wide" className={before ? "pb-8 lg:pb-12" : "py-8 lg:py-12"}>
      {/* パンくずなど、カードの上に置くもの */}
      {before && <div className="mb-4">{before}</div>}
      {/* bleed: 本文の中の一部を、カードの横いっぱい（100cqw）まで広げるページで付ける */}
      <article className={`overflow-hidden rounded-card border border-line bg-card ${bleed ? "[container-type:inline-size]" : ""}`}>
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
        <div className="mx-auto max-w-3xl p-6 sm:p-10">
          <h1 className="text-2xl leading-snug text-navy sm:text-[34px]">{title}</h1>
          {lead && <p className="mt-4 text-sm leading-relaxed sm:text-base">{lead}</p>}
          {children}
        </div>
      </article>
    </Container>
  );
}
