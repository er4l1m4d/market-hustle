/**
 * Deterministic customer simulation for the city stage.
 *
 * Pure functions of the metadata and an elapsed clock: no React, no DOM and no
 * reading of the real clock. `elapsedMs` is advanced by the caller.
 */

import type { CustomerBusinessMeta, CustomersMeta, CustomerPhaseName } from './atlas';

export type CustomerPhase = CustomerPhaseName;

export const CUSTOMER_PHASES: readonly CustomerPhase[] = [
  'walk_in',
  'order',
  'receive',
  'pay',
  'walk_out',
] as const;

export interface CustomerView {
  slot: number;
  kind: 'person' | 'van';
  look: string;
  item: string;
  phase: CustomerPhase;
  frame: number;
  x: number;
  y: number;
  visible: boolean;
  bubble: 'item' | 'coin' | null;
  /** One-pixel service bob; always zero when reduced motion is enabled. */
  bobOffset: number;
  /** Brief upward pop when a payment bubble first appears. */
  bubbleOffset: number;
}

export interface CustomerSim {
  meta: CustomersMeta;
  businessId: string;
  crowd: number;
  elapsedMs: number;
  reduceMotion: boolean;
}

export interface CustomerSimOptions {
  businessId: string;
  heroLevel: number;
  reduceMotion?: boolean;
}

/** Horizontal distance a customer covers while walking in or out. */
const WALK_TRAVEL = 24;

const FALLBACK_BUSINESS: CustomerBusinessMeta = { type: 'person', looks: ['a'], item: 'drink' };

/** Customers served at once for a hero level: <25 -> 1, <50 -> 2, else 3. */
export function crowdForLevel(meta: CustomersMeta, level: number): 1 | 2 | 3 {
  const key = level < 25 ? '1-24' : level < 50 ? '25-49' : '50+';
  const crowd = meta.crowd_by_level[key];
  return crowd === 3 ? 3 : crowd === 2 ? 2 : 1;
}

/** Frames a phase lasts in the customer metadata. */
export function frameCount(meta: CustomersMeta, phase: CustomerPhase): number {
  return meta.phases_in_frames[phase];
}

export function createCustomerSim(meta: CustomersMeta, options: CustomerSimOptions): CustomerSim {
  return {
    meta,
    businessId: options.businessId,
    crowd: crowdForLevel(meta, options.heroLevel),
    elapsedMs: 0,
    reduceMotion: options.reduceMotion ?? false,
  };
}

/**
 * Advance the sim clock. `payCount` is the number of slot waves that entered
 * the pay phase during this advance, so callers can pay out exactly once.
 */
export function advanceCustomerSim(
  sim: CustomerSim,
  deltaMs: number,
): { sim: CustomerSim; payCount: number } {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return { sim, payCount: 0 };

  const fromFrames = frameClock(sim.meta, sim.elapsedMs);
  const toFrames = frameClock(sim.meta, sim.elapsedMs + deltaMs);
  const cycle = cycleFrames(sim.meta);
  const payStart = payStartFrames(sim.meta);

  let payCount = 0;
  for (let slot = 0; slot < sim.crowd; slot += 1) {
    const offset = slot * sim.meta.stagger_frames;
    const from = fromFrames - offset;
    const to = toFrames - offset;
    // Number of pay starts in (from, to] on the unwrapped timeline.
    payCount += Math.floor((to - payStart) / cycle) - Math.floor((from - payStart) / cycle);
  }

  return { sim: { ...sim, elapsedMs: sim.elapsedMs + deltaMs }, payCount };
}

