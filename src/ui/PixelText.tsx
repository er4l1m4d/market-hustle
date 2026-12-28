/**
 * Pixel text rendered from the common atlas font.
 *
 * While the atlas loads (or if it fails) the real text is rendered as an
 * accessible span, so content is never hidden from users or screen readers.
 * Never uses network fonts.
 */

import { useEffect, useRef, useState } from 'react';
import { loadAtlas, type Atlas } from '../art/atlas';
import { drawPixelText, type PixelTextColor } from '../art/cityStage';

export interface PixelTextProps {
  text: string;
  size: number;
  color?: PixelTextColor;
  label?: string;
  className?: string;
}

export function PixelText({ text, size, color = 'ink', label, className }: PixelTextProps) {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accessibleName = label ?? text;

  useEffect(() => {
    let active = true;
    loadAtlas('common').then(
      (loaded) => {
        if (active) setAtlas(loaded);
      },
      () => {
        // Keep the text fallback; a later mount may retry.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!atlas) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    // Assigning the width wipes the bitmap, so a rolling counter never smears.
    canvas.width = text.length * 6 * size;
    drawPixelText(context, atlas, text, { size, color });
  }, [atlas, text, size, color]);

  if (!atlas) {
    return (
      <span role="img" aria-label={accessibleName} className={className}>
        {text}
      </span>
    );
  }

  const width = text.length * 6 * size;
  const height = 8 * size;

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={accessibleName}
      className={className}
      width={width}
      height={height}
      style={{ width, height, imageRendering: 'pixelated' }}
    />
  );
}
