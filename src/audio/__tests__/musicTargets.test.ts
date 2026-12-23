import { describe, expect, it } from 'vitest';
import { musicLayerTargets } from '../musicManifest';
import { makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();
const RELOCATION_TARGET = 20_000_000_000;

describe('musicLayerTargets', () => {
  it('plays only the base layer on a fresh save', () => {
    expect(musicLayerTargets(makeSave(NOW), false, true, true)).toEqual({
      base: 1,
      groove: 0,
      lift: 0,
      sprint: 0,
    });
  });

  it('adds groove and lift while a boost is active', () => {
    const save = makeSave(NOW, { boost: { remainingMs: 5_000, cooldownMs: 0 } });
    expect(musicLayerTargets(save, false, true, true)).toEqual({
      base: 1,
      groove: 1,
      lift: 1,
      sprint: 0,
    });
  });

  it('adds groove and lift when relocation is ready', () => {
    const save = makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } });
    expect(musicLayerTargets(save, false, true, true)).toEqual({
      base: 1,
      groove: 1,
      lift: 1,
      sprint: 0,
    });
  });

  it('keeps groove after one relocation when the next one is not ready', () => {
    const save = makeSave(NOW, { economy: { relocationCount: 1, cityLifetimeCoins: 0 } });
    expect(musicLayerTargets(save, false, true, true)).toEqual({
      base: 1,
      groove: 1,
      lift: 0,
      sprint: 0,
    });
  });

  it('keeps groove after two relocations when the next one is not ready', () => {
    const save = makeSave(NOW, { economy: { relocationCount: 2, cityLifetimeCoins: 0 } });
    expect(musicLayerTargets(save, false, true, true)).toEqual({
      base: 1,
      groove: 1,
      lift: 0,
      sprint: 0,
    });
  });

  it('hands over to the sprint layer while Sprint is active, even with boost and relocation ready', () => {
    const save = makeSave(NOW, {
      boost: { remainingMs: 5_000, cooldownMs: 0 },
      economy: { cityLifetimeCoins: RELOCATION_TARGET },
    });
    expect(musicLayerTargets(save, true, true, true)).toEqual({
      base: 0,
      groove: 0,
      lift: 0,
      sprint: 1,
    });
  });

  it.each([
    [false, true],
    [true, false],
    [false, false],
  ])('silences every layer when musicEnabled=%s and visible=%s', (musicEnabled, visible) => {
    const save = makeSave(NOW, {
      boost: { remainingMs: 5_000, cooldownMs: 0 },
      economy: { relocationCount: 3, cityLifetimeCoins: RELOCATION_TARGET },
    });
    expect(musicLayerTargets(save, true, musicEnabled, visible)).toEqual({
      base: 0,
      groove: 0,
      lift: 0,
      sprint: 0,
    });
  });
});
