/**
 * Art atlas loading and customer metadata.
 *
 * Fetches the JSON sidecar and the PNG from /art, indexes sprites by name and
 * caches loaded atlases per name. In-flight requests are shared so concurrent
 * callers fetch once; a rejection is not cached, so a later call can retry.
 *
 * This module touches fetch/Image (browser APIs); keep it out of pure game code.
 */

import commonJson from './assets/common.json';
import commonPng from './assets/common.png';
import brightportJson from './assets/brightport.json';
import brightportPng from './assets/brightport.png';
import amberfieldJson from './assets/amberfield.json';
import amberfieldPng from './assets/amberfield.png';
import neon_heightsJson from './assets/neon_heights.json';
import neon_heightsPng from './assets/neon_heights.png';
import pinevaleJson from './assets/pinevale.json';
import pinevalePng from './assets/pinevale.png';
import duskhavenJson from './assets/duskhaven.json';
import duskhavenPng from './assets/duskhaven.png';
import frostmereJson from './assets/frostmere.json';
import frostmerePng from './assets/frostmere.png';
import customersJson from './assets/customers.json';
import generatedV1Json from './assets/generated_v1.json';
import generatedV1Png from './assets/generated_v1.png';

/** Art is bundled into the build so no runtime fetches can fail. */
export const ATLAS_SOURCES: Record<string, { json: AtlasJson; url: string }> = {
  common: { json: commonJson as unknown as AtlasJson, url: commonPng },
  generated_v1: { json: generatedV1Json as unknown as AtlasJson, url: generatedV1Png },
  brightport: { json: brightportJson as unknown as AtlasJson, url: brightportPng },
  amberfield: { json: amberfieldJson as unknown as AtlasJson, url: amberfieldPng },
  neon_heights: { json: neon_heightsJson as unknown as AtlasJson, url: neon_heightsPng },
  pinevale: { json: pinevaleJson as unknown as AtlasJson, url: pinevalePng },
  duskhaven: { json: duskhavenJson as unknown as AtlasJson, url: duskhavenPng },
  frostmere: { json: frostmereJson as unknown as AtlasJson, url: frostmerePng },
};

export interface AtlasSprite {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  frames: number;
  fps: number;
}

export interface AtlasJson {
  image: string;
  size: [number, number];
  sprites: AtlasSprite[];
}

export interface Atlas {
  image: CanvasImageSource | HTMLImageElement;
  sprites: Record<string, AtlasSprite>;
  json: AtlasJson;
}

export type CustomerPhaseName = 'walk_in' | 'order' | 'receive' | 'pay' | 'walk_out';

export type CrowdKey = '1-24' | '25-49' | '50+';

export type CustomerBusinessType = 'person' | 'van';

export interface CustomerBusinessMeta {
  type: CustomerBusinessType;
  looks: string[];
  item: string;
}

export interface CustomersMeta {
  fps: number;
  phases_in_frames: Record<CustomerPhaseName, number>;
  crowd_by_level: Record<CrowdKey, number>;
  stagger_frames: number;
  floor_y: number;
  slots_x: Record<CustomerBusinessType, number[]>;
  businesses: Record<string, CustomerBusinessMeta>;
}

const atlasCache = new Map<string, Atlas>();
const atlasRequests = new Map<string, Promise<Atlas>>();

/** Drop cached atlases and pending requests (tests, hot reload, retry after error). */
export function clearAtlasCache(): void {
  atlasCache.clear();
  atlasRequests.clear();
}

/**
 * Load the atlas named `name` (e.g. "common", "amberfield").
 * Resolves with the same Atlas instance for every caller once cached.
 */
export function loadAtlas(name: string): Promise<Atlas> {
  const cached = atlasCache.get(name);
  if (cached) return Promise.resolve(cached);

  const pending = atlasRequests.get(name);
  if (pending) return pending;

  const request = fetchAtlas(name).then(
    (atlas) => {
      atlasCache.set(name, atlas);
      atlasRequests.delete(name);
      return atlas;
    },
    (error: unknown) => {
      atlasRequests.delete(name);
      throw error;
    },
  );
  atlasRequests.set(name, request);
  return request;
}

export function loadCustomersMeta(): Promise<CustomersMeta> {
  return Promise.resolve(customersJson as unknown as CustomersMeta);
}

async function fetchAtlas(name: string): Promise<Atlas> {
  const source = ATLAS_SOURCES[name];
  if (!source) throw new Error(`Unknown atlas "${name}"`);
  const image = await loadImage(source.url);

  const sprites: Record<string, AtlasSprite> = {};
  for (const sprite of source.json.sprites) sprites[sprite.name] = sprite;

  return { image, sprites, json: source.json };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error(`Failed to load art image: ${src}`));
    };
    image.src = src;

    if (typeof image.decode === 'function') {
      image.decode().then(
        () => {
          resolve(image);
        },
        () => {
          // Keep waiting for onload/onerror: decode can reject while the
          // element still loads through the event path.
        },
      );
    }
  });
}
