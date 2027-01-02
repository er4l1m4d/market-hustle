/** Business upgrades for the current city. */
import type { ReactNode } from 'react';
import { CITY_DEFS, CONSTANTS } from '../../game/config';
import {
  bulkCost,
  canAfford,
  dealAvailable,
  dealCost,
  dealMultiplier,
  incomePerTier,
  maxAffordableLevels,
  nextMilestone,
  tierAvailable,
} from '../../game/economy';
import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { usePop } from '../motion';
import { BUY_MODES, useBuyMode } from '../buyModes';
import { Bar, Button, Coins, ScreenTitle, Segmented } from '../kit';

function ShopRow({ name, level, can, tour, children }: { name: string; level: number; can: boolean; tour?: boolean | undefined; children: ReactNode }) {
  // The whole price tag squashes when its business levels up.
  const ref = usePop<HTMLLIElement>(level, 0.05);
  return (
    <li ref={ref} aria-label={name} data-tour={tour ? 'shop' : undefined} className={`card flex shrink-0 items-center gap-3 p-2 ${can ? 'card-ready' : ''}`}>
      {children}
    </li>
  );
}

function LevelTile({ level, locked, children }: { level: number; locked: boolean; children: ReactNode }) {
  return (
    <div className="tile relative h-[72px] w-[68px]">
      {children}
      {!locked ? <span className="plate absolute -bottom-1.5 left-1/2 -translate-x-1/2">Lv {level}</span> : null}
    </div>
  );
}

export function Shop() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const { mode, setMode } = useBuyMode();
  const city = resolveCity(save.economy.relocationCount);
  const def = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];

  return (
    <>
      <div className="px-3.5 pb-2">
        <ScreenTitle title="Shop" sub={`${city.name} businesses`} />
        <Segmented label="Buy amount" options={BUY_MODES} value={mode} onChange={setMode} />
        <ul aria-label="Supplier deals" className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {def.businessNames.map((name, tier) => {
            if (!dealAvailable(save, tier)) return null;
            const cost = dealCost(save, tier);
            const can = canAfford(save.economy.coins, cost);
            return (
              <li key={name}>
                <button
                  type="button"
                  disabled={!can}
                  aria-label={`Buy ${name} supplier deal for ${formatFull(cost)} coins`}
                  onClick={() => {
                    haptic('buy');
                    store.buyDeal(tier);
                  }}
                  className={`card flex w-24 shrink-0 flex-col items-center gap-0.5 px-2 py-1.5 text-center ${can ? 'card-ready' : 'opacity-60'}`}
                >
                  <span className="title text-[11px] text-gold">{name}</span>
                  <span className="title text-base">×{String(dealMultiplier(tier))}</span>
                  <Coins className="text-xs">{formatCompact(cost)}</Coins>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ul tabIndex={0} className="scroll flex flex-col gap-4">
        {def.businessNames.map((name, tier) => {
          const level = save.economy.levels[tier] ?? 0;
          const locked = !tierAvailable(save, tier);
          const milestone = nextMilestone(save, tier);
          const count = mode === 'max' ? maxAffordableLevels(save, tier) : mode;
          const cost = bulkCost(save, tier, Math.max(1, count));
          const can = !locked && count >= 1 && canAfford(save.economy.coins, cost);
          const prev = save.economy.levels[tier - 1] ?? 0;
          const step = CONSTANTS.MILESTONE_STEPS[tier] ?? CONSTANTS.MILESTONE_STEP;

          return (
            <ShopRow key={name} name={name} level={level} can={can} tour={tier === 0}>
              <LevelTile level={level} locked={locked}>
                <Sprite name={`${String(def.businessIds[tier])}_${locked ? 'locked' : 'idle'}`} atlas={city.atlasKey} scale={1} />
              </LevelTile>

              <div className="min-w-0 flex-1">
                <h3 className="title text-[17px] leading-tight">{name}</h3>
                {locked ? (
                  <>
                    <p className="mb-1.5 text-xs text-lilac">
                      Get {def.businessNames[tier - 1]} to Lv {step}
                    </p>
                    <Bar label={`${name} unlock progress`} value={prev} max={step} tone="ember" />
                    <p className="mt-1 text-[11px] text-lilac">
                      {prev} / {step}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mb-1.5 text-xs text-leaf">
                      {level > 0 ? `${formatCompact(incomePerTier(save, tier))} / sec` : 'New! Open it up'}
                    </p>
                    <Bar label={`${name} progress to double income`} value={level % step} max={step} />
                    <p className="mt-1 text-[11px] text-lilac">×2 income at Lv {milestone.level}</p>
                  </>
                )}
              </div>

              {locked ? null : (
                <Button
                  tone="green"
                  className="w-[86px] min-h-[64px] shrink-0 flex-col !gap-0.5 !px-1"
                  disabled={!can}
                  aria-label={`Buy ${name} for ${formatFull(cost)} coins`}
                  onClick={() => {
                    haptic('buy');
                    store.buy(tier, mode);
                  }}
                >
                  <span className="text-xs">{mode === 'max' ? `+${String(count)} Lv` : `Buy ×${String(mode)}`}</span>
                  <Coins className="text-base">{formatCompact(cost)}</Coins>
                </Button>
              )}
            </ShopRow>
          );
        })}
      </ul>
    </>
  );
}
