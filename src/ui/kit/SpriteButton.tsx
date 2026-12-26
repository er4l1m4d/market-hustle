/**
 * Pixel-art button: a real native <button> with a nine-slice canvas behind
 * its content. Pressed state follows pointer and Space/Enter keyboard input;
 * disabled/glow/danger states select backing sprites and CSS colours.
 */

import {
  useState,
  type ButtonHTMLAttributes,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';

export interface SpriteButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  glow?: boolean;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
  variant?: 'default' | 'danger';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-2.5 py-1.5 text-sm',
  md: 'px-3.5 py-2 text-base',
  lg: 'px-5 py-2.5 text-lg',
};

export function SpriteButton({
  glow = false,
  size = 'md',
  fullWidth = false,
  className,
  children,
  variant = 'default',
  type = 'button',
  disabled = false,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...rest
}: SpriteButtonProps): ReactElement {
  const atlas = useAtlas('common');
  const [pressed, setPressed] = useState(false);
  const activePressed = pressed && !disabled;

  const spriteName = disabled
    ? 'button_disabled'
    : activePressed
      ? 'button_pressed'
      : glow
        ? 'button_glow'
        : 'button_normal';

  const classes = [
    'sprite-button',
    variant === 'danger' ? 'sprite-button-danger' : '',
    'relative isolate inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden px-3 py-2 font-bold leading-tight',
    SIZE_CLASSES[size],
    fullWidth ? 'w-full' : '',
    className ?? '',
  ]
    .filter((part) => part.length > 0)
    .join(' ');

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    onPointerDown?.(event);
    if (!disabled) setPressed(true);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    onPointerUp?.(event);
    setPressed(false);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    onPointerLeave?.(event);
    setPressed(false);
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    onPointerCancel?.(event);
    setPressed(false);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    onKeyDown?.(event);
    if (!disabled && (event.key === ' ' || event.key === 'Enter')) setPressed(true);
  };

  const handleKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    onKeyUp?.(event);
    if (event.key === ' ' || event.key === 'Enter') setPressed(false);
  };

  const handleBlur = (event: ReactFocusEvent<HTMLButtonElement>): void => {
    onBlur?.(event);
    setPressed(false);
  };

  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      data-variant={variant}
      data-pressed={activePressed ? 'true' : 'false'}
      data-glow={glow ? 'true' : 'false'}
      className={classes}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={handleBlur}
    >
      <SpriteSurface
        draw={(ctx, size) => {
          if (!atlas) return;
          drawNineSlice(
            ctx,
            atlas,
            spriteName,
            { x: 0, y: 0, w: size.width, h: size.height },
            pixelScaleFor(size.width),
          );
        }}
      />
      <span className="relative z-10 inline-flex min-w-0 items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}
