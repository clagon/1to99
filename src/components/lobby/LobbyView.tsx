"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Crown, Heart, Layers, Play, ShieldAlert, UserMinus, Users } from "lucide-react";
import { SPRING } from "@/lib/motion";
import {
  claimHost,
  kickPlayer,
  startRound,
  transferHost,
  updateRoomSettings,
} from "@/lib/roomActions";
import { sound } from "@/lib/sound";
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

  const handleClaimHost = async () => {
    if (!window.confirm("ホストが不在の場合のみ実行してください。ホスト権限を引き継ぎますか？")) {
      return;
    }
    sound.playPop();
    await claimHost(roomId, uid);
  };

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
            {!isHost && (
              <button
                type="button"
                onClick={handleClaimHost}
                className="text-xs font-bold text-ink-muted underline hover:text-ink flex items-center gap-1"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                ホストを引き継ぐ
              </button>
            )}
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
                    {pIsHost && (
                      <span className="inline-flex items-center gap-0.5 bg-secondary border-2 border-ink rounded-full px-2 py-0.5 text-[11px] font-extrabold shrink-0">
                        <Crown className="w-3 h-3" />
                        HOST
                      </span>
                    )}
                    <span className="font-bold text-sm truncate">
                      {p.name}
                      {isMe && <span className="text-xs text-brand ml-1">(あなた)</span>}
                    </span>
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
              {starting ? "カードを配布中..." : "1〜99のカードを配って開始！"}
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
