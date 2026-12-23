/**
 * Art atlas loading and customer metadata.
 *
 * Fetches the JSON sidecar and the PNG from /art, indexes sprites by name and
 * caches loaded atlases per name. In-flight requests are shared so concurrent
 * callers fetch once; a rejection is not cached, so a later call can retry.
 *
 * This module touches fetch/Image (browser APIs); keep it out of pure game code.
 */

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

/** Fetch the customer simulation metadata from /art/customers.json. */
export async function loadCustomersMeta(): Promise<CustomersMeta> {
  const response = await fetch('/art/customers.json');
  if (!response.ok) {
    throw new Error(`Failed to load customer metadata: HTTP ${String(response.status)}`);
  }
  return (await response.json()) as CustomersMeta;
}

async function fetchAtlas(name: string): Promise<Atlas> {
  const response = await fetch(`/art/${name}.json`);
  if (!response.ok) {
    throw new Error(`Failed to load atlas "${name}": HTTP ${String(response.status)}`);
  }
  const json = (await response.json()) as AtlasJson;
  const image = await loadImage(`/art/${json.image}`);

  const sprites: Record<string, AtlasSprite> = {};
  for (const sprite of json.sprites) sprites[sprite.name] = sprite;

  return { image, sprites, json };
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
