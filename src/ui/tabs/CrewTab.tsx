/**
 * Crew: staff collectibles grouped by set, and achievements grouped Sprint
 * then Main game. Segment and claim state come from the store; every
 * progress/reward value comes from the pure staff/achievement helpers.
 */

import { achievementProgress, claimableAchievementIds } from '../../game/achievements';
import { ACHIEVEMENT_DEFS, STAFF_DEFS, STAFF_SET_DEFS } from '../../game/config';
import { formatCompact, formatFull } from '../../game/format';
import { staffSetStatus } from '../../game/staff';
import type { CrewSegment } from '../../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../../store/selectors';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { AtlasIcon } from '../Icon';

function PersonFallback() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <circle cx="18" cy="11" r="6" fill="#f4b740" stroke="#241d1a" strokeWidth="2" />
      <path d="M6 30 C6 22 30 22 30 30 Z" fill="#157f78" stroke="#241d1a" strokeWidth="2" />
    </svg>
  );
}

function FrameFallback() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="28" height="28" fill="none" stroke="#241d1a" strokeWidth="2.5" />
    </svg>
  );
}

function PerkFallback() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z"
        fill="#f4b740"
        stroke="#241d1a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={`${String(count)} claimable`}
      className="num ml-1 inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-brick px-1 text-[11px] font-extrabold text-paper"
    >
      {count}
    </span>
  );
}

