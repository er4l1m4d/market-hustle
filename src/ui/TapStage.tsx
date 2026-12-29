/** Tappable city scene with floating coin numbers. */
import { useRef, useState, type ReactNode } from 'react';
import { formatCompact, formatFull } from '../game/format';
import { useGameEvents, useGameSelector } from '../store/useGame';
import { Sprite } from './art';
import { haptic } from './haptics';
import { animate } from './motion';
import { Scene } from './Scene';

interface Float {
  id: number;
  x: number;
  y: number;
  text: string;
}

export function TapStage({
  cityIndex,
  levels,
  gain,
  onTap,
  disabled,
  children,
  className = '',
  topInset,
}: {
  cityIndex: number;
  levels: readonly number[];
  gain: number;
  onTap: () => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
  topInset?: number | undefined;
}) {
  const reduceMotion = useGameSelector((s) => s.save.settings.reduceMotion);
  const [floats, setFloats] = useState<Float[]>([]);
  const point = useRef({ x: 50, y: 55 });
  const nextId = useRef(0);
  const sceneRef = useRef<HTMLDivElement>(null);

  useGameEvents((event) => {
    if (event.type !== 'tap') return;
    haptic('tap');
    // A tiny bump of the city so every sale lands.
    if (!reduceMotion) {
      animate(sceneRef.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }], 120);
    }
    const id = nextId.current++;
    const jitter = () => Math.random() * 8 - 4;
    setFloats((list) => [
      ...list.slice(-11),
      { id, x: point.current.x + jitter(), y: point.current.y + jitter(), text: `+${formatCompact(event.gain)}` },
    ]);
  });

  return (
    <div className={`relative min-h-0 overflow-hidden ${className}`}>
      <div ref={sceneRef} className="absolute inset-0">
        <Scene cityIndex={cityIndex} levels={levels} reduceMotion={reduceMotion} topInset={topInset} />
      </div>
      <button
        type="button"
        disabled={disabled}
        aria-label={`Tap to earn ${formatFull(gain)} coins`}
        className="tap-area absolute inset-0 h-full w-full touch-none"
        onPointerDown={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          point.current = {
            x: ((e.clientX - box.left) / box.width) * 100,
            y: ((e.clientY - box.top) / box.height) * 100,
          };
          onTap();
        }}
        onClick={(e) => {
          if (e.detail !== 0) return; // pointer taps already handled
          point.current = { x: 50, y: 55 };
          onTap();
        }}
      />
      {floats.map((f) => (
        <span
          key={f.id}
          className="float-up title absolute flex items-center gap-1 text-2xl text-gold [text-shadow:0_2px_0_#3a2300,0_0_6px_#0008]"
          style={{ left: `${String(f.x)}%`, top: `${String(f.y)}%` }}
          onAnimationEnd={() => { setFloats((list) => list.filter((i) => i.id !== f.id)); }}
        >
          <Sprite name="coin" scale={1} />
          {f.text}
        </span>
      ))}
      {children}
    </div>
  );
}
