/**
 * Relocation progress toward the next city, stay bonus, and the ready CTA.
 */

import { formatCompact, formatFull } from '../game/format';
import { relocationPreview } from '../game/relocation';
import { useGameSelector, useGameStore } from '../store/useGame';

export function RelocationBar() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);

  const preview = relocationPreview(save);
  const target = preview.targetCoins;
  const current = Math.min(save.economy.cityLifetimeCoins, target);
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  const showTip =
    preview.canRelocate && !save.onboarding.tipsSeen.includes('relocation-ready');

  return (
    <section aria-label="Relocation" className="px-3 pb-3 sm:px-4">
      <div className="panel p-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="m-0 text-base font-extrabold">Next city</h2>
          <span className="num text-sm font-bold">
            {formatCompact(current)} / {formatCompact(target)}
          </span>
          <span className="text-sm font-semibold">Stay bonus +{preview.stayBonusPct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Relocation progress"
          aria-valuemin={0}
          aria-valuemax={Math.round(target)}
          aria-valuenow={Math.round(current)}
          className={`mt-2 h-5 overflow-hidden rounded-[10px] border-2 border-ink ${
            preview.canRelocate ? 'bg-gold' : 'bg-cream'
          }`}
        >
          <div
            className={`h-full ${preview.canRelocate ? 'bg-gold-dark' : 'bg-teal'}`}
            style={{ width: `${String(pct)}%` }}
          />
        </div>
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
          <button
            type="button"
            className="btn btn-gold mt-2 w-full"
            onClick={() => {
              store.openRelocation();
            }}
          >
            Relocate to {preview.destination.name}
          </button>
        ) : null}
      </div>

      {showTip ? (
        <div role="note" className="hint-note mt-2 flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">Relocate when ready for a permanent bonus</span>
          <button
            type="button"
            className="btn btn-small"
            aria-label="Dismiss relocation hint"
            onClick={() => {
              store.markTipSeen('relocation-ready');
            }}
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </section>
  );
}
