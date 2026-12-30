import type { GameEvent } from "@empire/engine";

/** Short synthesized sounds (Web Audio), so the game needs no audio files. */

export type SoundName = "move" | "melee" | "ranged" | "destroyed" | "city" | "ready" | "lost" | "victory" | "age";

/** The most important sound for a set of events the viewer may see, or null. */
export function soundFor(events: readonly GameEvent[], viewerId: string | null): SoundName | null {
  const has = (test: (e: GameEvent) => boolean) => events.some(test);
  if (has((e) => e.type === "gameWon")) return has((e) => e.type === "gameWon" && e.winnerId === viewerId) ? "victory" : "lost";
  if (has((e) => e.type === "cityCaptured" && e.previousOwnerId === viewerId)) return "lost";
  if (has((e) => e.type === "epochReached" && e.playerId === viewerId)) return "age";
  if (has((e) => e.type === "cityCaptured" || e.type === "cityFounded" || e.type === "wonderBuilt")) return "city";
  if (has((e) => e.type === "railSabotaged")) return "destroyed";
  if (has((e) => e.type === "combat" && (e.targetDestroyed || e.attackerDestroyed))) return "destroyed";
  if (has((e) => e.type === "combat" && e.kind === "ranged")) return "ranged";
  if (has((e) => e.type === "combat")) return "melee";
  if (has((e) => e.type === "unitProduced" || e.type === "unitUpgraded" || e.type === "buildingBuilt" || e.type === "techResearched")) return "ready";
  return null;
}

let context: AudioContext | null = null;

function tone(ctx: AudioContext, frequency: number, start: number, length: number, volume: number, type: OscillatorType = "triangle") {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(ctx.currentTime + start);
  oscillator.stop(ctx.currentTime + start + length);
}

function noise(ctx: AudioContext, length: number, volume: number, cutoff: number, start = 0) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + start);
}

export function playSound(name: SoundName): void {
  if (typeof AudioContext === "undefined") return;
  // Browsers only allow sound after the player has clicked or pressed a key.
  if (!navigator.userActivation?.hasBeenActive) return;
  context ??= new AudioContext();
  const ctx = context;
  switch (name) {
    case "move":
      return noise(ctx, 0.07, 0.12, 900);
    case "melee":
      noise(ctx, 0.12, 0.3, 2500);
      return noise(ctx, 0.12, 0.22, 2000, 0.11);
    case "ranged":
      tone(ctx, 90, 0, 0.3, 0.25, "sine");
      return noise(ctx, 0.35, 0.35, 700);
    case "destroyed":
      tone(ctx, 60, 0, 0.5, 0.3, "sine");
      return noise(ctx, 0.5, 0.4, 1200);
    case "city":
      return [392, 494, 587].forEach((f, i) => tone(ctx, f, i * 0.1, 0.35, 0.12));
    case "ready":
      return [659, 880].forEach((f, i) => tone(ctx, f, i * 0.09, 0.25, 0.08));
    case "age":
      return [294, 370, 440, 587].forEach((f, i) => tone(ctx, f, i * 0.18, 0.7, 0.12));
    case "lost":
      return [330, 262, 196].forEach((f, i) => tone(ctx, f, i * 0.16, 0.4, 0.14));
    case "victory":
      return [392, 494, 587, 784].forEach((f, i) => tone(ctx, f, i * 0.14, 0.5, 0.14));
  }
}
