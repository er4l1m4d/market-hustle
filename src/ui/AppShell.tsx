/**
 * App shell: HUD + stage/tap/relocation column, tabbed console, persistent
 * storage banner, modal host, toasts, and the single global key handler.
 *
 * Upgrades, Daily, Sprint, Crew and More are the main-game tabs. A Sprint
 * run replaces the whole console with the full-width SprintMode screen under
 * a slim brand bar, which also owns the Sprint pause dialog.
 */

import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { AdPresentingProvider } from '../ads/RewardAdProvider';
import type { TabId } from '../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../store/selectors';
import { useGameSelector, useGameStore } from '../store/useGame';
import { CityBackdrop } from './CityBackdrop';
import { Hud } from './Hud';
import { Onboarding } from './Onboarding';
import { SprintMode } from './SprintMode';
import { RelocationBar } from './RelocationBar';
import { TapControls } from './TapControls';
import { ToastViewport } from './ToastViewport';
import { AdOverlay } from './modals/AdOverlay';
import { NewGameModal } from './modals/NewGameModal';
import { OfflineModal } from './modals/OfflineModal';
import { RelocationModal } from './modals/RelocationModal';
import { CrewTab } from './tabs/CrewTab';
import { DailyTab } from './tabs/DailyTab';
import { MoreTab } from './tabs/MoreTab';
import { SprintTab } from './tabs/SprintTab';
import { UpgradesTab } from './tabs/UpgradesTab';

export interface AppShellProps {
  adProvider?: AdPresentingProvider | null;
}

const TAB_IDS: readonly TabId[] = ['upgrades', 'daily', 'sprint', 'crew', 'more'];
const TAB_LABELS: Record<TabId, string> = {
  upgrades: 'Upgrades',
  daily: 'Daily',
  sprint: 'Sprint',
  crew: 'Crew',
  more: 'More',
};

const NON_INTERACTIVE_BLOCK =
  'button, a, input, select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [contenteditable]';
const EDITABLE_BLOCK = 'input, textarea, select, [contenteditable]';

function TabIcon({ tab }: { tab: TabId }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    'aria-hidden': true,
    focusable: false,
  } as const;
  switch (tab) {
    case 'upgrades':
      return (
        <svg {...common}>
          <path d="M10 2 L18 8 V18 H13 V12 H7 V18 H2 V8 Z" fill="currentColor" />
        </svg>
      );
    case 'daily':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M3 9 H17 M8 2 V6 M13 2 V6" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'sprint':
      return (
        <svg {...common}>
          <path d="M11 1 L4 11 H9 L8 19 L16 8 H11 Z" fill="currentColor" strokeLinejoin="round" />
        </svg>
      );
    case 'crew':
      return (
        <svg {...common}>
          <circle cx="7" cy="8" r="3" fill="currentColor" />
          <circle cx="14" cy="8" r="3" fill="currentColor" />
          <path d="M2 18 C2 13 12 13 12 18" fill="currentColor" />
          <path d="M11 18 C11 14 18 14 18 18" fill="currentColor" />
        </svg>
      );
    case 'more':
      return (
        <svg {...common}>
          <circle cx="4" cy="10" r="2" fill="currentColor" />
          <circle cx="10" cy="10" r="2" fill="currentColor" />
          <circle cx="16" cy="10" r="2" fill="currentColor" />
        </svg>
      );
  }
}