export function CrewTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const segment = useGameSelector((snapshot) => snapshot.runtime.crewSegment);
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const claimableAchievements = new Set(claimableAchievementIds(save));

  const setSegment = (next: CrewSegment): void => {
    store.setCrewSegment(next);
  };

  return (
    <section aria-label="Crew" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Crew</h2>

      <div role="tablist" aria-label="Crew sections" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'staff'}
          className={`btn btn-small ${segment === 'staff' ? 'btn-gold' : ''}`}
          onClick={() => {
            setSegment('staff');
          }}
        >
          Staff
          <CountBadge count={counts.sets} />
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'achievements'}
          className={`btn btn-small ${segment === 'achievements' ? 'btn-gold' : ''}`}
          onClick={() => {
            setSegment('achievements');
          }}
        >
          Achievements
          <CountBadge count={counts.achievements} />
        </button>
      </div>

      {segment === 'staff' ? (
        <>
          {STAFF_SET_DEFS.map((set) => {
            const status = staffSetStatus(save, set.id);
            const unlockedCount = status.staff.filter((member) => member.unlocked).length;
            return (
              <section key={set.id} aria-label={set.name} className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="m-0 text-lg font-extrabold">{set.name}</h3>
                  <span className="num text-sm font-bold">
                    {unlockedCount}/{set.staffIds.length}
                  </span>
                  <span className="num text-sm font-semibold">
                    +{set.bonusRp} Preview RP set bonus
                  </span>
                  {status.claimed ? (
                    <span className="chip">Set bonus claimed</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-small btn-gold"
                      aria-label={`Claim ${set.name} set bonus`}
                      disabled={!status.canClaim}
                      onClick={() => {
                        store.claimStaffSet(set.id);
                      }}
                    >
                      Claim <span className="num">+{set.bonusRp} Preview RP</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {status.staff.map((member) => {
                    const def = STAFF_DEFS.find((candidate) => candidate.id === member.id);
                    if (!def) return null;
                    const { current, target } = member.condition;
                    const nowValue = Math.min(current, target);
                    const pct = target > 0 ? Math.min(100, (nowValue / target) * 100) : 0;
                    const rarityLabel =
                      def.rarity.charAt(0).toUpperCase() + def.rarity.slice(1);
                    return (
                      <article
                        key={def.id}
                        data-staff={def.id}
                        aria-label={def.name}
                        className="panel min-w-0 p-3"
                      >
                        <div className="flex items-start gap-3">
                          <span className="relative inline-flex shrink-0 items-center justify-center">
                            <AtlasIcon
                              name={`staff_frame_${def.rarity}`}
                              fallback={<FrameFallback />}
                              size={44}
                            />
                            <span className="absolute inset-0 inline-flex items-center justify-center">
                              <AtlasIcon
                                name={`staff_${def.id}`}
                                fallback={<PersonFallback />}
                                size={36}
                              />
                            </span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="m-0 text-base font-extrabold">{def.name}</h4>
                              {member.unlocked ? <span className="chip">Unlocked</span> : null}
                            </div>
                            <p className="m-0 mt-1 text-sm font-semibold">
                              {rarityLabel} · {set.name}
                            </p>
                            <p className="mt-1 flex items-center gap-2 text-sm">
                              <AtlasIcon
                                name={`perk_${def.perk}`}
                                fallback={<PerkFallback />}
                                size={20}
                              />
                              <span>
                                {member.unlocked
                                  ? `Perk active: ${def.perkText}`
                                  : def.perkText}
                              </span>
                            </p>
                            <p className="m-0 mt-1 text-sm">{def.conditionText}</p>
                          </div>
                        </div>

                        <div
                          role="progressbar"
                          aria-label={`${def.name}: ${formatFull(current)} of ${formatFull(target)} progress`}
                          aria-valuemin={0}
                          aria-valuemax={target}
                          aria-valuenow={nowValue}
                          className="mt-3 h-4 overflow-hidden rounded-[10px] border-2 border-ink bg-cream"
                        >
                          <div className="h-full bg-teal" style={{ width: `${String(pct)}%` }} />
                        </div>
                        <p className="num m-0 mt-1 text-sm font-semibold">
                          {`${formatCompact(current)}/${formatCompact(target)}`}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      ) : (
        <>
          {(
            [
              { group: 'sprint', heading: 'Sprint' },
              { group: 'main', heading: 'Main game' },
            ] as const
          ).map(({ group, heading }) => (
            <section
              key={group}
              aria-label={`${heading} achievements`}
              className="flex min-w-0 flex-col gap-3"
            >
              <h3 className="m-0 text-lg font-extrabold">{heading}</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ACHIEVEMENT_DEFS.filter((def) => def.group === group).map((def) => {
                  const progress = achievementProgress(save, def.id);
                  const current = progress.current;
                  const target = progress.target;
                  const nowValue = Math.min(current, target);
                  const pct = target > 0 ? Math.min(100, (nowValue / target) * 100) : 0;
                  const claimable = claimableAchievements.has(def.id);
                  return (
                    <article
                      key={def.id}
                      data-achievement={def.id}
                      aria-label={def.name}
                      className="panel min-w-0 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="m-0 text-base font-extrabold">{def.name}</h4>
                        <span className="num ml-auto text-sm font-bold">
                          +{def.rp} Preview RP
                        </span>
                      </div>
                      <p className="m-0 mt-1 text-sm">{def.description}</p>
                      {def.id === 'hustle-badge' ? (
                        <p className="m-0 mt-1 text-sm font-semibold">
                          After claiming: +5% tap power
                        </p>
                      ) : null}

                      <div
                        role="progressbar"
                        aria-label={`${def.name}: ${formatFull(current)} of ${formatFull(target)} progress`}
                        aria-valuemin={0}
                        aria-valuemax={target}
                        aria-valuenow={nowValue}
                        className="mt-3 h-4 overflow-hidden rounded-[10px] border-2 border-ink bg-cream"
                      >
                        <div className="h-full bg-teal" style={{ width: `${String(pct)}%` }} />
                      </div>
                      <p className="num m-0 mt-1 text-sm font-semibold">
                        {`${formatCompact(current)}/${formatCompact(target)}`}
                      </p>

                      <div className="mt-3">
                        {progress.claimed ? (
                          <span className="chip">Claimed</span>
                        ) : claimable ? (
                          <button
                            type="button"
                            className="btn btn-gold"
                            aria-label={`Claim ${def.name} achievement`}
                            onClick={() => {
                              store.claimAchievement(def.id);
                            }}
                          >
                            Claim <span className="num">+{def.rp} Preview RP</span>
                          </button>
                        ) : (
                          <span className="chip">In progress</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
