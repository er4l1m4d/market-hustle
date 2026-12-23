/**
 * Synthesized sound effects.
 *
 * Every sound is built from oscillators, gain envelopes and a little noise at
 * call time - there are no audio files. `sfxForEvent` maps game events to ids;
 * `SfxEngine` renders them defensively so audio can never break the game loop.
 */

import type { GameEvent } from '../game/types';

export type SfxId =
  | 'tap'
  | 'purchase'
  | 'denied'
  | 'unlock'
  | 'milestone'
  | 'adStart'
  | 'adReward'
  | 'rpClaim'
  | 'staffUnlock'
  | 'relocation'
  | 'countdown'
  | 'roundClear'
  | 'win'
  | 'lose';

/** The sound for a game event, or null when the event is silent. */
export function sfxForEvent(event: GameEvent): SfxId | null {
  switch (event.type) {
    case 'tap':
      return 'tap';
    case 'purchase':
      return 'purchase';
    case 'denied':
      return 'denied';
    case 'unlock':
      return 'unlock';
    case 'milestone':
      return 'milestone';
    case 'adStarted':
      return 'adStart';
    case 'adRewarded':
      return 'adReward';
    case 'rpClaimed':
    case 'staffSetClaimed':
    case 'achievementClaimed':
      return 'rpClaim';
    case 'staffUnlocked':
      return 'staffUnlock';
    case 'relocation':
      return 'relocation';
    case 'sprintCountdown':
      return 'countdown';
    case 'sprintRoundClear':
      return 'roundClear';
    case 'sprintWin':
      return 'win';
    case 'sprintLose':
      return 'lose';
    default:
      return null;
  }
}

export interface SfxEngineDeps {
  createContext?: () => AudioContext;
}

interface ToneSpec {
  at: number;
  duration: number;
  gain?: number;
  type?: OscillatorType;
  sweepTo?: number;
}

/** One enveloped oscillator note. */
function tone(ctx: AudioContext, frequency: number, spec: ToneSpec): void {
  const { at, duration } = spec;
  const peak = spec.gain ?? 0.1;

  const osc = ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  osc.frequency.setValueAtTime(frequency, at);
  if (spec.sweepTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(spec.sweepTo, at + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.015, duration / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

/** A run of notes, one per `step` seconds. */
function sequence(
  ctx: AudioContext,
  notes: readonly number[],
  at: number,
  step: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine',
): void {
  notes.forEach((frequency, index) => {
    tone(ctx, frequency, { at: at + index * step, duration, gain, type });
  });
}

/** A short filtered-by-envelope noise burst, for thuds and sparkle. */
function noise(ctx: AudioContext, at: number, duration: number, peak: number): void {
  const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);

  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(at);
  source.stop(at + duration + 0.02);
}

export class SfxEngine {
  private readonly deps: SfxEngineDeps;
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private enabled = true;
  private disposed = false;
  private tapIndex = 0;

  constructor(deps: SfxEngineDeps = {}) {
    this.deps = deps;
  }

  /** Create/resume the context once. Never rejects. */
  async unlock(): Promise<void> {
    if (this.unlocked || this.disposed) return;
    try {
      const ctx = this.deps.createContext ? this.deps.createContext() : new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      this.ctx = ctx;
      this.unlocked = true;
    } catch {
      // No audio available: stay silent.
    }
  }

  /** The SFX toggle takes effect immediately, including mid-sound. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** Play one synthesized sound. No-ops when disabled, locked or disposed. */
  play(id: SfxId): void {
    if (!this.enabled || !this.unlocked || this.disposed) return;
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      this.render(ctx, id);
    } catch {
      // A broken node must never break the game loop.
    }
  }

  /** Close the context. Idempotent and never throws. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const ctx = this.ctx;
    this.ctx = null;
    this.unlocked = false;
    if (!ctx) return;
    try {
      void ctx.close().catch(() => undefined);
    } catch {
      // Already closed.
    }
  }

  private render(ctx: AudioContext, id: SfxId): void {
    const now = ctx.currentTime;

    switch (id) {
      case 'tap': {
        const base = this.tapIndex % 2 === 0 ? 640 : 840;
        this.tapIndex += 1;
        tone(ctx, base, { at: now, duration: 0.06, gain: 0.09, type: 'triangle' });
        tone(ctx, base * 1.25, { at: now + 0.05, duration: 0.05, gain: 0.05 });
        break;
      }
      case 'purchase': {
        sequence(ctx, [523.25, 783.99], now, 0.08, 0.12, 0.1, 'triangle');
        break;
      }
      case 'denied': {
        tone(ctx, 120, { at: now, duration: 0.14, gain: 0.09, type: 'triangle', sweepTo: 70 });
        noise(ctx, now, 0.05, 0.02);
        break;
      }
      case 'unlock': {
        sequence(ctx, [523.25, 659.25, 783.99], now, 0.09, 0.18, 0.08);
        break;
      }
      case 'milestone': {
        sequence(ctx, [1046.5, 1318.5, 1568, 2093], now, 0.05, 0.12, 0.05);
        break;
      }
      case 'adStart': {
        tone(ctx, 220, { at: now, duration: 0.25, gain: 0.07, type: 'sawtooth', sweepTo: 660 });
        break;
      }
      case 'adReward': {
        sequence(ctx, [880, 1174.66, 1760], now, 0.06, 0.16, 0.07);
        break;
      }
      case 'rpClaim': {
        sequence(ctx, [987.77, 1318.51], now, 0.07, 0.12, 0.08, 'triangle');
        break;
      }
      case 'staffUnlock': {
        sequence(ctx, [392, 493.88, 587.33], now, 0.02, 0.35, 0.06, 'triangle');
        break;
      }
      case 'relocation': {
        sequence(ctx, [523.25, 659.25, 783.99, 1046.5], now, 0.09, 0.22, 0.08);
        noise(ctx, now + 0.36, 0.12, 0.03);
        break;
      }
      case 'countdown': {
        tone(ctx, 880, { at: now, duration: 0.04, gain: 0.06, type: 'square' });
        break;
      }
      case 'roundClear': {
        sequence(ctx, [659.25, 783.99, 1046.5], now, 0.07, 0.16, 0.08);
        break;
      }
      case 'win': {
        sequence(ctx, [523.25, 659.25, 783.99, 1046.5, 1318.51], now, 0.11, 0.28, 0.08);
        break;
      }
      case 'lose': {
        sequence(ctx, [440, 349.23, 261.63], now, 0.12, 0.24, 0.08, 'triangle');
        break;
      }
    }
  }
}
