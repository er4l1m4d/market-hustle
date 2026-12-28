/** Shared game UI primitives. */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { haptic } from './haptics';
import { Sprite } from './art';
import { PixelText } from './PixelText';

export type Tone = 'gold' | 'green' | 'blue' | 'dark' | 'red' | 'ember';

export function Button({
  tone = 'blue',
  className = '',
  onClick,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type="button"
      className={`btn btn-${tone} ${className}`}
      onClick={(event) => {
        haptic('select');
        onClick?.(event);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Bar({
  value,
  max,
  tone = 'gold',
  className = '',
  label,
}: {
  value: number;
  max: number;
  tone?: 'gold' | 'green' | 'blue' | 'ember';
  className?: string;
  label: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`bar ${className}`}
    >
      <div className={`bar-fill bar-${tone}`} style={{ transform: `scaleX(${String(pct / 100)})` }} />
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { id: T; label: ReactNode; badge?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="mx-[3px] flex gap-1 bg-[#0e0a22] p-1 shadow-[0_0_0_2px_#5a4ca6]">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => {
            haptic('select');
            onChange(o.id);
          }}
          className={`press relative min-h-11 flex-1 px-2 font-display text-[15px] ${
            o.id === value ? 'bg-cream text-ink shadow-[inset_0_-4px_0_#d9c79c]' : 'text-lilac'
          }`}
        >
          {o.label}
          {o.badge ? <span className="badge -right-0.5 -top-1">{o.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Coins({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <Sprite name="coin" scale={1} />
      {children}
    </span>
  );
}

export function Gems({ amount, className = '' }: { amount: number | string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <Sprite name="rp" scale={1} />
      {amount}
      <span className="text-[11px] leading-none opacity-80">RP</span>
    </span>
  );
}

export function ScreenTitle({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex min-w-0 flex-1 items-end justify-between gap-3 pb-1 pl-[3px]">
      <div className="min-w-0">
        <h2 className="m-0 leading-none">
          <PixelText text={title} size={3} color="cream" label={title} />
        </h2>
        {sub ? <p className="mt-1 text-[13px] font-bold text-lilac">{sub}</p> : null}
      </div>
      {right}
    </header>
  );
}

/** Bottom sheet dialog, contained inside the phone frame. */
export function Sheet({
  title,
  icon,
  children,
  footer,
  onClose,
}: {
  title: string;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-end bg-[#0b0820]/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet relative max-h-[90%] w-full overflow-y-auto"
      >
        <div className="awning" aria-hidden="true" />
        <div className="sheet-body">
          {onClose ? (
            <button type="button" aria-label="Close" onClick={onClose} className="press absolute right-3 top-7 p-2">
              <Sprite name="btn_close" />
            </button>
          ) : null}
          {icon ? <div className="mb-2 flex justify-center">{icon}</div> : null}
          <h2 className="title mb-3 px-8 text-center text-[26px] leading-tight">{title}</h2>
          <div className="text-center text-[15px] font-bold text-lilac">{children}</div>
          {footer ? <div className="mt-4 flex flex-col gap-3">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-current/15 py-2 text-left last:border-0">
      <span className="text-sm font-bold text-lilac">{label}</span>
      <span className="font-display text-base">{value}</span>
    </div>
  );
}
