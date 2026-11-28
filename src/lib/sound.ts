const MUTE_KEY = "1to99_sound_muted";

class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.isMuted()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  isMuted(): boolean {
    if (typeof window === "undefined") return true;
    return localStorage.getItem(MUTE_KEY) !== "false";
  }

  setMuted(muted: boolean): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(MUTE_KEY, muted ? "true" : "false");
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = "triangle",
    volume = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    this.playTone(320, 0.09, "sine", 0.14, 0, 560);
  }

  playFlip() {
    this.playTone(420, 0.06, "triangle", 0.08, 0, 260);
  }

  playTick() {
    this.playTone(720, 0.035, "square", 0.04, 0, 620);
  }

  playSuccess() {
    this.playTone(523.25, 0.12, "triangle", 0.14, 0);
    this.playTone(659.25, 0.16, "triangle", 0.14, 0.07);
  }

  playMistake() {
    this.playTone(210, 0.18, "sawtooth", 0.12, 0, 140);
    this.playTone(155, 0.28, "sawtooth", 0.13, 0.12, 110);
  }

  playUndo() {
    this.playTone(540, 0.12, "sine", 0.12, 0, 310);
  }

  playClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, "triangle", 0.15, idx * 0.08);
    });
  }
}

export const sound = new SoundEngine();
