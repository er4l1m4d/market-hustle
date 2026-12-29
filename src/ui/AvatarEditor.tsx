/** Cosmetic player identity editor. */
import { useState } from 'react';
import { AVATAR_OPTIONS } from '../../game/avatar';
import type { SaveAvatar } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Button } from '../kit';

const SLOT_LABELS: { [K in keyof SaveAvatar]: string } = {
  skinTone: 'Skin tone',
  hairstyle: 'Hairstyle',
  hairColor: 'Hair colour',
  outfit: 'Outfit',
  accessory: 'Accessory',
};

const OPTION_LABELS: Record<string, string> = {
  skin_01: 'Tone 1', skin_02: 'Tone 2', skin_03: 'Tone 3',
  skin_04: 'Tone 4', skin_05: 'Tone 5', skin_06: 'Tone 6',
  hair_short: 'Short', hair_curly: 'Curly', hair_braids: 'Braids',
  hair_locs: 'Locs', hair_bun: 'Bun',
  hair_black: 'Black', hair_brown: 'Brown', hair_copper: 'Copper', hair_blonde: 'Blonde',
  outfit_market_apron: 'Market apron', outfit_casual: 'Casual',
  outfit_overalls: 'Overalls', outfit_formal: 'Formal',
  none: 'None', accessory_cap: 'Cap', accessory_headwrap: 'Headwrap',
  accessory_glasses: 'Glasses', accessory_earrings: 'Earrings',
};

export function AvatarEditor() {
  const store = useGameStore();
  const avatar = useGameSelector((s) => s.save.avatar);
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="card mx-3.5 mb-3 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="title text-lg">Your shopkeeper</h3>
          <p className="text-xs text-lilac">Make this character yours. Cosmetics are just for looks.</p>
        </div>
        <Button tone="gold" className="!min-h-10 shrink-0 !px-3 !text-sm" onClick={() => { setExpanded((value) => !value); }}>
          {expanded ? 'Close' : 'Customize'}
        </Button>
      </div>
      {expanded ? (
        <div className="mt-3 flex flex-col gap-3">
          {(Object.keys(AVATAR_OPTIONS) as (keyof SaveAvatar)[]).map((slot) => (
            <fieldset key={slot} className="min-w-0">
              <legend className="mb-1.5 text-sm font-black text-cream">{SLOT_LABELS[slot]}</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {AVATAR_OPTIONS[slot].map((option) => {
                  const selected = avatar[slot] === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => { store.updateAvatar({ [slot]: option }); }}
                      className={`min-h-10 rounded-lg border-2 px-2 py-1 text-xs font-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd34f] ${selected ? 'border-[#ffd34f] bg-[#f2b63c] text-[#321d12]' : 'border-[#241a3a] bg-[#75452d] text-cream'}`}
                    >
                      {OPTION_LABELS[option] ?? option}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <p className="text-center text-[11px] text-lilac">Your choices save automatically. More styles will arrive with the character art update.</p>
        </div>
      ) : null}
    </section>
  );
}
