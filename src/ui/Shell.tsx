/** Phone-shaped game shell: top bar, active screen, bottom navigation. */
import { useEffect } from 'react';
import { CITY_DEFS } from '../game/config';
import { resolveCity } from '../game/relocation';
import { rpBalance } from '../game/rp';
import type { TabId } from '../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../store/selectors';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { PixelText } from './PixelText';
import { haptic } from './haptics';
import { Gems } from './kit';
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
  const city = resolveCity(relocations);
  const open = (view?: 'rankings') => {
    haptic('select');
    store.setTab('more');
    if (view) store.openMoreView(view);
  };
  return (
    <header className="flex items-center gap-2 px-3 pb-2 pt-[calc(10px+var(--safe-top))]">
      <button type="button" onClick={() => { store.setTab('home'); }} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="rounded-xl bg-[#8fc4c4] p-0.5 shadow-[0_3px_0_#0e0a22]">
          <Sprite name="hq_tower_icon" atlas={city.atlasKey} scale={1} />
        </span>
        <span className="min-w-0">
          <h1 className="m-0 leading-tight">
            <PixelText text={city.name} size={2} color="cream" label={city.name} />
          </h1>
          <span className="block text-[11px] leading-tight text-lilac">City {relocations + 1}</span>
        </span>
      </button>
      <Gems amount={rp} className="title h-10 rounded-full bg-black/35 px-3" />
      <button type="button" aria-label="Leaderboards" onClick={() => { open('rankings'); }} className="icon-btn">
        <Sprite name="trophy" scale={1} />
      </button>
      <button type="button" aria-label="Menu" onClick={() => { open(); }} className="icon-btn title text-xl">
        ☰
      </button>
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
    { id: 'sprint', label: 'Sprint', icon: <Sprite name="flame_3" scale={2} /> },
    { id: 'daily', label: 'Tasks', icon: <Sprite name="tab_goals" />, badge: counts.goals },
    { id: 'crew', label: 'Crew', icon: <Sprite name="tab_staff" />, badge: counts.crewTotal },
  ];
  return (
    <nav aria-label="Game sections" className="grid grid-cols-5 gap-1 rounded-t-3xl bg-[#100c28] px-2 pt-1.5 pb-[calc(8px+var(--safe-bottom))] shadow-[0_-2px_0_#4a3f8c]">
      {items.map((item) => {
        const active = tab === item.id;
        const center = item.id === 'sprint';
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              haptic('select');
              store.setTab(item.id);
            }}
            className={`relative flex min-h-14 flex-col items-center justify-end rounded-2xl pb-1 ${
              active ? 'bg-[#3b317a] shadow-[inset_0_-3px_0_#ffc83d]' : ''
            }`}
          >
            {center ? (
              <span className="absolute -top-6 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-[#ffb23d] to-[#d8431f] shadow-[0_0_0_4px_#100c28,0_0_18px_#f57a3599]">
                {item.icon}
              </span>
            ) : (
              <span className={`flex h-8 items-center ${active ? '' : 'opacity-75'}`}>{item.icon}</span>
            )}
            <span className={`title text-xs ${active ? 'text-gold' : 'text-lilac'}`}>{item.label}</span>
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
    </div>
  );
}
