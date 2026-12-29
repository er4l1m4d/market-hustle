/** Cosmetic player identity editor and live pixel-style preview. */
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

const SKIN: Record<string, string> = {
  skin_01: '#f4c9a1', skin_02: '#dca477', skin_03: '#b8754f',
  skin_04: '#925536', skin_05: '#683b2b', skin_06: '#45291f',
};
const HAIR: Record<string, string> = {
  hair_black: '#25202a', hair_brown: '#63402c', hair_copper: '#b65332', hair_blonde: '#e6bd62',
};
const CLOTHES: Record<string, string> = {
  outfit_market_apron: '#39745a', outfit_casual: '#4c8eb8',
  outfit_overalls: '#315a91', outfit_formal: '#28524d',
};

const OPTION_SWATCHES: Record<string, string> = {
  skin_01: '#f4c9a1', skin_02: '#dca477', skin_03: '#b8754f',
  skin_04: '#925536', skin_05: '#683b2b', skin_06: '#45291f',
  hair_black: '#25202a', hair_brown: '#63402c', hair_copper: '#b65332', hair_blonde: '#e6bd62',
  outfit_market_apron: '#39745a', outfit_casual: '#4c8eb8',
  outfit_overalls: '#315a91', outfit_formal: '#28524d',
};

function PixelShopkeeper({ avatar }: { avatar: SaveAvatar }) {
  const skin = SKIN[avatar.skinTone] ?? SKIN.skin_03 ?? '#b8754f';
  const hair = HAIR[avatar.hairColor] ?? HAIR.hair_black ?? '#25202a';
  const clothes = CLOTHES[avatar.outfit] ?? CLOTHES.outfit_market_apron ?? '#39745a';
  const curly = avatar.hairstyle === 'hair_curly' || avatar.hairstyle === 'hair_locs';
  const longHair = avatar.hairstyle === 'hair_braids' || avatar.hairstyle === 'hair_locs';
  return (
    <svg viewBox="0 0 64 80" role="img" aria-label="Live preview of your shopkeeper" shapeRendering="crispEdges" className="h-28 w-24 drop-shadow-[0_4px_0_#241a3a]">
      <rect x="15" y="73" width="13" height="4" fill="#3b2a25" />
      <rect x="36" y="73" width="13" height="4" fill="#3b2a25" />
      <rect x="16" y="48" width="32" height="25" fill={clothes} />
      <rect x="11" y="51" width="8" height="17" fill={skin} />
      <rect x="45" y="51" width="8" height="17" fill={skin} />
      <rect x="20" y="28" width="24" height="25" fill={skin} />
      <rect x="17" y="13" width="30" height="23" fill={hair} />
      {curly ? <><rect x="13" y="17" width="8" height="13" fill={hair}/><rect x="43" y="17" width="8" height="13" fill={hair}/><rect x="19" y="8" width="8" height="8" fill={hair}/><rect x="31" y="6" width="9" height="9" fill={hair}/></> : null}
      {longHair ? <><rect x="14" y="24" width="6" height="25" fill={hair}/><rect x="44" y="24" width="6" height="25" fill={hair}/></> : null}
      {avatar.hairstyle === 'hair_bun' ? <rect x="27" y="2" width="13" height="11" fill={hair}/> : null}
      <rect x="23" y="33" width="4" height="3" fill="#241a3a"/>
      <rect x="37" y="33" width="4" height="3" fill="#241a3a"/>
      <rect x="29" y="42" width="7" height="2" fill="#713e36"/>
      {avatar.outfit === 'outfit_market_apron' ? <><rect x="24" y="49" width="16" height="20" fill="#d2a66c"/><rect x="27" y="52" width="10" height="13" fill="#39745a"/></> : null}
      {avatar.outfit === 'outfit_overalls' ? <><rect x="23" y="49" width="5" height="18" fill="#d7b56b"/><rect x="36" y="49" width="5" height="18" fill="#d7b56b"/></> : null}
      {avatar.outfit === 'outfit_formal' ? <><path d="M29 49h6l-3 8z" fill="#e4c66f"/><rect x="31" y="56" width="2" height="12" fill="#e4c66f"/></> : null}
      {avatar.accessory === 'accessory_cap' ? <><rect x="17" y="11" width="30" height="5" fill="#c24a12"/><rect x="39" y="15" width="12" height="3" fill="#c24a12"/></> : null}
      {avatar.accessory === 'accessory_headwrap' ? <><rect x="17" y="11" width="30" height="6" fill="#e5a43a"/><rect x="22" y="8" width="20" height="4" fill="#e5a43a"/></> : null}
      {avatar.accessory === 'accessory_glasses' ? <><rect x="21" y="32" width="9" height="6" fill="none" stroke="#241a3a" strokeWidth="2"/><rect x="34" y="32" width="9" height="6" fill="none" stroke="#241a3a" strokeWidth="2"/><rect x="30" y="34" width="4" height="2" fill="#241a3a"/></> : null}
      {avatar.accessory === 'accessory_earrings' ? <><rect x="17" y="39" width="3" height="5" fill="#f4c84d"/><rect x="44" y="39" width="3" height="5" fill="#f4c84d"/></> : null}
      <rect x="7" y="77" width="50" height="2" fill="#241a3a" opacity=".35"/>
    </svg>
  );
}

export function AvatarEditor({ defaultExpanded = false }: { defaultExpanded?: boolean }) {
  const store = useGameStore();
  const avatar = useGameSelector((s) => s.save.avatar);
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="card mx-3.5 mb-3 p-3">
      <div className="flex items-center gap-3">
        <div className="flex h-32 w-28 shrink-0 items-center justify-center rounded-xl border-2 border-[#241a3a] bg-[#f3d9a6]">
          <PixelShopkeeper avatar={avatar} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="title text-lg">Your shopkeeper</h3>
          <p className="text-xs text-lilac">Make this character yours. Cosmetics are just for looks.</p>
          {!defaultExpanded ? (
            <Button tone="gold" className="mt-2 !min-h-10 !px-3 !text-sm" onClick={() => { setExpanded((value) => !value); }}>
              {expanded ? 'Close' : 'Customize'}
            </Button>
          ) : null}
        </div>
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
                      aria-label={`${SLOT_LABELS[slot]}: ${OPTION_LABELS[option] ?? option}`}
                      onClick={() => { store.updateAvatar({ [slot]: option }); }}
                      className={`min-h-10 rounded-lg border-2 px-2 py-1 text-xs font-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd34f] ${selected ? 'border-[#ffd34f] bg-[#f2b63c] text-[#321d12]' : 'border-[#241a3a] bg-[#75452d] text-cream'}`}
                    >
                      <span className="flex items-center justify-center gap-1.5">
                        {OPTION_SWATCHES[option] ? <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#241a3a]/60" style={{ backgroundColor: OPTION_SWATCHES[option] }} /> : null}
                        {OPTION_LABELS[option] ?? option}
                      </span>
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
