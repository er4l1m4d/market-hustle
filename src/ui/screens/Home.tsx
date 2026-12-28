/** The main play screen: balance, tappable city, boost, moving and quick upgrade. */
import { adAvailability, adUnavailableMessage } from '../../game/ads';
import { CITY_DEFS, CONSTANTS } from '../../game/config';
import {
  boostActive,
  canAfford,
  incomePerTier,
  nextLevelCost,
  tapGain,
  tierAvailable,
} from '../../game/economy';
import { formatCompact, formatDuration, formatFull } from '../../game/format';
import { relocationPreview, resolveCity } from '../../game/relocation';
import { adBoostDurationMs } from '../../game/staff';
import { storyStatus } from '../../game/story';
import type { SaveV1 } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { Bar, Button, Coins } from '../kit';
import { TapStage } from '../TapStage';

/** The upgrade that pays itself back fastest, preferring ones you can afford. */
function bestUpgrade(save: SaveV1) {
  const options = save.economy.levels
    .map((level, tier) => {
      const next = [...save.economy.levels];
      next[tier] = level + 1;
      const gain =
        incomePerTier({ ...save, economy: { ...save.economy, levels: next } }, tier) -
        incomePerTier(save, tier);
      const cost = nextLevelCost(save, tier);
      return { tier, level, cost, gain, ready: canAfford(save.economy.coins, cost) };
    })
    .filter((o) => tierAvailable(save, o.tier));
  options.sort((a, b) => Number(b.ready) - Number(a.ready) || a.cost / a.gain - b.cost / b.gain);
  return options[0];
}

function openStory(store: ReturnType<typeof useGameStore>) {
  store.setTab('more');
  store.openMoreView('story');
}

export function Home() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const adActive = useGameSelector((s) => s.runtime.adSession !== null);

  const city = resolveCity(save.economy.relocationCount);
  const def = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];
  const gain = tapGain(save);
  const ad = adAvailability(save, { adActive });
  const boosted = boostActive(save);
  const move = relocationPreview(save);
  const newStory = storyStatus(save).some((e) => e.isNew);
  const best = bestUpgrade(save);
  const bestName = best ? def.businessNames[best.tier] : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TapStage
        cityIndex={city.cityIndex}
        levels={save.economy.levels}
        gain={gain}
        onTap={() => { store.tapMain(); }}
        className="min-h-[170px] flex-1"
      >
        <button type="button" onClick={() => { openStory(store); }} className="fab left-3 top-4">
          <Sprite name="story_first_stall" scale={1} />
          <span>Story</span>
          {newStory ? <span className="badge -right-2 -top-2">!</span> : null}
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
          className={`fab right-3 top-4 ${ad.eligible ? 'fab-hot pulse-soft' : ''}`}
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

        <div className="sell-wrap pointer-events-none absolute inset-x-0 bottom-1.5 flex flex-col items-center gap-1.5">
          <span className="sell-plate">
            <Sprite name="coin" scale={1} />
            TAP TO SELL
          </span>
          <span className="plate hide-short !text-[13px]">+{formatCompact(gain)} per tap</span>
        </div>
      </TapStage>

      {/* The stall counter: what to do next, within thumb reach. */}
      <div className="relative z-10 flex flex-col gap-3 border-t-4 border-[#241a3a] bg-[#80584a] px-3 pb-3.5 pt-3 shadow-[inset_0_4px_0_#a8786a]">
        {best ? (
          <div className={`card flex items-center gap-3 py-2 pl-2 pr-2 ${best.ready ? 'card-ready' : ''}`}>
            <span className="tile h-14 w-14">
              <Sprite name={`${String(def.businessIds[best.tier])}_icon`} atlas={city.atlasKey} scale={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="title truncate text-[18px] leading-tight">{bestName}</p>
              <p className="text-xs text-lilac">
                Lv {best.level} → {best.level + 1} · <span className="text-leaf">+{formatCompact(best.gain)}/s</span>
              </p>
            </div>
            <Button
              tone="green"
              className="min-w-24"
              disabled={!best.ready}
              aria-label={`Buy ${String(bestName)} for ${formatFull(best.cost)} coins`}
              onClick={() => {
                haptic('buy');
                store.buy(best.tier, 1);
              }}
            >
              <Coins>{formatCompact(best.cost)}</Coins>
            </Button>
          </div>
        ) : null}

        <div className={`card-night flex items-center gap-3 px-3 py-2 ${move.canRelocate ? '!shadow-[0_0_0_3px_#ffc83d]' : ''}`}>
          <span className="hide-short">
            <Sprite name="truck" scale={1} />
          </span>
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
      </div>
    </div>
  );
}
