"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Circle, Dices, Plus, Sparkles, Trash2 } from "lucide-react";
import { parseBulkTopics } from "@/lib/chatgpt";
import { SPRING } from "@/lib/motion";
import {
  addTopicsBulk,
  deleteTopic,
  selectCurrentTopic,
  toggleTopicUsed,
} from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { TopicDoc } from "@/types/game";
import { ChatGptTopicModal } from "./ChatGptTopicModal";

interface Props {
  roomId: string;
  uid: string;
  isHost: boolean;
  currentTopic: string;
  topics: TopicDoc[];
  selectedTopicId: string | undefined;
  onSelectTopicId: (id: string | undefined) => void;
}

export function TopicStockPanel({
  roomId,
  uid,
  isHost,
  currentTopic,
  topics,
  selectedTopicId,
  onSelectTopicId,
}: Props) {
  const [bulkInput, setBulkInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [roulettePreview, setRoulettePreview] = useState<string | null>(null);
  const [topicPulse, setTopicPulse] = useState(false);
  const prevTopicRef = useRef(currentTopic);

  const unusedTopics = topics.filter((t) => !t.used);

  useEffect(() => {
    if (prevTopicRef.current !== currentTopic) {
      prevTopicRef.current = currentTopic;
      if (currentTopic) {
        setTopicPulse(true);
        const timer = window.setTimeout(() => setTopicPulse(false), 450);
        return () => window.clearTimeout(timer);
      }
    }
  }, [currentTopic]);

  const handleBulkAdd = async () => {
    const parsed = parseBulkTopics(bulkInput);
    if (parsed.length === 0) return;
    setAdding(true);
    try {
      await addTopicsBulk(roomId, uid, parsed);
      sound.playSuccess();
      setBulkInput("");
    } finally {
      setAdding(false);
    }
  };

  const handleRoulette = () => {
    if (!isHost || unusedTopics.length === 0 || roulettePreview !== null) return;

    let step = 0;
    const totalSteps = 12;
    const timer = window.setInterval(() => {
      sound.playTick();
      const candidate = unusedTopics[Math.floor(Math.random() * unusedTopics.length)];
      step++;
      if (step >= totalSteps) {
        window.clearInterval(timer);
        setRoulettePreview(null);
        sound.playSuccess();
        onSelectTopicId(candidate.id);
        void selectCurrentTopic(roomId, candidate.text);
      } else {
        setRoulettePreview(candidate.text);
      }
    }, 60);
  };

  const shownTopic = roulettePreview ?? currentTopic;

  return (
    <section className="pop-card p-4 sm:p-5">
      {/* 今回のお題 */}
      <motion.div
        animate={topicPulse ? { scale: [1, 1.025, 1] } : { scale: 1 }}
        transition={SPRING.bouncy}
        className={`border-2 border-ink rounded-2xl p-3.5 mb-5 transition-colors duration-300 ${
          topicPulse ? "bg-secondary/75 ring-2 ring-brand" : "bg-secondary/35"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-sm font-extrabold tracking-wide">今回のお題</span>
          {isHost && (
            <button
              type="button"
              disabled={unusedTopics.length === 0 || roulettePreview !== null}
              onClick={handleRoulette}
              className="pop-chip bg-secondary px-3 py-1 text-xs font-extrabold flex items-center gap-1"
            >
              <Dices className="w-3.5 h-3.5" />
              {roulettePreview !== null ? "抽選中..." : "ランダム抽選"}
            </button>
          )}
        </div>
        {isHost ? (
          <input
            type="text"
            value={shownTopic}
            disabled={roulettePreview !== null}
            onChange={(e) => {
              onSelectTopicId(undefined);
              void selectCurrentTopic(roomId, e.target.value);
            }}
            placeholder="下のストックから選ぶか、ここに直接入力..."
            className="pop-input w-full px-3 py-2 text-sm font-bold"
          />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={shownTopic || "__empty"}
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING.bouncy}
              className="text-base sm:text-lg font-extrabold min-h-[28px]"
            >
              {shownTopic || "ホストがお題を選択中..."}
            </motion.p>
          </AnimatePresence>
        )}
      </motion.div>

      <div className="border-t-2 border-border-soft pt-4 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-base font-extrabold">お題ストック</h2>
          <span className="pop-badge bg-tray px-2.5 py-0.5 text-xs font-extrabold text-ink">
            未消化 {unusedTopics.length}件
          </span>
          <span className="text-xs font-bold text-ink-muted">全員編集OK</span>
        </div>
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            setModalOpen(true);
          }}
          className="pop-button bg-ai text-white px-3.5 py-2 text-xs sm:text-sm flex items-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          ChatGPTで作成
        </button>
      </div>

      {/* 一括登録フォーム */}
      <div className="mb-4">
        <p className="text-xs font-bold text-ink-muted mb-1.5">
          改行区切りで一括登録できます
        </p>
        <textarea
          rows={3}
          value={bulkInput}
          onChange={(e) => setBulkInput(e.target.value)}
          placeholder={"ChatGPTの出力をそのまま貼り付け（1行1お題）\n例：コンビニで買えるものの豪華さ（1: 割り箸 〜 99: 豪華弁当）"}
          className="pop-input w-full p-3 text-sm resize-none mb-2"
        />
        <button
          type="button"
          disabled={adding || bulkInput.trim().length === 0}
          onClick={handleBulkAdd}
          className="pop-button bg-brand text-white w-full py-2 text-sm flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          {adding ? "追加中..." : "ストックへ一括追加"}
        </button>
      </div>

      {/* ストック一覧 */}
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {topics.length === 0 ? (
            <p className="text-center text-xs text-ink-muted py-6 bg-tray rounded-xl border-2 border-dashed border-border-soft">
              お題がまだありません。「ChatGPTで作成」から作ってみよう！
            </p>
          ) : (
            topics.map((item) => {
              const isSelected = currentTopic === item.text || selectedTopicId === item.id;
              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={SPRING.gentle}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border-2 border-ink transition-colors ${
                    isSelected
                      ? "bg-secondary"
                      : item.used
                      ? "bg-tray/70 opacity-65"
                      : "bg-surface"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      void toggleTopicUsed(roomId, item.id, !item.used);
                    }}
                    title={item.used ? "未消化に戻す" : "消化済みにする"}
                    className="shrink-0 text-ink-muted hover:text-ink"
                  >
                    {item.used ? (
                      <CheckCircle2 className="w-4 h-4 text-success" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sound.playPop();
                      onSelectTopicId(item.id);
                      void selectCurrentTopic(roomId, item.text);
                    }}
                    className={`flex-1 text-left text-sm font-bold leading-snug ${
                      item.used ? "line-through" : ""
                    } ${isHost ? "cursor-pointer" : "cursor-default"}`}
                  >
                    {item.text}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playFlip();
                      void deleteTopic(roomId, item.id);
                    }}
                    aria-label="削除"
                    className="shrink-0 p-1 text-ink-muted hover:text-danger"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      <ChatGptTopicModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </section>
  );
}
