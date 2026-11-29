"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING } from "@/lib/motion";
import type { RoomStatus } from "@/types/game";

interface Props {
  status: RoomStatus;
  roundId: number;
}

interface OverlayInfo {
  key: string;
  label: string;
  badgeClass: string;
}

function getOverlayInfo(status: RoomStatus, roundId: number): OverlayInfo {
  switch (status) {
    case "playing":
      return {
        key: `playing-${roundId}`,
        label: `ROUND ${roundId} START!`,
        badgeClass: "bg-primary text-white",
      };
    case "revealing":
      return {
        key: `revealing-${roundId}`,
        label: "答え合わせ！",
        badgeClass: "bg-secondary text-ink",
      };
    case "result":
      return {
        key: `result-${roundId}`,
        label: "RESULT!",
        badgeClass: "bg-brand text-white",
      };
    case "lobby":
      return {
        key: `lobby-${roundId}`,
        label: "ロビーへ",
        badgeClass: "bg-surface text-ink",
      };
  }
}

export function PhaseTransitionOverlay({ status, roundId }: Props) {
  const prevStatusRef = useRef<RoomStatus | null>(null);
  const [active, setActive] = useState<OverlayInfo | null>(null);

  useEffect(() => {
    if (prevStatusRef.current === null) {
      prevStatusRef.current = status;
      return;
    }
    if (prevStatusRef.current === status) return;

    prevStatusRef.current = status;
    setActive(getOverlayInfo(status, roundId));
    const timer = window.setTimeout(() => {
      setActive(null);
    }, 580);
    return () => window.clearTimeout(timer);
  }, [status, roundId]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={active.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-canvas/85 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ scale: 0.82, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 1.08, y: -10, opacity: 0 }}
            transition={SPRING.bouncy}
            className="flex flex-col items-center gap-3 px-8 py-6 rounded-3xl bg-surface border-[3px] border-ink shadow-[0_8px_0_#1E1B2E]"
          >
            <img
              src="/logo.svg"
              alt="1to 99"
              className="h-14 sm:h-16 w-auto drop-shadow-[0_3px_0_rgba(30,27,46,0.12)]"
            />
            <span
              className={`pop-badge px-4 py-1 text-sm sm:text-base font-extrabold tracking-wide ${active.badgeClass}`}
            >
              {active.label}
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
