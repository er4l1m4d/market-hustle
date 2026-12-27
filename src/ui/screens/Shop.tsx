/** Business upgrades for the current city. */
import { useState } from 'react';
import { CITY_DEFS, CONSTANTS } from '../../game/config';
import {
  bulkCost,
  canAfford,
  effectiveIncomePerSec,
  incomePerTier,
  maxAffordableLevels,
  nextMilestone,
  tierAvailable,
} from '../../game/economy';
import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import type { BuyMode } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { Bar, Button, Coins, ScreenTitle, Segmented } from '../kit';

export const BUY_MODES = [
  { id: 1, label: '×1' },
  { id: 10, label: '×10' },
  { id: 100, label: '×100' },
  { id: 'max', label: 'MAX' },
] as const satisfies readonly { id: BuyMode; label: string }[];

export function Shop() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const [mode, setMode] = useState<BuyMode>(1);
  const city = resolveCity(save.economy.relocationCount);
  const def = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];

  return (
    <>
      <div className="px-3.5 pb-2">
        <ScreenTitle
          title="Shop"
          sub={<span className="text-leaf">+{formatCompact(effectiveIncomePerSec(save))} / sec</span>}
          right={
            <Coins className="title rounded-full bg-black/35 px-3 py-1 text-xl tabular-nums">
              {formatCompact(Math.floor(save.economy.coins))}
            </Coins>
          }
        />
        <Segmented label="Buy amount" options={BUY_MODES} value={mode} onChange={setMode} />
      </div>

      <ul className="scroll flex flex-col gap-3">
        {def.businessNames.map((name, tier) => {
          const level = save.economy.levels[tier] ?? 0;
          const locked = !tierAvailable(save, tier);
          const milestone = nextMilestone(save, tier);
          const count = mode === 'max' ? maxAffordableLevels(save, tier) : mode;
          const cost = bulkCost(save, tier, Math.max(1, count));
          const can = !locked && count >= 1 && canAfford(save.economy.coins, cost);
          const prev = save.economy.levels[tier - 1] ?? 0;
          const step = CONSTANTS.MILESTONE_STEP;

          return (
            <li key={name} aria-label={name} className={`card flex shrink-0 items-center gap-3 p-2.5 ${can ? 'card-ready' : ''}`}>
              <div className="relative rounded-2xl bg-[#8fc4c4] p-1">
                <Sprite name={`${def.businessIds[tier]}_${locked ? 'locked' : 'idle'}`} atlas={city.atlasKey} scale={1} />
                {!locked ? (
                  <span className="title absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-night px-2 text-xs">
                    Lv {level}
                  </span>
                ) : null}
              </div>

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
                  className="w-[88px] shrink-0 flex-col !gap-0 !px-1 py-2"
                  disabled={!can}
                  aria-label={`Buy ${name} for ${formatFull(cost)} coins`}
                  onClick={() => {
                    haptic('buy');
                    store.buy(tier, mode);
                  }}
                >
                  <span className="text-xs opacity-80">{mode === 'max' ? `+${count} Lv` : `Buy ×${mode}`}</span>
                  <Coins className="text-base">{formatCompact(cost)}</Coins>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
