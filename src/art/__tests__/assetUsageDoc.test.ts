import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_USAGE, CITY_ATLAS_KEYS } from '../assetUsage';

interface AtlasJson {
  sprites: { name: string }[];
}

function readDoc(): string {
  return readFileSync(resolve(process.cwd(), 'docs/asset-usage.md'), 'utf8');
}

const doc = readDoc();

describe('asset usage document', () => {
  it('lists every ASSET_USAGE sprite name as a backticked name', () => {
    const missing = Object.keys(ASSET_USAGE).filter((name) => !doc.includes(`\`${name}\``));
    expect(missing, `Missing from docs/asset-usage.md: ${missing.join(', ')}`).toEqual([]);
  });

  it('covers every sprite in every city atlas', () => {
    const missing: string[] = [];
    for (const city of CITY_ATLAS_KEYS) {
      const raw = readFileSync(resolve(process.cwd(), 'public/art', `${city}.json`), 'utf8');
      const parsed = JSON.parse(raw) as AtlasJson;
      for (const sprite of parsed.sprites) {
        if (!doc.includes(`\`${sprite.name}\``)) missing.push(`${city}:${sprite.name}`);
      }
    }
    expect(missing, `City sprites missing from docs/asset-usage.md: ${missing.join(', ')}`).toEqual(
      [],
    );
  });
});
