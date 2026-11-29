"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Flame,
  GripVertical,
  Heart,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  UserMinus,
  X,
} from "lucide-react";
import { MobileReorderCard } from "@/components/game/MobileReorderCard";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { CARD_VARIANTS, getNumberToneClass, SPRING } from "@/lib/motion";
import {
  backToLobby,
  beginReveal,
  isRevealContradiction,
  kickPlayer,
  revealCard,
  setStagedCardsOrder,
  stageCard,
  unstageCard,
  updateCardHint,
} from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { WebMcpToolDefinition } from "@/lib/webmcp";
import type { PlayerDoc, RevealedCard, RoomDoc, SecretDoc, StagedCard } from "@/types/game";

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
  const [busyAction, setBusyAction] = useState(false);
  const [flashType, setFlashType] = useState<"success" | "mistake" | null>(null);
  const [optimisticStaged, setOptimisticStaged] = useState<StagedCard[] | null>(null);
  const [optimisticRevealed, setOptimisticRevealed] = useState<RevealedCard[] | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dropInsertIndex, setDropInsertIndex] = useState<number | null>(null);
  const latestDragOrderRef = useRef<StagedCard[] | null>(null);
  const hintTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    setLocalHints(me?.hints ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.roundId, me?.uid]);

  useEffect(() => {
    setOptimisticStaged(null);
  }, [room.stagedCards]);

  useEffect(() => {
    setOptimisticRevealed(null);
  }, [room.revealedCards]);

  useEffect(() => {
    const timers = hintTimers.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const stagedCards = optimisticStaged ?? room.stagedCards;
  const revealedCards = optimisticRevealed ?? room.revealedCards;
  const extraLifeLost = optimisticRevealed
    ? optimisticRevealed
        .slice(room.revealedCards.length)
        .filter((c) => c.lifeDecremented).length
    : 0;
  const displayLife = Math.max(0, room.life - extraLifeLost);

  const latestRevealed = revealedCards[revealedCards.length - 1];
  const latestRevealedId = latestRevealed?.cardId;
  const latestRevealedIsMistake = latestRevealed?.isMistake;

  // 1枚オープンごとの成功・ミスフラッシュ演出
  useEffect(() => {
    if (room.status !== "revealing" || !latestRevealedId) return;
    setFlashType(latestRevealedIsMistake ? "mistake" : "success");
    const timer = window.setTimeout(() => setFlashType(null), 550);
    return () => window.clearTimeout(timer);
  }, [room.status, latestRevealedId, latestRevealedIsMistake]);

  const stagedSet = new Set(stagedCards.map((c) => c.cardId));
  const revealedByCardId = new Map(revealedCards.map((c) => [c.cardId, c]));
  const mySecretCards =
    secret && secret.roundId === room.roundId ? secret.cards : [];

  const isSpectator = me?.role === "spectator";
  const activePlayers = players.filter((p) => room.activeUids.includes(p.uid));
  const playersWithUnstaged = activePlayers
    .map((p) => ({
      player: p,
      unstagedCardIds: (p.cardIds ?? []).filter((cid) => !stagedSet.has(cid)),
    }))
    .filter((entry) => entry.unstagedCardIds.length > 0);
  const allStaged =
    room.activeCardIds.length > 0 &&
    room.activeCardIds.every((id) => stagedSet.has(id));

  const playingTools: WebMcpToolDefinition[] = [
    {
      name: "get_game_state",
      description:
        "プレイ中のルーム状態（お題、残りライフ、参加プレイヤー、場に出ているカードのヒント一覧）を取得します。他プレイヤーの数字は含まれません。",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        roomId,
        roundId: room.roundId,
        status: room.status,
        currentTopic: room.currentTopic,
        life: displayLife,
        maxLife: room.settings.maxLife,
        isSpectator,
        totalActiveCards: room.activeCardIds.length,
        activePlayers: activePlayers.map((p) => ({
          uid: p.uid,
          name: p.name,
        })),
        stagedCards: stagedCards.map((c) => ({
          cardId: c.cardId,
          uid: c.uid,
          playerName: c.playerName,
          hint: c.hint,
        })),
      }),
    },
    ...(!isSpectator
      ? ([
          {
            name: "get_my_hand",
            description:
              "現在のラウンドで自分に配られた手札（カードID、数字、入力済みヒント、場に出ているか）を取得します。",
            inputSchema: {
              type: "object",
              properties: {},
            },
            annotations: { readOnlyHint: true },
            execute: async () => ({
              currentTopic: room.currentTopic,
              cards: mySecretCards.map((card) => ({
                cardId: card.cardId,
                value: card.value,
                hint: localHints[card.cardId] ?? me?.hints?.[card.cardId] ?? "",
                isStaged: stagedSet.has(card.cardId),
              })),
            }),
          },
          {
            name: "set_card_hint",
            description:
              "自分の手札カードにヒントメモ（たとえ言葉）を設定します。すでに場に出ているカードは変更できません。",
            inputSchema: {
              type: "object",
              properties: {
                cardId: {
                  type: "string",
                  description: "ヒントを設定する自分のカードID（get_my_hand で取得）。",
                },
                hint: {
                  type: "string",
                  description: "設定するヒントメモ（最大60文字）。",
                },
              },
              required: ["cardId", "hint"],
            },
            execute: async (input) => {
              const cardId =
                typeof input.cardId === "string" ? input.cardId.trim() : "";
              if (!cardId) {
                return { ok: false, message: "cardId を指定してください。" };
              }
              const isMine = mySecretCards.some((c) => c.cardId === cardId);
              if (!isMine) {
                return {
                  ok: false,
                  message: "指定されたカードは自分の手札に見つかりませんでした。",
                };
              }
              if (stagedSet.has(cardId)) {
                return {
                  ok: false,
                  message: "すでに場に出ているカードのヒントは変更できません。",
                };
              }
              const rawHint = typeof input.hint === "string" ? input.hint : "";
              const normalizedHint = rawHint.trim().slice(0, 60);

              if (hintTimers.current[cardId]) {
                window.clearTimeout(hintTimers.current[cardId]);
                delete hintTimers.current[cardId];
              }
              setLocalHints((prev) => ({ ...prev, [cardId]: normalizedHint }));
              await updateCardHint(roomId, uid, cardId, normalizedHint);
              return {
                ok: true,
                cardId,
                hint: normalizedHint,
              };
            },
          },
        ] satisfies WebMcpToolDefinition[])
      : []),
  ];

  useWebMcpTools({
    tools: playingTools,
    registrationKey: `playing:${roomId}:${uid}:${room.status}:${isSpectator ? "spectator" : "player"}`,
    enabled: room.status === "playing" && Boolean(roomId && uid),
  });

  const handleHintChange = (cardId: string, value: string) => {
    setLocalHints((prev) => ({ ...prev, [cardId]: value }));
    if (hintTimers.current[cardId]) {
      window.clearTimeout(hintTimers.current[cardId]);
    }
    hintTimers.current[cardId] = window.setTimeout(() => {
      void updateCardHint(roomId, uid, cardId, value);
    }, 350);
  };

  const handleStage = async (cardId: string, value: number) => {
    if (!me) return;
    if (stagedSet.has(cardId)) return;
    const currentHint = localHints[cardId] ?? me.hints?.[cardId] ?? "";
    const optimisticItem: StagedCard = {
      cardId,
      uid,
      playerName: me.name,
      value,
      hint: currentHint.trim(),
      stagedAt: Date.now(),
    };
    setOptimisticStaged([...stagedCards, optimisticItem]);
    sound.playPop();
    try {
      await Promise.all([
        updateCardHint(roomId, uid, cardId, currentHint),
        stageCard({
          roomId,
          uid,
          playerName: me.name,
          cardId,
          value,
          hint: currentHint,
        }),
      ]);
    } catch {
      setOptimisticStaged(null);
    }
  };

  const handleUnstage = async (cardId: string) => {
    setOptimisticStaged(stagedCards.filter((c) => c.cardId !== cardId));
    sound.playUndo();
    try {
      await unstageCard(roomId, cardId);
    } catch {
      setOptimisticStaged(null);
    }
  };

  const handleReorderCards = async (nextCards: StagedCard[]) => {
    setOptimisticStaged(nextCards);
    try {
      await setStagedCardsOrder(
        roomId,
        nextCards.map((c) => c.cardId)
      );
    } catch {
      setOptimisticStaged(null);
    }
  };

  const handleMoveStep = (fromIndex: number, direction: -1 | 1) => {
    const toIndex = fromIndex + direction;
    if (fromIndex < 0 || toIndex < 0 || toIndex >= stagedCards.length) return;
    const next = [...stagedCards];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    sound.playTick();
    void handleReorderCards(next);
  };

  const handleMobileReorder = (nextCards: StagedCard[]) => {
    latestDragOrderRef.current = nextCards;
    setOptimisticStaged(nextCards);
  };

  const handleMobileDragEnd = () => {
    const latest = latestDragOrderRef.current;
    latestDragOrderRef.current = null;
    if (!latest) return;
    sound.playTick();
    void handleReorderCards(latest);
  };

  const handleDesktopDrop = (insertIndex: number | null) => {
    if (!draggingCardId || insertIndex === null) {
      setDraggingCardId(null);
      setDropInsertIndex(null);
      return;
    }
    const fromIndex = stagedCards.findIndex((c) => c.cardId === draggingCardId);
    setDraggingCardId(null);
    setDropInsertIndex(null);
    if (fromIndex < 0) return;
    const targetIndex = fromIndex < insertIndex ? insertIndex - 1 : insertIndex;
    if (targetIndex === fromIndex || targetIndex < 0 || targetIndex >= stagedCards.length) return;
    const next = [...stagedCards];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(targetIndex, 0, moved);
    sound.playTick();
    void handleReorderCards(next);
  };

  const handleReveal = async (item: StagedCard, idx: number) => {
    if (revealedByCardId.has(item.cardId)) return;
    const isMistake = isRevealContradiction(stagedCards, revealedCards, idx, item.value);
    const lifeDecremented = isMistake && displayLife > 0;
    const optimisticItem: RevealedCard = {
      ...item,
      stagedIndex: idx,
      isMistake,
      lifeDecremented,
      revealedAt: Date.now(),
    };
    setOptimisticRevealed([...revealedCards, optimisticItem]);
    try {
      await revealCard(roomId, item.cardId, uid);
    } catch {
      setOptimisticRevealed(null);
    }
  };

  return (
    <motion.div
      animate={flashType === "mistake" ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.36 }}
      className="space-y-5 pb-8 relative"
    >
      {/* 1枚めくり時の画面フラッシュ */}
      <AnimatePresence>
        {flashType && (
          <motion.div
            key={`${flashType}-${revealedCards.length}`}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className={`pointer-events-none fixed inset-0 z-40 ${
              flashType === "mistake" ? "bg-danger/30" : "bg-success/25"
            }`}
          />
        )}
      </AnimatePresence>

      {/* お題＆ライフ */}
      <section className="pop-card p-4 sm:p-5 bg-secondary">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="pop-badge bg-surface px-3 py-0.5 text-xs font-extrabold">
              ROUND {room.roundId}
            </span>
            <span className="pop-badge bg-ink text-white px-3 py-0.5 text-xs font-extrabold">
              {room.status === "playing" ? "① 相談中" : "② 答え合わせ"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: room.settings.maxLife }).map((_, i) => {
              const alive = i < displayLife;
              return (
                <motion.span
                  key={i}
                  animate={alive ? { scale: 1, opacity: 1 } : { scale: 0.65, opacity: 0.25 }}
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
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-xl sm:text-2xl font-extrabold leading-snug break-words">
            {room.currentTopic || "（お題は口頭で進行中）"}
          </p>
          {isHost && (
            <button
              type="button"
              disabled={busyAction}
              onClick={async () => {
                if (
                  !window.confirm(
                    "このラウンドを中断してお題決め（ロビー）に戻りますか？"
                  )
                ) {
                  return;
                }
                setBusyAction(true);
                try {
                  sound.playUndo();
                  await backToLobby(roomId);
                } finally {
                  setBusyAction(false);
                }
              }}
              className="cursor-pointer shrink-0 text-xs font-bold text-ink/70 hover:text-danger underline underline-offset-2 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              お題決めに戻る
            </button>
          )}
        </div>
      </section>

      {/* ライフ0（敗北確定）バナー */}
      <AnimatePresence>
        {room.isDefeated && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={SPRING.bouncy}
            className="bg-defeated text-white border-[3px] border-ink rounded-2xl px-4 py-3 shadow-[0_5px_0_#1E1B2E] flex items-center gap-2.5"
          >
            <Flame className="w-5 h-5 text-danger shrink-0"/>
            <p className="text-sm font-bold">
              ライフ0で敗北確定！残りカードも最後までオープンして答え合わせしよう
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {isSpectator && (
        <div className="bg-brand/15 border-2 border-ink rounded-2xl px-4 py-2.5 text-sm font-bold">
          観戦モードで参加中です。次のラウンドから自動でゲームに加わります。
        </div>
      )}

      {/* 並び順すり合わせレーン（playing時） */}
      {room.status === "playing" && (
        <section className="pop-card p-4 sm:p-5 bg-tray">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-extrabold">
                並び順レーン
                <span className="ml-1.5 text-xs font-bold text-ink-muted">
                  （{stagedCards.length} / {room.activeCardIds.length} 枚）
                </span>
              </h2>
              <p className="text-xs text-ink-muted/85">
                <span className="sm:hidden">上が小さく、下が大きくなるように並べ替えよう！</span>
                <span className="hidden sm:inline">
                  左が小さく、右が大きくなるように並べ替えよう！（ドラッグでも並べ替え可）
                </span>
              </p>
            </div>

            {isHost && (
              <button
                type="button"
                disabled={stagedCards.length === 0 || busyAction}
                onClick={async () => {
                  setBusyAction(true);
                  try {
                    sound.playSuccess();
                    await beginReveal(roomId);
                  } finally {
                    setBusyAction(false);
                  }
                }}
                className="pop-button bg-primary text-white px-3.5 py-1.5 text-xs sm:text-sm flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current"/>
                オープン開始
              </button>
            )}
          </div>

          {!allStaged && stagedCards.length > 0 && isHost && (
            <p className="text-[11px] font-bold text-ink-muted mb-2 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-secondary shrink-0"/>
              未配置のカードがありますが、途中までの並びでオープンすることもできます。
            </p>
          )}

          {/* PC向け横軸ガイド */}
          <div className="hidden sm:flex items-center gap-2 mb-3 text-xs font-extrabold select-none">
            <span className="inline-flex items-center bg-num-cool/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5 shrink-0">
              ← 小さい (1)
            </span>
            <div className="flex-1 h-1 rounded-full bg-gradient-to-r from-num-cool via-num-warm to-num-hot border border-ink/20" />
            <span className="inline-flex items-center bg-num-hot/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5 shrink-0">
              大きい (99) →
            </span>
          </div>

          {stagedCards.length === 0 ? (
            <div className="text-center py-8 text-sm font-bold text-ink-muted border-2 border-dashed border-border-soft rounded-2xl bg-canvas/70">
              下の「あなたの手札」から「並び順レーンに出す」を押して順番を相談しよう！
            </div>
          ) : (
            <>
              {/* モバイル向け縦1列＋上下DnD */}
              <div className="sm:hidden">
                <div className="flex items-center gap-2 mb-2 text-[11px] font-extrabold select-none">
                  <span className="inline-flex items-center bg-num-cool/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
                    ▲ 小さい (1)
                  </span>
                </div>
                <Reorder.Group
                  axis="y"
                  values={stagedCards}
                  onReorder={handleMobileReorder}
                  className="space-y-2.5"
                >
                  {stagedCards.map((item, idx) => (
                    <MobileReorderCard
                      key={item.cardId}
                      item={item}
                      idx={idx}
                      total={stagedCards.length}
                      isMine={item.uid === uid}
                      onMoveUp={() => handleMoveStep(idx, -1)}
                      onMoveDown={() => handleMoveStep(idx, 1)}
                      onUnstage={() => void handleUnstage(item.cardId)}
                      onDragEnd={handleMobileDragEnd}
                    />
                  ))}
                </Reorder.Group>
                <div className="flex items-center gap-2 mt-2 text-[11px] font-extrabold select-none">
                  <span className="inline-flex items-center bg-num-hot/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
                    ▼ 大きい (99)
                  </span>
                </div>
              </div>

              {/* PC向け横並び＋左右DnD */}
              <div
                className="hidden sm:flex flex-wrap gap-3"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDesktopDrop(dropInsertIndex);
                }}
              >
                <AnimatePresence initial={false}>
                  {stagedCards.map((item, idx) => {
                    const isMine = item.uid === uid;
                    const isDragging = draggingCardId === item.cardId;
                    const draggingFromIndex = draggingCardId
                      ? stagedCards.findIndex((c) => c.cardId === draggingCardId)
                      : -1;
                    const showLeftBar =
                      dropInsertIndex === idx &&
                      draggingFromIndex !== -1 &&
                      draggingFromIndex !== idx &&
                      draggingFromIndex !== idx - 1;
                    const showRightBar =
                      idx === stagedCards.length - 1 &&
                      dropInsertIndex === stagedCards.length &&
                      draggingFromIndex !== -1 &&
                      draggingFromIndex !== stagedCards.length - 1;
                    return (
                      <motion.div
                        key={item.cardId}
                        layout
                        variants={CARD_VARIANTS}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        draggable
                        onDragStart={() => {
                          setDraggingCardId(item.cardId);
                          setDropInsertIndex(null);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const isLeftHalf = e.clientX < rect.left + rect.width / 2;
                          const nextInsertIndex = isLeftHalf ? idx : idx + 1;
                          if (dropInsertIndex !== nextInsertIndex) {
                            setDropInsertIndex(nextInsertIndex);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const isLeftHalf = e.clientX < rect.left + rect.width / 2;
                          handleDesktopDrop(isLeftHalf ? idx : idx + 1);
                        }}
                        onDragEnd={() => {
                          setDraggingCardId(null);
                          setDropInsertIndex(null);
                        }}
                        className={`relative w-[156px] border-[3px] border-ink rounded-2xl p-2.5 shadow-[0_4px_0_#1E1B2E] flex flex-col justify-between gap-2 cursor-grab active:cursor-grabbing transition-opacity ${
                          isMine ? "bg-brand/10 ring-2 ring-brand" : "bg-surface"
                        } ${isDragging ? "opacity-45" : ""}`}
                      >
                        {showLeftBar && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute -left-[11px] top-1.5 bottom-1.5 w-1 rounded-full bg-secondary shadow-[0_0_0_1.5px_#1E1B2E] z-10"
                          />
                        )}
                        {showRightBar && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute -right-[11px] top-1.5 bottom-1.5 w-1 rounded-full bg-secondary shadow-[0_0_0_1.5px_#1E1B2E] z-10"
                          />
                        )}
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                            <span className="bg-ink text-white font-display text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
                              #{idx + 1}
                            </span>
                            {isMine && (
                              <span className="bg-brand text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0">
                                あなた
                              </span>
                            )}
                          </div>
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => void handleUnstage(item.cardId)}
                              title="手札に戻す"
                              className="cursor-pointer p-1 text-ink-muted hover:text-danger"
                            >
                              <X className="w-3.5 h-3.5"/>
                            </button>
                          )}
                        </div>

                        <div className="text-center py-1 flex-1 flex flex-col justify-center">
                          <p
                            className={
                              item.hint
                                ? "text-[15px] font-extrabold text-ink leading-snug break-words line-clamp-3"
                                : "text-xs font-bold text-ink-muted/70"
                            }
                          >
                            {item.hint || "（ヒントなし）"}
                          </p>
                          <p className="text-[11px] font-bold text-ink-muted truncate mt-1.5">
                            {item.playerName}
                          </p>
                        </div>

                        <div className="flex items-center justify-center gap-1.5 pt-1 border-t border-border-soft">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveStep(idx, -1)}
                            aria-label="前へ移動"
                            className="cursor-pointer disabled:opacity-30 disabled:pointer-events-none p-1 rounded-lg bg-tray border border-ink enabled:hover:bg-secondary"
                          >
                            <ArrowLeft className="w-3.5 h-3.5"/>
                          </button>
                          <button
                            type="button"
                            disabled={idx === stagedCards.length - 1}
                            onClick={() => handleMoveStep(idx, 1)}
                            aria-label="後ろへ移動"
                            className="cursor-pointer disabled:opacity-30 disabled:pointer-events-none p-1 rounded-lg bg-tray border border-ink enabled:hover:bg-secondary"
                          >
                            <ArrowRight className="w-3.5 h-3.5"/>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </>
          )}
        </section>
      )}

      {/* 答え合わせオープンステージ（revealing時） */}
      {room.status === "revealing" && (
        <section className="pop-card p-4 sm:p-5 bg-tray">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-extrabold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand"/>
              答え合わせオープン
              <span className="text-xs font-bold text-ink-muted">
                （{revealedCards.length} / {stagedCards.length} 枚）
              </span>
            </h2>

            {revealedCards.length >= stagedCards.length && (
              <span className="pop-badge bg-secondary text-ink px-3 py-1 text-xs font-extrabold">
                結果画面へ...
              </span>
            )}
          </div>

          {/* PC向け横軸ガイド */}
          <div className="hidden sm:flex items-center gap-2 mb-3 text-xs font-extrabold select-none">
            <span className="inline-flex items-center bg-num-cool/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5 shrink-0">
              ← 小さい (1)
            </span>
            <div className="flex-1 h-1 rounded-full bg-gradient-to-r from-num-cool via-num-warm to-num-hot border border-ink/20" />
            <span className="inline-flex items-center bg-num-hot/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5 shrink-0">
              大きい (99) →
            </span>
          </div>

          {/* モバイル向け縦1列オープンステージ */}
          <div className="sm:hidden">
            <div className="flex items-center gap-2 mb-2 text-[11px] font-extrabold select-none">
              <span className="inline-flex items-center bg-num-cool/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
                ▲ 小さい (1)
              </span>
            </div>
            <div className="space-y-2.5">
              {stagedCards.map((item, idx) => {
                const revealed = revealedByCardId.get(item.cardId);
                const isMine = item.uid === uid;
                const canReveal = isMine || isHost;

                if (!revealed) {
                  const rowContent = (
                    <>
                      <span className="font-display text-xs font-bold text-ink-muted w-6 text-center shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="font-display text-2xl font-extrabold text-ink-muted/70 w-14 h-12 rounded-xl border-2 border-ink bg-surface flex items-center justify-center shrink-0">
                        ?
                      </span>
                      <div className="flex-1 min-w-0 text-left">
                        <p
                          className={
                            item.hint
                              ? "text-sm font-extrabold text-ink leading-snug break-words"
                              : "text-xs font-bold text-ink-muted/70"
                          }
                        >
                          {item.hint || "（ヒントなし）"}
                        </p>
                        <p className="text-[11px] font-bold text-ink-muted truncate mt-0.5">
                          {item.playerName}
                          {isMine && <span className="text-brand ml-1">(あなた)</span>}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-ink shrink-0 ${
                          canReveal
                            ? "bg-primary text-white"
                            : "bg-surface text-ink-muted"
                        }`}
                      >
                        {canReveal ? "オープン" : "待機中"}
                      </span>
                    </>
                  );

                  if (canReveal) {
                    return (
                      <button
                        key={item.cardId}
                        type="button"
                        onClick={() => void handleReveal(item, idx)}
                        className={`w-full flex items-center gap-2.5 border-[3px] border-ink rounded-2xl p-2.5 shadow-[0_4px_0_#1E1B2E] cursor-pointer active:translate-y-0.5 ${
                          isMine
                            ? "bg-secondary/50 ring-2 ring-brand"
                            : "bg-secondary/35 ring-2 ring-primary/60"
                        }`}
                      >
                        {rowContent}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={item.cardId}
                      className="w-full flex items-center gap-2.5 border-[2.5px] border-ink rounded-2xl p-2.5 bg-surface/85 opacity-80"
                    >
                      {rowContent}
                    </div>
                  );
                }

                return (
                  <motion.div
                    key={item.cardId}
                    initial={{ rotateX: 80, scale: 0.94 }}
                    animate={
                      revealed.isMistake
                        ? { rotateX: 0, scale: 1, x: [0, -8, 8, -6, 6, 0] }
                        : { rotateX: 0, scale: [1.04, 1] }
                    }
                    transition={SPRING.bouncy}
                    className={`flex items-center gap-2.5 border-[3px] border-ink rounded-2xl p-2.5 shadow-[0_4px_0_#1E1B2E] ${
                      revealed.isMistake ? "bg-danger/15" : "bg-surface"
                    }`}
                  >
                    <span className="font-display text-xs font-bold text-ink-muted w-6 text-center shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className={`font-display text-2xl font-extrabold tabular-nums w-14 h-12 rounded-xl border-2 border-ink flex items-center justify-center shrink-0 ${getNumberToneClass(
                        revealed.value
                      )}`}
                    >
                      {revealed.value}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p
                        className={
                          revealed.hint
                            ? "text-sm font-extrabold text-ink leading-snug break-words"
                            : "text-xs font-bold text-ink-muted/70"
                        }
                      >
                        {revealed.hint || "（ヒントなし）"}
                      </p>
                      <p className="text-[11px] font-bold text-ink-muted truncate mt-0.5">
                        {revealed.playerName}
                      </p>
                    </div>
                    {revealed.isMistake && (
                      <span className="bg-danger text-white border-2 border-ink rounded-full px-2 py-0.5 text-[10px] font-extrabold shrink-0">
                        MISS!
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 mt-2 text-[11px] font-extrabold select-none">
              <span className="inline-flex items-center bg-num-hot/30 text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5">
                ▼ 大きい (99)
              </span>
            </div>
          </div>

          {/* PC向け横並びオープンステージ */}
          <div className="hidden sm:flex flex-wrap gap-3">
            {stagedCards.map((item, idx) => {
              const revealed = revealedByCardId.get(item.cardId);
              const isMine = item.uid === uid;
              const canReveal = isMine || isHost;

              if (!revealed) {
                const cardBody = (
                  <>
                    <div className="flex items-center gap-1">
                      <span className="bg-ink text-white font-display text-xs font-bold px-2 py-0.5 rounded-full">
                        #{idx + 1}
                      </span>
                      {isMine && (
                        <span className="bg-brand text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                          あなた
                        </span>
                      )}
                    </div>
                    <div className="w-full">
                      <p className="font-display text-2xl font-extrabold text-ink-muted/70">?</p>
                      <p
                        className={
                          item.hint
                            ? "text-xs sm:text-[13px] font-extrabold text-ink leading-snug line-clamp-2 mt-1 break-words"
                            : "text-[11px] font-bold text-ink-muted/70 mt-1"
                        }
                      >
                        {item.hint || "（ヒントなし）"}
                      </p>
                      <p className="text-[11px] font-bold text-ink-muted truncate mt-0.5">
                        {item.playerName}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold ${
                        canReveal ? "text-primary" : "text-ink-muted"
                      }`}
                    >
                      {canReveal ? "タップでオープン" : "待機中"}
                    </span>
                  </>
                );

                if (canReveal) {
                  return (
                    <button
                      key={item.cardId}
                      type="button"
                      onClick={() => void handleReveal(item, idx)}
                      className={`w-[120px] sm:w-[132px] h-[156px] rounded-2xl border-[3px] border-ink p-2.5 flex flex-col items-center justify-between text-center cursor-pointer transition-transform hover:-translate-y-1 active:translate-y-0.5 shadow-[0_5px_0_#1E1B2E] ${
                        isMine
                          ? "bg-secondary/50 ring-2 ring-brand"
                          : "bg-secondary/35 ring-2 ring-primary/60"
                      }`}
                    >
                      {cardBody}
                    </button>
                  );
                }

                return (
                  <div
                    key={item.cardId}
                    className="w-[120px] sm:w-[132px] h-[156px] rounded-2xl border-[3px] border-ink p-2.5 flex flex-col items-center justify-between text-center bg-surface/80 opacity-80 shadow-[0_3px_0_#1E1B2E]"
                  >
                    {cardBody}
                  </div>
                );
              }

              return (
                <motion.div
                  key={item.cardId}
                  initial={{ rotateY: 90, scale: 0.88 }}
                  animate={
                    revealed.isMistake
                      ? { rotateY: 0, scale: 1, x: [0, -8, 8, -6, 6, 0] }
                      : { rotateY: 0, scale: [1.12, 1] }
                  }
                  transition={SPRING.bouncy}
                  className={`relative w-[120px] sm:w-[132px] h-[156px] rounded-2xl border-[3px] border-ink shadow-[0_5px_0_#1E1B2E] p-2.5 flex flex-col items-center justify-between text-center ${getNumberToneClass(
                    revealed.value
                  )}`}
                >
                  <span className="bg-ink text-white font-display text-xs font-bold px-2 py-0.5 rounded-full">
                    #{idx + 1}
                  </span>
                  {revealed.isMistake && (
                    <span className="absolute -top-2.5 -right-2 bg-danger text-white border-2 border-ink text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                      MISS!
                    </span>
                  )}
                  <span className="font-display text-4xl font-extrabold tabular-nums leading-none">
                    {revealed.value}
                  </span>
                  <div className="w-full">
                    {revealed.hint && (
                      <p className="text-xs font-extrabold text-ink bg-white/85 rounded-lg px-1.5 py-0.5 truncate">
                        {revealed.hint}
                      </p>
                    )}
                    <p className="text-[11px] font-bold text-ink/75 truncate mt-0.5">
                      {revealed.playerName}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* 未配置のヒントメモ（playing時かつ未配置カードがある間のみ表示） */}
      {room.status === "playing" && playersWithUnstaged.length > 0 && (
        <section className="pop-card p-4 sm:p-5">
          <h2 className="text-base font-extrabold mb-3">未配置のヒントメモ</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {playersWithUnstaged.map(({ player: p, unstagedCardIds }) => {
              return (
                <div
                  key={p.uid}
                  className="bg-canvas border-2 border-ink rounded-2xl p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-ink-muted truncate">
                      {p.name}
                      {p.uid === uid && <span className="text-brand ml-1">(あなた)</span>}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isHost && p.uid !== uid && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`${p.name}さんを途中除外しますか？`)) {
                              void kickPlayer(roomId, p.uid);
                            }
                          }}
                          title="除外"
                          className="cursor-pointer p-1 text-ink-muted hover:text-danger"
                        >
                          <UserMinus className="w-3.5 h-3.5"/>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {unstagedCardIds.map((cid, i) => {
                      const hintText = p.hints?.[cid];
                      return (
                        <div
                          key={cid}
                          className={`w-full px-3 py-2 rounded-xl border-2 border-ink break-words ${
                            hintText
                              ? "bg-surface text-sm font-extrabold text-ink"
                              : "bg-tray text-xs font-bold text-ink-muted/75"
                          }`}
                        >
                          {hintText || `未入力のカード ${i + 1}`}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 自分の手札ドック（playing時のみ操作可能） */}
      {!isSpectator && room.status === "playing" && (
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
              {inPersonMode ? <EyeOff className="w-3.5 h-3.5"/> : <Eye className="w-3.5 h-3.5"/>}
              {inPersonMode ? "対面モードON（長押しで見る）" : "常時表示中"}
            </button>
          </div>

          {mySecretCards.length === 0 ? (
            <p className="text-center text-sm font-bold text-ink-muted py-4">
              配布された手札がありません
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {mySecretCards.map((card) => {
                const isRevealed = !inPersonMode || peekingCardId === card.cardId;
                const isStaged = stagedSet.has(card.cardId);
                const stagedItem = isStaged
                  ? stagedCards.find((c) => c.cardId === card.cardId)
                  : undefined;
                return (
                  <motion.div
                    key={card.cardId}
                    layout
                    transition={SPRING.bouncy}
                    className={`border-[3px] border-ink rounded-2xl p-3.5 shadow-[0_5px_0_#1E1B2E] flex items-center gap-3.5 ${
                      isStaged ? "bg-surface/85" : "bg-surface"
                    }`}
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
                      className={`cursor-pointer select-none touch-none shrink-0 w-20 h-24 rounded-2xl border-[3px] border-ink shadow-[0_4px_0_#1E1B2E] flex flex-col items-center justify-center ${
                        isRevealed ? getNumberToneClass(card.value) : "bg-ink text-secondary"
                      }`}
                    >
                      {isRevealed ? (
                        <span className="font-display text-4xl font-extrabold tabular-nums">
                          {card.value}
                        </span>
                      ) : (
                        <div className="flex flex-col items-center [transform:rotateY(180deg)]">
                          <Eye className="w-5 h-5 mb-1"/>
                          <span className="text-[10px] font-extrabold">長押し</span>
                        </div>
                      )}
                    </motion.button>

                    <div className="flex-1 min-w-0 space-y-2">
                      {isStaged ? (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center bg-secondary text-ink border-[1.5px] border-ink rounded-full px-2.5 py-0.5 text-[11px] font-extrabold">
                              配置済み
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-ink truncate">
                            {stagedItem?.hint || "（ヒントなし）"}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleUnstage(card.cardId)}
                            className="pop-chip w-full bg-surface text-ink py-1.5 text-xs font-extrabold flex items-center justify-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            レーンから戻す
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={localHints[card.cardId] ?? ""}
                            onChange={(e) => handleHintChange(card.cardId, e.target.value)}
                            placeholder="たとえ言葉メモ（任意）"
                            className="pop-input w-full px-3 py-2 text-sm font-bold"
                          />
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleStage(card.cardId, card.value)}
                            className="pop-button w-full bg-primary text-white py-2 text-sm flex items-center justify-center gap-1.5"
                          >
                            <Send className="w-4 h-4"/>
                            並び順レーンに出す
                          </button>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </motion.div>
  );
}