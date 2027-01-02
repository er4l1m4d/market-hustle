/** Spotlight coach marks that walk a new player through Home and each page. */
import { useEffect, useState } from 'react';
import { bulkCost } from '../game/economy';
import { formatCompact } from '../game/format';
import type { TabId } from '../game/types';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Button } from './kit';
import { TOUR_START, TOUR_TIPS, type TourTip } from './tourTips';

interface TourStep {
  tip: TourTip;
  tab: TabId;
  selector: string;
  title: string;
  text: string;
}

const STEPS: readonly TourStep[] = [
  {
    tip: 'tour-tap',
    tab: 'home',
    selector: '[data-tour="tap"]',
    title: 'Tap the city',
    text: 'Tap the market to make a sale and earn your first coins.',
  },
  {
    tip: 'tour-shelf',
    tab: 'home',
    selector: '[data-tour="shelf"]',
    title: 'Buy upgrades',
    text: 'Spend coins on a business. Each level earns more, even while you are away.',
  },
  {
    tip: 'tour-boost',
    tab: 'home',
    selector: '[data-tour="boost"]',
    title: 'Double your income',
    text: 'Watch a short test ad to multiply your earnings for 15 minutes.',
  },
  {
    tip: 'tour-move',
    tab: 'home',
    selector: '[data-tour="move"]',
    title: 'Move to a bigger city',
    text: 'Fill the bar to relocate, then earn even faster in the next city.',
  },
  {
    tip: 'tour-nav',
    tab: 'home',
    selector: '[data-tour="nav"]',
    title: 'Explore',
    text: 'Shop, Sprint, Tasks and Crew live in the bottom bar.',
  },
  {
    tip: 'tour-shop',
    tab: 'upgrades',
    selector: '[data-tour="shop"]',
    title: 'Upgrades',
    text: 'Buy levels for a business here. Every level earns more coins per second.',
  },
  {
    tip: 'tour-sprint',
    tab: 'sprint',
    selector: '[data-tour="sprint"]',
    title: 'Hustle Sprint',
    text: 'A fast 60-second challenge. Sprint coins are temporary and never touch your main wallet.',
  },
  {
    tip: 'tour-tasks',
    tab: 'daily',
    selector: '[data-tour="tasks"]',
    title: 'Tasks',
    text: 'Claim your daily streak, daily goals and season rewards here.',
  },
  {
    tip: 'tour-crew',
    tab: 'crew',
    selector: '[data-tour="crew"]',
    title: 'Crew',
    text: 'Hire staff as you play — each one adds a permanent bonus.',
  },
  {
    tip: 'tour-more',
    tab: 'more',
    selector: '[data-tour="more"]',
    title: 'Menu',
    text: 'Story, rankings, seasons, settings and preview tools live here.',
  },
];

interface TourLayout {
  box: { left: number; top: number; width: number; height: number };
  tip: { left: number; top: number; width: number };
}

export function Tour() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const tab = useGameSelector((s) => s.runtime.tab);
  const moreView = useGameSelector((s) => s.runtime.moreView);
  const modal = useGameSelector((s) => s.runtime.modal);
  const adActive = useGameSelector((s) => s.runtime.adSession !== null);
  const inSprint = useGameSelector((s) => s.runtime.sprint !== null);
  const tipsSeen = save.onboarding.tipsSeen;
  const started = tipsSeen.includes(TOUR_START);
  const homeTourReady = tab === 'home' ? started : true;
  const page = tab === 'more' && moreView !== 'hub' ? null : tab;
  const pageSteps = STEPS.filter((candidate) => candidate.tab === page);
  const step =
    save.onboarding.completed && homeTourReady && page !== null
      ? pageSteps.find((candidate) => !tipsSeen.includes(candidate.tip))
      : undefined;
  const active = step !== undefined && modal === null && !adActive && !inSprint;
  const firstCost = bulkCost(save, 0, 1);
  const enoughForFirst = save.economy.coins >= firstCost;
  const [layout, setLayout] = useState<TourLayout | null>(null);

  useEffect(() => {
    if (!active) return;
    const measure = (): void => {
      const frame = document.querySelector('.app-frame');
      const target = document.querySelector(step.selector);
      if (!frame || !target) {
        setLayout(null);
        return;
      }
      const f = frame.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const pad = 6;
      const box = {
        left: t.left - f.left - pad,
        top: t.top - f.top - pad,
        width: t.width + pad * 2,
        height: t.height + pad * 2,
      };
      const tipWidth = Math.min(280, f.width - 24);
      const tipHeight = 176;
      const centre = box.left + box.width / 2;
      const tipLeft = Math.max(12, Math.min(f.width - tipWidth - 12, centre - tipWidth / 2));
      const below = box.top + box.height + 10;
      let tipTop = below + tipHeight <= f.height - 8 ? below : box.top - tipHeight - 10;
      tipTop = Math.max(8, Math.min(f.height - tipHeight - 8, tipTop));
      setLayout({ box, tip: { left: tipLeft, top: tipTop, width: tipWidth } });
    };
    window.addEventListener('resize', measure);
    const raf = window.requestAnimationFrame(measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.cancelAnimationFrame(raf);
    };
  }, [active, step]);

  useEffect(() => {
    if (active && step.tip === 'tour-tap' && enoughForFirst) store.markTipSeen('tour-tap');
  }, [active, step, enoughForFirst, store]);

  if (!active || layout === null) return null;

  const index = pageSteps.indexOf(step);
  const isLast = index === pageSteps.length - 1;
  const isTapStep = step.tip === 'tour-tap';
  const needsTaps = isTapStep && !enoughForFirst;
  return (
    <div className="pointer-events-none absolute inset-0 z-[80]" aria-live="polite">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded-[16px] ring-4 ring-gold transition-all"
        style={{
          left: layout.box.left,
          top: layout.box.top,
          width: layout.box.width,
          height: layout.box.height,
          boxShadow: '0 0 0 9999px rgba(28, 16, 10, 0.7)',
        }}
      />
      <div
        role="group"
        aria-label={`Tour step ${String(index + 1)} of ${String(pageSteps.length)}`}
        className="pointer-events-auto absolute rounded-2xl border-[3px] border-ink bg-cream p-3 text-ink shadow-[0_5px_0_#00000066]"
        style={{ left: layout.tip.left, top: layout.tip.top, width: layout.tip.width }}
      >
        <p className="title m-0 text-lg leading-tight">{step.title}</p>
        <p className="m-0 mt-1 text-[13px] font-bold leading-snug text-[#5c4636]">
          {isTapStep
            ? `Tap the market until you have ${formatCompact(firstCost)} coins for your first business.`
            : step.text}
        </p>
        {isTapStep ? (
          <p className="m-0 mt-1 text-[12px] font-black text-[#7a5a3a]">
            {formatCompact(Math.floor(save.economy.coins))} / {formatCompact(firstCost)} coins
          </p>
        ) : null}
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            className="px-1 py-1 text-xs font-bold text-[#7a5a3a] underline"
            onClick={() => {
              for (const tip of TOUR_TIPS) store.markTipSeen(tip);
            }}
          >
            Skip tour
          </button>
          <Button
            tone="gold"
            className="!min-h-9 !px-4 !text-sm"
            disabled={needsTaps}
            onClick={() => {
              store.markTipSeen(step.tip);
            }}
          >
            {needsTaps ? 'Keep tapping' : isLast ? 'Done' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  );
}
