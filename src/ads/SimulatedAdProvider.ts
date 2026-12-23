/**
 * Simulated reward-ad provider for the playable MVP.
 *
 * Shows a countdown overlay for `overlayDurationMs` and settles exactly once:
 * `'completed'` when the timer fires, `'cancelled'` when the player cancels,
 * whichever happens first. The clock and timers are injectable so tests can
 * drive them deterministically; production uses `Date.now` and the global
 * `setTimeout`/`clearTimeout`.
 */

import type {
  AdOutcome,
  AdOverlaySnapshot,
  AdPresentingProvider,
  AdRequest,
} from './RewardAdProvider';

/** Replaceable dependencies; every field defaults to the real browser API. */
export interface SimulatedAdProviderDeps {
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/** A fresh hidden overlay so every transition changes object identity. */
function hiddenOverlay(): AdOverlaySnapshot {
  return { visible: false, ticketId: null, durationMs: 0, endsAt: 0 };
}

export class SimulatedAdProvider implements AdPresentingProvider {
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  private readonly listeners = new Set<() => void>();
  private overlay: AdOverlaySnapshot = hiddenOverlay();
  private settled = true;
  private timerHandle: unknown;
  private resolveAd: ((outcome: AdOutcome) => void) | undefined;

  constructor(deps: SimulatedAdProviderDeps = {}) {
    this.now = deps.now ?? (() => Date.now());
    this.setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer =
      deps.clearTimer ??
      ((handle) => {
        clearTimeout(handle as ReturnType<typeof setTimeout>);
      });
  }

  playAd(request: AdRequest): Promise<AdOutcome> {
    if (!this.settled) {
      throw new Error('Ad already active');
    }
    this.settled = false;

    const { ticketId, overlayDurationMs } = request;
    this.overlay = {
      visible: true,
      ticketId,
      durationMs: overlayDurationMs,
      endsAt: this.now() + overlayDurationMs,
    };
    this.notify();

    const outcome = new Promise<AdOutcome>((resolve) => {
      this.resolveAd = resolve;
    });
    this.timerHandle = this.setTimer(() => {
      this.finish('completed');
    }, overlayDurationMs);
    return outcome;
  }

  cancel(): void {
    this.finish('cancelled');
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getOverlaySnapshot(): AdOverlaySnapshot {
    return this.overlay;
  }

  /** Settles at most once; later timer firings or cancels are no-ops. */
  private finish(outcome: AdOutcome): void {
    if (this.settled) {
      return;
    }
    this.settled = true;

    if (this.timerHandle !== undefined) {
      this.clearTimer(this.timerHandle);
      this.timerHandle = undefined;
    }

    this.overlay = hiddenOverlay();
    this.notify();

    const resolve = this.resolveAd;
    this.resolveAd = undefined;
    resolve?.(outcome);
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
