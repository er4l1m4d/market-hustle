/**
 * Browser storage adapter for the save.
 *
 * This is the only module allowed to touch `window.localStorage`. All access
 * is lazy and guarded: the getter itself can throw (SecurityError) in private
 * or sandboxed contexts, so it is only read inside `resolve()` from `load` and
 * `save`, each wrapped in try/catch.
 */

import {
  CORRUPT_BACKUP_KEY,
  SAVE_KEY,
  parseSave,
  serializeSave,
} from '../game/save';
import type { SaveV1 } from '../game/types';

export type SaveLoadNotice = 'corrupt-reset' | 'storage-unavailable' | null;

export interface SaveLoadResult {
  save: SaveV1;
  notice: SaveLoadNotice;
}

export interface SaveStorage {
  load(now: number, makeFresh: () => SaveV1): SaveLoadResult;
  save(save: SaveV1): boolean;
}

/** The subset of the Web Storage API the adapter needs. */
export type SaveStorageBackend = Pick<Storage, 'getItem' | 'setItem'>;

export class LocalSaveStorage implements SaveStorage {
  private readonly injected: SaveStorageBackend | undefined;
  private readonly key: string;
  private readonly backupKey: string;

  constructor(
    storage?: SaveStorageBackend,
    key: string = SAVE_KEY,
    backupKey: string = CORRUPT_BACKUP_KEY,
  ) {
    this.injected = storage;
    this.key = key;
    this.backupKey = backupKey;
  }

  /** Resolve the backend lazily; reading `window.localStorage` may throw. */
  private resolve(): SaveStorageBackend {
    if (this.injected !== undefined) return this.injected;
    return window.localStorage;
  }

  load(now: number, makeFresh: () => SaveV1): SaveLoadResult {
    let backend: SaveStorageBackend;
    let raw: string | null;
    try {
      backend = this.resolve();
      raw = backend.getItem(this.key);
    } catch {
      return { save: makeFresh(), notice: 'storage-unavailable' };
    }

    if (raw === null) return { save: makeFresh(), notice: null };

    const parsed = parseSave(raw, now);
    if (parsed.ok) return { save: parsed.save, notice: null };

    // Keep the unusable text for debugging, then start over. A failed backup
    // write (quota, security) must not block the reset.
    try {
      backend.setItem(this.backupKey, raw);
    } catch {
      // Best effort only.
    }
    return { save: makeFresh(), notice: 'corrupt-reset' };
  }

  save(save: SaveV1): boolean {
    try {
      this.resolve().setItem(this.key, serializeSave(save));
      return true;
    } catch {
      return false;
    }
  }
}
