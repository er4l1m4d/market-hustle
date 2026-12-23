import { describe, expect, it, vi } from 'vitest';
import {
  CORRUPT_BACKUP_KEY,
  SAVE_KEY,
  createFreshSave,
  serializeSave,
} from '../../game/save';
import { LocalSaveStorage } from '../saveStorage';

const NOW = new Date(2027, 0, 5, 12).getTime();

function fresh() {
  return createFreshSave(NOW, { seed: 42 });
}

interface MemoryStorage extends Pick<Storage, 'getItem' | 'setItem'> {
  data: Map<string, string>;
}

function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('LocalSaveStorage', () => {
  it('returns a fresh save when nothing is stored', () => {
    const result = new LocalSaveStorage(memoryStorage()).load(NOW, fresh);
    expect(result).toEqual({ save: fresh(), notice: null });
  });

  it('loads and normalizes a stored save', () => {
    const save = createFreshSave(NOW, { seed: 9 });
    const storage = memoryStorage({ [SAVE_KEY]: serializeSave(save) });
    expect(new LocalSaveStorage(storage).load(NOW, fresh)).toEqual({ save, notice: null });
  });

  it('backs up corrupt data and resets', () => {
    const storage = memoryStorage({ [SAVE_KEY]: '{oops' });
    const result = new LocalSaveStorage(storage).load(NOW, fresh);
    expect(result).toEqual({ save: fresh(), notice: 'corrupt-reset' });
    expect(storage.data.get(CORRUPT_BACKUP_KEY)).toBe('{oops');
  });

  it('still resets when the backup write fails', () => {
    const storage = memoryStorage({ [SAVE_KEY]: '{oops' });
    storage.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    const result = new LocalSaveStorage(storage).load(NOW, fresh);
    expect(result).toEqual({ save: fresh(), notice: 'corrupt-reset' });
  });

  it('reports storage-unavailable when getItem throws', () => {
    const storage = memoryStorage();
    storage.getItem = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    const result = new LocalSaveStorage(storage).load(NOW, fresh);
    expect(result).toEqual({ save: fresh(), notice: 'storage-unavailable' });
  });

  it('returns false when the injected storage rejects writes', () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    expect(new LocalSaveStorage(storage).save(fresh())).toBe(false);
  });

  it('saves successfully and retries after a failed write', () => {
    let fail = false;
    const data = new Map<string, string>();
    const storage = new LocalSaveStorage({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        if (fail) throw new DOMException('quota', 'QuotaExceededError');
        data.set(key, value);
      },
    });

    expect(storage.save(fresh())).toBe(true);
    expect(data.get(SAVE_KEY)).toBe(serializeSave(fresh()));

    fail = true;
    expect(storage.save(fresh())).toBe(false);

    fail = false;
    expect(storage.save(fresh())).toBe(true);
  });

  it('never reads window.localStorage in the constructor and degrades when its getter throws', () => {
    const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });

    try {
      // Constructing under a throwing getter proves the constructor is lazy.
      const storage = new LocalSaveStorage();

      expect(storage.load(NOW, fresh)).toEqual({
        save: fresh(),
        notice: 'storage-unavailable',
      });
      expect(storage.save(fresh())).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});
