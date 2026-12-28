/** Small motion helpers. Transform/opacity only; all respect reduced motion. */
import { useEffect, useRef, useState } from 'react';
import { useGameSelector } from '../store/useGame';

/** Web Animations call that is a no-op where unsupported (e.g. jsdom). */
export function animate(el: Element | null | undefined, frames: Keyframe[], duration: number): void {
  if (el && 'animate' in el) el.animate(frames, { duration, easing: 'ease-out' });
}

export function useStill(): boolean {
  const setting = useGameSelector((s) => s.save.settings.reduceMotion);
  const system =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return setting || system;
}

/** A counter that rolls towards its target instead of jumping. */
export function useRollingNumber(target: number, durationMs = 350): number {
  const still = useStill();
  const [shown, setShown] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / durationMs));
      current.current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3);
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); };
  }, [target, durationMs, still]);

  return still ? target : shown;
}

/** Squash-and-stretch the referenced element whenever `value` changes. */
export function usePop<T extends HTMLElement>(value: unknown, amount = 0.18) {
  const ref = useRef<T>(null);
  const previous = useRef(value);
  const still = useStill();

  useEffect(() => {
    if (Object.is(previous.current, value)) return;
    previous.current = value;
    if (still) return;
    animate(
      ref.current,
      [[1, 1], [1 + amount, 1 - amount], [1 - amount / 2, 1 + amount / 2], [1, 1]].map(([x, y]) => ({
        transform: `scale(${String(x)}, ${String(y)})`,
      })),
      260,
    );
  }, [value, still, amount]);

  return ref;
}
