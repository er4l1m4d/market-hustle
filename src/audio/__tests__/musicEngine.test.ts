import { describe, expect, it, vi } from 'vitest';
import { MusicEngine, type MusicEngineDeps } from '../music';
import { makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();

// --- Minimal explicit WebAudio fake --------------------------------------
//
// Node creation order is part of the contract the tests rely on:
// gains: [master, bus, base, groove, lift, ...sprint gains]
// sources: [...three main layers, ...sprint sources]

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

  cancelScheduledValues(time: number): this {
    this.calls.push({ method: 'cancelScheduledValues', value: this.value, time });
    return this;
  }

  rampsTo(value: number): boolean {
    return this.calls.some((call) => call.method === 'linearRampToValueAtTime' && call.value === value);
  }

  rampCalls(): Array<{ method: string; value: number; time: number }> {
    return this.calls.filter((call) => call.method === 'linearRampToValueAtTime');
  }
}

class FakeGain {
  readonly gain = new FakeParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeSource {
  buffer: unknown = null;
  loop = false;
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

class FakeCompressor {
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeContext {
  currentTime = 10;
  state = 'running';
  destination = {};
  readonly gains: FakeGain[] = [];
  readonly sources: FakeSource[] = [];
  readonly compressors: FakeCompressor[] = [];
  suspended = 0;
  resumed = 0;
  closed = 0;

  createGain(): GainNode {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain as unknown as GainNode;
  }

  createBufferSource(): AudioBufferSourceNode {
    const source = new FakeSource();
    this.sources.push(source);
    return source as unknown as AudioBufferSourceNode;
  }

  createDynamicsCompressor(): DynamicsCompressorNode {
    const compressor = new FakeCompressor();
    this.compressors.push(compressor);
    return compressor as unknown as DynamicsCompressorNode;
  }

  suspend(): Promise<void> {
    this.suspended += 1;
    this.state = 'suspended';
    return Promise.resolve();
  }

  resume(): Promise<void> {
    this.resumed += 1;
    this.state = 'running';
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closed += 1;
    return Promise.resolve();
  }
}

const FAKE_BUFFER = {} as AudioBuffer;

function depsFor(ctx: FakeContext, overrides: Partial<MusicEngineDeps> = {}): MusicEngineDeps {
  return {
    createContext: () => ctx as unknown as AudioContext,
    fetch: vi.fn(() =>
      Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
    ) as unknown as typeof fetch,
    decode: vi.fn(() => Promise.resolve(FAKE_BUFFER)),
    ...overrides,
  };
}

function gainAt(ctx: FakeContext, index: number): FakeGain {
  const gain = ctx.gains[index];
  if (!gain) throw new Error(`missing gain ${String(index)}`);
  return gain;
}

function sourceAt(ctx: FakeContext, index: number): FakeSource {
  const source = ctx.sources[index];
  if (!source) throw new Error(`missing source ${String(index)}`);
  return source;
}

// --- Tests --------------------------------------------------------------

describe('MusicEngine before unlock', () => {
  it('stores desired state without creating an AudioContext', () => {
    const ctx = new FakeContext();
    const createContext = vi.fn(() => ctx as unknown as AudioContext);
    const engine = new MusicEngine({ createContext });

    engine.update(makeSave(NOW), false, true, true);

    expect(createContext).not.toHaveBeenCalled();
  });
});

describe('MusicEngine after unlock', () => {
  it('decodes all four tracks and starts the three main layers sample-aligned, looping', async () => {
    const ctx = new FakeContext();
    const deps = depsFor(ctx);
    const engine = new MusicEngine(deps);
    engine.update(makeSave(NOW), false, true, true);

    await engine.unlock();

    expect(deps.decode).toHaveBeenCalledTimes(4);
    expect(ctx.sources).toHaveLength(3);
    for (let index = 0; index < 3; index += 1) {
      const source = sourceAt(ctx, index);
      expect(source.loop).toBe(true);
      expect(source.startedAt).toBe(10.05);
    }
  });

  it('ramps master and only the base layer up on a fresh save', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    engine.update(makeSave(NOW), false, true, true);

    await engine.unlock();

    expect(gainAt(ctx, 0).gain.rampsTo(1)).toBe(true);
    expect(gainAt(ctx, 2).gain.rampsTo(1)).toBe(true);
    expect(gainAt(ctx, 3).gain.rampsTo(1)).toBe(false);
    expect(gainAt(ctx, 4).gain.rampsTo(1)).toBe(false);
  });

  it('ramps groove and lift when a boost is active and is idempotent', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    await engine.unlock();

    const boosted = makeSave(NOW, { boost: { remainingMs: 5_000, cooldownMs: 0 } });
    engine.update(boosted, false, true, true);

    expect(gainAt(ctx, 3).gain.rampsTo(1)).toBe(true);
    expect(gainAt(ctx, 4).gain.rampsTo(1)).toBe(true);

    const rampCount = gainAt(ctx, 2).gain.rampCalls().length;
    engine.update(boosted, false, true, true);
    expect(gainAt(ctx, 2).gain.rampCalls()).toHaveLength(rampCount);
  });

  it('crossfades to Sprint, then fades it out and stops it after 0.6s', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    const save = makeSave(NOW, { boost: { remainingMs: 5_000, cooldownMs: 0 } });
    engine.update(save, false, true, true);
    await engine.unlock();

    engine.update(save, true, true, true);

    expect(ctx.sources).toHaveLength(4);
    const sprint = sourceAt(ctx, 3);
    expect(sprint.loop).toBe(true);
    expect(sprint.startedAt).toBe(10);

    const sprintGain = gainAt(ctx, 5);
    expect(sprintGain.gain.rampsTo(1)).toBe(true);
    const upRamp = sprintGain.gain.rampCalls().find((call) => call.value === 1);
    expect(upRamp?.time).toBeCloseTo(10.6);

    expect(gainAt(ctx, 2).gain.rampsTo(0)).toBe(true);
    expect(gainAt(ctx, 3).gain.rampsTo(0)).toBe(true);
    expect(gainAt(ctx, 4).gain.rampsTo(0)).toBe(true);

    engine.update(save, false, true, true);

    expect(sprintGain.gain.rampsTo(0)).toBe(true);
    expect(sprint.stoppedAt).toBeCloseTo(10.6);
    expect(gainAt(ctx, 2).gain.rampsTo(1)).toBe(true);

    engine.update(save, true, true, true);
    expect(ctx.sources).toHaveLength(5);
  });

  it('suspends while hidden and resumes when visible again with music enabled', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    const save = makeSave(NOW);
    engine.update(save, false, true, true);
    await engine.unlock();

    engine.update(save, false, true, false);
    expect(ctx.suspended).toBe(1);

    engine.update(save, false, true, true);
    expect(ctx.resumed).toBe(1);
  });

