import { describe, expect, it } from 'vitest';
import {
  DISTRICT_PALETTES,
  districtForBusinesses,
  drawBusinessDetails,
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

  it('draws a tier-specific storefront finish for every city business tier', () => {
    const businessSets = [
      ['street_stand', 'corner_shop', 'bakery', 'workshop', 'warehouse', 'hq_tower'],
      ['fruit_cart', 'seed_shop', 'cider_house', 'flour_mill', 'grain_depot', 'hq_tower'],
      ['noodle_cart', 'gadget_shop', 'arcade_cafe', 'robot_lab', 'drone_hub', 'hq_tower'],
      ['berry_stall', 'outfitter', 'honey_house', 'carpentry_yard', 'timber_depot', 'hq_tower'],
      ['lantern_cart', 'curio_shop', 'tea_house', 'glassworks', 'ferry_dock', 'hq_tower'],
      ['cocoa_kiosk', 'knitwear_shop', 'soup_kitchen', 'ice_works', 'sled_freight', 'hq_tower'],
    ];
    for (const ids of businessSets) {
      for (let tier = 0; tier < ids.length; tier += 1) {
        const { ctx, calls } = recordingContext();
        drawBusinessDetails(ctx, ids[tier] ?? 'shop', tier, 58, 148, 1_500, false, ids);
        expect(calls.length).toBeGreaterThan(15);
        expect(calls.every(([x, y, w, h]) =>
          Number.isInteger(x) && Number.isInteger(y) && w > 0 && h > 0
        )).toBe(true);
      }
    }
  });

  it('animates city atmosphere while preserving still-mode determinism', () => {
    for (const [business] of cities) {
      const first = recordingContext();
      const later = recordingContext();
      drawDistrictDetails(first.ctx, [business], 0, false);
      drawDistrictDetails(later.ctx, [business], 1_300, false);
      expect(later.calls).not.toEqual(first.calls);
    }
  });

  it('keeps storefront glints still when reduced motion is enabled', () => {
    const stillA = recordingContext();
    const stillB = recordingContext();
    const moving = recordingContext();
    const ids = ['street_stand', 'corner_shop', 'bakery', 'workshop', 'warehouse', 'hq_tower'];
    drawBusinessDetails(stillA.ctx, 'bakery', 2, 58, 148, 0, true, ids);
    drawBusinessDetails(stillB.ctx, 'bakery', 2, 58, 148, 8_000, true, ids);
    drawBusinessDetails(moving.ctx, 'bakery', 2, 58, 148, 0, false, ids);
    expect(stillA.calls).toEqual(stillB.calls);
    expect(stillA.calls).not.toEqual(moving.calls);
  });

  it('keeps reduced-motion artwork deterministic', () => {
    const first = recordingContext();
    const second = recordingContext();
    drawDistrictDetails(first.ctx, ['frostmere'], 500, true);
    drawDistrictDetails(second.ctx, ['frostmere'], 9_500, true);
    expect(first.calls).toEqual(second.calls);
  });
});
