/**
 * Relocation progress toward the next city, stay bonus, and the ready CTA.
 */

import { formatCompact, formatFull } from '../game/format';
import { relocationPreview } from '../game/relocation';
import { useGameSelector, useGameStore } from '../store/useGame';
import { SpriteBar } from './kit/SpriteBar';
import { SpriteButton } from './kit/SpriteButton';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpritePanel } from './kit/SpritePanel';

export function RelocationBar() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);

  const preview = relocationPreview(save);
  const target = preview.targetCoins;
  const current = Math.min(save.economy.cityLifetimeCoins, target);
  const showTip =
    preview.canRelocate && !save.onboarding.tipsSeen.includes('relocation-ready');

  return (
    <section aria-label="Relocation" className="px-3 pb-3 sm:px-4">
      <SpritePanel padded={false} className="p-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="m-0 flex items-center gap-2 text-base font-extrabold">
            <SpriteIcon name="truck" scale={2} />
            Next city
          </h2>
          <span className="num text-sm font-bold">
            {formatCompact(current)} / {formatCompact(target)}
          </span>
          <span className="text-sm font-semibold">Stay bonus +{preview.stayBonusPct}%</span>
        </div>
        <SpriteBar
          className="mt-2"
          kind="progress"
          tone="blue"
          label="Relocation progress"
          value={Math.round(current)}
          max={Math.round(target)}
        />
        <p className="mt-1 text-sm">
          {preview.nextThresholdCoins !== null && preview.nextThresholdPct !== null ? (
            <>
              Next bonus +{preview.nextThresholdPct}% at{' '}
              <span className="num">{formatCompact(preview.nextThresholdCoins)}</span> coins (
              <span className="num">{formatFull(preview.nextThresholdCoins)}</span>)
            </>
          ) : (
            'Max stay bonus reached'
          )}
        </p>
        {preview.canRelocate ? (
          <SpriteButton
            glow
            fullWidth
            className="mt-2"
            onClick={() => {
              store.openRelocation();
            }}
          >
            Relocate to {preview.destination.name}
          </SpriteButton>
        ) : null}
      </SpritePanel>

      {showTip ? (
        <div role="note" className="hint-note mt-2 flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">Relocate when ready for a permanent bonus</span>
          <SpriteButton
            size="sm"
            aria-label="Dismiss relocation hint"
            onClick={() => {
              store.markTipSeen('relocation-ready');
            }}
          >
            Dismiss
          </SpriteButton>
        </div>
      ) : null}
    </section>
  );
}
