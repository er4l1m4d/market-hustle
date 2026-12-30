/** The market shelf under the city: one card per business, three to a page. */
import { useEffect, useRef, useState } from 'react';
import { CITY_DEFS, CONSTANTS } from '../game/config';
import {
  bulkCost,
  canAfford,
  incomePerTier,
  maxAffordableLevels,
  tierAvailable,
} from '../game/economy';
import { formatCompact, formatFull } from '../game/format';
import type { BuyMode, SaveV1 } from '../game/types';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { BUY_MODES, useBuyMode } from './buyModes';
import { haptic } from './haptics';
import { Segmented } from './kit';

const PER_PAGE = 3;

function upgradesFor(save: SaveV1, mode: BuyMode) {
  return save.economy.levels
    .map((level, tier) => {
      const count = mode === 'max' ? maxAffordableLevels(save, tier) : mode;
      const amount = Math.max(1, count);
      const next = [...save.economy.levels];
      next[tier] = level + amount;
      const gain =
        incomePerTier({ ...save, economy: { ...save.economy, levels: next } }, tier) -
        incomePerTier(save, tier);
      const cost = bulkCost(save, tier, amount);
      return {
        tier,
        level,
        count,
        cost,
        gain,
        ready: count >= 1 && canAfford(save.economy.coins, cost),
      };
    })
    .filter((o) => tierAvailable(save, o.tier));
}

/** The upgrade that pays itself back fastest, preferring ones you can afford. */
function bestTier(options: ReturnType<typeof upgradesFor>): number {
  const sorted = [...options].sort(
    (a, b) =>
      Number(b.ready) - Number(a.ready) ||
      a.cost / Math.max(a.gain, 1e-9) - b.cost / Math.max(b.gain, 1e-9),
  );
  return sorted[0]?.tier ?? 0;
}

export function UpgradeShelf({ save, cityIndex, atlasKey }: { save: SaveV1; cityIndex: number; atlasKey: string }) {
  const store = useGameStore();
  const reduceMotion = useGameSelector((state) => state.save.settings.reduceMotion);
  const { mode, setMode } = useBuyMode();
  const def = CITY_DEFS[cityIndex] ?? CITY_DEFS[0];
  const options = upgradesFor(save, mode);
  const best = bestTier(options);
  // Fill the first page with what unlocks next.
  const locked = def.businessNames
    .map((_, tier) => tier)
    .filter((tier) => !tierAvailable(save, tier))
    .slice(0, Math.max(0, PER_PAGE - options.length));
  const pages = Math.ceil((options.length + locked.length) / PER_PAGE);

  const scroller = useRef<HTMLDivElement | null>(null);
  const [page, setPage] = useState(0);
  const firstPage = useRef(Math.floor(options.findIndex((o) => o.tier === best) / PER_PAGE));

  // Open on the page holding the best buy. Never again: cards must not move under a thumb.
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollLeft = firstPage.current * box.clientWidth;
  }, []);

  const showPage = (index: number) => {
    const box = scroller.current;
    if (box) box.scrollTo({ left: index * box.clientWidth });
  };

  return (
    <div className="shelf">
      <div className="shelf-controls">
        <Segmented label="Buy amount" options={BUY_MODES} value={mode} onChange={setMode} />
      </div>
      <div
        ref={scroller}
        role="group"
        aria-label="Upgrades"
        tabIndex={0}
        className="shelf-track"
        onScroll={(e) => {
          const box = e.currentTarget;
          if (box.clientWidth) setPage(Math.round(box.scrollLeft / box.clientWidth));
        }}
      >
        {options.map((o, index) => {
          const id = String(def.businessIds[o.tier]);
          const name = String(def.businessNames[o.tier]);
          const count = Math.max(1, o.count);
          const amountLabel = mode === 'max' ? `+${String(count)}` : `×${String(count)}`;
          return (
            <button
              key={id}
              type="button"
              disabled={!o.ready}
              aria-label={
                count === 1
                  ? `Buy ${name} for ${formatFull(o.cost)} coins`
                  : `Buy ${name} ${mode === 'max' ? `${String(count)} levels` : `×${String(count)}`} for ${formatFull(o.cost)} coins`
              }
              aria-describedby={`shelf-${id}`}
              className={`shelf-card ${o.tier === best && o.ready ? 'shelf-best' : ''} ${index % PER_PAGE === 0 ? 'snap-start' : ''}`}
              onClick={() => {
                haptic('buy');
                store.buy(o.tier, mode);
              }}
            >
              <span aria-hidden="true" className="shelf-level">{o.level}</span>
              {count > 1 ? <span aria-hidden="true" className="shelf-mult">{amountLabel}</span> : null}
              <Sprite name={`${id}_idle`} atlas={atlasKey} scale={1} animate={!reduceMotion} />
              <span className="shelf-name">{name}</span>
              <span className="shelf-price">
                <Sprite name="coin" scale={1} />
                {formatCompact(o.cost)}
              </span>
              <span id={`shelf-${id}`} className="sr-only">
                Level {o.level}, adds {formatCompact(o.gain)} a second
              </span>
            </button>
          );
        })}
        {locked.map((tier, index) => (
          <div
            key={def.businessIds[tier]}
            className={`shelf-card shelf-locked ${(options.length + index) % PER_PAGE === 0 ? 'snap-start' : ''}`}
          >
            <Sprite name={`${String(def.businessIds[tier])}_locked`} atlas={atlasKey} scale={1} />
            <span className="shelf-name">{def.businessNames[tier]}</span>
            <span className="shelf-need">
              <span>{def.businessNames[tier - 1]}</span>
              <span>Lv {CONSTANTS.MILESTONE_STEP}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="flex h-4 items-center justify-center gap-1">
        {pages > 1
          ? Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Upgrades page ${String(i + 1)}`}
                aria-current={i === page ? 'true' : undefined}
                onClick={() => { showPage(i); }}
                className="shelf-dot"
              />
            ))
          : null}
      </div>
    </div>
  );
}
