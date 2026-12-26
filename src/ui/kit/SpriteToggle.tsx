/**
 * Full-row settings switch: a native <button role="switch"> with the visible
 * label on the left and the `toggle_on` / `toggle_off` sprite on the right.
 */

import type { ReactElement } from 'react';
import { SpriteIcon } from './SpriteIcon';

export interface SpriteToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  className?: string;
}

export function SpriteToggle({
  checked,
  onChange,
  label,
  className,
}: SpriteToggleProps): ReactElement {
  const classes =
    `sprite-toggle relative isolate flex min-h-[44px] w-full items-center justify-between gap-3 px-1 py-2 text-left font-bold ${className ?? ''}`.trim();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={classes}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <span className="relative z-10 min-w-0">{label}</span>
      <span className="relative z-10 inline-flex shrink-0 items-center">
        <SpriteIcon name={checked ? 'toggle_on' : 'toggle_off'} scale={2} />
      </span>
    </button>
  );
}
