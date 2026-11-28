# 1to 99

1〜99の数字を言葉で例えて小さい順に出し合う、オンライン・対面両対応の協力型ボードゲームアプリ（Next.js App Router + Firebase Web SDK + Vercel）。

## 主な機能

- **オンライン・対面両対応**: 覗き見防止の長押し表示（対面モード）＋カードごとの任意ヒントメモ
- **お題ストック & ChatGPT連携**: ジャンル選択付きのプロンプト自動送信リンク（`?q=`）＋スマホ向けコピーボタン＋改行区切り一括登録＋ランダム抽選
- **柔軟な進行とリカバリー**: 手札枚数・ライフ数の毎ラウンド手動設定、ライフ0継続プレイ、直前1手の Undo、途中参加の観戦モード、離脱者キック、ホスト委譲／引き継ぎ
- **ポップUI & Web Audio効果音**: トイ・ポップなデザイントークン、スプリングモーション、ミュート切替対応シンセ効果音

## セットアップ

### 1. ロゴ画像の差し替え

`public/logo.svg` には仮のベクターロゴが入っています。自作の `1to99_2.svg` で `public/logo.svg` を上書きしてください。

### 2. Firebase の準備

1. Firebase コンソールでプロジェクトを作成し、Web アプリを登録
2. **Authentication** → ログイン方法で「匿名（Anonymous）」を有効化
3. **Cloud Firestore** を作成し、`firestore.rules` の内容をルールタブへ貼り付けて公開
4. **Firestore の TTL（存続期間）ポリシー**で以下4コレクションすべてに `expiresAt` を設定（24時間後の自動削除）
   - `rooms`
   - `players`
   - `topics`
   - `secrets`

### 3. 環境変数と起動

```bash
cp .env.local.example .env.local
# .env.local に Firebase の各種キーを記入

npm install
npm run dev
```

### 4. Git / GitHub 登録 & Vercel デプロイ

```bash
git init -b main
git add .
git commit -m "feat: initial 1to99 app"
# GitHub CLI を使う場合:
gh repo create 1to99 --private --source=. --remote=origin --push
```

Vercel にリポジトリをインポートし、Environment Variables に `.env.local` と同じ6つの環境変数を設定してデプロイしてください。
