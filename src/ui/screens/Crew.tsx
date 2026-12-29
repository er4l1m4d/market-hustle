/** Collectible staff cards and achievements. */
import { achievementProgress, claimableAchievementIds } from '../../game/achievements';
import { ACHIEVEMENT_DEFS, STAFF_DEFS, STAFF_SET_DEFS } from '../../game/config';
import { formatCompact } from '../../game/format';
import { staffSetStatus } from '../../game/staff';
import { claimableCountsEqual, selectClaimableCounts } from '../../store/selectors';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { AvatarEditor } from '../AvatarEditor';
import { haptic } from '../haptics';
import { Bar, Button, Gems, ScreenTitle, Segmented } from '../kit';

const RARITY = { common: '!bg-[#8b93c4]', rare: '!bg-[#5b95ee]', epic: '!bg-[#ee8a52]' } as const;

export function Crew() {
  const store = useGameStore();
  const segment = useGameSelector((s) => s.runtime.crewSegment);
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  const save = useGameSelector((s) => s.save);
  const hired = save.staff.unlockedIds.length;

  return (
    <>
      <AvatarEditor />
      <div className="px-3.5 pb-2">
        <ScreenTitle title="Crew" sub={`${String(hired)} of ${String(STAFF_DEFS.length)} hired`} />
        <Segmented
          label="Crew section"
          value={segment}
          onChange={(id) => { store.setCrewSegment(id); }}
          options={[
            { id: 'staff', label: 'Staff', badge: counts.sets },
            { id: 'achievements', label: 'Awards', badge: counts.achievements },
          ]}
        />
      </div>
      <div tabIndex={0} className="scroll flex flex-col gap-4">{segment === 'staff' ? <Staff /> : <Awards />}</div>
    </>
  );
}

function Staff() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  return (
    <>
      {STAFF_SET_DEFS.map((set) => {
        const status = staffSetStatus(save, set.id);
        return (
          <section key={set.id} className="shrink-0">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="section-title mr-2 flex-1">{set.name}</h3>
              {status.claimed ? (
                <span className="text-xs text-leaf">Set bonus claimed ✓</span>
              ) : (
                <Button
                  tone="gold"
                  className="!min-h-9 !text-sm"
                  disabled={!status.canClaim}
                  onClick={() => {
                    haptic('success');
                    store.claimStaffSet(set.id);
                  }}
                >
                  Set bonus <Gems amount={`+${String(set.bonusRp)}`} />
                </Button>
              )}
            </div>
            <ul className="grid grid-cols-3 gap-2.5">
              {status.staff.map((member) => {
                const def = STAFF_DEFS.find((d) => d.id === member.id);
                if (!def) return null;
                const { current, target } = member.condition;
                return (
                  <li key={def.id} className={`card flex flex-col items-center p-1.5 pb-2.5 text-center ${member.unlocked ? 'card-ready' : ''}`}>
                    {/* Lanyard slot: each hire is an ID badge. */}
                    <span aria-hidden="true" className={`mb-1.5 h-1.5 w-8 ${RARITY[def.rarity]}`} />
                    <div className={`tile relative w-full py-2 ${RARITY[def.rarity]}`}>
                      <Sprite name={`staff_${def.id}`} scale={3} className={member.unlocked ? '' : 'brightness-0 opacity-50'} />
                      <Sprite name={`perk_${def.perk}`} scale={2} className="absolute bottom-1 right-1" />
                    </div>
                    <h4 className="title mt-1.5 text-sm">{def.name}</h4>
                    <p className="min-h-8 text-[10px] leading-tight text-lilac">{member.unlocked ? def.perkText : def.conditionText}</p>
                    {member.unlocked ? (
                      <span className="title mt-1 text-xs text-leaf">Working</span>
                    ) : (
                      <>
                        <Bar className="mt-1 w-full !h-2" label={`${def.name} hiring progress`} value={current} max={target} />
                        <span className="text-[10px] text-lilac">
                          {formatCompact(Math.min(current, target))}/{formatCompact(target)}
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Awards() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const claimable = new Set(claimableAchievementIds(save));
  return (
    <>
      {(['main', 'sprint'] as const).map((group) => (
        <section key={group} className="flex shrink-0 flex-col gap-2.5">
          <h3 className="section-title">{group === 'main' ? 'Empire' : 'Sprint'}</h3>
          {ACHIEVEMENT_DEFS.filter((d) => d.group === group).map((def) => {
            const { current, target } = achievementProgress(save, def.id);
            const ready = claimable.has(def.id);
            const done = save.achievements.claimedIds.includes(def.id);
            return (
              <article key={def.id} className={`card flex items-center gap-3 p-3 ${ready ? 'card-ready' : ''}`}>
                <Sprite name="trophy" scale={1.5} className={done || ready ? '' : 'opacity-40 grayscale'} />
                <div className="min-w-0 flex-1">
                  <h4 className="title text-[15px]">{def.name}</h4>
                  <p className="text-[11px] leading-tight text-lilac">
                    {def.description}
                    {def.id === 'hustle-badge' ? ' Reward: +5% tap power.' : ''}
                  </p>
                  <Bar className="mt-1.5 !h-2" label={def.name} value={current} max={target} />
                </div>
                {ready ? (
                  <Button
                    tone="gold"
                    onClick={() => {
                      haptic('success');
                      store.claimAchievement(def.id);
                    }}
                  >
                    <Gems amount={`+${String(def.rp)}`} />
                  </Button>
                ) : (
                  <span className="title w-14 text-center text-sm text-lilac">
                    {done ? '✓' : <Gems amount={def.rp} />}
                  </span>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </>
  );
}
