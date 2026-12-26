/**
 * Tab strip built on real `role="tab"` buttons with sprite nine-slice backing
 * (`tab_bg_on` / `tab_bg_off`) and `tab_*` icon sprites. The strip only renders
 * the controls; roving focus and panel wiring stay with the caller.
 */

import type { KeyboardEventHandler, ReactElement, ReactNode } from 'react';
import { SpriteIcon } from './SpriteIcon';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';

export interface SpriteTabItem<T extends string> {
  id: T;
  label: ReactNode;
  iconOn: string;
  iconOff: string;
  badge?: number;
}

export interface SpriteTabsProps<T extends string> {
  items: readonly SpriteTabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  /** Applied to the `role="tablist"` element. */
  className?: string;
  /** Buttons get id `${idPrefix}-${id}`. */
  idPrefix?: string;
  /** `aria-controls` on the selected tab only. */
  panelId?: (id: T) => string;
  tabRef?: (id: T, el: HTMLButtonElement | null) => void;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  /** Defaults to `${count} claimable`. */
  badgeLabel?: (count: number) => string;
}

function TabSurface({ selected }: { selected: boolean }): ReactElement {
  const atlas = useAtlas('common');
  return (
    <SpriteSurface
      draw={(ctx, size) => {
        if (!atlas) return;
        drawNineSlice(
          ctx,
          atlas,
          selected ? 'tab_bg_on' : 'tab_bg_off',
          { x: 0, y: 0, w: size.width, h: size.height },
          pixelScaleFor(size.width),
        );
      }}
    />
  );
}

export function SpriteTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
  idPrefix,
  panelId,
  tabRef,
  onKeyDown,
  badgeLabel = (count: number): string => `${String(count)} claimable`,
}: SpriteTabsProps<T>): ReactElement {
  const classes = className !== undefined ? `sprite-tabs flex ${className}` : 'sprite-tabs flex';
  return (
    <div role="tablist" aria-label={ariaLabel} className={classes} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const selected = item.id === value;
        const badge = item.badge ?? 0;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRef?.(item.id, el);
            }}
            type="button"
            role="tab"
            id={idPrefix !== undefined ? `${idPrefix}-${item.id}` : undefined}
            aria-selected={selected}
            aria-controls={selected ? panelId?.(item.id) : undefined}
            tabIndex={selected ? 0 : -1}
            className="sprite-tab relative isolate flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 overflow-hidden px-1 py-1.5 text-xs font-bold sm:text-sm"
            onClick={() => {
              onChange(item.id);
            }}
          >
            <TabSurface selected={selected} />
            <span className="relative z-10 flex flex-col items-center gap-0.5">
              <SpriteIcon name={selected ? item.iconOn : item.iconOff} scale={2} />
              <span>{item.label}</span>
            </span>
            {badge > 0 ? (
              <span
                aria-label={badgeLabel(badge)}
                className="num absolute right-1 top-1 z-10 flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-brick px-1 text-[11px] font-extrabold text-paper"
              >
                {badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
