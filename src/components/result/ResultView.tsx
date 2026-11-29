"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowUpDown, Heart, PartyPopper, Skull, Sparkles } from "lucide-react";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { getNumberToneClass, SPRING } from "@/lib/motion";
import { backToLobby } from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { WebMcpToolDefinition } from "@/lib/webmcp";
import type { RevealedCard, RoomDoc } from "@/types/game";

interface Props {
  roomId: string;
  room: RoomDoc;
  isHost: boolean;
}

const CONFETTI_COLORS = ["#FF5E5B", "#FFD43B", "#6670E6", "#00C896", "#38BDF8", "#FB7185"];

export function ResultView({ roomId, room, isHost }: Props) {
  const [sortByValue, setSortByValue] = useState(false);
  const [loading, setLoading] = useState(false);

  const cleared = !room.isDefeated && room.life > 0;
  const revealedById = new Map(room.revealedCards.map((c) => [c.cardId, c]));
  const cards: RevealedCard[] =
    room.stagedCards.length > 0
      ? room.stagedCards
          .map((s) => revealedById.get(s.cardId))
          .filter((c): c is RevealedCard => Boolean(c))
      : room.revealedCards;
  const mistakeCount = cards.filter((c) => c.isMistake).length;

  useEffect(() => {
    if (cleared) {
      sound.playClear();
    } else {
      sound.playMistake();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.roundId]);

  const displayCards = sortByValue ? [...cards].sort((a, b) => a.value - b.value) : cards;

  const resultTools: WebMcpToolDefinition[] = [
    {
      name: "get_round_result",
      description:
        "現在のラウンドのリザルト（クリア成否、お題、残りライフ、ミス回数、全カードの結果一覧）を取得します。",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        roomId,
        roundId: room.roundId,
        cleared,
        currentTopic: room.currentTopic,
        life: room.life,
        maxLife: room.settings.maxLife,
        mistakeCount,
        cards: cards.map((c) => ({
          cardId: c.cardId,
          playerName: c.playerName,
          value: c.value,
          hint: c.hint,
          isMistake: c.isMistake,
          lifeDecremented: c.lifeDecremented,
        })),
      }),
    },
    ...(isHost
      ? ([
          {
            name: "back_to_lobby",
            description: "リザルト画面からロビー画面へ戻ります（ホスト専用）。",
            inputSchema: {
              type: "object",
              properties: {},
            },
            execute: async () => {
              if (loading) {
                return { ok: false, message: "すでにロビーへ移動中です。" };
              }
              setLoading(true);
              try {
                sound.playPop();
                await backToLobby(roomId);
                return { ok: true, message: "ロビーに戻りました。" };
              } catch (e) {
                return {
                  ok: false,
                  message:
                    e instanceof Error
                      ? e.message
                      : "ロビーへの移動に失敗しました。",
                };
              } finally {
                setLoading(false);
              }
            },
          },
        ] satisfies WebMcpToolDefinition[])
      : []),
  ];

  useWebMcpTools({
    tools: resultTools,
    registrationKey: `result:${roomId}:${isHost ? "host" : "guest"}:${room.roundId}`,
    enabled: Boolean(roomId),
  });

  return (
    <div className="space-y-5 relative">
      {/* クリア時の紙吹雪演出 */}
      {cleared && (
        <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
          {Array.from({ length: 24 }).map((_, i) => {
            const leftPct = ((i * 37) % 96) + 2;
            const delaySec = (i % 8) * 0.08;
            const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
            return (
              <motion.span
                key={i}
                initial={{ y: -24, opacity: 1, rotate: 0 }}
                animate={{ y: "105vh", opacity: [1, 1, 0], rotate: 540 }}
                transition={{ duration: 2.2, delay: delaySec, ease: "easeIn" }}
                style={{ left: `${leftPct}%`, backgroundColor: color }}
                className="absolute top-0 w-3 h-4 rounded-xs border border-ink"
              />
            );
          })}
        </div>
      )}

      <motion.section
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={
          cleared
            ? { opacity: 1, scale: [0.92, 1.02, 1], y: 0 }
            : { opacity: 1, scale: 1, y: 0, x: [0, -10, 10, -8, 8, 0] }
        }
        transition={SPRING.bouncy}
        className={`pop-card p-4 sm:p-5 ${
          cleared
            ? "bg-success text-white"
            : "bg-defeated text-white"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-surface text-ink border-[2.5px] border-ink shadow-[0_3px_0_#1E1B2E] shrink-0">
              {cleared ? (
                <PartyPopper className="w-6 h-6 text-primary"/>
              ) : (
                <Skull className="w-6 h-6 text-danger"/>
              )}
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-none">
                {cleared ? "ALL CLEAR!!" : "FAILED..."}
              </h2>
              <p className="text-xs sm:text-sm font-bold opacity-90 mt-1">
                {cleared
                  ? mistakeCount === 0
                    ? "パーフェクト！"
                    : `ライフ ${room.life} 残しでクリア！`
                  : "ライフが0になりました"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="pop-badge bg-surface text-ink px-2.5 py-0.5 text-xs font-extrabold">
              ROUND {room.roundId}
            </span>
            <span className="pop-badge bg-surface text-ink px-2.5 py-0.5 text-xs font-extrabold">
              {mistakeCount === 0 ? "ミス 0" : `ミス ${mistakeCount}`}
            </span>
            <div
              className="inline-flex items-center gap-1 bg-black/20 rounded-full px-2.5 py-1"
              aria-label={`残りライフ ${room.life} / ${room.settings.maxLife}`}
            >
              {Array.from({ length: room.settings.maxLife }).map((_, i) => {
                const alive = i < room.life;
                return (
                  <Heart
                    key={i}
                    className={`w-4 h-4 stroke-[2.5] text-ink ${
                      alive ? "fill-danger" : "fill-white/25 opacity-45"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 bg-surface text-ink border-[2.5px] border-ink rounded-2xl px-4 py-3 shadow-[0_3px_0_#1E1B2E]">
          <p className="text-[11px] font-extrabold text-ink-muted tracking-wide">
            今回のお題
          </p>
          <p className="text-lg sm:text-2xl font-extrabold leading-snug mt-0.5 break-words">
            {room.currentTopic || "（お題は口頭で進行）"}
          </p>
        </div>
      </motion.section>

      <section className="pop-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-extrabold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-brand"/>
            結果一覧（{cards.length}枚）
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setSortByValue((v) => !v);
              }}
              className="pop-chip bg-secondary px-3 py-1 text-xs font-extrabold flex items-center gap-1"
            >
              <ArrowUpDown className="w-3.5 h-3.5"/>
              {sortByValue ? "並べた順に戻す" : "正しい順（小さい→大きい）"}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-2.5 text-[11px] font-extrabold select-none">
          <span className="inline-flex items-center bg-num-cool/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
            ▲ 小さい (1)
          </span>
          <span className="text-ink-muted">
            {sortByValue ? "数字の小さい順に並び替え中" : "並べた順（上から小さい予想）"}
          </span>
        </div>

        <div className="space-y-2.5">
          {displayCards.map((card, idx) => (
            <motion.div
              key={card.cardId}
              layout
              transition={SPRING.gentle}
              className={`flex items-center gap-3 border-2 border-ink rounded-2xl p-2.5 ${
                card.isMistake ? "bg-danger/10" : "bg-canvas"
              }`}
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
                <p
                  className={
                    card.hint
                      ? "font-extrabold text-base sm:text-lg text-ink leading-snug break-words"
                      : "font-bold text-sm text-ink-muted/75"
                  }
                >
                  {card.hint || "（ヒントなし）"}
                </p>
                <p className="text-xs font-bold text-ink-muted truncate mt-0.5">
                  {card.playerName}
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

        <div className="flex items-center gap-2 mt-2.5 text-[11px] font-extrabold select-none">
          <span className="inline-flex items-center bg-num-hot/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
            ▼ 大きい (99)
          </span>
        </div>

        <div className="mt-6">
          {isHost ? (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  sound.playPop();
                  await backToLobby(roomId);
                } finally {
                  setLoading(false);
                }
              }}
              className="pop-button w-full bg-brand text-white py-3.5 text-base"
            >
              {loading ? "ロビーへ移動中..." : "ロビーに戻る"}
            </button>
          ) : (
            <p className="text-center text-sm font-bold text-ink-muted bg-tray py-3 rounded-xl border-2 border-ink">
              ホストがロビーへ戻るのを待っています...
            </p>
          )}
        </div>
      </section>
    </div>
  );
}