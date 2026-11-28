"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Heart,
  RotateCcw,
  Send,
  ShieldAlert,
  UserMinus,
} from "lucide-react";
import { CARD_VARIANTS, getNumberToneClass, SPRING } from "@/lib/motion";
import {
  claimHost,
  kickPlayer,
  playCard,
  undoLastCard,
  updateCardHint,
} from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { PlayerDoc, RoomDoc, SecretDoc } from "@/types/game";

interface Props {
  roomId: string;
  uid: string;
  room: RoomDoc;
  players: PlayerDoc[];
  me: PlayerDoc | null;
  secret: SecretDoc | null;
  isHost: boolean;
}

export function PlayingView({ roomId, uid, room, players, me, secret, isHost }: Props) {
  const [inPersonMode, setInPersonMode] = useState(false);
  const [peekingCardId, setPeekingCardId] = useState<string | null>(null);
  const [localHints, setLocalHints] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const hintTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    setLocalHints(me?.hints ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.roundId, me?.uid]);

  useEffect(() => {
    const timers = hintTimers.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const playedSet = new Set(room.playedCards.map((c) => c.cardId));
  const mySecretCards =
    secret && secret.roundId === room.roundId
      ? secret.cards.filter((c) => !playedSet.has(c.cardId))
      : [];

  const lastPlayed = room.playedCards[room.playedCards.length - 1];
  const canUndo = Boolean(lastPlayed && (isHost || lastPlayed.uid === uid));
  const isSpectator = me?.role === "spectator";
  const activePlayers = players.filter((p) => room.activeUids.includes(p.uid));

  const handleHintChange = (cardId: string, value: string) => {
    setLocalHints((prev) => ({ ...prev, [cardId]: value }));
    if (hintTimers.current[cardId]) {
      window.clearTimeout(hintTimers.current[cardId]);
    }
    hintTimers.current[cardId] = window.setTimeout(() => {
      void updateCardHint(roomId, uid, cardId, value);
    }, 350);
  };

  const handlePlay = async (cardId: string, value: number) => {
    if (!me || submittingId) return;
    setSubmittingId(cardId);
    const currentHint = localHints[cardId] ?? me.hints?.[cardId] ?? "";
    try {
      await updateCardHint(roomId, uid, cardId, currentHint);
      await playCard({
        roomId,
        uid,
        playerName: me.name,
        cardId,
        value,
        hint: currentHint,
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleUndo = async () => {
    if (!canUndo || undoing) return;
    setUndoing(true);
    try {
      await undoLastCard(roomId);
      sound.playUndo();
    } finally {
      setUndoing(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* お題＆ライフステータス */}
      <section className="pop-card p-4 sm:p-5 bg-secondary">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="pop-chip bg-surface px-3 py-0.5 text-xs font-extrabold">
            ROUND {room.roundId}
          </span>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: room.settings.maxLife }).map((_, i) => {
              const alive = i < room.life;
              return (
                <motion.span
                  key={i}
                  animate={alive ? { scale: 1, opacity: 1 } : { scale: 0.72, opacity: 0.25 }}
                  transition={SPRING.bouncy}
                >
                  <Heart
                    className={`w-6 h-6 stroke-[2.5] text-ink ${
                      alive ? "fill-danger" : "fill-tray"
                    }`}
                  />
                </motion.span>
              );
            })}
          </div>
        </div>
        <p className="text-lg sm:text-xl font-extrabold leading-snug">
          {room.currentTopic || "（お題は口頭で進行中）"}
        </p>
      </section>

      {/* 敗北確定（ライフ0継続）バナー */}
      <AnimatePresence>
        {room.isDefeated && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={SPRING.bouncy}
            className="bg-defeated text-white border-[3px] border-ink rounded-2xl px-4 py-3 shadow-[0_5px_0_#1E1B2E] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-secondary shrink-0" />
              <p className="text-sm font-bold">
                ライフが0になりました（敗北確定）— 最後まで出し切って答え合わせできます！
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 観戦モード表示 */}
      {isSpectator && (
        <div className="bg-brand/15 border-2 border-ink rounded-2xl px-4 py-2.5 text-sm font-bold text-ink">
          観戦モードで参加中です。次のラウンドから自動でゲームに加わります。
        </div>
      )}

      {/* 場札タイムライン */}
      <section className="pop-card p-4 sm:p-5 bg-tray">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-extrabold">
            場に出たカード（{room.playedCards.length} / {room.activeCardIds.length}）
          </h2>
          {canUndo && (
            <button
              type="button"
              disabled={undoing}
              onClick={handleUndo}
              className="pop-chip bg-surface px-3 py-1 text-xs font-extrabold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              1手戻す
            </button>
          )}
        </div>

        {room.playedCards.length === 0 ? (
          <div className="text-center py-8 text-sm font-bold text-ink-muted border-2 border-dashed border-border-soft rounded-2xl bg-canvas/70">
            小さい数字だと思う人から場へ出していこう！
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <AnimatePresence initial={false}>
              {room.playedCards.map((card, idx) => (
                <motion.div
                  key={card.cardId}
                  layout
                  variants={CARD_VARIANTS}
                  initial="hidden"
                  animate={card.isMistake ? ["visible", "mistake"] : "visible"}
                  exit="exit"
                  className={`relative w-[104px] sm:w-[116px] rounded-2xl border-[3px] border-ink shadow-[0_4px_0_#1E1B2E] p-2.5 flex flex-col items-center text-center ${getNumberToneClass(
                    card.value
                  )}`}
                >
                  <span className="absolute -top-2.5 -left-2 bg-ink text-white text-[10px] font-display font-bold px-2 py-0.5 rounded-full">
                    #{idx + 1}
                  </span>
                  {card.isMistake && (
                    <span className="absolute -top-2.5 -right-2 bg-danger text-white border-2 border-ink text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                      MISS!
                    </span>
                  )}
                  <span className="font-display text-4xl font-extrabold tabular-nums leading-none my-1">
                    {card.value}
                  </span>
                  <span className="text-[11px] font-extrabold truncate w-full bg-white/75 rounded-lg px-1.5 py-0.5 mt-1">
                    {card.playerName}
                  </span>
                  {card.hint && (
                    <span className="text-[11px] font-bold leading-tight mt-1 line-clamp-2 break-words w-full">
                      「{card.hint}」
                    </span>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* 全員のヒント一覧 */}
      <section className="pop-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold">みんなのヒントメモ</h2>
          {!isHost && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("ホスト不在時のみ実行してください。ホストを引き継ぎますか？")) {
                  void claimHost(roomId, uid);
                }
              }}
              className="text-xs font-bold text-ink-muted underline flex items-center gap-1"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              ホスト引き継ぎ
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activePlayers.map((p) => {
            const unplayedIds = (p.cardIds ?? []).filter((id) => !playedSet.has(id));
            return (
              <div
                key={p.uid}
                className="bg-canvas border-2 border-ink rounded-2xl p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm truncate">
                    {p.name}
                    {p.uid === uid && <span className="text-brand ml-1 text-xs">(あなた)</span>}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-ink ${
                        unplayedIds.length === 0 ? "bg-success text-white" : "bg-surface"
                      }`}
                    >
                      {unplayedIds.length === 0 ? "完了" : `残り ${unplayedIds.length}枚`}
                    </span>
                    {isHost && p.uid !== uid && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `${p.name}さんを途中除外しますか？（未公開カードはゲームから外れます）`
                            )
                          ) {
                            void kickPlayer(roomId, p.uid);
                          }
                        }}
                        title="回線落ち等で除外"
                        className="p-1 text-ink-muted hover:text-danger"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {unplayedIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {unplayedIds.map((cid, i) => {
                      const hintText = p.hints?.[cid];
                      return (
                        <span
                          key={cid}
                          className={`text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-ink ${
                            hintText ? "bg-surface text-ink" : "bg-tray text-ink-muted"
                          }`}
                        >
                          {hintText ? `「${hintText}」` : `カード${i + 1}: 考え中...`}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 自分の手札ドック */}
      {!isSpectator && (
        <section className="pop-card p-4 sm:p-5 bg-brand/10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-extrabold">あなたの手札</h2>
            <button
              type="button"
              onClick={() => {
                sound.playFlip();
                setInPersonMode((v) => !v);
                setPeekingCardId(null);
              }}
              className={`pop-chip px-3 py-1 text-xs font-extrabold flex items-center gap-1.5 ${
                inPersonMode ? "bg-ink text-white" : "bg-surface text-ink"
              }`}
            >
              {inPersonMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {inPersonMode ? "対面モードON（長押しで見る）" : "常時表示中"}
            </button>
          </div>

          {mySecretCards.length === 0 ? (
            <p className="text-center text-sm font-bold text-ink-muted py-4">
              手札をすべて出し切りました！他のみんなを応援しよう！
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {mySecretCards.map((card) => {
                const isRevealed = !inPersonMode || peekingCardId === card.cardId;
                return (
                  <motion.div
                    key={card.cardId}
                    layout
                    transition={SPRING.bouncy}
                    className="bg-surface border-[3px] border-ink rounded-2xl p-3.5 shadow-[0_5px_0_#1E1B2E] flex items-center gap-3.5"
                  >
                    <motion.button
                      type="button"
                      onPointerDown={() => {
                        if (inPersonMode) {
                          sound.playFlip();
                          setPeekingCardId(card.cardId);
                        }
                      }}
                      onPointerUp={() => setPeekingCardId(null)}
                      onPointerLeave={() => setPeekingCardId(null)}
                      onPointerCancel={() => setPeekingCardId(null)}
                      onContextMenu={(e) => e.preventDefault()}
                      animate={{
                        rotateY: isRevealed ? 0 : 180,
                        rotateZ: peekingCardId === card.cardId ? -3 : 0,
                      }}
                      transition={SPRING.flip}
                      className={`select-none touch-none shrink-0 w-20 h-24 rounded-2xl border-[3px] border-ink shadow-[0_4px_0_#1E1B2E] flex flex-col items-center justify-center ${
                        isRevealed ? getNumberToneClass(card.value) : "bg-ink text-secondary"
                      }`}
                    >
                      {isRevealed ? (
                        <span className="font-display text-4xl font-extrabold tabular-nums">
                          {card.value}
                        </span>
                      ) : (
                        <div className="flex flex-col items-center [transform:rotateY(180deg)]">
                          <Eye className="w-5 h-5 mb-1" />
                          <span className="text-[10px] font-extrabold">長押し</span>
                        </div>
                      )}
                    </motion.button>

                    <div className="flex-1 min-w-0 space-y-2">
                      <input
                        type="text"
                        value={localHints[card.cardId] ?? ""}
                        onChange={(e) => handleHintChange(card.cardId, e.target.value)}
                        placeholder="たとえ言葉メモ（任意）"
                        className="pop-input w-full px-3 py-2 text-sm font-bold"
                      />
                      <button
                        type="button"
                        disabled={submittingId !== null}
                        onClick={() => handlePlay(card.cardId, card.value)}
                        className="pop-button w-full bg-primary text-white py-2 text-sm flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-4 h-4" />
                        {submittingId === card.cardId ? "公開中..." : "場に出す"}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
