/**
 * Settings switches (Sound effects / Music / Reduce motion).
 *
 * Each row is a `SpriteToggle` switch whose state comes straight from the
 * save; toggling calls `updateSettings`, which the store persists
 * immediately. Works standalone and embedded in the Settings sub-screen.
 */

import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteToggle } from '../kit/SpriteToggle';

export interface SettingsPanelProps {
  className?: string | undefined;
}

interface SettingRow {
  key: 'sfx' | 'music' | 'reduceMotion';
  label: string;
  hint?: string;
}

const ROWS: readonly SettingRow[] = [
  { key: 'sfx', label: 'Sound effects' },
  { key: 'music', label: 'Music' },
  {
    key: 'reduceMotion',
    label: 'Reduce motion',
    hint: 'Calms stage animation and screen effects.',
  },
];

export function SettingsPanel({ className }: SettingsPanelProps) {
  const store = useGameStore();
  const settings = useGameSelector((snapshot) => snapshot.save.settings);

  return (
    <div className={`flex flex-col gap-1 ${className ?? ''}`}>
      {ROWS.map((row) => {
        const checked = settings[row.key];
        return (
          <div key={row.key} className="flex flex-col">
            <SpriteToggle
              label={row.label}
              checked={checked}
              onChange={(next) => {
                if (row.key === 'sfx') store.updateSettings({ sfx: next });
                else if (row.key === 'music') store.updateSettings({ music: next });
                else store.updateSettings({ reduceMotion: next });
              }}
            />
            {row.hint !== undefined ? (
              <p className="m-0 px-1 pb-1 text-xs font-semibold">{row.hint}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
