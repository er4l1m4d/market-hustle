/**
 * Upgrades: shared buy-amount selector plus six business cards for the
 * current city. Disabled states come from the pure economy helpers.
 */

import { useEffect, useRef, useState } from 'react';
import { CITY_DEFS, CONSTANTS } from '../../game/config';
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
import type { BuyMode } from '../../game/types';
import { useGameEvents, useGameSelector, useGameStore } from '../../store/useGame';
import { buildingSpriteName, businessIconName, tierBadgeName } from '../businessArt';
import { SpriteBar } from '../kit/SpriteBar';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';

const BUY_MODES: readonly BuyMode[] = [1, 10, 100, 'max'];
const FLASH_MS = 300;
const LEVELUP_MS = 1200;

interface FxTimers {
  flash: Map<number, ReturnType<typeof setTimeout>>;
  levelup: Map<number, ReturnType<typeof setTimeout>>;
}

type TierSet = ReadonlySet<number>;

function withTier(set: TierSet, tier: number): TierSet {
  if (set.has(tier)) return set;
  const next = new Set(set);
  next.add(tier);
  return next;
}

function withoutTier(set: TierSet, tier: number): TierSet {
  if (!set.has(tier)) return set;
  const next = new Set(set);
  next.delete(tier);
  return next;
}

export function UpgradesTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const reduceMotion = useGameSelector((snapshot) => snapshot.save.settings.reduceMotion);
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [flashTiers, setFlashTiers] = useState<TierSet>(() => new Set());
  const [levelupTiers, setLevelupTiers] = useState<TierSet>(() => new Set());
  const timersRef = useRef<FxTimers>({ flash: new Map(), levelup: new Map() });

  const city = resolveCity(save.economy.relocationCount);
  const cityDef = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];

  useGameEvents((event) => {
    if (event.type !== 'purchase' || event.sprint || reduceMotion) return;
    const tier = event.tier;
    const timers = timersRef.current;
    setFlashTiers((prev) => withTier(prev, tier));
    setLevelupTiers((prev) => withTier(prev, tier));

    const pendingFlash = timers.flash.get(tier);
    if (pendingFlash !== undefined) clearTimeout(pendingFlash);
    timers.flash.set(
      tier,
      setTimeout(() => {
        timers.flash.delete(tier);
        setFlashTiers((prev) => withoutTier(prev, tier));
      }, FLASH_MS),
    );

    const pendingLevelup = timers.levelup.get(tier);
    if (pendingLevelup !== undefined) clearTimeout(pendingLevelup);
    timers.levelup.set(
      tier,
      setTimeout(() => {
        timers.levelup.delete(tier);
        setLevelupTiers((prev) => withoutTier(prev, tier));
      }, LEVELUP_MS),
    );
  });

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers.flash.values()) clearTimeout(id);
      for (const id of timers.levelup.values()) clearTimeout(id);
      timers.flash.clear();
      timers.levelup.clear();
    };
  }, []);

  const coins = save.economy.coins;
  const levels = save.economy.levels;
  const showUnlockHint =
    levels.some((level) => level > 0) && !save.onboarding.tipsSeen.includes('unlock-hint');

  return (
    <section aria-label="Upgrades" className="flex flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Upgrades</h2>

      <div role="group" aria-label="Buy amount" className="flex flex-wrap gap-2">
        {BUY_MODES.map((mode) => (
          <SpriteButton
            key={String(mode)}
            size="sm"
            glow={buyMode === mode}
            aria-pressed={buyMode === mode}
            onClick={() => {
              setBuyMode(mode);
            }}
          >
            {mode === 'max' ? 'Max' : `×${String(mode)}`}
          </SpriteButton>
        ))}
      </div>

      {showUnlockHint ? (
        <div role="note" className="hint-note flex items-center gap-2">
          <span className="flex-1 text-sm font-semibold">Reach Lv 25 to unlock the next business</span>
          <SpriteButton
            size="sm"
            aria-label="Dismiss unlock hint"
            onClick={() => {
              store.markTipSeen('unlock-hint');
            }}
          >
            Dismiss
          </SpriteButton>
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
        const flashing = !locked && !reduceMotion && flashTiers.has(tier);
        const buildingState =
          locked ? 'locked' : flashing ? 'flash' : 'idle';
        const showLevelup = !locked && !reduceMotion && levelupTiers.has(tier);

        return (
          <SpritePanel
            key={name}
            role="article"
            aria-label={name}
            padded={false}
            className="min-w-0 p-3"
          >
            <div className="flex items-start gap-3">
              <div className="relative flex shrink-0 flex-col items-center gap-1">
                <SpriteIcon
                  name={buildingSpriteName(businessId, buildingState)}
                  atlas={city.atlasKey}
                  scale={2}
                />
                {showLevelup ? (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <SpriteIcon name="levelup" scale={2} />
                  </span>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SpriteIcon
                    name={businessIconName(businessId)}
                    atlas={city.atlasKey}
                    scale={1}
                  />
                  <SpriteIcon name={tierBadgeName(tier)} scale={1} />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h3 className="m-0 text-base font-extrabold">{name}</h3>
                    <span className="num text-sm font-bold">Lv {level}</span>
                    <span className="chip">{status}</span>
                  </div>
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
                    <SpriteBar
                      kind="progress"
                      tone="green"
                      label={`${name} unlock progress`}
                      value={Math.min(prevLevel, CONSTANTS.MILESTONE_STEP)}
                      max={CONSTANTS.MILESTONE_STEP}
                    />
                    <p className="mt-1 text-sm font-semibold">
                      {prevName} Lv {prevLevel}/{CONSTANTS.MILESTONE_STEP}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
            <SpriteButton
              glow={!buyDisabled}
              className="mt-3 w-full sm:w-auto"
              aria-label={buyLabel}
              disabled={buyDisabled}
              onClick={() => {
                store.buy(tier, buyMode);
              }}
            >
              <span>{isMax ? 'Buy Max' : `Buy ×${String(buyMode)}`}</span>
              {isMax ? (
                <span className="num">+{maxLevels} Lv</span>
              ) : (
                <span className="num inline-flex items-center gap-1">
                  <SpriteIcon name="coin" scale={1} />
                  {formatCompact(cost)} coins
                </span>
              )}
            </SpriteButton>
          </SpritePanel>
        );
      })}
    </section>
  );
}
