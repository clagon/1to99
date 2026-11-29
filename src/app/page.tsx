import {
  EyeOff,
  HelpCircle,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { HomeClient } from "@/components/home/HomeClient";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const HOW_TO_PLAY_STEPS = [
  {
    step: "1",
    badgeClass: "bg-primary text-white",
    title: "ルーム作成・招待",
    description:
      "ニックネームを入力してルームを作成。招待URLや6桁のルームコードを共有するだけで、すぐに仲間と合流できます。",
  },
  {
    step: "2",
    badgeClass: "bg-secondary text-ink",
    title: "数字を言葉で例えて並び順を相談",
    description:
      "配られた1〜99の数字を、お題に沿って言葉で表現。数字そのものは言わずに話し合い、小さい順になるようカードを並べます。",
  },
  {
    step: "3",
    badgeClass: "bg-brand text-white",
    title: "1枚ずつオープンして答え合わせ",
    description:
      "並べたカードを1枚ずつオープン！すべて小さい順に並んでいればクリア。価値観のズレで盛り上がろう。",
  },
] as const;

const FEATURES = [
  {
    icon: Users,
    iconBgClass: "bg-primary/15 text-primary",
    title: "無料・アカウント登録不要",
    description:
      "アプリのインストールや会員登録は不要。ブラウザを開いてニックネームを入れるだけで、今すぐ無料で遊べます。",
  },
  {
    icon: EyeOff,
    iconBgClass: "bg-brand/15 text-brand",
    title: "オンライン通話・対面両対応",
    description:
      "DiscordやZoomなどのオンライン通話はもちろん、対面プレイに便利な「長押し覗き見防止モード」も搭載しています。",
  },
  {
    icon: Sparkles,
    iconBgClass: "bg-ai/15 text-ai",
    title: "お題ストック＆ChatGPT連携",
    description:
      "お題をルームにストックしてランダム抽選可能。ChatGPT連携プロンプトで、ジャンルに合わせた新しいお題もすぐ作れます。",
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "1to 99 は無料で遊べますか？アカウント登録は必要ですか？",
    answer:
      "はい、すべての機能を完全無料で遊べます。メールアドレスの登録やログインは不要で、ブラウザからニックネームを入力するだけですぐにルームを作成・参加できます。",
  },
  {
    question: "オンライン通話と対面、どちらでも遊べますか？",
    answer:
      "どちらにも対応しています。オンライン通話では招待URLや6桁コードで集まって遊べ、対面プレイでは数字を長押ししている間だけ表示する覗き見防止モードを使って安心して遊べます。",
  },
  {
    question: "お題はどのように用意しますか？",
    answer:
      "ルーム内のお題ストック機能に自由なお題を登録・一括追加してランダム抽選できます。さらにChatGPTお題作成連携を使えば、好みのジャンルに沿ったお題をワンタップで生成して取り込めます。",
  },
  {
    question: "途中で参加したり、手札やライフを調整したりできますか？",
    answer:
      "はい、プレイ開始後に合流したメンバーは観戦モードで参加でき、次のラウンドから合流できます。手札枚数やライフ数もラウンドごとに自由に調整可能です。",
  },
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "GameApplication",
      operatingSystem: "Web",
      inLanguage: "ja",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "JPY",
      },
      description: SITE_DESCRIPTION,
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-10 sm:pt-16 pb-12 space-y-12 sm:space-y-16">
        <section
          aria-label="ルーム作成・参加"
          className="w-full max-w-md space-y-6"
        >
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
        </section>

        <div className="w-full max-w-2xl space-y-8">
          <section aria-labelledby="how-to-play-heading" className="space-y-4">
            <div className="flex items-center justify-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" aria-hidden="true" />
              <h2
                id="how-to-play-heading"
                className="text-lg sm:text-xl font-black text-ink"
              >
                遊び方（3ステップ）
              </h2>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {HOW_TO_PLAY_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="pop-card p-4 flex flex-col gap-2.5"
                >
                  <span
                    className={`pop-badge w-8 h-8 inline-flex items-center justify-center font-display text-sm font-bold ${item.badgeClass}`}
                  >
                    {item.step}
                  </span>
                  <h3 className="text-sm font-black text-ink leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs font-medium text-ink-muted leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="features-heading" className="space-y-4">
            <div className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-brand" aria-hidden="true" />
              <h2
                id="features-heading"
                className="text-lg sm:text-xl font-black text-ink"
              >
                1to 99 の主な特徴
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="pop-card p-4 flex flex-col gap-2"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl border-2 border-ink flex items-center justify-center ${feature.iconBgClass}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-black text-ink leading-snug">
                      {feature.title}
                    </h3>
                    <p className="text-xs font-medium text-ink-muted leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="faq-heading" className="space-y-4">
            <div className="flex items-center justify-center gap-2">
              <HelpCircle className="w-5 h-5 text-ai" aria-hidden="true" />
              <h2
                id="faq-heading"
                className="text-lg sm:text-xl font-black text-ink"
              >
                よくある質問
              </h2>
            </div>

            <dl className="pop-card divide-y-2 divide-border-soft">
              {FAQ_ITEMS.map((item) => (
                <div key={item.question} className="p-4 sm:p-5 space-y-1.5">
                  <dt className="text-sm font-black text-ink flex items-start gap-2">
                    <span className="font-display text-brand shrink-0">Q.</span>
                    <span>{item.question}</span>
                  </dt>
                  <dd className="text-xs sm:text-sm font-medium text-ink-muted leading-relaxed pl-6">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </main>

      <footer className="border-t-2 border-border-soft bg-tray/60 px-4 sm:px-6 py-6">
        <div className="max-w-2xl mx-auto text-center space-y-2 text-xs text-ink-muted">
          <p className="font-bold text-ink">
            1to 99 — 価値観すり合わせ協力ボードゲーム
          </p>
          <p className="leading-relaxed">
            本アプリは匿名認証を利用しており、メールアドレス等の個人情報は取得しません。作成されたルームやプレイデータは24時間後に自動削除されます。
          </p>
          <p>
            開発・ソースコード：
            <a
              href="https://github.com/clagon/1to99"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-brand underline underline-offset-2 hover:opacity-80"
            >
              GitHub（clagon/1to99）
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
