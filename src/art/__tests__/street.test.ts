import { describe, expect, it } from 'vitest';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../cityStage';
import { PLOTS, plotStates } from '../street';

describe('street layout', () => {
  it('gives every business its own plot inside the stage', () => {
    expect(PLOTS).toHaveLength(6);
    for (const [i, a] of PLOTS.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(-2);
      expect(a.x + 64).toBeLessThanOrEqual(STAGE_WIDTH + 2);
      expect(a.y + 64).toBeLessThanOrEqual(STAGE_HEIGHT);
      for (const b of PLOTS.slice(i + 1)) {
        expect(Math.abs(a.x - b.x) >= 58 || Math.abs(a.y - b.y) >= 64).toBe(true);
      }
    }
  });

  it('shows the starter stall and teases only the next business to a new player', () => {
    expect(plotStates([0, 0, 0, 0, 0, 0])).toEqual(['open', 'next', 'empty', 'empty', 'empty', 'empty']);
  });

  it('opens every owned plot', () => {
    expect(plotStates([5, 2, 0, 0, 0, 0])).toEqual(['open', 'open', 'next', 'empty', 'empty', 'empty']);
    expect(plotStates([1, 1, 1, 1, 1, 1])).toEqual(['open', 'open', 'open', 'open', 'open', 'open']);
  });
});
