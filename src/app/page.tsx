import { HomeClient } from "@/components/home/HomeClient";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const HOW_TO_PLAY_STEPS = [
  {
    step: "1",
    title: "ルーム作成・招待",
    description:
      "ニックネームを入力してルームを作成。招待URLや6桁のルームコードを共有するだけで、すぐに仲間と合流できます。",
  },
  {
    step: "2",
    title: "数字を言葉で例えて並び順を相談",
    description:
      "配られた1〜99の数字を、お題に沿って言葉で表現。数字そのものは言わずに話し合い、小さい順になるようカードを並べます。",
  },
  {
    step: "3",
    title: "1枚ずつオープンして答え合わせ",
    description:
      "並べたカードを1枚ずつオープン！すべて小さい順に並んでいればクリア。価値観のズレで盛り上がろう。",
  },
] as const;

const EXAMPLE_CARDS = [
  { number: 12, word: "石ころ", toneClass: "bg-num-cool" },
  { number: 46, word: "毛布", toneClass: "bg-num-fresh" },
  { number: 91, word: "ナイフ", toneClass: "bg-num-hot" },
] as const;

const FEATURES = [
  {
    title: "無料・アカウント登録不要",
    description:
      "アプリのインストールや会員登録は不要。ブラウザを開いてニックネームを入れるだけで、今すぐ無料で遊べます。",
  },
  {
    title: "オンライン通話・対面両対応",
    description:
      "DiscordやZoomなどのオンライン通話はもちろん、対面プレイに便利な「長押し覗き見防止モード」も搭載しています。",
  },
  {
    title: "お題ストック＆ChatGPT連携",
    description:
      "お題をルームにストックしてランダム抽選可能。ChatGPT連携プロンプトで、ジャンルに合わせた新しいお題もすぐ作れます。",
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "1 to 99 は無料で遊べますか？アカウント登録は必要ですか？",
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

      <main className="flex-1 flex flex-col items-center px-4 sm:px-6 pt-10 sm:pt-16 pb-16 space-y-16">
        <section
          aria-label="ルーム作成・参加"
          className="w-full max-w-2xl flex flex-col items-center space-y-6"
        >
          <header className="flex flex-col items-center text-center space-y-2">
            <img
              src="/logo.svg"
              alt="1 to 99"
              className="h-20 sm:h-24 w-auto drop-shadow-[0_4px_0_rgba(30,27,46,0.12)]"
            />
            <h1 className="text-base sm:text-lg font-black text-ink leading-snug sm:whitespace-nowrap">
              オンライン・対面で遊べる数字×言葉の協力パーティーゲーム
            </h1>
            <p className="text-xs sm:text-sm font-bold text-ink-muted">
              1〜99の数字を言葉で例えて、小さい順に出し合おう！
            </p>
          </header>

          <div className="w-full max-w-md">
            <HomeClient />
          </div>
        </section>

        <div className="w-full max-w-xl border-t-2 border-border-soft pt-12 space-y-12">
          <section aria-labelledby="how-to-play-heading" className="space-y-5">
            <h2
              id="how-to-play-heading"
              className="text-base sm:text-lg font-black text-ink"
            >
              遊び方
            </h2>

            <ol className="space-y-4">
              {HOW_TO_PLAY_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="grid grid-cols-[1.75rem_1fr] gap-3 items-baseline"
                >
                  <span className="font-display text-lg font-bold text-ink/70 tabular-nums">
                    0{item.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-ink leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-ink-muted leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="rounded-2xl bg-tray/75 border-2 border-border-soft px-4 py-3.5 space-y-2.5">
              <p className="text-xs font-bold text-ink-muted">
                プレイ例：お題「無人島に持っていきたいもの」
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold text-ink">
                {EXAMPLE_CARDS.map((card, index) => (
                  <div
                    key={card.number}
                    className="inline-flex items-center gap-2"
                  >
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className="text-ink-muted font-bold"
                      >
                        &lt;
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface border-2 border-ink px-2.5 py-1">
                      <span
                        className={`inline-flex items-center justify-center rounded-md border border-ink px-1.5 py-0.5 font-display text-xs font-bold tabular-nums ${card.toneClass}`}
                      >
                        {card.number}
                      </span>
                      <span>{card.word}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="features-heading" className="space-y-4">
            <h2
              id="features-heading"
              className="text-base sm:text-lg font-black text-ink"
            >
              1 to 99 の特徴
            </h2>

            <dl className="divide-y divide-border-soft border-y border-border-soft">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="py-3.5 sm:grid sm:grid-cols-[12.5rem_1fr] sm:gap-4 space-y-1 sm:space-y-0"
                >
                  <dt className="text-sm font-extrabold text-ink leading-snug">
                    {feature.title}
                  </dt>
                  <dd className="text-xs sm:text-sm font-medium text-ink-muted leading-relaxed">
                    {feature.description}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="faq-heading" className="space-y-4">
            <h2
              id="faq-heading"
              className="text-base sm:text-lg font-black text-ink"
            >
              よくある質問
            </h2>

            <dl className="divide-y divide-border-soft border-y border-border-soft">
              {FAQ_ITEMS.map((item) => (
                <div key={item.question} className="py-4 space-y-1.5">
                  <dt className="text-sm font-extrabold text-ink leading-snug">
                    {item.question}
                  </dt>
                  <dd className="text-xs sm:text-sm font-medium text-ink-muted leading-relaxed">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </main>

      <footer className="border-t border-border-soft bg-tray/50 px-4 sm:px-6 py-6">
        <div className="max-w-xl mx-auto text-center space-y-1.5 text-xs text-ink-muted">
          <p className="font-bold text-ink">
            1 to 99 — 価値観すり合わせ協力ボードゲーム
          </p>
          <p className="leading-relaxed">
            本アプリは匿名認証を利用しており、メールアドレス等の個人情報は取得しません。
          </p>
        </div>
      </footer>
    </div>
  );
}
