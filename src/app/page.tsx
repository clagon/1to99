import { HomeClient } from "@/components/home/HomeClient";

export default function HomePage() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        <header className="flex flex-col items-center text-center space-y-2">
          <img
            src="/logo.svg"
            alt="1to 99"
            className="h-20 sm:h-24 w-auto drop-shadow-[0_4px_0_rgba(30,27,46,0.12)]"
          />
          <h1 className="text-base sm:text-lg font-black text-ink leading-snug">
            オンライン・対面で遊べる数字×言葉の協力パーティーゲーム
          </h1>
          <p className="text-xs sm:text-sm font-bold text-ink-muted">
            1〜99の数字を言葉で例えて、小さい順に出し合おう！
          </p>
        </header>

        <HomeClient />
      </div>
    </main>
  );
}
