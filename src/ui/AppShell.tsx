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
import { PixelText } from './PixelText';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpritePanel } from './kit/SpritePanel';
import { SpriteTabs, type SpriteTabItem } from './kit/SpriteTabs';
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

const TAB_ICONS: Record<TabId, { on: string; off: string }> = {
  upgrades: { on: 'tab_business', off: 'tab_business_off' },
  daily: { on: 'tab_goals', off: 'tab_goals_off' },
  sprint: { on: 'tab_ranks', off: 'tab_ranks_off' },
  crew: { on: 'tab_staff', off: 'tab_staff_off' },
  more: { on: 'tab_wallet', off: 'tab_wallet_off' },
};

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

  const tabItems: SpriteTabItem<TabId>[] = TAB_IDS.map((id) => {
    const label = TAB_LABELS[id];
    const badge = badgeFor(id);
    return {
      id,
      label: <PixelText text={label.toUpperCase()} size={1} color="cream" label={label} />,
      iconOn: TAB_ICONS[id].on,
      iconOff: TAB_ICONS[id].off,
      ...(badge > 0 ? { badge } : {}),
    };
  });

  return (
    <div
      data-testid="app-shell"
      className={`relative min-h-[100dvh] bg-transparent text-ink ${reduceMotion ? 'reduce-motion' : ''}`}
    >
      <CityBackdrop mode={sprint !== null ? 'sprint' : 'main'} />

      {storageBanner === 'storage-unavailable' ? (
        <div role="alert" className="storage-banner sticky top-0 z-[80] px-2 py-2">
          <SpritePanel padded={false} className="mx-auto max-w-3xl px-3 py-2">
            <div className="flex flex-wrap items-center justify-center gap-2 text-center font-bold">
              <SpriteIcon name="toast_warn" scale={2} />
              <span>Storage unavailable — progress won’t be saved this session</span>
            </div>
          </SpritePanel>
        </div>
      ) : storageBanner === 'corrupt-reset' ? (
        <div role="status" className="storage-banner sticky top-0 z-[80] px-2 py-2">
          <SpritePanel padded={false} className="mx-auto max-w-3xl px-3 py-2">
            <div className="flex flex-wrap items-center justify-center gap-2 text-center font-bold">
              <SpriteIcon name="toast_warn" scale={2} />
              <span>Save was damaged — started fresh</span>
            </div>
          </SpritePanel>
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
            className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 pb-36 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:items-start lg:pb-6"
          >
            {/* Mobile-first order: the console comes first and the action column
                (boost, relocation) sits below it; on desktop the action column
                returns to the left and sticks while the console scrolls. */}
            <div className="order-2 flex flex-col gap-3 lg:order-1 lg:sticky lg:top-3">
              <TapControls />
              <RelocationBar />
            </div>
            <main aria-label="Game console" className="order-1 min-w-0 lg:order-2">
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

          <SpriteTabs
            items={tabItems}
            value={tab}
            onChange={(id) => {
              store.setTab(id);
            }}
            ariaLabel="Game sections"
            className="tabbar fixed inset-x-0 bottom-0 z-10 flex bg-transparent lg:sticky lg:bottom-auto lg:z-20"
            idPrefix="tab"
            panelId={(id) => `panel-${id}`}
            tabRef={(id, el) => {
              tabButtonRefs.current.set(id, el);
            }}
            onKeyDown={handleTablistKeyDown}
          />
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