export function AppShell({ adProvider = null }: AppShellProps) {
  const store = useGameStore();
  const tab = useGameSelector((snapshot) => snapshot.runtime.tab);
  const modal = useGameSelector((snapshot) => snapshot.runtime.modal);
  const sprint = useGameSelector((snapshot) => snapshot.runtime.sprint);
  const storageBanner = useGameSelector((snapshot) => snapshot.runtime.storageBanner);
  const reduceMotion = useGameSelector((snapshot) => snapshot.save.settings.reduceMotion);
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const dailyBadge = counts.goals;
  const crewBadge = counts.crewTotal;
  const tabButtonRefs = useRef<Map<TabId, HTMLButtonElement | null>>(new Map());

  // One window-level handler: portaled dialogs live outside this root, so a
  // React handler on the shell would miss their keydown events.
  useEffect(() => {
    const handler = (event: globalThis.KeyboardEvent): void => {
      if (event.isComposing || event.defaultPrevented) return;
      const { runtime } = store.getSnapshot();
      const target = event.target instanceof Element ? event.target : null;

      if (event.key === 'Escape') {
        event.preventDefault();
        store.handleEscape();
        return;
      }

      if (event.key === ' ' || event.key === 'Enter') {
        if (runtime.modal !== null || runtime.adSession !== null) return;
        if (target?.closest(NON_INTERACTIVE_BLOCK) !== null && target !== null) return;
        event.preventDefault();
        if (runtime.sprint?.phase === 'playing') {
          store.tapSprint();
        } else if (runtime.sprint === null) {
          store.tapMain(undefined, 'keyboard');
        }
        return;
      }

      if (
        /^[1-5]$/.test(event.key) &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        if (
          runtime.modal !== null ||
          runtime.sprint !== null ||
          runtime.adSession !== null
        )
          return;
        if (target?.closest(EDITABLE_BLOCK) !== null && target !== null) return;
        const nextTab = TAB_IDS[Number(event.key) - 1];
        if (nextTab === undefined) return;
        event.preventDefault();
        store.setTab(nextTab);
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
    };
  }, [store]);

  const handleTablistKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const currentIndex = TAB_IDS.indexOf(tab);
    if (currentIndex < 0) return;
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    const nextTab = TAB_IDS[nextIndex];
    if (nextTab === undefined) return;
    event.preventDefault();
    store.setTab(nextTab);
    tabButtonRefs.current.get(nextTab)?.focus();
  };

  const badgeFor = (id: TabId): number => {
    if (id === 'daily') return dailyBadge;
    if (id === 'crew') return crewBadge;
    return 0;
  };

  return (
    <div
      data-testid="app-shell"
      className={`relative min-h-[100dvh] bg-transparent text-ink ${reduceMotion ? 'reduce-motion' : ''}`}
    >
      <CityBackdrop mode={sprint !== null ? 'sprint' : 'main'} />

      {storageBanner === 'storage-unavailable' ? (
        <div
          role="alert"
          className="storage-banner sticky top-0 z-[80] border-b-[3px] border-ink bg-brick px-3 py-2 text-center font-bold text-paper"
        >
          Storage unavailable — progress won’t be saved this session
        </div>
      ) : storageBanner === 'corrupt-reset' ? (
        <div
          role="status"
          className="storage-banner sticky top-0 z-[80] border-b-[3px] border-ink bg-gold px-3 py-2 text-center font-bold text-ink"
        >
          Save was damaged — started fresh
        </div>
      ) : null}

      {sprint !== null ? (
        <>
          <header className="relative z-10 flex items-center px-3 py-2 sm:px-4">
            <h1 className="m-0 text-lg font-extrabold">Market Hustle</h1>
          </header>
          <SprintMode />
        </>
      ) : (
        <>
          <Hud />
          <div
            data-testid="app-grid"
            className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 pb-24 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:items-start lg:pb-6"
          >
            <div className="flex flex-col gap-3 lg:sticky lg:top-3">
              <TapControls />
              <RelocationBar />
            </div>
            <main aria-label="Game console" className="min-w-0">
              <div
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
                className="px-1"
              >
                {tab === 'upgrades' ? (
                  <UpgradesTab />
                ) : tab === 'daily' ? (
                  <DailyTab />
                ) : tab === 'sprint' ? (
                  <SprintTab />
                ) : tab === 'crew' ? (
                  <CrewTab />
                ) : (
                  <MoreTab />
                )}
              </div>
            </main>
          </div>

          <nav
            role="tablist"
            aria-label="Game sections"
            className="tabbar fixed inset-x-0 bottom-0 z-10 flex border-t-[3px] border-ink bg-paper lg:sticky lg:bottom-auto lg:z-20"
            onKeyDown={handleTablistKeyDown}
          >
            {TAB_IDS.map((id) => {
              const badge = badgeFor(id);
              const selected = tab === id;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabButtonRefs.current.set(id, el);
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${id}`}
                  aria-selected={selected}
                  aria-controls={selected ? `panel-${id}` : undefined}
                  tabIndex={selected ? 0 : -1}
                  className={`relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-bold sm:text-sm ${
                    selected ? 'bg-gold' : 'bg-paper'
                  }`}
                  onClick={() => {
                    store.setTab(id);
                  }}
                >
                  <TabIcon tab={id} />
                  <span>{TAB_LABELS[id]}</span>
                  {badge > 0 ? (
                    <span
                      aria-label={`${String(badge)} claimable`}
                      className="num absolute right-1 top-1 flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-brick px-1 text-[11px] font-extrabold text-paper"
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </>
      )}

      <div data-testid="modal-host">
        {modal?.kind === 'onboarding' ? <Onboarding replay={modal.replay} /> : null}
        {modal?.kind === 'relocation' ? <RelocationModal /> : null}
        {modal?.kind === 'new-game' ? <NewGameModal /> : null}
        {modal?.kind === 'offline' ? <OfflineModal haul={modal.haul} /> : null}
        <AdOverlay provider={adProvider} />
      </div>

      <ToastViewport />
    </div>
  );
}
