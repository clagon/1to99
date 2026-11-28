"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpDown, PartyPopper, RotateCcw, Skull, Sparkles } from "lucide-react";
import { getNumberToneClass, SPRING } from "@/lib/motion";
import { backToLobby, undoLastCard } from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { RoomDoc } from "@/types/game";

interface Props {
  roomId: string;
  uid: string;
  room: RoomDoc;
  isHost: boolean;
}

export function ResultView({ roomId, uid, room, isHost }: Props) {
  const [sortByValue, setSortByValue] = useState(false);
  const [loading, setLoading] = useState(false);

  const cleared = !room.isDefeated && room.life > 0;
  const lastPlayed = room.playedCards[room.playedCards.length - 1];
  const canUndo = Boolean(lastPlayed && (isHost || lastPlayed.uid === uid));

  const displayCards = sortByValue
    ? [...room.playedCards].sort((a, b) => a.value - b.value)
    : room.playedCards;

  const handleBack = async () => {
    setLoading(true);
    try {
      sound.playPop();
      await backToLobby(roomId);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <motion.section
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING.bouncy}
        className={`pop-card p-6 text-center ${
          cleared ? "bg-success text-white" : "bg-defeated text-white"
        }`}
      >
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-surface text-ink border-[3px] border-ink shadow-[0_4px_0_#1E1B2E] mb-3">
          {cleared ? (
            <PartyPopper className="w-8 h-8 text-primary" />
          ) : (
            <Skull className="w-8 h-8 text-danger" />
          )}
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-1">
          {cleared ? "MISSION CLEAR!!" : "GAME OVER..."}
        </h2>
        <p className="text-sm font-bold opacity-95">
          {cleared
            ? `残りライフ ${room.life} で全カード昇順クリア！`
            : "ライフが尽きてしまいましたが、みんなの答え合わせを振り返ろう！"}
        </p>
        {room.currentTopic && (
          <p className="mt-3 inline-block bg-black/20 rounded-xl px-4 py-1.5 text-sm font-bold">
            お題：{room.currentTopic}
          </p>
        )}
      </motion.section>

      <section className="pop-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-extrabold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-brand" />
            答え合わせ（{room.playedCards.length}枚）
          </h3>
          <div className="flex items-center gap-2">
            {canUndo && (
              <button
                type="button"
                onClick={() => {
                  sound.playUndo();
                  void undoLastCard(roomId);
                }}
                className="pop-chip bg-surface px-3 py-1 text-xs font-extrabold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                最後の1手を戻す
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setSortByValue((v) => !v);
              }}
              className="pop-chip bg-secondary px-3 py-1 text-xs font-extrabold flex items-center gap-1"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortByValue ? "出した順に戻す" : "正しい昇順で見る"}
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {displayCards.map((card, idx) => (
            <motion.div
              key={card.cardId}
              layout
              transition={SPRING.gentle}
              className="flex items-center gap-3 bg-canvas border-2 border-ink rounded-2xl p-2.5"
            >
              <span className="font-display text-xs font-bold text-ink-muted w-6 text-center">
                #{idx + 1}
              </span>
              <span
                className={`font-display text-2xl font-extrabold tabular-nums w-14 h-12 rounded-xl border-2 border-ink flex items-center justify-center shrink-0 ${getNumberToneClass(
                  card.value
                )}`}
              >
                {card.value}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-sm truncate">{card.playerName}</p>
                <p className="text-xs font-bold text-ink-muted truncate">
                  {card.hint ? `「${card.hint}」` : "（メモなし）"}
                </p>
              </div>
              {card.isMistake && (
                <span className="bg-danger text-white border-2 border-ink rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shrink-0">
                  MISS
                </span>
              )}
            </motion.div>
          ))}
        </div>

        <div className="mt-6">
          {isHost ? (
            <button
              type="button"
              disabled={loading}
              onClick={handleBack}
              className="pop-button w-full bg-brand text-white py-3.5 text-base"
            >
              {loading ? "ロビーへ移動中..." : "同じメンバーで次のラウンドへ"}
            </button>
          ) : (
            <p className="text-center text-sm font-bold text-ink-muted bg-tray py-3 rounded-xl border-2 border-ink">
              ホストが次のラウンドへ戻るのを待っています...
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
