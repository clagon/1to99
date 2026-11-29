"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Crown, Heart, Layers, Play, UserMinus, Users } from "lucide-react";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { SPRING } from "@/lib/motion";
import {
  addTopicsBulk,
  deleteTopic,
  kickPlayer,
  selectCurrentTopic,
  startRound,
  transferHost,
  updateRoomSettings,
} from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { WebMcpToolDefinition } from "@/lib/webmcp";
import type { PlayerDoc, RoomDoc, TopicDoc } from "@/types/game";
import { TopicStockPanel } from "./TopicStockPanel";

interface Props {
  roomId: string;
  uid: string;
  room: RoomDoc;
  players: PlayerDoc[];
  topics: TopicDoc[];
  isHost: boolean;
}

export function LobbyView({ roomId, uid, room, players, topics, isHost }: Props) {
  const [selectedTopicId, setSelectedTopicId] = useState<string | undefined>(undefined);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePlayers = players.filter((p) => p.role !== "kicked");

  const handleStart = async () => {
    setError(null);
    setStarting(true);
    try {
      await startRound(roomId, room, players, selectedTopicId);
      sound.playSuccess();
    } catch (e) {
      sound.playMistake();
      setError(e instanceof Error ? e.message : "開始に失敗しました");
    } finally {
      setStarting(false);
    }
  };

  const lobbyTools: WebMcpToolDefinition[] = [
    {
      name: "get_lobby_state",
      description:
        "現在のロビー画面のルーム情報、設定、選択中のお題、参加者一覧、お題ストック一覧を取得します。",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        roomId,
        inviteUrl: window.location.href,
        isHost,
        settings: room.settings,
        currentTopic: room.currentTopic,
        selectedTopicId: selectedTopicId ?? null,
        players: activePlayers.map((p) => ({
          uid: p.uid,
          name: p.name,
          isHost: p.uid === room.hostUid,
          isMe: p.uid === uid,
        })),
        topics: topics.map((t) => ({
          id: t.id,
          text: t.text,
          used: t.used,
        })),
      }),
    },
    {
      name: "add_topics",
      description:
        "1〜99の数字を言葉で例える協力ゲーム「1 to 99」のお題ストックに、新しいお題を一括追加します。",
      inputSchema: {
        type: "object",
        properties: {
          topics: {
            type: "array",
            items: { type: "string" },
            minItems: 1,
            maxItems: 50,
            description:
              "追加するお題の配列（最大50件）。「お題（1: 〇〇 〜 99: 〇〇）」のように1と99の基準を含める形式を推奨します。",
          },
        },
        required: ["topics"],
      },
      execute: async (input) => {
        const rawTopics = Array.isArray(input.topics) ? input.topics : [];
        const cleaned = rawTopics
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 50);

        if (cleaned.length === 0) {
          return {
            ok: false,
            addedCount: 0,
            message: "追加できる有効なお題がありませんでした。",
          };
        }

        const addedCount = await addTopicsBulk(roomId, uid, cleaned);
        sound.playSuccess();
        return {
          ok: true,
          addedCount,
          message: `${addedCount}件のお題をストックに追加しました。`,
        };
      },
    },
    {
      name: "delete_topic",
      description: "お題ストックから指定したIDのお題を削除します。",
      inputSchema: {
        type: "object",
        properties: {
          topicId: {
            type: "string",
            description: "削除するお題のID（get_lobby_state で取得）。",
          },
        },
        required: ["topicId"],
      },
      execute: async (input) => {
        const topicId =
          typeof input.topicId === "string" ? input.topicId.trim() : "";
        if (!topicId) {
          return { ok: false, message: "topicId を指定してください。" };
        }
        const exists = topics.some((t) => t.id === topicId);
        if (!exists) {
          return { ok: false, message: "指定されたお題が見つかりませんでした。" };
        }
        await deleteTopic(roomId, topicId);
        if (selectedTopicId === topicId) {
          setSelectedTopicId(undefined);
        }
        sound.playFlip();
        return { ok: true, topicId, message: "お題を削除しました。" };
      },
    },
    ...(isHost
      ? ([
          {
            name: "update_room_settings",
            description:
              "ラウンド設定（1人あたりの手札枚数・ライフ数）を変更します（ホスト専用）。",
            inputSchema: {
              type: "object",
              properties: {
                cardsPerPlayer: {
                  type: "number",
                  enum: [1, 2, 3, 4],
                  description: "1人あたりの手札枚数（1, 2, 3, 4 のいずれか）。",
                },
                maxLife: {
                  type: "number",
                  enum: [1, 2, 3, 5],
                  description: "ライフ数（1, 2, 3, 5 のいずれか）。",
                },
              },
            },
            execute: async (input) => {
              const hasCards = input.cardsPerPlayer !== undefined;
              const hasLife = input.maxLife !== undefined;
              if (!hasCards && !hasLife) {
                return {
                  ok: false,
                  message:
                    "cardsPerPlayer または maxLife の少なくとも一方を指定してください。",
                };
              }

              const allowedCards = [1, 2, 3, 4];
              const allowedLife = [1, 2, 3, 5];

              let nextCards = room.settings.cardsPerPlayer;
              if (hasCards) {
                if (
                  typeof input.cardsPerPlayer !== "number" ||
                  !allowedCards.includes(input.cardsPerPlayer)
                ) {
                  return {
                    ok: false,
                    message: "cardsPerPlayer は 1, 2, 3, 4 のいずれかを指定してください。",
                  };
                }
                nextCards = input.cardsPerPlayer;
              }

              let nextLife = room.settings.maxLife;
              if (hasLife) {
                if (
                  typeof input.maxLife !== "number" ||
                  !allowedLife.includes(input.maxLife)
                ) {
                  return {
                    ok: false,
                    message: "maxLife は 1, 2, 3, 5 のいずれかを指定してください。",
                  };
                }
                nextLife = input.maxLife;
              }

              const nextSettings = {
                cardsPerPlayer: nextCards,
                maxLife: nextLife,
              };
              await updateRoomSettings(roomId, nextSettings);
              sound.playPop();
              return { ok: true, settings: nextSettings };
            },
          },
          {
            name: "select_topic",
            description:
              "今回のお題をストックIDまたは自由入力テキストで設定します（ホスト専用）。",
            inputSchema: {
              type: "object",
              properties: {
                topicId: {
                  type: "string",
                  description: "ストックから選択するお題のID。",
                },
                topicText: {
                  type: "string",
                  description: "直接入力するお題テキスト。",
                },
              },
            },
            execute: async (input) => {
              if (typeof input.topicId === "string" && input.topicId.trim()) {
                const targetId = input.topicId.trim();
                const found = topics.find((t) => t.id === targetId);
                if (!found) {
                  return {
                    ok: false,
                    message: "指定されたお題IDが見つかりませんでした。",
                  };
                }
                setSelectedTopicId(found.id);
                await selectCurrentTopic(roomId, found.text);
                sound.playPop();
                return {
                  ok: true,
                  topicId: found.id,
                  currentTopic: found.text,
                };
              }

              if (typeof input.topicText === "string") {
                const text = input.topicText.trim();
                setSelectedTopicId(undefined);
                await selectCurrentTopic(roomId, text);
                sound.playPop();
                return {
                  ok: true,
                  topicId: null,
                  currentTopic: text,
                };
              }

              return {
                ok: false,
                message: "topicId または topicText を指定してください。",
              };
            },
          },
          {
            name: "pick_random_topic",
            description:
              "未消化のお題ストックからランダムに1件選んで今回のお題に設定します（ホスト専用）。",
            inputSchema: {
              type: "object",
              properties: {},
            },
            execute: async () => {
              const unused = topics.filter((t) => !t.used);
              if (unused.length === 0) {
                return {
                  ok: false,
                  message: "未消化のお題がストックにありません。",
                };
              }
              const chosen = unused[Math.floor(Math.random() * unused.length)];
              setSelectedTopicId(chosen.id);
              await selectCurrentTopic(roomId, chosen.text);
              sound.playSuccess();
              return {
                ok: true,
                topicId: chosen.id,
                currentTopic: chosen.text,
              };
            },
          },
          {
            name: "start_round",
            description: "現在の設定とお題で新しいラウンドを開始します（ホスト専用）。",
            inputSchema: {
              type: "object",
              properties: {},
            },
            execute: async () => {
              if (starting) {
                return { ok: false, message: "すでに開始処理中です。" };
              }
              if (activePlayers.length < 1) {
                return {
                  ok: false,
                  message: "開始するには参加者が1人以上必要です。",
                };
              }
              setError(null);
              setStarting(true);
              try {
                await startRound(roomId, room, players, selectedTopicId);
                sound.playSuccess();
                return {
                  ok: true,
                  message: "ラウンドを開始しました。",
                };
              } catch (e) {
                sound.playMistake();
                const message =
                  e instanceof Error ? e.message : "開始に失敗しました";
                setError(message);
                return { ok: false, message };
              } finally {
                setStarting(false);
              }
            },
          },
        ] satisfies WebMcpToolDefinition[])
      : []),
  ];

  useWebMcpTools({
    tools: lobbyTools,
    registrationKey: `lobby:${roomId}:${uid}:${isHost ? "host" : "guest"}`,
    enabled: Boolean(roomId && uid),
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* 左カラム: 参加者・設定・開始 */}
      <div className="lg:col-span-5 space-y-5">
        <section className="pop-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <Users className="w-4 h-4 text-brand" />
              メンバー（{activePlayers.length}人）
            </h2>
          </div>

          <ul className="space-y-2">
            {activePlayers.map((p) => {
              const pIsHost = p.uid === room.hostUid;
              const isMe = p.uid === uid;
              return (
                <motion.li
                  key={p.uid}
                  layout
                  transition={SPRING.gentle}
                  className="flex items-center justify-between gap-2 bg-tray rounded-xl px-3 py-2 border-2 border-ink"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-sm truncate">
                      {p.name}
                      {isMe && <span className="text-xs text-brand ml-1">(あなた)</span>}
                    </span>
                    {pIsHost && (
                      <span className="inline-flex items-center gap-0.5 bg-secondary border-2 border-ink rounded-full px-2 py-0.5 text-[11px] font-extrabold shrink-0">
                        <Crown className="w-3 h-3" />
                        HOST
                      </span>
                    )}
                  </div>

                  {isHost && !isMe && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`${p.name}さんにホストを譲りますか？`)) {
                            sound.playPop();
                            void transferHost(roomId, p.uid);
                          }
                        }}
                        title="ホストを譲る"
                        className="pop-chip bg-surface px-2 py-1 text-[11px] font-bold"
                      >
                        委譲
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`${p.name}さんをルームから除外しますか？`)) {
                            sound.playFlip();
                            void kickPlayer(roomId, p.uid);
                          }
                        }}
                        title="除外"
                        className="pop-chip bg-surface p-1 text-danger"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </motion.li>
              );
            })}
          </ul>
        </section>

        {/* ラウンド設定 */}
        <section className="pop-card p-4 sm:p-5">
          <h2 className="text-base font-extrabold mb-3">ラウンド設定</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-brand" />
                1人あたりの手札枚数
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sound.playPop();
                      void updateRoomSettings(roomId, {
                        ...room.settings,
                        cardsPerPlayer: num,
                      });
                    }}
                    className={`pop-chip w-9 h-9 font-display font-bold text-sm ${
                      room.settings.cardsPerPlayer === num
                        ? "bg-brand text-white"
                        : "bg-surface text-ink"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-danger fill-danger" />
                ライフ数
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 5].map((life) => (
                  <button
                    key={life}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sound.playPop();
                      void updateRoomSettings(roomId, {
                        ...room.settings,
                        maxLife: life,
                      });
                    }}
                    className={`pop-chip w-9 h-9 font-display font-bold text-sm ${
                      room.settings.maxLife === life
                        ? "bg-primary text-white"
                        : "bg-surface text-ink"
                    }`}
                  >
                    {life}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p className="mt-3 text-xs font-bold text-danger bg-danger/10 border border-danger rounded-lg p-2">
              {error}
            </p>
          )}

          {isHost ? (
            <button
              type="button"
              disabled={starting || activePlayers.length < 1}
              onClick={handleStart}
              className="pop-button w-full mt-5 bg-primary text-white py-3.5 text-base flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5 fill-current" />
              {starting ? "開始中..." : "ゲーム開始"}
            </button>
          ) : (
            <div className="mt-5 text-center text-sm font-bold text-ink-muted bg-tray py-3 rounded-xl border-2 border-ink">
              ホストがゲームを開始するのを待っています...
            </div>
          )}
        </section>
      </div>

      {/* 右カラム: お題ストック & ChatGPT */}
      <div className="lg:col-span-7">
        <TopicStockPanel
          roomId={roomId}
          uid={uid}
          isHost={isHost}
          currentTopic={room.currentTopic}
          topics={topics}
          selectedTopicId={selectedTopicId}
          onSelectTopicId={setSelectedTopicId}
        />
      </div>
    </div>
  );
}
