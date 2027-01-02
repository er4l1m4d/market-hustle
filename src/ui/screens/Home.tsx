/** The main play screen: signboard HUD, tappable city, moving and the upgrade shelf. */
import { useState } from 'react';
import { adAvailability, adUnavailableMessage } from '../../game/ads';
import { CONSTANTS } from '../../game/config';
import { boostActive, effectiveIncomePerSec, tapGain } from '../../game/economy';
import { formatCompact, formatDuration } from '../../game/format';
import { relocationPreview, resolveCity } from '../../game/relocation';
import { adBoostDurationMs } from '../../game/staff';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { Hud } from '../Hud';
import { Bar, Button } from '../kit';
import { TapStage } from '../TapStage';
import { UpgradeShelf } from '../UpgradeShelf';

export function Home() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const adActive = useGameSelector((s) => s.runtime.adSession !== null);
  const [hudHeight, setHudHeight] = useState(72);

  const city = resolveCity(save.economy.relocationCount);
  const income = effectiveIncomePerSec(save);
  const gain = tapGain(save);
  const ad = adAvailability(save, { adActive });
  const boosted = boostActive(save);
  const move = relocationPreview(save);
  const ownsBusiness = save.economy.levels.some((level) => level > 0);
  const boostLabel = boosted
    ? formatDuration(Math.ceil(save.boost.remainingMs / 60000) * 60000)
    : ad.eligible
      ? `▶ ${formatDuration(adBoostDurationMs(save))}`
      : ad.remainingMs
        ? formatDuration(Math.ceil(ad.remainingMs / 1000) * 1000)
        : 'Boost';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-[220px] flex-1">
        <Hud
          cityName={city.name}
          cityNumber={save.economy.relocationCount + 1}
          coins={save.economy.coins}
          income={income}
          gain={gain}
          onMeasure={setHudHeight}
        />
        <TapStage
          cityIndex={city.cityIndex}
          levels={save.economy.levels}
          gain={gain}
          onTap={() => { store.tapMain(); }}
          className="h-full w-full"
          topInset={hudHeight}
        >
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <span
              className={`tap-hint plaque title px-4 text-sm transition-opacity duration-700 ${
                ownsBusiness ? 'opacity-40' : 'pulse-soft'
              }`}
            >
              TAP TO SELL
            </span>
          </div>
        </TapStage>
      </div>

      <div role="group" aria-label="Move to next city" className="move-sign" data-tour="move">
        <Sprite name="truck" scale={1} />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex justify-between gap-2 text-xs">
            <span className="truncate">Move to {move.destination.name}</span>
            <span className="shrink-0 text-lilac">
              {formatCompact(Math.min(save.economy.cityLifetimeCoins, move.targetCoins))} / {formatCompact(move.targetCoins)}
            </span>
          </div>
          <Bar label="Progress to next city" value={save.economy.cityLifetimeCoins} max={move.targetCoins} tone="blue" />
        </div>
        {move.canRelocate ? (
          <Button tone="gold" className="!min-h-8 !px-3 !py-1 !text-sm" onClick={() => { store.openRelocation(); }}>
            Move!
          </Button>
        ) : null}
        <Button
          tone={ad.eligible ? 'ember' : 'dark'}
          data-tour="boost"
          disabled={!ad.eligible}
          aria-label={`Watch a test ad for double income and ${String(CONSTANTS.AD_BOOST_RP)} RP`}
          title={ad.eligible ? undefined : adUnavailableMessage(ad.reason, ad.remainingMs ?? 0)}
          className={`!min-h-8 !gap-1 !px-2 !py-0.5 !text-xs ${ad.eligible ? 'pulse-soft' : ''}`}
          onClick={() => { store.watchAd(); }}
        >
          <Sprite name="boost_x2" scale={1} />
          <span>{boostLabel}</span>
        </Button>
      </div>

      <div aria-hidden="true" className="awning" />
      <UpgradeShelf key={city.cityIndex} save={save} cityIndex={city.cityIndex} atlasKey={city.atlasKey} />
    </div>
  );
}
