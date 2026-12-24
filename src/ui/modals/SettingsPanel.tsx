/**
 * Settings switches (SFX / Music / Reduce Motion).
 *
 * Each row is a native switch button whose state comes straight from the
 * save; toggling calls `updateSettings`, which the store persists
 * immediately. Works standalone and embedded in the More tab.
 */

import { useGameSelector, useGameStore } from '../../store/useGame';

export interface SettingsPanelProps {
  className?: string | undefined;
}

interface SettingRow {
  key: 'sfx' | 'music' | 'reduceMotion';
  label: string;
  hint?: string | undefined;
}

const ROWS: readonly SettingRow[] = [
  { key: 'sfx', label: 'SFX' },
  { key: 'music', label: 'Music' },
  {
    key: 'reduceMotion',
    label: 'Reduce Motion',
    hint: 'Calms stage animation and screen effects.',
  },
];

export function SettingsPanel({ className }: SettingsPanelProps) {
  const store = useGameStore();
  const settings = useGameSelector((snapshot) => snapshot.save.settings);

  return (
    <div className={`flex flex-col gap-2 ${className ?? ''}`}>
      {ROWS.map((row) => {
        const checked = settings[row.key];
        return (
          <div key={row.key} className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm font-bold">{row.label}</span>
              {row.hint !== undefined ? (
                <span className="block text-xs font-semibold">{row.hint}</span>
              ) : null}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={checked}
              aria-label={row.label}
              className={`btn btn-small min-w-[88px] ${checked ? 'btn-gold' : ''}`}
              onClick={() => {
                if (row.key === 'sfx') store.updateSettings({ sfx: !checked });
                else if (row.key === 'music') store.updateSettings({ music: !checked });
                else store.updateSettings({ reduceMotion: !checked });
              }}
            >
              {checked ? 'On' : 'Off'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
