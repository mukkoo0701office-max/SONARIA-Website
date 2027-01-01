import Link from "next/link";
import { blogPaths } from "@/data/blog";
import { dateLabel, type BlogPost } from "@/lib/blog";
import { localizedPath } from "@/lib/i18n";

// 記事の一覧（1 本 1 段、細い線で区切る）。compact は入口用で、日付と題名だけ
export default function PostList({ posts, compact = false }: { posts: readonly BlogPost[]; compact?: boolean }) {
  return (
    <ul className="mt-4 border-t border-line">
      {posts.map((p) => (
        <li key={p.slug} className="border-b border-line">
          <Link href={localizedPath("ja", blogPaths.post(p.slug))} className={`group block rounded-button hover:bg-paper ${compact ? "py-3" : "py-4"}`}>
            <time dateTime={p.date} className="block text-[13px] tabular-nums text-muted">
              {dateLabel(p.date)}
            </time>
            <span className={`mt-1 block font-bold leading-snug [word-break:auto-phrase] text-navy group-hover:underline ${compact ? "text-[15px]" : "text-[16px] sm:text-[17px]"}`}>{p.title}</span>
            {!compact && <span className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed">{p.summary}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
