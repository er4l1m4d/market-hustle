/**
 * Layered WebAudio music engine.
 *
 * Three looping city layers (`base`, `groove`, `lift`) plus a Sprint layer are
 * crossfaded by gain ramps, mixed through a headroom gain and a limiter
 * compressor, and gated by one master gain. The engine never imports the store
 * or React; callers push state in through `update`.
 *
 * Every WebAudio call is defensive: a missing context, a failed fetch/decode or
 * a node that throws only logs a warning and leaves the engine silent.
 */

import type { SaveV1 } from '../game/types';
import {
  MAIN_FADE_S,
  MAIN_LAYERS,
  MUSIC_TRACKS,
  SPRINT_FADE_S,
  musicLayerTargets,
  type MainLayer,
  type MusicTrack,
} from './musicManifest';

export interface MusicEngineDeps {
  createContext?: () => AudioContext;
  fetch?: typeof fetch;
  decode?: (ctx: AudioContext, data: ArrayBuffer) => Promise<AudioBuffer>;
}

/** Headroom before the limiter so three layers plus Sprint never clip. */
const MUSIC_BUS_HEADROOM = 0.6;
/** Lead time so every main layer starts on the exact same sample. */
const START_LEAD_S = 0.05;

interface DesiredState {
  save: SaveV1;
  sprintActive: boolean;
  musicEnabled: boolean;
  visible: boolean;
}

export class MusicEngine {
  private readonly deps: MusicEngineDeps;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private readonly layerGains = new Map<MainLayer, GainNode>();
  private readonly mainSources = new Map<MainLayer, AudioBufferSourceNode>();
  private readonly buffers = new Map<MusicTrack, AudioBuffer>();

  private mainStarted = false;
  private sprintSource: AudioBufferSourceNode | null = null;
  private sprintGain: GainNode | null = null;
  private sprintAlive = false;

  private readonly lastLayerTargets = new Map<MainLayer, number>();
  private lastSprintTarget: number | null = null;
  private lastMasterTarget: number | null = null;
  private suspendedForVisibility = false;

  private desired: DesiredState | null = null;
  private unlocked = false;
  private disposed = false;

  constructor(deps: MusicEngineDeps = {}) {
    this.deps = deps;
  }

  /** Create/resume the context and decode every track once. Never rejects. */
  async unlock(): Promise<void> {
    if (this.unlocked || this.disposed) return;

    const ctx = this.createContextNode();
    if (!ctx) return;
    this.ctx = ctx;

    try {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      this.buildGraph(ctx);
      this.unlocked = true;
    } catch (error) {
      console.warn('MusicEngine: audio graph unavailable', error);
      return;
    }

    await this.loadTracks(ctx);
    this.applyDesired();
  }

  private createContextNode(): AudioContext | null {
    try {
      return this.deps.createContext ? this.deps.createContext() : new AudioContext();
    } catch (error) {
      console.warn('MusicEngine: audio context unavailable', error);
      return null;
    }
  }

  /** Push the latest game/runtime state. Before unlock this only stores it. */
  update(save: SaveV1, sprintActive: boolean, musicEnabled: boolean, visible: boolean): void {
    if (this.disposed) return;
    this.desired = { save, sprintActive, musicEnabled, visible };
    if (!this.unlocked) return;
    this.applyDesired();
  }

