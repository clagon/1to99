"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Plus } from "lucide-react";
import { SoundToggle } from "@/components/common/SoundToggle";
import { useAnonymousAuth } from "@/hooks/useAnonymousAuth";
import { SPRING } from "@/lib/motion";
import { checkActiveMembership, createRoom, joinRoom } from "@/lib/roomActions";
import { sound } from "@/lib/sound";

const NAME_KEY = "1to99_player_name";
const ACTIVE_ROOM_KEY = "1to99_active_room_id";
const LEGACY_LAST_ROOM_KEY = "1to99_last_room_id";

export default function HomePage() {
  const router = useRouter();
  const { uid, loading: authLoading } = useAnonymousAuth();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [checkingActiveRoom, setCheckingActiveRoom] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? "");
    localStorage.removeItem(LEGACY_LAST_ROOM_KEY);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const activeRoomId = localStorage.getItem(ACTIVE_ROOM_KEY);
    if (!uid || !activeRoomId) {
      setCheckingActiveRoom(false);
      return;
    }

    let cancelled = false;
    void checkActiveMembership(activeRoomId, uid)
      .then((isActive) => {
        if (cancelled) return;
        if (isActive) {
          router.replace(`/room/${activeRoomId}`);
        } else {
          localStorage.removeItem(ACTIVE_ROOM_KEY);
          setCheckingActiveRoom(false);
        }
      })
      .catch(() => {
        if (cancelled) return;
        localStorage.removeItem(ACTIVE_ROOM_KEY);
        setCheckingActiveRoom(false);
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
    setBusy(true);
    setError(null);
    try {
      const result = await joinRoom(code, uid, name);
      if (result === "not_found") {
        sound.playMistake();
        setError("そのルームコードは見つかりませんでした");
        setBusy(false);
        return;
      }
      if (result === "kicked") {
        sound.playMistake();
        setError("このルームからは除外されています");
        setBusy(false);
        return;
      }
      localStorage.setItem(ACTIVE_ROOM_KEY, code);
      sound.playPop();
      router.push(`/room/${code}`);
    } catch (e) {
      sound.playMistake();
      setError(e instanceof Error ? e.message : "入室に失敗しました");
      setBusy(false);
    }
  };

  if (checkingActiveRoom) {
    return (
      <main className="min-h-dvh flex items-center justify-center font-bold text-ink-muted">
        参加中のルームを確認中...
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="fixed top-4 right-4">
        <SoundToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING.bouncy}
        className="w-full max-w-md space-y-6"
      >
        <div className="flex flex-col items-center text-center">
          <motion.img
            src="/logo.svg"
            alt="1to 99"
            whileHover={{ scale: 1.04, rotate: -1.5 }}
            transition={SPRING.tactile}
            className="h-20 sm:h-24 w-auto mb-2 drop-shadow-[0_4px_0_rgba(30,27,46,0.12)]"
          />
          <p className="text-sm font-bold text-ink-muted">
            数字を言葉で例えて、小さい順に出し合おう！
          </p>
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
      </motion.div>
    </main>
  );
}