/** One view per active crowd slot, including staggered (hidden) ones. */
export function customerViews(sim: CustomerSim): CustomerView[] {
  const business = resolveBusiness(sim.meta, sim.businessId);
  const slots = sim.meta.slots_x[business.type];
  const total = totalFrames(sim.meta);
  const views: CustomerView[] = [];

  for (let slot = 0; slot < sim.crowd; slot += 1) {
    const local = localFrames(sim.meta, sim.elapsedMs, slot);
    const visible = local < total;
    const derived = derivePhase(sim.meta, local);
    const look = business.looks[slot % Math.max(1, business.looks.length)] ?? business.looks[0] ?? 'a';
    const slotX = slots[slot] ?? slots[0] ?? 0;
    const x = sim.reduceMotion ? slotX : walkingX(sim.meta, slotX, derived.phase, local);
    const serving = derived.phase === 'order' || derived.phase === 'receive' || derived.phase === 'pay';
    const bobOffset = !sim.reduceMotion && serving && Math.floor(local / 5) % 2 === 1 ? -1 : 0;
    const bubbleOffset = !sim.reduceMotion && derived.phase === 'pay' && derived.frame < 2 ? -2 : 0;

    views.push({
      slot,
      kind: business.type,
      look,
      item: business.item,
      phase: derived.phase,
      frame: animationFrame(sim.meta, derived.phase, local),
      x,
      y: sim.meta.floor_y,
      visible,
      bubble: bubbleFor(derived.phase),
      bobOffset,
      bubbleOffset,
    });
  }

  return views;
}

/** Atlas sprite name for a view: van sprite, walk frames or stand frames. */
export function customerSpriteName(view: CustomerView): string {
  if (view.kind === 'van') return 'cust_van';
  if (view.phase === 'walk_in' || view.phase === 'walk_out') return `cust_${view.look}_walk`;
  return `cust_${view.look}_stand`;
}

function frameClock(meta: CustomersMeta, elapsedMs: number): number {
  return Math.floor((Math.max(0, elapsedMs) * meta.fps) / 1000);
}

function totalFrames(meta: CustomersMeta): number {
  return CUSTOMER_PHASES.reduce((sum, phase) => sum + meta.phases_in_frames[phase], 0);
}

function cycleFrames(meta: CustomersMeta): number {
  return totalFrames(meta) + meta.stagger_frames;
}

function payStartFrames(meta: CustomersMeta): number {
  return meta.phases_in_frames.walk_in + meta.phases_in_frames.order + meta.phases_in_frames.receive;
}

function localFrames(meta: CustomersMeta, elapsedMs: number, slot: number): number {
  const cycle = cycleFrames(meta);
  const raw = frameClock(meta, elapsedMs) - slot * meta.stagger_frames;
  return ((raw % cycle) + cycle) % cycle;
}

function derivePhase(meta: CustomersMeta, local: number): { phase: CustomerPhase; frame: number } {
  let remaining = local;
  for (const phase of CUSTOMER_PHASES) {
    const frames = meta.phases_in_frames[phase];
    if (remaining < frames) return { phase, frame: remaining };
    remaining -= frames;
  }
  const last: CustomerPhase = 'walk_out';
  return { phase: last, frame: Math.max(0, meta.phases_in_frames[last] - 1) };
}

function animationFrame(meta: CustomersMeta, phase: CustomerPhase, local: number): number {
  if (phase !== 'walk_in' && phase !== 'walk_out') return 0;
  const localSeconds = local / meta.fps;
  return Math.floor(localSeconds * 5) % 2;
}

function walkingX(meta: CustomersMeta, slotX: number, phase: CustomerPhase, local: number): number {
  if (phase === 'walk_in') {
    const frames = meta.phases_in_frames.walk_in;
    const progress = clamp01(local / frames);
    return Math.round(slotX - WALK_TRAVEL * (1 - progress));
  }
  if (phase === 'walk_out') {
    const start = payStartFrames(meta) + meta.phases_in_frames.pay;
    const frames = meta.phases_in_frames.walk_out;
    const progress = clamp01((local - start) / frames);
    return Math.round(slotX + WALK_TRAVEL * progress);
  }
  return slotX;
}

function bubbleFor(phase: CustomerPhase): CustomerView['bubble'] {
  if (phase === 'order' || phase === 'receive') return 'item';
  if (phase === 'pay') return 'coin';
  return null;
}

function resolveBusiness(meta: CustomersMeta, id: string): CustomerBusinessMeta {
  return meta.businesses[id] ?? Object.values(meta.businesses)[0] ?? FALLBACK_BUSINESS;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
