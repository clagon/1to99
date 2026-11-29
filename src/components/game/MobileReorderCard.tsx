"use client";

import { Reorder, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import type { StagedCard } from "@/types/game";

interface Props {
  item: StagedCard;
  idx: number;
  total: number;
  isMine: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onUnstage: () => void;
  onDragEnd: () => void;
}

export function MobileReorderCard({
  item,
  idx,
  total,
  isMine,
  onMoveUp,
  onMoveDown,
  onUnstage,
  onDragEnd,
}: Props) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEnd}
      whileDrag={{ scale: 1.02, zIndex: 20 }}
      className={`border-[3px] border-ink rounded-2xl p-2.5 shadow-[0_4px_0_#1E1B2E] flex items-center gap-2.5 select-none ${
        isMine ? "bg-brand/10 ring-2 ring-brand" : "bg-surface"
      }`}
    >
      <button
        type="button"
        onPointerDown={(e) => dragControls.start(e)}
        aria-label="ドラッグして並べ替え"
        className="touch-none cursor-grab active:cursor-grabbing p-1 text-ink-muted hover:text-ink shrink-0"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="bg-ink text-white font-display text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
            #{idx + 1}
          </span>
          {isMine && (
            <span className="bg-brand text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0">
              あなた
            </span>
          )}
          <span className="text-[11px] font-bold text-ink-muted truncate">
            {item.playerName}
          </span>
        </div>
        <p
          className={
            item.hint
              ? "text-sm font-extrabold text-ink leading-snug break-words"
              : "text-xs font-bold text-ink-muted/70"
          }
        >
          {item.hint || "（ヒントなし）"}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            disabled={idx === 0}
            onClick={onMoveUp}
            aria-label="上へ移動"
            className="cursor-pointer disabled:opacity-30 disabled:pointer-events-none p-1 rounded-lg bg-tray border border-ink enabled:hover:bg-secondary"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={idx === total - 1}
            onClick={onMoveDown}
            aria-label="下へ移動"
            className="cursor-pointer disabled:opacity-30 disabled:pointer-events-none p-1 rounded-lg bg-tray border border-ink enabled:hover:bg-secondary"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {isMine && (
          <button
            type="button"
            onClick={onUnstage}
            title="手札に戻す"
            aria-label="手札に戻す"
            className="cursor-pointer p-1 text-ink-muted hover:text-danger"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </Reorder.Item>
  );
}
