/**
 * Two-note message tone, synthesized with the Web Audio API (no asset).
 * At most once per second. Silent when the AudioContext is locked (no user gesture yet) or missing.
 */
const MIN_GAP_MS = 1000;
const NOTES: ReadonlyArray<{ hz: number; at: number }> = [
  { hz: 880, at: 0 },
  { hz: 1174.66, at: 0.11 },
];

let ctx: AudioContext | null = null;
let lastPlayed = 0;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Returns true when the tone was started. Never throws. */
export function playTone(now: number = Date.now()): boolean {
  try {
    if (now - lastPlayed < MIN_GAP_MS) return false;
    const c = getContext();
    if (!c) return false;
    if (c.state !== "running") {
      // Locked by the autoplay policy: try to wake it for next time, stay silent now.
      void c.resume().catch(() => undefined);
      return false;
    }
    lastPlayed = now;
    const t0 = c.currentTime;
    for (const { hz, at } of NOTES) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.16);
      osc.connect(gain).connect(c.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + 0.18);
    }
    return true;
  } catch {
    return false;
  }
}
