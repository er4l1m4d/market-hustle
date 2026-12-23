/**
 * Reward-ad seam.
 *
 * A provider presents a reward ad and resolves exactly once with its outcome.
 * Providers never mutate game state: the store owns tickets, rewards and
 * counters, and reacts to the resolved outcome.
 *
 * `RewardAdProvider` is the minimal contract a real network adapter (for
 * example Adsgram) must satisfy. `AdPresentingProvider` adds the overlay
 * subscription and cancellation used by the in-game ad UI.
 */

export type AdOutcome = 'completed' | 'cancelled';

export interface AdRequest {
  ticketId: string;
  overlayDurationMs: number;
}

export interface RewardAdProvider {
  playAd(request: AdRequest): Promise<AdOutcome>;
}

/** What the ad overlay renders; replaced (never mutated) on every change. */
export interface AdOverlaySnapshot {
  visible: boolean;
  ticketId: string | null;
  durationMs: number;
  endsAt: number;
}

export interface AdPresentingProvider extends RewardAdProvider {
  subscribe(listener: () => void): () => void;
  getOverlaySnapshot(): AdOverlaySnapshot;
  cancel(): void;
}
