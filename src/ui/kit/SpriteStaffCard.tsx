/**
 * Composited staff card sprite: rarity frame, staff portrait and perk badge
 * drawn on one decorative canvas at integer 2x/3x scale.
 */

import { useEffect, useRef, type ReactElement } from 'react';
import { useAtlas } from './atlas';
import { drawScaledSprite } from './draw';

// eslint-disable-next-line react-refresh/only-export-components -- layout spec shared with tests and callers.
export const STAFF_CARD_SPEC = { width: 24, height: 32, staff: [4, 3], perk: [14, 22] } as const;

export interface SpriteStaffCardProps {
  staffId: string;
  rarity: 'common' | 'rare' | 'epic';
  perk: string;
  scale?: 2 | 3;
  className?: string;
}

export function SpriteStaffCard({
  staffId,
  rarity,
  perk,
  scale = 2,
  className,
}: SpriteStaffCardProps): ReactElement {
  const atlas = useAtlas('common');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frame = `staff_frame_${rarity}`;
  const staff = `staff_${staffId}`;
  const perkSprite = `perk_${perk}`;
  const sprites = `${frame} ${staff} ${perkSprite}`;
  const width = STAFF_CARD_SPEC.width * scale;
  const height = STAFF_CARD_SPEC.height * scale;

  useEffect(() => {
    if (!atlas) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    drawScaledSprite(ctx, atlas, frame, 0, 0, scale);
    drawScaledSprite(
      ctx,
      atlas,
      staff,
      STAFF_CARD_SPEC.staff[0] * scale,
      STAFF_CARD_SPEC.staff[1] * scale,
      scale,
    );
    drawScaledSprite(
      ctx,
      atlas,
      perkSprite,
      STAFF_CARD_SPEC.perk[0] * scale,
      STAFF_CARD_SPEC.perk[1] * scale,
      scale,
    );
  }, [atlas, frame, staff, perkSprite, scale, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-sprites={sprites}
      width={width}
      height={height}
      className={className !== undefined ? `pointer-events-none ${className}` : 'pointer-events-none'}
      style={{ width, height, imageRendering: 'pixelated' }}
    />
  );
}
