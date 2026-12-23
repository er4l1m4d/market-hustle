import { describe, expect, it, vi } from 'vitest';
import { SfxEngine, sfxForEvent, type SfxId } from '../sfx';
import type { GameEvent } from '../../game/types';

// --- Minimal explicit WebAudio fake --------------------------------------

class FakeParam {
  value = 0;
  readonly calls: Array<{ method: string; value: number; time: number }> = [];

  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ method: 'setValueAtTime', value, time });
    return this;
  }

  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ method: 'linearRampToValueAtTime', value, time });
    return this;
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ method: 'exponentialRampToValueAtTime', value, time });
    return this;
  }

  cancelScheduledValues(time: number): this {
    this.calls.push({ method: 'cancelScheduledValues', value: this.value, time });
    return this;
  }
}

class FakeGain {
  readonly gain = new FakeParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeOscillator {
  type = 'sine';
  readonly frequency = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  connect(): void {}
  disconnect(): void {}
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class FakeBufferSource {
  buffer: unknown = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  connect(): void {}
  disconnect(): void {}
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class FakeBuffer {
  private readonly frames: number;
  constructor(frames: number) {
    this.frames = frames;
  }
  getChannelData(): Float32Array {
    return new Float32Array(this.frames);
  }
}

class FakeContext {
  currentTime = 4;
  sampleRate = 48_000;
  state = 'running';
  destination = {};
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeBufferSource[] = [];
  readonly gains: FakeGain[] = [];
  resumed = 0;
  closed = 0;

  createOscillator(): OscillatorNode {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc as unknown as OscillatorNode;
  }

  createGain(): GainNode {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain as unknown as GainNode;
  }

  createBuffer(_channels: number, frames: number): AudioBuffer {
    return new FakeBuffer(frames) as unknown as AudioBuffer;
  }

  createBufferSource(): AudioBufferSourceNode {
    const source = new FakeBufferSource();
    this.sources.push(source);
    return source as unknown as AudioBufferSourceNode;
  }

  resume(): Promise<void> {
    this.resumed += 1;
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closed += 1;
    return Promise.resolve();
  }
}

function context(): FakeContext {
  return new FakeContext();
}

function engineFor(ctx: FakeContext): SfxEngine {
  return new SfxEngine({ createContext: () => ctx as unknown as AudioContext });
}

// --- Event mapping ------------------------------------------------------

const MAPPED: ReadonlyArray<readonly [GameEvent, SfxId]> = [
  [{ type: 'tap', source: 'main', gain: 3 }, 'tap'],
  [{ type: 'purchase', tier: 1, levels: 2, cost: 30, sprint: false }, 'purchase'],
  [{ type: 'denied', reason: 'locked' }, 'denied'],
  [{ type: 'unlock', tier: 2 }, 'unlock'],
  [{ type: 'milestone', tier: 0, level: 25 }, 'milestone'],
  [{ type: 'adStarted', ticketId: 't1' }, 'adStart'],
  [{ type: 'adRewarded', rp: 5, boostMs: 1_000, ticketId: 't1' }, 'adReward'],
  [{ type: 'rpClaimed', amount: 5, source: 'daily-goal:taps' }, 'rpClaim'],
  [{ type: 'staffSetClaimed', setId: 'street-crew', rp: 10 }, 'rpClaim'],
  [{ type: 'achievementClaimed', achievementId: 'hustle-badge', rp: 10 }, 'rpClaim'],
  [{ type: 'staffUnlocked', staffId: 'cashier' }, 'staffUnlock'],
  [{ type: 'relocation', toCity: 'Amberfield', bonusPct: 25, relocationCount: 1 }, 'relocation'],
  [{ type: 'sprintCountdown', seconds: 3 }, 'countdown'],
  [{ type: 'sprintRoundClear', round: 0, score: 10 }, 'roundClear'],
  [{ type: 'sprintWin', score: 10, stage: 1, newBest: false }, 'win'],
  [{ type: 'sprintLose', failedRound: 0, score: 10, bestScore: 20 }, 'lose'],
];

const UNMAPPED: readonly GameEvent[] = [
  { type: 'adCancelled', ticketId: 't1' },
  { type: 'achievementReady', achievementId: 'hustle-badge' },
  { type: 'dayRolled', dayKey: '2027-01-15' },
  { type: 'offlineCollected', amount: 10, simulated: false },
  { type: 'saveFailed', message: 'quota' },
];

describe('sfxForEvent', () => {
  it.each(MAPPED)('maps %j to %s', (event, expected) => {
    expect(sfxForEvent(event)).toBe(expected);
  });

  it.each(UNMAPPED)('returns null for unmapped event %j', (event) => {
    expect(sfxForEvent(event)).toBeNull();
  });
});

// --- Engine behavior ----------------------------------------------------

describe('SfxEngine', () => {
  it('does nothing before unlock', () => {
    const ctx = context();
    const engine = engineFor(ctx);
    engine.play('purchase');
    expect(ctx.oscillators).toHaveLength(0);
  });

  it('stays silent while disabled and respects the toggle immediately', async () => {
    const ctx = context();
    const engine = engineFor(ctx);
    await engine.unlock();

    engine.setEnabled(false);
    engine.play('purchase');
    expect(ctx.oscillators).toHaveLength(0);

    engine.setEnabled(true);
    engine.play('purchase');
    expect(ctx.oscillators.length).toBeGreaterThan(0);
  });

  it('synthesizes a tap with alternating base pitches', async () => {
    const ctx = context();
    const engine = engineFor(ctx);
    await engine.unlock();

    engine.play('tap');
    const firstCount = ctx.oscillators.length;
    const firstBase = ctx.oscillators[0]?.frequency.calls[0]?.value;
    engine.play('tap');
    const secondBase = ctx.oscillators[firstCount]?.frequency.calls[0]?.value;

    expect(firstBase).toBeDefined();
    expect(secondBase).toBeDefined();
    expect(secondBase).not.toBe(firstBase);
  });

  it('renders every sfx id without throwing and schedules stops', async () => {
    const ctx = context();
    const engine = engineFor(ctx);
    await engine.unlock();

    const ids: SfxId[] = [
      'tap',
      'purchase',
      'denied',
      'unlock',
      'milestone',
      'adStart',
      'adReward',
      'rpClaim',
      'staffUnlock',
      'relocation',
      'countdown',
      'roundClear',
      'win',
      'lose',
    ];
    for (const id of ids) {
      expect(() => {
        engine.play(id);
      }).not.toThrow();
    }

    expect(ctx.oscillators.length).toBeGreaterThan(0);
    expect(ctx.oscillators.every((osc) => osc.stoppedAt !== null)).toBe(true);
  });

  it('never throws when the context or node creation fails', async () => {
    const broken = new SfxEngine({
      createContext: () => {
        throw new Error('no audio');
      },
    });
    await expect(broken.unlock()).resolves.toBeUndefined();
    expect(() => {
      broken.play('win');
    }).not.toThrow();

    const ctx = context();
    vi.spyOn(ctx, 'createOscillator').mockImplementation(() => {
      throw new Error('node failure');
    });
    const engine = engineFor(ctx);
    await engine.unlock();
    expect(() => {
      engine.play('purchase');
    }).not.toThrow();
  });

  it('dispose is idempotent and closes the context once', async () => {
    const ctx = context();
    const engine = engineFor(ctx);
    await engine.unlock();
    engine.dispose();
    engine.dispose();
    expect(ctx.closed).toBe(1);
  });
});
