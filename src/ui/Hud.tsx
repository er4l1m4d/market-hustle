/**
 * Top status bar: city title, coin balance with income/boost and the Preview
 * RP chip. One compact row on phones so the tab console starts right below
 * it; sound/music/how-to-play live in More -> Settings. Hidden during Sprint
 * by AppShell.
 */

import { boostActive, effectiveIncomePerSec } from '../game/economy';
import { formatCompact, formatFull } from '../game/format';
import { resolveCity } from '../game/relocation';
import { rpBalance } from '../game/rp';
import { useGameSelector } from '../store/useGame';
import { PixelText } from './PixelText';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpritePanel } from './kit/SpritePanel';

/** `boost_hours` has 4 frames (one per remaining full hour above the first). */
function boostHoursFrame(remainingMs: number): number {
  return Math.min(3, Math.max(0, Math.ceil(remainingMs / 3_600_000) - 1));
}

export function Hud() {
  const save = useGameSelector((snapshot) => snapshot.save);

  const city = resolveCity(save.economy.relocationCount);
  const coins = save.economy.coins;
  const income = effectiveIncomePerSec(save);
  const boosted = boostActive(save);
  const rp = rpBalance(save);

  return (
    <header className="hud-bar relative z-20 flex flex-wrap items-center gap-1 px-1.5 pb-2 pt-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <SpritePanel padded={false} className="px-1.5 py-1 sm:px-3 sm:py-1.5">
        <h1 className="m-0 flex items-center gap-2 text-xl">
          <PixelText
            text={city.name.toUpperCase()}
            size={2}
            color="cream"
            label={`${city.name} — City ${String(save.economy.relocationCount + 1)}`}
          />
        </h1>
      </SpritePanel>

      <SpritePanel padded={false} className="px-1.5 py-1 sm:px-3 sm:py-1.5">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 sm:gap-x-2">
          <SpriteIcon name="coin" />
          <span className="hidden text-sm font-bold uppercase tracking-wide sm:inline">Coins</span>
          <PixelText
            text={formatCompact(coins)}
            size={2}
            color="gold"
            label={`${formatFull(coins)} coins`}
          />
          <span
            className="num text-xs font-semibold sm:text-sm"
            aria-label={`${formatFull(income)} coins per second`}
          >
            {formatCompact(income)}/s
          </span>
          {boosted ? (
            <span
              className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cream px-2 py-0.5 text-xs font-bold text-ink"
              data-testid="boost-indicator"
            >
              <SpriteIcon name="boost_x2" scale={1} />
              <SpriteIcon
                name="boost_hours"
                scale={1}
                frame={boostHoursFrame(save.boost.remainingMs)}
              />
              ×2 Boost
            </span>
          ) : null}
        </div>
      </SpritePanel>

      <SpritePanel
        padded={false}
        className="px-1.5 py-1 sm:ml-auto sm:px-3 sm:py-1.5"
        aria-label={`${String(rp)} Preview RP, preview only`}
      >
        <div className="flex items-center gap-1 sm:gap-1.5">
          <SpriteIcon name="rp" />
          <span className="hidden sm:inline-flex">
            <SpriteIcon name="icon_wallet" />
          </span>
          <span className="hidden text-sm font-bold sm:inline">Preview RP</span>
          <span className="text-sm font-bold sm:hidden">RP</span>
          <span className="num text-sm font-bold">{rp}</span>
        </div>
      </SpritePanel>
    </header>
  );
}
