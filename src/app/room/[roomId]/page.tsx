"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Home, Link2, LogOut } from "lucide-react";
import { PhaseTransitionOverlay } from "@/components/common/PhaseTransitionOverlay";
import { SoundToggle } from "@/components/common/SoundToggle";
import { PlayingView } from "@/components/game/PlayingView";
import { LobbyView } from "@/components/lobby/LobbyView";
import { ResultView } from "@/components/result/ResultView";
import { useAnonymousAuth } from "@/hooks/useAnonymousAuth";
import { useRoom } from "@/hooks/useRoom";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { SPRING } from "@/lib/motion";
import { joinRoom, leaveRoom } from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { WebMcpToolDefinition } from "@/lib/webmcp";
import type { RoomStatus } from "@/types/game";

const NAME_KEY = "1to99_player_name";
const ACTIVE_ROOM_KEY = "1to99_active_room_id";
const FINAL_REVEAL_HOLD_MS = 1500;

export default function RoomPage() {
  const router = useRouter();
  const params = useParams<{ roomId: string }>();
  const roomId = (params.roomId ?? "").toUpperCase();
  const { uid, loading: authLoading } = useAnonymousAuth();
  const { room, players, topics, secret, me, isHost, notFound, loading } = useRoom(roomId, uid);

  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copiedType, setCopiedType] = useState<"code" | "url" | null>(null);
  const [settledStatus, setSettledStatus] = useState<RoomStatus | null>(null);

  const initializedSoundRef = useRef(false);
  const prevPlayedLen = useRef<number>(0);

  useEffect(() => {
    setJoinName(localStorage.getItem(NAME_KEY) ?? "");
  }, []);

  useEffect(() => {
    if (leaving) return;
    if (notFound || me?.role === "kicked") {
      if (localStorage.getItem(ACTIVE_ROOM_KEY) === roomId) {
        localStorage.removeItem(ACTIVE_ROOM_KEY);
      }
      return;
    }
    if (roomId && me) {
      localStorage.setItem(ACTIVE_ROOM_KEY, roomId);
    }
  }, [roomId, me, notFound, leaving]);

  useEffect(() => {
    if (!room) return;
    const currentLen = room.revealedCards.length;

    if (!initializedSoundRef.current) {
      initializedSoundRef.current = true;
      prevPlayedLen.current = currentLen;
      return;
    }

    if (currentLen > prevPlayedLen.current) {
      const latest = room.revealedCards[currentLen - 1];
      if (latest?.isMistake) {
        sound.playMistake();
      } else {
        sound.playPop();
      }
    }
    prevPlayedLen.current = currentLen;
  }, [room]);

  const roomStatus = room?.status ?? null;

  useEffect(() => {
    if (!roomStatus) return;
    if (settledStatus === "revealing" && roomStatus === "result") {
      const timer = window.setTimeout(() => {
        setSettledStatus("result");
      }, FINAL_REVEAL_HOLD_MS);
      return () => window.clearTimeout(timer);
    }
    setSettledStatus(roomStatus);
  }, [roomStatus, settledStatus]);

  const handleCopy = async (type: "code" | "url") => {
    const text = type === "code" ? roomId : window.location.href;
    await navigator.clipboard.writeText(text);
    sound.playPop();
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1600);
  };

  const handleDirectJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !joinName.trim() || joining) return;
    setJoining(true);
    localStorage.setItem(NAME_KEY, joinName.trim());
    try {
      const result = await joinRoom(roomId, uid, joinName.trim());
      if (result === "joined" || result === "spectator") {
        localStorage.setItem(ACTIVE_ROOM_KEY, roomId);
        sound.playSuccess();
      }
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async () => {
    if (!uid || leaving) return;
    const message =
      room?.status === "playing" || room?.status === "revealing"
        ? "プレイ中ですが、このルームから退室しますか？"
        : "このルームから退室しますか？";
    if (!window.confirm(message)) return;

    setLeaving(true);
    localStorage.removeItem(ACTIVE_ROOM_KEY);
    try {
      await leaveRoom(roomId, uid);
      sound.playUndo();
      router.replace("/");
    } catch {
      setLeaving(false);
    }
  };

  const preJoinTools: WebMcpToolDefinition[] = [
    {
      name: "join_current_room",
      description:
        "現在開いている招待URLのルームへニックネームを設定して参加します。",
      inputSchema: {
        type: "object",
        properties: {
          playerName: {
            type: "string",
            description:
              "プレイヤーのニックネーム（最大16文字）。省略時は現在入力中のニックネームを使用します。",
          },
        },
      },
      execute: async (input) => {
        if (!uid) {
          return { ok: false, message: "認証の準備中です。" };
        }
        if (joining) {
          return { ok: false, message: "入室処理中です。" };
        }
        const rawName =
          typeof input.playerName === "string" ? input.playerName : joinName;
        const finalName = rawName.trim().slice(0, 16);
        if (!finalName) {
          return { ok: false, message: "ニックネームを入力してください" };
        }
        setJoining(true);
        setJoinName(finalName);
        localStorage.setItem(NAME_KEY, finalName);
        try {
          const result = await joinRoom(roomId, uid, finalName);
          if (result === "not_found") {
            sound.playMistake();
            return { ok: false, message: "ルームが見つかりませんでした" };
          }
          if (result === "kicked") {
            sound.playMistake();
            return { ok: false, message: "このルームからは除外されています" };
          }
          localStorage.setItem(ACTIVE_ROOM_KEY, roomId);
          sound.playSuccess();
          return { ok: true, roomId, status: result };
        } catch (e) {
          sound.playMistake();
          return {
            ok: false,
            message: e instanceof Error ? e.message : "入室に失敗しました",
          };
        } finally {
          setJoining(false);
        }
      },
    },
  ];

  useWebMcpTools({
    tools: preJoinTools,
    registrationKey: `room-prejoin:${roomId}:${uid ?? ""}`,
    enabled:
      !authLoading &&
      !loading &&
      Boolean(uid) &&
      Boolean(room) &&
      !notFound &&
      !me,
  });

  if (authLoading || loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center font-bold text-ink-muted">
        ルームへ接続中...
      </div>
    );
  }

  if (notFound || !room || !uid) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <div className="pop-card p-6 max-w-sm w-full text-center space-y-4">
          <p className="text-lg font-extrabold">ルームが見つかりませんでした</p>
          <p className="text-xs text-ink-muted">
            コードが間違っているか、ルームが存在しない可能性があります。
          </p>
          <Link href="/" className="pop-button inline-flex items-center gap-1.5 bg-brand text-white px-5 py-2.5 text-sm">
            <Home className="w-4 h-4" />
            トップに戻る
          </Link>
        </div>
      </main>
    );
  }

  if (me?.role === "kicked") {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <div className="pop-card p-6 max-w-sm w-full text-center space-y-4">
          <p className="text-lg font-extrabold text-danger">ルームから除外されました</p>
          <Link href="/" className="pop-button inline-flex items-center gap-1.5 bg-surface px-5 py-2.5 text-sm">
            トップに戻る
          </Link>
        </div>
      </main>
    );
  }

  if (!me) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <form onSubmit={handleDirectJoin} className="pop-card p-6 max-w-sm w-full space-y-4">
          <div className="text-center">
            <img src="/logo.svg" alt="1to 99" className="h-12 w-auto mx-auto mb-2" />
            <p className="text-xs font-bold text-ink-muted">
              ルーム <span className="font-display text-brand text-sm">{roomId}</span> へ参加
            </p>
          </div>
          <input
            type="text"
            required
            maxLength={16}
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="ニックネームを入力"
            className="pop-input w-full px-3.5 py-2.5 text-base font-bold"
          />
          <button
            type="submit"
            disabled={joining}
            className="pop-button w-full bg-primary text-white py-3 text-sm"
          >
            {joining
              ? "入室中..."
              : room.status === "playing"
              ? "観戦として入室する"
              : "このルームに参加する"}
          </button>
        </form>
      </main>
    );
  }

  const effectiveStatus: RoomStatus =
    settledStatus === "revealing" && room.status === "result" ? "revealing" : room.status;
  const displayRoom = effectiveStatus === room.status ? room : { ...room, status: effectiveStatus };

  return (
    <div className="min-h-dvh flex flex-col">
      <PhaseTransitionOverlay status={effectiveStatus} roundId={room.roundId} />
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-sm border-b-[3px] border-ink">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="shrink-0 select-none">
            <img src="/logo.svg" alt="1to 99" className="h-8 sm:h-9 w-auto" />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleCopy("code")}
              className="pop-chip bg-surface px-2.5 py-1.5 text-xs font-display font-bold tracking-wider flex items-center gap-1"
            >
              {copiedType === "code" ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-brand" />
              )}
              {roomId}
            </button>

            <button
              type="button"
              onClick={() => handleCopy("url")}
              className="pop-chip bg-secondary px-2.5 py-1.5 text-xs font-extrabold flex items-center gap-1"
            >
              {copiedType === "url" ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {copiedType === "url" ? "コピー済" : "招待URL"}
              </span>
            </button>

            <SoundToggle />

            <button
              type="button"
              disabled={leaving}
              onClick={handleLeave}
              aria-label="ルームから退室する"
              className="pop-chip bg-surface px-2.5 py-1.5 text-xs font-extrabold text-danger flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{leaving ? "退室中..." : "退室"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={effectiveStatus}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={SPRING.gentle}
          >
            {effectiveStatus === "lobby" && (
              <LobbyView
                roomId={roomId}
                uid={uid}
                room={displayRoom}
                players={players}
                topics={topics}
                isHost={isHost}
              />
            )}
            {(effectiveStatus === "playing" || effectiveStatus === "revealing") && (
              <PlayingView
                roomId={roomId}
                uid={uid}
                room={displayRoom}
                players={players}
                me={me}
                secret={secret}
                isHost={isHost}
              />
            )}
            {effectiveStatus === "result" && (
              <ResultView roomId={roomId} room={displayRoom} isHost={isHost} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
