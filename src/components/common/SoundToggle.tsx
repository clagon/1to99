"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { sound } from "@/lib/sound";

export function SoundToggle() {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(sound.isMuted());
  }, []);

  const handleToggle = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
    if (!next) sound.playPop();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={muted ? "効果音をオンにする" : "効果音をミュートする"}
      className="pop-chip bg-surface px-3 py-1.5 text-sm font-bold flex items-center gap-1.5"
    >
      {muted ? <VolumeX className="w-4 h-4 text-ink-muted" /> : <Volume2 className="w-4 h-4 text-brand" />}
      <span className="hidden sm:inline">{muted ? "OFF" : "ON"}</span>
    </button>
  );
}
