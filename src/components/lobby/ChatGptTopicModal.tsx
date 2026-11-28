"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, ExternalLink, Sparkles, X } from "lucide-react";
import { buildChatGptTopicUrl, buildTopicPrompt, TOPIC_GENRES } from "@/lib/chatgpt";
import { SPRING } from "@/lib/motion";
import { sound } from "@/lib/sound";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function ChatGptTopicModal({ open, onClose }: Props) {
  const [selectedGenres, setSelectedGenres] = useState<string[]>(["daily"]);
  const [copied, setCopied] = useState(false);

  const toggleGenre = (id: string) => {
    sound.playPop();
    setSelectedGenres((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const url = buildChatGptTopicUrl(selectedGenres, 10);
  const promptText = buildTopicPrompt(selectedGenres, 10);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(promptText);
    sound.playSuccess();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={SPRING.bouncy}
            className="pop-card w-full max-w-lg p-5 sm:p-6 bg-canvas"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-ai text-white border-2 border-ink">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-lg font-extrabold leading-tight">ChatGPTでお題を作成</h3>
                  <p className="text-xs text-ink-muted">
                    生成結果をそのままコピーしてストックへ貼り付けられます
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="pop-chip bg-surface p-1.5"
                aria-label="閉じる"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-xs font-bold text-ink-muted mb-2">
                ジャンル・雰囲気（複数選択OK・未選択でランダム）
              </p>
              <div className="flex flex-wrap gap-2">
                {TOPIC_GENRES.map((genre) => {
                  const active = selectedGenres.includes(genre.id);
                  return (
                    <motion.button
                      key={genre.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING.tactile}
                      onClick={() => toggleGenre(genre.id)}
                      className={`pop-chip px-3 py-1.5 text-sm font-bold ${
                        active ? "bg-brand text-white" : "bg-surface text-ink"
                      }`}
                    >
                      {genre.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="mb-5">
              <p className="text-xs font-bold text-ink-muted mb-1.5">送信されるプロンプト</p>
              <pre className="whitespace-pre-wrap text-xs bg-tray border-2 border-ink rounded-xl p-3 max-h-36 overflow-y-auto font-sans leading-relaxed">
                {promptText}
              </pre>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playPop()}
                className="pop-button flex-1 bg-ai text-white py-3 px-4 flex items-center justify-center gap-2 text-sm"
              >
                <ExternalLink className="w-4 h-4" />
                ChatGPTで自動作成する
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="pop-button bg-surface text-ink py-3 px-4 flex items-center justify-center gap-1.5 text-sm"
              >
                {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                {copied ? "コピー完了" : "プロンプトをコピー"}
              </button>
            </div>
            <p className="text-[11px] text-ink-muted mt-2.5">
              ※スマホでChatGPTアプリが起動して自動入力されない場合は「プロンプトをコピー」を使ってください。
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
