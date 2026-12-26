/**
 * Pixel-perfect canvas surface that fills its nearest positioned ancestor.
 *
 * The canvas backing store follows the element's CSS box at device pixel
 * ratio, the context transform is set to dpr and smoothing is disabled before
 * each draw. Missing 2D contexts are ignored (nothing is drawn).
 */

import { useCallback, useEffect, useRef, type ReactElement } from 'react';

export interface SpriteSurfaceProps {
  draw: (ctx: CanvasRenderingContext2D, size: { width: number; height: number }) => void;
  className?: string;
}

/** Integer pixel scale for a box width: 3x at 300px and up, 2x below. */
// eslint-disable-next-line react-refresh/only-export-components -- pure sizing helper shared with the sprite controls.
export function pixelScaleFor(width: number): 2 | 3 {
  return width >= 300 ? 3 : 2;
}

export function SpriteSurface({ draw, className }: SpriteSurfaceProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  const sizeRef = useRef<{ width: number; height: number } | null>(null);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const size = sizeRef.current;
    if (!canvas || !size) return;
    if (size.width <= 0 || size.height <= 0) return;

    const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    const backingWidth = Math.round(size.width * dpr);
    const backingHeight = Math.round(size.height * dpr);
    if (backingWidth <= 0 || backingHeight <= 0) return;

    if (canvas.width !== backingWidth) canvas.width = backingWidth;
    if (canvas.height !== backingHeight) canvas.height = backingHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size.width, size.height);
    drawRef.current(ctx, { width: size.width, height: size.height });
  }, []);

  const applySize = useCallback(
    (width: number, height: number) => {
      if (!Number.isFinite(width) || !Number.isFinite(height)) return;
      const next = { width: Math.max(0, width), height: Math.max(0, height) };
      const previous = sizeRef.current;
      if (previous && previous.width === next.width && previous.height === next.height) return;
      sizeRef.current = next;
      paint();
    },
    [paint],
  );

  useEffect(() => {
    drawRef.current = draw;
    paint();
  }, [draw, paint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const measure = (): void => {
      applySize(canvas.clientWidth, canvas.clientHeight);
    };
    measure();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) {
          measure();
          return;
        }
        applySize(entry.contentRect.width, entry.contentRect.height);
      });
      observer.observe(canvas);
    }

    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [applySize]);

  const classes = className
    ? `pointer-events-none absolute inset-0 h-full w-full ${className}`
    : 'pointer-events-none absolute inset-0 h-full w-full';

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={classes}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
