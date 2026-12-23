/**
 * Atlas-backed icon with a decorative SVG fallback.
 *
 * Loads the common atlas by default (unless one is passed in), draws the named
 * sprite on a pixelated canvas and falls back to the provided inline SVG while
 * loading, on error, or when the sprite is missing. Pass `label` whenever the
 * icon is the only content of a button.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { loadAtlas, type Atlas } from '../art/atlas';
import { drawSprite } from '../art/cityStage';

export interface AtlasIconProps {
  name: string;
  fallback: ReactNode;
  label?: string;
  size?: number;
  atlas?: Atlas | null;
}

export function AtlasIcon({ name, fallback, label, size, atlas: provided }: AtlasIconProps) {
  const [loaded, setLoaded] = useState<Atlas | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atlas = provided ?? loaded;
  const sprite = atlas?.sprites[name];

  useEffect(() => {
    if (provided) return;
    let active = true;
    loadAtlas('common').then(
      (next) => {
        if (active) setLoaded(next);
      },
      () => {
        // Keep the fallback.
      },
    );
    return () => {
      active = false;
    };
  }, [provided]);

  useEffect(() => {
    if (!atlas || !sprite) return;
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;
    drawSprite(context, atlas, name, 0, 0);
  }, [atlas, sprite, name]);

  if (!atlas || !sprite) {
    return (
      <span
        className="inline-flex"
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        {fallback}
      </span>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={sprite.w}
      height={sprite.h}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size ?? sprite.w, height: size ?? sprite.h, imageRendering: 'pixelated' }}
    />
  );
}
