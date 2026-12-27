/**
 * The big tap button, the simulated-ad boost card, and one-time hints.
 * Hints never block controls.
 */

import { adAvailability, adUnavailableMessage } from '../game/ads';
import { tapGain } from '../game/economy';
import { formatCompact, formatDuration, formatFull } from '../game/format';
import { adBoostDurationMs } from '../game/staff';
import { CONSTANTS } from '../game/config';
import { useGameSelector, useGameStore } from '../store/useGame';
import { SpriteButton } from './kit/SpriteButton';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpritePanel } from './kit/SpritePanel';

export function TapControls() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const adActive = useGameSelector((snapshot) => snapshot.runtime.adSession !== null);

  const gain = tapGain(save);
  const availability = adAvailability(save, { adActive });
  const reason = availability.eligible
    ? ''
    : adUnavailableMessage(availability.reason, availability.remainingMs ?? 0);
  const boostDuration = adBoostDurationMs(save);
  const { tipsSeen } = save.onboarding;
  const showTapHint = save.economy.counters.taps === 0 && !tipsSeen.includes('tap-hint');
  const showBoostHint =
    availability.eligible &&
    save.economy.counters.adsWatched === 0 &&
    !tipsSeen.includes('boost-hint');

  return (
    <section aria-label="Tap and boost" className="flex flex-col gap-3 px-3 sm:px-4">
      <div className="tap-dock">
        <SpriteButton
          glow
          size="lg"
          fullWidth
          aria-label={`Tap to earn ${formatFull(gain)} coins`}
          onClick={() => {
            store.tapMain(undefined, 'button');
          }}
        >
          Tap <span className="num">+{formatCompact(gain)}</span>
        </SpriteButton>
      </div>

      {showTapHint ? (
        <div role="note" className="hint-note flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">Tap the market to earn coins</span>
          <SpriteButton
            size="sm"
            aria-label="Dismiss tap hint"
            onClick={() => {
              store.markTipSeen('tap-hint');
            }}
          >
            Dismiss
          </SpriteButton>
        </div>
      ) : null}

      <SpritePanel padded={false} className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="m-0 flex items-center gap-2 text-base font-extrabold">
            <SpriteIcon name="boost_x2" scale={1} />
            Boost
          </h2>
          {save.boost.remainingMs > 0 ? (
            <span className="num text-sm font-bold">
              ×2 active: {formatDuration(save.boost.remainingMs)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm">
          Watch a short simulated preview ad for ×2 income for{' '}
          <span className="num">{formatDuration(boostDuration)}</span> and +{CONSTANTS.AD_BOOST_RP}{' '}
          Preview RP.
        </p>
        <SpriteButton
          fullWidth
          className="mt-2"
          aria-label="Watch Ad"
          disabled={!availability.eligible}
          onClick={() => {
            store.watchAd();
          }}
        >
          <SpriteIcon name="icon_watch_ad" scale={1} />
          Watch Ad <span className="num">+{CONSTANTS.AD_BOOST_RP} Preview RP</span>{' '}
          <span className="num">{formatDuration(boostDuration)}</span>
        </SpriteButton>
        {!availability.eligible && reason !== '' ? (
          <p className="mt-1 text-sm font-semibold">{reason}</p>
        ) : null}
      </SpritePanel>

      {showBoostHint ? (
        <div role="note" className="hint-note flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">
            Watch a short simulated preview ad for ×2 income
          </span>
          <SpriteButton
            size="sm"
            aria-label="Dismiss boost hint"
            onClick={() => {
              store.markTipSeen('boost-hint');
            }}
          >
            Dismiss
          </SpriteButton>
        </div>
      ) : null}
    </section>
  );
}
