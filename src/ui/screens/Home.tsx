/** The main play screen: signboard HUD, tappable city, moving and the upgrade shelf. */
import { useState } from 'react';
import { adAvailability, adUnavailableMessage } from '../../game/ads';
import { CONSTANTS } from '../../game/config';
import { boostActive, effectiveIncomePerSec, tapGain } from '../../game/economy';
import { formatCompact, formatDuration } from '../../game/format';
import { relocationPreview, resolveCity } from '../../game/relocation';
import { adBoostDurationMs } from '../../game/staff';
import { storyStatus } from '../../game/story';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { Hud } from '../Hud';
import { Bar, Button } from '../kit';
import { TapStage } from '../TapStage';
import { UpgradeShelf } from '../UpgradeShelf';
import { RosterStage } from '../RosterStage';

function openStory(store: ReturnType<typeof useGameStore>) {
  store.setTab('more');
  store.openMoreView('story');
}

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
  const newStory = storyStatus(save).some((e) => e.isNew);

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
          <RosterStage />
          <button type="button" onClick={() => { openStory(store); }} className="fab left-2.5" style={{ top: hudHeight + 10 }}>
            <Sprite name="story_first_stall" scale={1} />
            <span>Story</span>
            {newStory ? <span className="badge -right-1 -top-1">!</span> : null}
          </button>

          <button
            type="button"
            disabled={!ad.eligible}
            onClick={() => {
              haptic('select');
              store.watchAd();
            }}
            aria-label={`Watch a test ad for double income and ${String(CONSTANTS.AD_BOOST_RP)} RP`}
            title={ad.eligible ? undefined : adUnavailableMessage(ad.reason, ad.remainingMs ?? 0)}
            className={`fab right-2.5 ${ad.eligible ? 'fab-hot pulse-soft' : ''}`}
            style={{ top: hudHeight + 10 }}
          >
            <Sprite name="boost_x2" scale={1.5} />
            <span>
              {boosted
                ? formatDuration(Math.ceil(save.boost.remainingMs / 60000) * 60000)
                : ad.eligible
                  ? `▶ ${formatDuration(adBoostDurationMs(save))}`
                  : ad.remainingMs
                    ? formatDuration(Math.ceil(ad.remainingMs / 1000) * 1000)
                    : 'Boost'}
            </span>
          </button>

          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <span className="tap-hint plaque title pulse-soft px-4 text-sm">TAP TO SELL</span>
          </div>
        </TapStage>
      </div>

      <div className="move-sign">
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
          <Button tone="gold" onClick={() => { store.openRelocation(); }}>
            Move!
          </Button>
        ) : null}
      </div>

      <div aria-hidden="true" className="awning" />
      <UpgradeShelf key={city.cityIndex} save={save} cityIndex={city.cityIndex} atlasKey={city.atlasKey} />
    </div>
  );
}