  /** Stop everything and close the context. Idempotent and never throws. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    const stopSource = (source: AudioBufferSourceNode | null | undefined): void => {
      if (!source) return;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
      try {
        source.disconnect();
      } catch {
        // Already disconnected.
      }
    };

    for (const source of this.mainSources.values()) stopSource(source);
    this.mainSources.clear();
    stopSource(this.sprintSource);
    this.sprintSource = null;
    this.sprintAlive = false;

    const disconnect = (node: AudioNode | null | undefined): void => {
      if (!node) return;
      try {
        node.disconnect();
      } catch {
        // Already disconnected.
      }
    };

    for (const gain of this.layerGains.values()) disconnect(gain);
    this.layerGains.clear();
    disconnect(this.sprintGain);
    this.sprintGain = null;
    disconnect(this.bus);
    this.bus = null;
    disconnect(this.master);
    this.master = null;

    const ctx = this.ctx;
    this.ctx = null;
    this.unlocked = false;
    if (ctx) {
      try {
        void ctx.close().catch(() => undefined);
      } catch {
        // Context already closed.
      }
    }
  }

  // --- Internals ---------------------------------------------------------

  private buildGraph(ctx: AudioContext): void {
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.connect(ctx.destination);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-8, now);
    compressor.knee.setValueAtTime(6, now);
    compressor.ratio.setValueAtTime(16, now);
    compressor.attack.setValueAtTime(0.003, now);
    compressor.release.setValueAtTime(0.25, now);
    compressor.connect(master);

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(MUSIC_BUS_HEADROOM, now);
    bus.connect(compressor);

    for (const layer of MAIN_LAYERS) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.connect(bus);
      this.layerGains.set(layer, gain);
      this.lastLayerTargets.set(layer, 0);
    }

    this.master = master;
    this.bus = bus;
    this.lastMasterTarget = 0;
  }

  private async loadTracks(ctx: AudioContext): Promise<void> {
    const fetchTrack = this.deps.fetch ?? fetch;
    const decode = this.deps.decode ?? ((audioCtx, data) => audioCtx.decodeAudioData(data));

    await Promise.all(
      (Object.keys(MUSIC_TRACKS) as MusicTrack[]).map(async (track) => {
        try {
          const response = await fetchTrack(MUSIC_TRACKS[track]);
          const data = await response.arrayBuffer();
          const buffer = await decode(ctx, data);
          this.buffers.set(track, buffer);
        } catch (error) {
          console.warn(`MusicEngine: failed to load "${track}"`, error);
        }
      }),
    );
  }

  private applyDesired(): void {
    const desired = this.desired;
    const ctx = this.ctx;
    if (!desired || !ctx || !this.unlocked) return;

    this.syncVisibility(ctx, desired.visible, desired.musicEnabled);

    if (desired.musicEnabled && desired.visible) this.startMainSources();

    const targets = musicLayerTargets(
      desired.save,
      desired.sprintActive,
      desired.musicEnabled,
      desired.visible,
    );

    for (const layer of MAIN_LAYERS) {
      const gain = this.layerGains.get(layer);
      if (!gain) continue;
      const target = targets[layer];
      if (this.lastLayerTargets.get(layer) === target) continue;
      this.ramp(gain.gain, target, MAIN_FADE_S, ctx);
      this.lastLayerTargets.set(layer, target);
    }

    const masterTarget = desired.musicEnabled ? 1 : 0;
    if (this.lastMasterTarget !== masterTarget) {
      this.ramp(this.master?.gain, masterTarget, MAIN_FADE_S, ctx);
      this.lastMasterTarget = masterTarget;
    }

    if (desired.sprintActive && desired.musicEnabled && desired.visible) {
      if (!this.sprintAlive) this.startSprint();
    } else if (!desired.sprintActive && this.sprintAlive) {
      this.stopSprint();
    }

    if (this.sprintAlive && this.sprintGain) {
      const sprintTarget = targets.sprint;
      if (this.lastSprintTarget !== sprintTarget) {
        this.ramp(this.sprintGain.gain, sprintTarget, SPRINT_FADE_S, ctx);
        this.lastSprintTarget = sprintTarget;
      }
    }
  }

  private syncVisibility(ctx: AudioContext, visible: boolean, musicEnabled: boolean): void {
    if (!visible) {
      if (this.suspendedForVisibility) return;
      this.suspendedForVisibility = true;
      try {
        void ctx.suspend().catch(() => undefined);
      } catch {
        // Suspension unsupported.
      }
      return;
    }

    if (this.suspendedForVisibility && musicEnabled) {
      this.suspendedForVisibility = false;
      try {
        void ctx.resume().catch(() => undefined);
      } catch {
        // Resume unsupported.
      }
    }
  }

  private startMainSources(): void {
    const ctx = this.ctx;
    if (!ctx || this.mainStarted) return;

    const startAt = ctx.currentTime + START_LEAD_S;
    let started = 0;

    for (const layer of MAIN_LAYERS) {
      const buffer = this.buffers.get(layer);
      const gain = this.layerGains.get(layer);
      if (!buffer || !gain) continue;
      try {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        source.start(startAt);
        this.mainSources.set(layer, source);
        started += 1;
      } catch (error) {
        console.warn(`MusicEngine: failed to start "${layer}"`, error);
      }
    }

    if (started > 0) this.mainStarted = true;
  }

  private startSprint(): void {
    const ctx = this.ctx;
    const buffer = this.buffers.get('sprint');
    const bus = this.bus;
    if (!ctx || !buffer || !bus) return;

    try {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.connect(bus);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start(ctx.currentTime);

      this.sprintGain = gain;
      this.sprintSource = source;
      this.sprintAlive = true;
      this.ramp(gain.gain, 1, SPRINT_FADE_S, ctx);
      this.lastSprintTarget = 1;
    } catch (error) {
      console.warn('MusicEngine: failed to start Sprint layer', error);
    }
  }

  private stopSprint(): void {
    const ctx = this.ctx;
    const gain = this.sprintGain;
    const source = this.sprintSource;

    this.sprintAlive = false;
    this.sprintGain = null;
    this.sprintSource = null;
    this.lastSprintTarget = 0;

    if (!ctx) return;
    try {
      if (gain) this.ramp(gain.gain, 0, SPRINT_FADE_S, ctx);
      if (source) {
        source.onended = () => {
          try {
            gain?.disconnect();
          } catch {
            // Already disconnected.
          }
        };
        source.stop(ctx.currentTime + SPRINT_FADE_S);
      }
    } catch (error) {
      console.warn('MusicEngine: failed to stop Sprint layer', error);
    }
  }

  private ramp(param: AudioParam | undefined, to: number, durationS: number, ctx: AudioContext): void {
    if (!param) return;
    try {
      const now = ctx.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(to, now + durationS);
    } catch (error) {
      console.warn('MusicEngine: gain ramp failed', error);
    }
  }
}
