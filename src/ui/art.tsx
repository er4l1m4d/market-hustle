/** CSS sprite rendering straight from the bundled pixel-art atlases. */
import { ATLAS_SOURCES, type AtlasSprite } from '../art/atlas';

const sheet = document.createElement('style');
sheet.textContent = Object.entries(ATLAS_SOURCES)
  .map(([name, src]) => `.atlas-${name}{background-image:url("${src.url}")}`)
  .join('');
document.head.appendChild(sheet);

const index: Record<string, Record<string, AtlasSprite>> = Object.fromEntries(
  Object.entries(ATLAS_SOURCES).map(([name, src]) => [
    name,
    Object.fromEntries(src.json.sprites.map((s) => [s.name, s])),
  ]),
);

export function Sprite({
  name,
  atlas = 'common',
  scale = 2,
  frame = 0,
  className = '',
}: {
  name: string;
  atlas?: string;
  scale?: number;
  frame?: number;
  className?: string;
}) {
  const s = index[atlas]?.[name];
  const source = ATLAS_SOURCES[atlas];
  if (!s || !source) return null;
  return (
    <span
      aria-hidden="true"
      className={`atlas-${atlas} pixel inline-block shrink-0 ${className}`}
      style={{
        width: s.w * scale,
        height: s.h * scale,
        backgroundPosition: `${String(-(s.x + frame * s.w) * scale)}px ${String(-s.y * scale)}px`,
        backgroundSize: `${String(source.json.size[0] * scale)}px ${String(source.json.size[1] * scale)}px`,
      }}
    />
  );
}
