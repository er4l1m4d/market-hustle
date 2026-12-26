/**
 * Top HUD: city title, coin balance, income/boost, Preview RP balance and
 * the sound/music/how-to-play controls. Hidden during Sprint by AppShell.
 */

import { boostActive, effectiveIncomePerSec } from '../game/economy';
import { formatCompact, formatFull } from '../game/format';
import { resolveCity } from '../game/relocation';
import { rpBalance } from '../game/rp';
import { useGameSelector, useGameStore } from '../store/useGame';
import { PixelText } from './PixelText';
import { SpriteButton } from './kit/SpriteButton';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpritePanel } from './kit/SpritePanel';

/** `boost_hours` has 4 frames (one per remaining full hour above the first). */
function boostHoursFrame(remainingMs: number): number {
  return Math.min(3, Math.max(0, Math.ceil(remainingMs / 3_600_000) - 1));
}

export function Hud() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);

  const city = resolveCity(save.economy.relocationCount);
  const coins = save.economy.coins;
  const income = effectiveIncomePerSec(save);
  const boosted = boostActive(save);
  const rp = rpBalance(save);
  const { sfx, music } = save.settings;

  return (
    <header className="relative z-10 flex flex-wrap items-center gap-2 px-3 py-2 sm:px-4">
      <SpritePanel padded={false} className="px-3 py-1.5">
        <div className="flex items-center gap-2">
          <h1 className="m-0 flex items-center gap-2 text-xl">
            <PixelText
              text={city.name.toUpperCase()}
              size={2}
              color="cream"
              label={`${city.name} — City ${String(save.economy.relocationCount + 1)}`}
            />
            <span className="num text-sm font-bold" aria-hidden="true">
              City {save.economy.relocationCount + 1}
            </span>
          </h1>
        </div>
      </SpritePanel>

      <SpritePanel padded={false} className="px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <SpriteIcon name="coin" />
          <span className="text-sm font-bold uppercase tracking-wide">Coins</span>
          <PixelText
            text={formatCompact(coins)}
            size={2}
            color="gold"
            label={`${formatFull(coins)} coins`}
          />
          <span className="num text-sm" aria-label={`${formatFull(income)} coins per second`}>
            {formatCompact(income)}/s
          </span>
          {boosted ? (
            <span
              className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cream px-2 py-0.5 text-xs font-bold text-ink"
              data-testid="boost-indicator"
            >
              <SpriteIcon name="boost_x2" />
              <SpriteIcon name="boost_hours" frame={boostHoursFrame(save.boost.remainingMs)} />
              ×2 Boost
            </span>
          ) : null}
        </div>
      </SpritePanel>

      <SpritePanel
        padded={false}
        className="px-3 py-1.5"
        aria-label={`${String(rp)} Preview RP, preview only`}
      >
        <div className="flex items-center gap-2">
          <SpriteIcon name="rp" />
          <SpriteIcon name="icon_wallet" />
          <span className="text-sm font-bold">Preview RP</span>
          <span className="num text-sm font-bold">{rp}</span>
          <span className="text-xs font-semibold">(preview only)</span>
        </div>
      </SpritePanel>

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <SpriteButton
          size="sm"
          aria-label="Sound effects"
          aria-pressed={sfx}
          onClick={() => {
            store.updateSettings({ sfx: !sfx });
          }}
        >
          Sound effects <span className="num">{sfx ? 'On' : 'Off'}</span>
        </SpriteButton>
        <SpriteButton
          size="sm"
          aria-label="Music"
          aria-pressed={music}
          onClick={() => {
            store.updateSettings({ music: !music });
          }}
        >
          Music <span className="num">{music ? 'On' : 'Off'}</span>
        </SpriteButton>
        <SpriteButton
          size="sm"
          onClick={() => {
            store.replayOnboarding();
          }}
        >
          How to Play
        </SpriteButton>
      </div>
    </header>
  );
}
