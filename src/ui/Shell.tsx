/** Phone-shaped game shell: top bar, active screen, bottom navigation. */
import { useEffect } from 'react';
import { CITY_DEFS } from '../game/config';
import { resolveCity } from '../game/relocation';
import { boostActive, effectiveIncomePerSec } from '../game/economy';
import { formatCompact, formatFull } from '../game/format';
import { rpBalance } from '../game/rp';
import type { TabId } from '../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../store/selectors';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { PixelText } from './PixelText';
import { haptic } from './haptics';
import { Gems } from './kit';
import { Feedback } from './Feedback';
import { usePop, useRollingNumber } from './motion';
import { Overlays } from './Overlays';
import { Crew } from './screens/Crew';
import { Home } from './screens/Home';
import { More } from './screens/More';
import { Shop } from './screens/Shop';
import { SprintGame, SprintLobby } from './screens/Sprint';
import { Tasks } from './screens/Tasks';

const SCREENS: Record<TabId, () => React.ReactNode> = {
  home: Home,
  upgrades: Shop,
  sprint: SprintLobby,
  daily: Tasks,
  crew: Crew,
  more: More,
};

function TopBar() {
  const store = useGameStore();
  const relocations = useGameSelector((s) => s.save.economy.relocationCount);
  const rp = useGameSelector((s) => rpBalance(s.save));
  const coins = useGameSelector((s) => s.save.economy.coins);
  const income = useGameSelector((s) => effectiveIncomePerSec(s.save));
  const boosted = useGameSelector((s) => boostActive(s.save));
  const city = resolveCity(relocations);
  const rolling = useRollingNumber(Math.floor(coins));
  const coinText = formatCompact(Math.floor(rolling));
  // Long balances (1.23Qa, 9.99e35) step down a size so the rate still fits.
  const coinSize = coinText.length <= 6 ? 4 : coinText.length <= 8 ? 3 : 2;
  const rpRef = usePop<HTMLDivElement>(rp);
  const incomeRef = usePop<HTMLSpanElement>(income);
  const open = (view?: 'rankings') => {
    haptic('select');
    store.setTab('more');
    if (view) store.openMoreView(view);
  };
  return (
    <header className="relative z-10 bg-panel px-3 pb-2 pt-[calc(8px+var(--safe-top))]">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => { store.setTab('home'); }} className="press flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
          <span className="tile h-11 w-11">
            <Sprite name="hq_tower_icon" atlas={city.atlasKey} scale={1} />
          </span>
          <span className="min-w-0 overflow-hidden">
            <h1 className="m-0 leading-tight">
              <PixelText text={city.name} size={city.name.length > 11 ? 1.5 : 2} color="cream" label={city.name} />
            </h1>
            <span className="block text-[11px] leading-tight text-lilac">City {relocations + 1}</span>
          </span>
        </button>
        <div ref={rpRef}>
          <Gems amount={rp} className="title h-11 bg-night px-3 shadow-[0_0_0_2px_#5a4ca6]" />
        </div>
        <button type="button" aria-label="Leaderboards" onClick={() => { open('rankings'); }} className="icon-btn">
          <Sprite name="trophy" scale={1} />
        </button>
        <button type="button" aria-label="Menu" onClick={() => { open(); }} className="icon-btn title text-xl">
          ☰
        </button>
      </div>

      <div className="mt-2.5 flex min-h-12 items-center justify-between gap-2 bg-night px-3 py-1.5 shadow-[0_0_0_2px_#0e0a22,inset_0_3px_0_#0006]">
        <div className="flex min-w-0 items-center gap-2">
          <Sprite name="coin" scale={2} />
          <PixelText
            text={coinText}
            size={coinSize}
            color="cream"
            label={`${formatFull(coins)} coins`}
          />
        </div>
        <span ref={incomeRef} className={`title shrink-0 px-2 py-0.5 text-sm ${boosted ? 'bg-gold text-[#3a2300]' : 'text-leaf'}`}>
          {boosted ? '×2 ' : ''}+{formatCompact(income)}/s
        </span>
      </div>
    </header>
  );
}

function NavBar() {
  const store = useGameStore();
  const tab = useGameSelector((s) => s.runtime.tab);
  const { atlasKey, cityIndex } = resolveCity(useGameSelector((s) => s.save.economy.relocationCount));
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const items: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'City', icon: <Sprite name={`${String(CITY_DEFS[cityIndex]?.businessIds[0])}_icon`} atlas={atlasKey} scale={1} /> },
    { id: 'upgrades', label: 'Shop', icon: <Sprite name="tab_business" /> },
    { id: 'sprint', label: 'Sprint', icon: <Sprite name="flame_3" scale={1.5} /> },
    { id: 'daily', label: 'Tasks', icon: <Sprite name="tab_goals" />, badge: counts.goals },
    { id: 'crew', label: 'Crew', icon: <Sprite name="tab_staff" />, badge: counts.crewTotal },
  ];
  return (
    <nav aria-label="Game sections" className="relative z-10 grid grid-cols-5 gap-1.5 bg-[#0e0a22] px-2 pt-2 pb-[calc(8px+var(--safe-bottom))] shadow-[0_-3px_0_#5a4ca6]">
      {items.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              haptic('select');
              store.setTab(item.id);
            }}
            className={`press relative flex min-h-[60px] flex-col items-center justify-end gap-0.5 pb-1.5 ${
              active
                ? 'bg-gold text-[#3a2300] shadow-[inset_0_3px_0_#fff7,inset_0_-5px_0_#c98a14]'
                : 'bg-panel text-lilac shadow-[inset_0_-5px_0_#1b1640]'
            }`}
          >
            <span className="flex h-9 items-center">{item.icon}</span>
            <span className="title text-[13px] leading-none">{item.label}</span>
            {item.badge ? <span className="badge -right-0.5 -top-1.5">{item.badge}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}

export function Shell() {
  const store = useGameStore();
  const tab = useGameSelector((s) => s.runtime.tab);
  const inSprint = useGameSelector((s) => s.runtime.sprint !== null);
  const banner = useGameSelector((s) => s.runtime.storageBanner);
  const reduceMotion = useGameSelector((s) => s.save.settings.reduceMotion);
  const Screen = SCREENS[tab];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        store.handleEscape();
        return;
      }
      if (event.key !== ' ' || event.repeat) return;
      const { runtime } = store.getSnapshot();
      if (runtime.modal || runtime.adSession) return;
      const target = event.target as Element | null;
      if (target?.closest('button, input, summary')) return;
      event.preventDefault();
      if (runtime.sprint) store.tapSprint();
      else if (runtime.tab === 'home') store.tapMain();
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [store]);

  return (
    <div className={`app-frame ${reduceMotion ? 'reduce-motion' : ''}`}>
      {inSprint ? (
        <SprintGame />
      ) : (
        <>
          <TopBar />
          {tab === 'home' ? <div className="awning" aria-hidden="true" /> : null}
          {banner === 'storage-unavailable' ? (
            <p role="alert" className="bg-[#a8420f] px-3 py-1 text-center text-xs">
              Progress can’t be saved in this session.
            </p>
          ) : null}
          <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <Screen />
          </main>
          <NavBar />
        </>
      )}
      <Overlays />
      <Feedback />
    </div>
  );
}
