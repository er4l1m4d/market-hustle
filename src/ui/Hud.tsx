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
    <header className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
      <h1 className="m-0 flex items-center gap-2 text-xl">
        <PixelText
          text={city.name.toUpperCase()}
          size={2}
          label={`${city.name} — City ${String(save.economy.relocationCount + 1)}`}
        />
        <span className="num text-sm font-bold" aria-hidden="true">
          City {save.economy.relocationCount + 1}
        </span>
      </h1>

      <div className="flex items-center gap-2">
        <span className="text-sm font-bold uppercase tracking-wide">Coins</span>
        <PixelText text={formatCompact(coins)} size={2} color="gold" label={`${formatFull(coins)} coins`} />
        <span className="num text-sm" aria-label={`${formatFull(income)} coins per second`}>
          {formatCompact(income)}/s
        </span>
        {boosted ? (
          <span className="chip" data-testid="boost-indicator">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M9 1 L3 9 H7 L6 15 L13 7 H9 Z" fill="#f4b740" stroke="#241d1a" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            ×2 Boost
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2" aria-label={`${String(rp)} Preview RP, preview only`}>
        <span className="text-sm font-bold">Preview RP</span>
        <span className="num text-sm font-bold">{rp}</span>
        <span className="text-xs font-semibold">(preview only)</span>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-small"
          aria-label="Sound effects"
          aria-pressed={sfx}
          onClick={() => {
            store.updateSettings({ sfx: !sfx });
          }}
        >
          Sound effects <span className="num">{sfx ? 'On' : 'Off'}</span>
        </button>
        <button
          type="button"
          className="btn btn-small"
          aria-label="Music"
          aria-pressed={music}
          onClick={() => {
            store.updateSettings({ music: !music });
          }}
        >
          Music <span className="num">{music ? 'On' : 'Off'}</span>
        </button>
        <button
          type="button"
          className="btn btn-small btn-teal"
          onClick={() => {
            store.replayOnboarding();
          }}
        >
          How to Play
        </button>
      </div>
    </header>
  );
}
