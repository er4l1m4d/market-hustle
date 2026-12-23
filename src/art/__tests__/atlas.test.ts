import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomersMeta } from '../atlas';
import { clearAtlasCache, loadAtlas, loadCustomersMeta } from '../atlas';
import { heroTierFromLevels } from '../cityStage';

const ATLAS_JSON = {
  image: 'common.png',
  size: [32, 16] as [number, number],
  sprites: [
    { name: 'bg_sky', x: 0, y: 0, w: 180, h: 320, frames: 1, fps: 0 },
    { name: 'coin', x: 181, y: 0, w: 16, h: 16, frames: 1, fps: 0 },
  ],
};

const CUSTOMERS_JSON: CustomersMeta = {
  fps: 10,
  phases_in_frames: { walk_in: 12, order: 10, receive: 4, pay: 8, walk_out: 12 },
  crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
  stagger_frames: 15,
  floor_y: 201,
  slots_x: { person: [44, 122, 27], van: [30, 123, 3] },
  businesses: { street_stand: { type: 'person', looks: ['a'], item: 'drink' } },
};

class FakeImage {
  static failNext = false;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  decode: (() => Promise<void>) | undefined = undefined;
  private srcValue = '';

  set src(value: string) {
    this.srcValue = value;
    const fail = FakeImage.failNext;
    FakeImage.failNext = false;
    queueMicrotask(() => {
      if (fail) this.onerror?.();
      else this.onload?.();
    });
  }

  get src(): string {
    return this.srcValue;
  }
}

function okResponse(body: unknown): Response {
  return { ok: true, status: 200, json: () => Promise.resolve(body) } as unknown as Response;
}

function errorResponse(status = 404): Response {
  return { ok: false, status, json: () => Promise.resolve({}) } as unknown as Response;
}

describe('loadAtlas', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    clearAtlasCache();
    FakeImage.failNext = false;
    vi.stubGlobal('Image', FakeImage);
    fetchMock = vi.fn(() => Promise.resolve(okResponse(ATLAS_JSON)));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearAtlasCache();
  });

  it('fetches the json and image, indexing sprites by name', async () => {
    const atlas = await loadAtlas('common');
    expect(fetchMock).toHaveBeenCalledWith('/art/common.json');
    expect(atlas.json.image).toBe('common.png');
    expect(atlas.sprites['bg_sky']).toEqual(ATLAS_JSON.sprites[0]);
    expect(atlas.sprites['coin']).toEqual(ATLAS_JSON.sprites[1]);
    expect((atlas.image as unknown as FakeImage).src).toBe('/art/common.png');
  });

  it('caches a loaded atlas and shares the in-flight promise', async () => {
    const first = loadAtlas('common');
    const second = loadAtlas('common');
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const again = await loadAtlas('common');
    expect(again).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects on a non-ok response and retries on the next call', async () => {
    fetchMock.mockResolvedValueOnce(errorResponse());
    await expect(loadAtlas('common')).rejects.toThrow(/common/);

    const atlas = await loadAtlas('common');
    expect(atlas.sprites['bg_sky']).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects when the image fails to load and does not cache the rejection', async () => {
    FakeImage.failNext = true;
    await expect(loadAtlas('common')).rejects.toThrow(/common\.png/);

    const atlas = await loadAtlas('common');
    expect(atlas.sprites['coin']).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('loadCustomersMeta', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches and returns the customer metadata', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(okResponse(CUSTOMERS_JSON)));
    vi.stubGlobal('fetch', fetchMock);

    const meta = await loadCustomersMeta();
    expect(fetchMock).toHaveBeenCalledWith('/art/customers.json');
    expect(meta.fps).toBe(10);
    expect(meta.businesses['street_stand']?.item).toBe('drink');
  });

  it('rejects on a non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(errorResponse(500))));
    await expect(loadCustomersMeta()).rejects.toThrow(/customer metadata/);
  });
});

describe('heroTierFromLevels', () => {
  it('locks tier 0 at level 0 when nothing is owned', () => {
    expect(heroTierFromLevels([0, 0, 0, 0, 0, 0])).toEqual({ tier: 0, owned: false, level: 0 });
    expect(heroTierFromLevels([])).toEqual({ tier: 0, owned: false, level: 0 });
  });

  it('picks the highest owned tier and reports its level', () => {
    expect(heroTierFromLevels([1, 0, 0, 0, 0, 0])).toEqual({ tier: 0, owned: true, level: 1 });
    expect(heroTierFromLevels([0, 2, 0, 5, 0, 0])).toEqual({ tier: 3, owned: true, level: 5 });
  });
});
