import { describe, expect, it } from 'vitest';
import {
  DISTRICT_PALETTES,
  districtForBusinesses,
  drawDistrictDetails,
  type DistrictId,
} from '../districtDetails';
import type { StageContext } from '../cityStage';

function recordingContext() {
  const calls: Array<[number, number, number, number, string]> = [];
  const ctx = {
    fillStyle: '#000000',
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push([x, y, w, h, String(this.fillStyle)]);
    },
  } as unknown as StageContext;
  return { ctx, calls };
}

describe('district finishing artwork', () => {
  const cities: Array<[string, DistrictId]> = [
    ['street_stand', 'brightport'],
    ['fruit_cart', 'amberfield'],
    ['noodle_cart', 'neon_heights'],
    ['berry_stall', 'pinevale'],
    ['lantern_cart', 'duskhaven'],
    ['cocoa_kiosk', 'frostmere'],
  ];

  it('defines a distinct palette and resolver for all six districts', () => {
    expect(Object.keys(DISTRICT_PALETTES)).toHaveLength(6);
    for (const [business, city] of cities) {
      expect(districtForBusinesses([business])).toBe(city);
    }
    expect(new Set(Object.values(DISTRICT_PALETTES).map((palette) => palette.accent)).size).toBe(6);
  });

  it('draws street and district details using pixel-aligned rectangles', () => {
    for (const [business] of cities) {
      const { ctx, calls } = recordingContext();
      drawDistrictDetails(ctx, [business], 1_250, false);
      expect(calls.length).toBeGreaterThan(30);
      expect(calls.every(([x, y, w, h]) =>
        Number.isInteger(x) && Number.isInteger(y) && w > 0 && h > 0
      )).toBe(true);
    }
  });

  it('keeps reduced-motion artwork deterministic', () => {
    const first = recordingContext();
    const second = recordingContext();
    drawDistrictDetails(first.ctx, ['frostmere'], 500, true);
    drawDistrictDetails(second.ctx, ['frostmere'], 9_500, true);
    expect(first.calls).toEqual(second.calls);
  });
});
