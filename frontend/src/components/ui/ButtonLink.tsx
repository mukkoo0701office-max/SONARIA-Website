import Link from "next/link";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  external?: boolean;
  /** Next のページではない静的ファイル（public/ の下）へのリンク。素の <a> で同じタブに開く。basePath は呼ぶ側で付ける */
  staticFile?: boolean;
};

// ボタンの見た目のリンク。external は新しいタブで外部サイトを開く
export default function ButtonLink({ href, children, variant = "primary", external = false, staticFile = false }: Props) {
  const className =
    variant === "primary"
      ? "tactile inline-flex min-h-12 items-center justify-center gap-1 rounded-button border border-navy bg-navy px-6 py-3 text-[14px] font-semibold text-white hover:bg-navy/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      : "tactile inline-flex min-h-12 items-center justify-center gap-1 rounded-button border border-navy/40 bg-card px-6 py-3 text-[14px] font-semibold text-navy hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  if (staticFile) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
