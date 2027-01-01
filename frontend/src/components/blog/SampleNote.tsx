import { blogCopy, isSampleBlog } from "@/data/blog";

// 見本の記事を出しているときの断り書き（確認用のビルドだけ）
export default function SampleNote() {
  if (!isSampleBlog) return null;
  return (
    <p role="note" className="mb-4 rounded-button border border-line bg-paper px-4 py-3 text-[13px] leading-relaxed">
      {blogCopy.sample}
    </p>
  );
}
