import type { CSSProperties } from 'react';
import { getCharacterFrame } from '../../game/characters/animation';
import type { CharacterAction, CharacterDefinition } from '../../game/characters/types';

interface CharacterSpriteProps {
  readonly character: CharacterDefinition;
  readonly action?: CharacterAction;
  readonly elapsedMs?: number;
  readonly reducedMotion?: boolean;
  readonly size?: number;
  readonly className?: string;
}

/** Reusable, crisp pixel-style character portrait for roster cards and scene previews. */
export function CharacterSprite({ character, action = 'idle', elapsedMs = 0, reducedMotion = false, size = 96, className }: CharacterSpriteProps) {
  const { appearance } = character;
  const frame = getCharacterFrame(action, elapsedMs, reducedMotion);
  const style = { width: size, height: size * 1.25, imageRendering: 'pixelated' } as CSSProperties;
  return (
    <svg className={className} style={style} viewBox="0 0 64 80" role="img" aria-label={`${character.name}, ${character.role.replace('_', ' ')}`} shapeRendering="crispEdges">
      <ellipse cx="32" cy="74" rx="17" ry="3" fill="#4a3829" opacity=".2" />
      <g transform={`translate(0 ${frame.bodyY})`}>
        <path d="M19 48 L45 48 L50 70 L14 70 Z" fill={`#${appearance.outfit === 'apron' ? '527f76' : appearance.accent}`} />
        <path d="M24 48 L40 48 L42 69 L22 69 Z" fill={`#${appearance.accent}`} />
        <path d="M24 69 L31 69 L30 77 L22 77 Z M34 69 L41 69 L43 77 L34 77 Z" fill="#59402f" />
        <path d="M18 50 L11 63 L15 66 L24 55 M45 50 L53 62 L49 66 L40 55" fill={`#${appearance.skin}`} />
        <rect x="23" y="17" width="18" height="25" rx="5" fill={`#${appearance.skin}`} />
        <path d={appearance.hair === 'wrap' || appearance.hair === 'hood' ? 'M20 27 Q16 8 32 7 Q49 8 44 28 L40 20 L24 20 Z' : 'M21 25 Q18 8 32 8 Q47 8 43 26 L40 18 L24 18 Z'} fill={`#${appearance.hairColor}`} />
        <rect x="25" y="29" width="3" height="2" fill="#39251e" /><rect x="36" y="29" width="3" height="2" fill="#39251e" />
        <path d="M29 36 Q32 38 35 36" stroke="#754632" strokeWidth="1.5" fill="none" />
        {appearance.accessory === 'glasses' && <g stroke="#3d342d" strokeWidth="1.5" fill="none"><rect x="23" y="27" width="8" height="6" /><rect x="34" y="27" width="8" height="6" /><path d="M31 29 H34" /></g>}
        {appearance.accessory === 'cap' && <path d="M20 19 Q32 7 44 19 L48 22 H19 Z" fill={`#${appearance.accent}`} />}
        {appearance.accessory === 'headband' && <path d="M22 20 Q32 14 42 20" stroke={`#${appearance.accent}`} strokeWidth="3" fill="none" />}
        {appearance.accessory === 'earrings' && <g fill="#e5bd67"><rect x="21" y="35" width="2" height="4" /><rect x="41" y="35" width="2" height="4" /></g>}
        <path d={`M25 52 L${30 + frame.armAngle / 5} 61 M39 52 L${34 - frame.armAngle / 5} 61`} stroke={`#${appearance.skin}`} strokeWidth="4" strokeLinecap="square" />
        {character.role === 'employee' && <path d="M25 48 L39 48 L37 62 L27 62 Z" fill="#e5d5b5" opacity=".9" />}
      </g>
      {frame.sparkle && <g fill="#e5bd67"><path d="M9 17 L11 22 L16 24 L11 26 L9 31 L7 26 L2 24 L7 22 Z" /><path d="M54 36 L56 40 L60 42 L56 44 L54 48 L52 44 L48 42 L52 40 Z" /></g>}
    </svg>
  );
}
