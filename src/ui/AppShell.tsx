/**
 * App shell: HUD + stage/tap/relocation column, tabbed console, persistent
 * storage banner, modal host, toasts, and the single global key handler.
 *
 * Task 17 scope: Upgrades is real; Daily/Sprint/Crew/More are labeled
 * placeholders replaced by Tasks 18/19. A Sprint run replaces the whole
 * console with the full-width Sprint placeholder.
 */

import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { AdPresentingProvider } from '../ads/RewardAdProvider';
import { claimableAchievementIds } from '../game/achievements';
import { STAFF_SET_DEFS } from '../game/config';
import { goalStatus } from '../game/daily';
import { staffSetStatus } from '../game/staff';
import type { SaveV1, TabId } from '../game/types';
import { useGameSelector, useGameStore } from '../store/useGame';
import { CityStageView } from './CityStageView';
import { Hud } from './Hud';
import { Modal } from './Modal';
import { Onboarding } from './Onboarding';
import { RelocationBar } from './RelocationBar';
import { TapControls } from './TapControls';
import { ToastViewport } from './ToastViewport';
import { AdOverlay } from './modals/AdOverlay';
import { NewGameModal } from './modals/NewGameModal';
import { OfflineModal } from './modals/OfflineModal';
import { RelocationModal } from './modals/RelocationModal';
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

function dailyClaimableCount(save: SaveV1): number {
  let count = 0;
  for (const goal of save.daily.goals) {
    try {
      if (goalStatus(save, goal.templateId).claimable) count += 1;
    } catch {
      // Unknown template ids in a hand-edited save simply do not badge.
    }
  }
  return count;
}

function crewClaimableCount(save: SaveV1): number {
  let count = claimableAchievementIds(save).length;
  for (const set of STAFF_SET_DEFS) {
    if (staffSetStatus(save, set.id).canClaim) count += 1;
  }
  return count;
}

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

function PauseModal() {
  const store = useGameStore();
  return (
    <Modal
      titleId="pause-heading"
      dismissible
      closeLabel="Close dialog"
      onClose={() => {
        store.sprintResume();
      }}
      footer={
        <>
          <button
            type="button"
            className="btn btn-gold"
            data-autofocus
            onClick={() => {
              store.sprintResume();
            }}
          >
            Resume
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              store.sprintRestart();
            }}
          >
            Restart
          </button>
          <button
            type="button"
            className="btn btn-brick"
            onClick={() => {
              store.sprintQuit();
            }}
          >
            Quit
          </button>
        </>
      }
    >
      <h2 id="pause-heading" className="m-0 text-xl font-extrabold">
        Paused
      </h2>
      <p className="mt-2 text-sm">The Sprint clock is stopped.</p>
    </Modal>
  );
}

export function AppShell({ adProvider = null }: AppShellProps) {
  const store = useGameStore();
  const tab = useGameSelector((snapshot) => snapshot.runtime.tab);
  const modal = useGameSelector((snapshot) => snapshot.runtime.modal);
  const sprint = useGameSelector((snapshot) => snapshot.runtime.sprint);
  const storageBanner = useGameSelector((snapshot) => snapshot.runtime.storageBanner);
  const reduceMotion = useGameSelector((snapshot) => snapshot.save.settings.reduceMotion);
  const dailyBadge = useGameSelector((snapshot) => dailyClaimableCount(snapshot.save));
  const crewBadge = useGameSelector((snapshot) => crewClaimableCount(snapshot.save));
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
        } else {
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
        if (runtime.modal !== null || runtime.sprint !== null) return;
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
      className={`min-h-[100dvh] bg-paper text-ink ${reduceMotion ? 'reduce-motion' : ''}`}
    >
      {storageBanner === 'storage-unavailable' ? (
        <div
          role="alert"
          className="storage-banner fixed inset-x-0 top-0 z-[80] border-b-[3px] border-ink bg-brick px-3 py-2 text-center font-bold text-paper"
        >
          Storage unavailable — progress won’t be saved this session
        </div>
      ) : storageBanner === 'corrupt-reset' ? (
        <div
          role="status"
          className="storage-banner fixed inset-x-0 top-0 z-[80] border-b-[3px] border-ink bg-gold px-3 py-2 text-center font-bold text-ink"
        >
          Save was damaged — started fresh
        </div>
      ) : null}

      {sprint !== null ? (
        <section aria-label="Hustle Sprint" className="px-3 py-3 sm:px-4">
          <h1 className="text-xl font-extrabold">Hustle Sprint</h1>
          <CityStageView mode="sprint" />
        </section>
      ) : (
        <>
          <Hud />
          <div
            data-testid="app-grid"
            className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 pb-24 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:items-start lg:pb-6"
          >
            <div className="flex flex-col gap-3 lg:sticky lg:top-3">
              <CityStageView />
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
                  <section aria-label="Daily">Daily — coming next</section>
                ) : tab === 'sprint' ? (
                  <section aria-label="Sprint">Sprint — coming next</section>
                ) : tab === 'crew' ? (
                  <section aria-label="Crew">Crew — coming next</section>
                ) : (
                  <section aria-label="More">More — coming next</section>
                )}
              </div>
            </main>
          </div>

          <nav
            role="tablist"
            aria-label="Game sections"
            className="tabbar fixed inset-x-0 bottom-0 z-[70] flex border-t-[3px] border-ink bg-paper lg:sticky lg:bottom-auto"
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
                  aria-controls={`panel-${id}`}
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
        {modal?.kind === 'pause' ? <PauseModal /> : null}
        <AdOverlay provider={adProvider} />
      </div>

      <ToastViewport />
    </div>
  );
}
