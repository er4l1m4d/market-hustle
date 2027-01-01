/** Spotlight coach marks that walk a new player through the core loop on Home. */
import { useEffect, useState } from 'react';
import { useGameEvents, useGameSelector, useGameStore } from '../store/useGame';
import { Button } from './kit';
import { TOUR_START, TOUR_TIPS, type TourTip } from './tourTips';

interface TourStep {
  tip: TourTip;
  selector: string;
  title: string;
  text: string;
}

const STEPS: readonly TourStep[] = [
  {
    tip: 'tour-tap',
    selector: '[data-tour="tap"]',
    title: 'Tap the city',
    text: 'Tap the market to make a sale and earn your first coins.',
  },
  {
    tip: 'tour-shelf',
    selector: '[data-tour="shelf"]',
    title: 'Buy upgrades',
    text: 'Spend coins on a business. Each level earns more, even while you are away.',
  },
  {
    tip: 'tour-boost',
    selector: '[data-tour="boost"]',
    title: 'Double your income',
    text: 'Watch a short test ad to multiply your earnings for 15 minutes.',
  },
  {
    tip: 'tour-move',
    selector: '[data-tour="move"]',
    title: 'Move to a bigger city',
    text: 'Fill the bar to relocate, then earn even faster in the next city.',
  },
  {
    tip: 'tour-nav',
    selector: '[data-tour="nav"]',
    title: 'Explore',
    text: 'Shop, Sprint, Tasks and Crew live in the bottom bar.',
  },
];

interface TourLayout {
  box: { left: number; top: number; width: number; height: number };
  tip: { left: number; top: number; width: number };
}

export function Tour() {
  const store = useGameStore();
  const completed = useGameSelector((s) => s.save.onboarding.completed);
  const tipsSeen = useGameSelector((s) => s.save.onboarding.tipsSeen);
  const tab = useGameSelector((s) => s.runtime.tab);
  const modal = useGameSelector((s) => s.runtime.modal);
  const adActive = useGameSelector((s) => s.runtime.adSession !== null);
  const inSprint = useGameSelector((s) => s.runtime.sprint !== null);
  const started = tipsSeen.includes(TOUR_START);
  const step = started && completed ? STEPS.find((candidate) => !tipsSeen.includes(candidate.tip)) : undefined;
  const active = step !== undefined && tab === 'home' && modal === null && !adActive && !inSprint;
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
      const tipHeight = 152;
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

  useGameEvents((event) => {
    if (!active) return;
    if (event.type === 'tap' && step.tip === 'tour-tap') store.markTipSeen(step.tip);
  });

  if (!active || layout === null) return null;

  const index = STEPS.indexOf(step);
  const isLast = index === STEPS.length - 1;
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
        aria-label={`Tour step ${String(index + 1)} of ${String(STEPS.length)}`}
        className="pointer-events-auto absolute rounded-2xl border-[3px] border-ink bg-cream p-3 text-ink shadow-[0_5px_0_#00000066]"
        style={{ left: layout.tip.left, top: layout.tip.top, width: layout.tip.width }}
      >
        <p className="title m-0 text-lg leading-tight">{step.title}</p>
        <p className="m-0 mt-1 text-[13px] font-bold leading-snug text-[#5c4636]">{step.text}</p>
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
            onClick={() => {
              store.markTipSeen(step.tip);
            }}
          >
            {isLast ? 'Done' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  );
}
