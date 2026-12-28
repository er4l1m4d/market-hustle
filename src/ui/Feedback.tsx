/**
 * Global "juice": floating reward text and coin sparks where the player last
 * pressed. Listens to real game events; never changes game state.
 * (Coin taps have their own floats inside TapStage.)
 */
import { useEffect, useRef, useState } from 'react';
import { formatCompact } from '../game/format';
import { useGameEvents } from '../store/useGame';
import { Sprite } from './art';
import { useStill } from './motion';

interface Burst {
  id: number;
  x: number;
  y: number;
  text: string;
  icon: 'coin' | 'rp';
}

const SPARKS = [
  [-44, -30], [-18, -52], [20, -50], [46, -26], [-34, 18], [36, 20],
] as const;

export function Feedback() {
  const still = useStill();
  const [bursts, setBursts] = useState<Burst[]>([]);
  const layer = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    const remember = (x: number, y: number) => {
      const box = layer.current?.getBoundingClientRect();
      if (box) last.current = { x: x - box.left, y: y - box.top };
    };
    const onPointer = (e: PointerEvent) => { remember(e.clientX, e.clientY); };
    const onKey = (e: KeyboardEvent) => {
      const rect = e.target instanceof Element ? e.target.getBoundingClientRect() : null;
      if (rect) remember(rect.left + rect.width / 2, rect.top + rect.height / 2);
    };
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  useGameEvents((event) => {
    if (still) return;
    let burst: { text: string; icon: Burst['icon'] } | null = null;
    switch (event.type) {
      case 'purchase':
        burst = { text: `+${String(event.levels)} Lv`, icon: 'coin' };
        break;
      case 'offlineCollected':
        burst = { text: `+${formatCompact(event.amount)}`, icon: 'coin' };
        break;
      case 'rpClaimed':
        burst = { text: `+${String(event.amount)} RP`, icon: 'rp' };
        break;
      default:
        return;
    }
    const at = last.current;
    if (!at) return;
    const id = nextId.current++;
    const next = { id, x: at.x, y: at.y, ...burst };
    setBursts((list) => [...list.slice(-5), next]);
  });

  return (
    <div ref={layer} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[70] overflow-hidden">
      {bursts.map((b) => (
        <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
          {SPARKS.map(([dx, dy]) => (
            <span
              key={`${String(dx)}:${String(dy)}`}
              className="spark absolute"
              style={{ '--dx': `${String(dx)}px`, '--dy': `${String(dy)}px` } as React.CSSProperties}
            >
              <Sprite name={b.icon} scale={1} />
            </span>
          ))}
          <span
            className="float-up title absolute flex items-center gap-1 whitespace-nowrap text-2xl text-gold [text-shadow:0_2px_0_#241a3a,2px_0_0_#241a3a,-2px_0_0_#241a3a,0_-2px_0_#241a3a]"
            onAnimationEnd={() => { setBursts((list) => list.filter((i) => i.id !== b.id)); }}
          >
            <Sprite name={b.icon} scale={1} />
            {b.text}
          </span>
        </div>
      ))}
    </div>
  );
}
