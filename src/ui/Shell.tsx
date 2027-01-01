/** Phone-shaped game shell: top bar, active screen, bottom navigation. */
import { useEffect, useState } from 'react';
import { resolveCity } from '../game/relocation';
import { rpBalance } from '../game/rp';
import type { BuyMode, TabId } from '../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../store/selectors';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { BuyModeContext } from './buyModes';
import { Feedback } from './Feedback';
import { haptic } from './haptics';
import { CityIcon, CrewIcon, MenuIcon, ShopIcon, SprintIcon, TasksIcon } from './icons';
import { Gems } from './kit';
import { Overlays } from './Overlays';
import { Tour } from './Tour';
import { PixelText } from './PixelText';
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
  const city = resolveCity(relocations);
  const open = (view?: 'rankings') => {
    haptic('select');
    store.setTab('more');
    if (view) store.openMoreView(view);
  };
  return (
    <header className="flex items-center gap-2 px-3 pb-2 pt-[calc(10px+var(--safe-top))]">
      <button type="button" onClick={() => { store.setTab('home'); }} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="rounded-xl border-[3px] border-ink bg-teal p-0.5">
          <Sprite name="hq_tower_icon" atlas={city.atlasKey} scale={1} />
        </span>
        <span className="min-w-0">
          <h1 className="m-0 leading-tight">
            <PixelText text={city.name} size={city.name.length > 11 ? 1 : 2} color="cream" label={city.name} />
          </h1>
          <span className="block text-[11px] leading-tight text-lilac">City {relocations + 1}</span>
        </span>
      </button>
      <Gems amount={rp} className="plaque title h-10 px-3" />
      <button type="button" aria-label="Leaderboards" onClick={() => { open('rankings'); }} className="icon-btn">
        <Sprite name="trophy" scale={1} />
      </button>
      <button type="button" aria-label="Menu" onClick={() => { open(); }} className="icon-btn">
        <MenuIcon />
      </button>
    </header>
  );
}

function NavBar() {
  const store = useGameStore();
  const tab = useGameSelector((s) => s.runtime.tab);
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const items: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'City', icon: <CityIcon /> },
    { id: 'upgrades', label: 'Shop', icon: <ShopIcon /> },
    { id: 'sprint', label: 'Sprint', icon: <SprintIcon /> },
    { id: 'daily', label: 'Tasks', icon: <TasksIcon />, badge: counts.goals },
    { id: 'crew', label: 'Crew', icon: <CrewIcon />, badge: counts.crewTotal },
  ];
  return (
    <nav aria-label="Game sections" data-tour="nav" className="grid grid-cols-5 gap-1 border-t-[3px] border-ink bg-wood-lo px-2 pt-1.5 pb-[calc(6px+var(--safe-bottom))]">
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
            className={`nav-btn relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-black ${
              active ? 'bg-gold text-ink' : 'text-cream'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge ? <span className="badge right-1 top-0">{item.badge}</span> : null}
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
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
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
    <BuyModeContext.Provider value={{ mode: buyMode, setMode: setBuyMode }}>
      <div className={`app-frame ${reduceMotion ? 'reduce-motion' : ''}`}>
        {inSprint ? (
          <SprintGame />
        ) : (
          <>
            {tab === 'home' ? null : <TopBar />}
            {banner === 'storage-unavailable' ? (
              <p role="alert" className={`bg-[#a8420f] px-3 py-1 text-center text-xs ${tab === 'home' ? 'pt-[calc(4px+var(--safe-top))]' : ''}`}>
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
        <Tour />
        <Feedback />
      </div>
    </BuyModeContext.Provider>
  );
}
