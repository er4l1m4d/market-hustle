/**
 * Simulated reward-ad overlay. Subscribes to the presenting provider and
 * reuses Modal (portal, focus trap, focus restoration). There is no claim
 * button: the reward lands in the store when the provider settles.
 */

import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import type { AdOverlaySnapshot, AdPresentingProvider } from '../../ads/RewardAdProvider';
import { Modal } from '../Modal';

export interface AdOverlayProps {
  provider: AdPresentingProvider | null;
}

export function AdOverlay({ provider }: AdOverlayProps) {
  if (provider === null) return null;
  return <AdOverlayInner provider={provider} />;
}

function AdOverlayInner({ provider }: { provider: AdPresentingProvider }) {
  const snapshot = useSyncExternalStore(
    (listener) => provider.subscribe(listener),
    () => provider.getOverlaySnapshot(),
    () => provider.getOverlaySnapshot(),
  );
  if (!snapshot.visible) return null;
  // Keyed by ticket so the countdown clock initializes at ad start.
  return (
    <AdCountdown
      key={snapshot.ticketId ?? String(snapshot.endsAt)}
      provider={provider}
      snapshot={snapshot}
    />
  );
}

function AdCountdown({
  provider,
  snapshot,
}: {
  provider: AdPresentingProvider;
  snapshot: AdOverlaySnapshot;
}) {
  const headingId = useId();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const remainingMs = Math.max(0, snapshot.endsAt - nowMs);
  const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const elapsedMs = Math.max(0, snapshot.durationMs - remainingMs);

  return (
    <Modal
      titleId={headingId}
      dismissible
      closeLabel="Cancel simulated ad"
      onClose={() => {
        provider.cancel();
      }}
      overlayClassName="ad-overlay bg-[#241d1a]/70"
      panelClassName="ad-panel text-center"
      testId="ad-overlay"
    >
      <h2 id={headingId} className="m-0 text-xl font-extrabold">
        Simulated preview ad
      </h2>
      <p className="mt-2 text-sm">
        Preview only — no real ad network. Finish the countdown for +10 Preview RP and a
        temporary boost.
      </p>
      <div
        role="progressbar"
        aria-label="Simulated ad progress"
        aria-valuemin={0}
        aria-valuemax={snapshot.durationMs}
        aria-valuenow={Math.min(elapsedMs, snapshot.durationMs)}
        className="mt-4 h-5 overflow-hidden rounded-[10px] border-2 border-ink bg-cream"
      >
        <div
          className="h-full bg-gold"
          style={{
            width: `${String(
              snapshot.durationMs > 0 ? Math.min(100, (elapsedMs / snapshot.durationMs) * 100) : 0,
            )}%`,
          }}
        />
      </div>
      {remainingSeconds > 0 ? (
        <p className="num mt-3 text-3xl font-extrabold" role="timer" aria-label={`${String(remainingSeconds)} seconds remaining`}>
          {remainingSeconds}s
        </p>
      ) : (
        <p className="mt-3 text-xl font-extrabold">Finishing…</p>
      )}
    </Modal>
  );
}
