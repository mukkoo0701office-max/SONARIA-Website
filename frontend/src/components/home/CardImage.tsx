import { withBasePath } from "@/lib/paths";
import type { CardPhoto } from "@/data/images";

// トップの主要カード（楽譜を探す・講師を探す）の写真。WebP と JPEG を幅に応じて出し分ける。
// スマホ: カードの上に横 2:1。PC: カードの左の列いっぱい（高さはカードに合わせる）
// 縦横のサイズを指定して読み込み中のずれ（CLS）を防ぐ。画面の下にあるので遅延読み込み
export default function CardImage({ photo, alt }: { photo: CardPhoto; alt: string }) {
  const sizes = `(min-width: 1024px) ${photo.wideSizes ?? "400px"}, 100vw`;
  const set = (ext: "webp" | "jpg") => `${withBasePath(`${photo.base}-640.${ext}`)} 640w, ${withBasePath(`${photo.base}.${ext}`)} ${photo.width}w`;
  return (
    <picture className="block lg:h-full">
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
      <img
        src={withBasePath(`${photo.base}.jpg`)}
        srcSet={set("jpg")}
        sizes={sizes}
        width={photo.width}
        height={photo.height}
        alt={alt}
        loading="lazy"
        decoding="async"
        style={photo.focus ? { objectPosition: photo.focus } : undefined}
        className="aspect-[2/1] w-full object-cover lg:aspect-auto lg:h-full"
      />
    </picture>
  );
}
