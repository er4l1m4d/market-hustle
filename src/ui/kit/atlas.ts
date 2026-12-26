/**
 * React binding for art atlases.
 *
 * Atlases are loaded lazily per name and cached in a module map so every
 * component mounted on the same atlas shares one instance. In-flight loads are
 * shared too; failures are not cached, so a later mount may retry.
 */

import { useEffect, useState } from 'react';
import { loadAtlas, type Atlas } from '../../art/atlas';

/** `'common'` or a city atlas key such as `'brightport'`. */
export type AtlasName = 'common' | (string & {});

const atlasCache = new Map<string, Atlas>();
const atlasPending = new Map<string, Promise<Atlas>>();

/** Drop the kit's atlas cache (tests and hot reload). */
export function clearAtlasHookCache(): void {
  atlasCache.clear();
  atlasPending.clear();
}

/** Resolve the atlas named `name`, or null while loading or on failure. */
export function useAtlas(name: AtlasName): Atlas | null {
  const [loaded, setLoaded] = useState<{ name: string; atlas: Atlas } | null>(null);
  const cached = atlasCache.get(name) ?? null;

  useEffect(() => {
    if (atlasCache.has(name)) return;

    let active = true;
    let request = atlasPending.get(name);
    if (!request) {
      request = loadAtlas(name).then(
        (atlas) => {
          atlasCache.set(name, atlas);
          atlasPending.delete(name);
          return atlas;
        },
        (error: unknown) => {
          atlasPending.delete(name);
          throw error;
        },
      );
      atlasPending.set(name, request);
    }

    request.then(
      (atlas) => {
        if (active) setLoaded({ name, atlas });
      },
      () => {
        // Stay null on failure; a later mount may retry.
      },
    );

    return () => {
      active = false;
    };
  }, [name]);

  if (cached) return cached;
  if (loaded && loaded.name === name) return loaded.atlas;
  return null;
}
