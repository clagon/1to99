"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import { SoundToggle } from "@/components/common/SoundToggle";
import { useAnonymousAuth } from "@/hooks/useAnonymousAuth";
import { useWebMcpTools } from "@/hooks/useWebMcpTools";
import { checkActiveMembership, createRoom, joinRoom } from "@/lib/roomActions";
import { sound } from "@/lib/sound";
import type { WebMcpToolDefinition } from "@/lib/webmcp";

const NAME_KEY = "1to99_player_name";
const ACTIVE_ROOM_KEY = "1to99_active_room_id";
const LEGACY_LAST_ROOM_KEY = "1to99_last_room_id";

export function HomeClient() {
  const router = useRouter();
  const { uid, loading: authLoading } = useAnonymousAuth();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? "");
    localStorage.removeItem(LEGACY_LAST_ROOM_KEY);
  }, []);

  useEffect(() => {
    if (authLoading || !uid) return;
    const activeRoomId = localStorage.getItem(ACTIVE_ROOM_KEY);
    if (!activeRoomId) return;

    let cancelled = false;
    void checkActiveMembership(activeRoomId, uid)
      .then((isActive) => {
        if (cancelled || busyRef.current) return;
        if (isActive) {
          router.replace(`/room/${activeRoomId}`);
        } else {
          localStorage.removeItem(ACTIVE_ROOM_KEY);
        }
      })
      .catch(() => {
        if (cancelled) return;
        localStorage.removeItem(ACTIVE_ROOM_KEY);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, uid, router]);

  const saveName = (value: string) => {
    setName(value);
    localStorage.setItem(NAME_KEY, value);
  };

  const handleCreate = async () => {
    if (!uid || busy) return;
    if (!name.trim()) {
      setError("ニックネームを入力してください");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const id = await createRoom(uid, name);
      localStorage.setItem(ACTIVE_ROOM_KEY, id);
      sound.playSuccess();
      router.push(`/room/${id}`);
    } catch (e) {
      sound.playMistake();
      setError(e instanceof Error ? e.message : "作成に失敗しました");
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleJoin = async (targetCode: string) => {
    if (!uid || busy) return;
    const code = targetCode.trim().toUpperCase();
    if (!name.trim()) {
      setError("ニックネームを入力してください");
      return;
    }
    if (code.length < 4) {
      setError("ルームコードを入力してください");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await joinRoom(code, uid, name);
      if (result === "not_found") {
        sound.playMistake();
        setError("そのルームコードは見つかりませんでした");
        busyRef.current = false;
        setBusy(false);
        return;
      }
      if (result === "kicked") {
        sound.playMistake();
        setError("このルームからは除外されています");
        busyRef.current = false;
        setBusy(false);
        return;
      }
      localStorage.setItem(ACTIVE_ROOM_KEY, code);
      sound.playPop();
      router.push(`/room/${code}`);
    } catch (e) {
      sound.playMistake();
      setError(e instanceof Error ? e.message : "入室に失敗しました");
      busyRef.current = false;
      setBusy(false);
    }
  };

  const homeWebMcpTools: WebMcpToolDefinition[] = [
    {
      name: "get_home_state",
      description:
        "トップページの現在の入力中ニックネーム、ルームコード、処理中状態を取得します。",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        name,
        roomCode,
        busy,
      }),
    },
    {
      name: "create_room",
      description:
        "「1 to 99」の新しいルームを作成してロビー画面へ移動します。",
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
        if (busyRef.current) {
          return { ok: false, message: "別の処理を実行中です。" };
        }
        const rawName =
          typeof input.playerName === "string" ? input.playerName : name;
        const finalName = rawName.trim().slice(0, 16);
        if (!finalName) {
          return { ok: false, message: "ニックネームを入力してください" };
        }
        saveName(finalName);
        busyRef.current = true;
        setBusy(true);
        setError(null);
        try {
          const id = await createRoom(uid, finalName);
          localStorage.setItem(ACTIVE_ROOM_KEY, id);
          sound.playSuccess();
          router.push(`/room/${id}`);
          return {
            ok: true,
            roomId: id,
            inviteUrl: `${window.location.origin}/room/${id}`,
          };
        } catch (e) {
          sound.playMistake();
          const message = e instanceof Error ? e.message : "作成に失敗しました";
          setError(message);
          busyRef.current = false;
          setBusy(false);
          return { ok: false, message };
        }
      },
    },
    {
      name: "join_room",
      description:
        "ルームコードを指定して「1 to 99」の既存ルームへ参加します。",
      inputSchema: {
        type: "object",
        properties: {
          roomCode: {
            type: "string",
            description: "参加するルームのコード（4文字以上、大文字小文字不問）。",
          },
          playerName: {
            type: "string",
            description:
              "プレイヤーのニックネーム（最大16文字）。省略時は現在入力中のニックネームを使用します。",
          },
        },
        required: ["roomCode"],
      },
      execute: async (input) => {
        if (!uid) {
          return { ok: false, message: "認証の準備中です。" };
        }
        if (busyRef.current) {
          return { ok: false, message: "別の処理を実行中です。" };
        }
        const code =
          typeof input.roomCode === "string"
            ? input.roomCode.trim().toUpperCase()
            : "";
        const rawName =
          typeof input.playerName === "string" ? input.playerName : name;
        const finalName = rawName.trim().slice(0, 16);
        if (!finalName) {
          return { ok: false, message: "ニックネームを入力してください" };
        }
        if (code.length < 4) {
          return { ok: false, message: "ルームコードを入力してください" };
        }
        saveName(finalName);
        setRoomCode(code);
        busyRef.current = true;
        setBusy(true);
        setError(null);
        try {
          const result = await joinRoom(code, uid, finalName);
          if (result === "not_found") {
            sound.playMistake();
            const message = "そのルームコードは見つかりませんでした";
            setError(message);
            busyRef.current = false;
            setBusy(false);
            return { ok: false, message };
          }
          if (result === "kicked") {
            sound.playMistake();
            const message = "このルームからは除外されています";
            setError(message);
            busyRef.current = false;
            setBusy(false);
            return { ok: false, message };
          }
          localStorage.setItem(ACTIVE_ROOM_KEY, code);
          sound.playPop();
          router.push(`/room/${code}`);
          return {
            ok: true,
            roomId: code,
            status: result,
          };
        } catch (e) {
          sound.playMistake();
          const message = e instanceof Error ? e.message : "入室に失敗しました";
          setError(message);
          busyRef.current = false;
          setBusy(false);
          return { ok: false, message };
        }
      },
    },
  ];

  useWebMcpTools({
    tools: homeWebMcpTools,
    registrationKey: `home:${uid ?? ""}`,
    enabled: !authLoading && Boolean(uid),
  });

  return (
    <>
      <div className="fixed top-4 right-4 z-20">
        <SoundToggle />
      </div>

      <div className="pop-card p-5 sm:p-6 space-y-5">
        <div>
          <label htmlFor="nickname" className="block text-xs font-extrabold mb-1.5">
            ニックネーム
          </label>
          <input
            id="nickname"
            type="text"
            maxLength={16}
            value={name}
            onChange={(e) => saveName(e.target.value)}
            placeholder="例：そら"
            className="pop-input w-full px-3.5 py-2.5 text-base font-bold"
          />
        </div>

        {error && (
          <p className="text-xs font-bold text-danger bg-danger/10 border border-danger rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={authLoading || busy}
          onClick={handleCreate}
          className="pop-button w-full bg-primary text-white py-3.5 text-base flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" />
          あたらしくルームを作る
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t-2 border-border-soft" />
          <span className="mx-3 text-xs font-extrabold text-ink-muted">またはコードで参加</span>
          <div className="flex-grow border-t-2 border-border-soft" />
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="6桁コード"
            aria-label="6桁のルームコード"
            className="pop-input flex-1 px-3.5 py-2.5 font-display text-lg font-bold tracking-widest uppercase text-center"
          />
          <button
            type="button"
            disabled={authLoading || busy}
            onClick={() => handleJoin(roomCode)}
            className="pop-button bg-brand text-white px-5 flex items-center gap-1 text-sm"
          >
            参加
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
