/** Signboard HUD over the city: balance, city name and the two shortcuts. */
import { useLayoutEffect, useRef } from 'react';
import { formatCompact, formatFull } from '../game/format';
import { rpBalance } from '../game/rp';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { haptic } from './haptics';
import { MenuIcon } from './icons';
import { Gems } from './kit';
import { PixelText } from './PixelText';

export function Hud({
  cityName,
  cityNumber,
  coins,
  income,
  gain,
  onMeasure,
}: {
  cityName: string;
  cityNumber: number;
  coins: number;
  income: number;
  gain: number;
  /** Called with the header's rendered height so the stage can stay clear of it. */
  onMeasure?: (height: number) => void;
}) {
  const store = useGameStore();
  const rp = useGameSelector((s) => rpBalance(s.save));
  const header = useRef<HTMLElement | null>(null);
  const coinText = formatCompact(Math.floor(coins));
  // Long balances (1.23Qa, 9.99e35) step down a size so they still fit the sign.
  const coinSize = coinText.length <= 6 ? 4 : coinText.length <= 8 ? 3 : 2;

  useLayoutEffect(() => {
    const el = header.current;
    if (!el || !onMeasure) return;
    const report = () => {
      const height = el.getBoundingClientRect().height || el.offsetHeight;
      if (height > 0) onMeasure(height);
    };
    report();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => { observer.disconnect(); };
  }, [onMeasure]);

  const open = (view?: 'rankings') => {
    haptic('select');
    store.setTab('more');
    if (view) store.openMoreView(view);
  };

  return (
    <header ref={header} className="pointer-events-none absolute inset-x-0 top-0 z-10 px-2.5 pt-[calc(8px+var(--safe-top))]">
      <div className="flex items-start gap-2">
        <button type="button" aria-label="Leaderboards" onClick={() => { open('rankings'); }} className="round-btn pointer-events-auto">
          <Sprite name="trophy" scale={1} />
        </button>
        <div className="sign min-w-0 flex-1 px-2 pb-1.5 pt-1 text-center">
          <div className="title flex items-center justify-center gap-2 leading-tight tabular-nums">
            <Sprite name="coin" scale={2} />
            <PixelText text={coinText} size={coinSize} color="cream" label={`${formatFull(coins)} coins`} />
          </div>
          <p className="m-0 truncate text-[11px] font-black text-[#ffe2a8]">
            +{formatCompact(income)} a second · +{formatCompact(gain)} a tap
          </p>
        </div>
        <button type="button" aria-label="Menu" onClick={() => { open(); }} className="round-btn pointer-events-auto">
          <MenuIcon />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Gems amount={rp} className="plaque title w-[74px] justify-center text-sm" />
        <h1 className="plaque title m-0 min-w-0 truncate px-3 text-sm">
          <PixelText text={cityName} size={cityName.length > 11 ? 1 : 1.5} color="ink" label={cityName} />
        </h1>
        <span className="plaque title w-[74px] justify-center text-sm">City {cityNumber}</span>
      </div>
    </header>
  );
}
