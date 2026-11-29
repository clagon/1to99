import Link from "next/link";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-4 sm:p-6">
      <div className="pop-card p-6 sm:p-8 max-w-md w-full text-center space-y-5">
        <div className="inline-flex items-center justify-center pop-badge bg-secondary px-4 py-1 font-display text-sm font-bold tracking-wider">
          404 NOT FOUND
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-black">
            ページが見つかりませんでした
          </h1>
          <p className="text-xs sm:text-sm font-medium text-ink-muted leading-relaxed">
            お探しのページは移動または削除された可能性があります。URLをご確認のうえ、トップページからルームを作成・参加してください。
          </p>
        </div>

        <Link
          href="/"
          className="pop-button inline-flex items-center justify-center gap-2 bg-brand text-white px-6 py-3 text-sm"
        >
          <Home className="w-4 h-4" />
          トップページに戻る
        </Link>
      </div>
    </main>
  );
}