  it('leaves the context suspended while music is disabled, even when visible', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    const save = makeSave(NOW);
    engine.update(save, false, true, true);
    await engine.unlock();

    engine.update(save, false, false, false);
    expect(ctx.suspended).toBe(1);

    engine.update(save, false, false, true);
    expect(ctx.resumed).toBe(0);

    engine.update(save, false, true, true);
    expect(ctx.resumed).toBe(1);
  });

  it('ramps master down when music is disabled and starts no sources', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    const save = makeSave(NOW);
    engine.update(save, false, false, true);

    await engine.unlock();

    expect(ctx.sources).toHaveLength(0);
    expect(gainAt(ctx, 0).gain.rampsTo(1)).toBe(false);
  });

  it('does not start a Sprint source while music is disabled', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    const save = makeSave(NOW);
    engine.update(save, false, false, true);
    await engine.unlock();

    engine.update(save, true, false, true);
    expect(ctx.sources).toHaveLength(0);

    engine.update(save, false, true, true);
    expect(ctx.sources).toHaveLength(3);
  });

  it('resolves unlock without throwing when a track fails to load', async () => {
    const ctx = new FakeContext();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const engine = new MusicEngine(
      depsFor(ctx, {
        decode: vi.fn(() => Promise.reject(new Error('decode failed'))),
      }),
    );

    await expect(engine.unlock()).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalled();
    expect(ctx.sources).toHaveLength(0);
    expect(() => {
      engine.update(makeSave(NOW), false, true, true);
    }).not.toThrow();
  });

  it('resolves unlock without throwing when fetch fails', async () => {
    const ctx = new FakeContext();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const engine = new MusicEngine(
      depsFor(ctx, {
        fetch: vi.fn(() => Promise.reject(new Error('network'))) as unknown as typeof fetch,
      }),
    );

    await expect(engine.unlock()).resolves.toBeUndefined();
    expect(ctx.sources).toHaveLength(0);
  });

  it('dispose is idempotent, stops sources and closes the context once', async () => {
    const ctx = new FakeContext();
    const engine = new MusicEngine(depsFor(ctx));
    engine.update(makeSave(NOW), true, true, true);
    await engine.unlock();

    expect(() => {
      engine.dispose();
    }).not.toThrow();
    expect(() => {
      engine.dispose();
    }).not.toThrow();

    expect(ctx.closed).toBe(1);
    expect(ctx.sources.every((source) => source.stoppedAt !== null)).toBe(true);
  });
});
