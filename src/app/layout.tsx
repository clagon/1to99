import type { Metadata } from "next";
import { Fredoka, Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";

const zenMaru = Zen_Maru_Gothic({
  subsets: ["latin"],
  weight: ["500", "700", "900"],
  variable: "--font-zen-maru",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-fredoka",
});

export const metadata: Metadata = {
  title: "1to 99 | 価値観すり合わせ協力ボードゲーム",
  description: "1〜99の数字を言葉で例えて小さい順に出し合うオンライン・対面対応パーティーゲーム",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }],
    shortcut: "/favicon.png",
    apple: "/favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${zenMaru.variable} ${fredoka.variable}`}>
      <body className="min-h-dvh antialiased selection:bg-secondary selection:text-ink">
        {children}
      </body>
    </html>
  );
}
