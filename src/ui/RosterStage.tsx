import { useEffect, useState } from 'react';
import { getCharactersByRole } from '../game/characters/roster';
import type { CharacterDefinition } from '../game/characters/types';
import { CharacterSprite } from '../art/roster/CharacterSprite';
import { useGameEvents, useGameSelector } from '../store/useGame';

const CUSTOMERS = getCharactersByRole('customer');
const EMPLOYEES = getCharactersByRole('employee');
const OWNERS = getCharactersByRole('business_owner');
const SPECIALS = getCharactersByRole('special');

function pick<T>(items: readonly T[], index: number): T | undefined {
  return items.length ? items[((index % items.length) + items.length) % items.length] : undefined;
}

/**
 * Lightweight living-market layer. It is deliberately separate from the
 * canvas stage so roster characters remain crisp, accessible React artwork.
 * Visitors rotate on a deterministic scene clock; employee visibility follows
 * the player's actual staff unlocks.
 */
export function RosterStage() {
  const unlocked = useGameSelector((state) => state.save.staff.unlockedIds);
  const reduceMotion = useGameSelector((state) => state.save.settings.reduceMotion);
  const relocationCount = useGameSelector((state) => state.save.economy.relocationCount);
  const [elapsed, setElapsed] = useState(0);\n  const [eventVisitor, setEventVisitor] = useState<{ character: CharacterDefinition; until: number } | null>(null);\n\n  useGameEvents((event) => {\n    if (event.type === 'unlock') {\n      const owner = pick(OWNERS, relocationCount + Math.floor(elapsed / 45000));\n      if (owner) setEventVisitor({ character: owner, until: elapsed + 20000 });\n    }\n    if (event.type === 'achievementReady' || event.type === 'relocation') {\n      const special = pick(SPECIALS, relocationCount + 1);\n      if (special) setEventVisitor({ character: special, until: elapsed + 20000 });\n    }\n  });

  useEffect(() => {
    if (reduceMotion) return undefined;
    const timer = window.setInterval(() => setElapsed((value) => value + 250), 250);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const customerA = pick(CUSTOMERS, Math.floor(elapsed / 9000));
  const customerB = pick(CUSTOMERS, Math.floor(elapsed / 9000) + 2);
  const employeeCount = Math.min(EMPLOYEES.length, unlocked.length);
  const visitorCycle = Math.floor(elapsed / 45000);
  const isSpecialVisit = visitorCycle > 0 && visitorCycle % 3 === 0;
  const visitor: CharacterDefinition | undefined = isSpecialVisit
    ? pick(SPECIALS, Math.floor(visitorCycle / 3) + relocationCount)
    : pick(OWNERS, visitorCycle + relocationCount);

  const characters = [
    customerA && { character: customerA, x: '18%', action: 'walk' as const, label: '' },
    customerB && { character: customerB, x: '38%', action: 'idle' as const, label: '' },
    ...EMPLOYEES.slice(0, employeeCount).map((character, index) => ({
      character,
      x: `${58 + index * 9}%`,
      action: 'work' as const,
      label: '',
    })),
    visitor && { character: visitor, x: '82%', action: 'walk' as const, label: visitor.name },
  ].filter((entry): entry is { character: CharacterDefinition; x: string; action: 'idle' | 'walk' | 'work'; label: string } => Boolean(entry));

  return (
    <div aria-label="Market visitors and crew" className="pointer-events-none absolute inset-x-0 bottom-[13%] z-[2] h-[76px]">
      {characters.map(({ character, x, action, label }) => (
        <div key={character.id} className="absolute bottom-0 flex flex-col items-center" style={{ left: x, transform: 'translateX(-50%)' }}>
          {label ? <span className="mb-[-3px] rounded border border-[#8b6846] bg-[#f7e8c8] px-1 text-[8px] font-bold text-[#493322] shadow-sm">{label}</span> : null}
          <CharacterSprite
            character={character}
            action={action}
            elapsedMs={elapsed + character.id.length * 137}
            reducedMotion={reduceMotion}
            size={34}
          />
        </div>
      ))}
    </div>
  );
}
