export interface GenreOption {
  id: string;
  label: string;
  description: string;
}

export const TOPIC_GENRES: GenreOption[] = [
  { id: "daily", label: "定番・日常", description: "身近なもの・生活あるある" },
  { id: "food", label: "食べ物・グルメ", description: "料理・お菓子・コンビニ" },
  { id: "entertainment", label: "エンタメ・作品", description: "アニメ・ゲーム・映画・音楽" },
  { id: "values", label: "もしも・価値観", description: "性格・人生観・妄想系" },
  { id: "spicy", label: "少し攻めた系", description: "恋愛・クセ強・ギリギリ系" },
  { id: "party", label: "盛り上がり重視", description: "ツッコミやすい大喜利寄り" },
];

export function buildTopicPrompt(selectedGenreIds: string[], count = 10): string {
  const genreLabels = TOPIC_GENRES.filter((g) => selectedGenreIds.includes(g.id)).map(
    (g) => g.label
  );
  const genreLine =
    genreLabels.length > 0
      ? `- ジャンル・雰囲気: ${genreLabels.join("、")}`
      : "- ジャンル・雰囲気: バラエティ豊かにランダム";

  return [
    `1〜99の数字を言葉で例えて小さい順に出し合う協力ゲームのお題を${count}個作ってください。`,
    "",
    "条件:",
    "- 1が最小、99が最大となる基準が誰にでも分かりやすいもの",
    "- 価値観のズレが出て会話が盛り上がるテーマ",
    genreLine,
    "- 前置きや解説は一切書かず、1行1お題で「お題（1: 〇〇 〜 99: 〇〇）」の形式で出力してください",
    "- そのままワンクリックでコピーできるよう、出力全体を1つのコードブロック（```）で囲んでください",
  ].join("\n");
}

export function buildChatGptTopicUrl(selectedGenreIds: string[], count = 10): string {
  const prompt = buildTopicPrompt(selectedGenreIds, count);
  const params = new URLSearchParams();
  params.set("q", prompt);
  params.set("temporary-chat", "true");
  return `https://chatgpt.com/?${params.toString()}`;
}

export function parseBulkTopics(raw: string): string[] {
  const cleanedRaw = raw
    .replace(/^```[a-zA-Z0-9_-]*\s*\r?\n?/m, "")
    .replace(/\r?\n?```\s*$/m, "");

  return cleanedRaw
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(\d+[\.\)\:：、]\s*|[-*•・]\s*)/, "")
        .trim()
    )
    .filter((line) => line.length > 0 && line !== "```");
}