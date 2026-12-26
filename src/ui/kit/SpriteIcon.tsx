/**
 * One pixel-art sprite from an atlas, rendered at an integer 1x/2x/3x scale.
 * Decorative only: the wrapper is aria-hidden and the canvas exposes no role.
 */

import { useEffect, useRef, type ReactElement } from 'react';
import { drawSprite } from '../../art/cityStage';
import { useAtlas, type AtlasName } from './atlas';

export interface SpriteIconProps {
  name: string;
  atlas?: AtlasName;
  scale?: 1 | 2 | 3;
  frame?: number;
  className?: string;
}

export function SpriteIcon({
  name,
  atlas = 'common',
  scale = 2,
  frame = 0,
  className,
}: SpriteIconProps): ReactElement {
  const loaded = useAtlas(atlas);
  const sprite = loaded?.sprites[name];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!loaded || !sprite) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sprite.w, sprite.h);
    drawSprite(ctx, loaded, name, 0, 0, { frame });
  }, [loaded, sprite, name, scale, frame]);

  if (!loaded || !sprite) {
    return <span aria-hidden="true" className={className} />;
  }

  const width = sprite.w * scale;
  const height = sprite.h * scale;
  const wrapperClass = className
    ? `inline-flex shrink-0 items-center justify-center ${className}`
    : 'inline-flex shrink-0 items-center justify-center';

  return (
    <span aria-hidden="true" className={wrapperClass}>
      <canvas
        ref={canvasRef}
        data-sprite={name}
        data-atlas={atlas}
        width={width}
        height={height}
        style={{ width, height, imageRendering: 'pixelated' }}
        className="pointer-events-none block"
      />
    </span>
  );
}
