import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAtlasCache, loadAtlas, loadCustomersMeta } from '../atlas';
import { heroTierFromLevels } from '../cityStage';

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

describe('loadAtlas', () => {
  beforeEach(() => {
    clearAtlasCache();
    FakeImage.failNext = false;
    vi.stubGlobal('Image', FakeImage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearAtlasCache();
  });

  it('loads the bundled atlas and indexes sprites by name', async () => {
    const atlas = await loadAtlas('common');
    expect(atlas.json.image).toMatch(/common\.png$/);
    expect(atlas.sprites['coin']).toBeDefined();
    expect(atlas.sprites['trophy']).toBeDefined();
    expect((atlas.image as unknown as FakeImage).src).toMatch(/common\.png/);
  });

  it('caches a loaded atlas and shares the in-flight promise', async () => {
    const first = loadAtlas('common');
    const second = loadAtlas('common');
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe(b);

    const again = await loadAtlas('common');
    expect(again).toBe(a);
  });

  it('rejects for an unknown atlas name', async () => {
    await expect(loadAtlas('nope')).rejects.toThrow(/Unknown atlas/);
  });

  it('rejects when the image fails to load and does not cache the rejection', async () => {
    FakeImage.failNext = true;
    await expect(loadAtlas('common')).rejects.toThrow(/Failed to load art image/);

    const atlas = await loadAtlas('common');
    expect(atlas.sprites['coin']).toBeDefined();
  });
});

describe('loadCustomersMeta', () => {
  it('resolves the bundled customer metadata', async () => {
    const meta = await loadCustomersMeta();
    expect(meta.fps).toBeGreaterThan(0);
    expect(meta.businesses['street_stand']).toBeDefined();
    expect(meta.phases_in_frames.walk_in).toBeGreaterThan(0);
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
