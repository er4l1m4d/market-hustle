/**
 * Upgrades: shared buy-amount selector plus six business cards for the
 * current city. Disabled states come from the pure economy helpers.
 */

import { useEffect, useState } from 'react';
import { loadAtlas, type Atlas } from '../../art/atlas';
import {
  bulkCost,
  canAfford,
  incomePerTier,
  maxAffordableLevels,
  nextMilestone,
  tierAvailable,
} from '../../game/economy';
import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import { CITY_DEFS, CONSTANTS } from '../../game/config';
import type { BuyMode } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { AtlasIcon } from '../Icon';

const BUY_MODES: readonly BuyMode[] = [1, 10, 100, 'max'];

function BuildingFallback() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="7" y="10" width="18" height="18" fill="#157f78" stroke="#241d1a" strokeWidth="2" />
      <path d="M5 10 L16 3 L27 10 Z" fill="#f4b740" stroke="#241d1a" strokeWidth="2" strokeLinejoin="round" />
      <rect x="13" y="20" width="6" height="8" fill="#fff6e6" stroke="#241d1a" strokeWidth="1.5" />
      <rect x="10" y="14" width="3" height="3" fill="#fff6e6" />
      <rect x="19" y="14" width="3" height="3" fill="#fff6e6" />
    </svg>
  );
}

export function UpgradesTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [cityAtlas, setCityAtlas] = useState<Atlas | null>(null);

  const city = resolveCity(save.economy.relocationCount);
  const cityDef = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];

  useEffect(() => {
    let active = true;
    loadAtlas(city.atlasKey).then(
      (loaded) => {
        if (active) setCityAtlas(loaded);
      },
      () => {
        if (active) setCityAtlas(null);
      },
    );
    return () => {
      active = false;
    };
  }, [city.atlasKey]);

  const coins = save.economy.coins;
  const levels = save.economy.levels;
  const showUnlockHint =
    levels.some((level) => level > 0) && !save.onboarding.tipsSeen.includes('unlock-hint');

  return (
    <section aria-label="Upgrades" className="flex flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Upgrades</h2>

      <div role="group" aria-label="Buy amount" className="flex flex-wrap gap-2">
        {BUY_MODES.map((mode) => (
          <button
            key={String(mode)}
            type="button"
            className={`btn btn-small ${buyMode === mode ? 'btn-gold' : ''}`}
            aria-pressed={buyMode === mode}
            onClick={() => {
              setBuyMode(mode);
            }}
          >
            {mode === 'max' ? 'Max' : `×${String(mode)}`}
          </button>
        ))}
      </div>

      {showUnlockHint ? (
        <div role="note" className="hint-note flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">Reach Lv 25 to unlock the next business</span>
          <button
            type="button"
            className="btn btn-small"
            aria-label="Dismiss unlock hint"
            onClick={() => {
              store.markTipSeen('unlock-hint');
            }}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {cityDef.businessNames.map((name, tier) => {
            const level = levels[tier] ?? 0;
            const available = tierAvailable(save, tier);
            const locked = !available;
            const milestone = nextMilestone(save, tier);
            const income = incomePerTier(save, tier);
            const maxLevels = maxAffordableLevels(save, tier);
            const isMax = buyMode === 'max';
            const levelsToBuy = isMax ? maxLevels : buyMode;
            const cost = bulkCost(save, tier, levelsToBuy);
            const affordable = canAfford(coins, cost);
            const buyDisabled = locked || levelsToBuy < 1 || !affordable;
            const prevLevel = tier > 0 ? (levels[tier - 1] ?? 0) : 0;
            const prevName = tier > 0 ? (cityDef.businessNames[tier - 1] ?? 'Previous business') : '';
            const businessId = cityDef.businessIds[tier] ?? 'street_stand';
            const status = locked ? 'Locked' : level > 0 ? 'Owned' : 'Unlocked';
            const buyLabel = isMax
              ? `Buy ${name} Max (+${String(maxLevels)} levels) for ${formatFull(cost)} coins`
              : `Buy ${name} ×${String(buyMode)} for ${formatFull(cost)} coins`;

            return (
              <article key={name} className="panel p-3" aria-label={name}>
                <div className="flex items-start gap-3">
                  <AtlasIcon
                    name={`${businessId}_icon`}
                    fallback={<BuildingFallback />}
                    atlas={cityAtlas}
                    size={32}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="m-0 text-base font-extrabold">{name}</h3>
                      <span className="num text-sm font-bold">Lv {level}</span>
                      <span className="chip">{status}</span>
                    </div>
                    <p className="num mt-1 text-sm">
                      {level > 0
                        ? `${formatCompact(income)}/s income`
                        : 'No income yet — buy the first level'}
                    </p>
                    <p className="mt-1 text-sm">
                      Next ×2 at Lv {milestone.level} — {milestone.remaining} levels
                    </p>
                    {locked ? (
                      <div className="mt-2">
                        <div
                          role="progressbar"
                          aria-label={`${name} unlock progress`}
                          aria-valuemin={0}
                          aria-valuemax={CONSTANTS.MILESTONE_STEP}
                          aria-valuenow={Math.min(prevLevel, CONSTANTS.MILESTONE_STEP)}
                          className="h-4 overflow-hidden rounded-[10px] border-2 border-ink bg-cream"
                        >
                          <div
                            className="h-full bg-teal"
                            style={{
                              width: `${String(
                                Math.min(100, (prevLevel / CONSTANTS.MILESTONE_STEP) * 100),
                              )}%`,
                            }}
                          />
                        </div>
                        <p className="mt-1 text-sm font-semibold">
                          {prevName} Lv {prevLevel}/{CONSTANTS.MILESTONE_STEP}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-gold mt-3 w-full sm:w-auto"
                  aria-label={buyLabel}
                  disabled={buyDisabled}
                  onClick={() => {
                    store.buy(tier, buyMode);
                  }}
                >
                  <span>
                    {isMax ? 'Buy Max' : `Buy ×${String(buyMode)}`}
                  </span>
                  {isMax ? (
                    <span className="num">+{maxLevels} Lv</span>
                  ) : (
                    <span className="num">{formatCompact(cost)} coins</span>
                  )}
                </button>
              </article>
            );
          })}
    </section>
  );
}
