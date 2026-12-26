/**
 * Toast frame: `toast_9slice` backing with a tone icon (`toast_ok` for info and
 * success, `toast_warn` for warnings) beside the message content.
 */

import type { ReactElement, ReactNode } from 'react';
import { SpriteIcon } from './SpriteIcon';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';

export interface SpriteToastProps {
  tone: 'info' | 'success' | 'warn';
  children: ReactNode;
  className?: string;
}

export function SpriteToast({ tone, children, className }: SpriteToastProps): ReactElement {
  const atlas = useAtlas('common');
  const classes = `sprite-toast relative isolate overflow-hidden rounded-[4px]${className !== undefined ? ` ${className}` : ''}`;

  return (
    <div className={classes}>
      <SpriteSurface
        draw={(ctx, size) => {
          if (!atlas) return;
          drawNineSlice(
            ctx,
            atlas,
            'toast_9slice',
            { x: 0, y: 0, w: size.width, h: size.height },
            pixelScaleFor(size.width),
          );
        }}
      />
      <div className="relative z-10 flex items-center gap-2 px-3 py-2">
        <SpriteIcon name={tone === 'warn' ? 'toast_warn' : 'toast_ok'} scale={2} />
        {children}
      </div>
    </div>
  );
}
