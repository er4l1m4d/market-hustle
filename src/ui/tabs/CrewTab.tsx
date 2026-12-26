/**
 * Crew: staff collectibles grouped by set, and achievements grouped Sprint
 * then Main game. Segment and claim state come from the store; every
 * progress/reward value comes from the pure staff/achievement helpers.
 */

import { useRef, type KeyboardEvent } from 'react';
import { achievementProgress, claimableAchievementIds } from '../../game/achievements';
import { ACHIEVEMENT_DEFS, STAFF_DEFS, STAFF_SET_DEFS } from '../../game/config';
import { formatCompact, formatFull } from '../../game/format';
import { staffSetStatus } from '../../game/staff';
import type { CrewSegment } from '../../game/types';
import { claimableCountsEqual, selectClaimableCounts } from '../../store/selectors';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteBar } from '../kit/SpriteBar';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';
import { SpriteStaffCard } from '../kit/SpriteStaffCard';
import { SpriteTabs, type SpriteTabItem } from '../kit/SpriteTabs';

const CREW_SEGMENT_IDS: readonly CrewSegment[] = ['staff', 'achievements'];

export function CrewTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const segment = useGameSelector((snapshot) => snapshot.runtime.crewSegment);
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const claimableAchievements = new Set(claimableAchievementIds(save));
  const tabButtonRefs = useRef<Map<CrewSegment, HTMLButtonElement | null>>(new Map());

  const setSegment = (next: CrewSegment): void => {
    store.setCrewSegment(next);
  };

  const handleTablistKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const currentIndex = CREW_SEGMENT_IDS.indexOf(segment);
    if (currentIndex < 0) return;
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % CREW_SEGMENT_IDS.length;
    if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + CREW_SEGMENT_IDS.length) % CREW_SEGMENT_IDS.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = CREW_SEGMENT_IDS.length - 1;
    const nextSegment = CREW_SEGMENT_IDS[nextIndex];
    if (nextSegment === undefined) return;
    event.preventDefault();
    setSegment(nextSegment);
    tabButtonRefs.current.get(nextSegment)?.focus();
  };

  const tabItems: readonly SpriteTabItem<CrewSegment>[] = [
    {
      id: 'staff',
      label: 'Staff',
      iconOn: 'tab_staff',
      iconOff: 'tab_staff_off',
      badge: counts.sets,
    },
    {
      id: 'achievements',
      label: 'Achievements',
      iconOn: 'tab_goals',
      iconOff: 'tab_goals_off',
      badge: counts.achievements,
    },
  ];

  return (
    <section aria-label="Crew" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 flex items-center gap-2 text-xl font-extrabold">
        <SpriteIcon name="icon_crew" scale={2} />
        Crew
      </h2>

      <SpriteTabs
        items={tabItems}
        value={segment}
        onChange={setSegment}
        ariaLabel="Crew sections"
        idPrefix="crew-tab"
        className="flex-wrap gap-2"
        tabRef={(id, el) => {
          tabButtonRefs.current.set(id, el);
        }}
        onKeyDown={handleTablistKeyDown}
      />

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
                    <SpriteButton
                      size="sm"
                      glow
                      aria-label={`Claim ${set.name} set bonus`}
                      disabled={!status.canClaim}
                      onClick={() => {
                        store.claimStaffSet(set.id);
                      }}
                    >
                      Claim <span className="num">+{set.bonusRp} Preview RP</span>
                    </SpriteButton>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {status.staff.map((member) => {
                    const def = STAFF_DEFS.find((candidate) => candidate.id === member.id);
                    if (!def) return null;
                    const { current, target } = member.condition;
                    const nowValue = Math.min(current, target);
                    const rarityLabel =
                      def.rarity.charAt(0).toUpperCase() + def.rarity.slice(1);
                    return (
                      <SpritePanel
                        key={def.id}
                        role="article"
                        data-staff={def.id}
                        aria-label={def.name}
                        padded={false}
                        className="min-w-0 p-3"
                      >
                        <div className="flex items-start gap-3">
                          <SpriteStaffCard
                            staffId={def.id}
                            rarity={def.rarity}
                            perk={def.perk}
                            scale={3}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="m-0 text-base font-extrabold">{def.name}</h4>
                              {member.unlocked ? <span className="chip">Unlocked</span> : null}
                            </div>
                            <p className="m-0 mt-1 text-sm font-semibold">
                              {rarityLabel} · {set.name}
                            </p>
                            <p className="m-0 mt-1 text-sm">
                              {member.unlocked
                                ? `Perk active: ${def.perkText}`
                                : def.perkText}
                            </p>
                            <p className="m-0 mt-1 text-sm">{def.conditionText}</p>
                          </div>
                        </div>

                        <SpriteBar
                          className="mt-3"
                          kind="progress"
                          label={`${def.name}: ${formatFull(current)} of ${formatFull(target)} progress`}
                          value={nowValue}
                          max={target}
                        />
                        <p className="num m-0 mt-1 text-sm font-semibold">
                          {`${formatCompact(current)}/${formatCompact(target)}`}
                        </p>
                      </SpritePanel>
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
                  const claimable = claimableAchievements.has(def.id);
                  return (
                    <SpritePanel
                      key={def.id}
                      role="article"
                      data-achievement={def.id}
                      aria-label={def.name}
                      padded={false}
                      className="min-w-0 p-3"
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

                      <SpriteBar
                        className="mt-3"
                        kind="progress"
                        label={`${def.name}: ${formatFull(current)} of ${formatFull(target)} progress`}
                        value={nowValue}
                        max={target}
                      />
                      <p className="num m-0 mt-1 text-sm font-semibold">
                        {`${formatCompact(current)}/${formatCompact(target)}`}
                      </p>

                      <div className="mt-3">
                        {progress.claimed ? (
                          <span className="chip">Claimed</span>
                        ) : claimable ? (
                          <SpriteButton
                            glow
                            aria-label={`Claim ${def.name} achievement`}
                            onClick={() => {
                              store.claimAchievement(def.id);
                            }}
                          >
                            Claim <span className="num">+{def.rp} Preview RP</span>
                          </SpriteButton>
                        ) : (
                          <span className="chip">In progress</span>
                        )}
                      </div>
                    </SpritePanel>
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
