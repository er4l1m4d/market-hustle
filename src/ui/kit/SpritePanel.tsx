/**
 * Panel container backed by the common atlas `panel_9slice` nine-slice.
 * The canvas layer is decorative and sits behind the content wrapper.
 */

import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';

export interface SpritePanelProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  children: ReactNode;
}

export function SpritePanel({
  padded = true,
  className,
  children,
  ...rest
}: SpritePanelProps): ReactElement {
  const atlas = useAtlas('common');
  const classes =
    `sprite-panel relative isolate isolate-scope ${padded ? 'p-3 sm:p-4 ' : ''}${className ?? ''}`.trim();

  return (
    <div className={classes} {...rest}>
      <SpriteSurface
        draw={(ctx, size) => {
          if (!atlas) return;
          drawNineSlice(
            ctx,
            atlas,
            'panel_9slice',
            { x: 0, y: 0, w: size.width, h: size.height },
            pixelScaleFor(size.width),
          );
        }}
      />
      <div className="relative z-10 min-w-0">{children}</div>
    </div>
  );
}
