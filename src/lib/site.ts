const DEFAULT_SITE_URL = "https://1to.clagon.net";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL
).replace(/\/+$/, "");

export const SITE_NAME = "1 to 99";

export const SITE_TITLE =
  "1 to 99｜オンライン・対面で遊べる数字×言葉の協力パーティーゲーム";

export const SITE_DESCRIPTION =
  "無料・アカウント登録不要で遊べる協力型ボードゲーム「1 to 99」。1〜99の数字を言葉で例えて小さい順に並べよう。オンライン通話にも対面（長押し覗き見防止モード）にも対応し、お題ストックやChatGPTお題作成連携で盛り上がれます。";
