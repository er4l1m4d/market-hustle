/**
 * More: lifetime records, onboarding replay, settings and the clearly
 * labeled Preview Tools (sim speed, 8h simulation, new game), plus the
 * Preview RP disclaimer. This tab is main-game only: AppShell never renders
 * it during Sprint and the store guards every action here.
 */

import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import type { SimSpeed } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteButton } from '../kit/SpriteButton';
import { SettingsPanel } from '../modals/SettingsPanel';

const ENV_VERSION: unknown = import.meta.env.VITE_APP_VERSION;
const APP_VERSION =
  typeof ENV_VERSION === 'string' && ENV_VERSION.length > 0 ? ENV_VERSION : 'v0.1.0';

const SIM_SPEEDS: readonly SimSpeed[] = [1, 10, 100];

function RecordRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="m-0">
        <span className="num text-sm font-bold" aria-label={`${label}: ${formatFull(value)}`}>
          {formatCompact(value)}
        </span>
      </dd>
    </div>
  );
}

export function MoreTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const simSpeed = useGameSelector((snapshot) => snapshot.runtime.simSpeed);
  const city = resolveCity(save.economy.relocationCount);
  const { counters } = save.economy;

  return (
    <section aria-label="More" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">More</h2>

      <section aria-label="Records" className="panel min-w-0 p-3 sm:p-4">
        <h3 className="m-0 text-lg font-extrabold">Records</h3>
        <dl className="m-0 mt-3 flex flex-col gap-2">
          <RecordRow label="Lifetime coins" value={save.economy.lifetimeCoinsEarned} />
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm font-semibold">Current city</dt>
            <dd className="m-0">
              <span
                className="text-sm font-bold"
                aria-label={`Current city: ${city.name}`}
              >
                {city.name}
              </span>
            </dd>
          </div>
          <RecordRow label="Relocations" value={save.economy.relocationCount} />
          <RecordRow label="Lifetime taps" value={counters.taps} />
          <RecordRow label="Levels bought" value={counters.levelsBought} />
          <RecordRow label="Ads watched" value={counters.adsWatched} />
          <RecordRow label="Offline hauls" value={counters.offlineHauls} />
          <RecordRow label="Sprint wins" value={save.sprint.wins} />
          <RecordRow label="Sprint stage" value={save.sprint.stage} />
          <RecordRow label="Sprint best score" value={save.sprint.bestScore} />
          <RecordRow label="Sprint winning days" value={save.sprint.winningDays.length} />
        </dl>
      </section>

      <section aria-label="How to Play" className="panel min-w-0 p-3 sm:p-4">
        <h3 className="m-0 text-lg font-extrabold">How to Play</h3>
        <p className="mt-2 text-sm">Replay the short tour of tapping, buying and relocating.</p>
        <SpriteButton
          size="sm"
          className="mt-3"
          onClick={() => {
            store.replayOnboarding();
          }}
        >
          How to Play
        </SpriteButton>
      </section>

      <section aria-label="Settings" className="panel min-w-0 p-3 sm:p-4">
        <h3 className="m-0 text-lg font-extrabold">Settings</h3>
        <SettingsPanel className="mt-3" />
      </section>

      <section aria-label="Preview Tools" className="panel min-w-0 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="m-0 text-lg font-extrabold">Preview Tools</h3>
          <span className="chip">Preview only</span>
        </div>
        <p className="mt-2 text-sm font-semibold">
          Preview tools do not represent real rewards or real ad behavior.
        </p>

        <div className="mt-4">
          <div role="group" aria-label="Sim speed" className="flex flex-wrap gap-2">
            {SIM_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                className={`btn btn-small ${simSpeed === speed ? 'btn-gold' : ''}`}
                aria-pressed={simSpeed === speed}
                onClick={() => {
                  store.setSimSpeed(speed);
                }}
              >
                ×{speed}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm">
            Sim speed affects the main world only — not Sprint, timers, ads, or caps.
          </p>
        </div>

        <div className="mt-4">
          <button
            type="button"
            className="btn"
            onClick={() => {
              store.simulateEightHours();
            }}
          >
            Simulate 8h away
          </button>
          <p className="mt-2 text-sm">
            Opens the offline collect modal with an 8-hour simulated haul.
          </p>
        </div>

        <div className="mt-4">
          <button
            type="button"
            className="btn btn-brick"
            onClick={() => {
              store.openNewGame();
            }}
          >
            New Game…
          </button>
          <p className="mt-2 text-sm">
            Resets progress but keeps settings. Older saves are replaced only after confirming.
          </p>
        </div>
      </section>

      <section aria-label="Preview disclaimer" className="panel min-w-0 p-3 sm:p-4">
        <h3 className="m-0 text-lg font-extrabold">About this preview</h3>
        <p className="mt-2 text-sm">
          Preview RP only — preview points with no cash value, no withdrawals, and no
          redemption. Reward ads are simulated previews; no real ad network is used.
        </p>
        <p className="num m-0 mt-3 text-sm font-semibold">
          Version <span>{APP_VERSION}</span>
        </p>
      </section>
    </section>
  );
}
