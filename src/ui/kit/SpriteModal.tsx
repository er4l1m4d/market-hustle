/**
 * Presentational modal frame: a `modal_9slice` nine-slice surface behind the
 * dialog content. Dialog semantics and focus management come from the caller
 * through forwarded div props.
 */

import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';

export interface SpriteModalProps extends ComponentPropsWithRef<'div'> {
  children: ReactNode;
  /** Classes for the padded content wrapper (default `p-4 sm:p-5`). */
  contentClassName?: string;
}

export function SpriteModal({
  className,
  contentClassName,
  children,
  ref,
  ...rest
}: SpriteModalProps): ReactElement {
  const atlas = useAtlas('common');
  const classes = `sprite-modal relative isolate overflow-hidden rounded-[6px]${className !== undefined ? ` ${className}` : ''}`;

  return (
    <div ref={ref} className={classes} {...rest}>
      <SpriteSurface
        draw={(ctx, size) => {
          if (!atlas) return;
          drawNineSlice(
            ctx,
            atlas,
            'modal_9slice',
            { x: 0, y: 0, w: size.width, h: size.height },
            pixelScaleFor(size.width),
          );
        }}
      />
      <div className={`relative z-10 ${contentClassName ?? 'p-4 sm:p-5'}`}>{children}</div>
    </div>
  );
}
