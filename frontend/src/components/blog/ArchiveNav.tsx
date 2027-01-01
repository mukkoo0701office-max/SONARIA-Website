import Link from "next/link";
import { blogArchive, blogCopy, blogPaths } from "@/data/blog";
import { monthLabel } from "@/lib/blog";
import { localizedPath } from "@/lib/i18n";

// 月ごとの記事（年を押すと月が開く）。増え続けるので年ごとに畳み、開いておくのは今見ている年（無ければいちばん新しい年）だけ
export default function ArchiveNav({ current }: { current?: string }) {
  const openYear = current ? Number(current.slice(0, 4)) : blogArchive[0]?.year;
  return (
    <section aria-labelledby="blog-archive" className="mt-10">
      <h2 id="blog-archive" data-reveal="" className="heading-rule text-[18px] font-bold leading-snug text-navy sm:text-xl">
        {blogCopy.archive}
      </h2>
      <div className="mt-4 border-t border-line">
        {blogArchive.map((y) => (
          <details key={y.year} open={y.year === openYear} className="group border-b border-line">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-button text-[15px] font-bold hover:bg-paper [&::-webkit-details-marker]:hidden">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 flex-none text-navy transition-transform group-open:rotate-90 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 6l6 6-6 6" />
              </svg>
              {y.year}年<span className="text-[13px] font-normal text-muted">{blogCopy.count(y.count)}</span>
            </summary>
            <ul className="flex flex-wrap gap-2 pb-4 pt-1">
              {y.months.map((m) => {
                const here = m.id === current;
                return (
                  <li key={m.id}>
                    <Link
                      href={localizedPath("ja", blogPaths.month(m.id))}
                      aria-current={here ? "page" : undefined}
                      aria-label={`${monthLabel(m)}（${blogCopy.count(m.posts.length)}）`}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[14px] ${here ? "border-navy bg-navy font-semibold text-white" : "border-line bg-card text-navy hover:bg-subtle"}`}
                    >
                      {m.month}月<span className={`text-[12px] ${here ? "text-white" : "text-muted"}`}>{blogCopy.count(m.posts.length)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
