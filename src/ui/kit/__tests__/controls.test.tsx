import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  cleanupCanvasMock,
  drawnSprites,
  installCanvasMock,
  makeAtlas,
  recordingContext,
} from './helpers';
import type { Atlas } from '../../../art/atlas';
import { loadAtlas } from '../../../art/atlas';
import { clearAtlasHookCache } from '../atlas';
import { SpriteBar } from '../SpriteBar';
import { SpriteModal } from '../SpriteModal';
import { SpriteStaffCard } from '../SpriteStaffCard';
import { SpriteTabs } from '../SpriteTabs';
import { SpriteToast } from '../SpriteToast';

const loadAtlasMock = vi.mocked(loadAtlas);
const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

const COMMON_NAMES = [
  'tab_bg_on',
  'tab_bg_off',
  'tab_business',
  'tab_business_off',
  'tab_goals',
  'tab_goals_off',
  'tab_ranks',
  'tab_ranks_off',
  'tab_staff',
  'tab_staff_off',
  'tab_wallet',
  'tab_wallet_off',
  'bar_frame',
  'bar_fill_green',
  'bar_fill_blue',
  'bar_fill_ember',
  'timer_ring',
  'wait_pips',
  'cap_meter',
  'cap_full_pulse',
  'staff_frame_common',
  'staff_frame_rare',
  'staff_frame_epic',
  'staff_cashier',
  'staff_mechanic',
  'perk_coins',
  'perk_offline',
  'modal_9slice',
  'toast_9slice',
  'toast_ok',
  'toast_warn',
];

interface SpriteSize {
  w: number;
  h: number;
  frames?: number;
}

function sizedAtlas(overrides: Record<string, SpriteSize> = {}): Atlas {
  const atlas = makeAtlas(COMMON_NAMES);
  for (const [name, size] of Object.entries(overrides)) {
    const sprite = atlas.sprites[name];
    if (sprite) atlas.sprites[name] = { ...sprite, ...size };
  }
  return atlas;
}

function requireCanvas(root: ParentNode): HTMLCanvasElement {
  const canvas = root.querySelector('canvas');
  if (!canvas) throw new Error('Expected a canvas element');
  return canvas;
}

function drawnIn(root: ParentNode, atlas: Atlas): string[] {
  return [...root.querySelectorAll('canvas')].flatMap((canvas) => drawnSprites(canvas, atlas));
}

beforeEach(() => {
  clearAtlasHookCache();
  installCanvasMock();
  loadAtlasMock.mockReset();
});

afterEach(() => {
  cleanupCanvasMock();
});

const TAB_ITEMS = [
  { id: 'upgrades', label: 'Upgrades', iconOn: 'tab_business', iconOff: 'tab_business_off' },
  { id: 'daily', label: 'Daily', iconOn: 'tab_goals', iconOff: 'tab_goals_off' },
  { id: 'sprint', label: 'Sprint', iconOn: 'tab_ranks', iconOff: 'tab_ranks_off' },
  { id: 'crew', label: 'Crew', iconOn: 'tab_staff', iconOff: 'tab_staff_off' },
  { id: 'more', label: 'More', iconOn: 'tab_wallet', iconOff: 'tab_wallet_off' },
] as const;

describe('SpriteTabs', () => {
  it('renders an accessible tablist with roving tabindex, icons, ids and panels', async () => {
    const atlas = sizedAtlas({
      tab_bg_on: { w: 32, h: 24 },
      tab_bg_off: { w: 32, h: 24 },
      tab_business: { w: 16, h: 16 },
      tab_business_off: { w: 16, h: 16 },
      tab_goals: { w: 16, h: 16 },
      tab_goals_off: { w: 16, h: 16 },
      tab_ranks: { w: 16, h: 16 },
      tab_ranks_off: { w: 16, h: 16 },
      tab_staff: { w: 16, h: 16 },
      tab_staff_off: { w: 16, h: 16 },
      tab_wallet: { w: 16, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const onChange = vi.fn();
    const onKeyDown = vi.fn();
    const tabRef = vi.fn();
    render(
      <SpriteTabs
        items={TAB_ITEMS}
        value="upgrades"
        onChange={onChange}
        ariaLabel="Game sections"
        idPrefix="tab"
        panelId={(id) => `panel-${id}`}
        tabRef={tabRef}
        onKeyDown={onKeyDown}
      />,
    );

    const tablist = screen.getByRole('tablist', { name: 'Game sections' });
    expect(tablist).toHaveClass('sprite-tabs');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Upgrades',
      'Daily',
      'Sprint',
      'Crew',
      'More',
    ]);

    const selected = screen.getByRole('tab', { name: 'Upgrades' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected).toHaveAttribute('tabindex', '0');
    expect(selected).toHaveAttribute('id', 'tab-upgrades');
    expect(selected).toHaveAttribute('aria-controls', 'panel-upgrades');
    expect(selected).toHaveClass('sprite-tab', 'min-h-[44px]');

    const daily = screen.getByRole('tab', { name: 'Daily' });
    expect(daily).toHaveAttribute('aria-selected', 'false');
    expect(daily).toHaveAttribute('tabindex', '-1');
    expect(daily).toHaveAttribute('id', 'tab-daily');
    expect(daily).not.toHaveAttribute('aria-controls');
    expect(tabRef).toHaveBeenCalledTimes(5);

    await waitFor(() => {
      expect(drawnIn(selected, atlas)).toContain('tab_business');
      expect(drawnIn(selected, atlas)).toContain('tab_bg_on');
      expect(drawnIn(daily, atlas)).toContain('tab_goals_off');
      expect(drawnIn(daily, atlas)).toContain('tab_bg_off');
    });
    expect(drawnIn(selected, atlas).filter((name) => name === 'tab_bg_on')).toHaveLength(9);

    fireEvent.click(daily);
    expect(onChange).toHaveBeenCalledWith('daily');

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it('renders a badge only when count > 0 and uses the badge label formatter', () => {
    const atlas = sizedAtlas({
      tab_bg_on: { w: 32, h: 24 },
      tab_bg_off: { w: 32, h: 24 },
      tab_goals: { w: 16, h: 16 },
      tab_goals_off: { w: 16, h: 16 },
      tab_staff: { w: 16, h: 16 },
      tab_staff_off: { w: 16, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const items = [
      { id: 'daily', label: 'Daily', iconOn: 'tab_goals', iconOff: 'tab_goals_off', badge: 2 },
      { id: 'crew', label: 'Crew', iconOn: 'tab_staff', iconOff: 'tab_staff_off', badge: 0 },
    ] as const;
    render(
      <SpriteTabs items={items} value="crew" onChange={() => undefined} ariaLabel="Game sections" />,
    );

    const daily = screen.getByRole('tab', { name: /Daily/ });
    expect(within(daily).getByLabelText('2 claimable')).toBeInTheDocument();
    const crew = screen.getByRole('tab', { name: 'Crew' });
    expect(crew.querySelector('[aria-label$="claimable"]')).toBeNull();
  });

  it('keeps the sprite-tab and focus-visible CSS rules with their colours', () => {
    expect(indexCss).toContain(".sprite-tab[aria-selected='true']");
    expect(indexCss).toContain(".sprite-tab[aria-selected='false']");
    expect(indexCss).toContain('.sprite-tab:focus-visible');
    expect(indexCss).toMatch(/\.sprite-tab\[aria-selected='true'\]\s*\{[^}]*#4267b8/);
    expect(indexCss).toMatch(/\.sprite-tab\[aria-selected='false'\]\s*\{[^}]*#342c54/);
    expect(indexCss).toMatch(/\.sprite-tab:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--sprite-cream\)[^}]*outline-offset:\s*-3px/);
  });
});

describe('SpriteBar progress', () => {
  it('exposes progressbar semantics and draws the frame plus green fill by default', async () => {
    const atlas = sizedAtlas({
      bar_frame: { w: 16, h: 8 },
      bar_fill_green: { w: 8, h: 4 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteBar value={50} max={100} label="Quota" />);
    const bar = screen.getByRole('progressbar', { name: 'Quota' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(bar).toHaveAttribute('data-kind', 'progress');
    expect(bar).toHaveAttribute('data-tone', 'green');
    expect(bar).toHaveClass('sprite-bar', 'h-4', 'w-full');
    expect(bar.textContent).toBe('');

    const canvas = requireCanvas(container);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas).filter((name) => name === 'bar_frame')).toHaveLength(9);
      expect(drawnSprites(canvas, atlas)).toContain('bar_fill_green');
    });
  });

  it('clamps out-of-range and non-finite values', () => {
    loadAtlasMock.mockResolvedValue(sizedAtlas({ bar_frame: { w: 16, h: 8 } }));
    const { rerender } = render(<SpriteBar value={150} max={100} label="Over" />);
    expect(screen.getByRole('progressbar', { name: 'Over' })).toHaveAttribute('aria-valuenow', '100');
    rerender(<SpriteBar value={-5} max={100} label="Under" />);
    expect(screen.getByRole('progressbar', { name: 'Under' })).toHaveAttribute('aria-valuenow', '0');
    rerender(<SpriteBar value={Number.NaN} max={100} label="NaN" />);
    expect(screen.getByRole('progressbar', { name: 'NaN' })).toHaveAttribute('aria-valuenow', '0');
    rerender(<SpriteBar value={5} max={0} label="Zero" />);
    expect(screen.getByRole('progressbar', { name: 'Zero' })).toHaveAttribute('aria-valuenow', '0');
  });

  it('draws the half-width fill at pixel-aligned inner bounds', async () => {
    const atlas = sizedAtlas({
      bar_frame: { w: 16, h: 8 },
      bar_fill_green: { w: 8, h: 4 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteBar value={50} max={100} label="Half" />);
    const canvas = requireCanvas(container);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toContain('bar_fill_green');
    });
    const fillCall = recordingContext(canvas).drawImageCalls.find((call) => {
      const sprite = atlas.sprites['bar_fill_green'];
      return sprite !== undefined && call.sx === sprite.x && call.sy === sprite.y;
    });
    // Box 320x120, scale 3, 2*scale inset -> inner 308x108; half = floor(308*0.5/3)*3 = 153.
    expect(fillCall).toMatchObject({ dx: 6, dy: 6, dw: 153, dh: 108 });
  });

  it('uses blue and ember fill sprites for those tones', async () => {
    const atlas = sizedAtlas({
      bar_frame: { w: 16, h: 8 },
      bar_fill_blue: { w: 8, h: 4 },
      bar_fill_ember: { w: 8, h: 4 },
      bar_fill_green: { w: 8, h: 4 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container, rerender } = render(
      <SpriteBar value={10} max={100} label="Blue" tone="blue" />,
    );
    await waitFor(() => {
      expect(drawnSprites(requireCanvas(container), atlas)).toContain('bar_fill_blue');
    });
    expect(screen.getByRole('progressbar', { name: 'Blue' })).toHaveAttribute('data-tone', 'blue');
    recordingContext(requireCanvas(container)).resetCalls();
    rerender(<SpriteBar value={10} max={100} label="Ember" tone="ember" />);
    await waitFor(() => {
      expect(drawnSprites(requireCanvas(container), atlas)).toContain('bar_fill_ember');
    });
    expect(drawnSprites(requireCanvas(container), atlas)).not.toContain('bar_fill_green');
  });

  it('draws the frame but no fill at zero', async () => {
    const atlas = sizedAtlas({
      bar_frame: { w: 16, h: 8 },
      bar_fill_green: { w: 8, h: 4 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteBar value={0} max={100} label="Empty" />);
    const canvas = requireCanvas(container);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas).filter((name) => name === 'bar_frame')).toHaveLength(9);
    });
    expect(drawnSprites(canvas, atlas)).not.toContain('bar_fill_green');
  });
});

describe('SpriteBar frame kinds', () => {
  function drawCallsFor(container: ParentNode) {
    return recordingContext(requireCanvas(container)).drawImageCalls;
  }

  it('timer draws timer_ring with the frame for the ratio', async () => {
    const atlas = sizedAtlas({ timer_ring: { w: 24, h: 24, frames: 13 } });
    loadAtlasMock.mockResolvedValue(atlas);
    const sprite = atlas.sprites['timer_ring'];
    if (!sprite) throw new Error('timer_ring fixture missing');
    const { container, rerender } = render(
      <SpriteBar kind="timer" value={75} max={100} label="Sprint timer" />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Sprint timer' });
    expect(bar).toHaveAttribute('data-kind', 'timer');
    expect(bar).toHaveClass('h-10', 'w-10');

    await waitFor(() => {
      expect(drawCallsFor(container).some((call) => call.sx === sprite.x + 9 * sprite.w)).toBe(
        true,
      );
    });
    const calls = drawCallsFor(container);
    const frameCall = calls.find((call) => call.sx === sprite.x + 9 * sprite.w);
    expect(frameCall).toMatchObject({ sx: sprite.x + 9 * sprite.w, sy: sprite.y, sw: 24, sh: 24 });

    rerender(<SpriteBar kind="timer" value={0} max={100} label="Sprint timer" />);
    await waitFor(() => {
      expect(drawCallsFor(container).some((call) => call.sx === sprite.x)).toBe(true);
    });
    rerender(<SpriteBar kind="timer" value={100} max={100} label="Sprint timer" />);
    await waitFor(() => {
      expect(drawCallsFor(container).some((call) => call.sx === sprite.x + 12 * sprite.w)).toBe(
        true,
      );
    });
  });

  it('pips draws wait_pips frame for the ratio', async () => {
    const atlas = sizedAtlas({ wait_pips: { w: 56, h: 16, frames: 4 } });
    loadAtlasMock.mockResolvedValue(atlas);
    const sprite = atlas.sprites['wait_pips'];
    if (!sprite) throw new Error('wait_pips fixture missing');
    const { container } = render(<SpriteBar kind="pips" value={50} max={100} label="Round quota" />);
    const bar = screen.getByRole('progressbar', { name: 'Round quota' });
    expect(bar).toHaveAttribute('data-kind', 'pips');

    await waitFor(() => {
      expect(drawCallsFor(container).some((call) => call.sx === sprite.x + 2 * sprite.w)).toBe(
        true,
      );
    });
  });

  it('cap draws cap_meter frames and pulses at full', async () => {
    const atlas = sizedAtlas({
      cap_meter: { w: 80, h: 16, frames: 9 },
      cap_full_pulse: { w: 80, h: 16, frames: 2 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const meter = atlas.sprites['cap_meter'];
    const pulse = atlas.sprites['cap_full_pulse'];
    if (!meter || !pulse) throw new Error('cap fixtures missing');
    const { container, rerender } = render(<SpriteBar kind="cap" value={50} max={100} label="Cap" />);
    await waitFor(() => {
      expect(drawCallsFor(container).some((call) => call.sx === meter.x + 4 * meter.w)).toBe(
        true,
      );
    });
    expect(
      drawCallsFor(container).some(
        (call) =>
          call.sx === pulse.x && call.sy === pulse.y && call.sw === pulse.w && call.sh === pulse.h,
      ),
    ).toBe(false);

    rerender(<SpriteBar kind="cap" value={100} max={100} label="Cap" />);
    await waitFor(() => {
      const calls = drawCallsFor(container);
      expect(calls.some((call) => call.sx === meter.x + 8 * meter.w)).toBe(true);
      expect(
        calls.some(
          (call) =>
            call.sx === pulse.x && call.sy === pulse.y && call.sw === pulse.w && call.sh === pulse.h,
        ),
      ).toBe(true);
    });
  });
});

describe('SpriteStaffCard', () => {
  it('composites the frame, staff and perk sprites at the logical offsets at 2x', async () => {
    const atlas = sizedAtlas({
      staff_frame_common: { w: 24, h: 32 },
      staff_cashier: { w: 16, h: 24, frames: 2 },
      perk_coins: { w: 9, h: 9 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteStaffCard staffId="cashier" rarity="common" perk="coins" />);

    const canvas = await waitFor(() => requireCanvas(container));
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas.width).toBe(48);
    expect(canvas.height).toBe(64);
    expect(canvas).toHaveAttribute('data-sprites', 'staff_frame_common staff_cashier perk_coins');

    await waitFor(() => {
      const names = drawnSprites(canvas, atlas);
      expect(names).toEqual(['staff_frame_common', 'staff_cashier', 'perk_coins']);
    });
    const calls = recordingContext(canvas).drawImageCalls;
    expect(calls[0]).toMatchObject({ dx: 0, dy: 0 });
    expect(calls[1]).toMatchObject({ dx: 8, dy: 6 });
    expect(calls[2]).toMatchObject({ dx: 28, dy: 44 });
  });

  it('uses the epic frame and the requested perk sprite', async () => {
    const atlas = sizedAtlas({
      staff_frame_epic: { w: 24, h: 32 },
      staff_mechanic: { w: 16, h: 24, frames: 2 },
      perk_offline: { w: 9, h: 9 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <SpriteStaffCard staffId="mechanic" rarity="epic" perk="offline" scale={3} />,
    );
    const canvas = await waitFor(() => requireCanvas(container));
    expect(canvas.width).toBe(72);
    expect(canvas.height).toBe(96);
    expect(canvas).toHaveAttribute('data-sprites', 'staff_frame_epic staff_mechanic perk_offline');
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toEqual([
        'staff_frame_epic',
        'staff_mechanic',
        'perk_offline',
      ]);
    });
    const calls = recordingContext(canvas).drawImageCalls;
    expect(calls[1]).toMatchObject({ dx: 12, dy: 9 });
    expect(calls[2]).toMatchObject({ dx: 42, dy: 66 });
  });
});

describe('SpriteModal', () => {
  it('renders children and forwards dialog attributes over a modal nine-slice', async () => {
    const atlas = sizedAtlas({ modal_9slice: { w: 32, h: 32 } });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <SpriteModal role="dialog" aria-modal="true" aria-labelledby="dlg-title" className="extra">
        <h2 id="dlg-title">Pause</h2>
        <p>Body copy</p>
      </SpriteModal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Pause' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'dlg-title');
    expect(dialog).toHaveAttribute('class', expect.stringContaining('sprite-modal'));
    expect(dialog).toHaveClass('relative', 'isolate', 'extra');
    expect(screen.getByText('Body copy')).toBeVisible();
    expect(within(dialog).getByText('Body copy').closest('canvas')).toBeNull();

    const canvas = requireCanvas(container);
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas).filter((name) => name === 'modal_9slice')).toHaveLength(9);
    });
    const sprite = atlas.sprites['modal_9slice'];
    if (!sprite) throw new Error('modal_9slice fixture missing');
    const calls = recordingContext(canvas).drawImageCalls;
    expect(calls[0]).toMatchObject({ sx: sprite.x, sy: sprite.y, sw: 6, sh: 6 });
    expect(calls[8]).toMatchObject({ sx: sprite.x + 26, sy: sprite.y + 26, sw: 6, sh: 6 });
  });
});

describe('SpriteToast', () => {
  it('draws the warn icon and nine-slice frame for warn toasts', async () => {
    const atlas = sizedAtlas({
      toast_9slice: { w: 24, h: 24 },
      toast_ok: { w: 16, h: 16 },
      toast_warn: { w: 16, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <SpriteToast tone="warn">
        <span>Storage full</span>
      </SpriteToast>,
    );
    expect(screen.getByText('Storage full')).toBeVisible();
    await waitFor(() => {
      const names = drawnIn(container, atlas);
      expect(names).toContain('toast_warn');
      expect(names.filter((name) => name === 'toast_9slice')).toHaveLength(9);
    });
    expect(drawnIn(container, atlas)).not.toContain('toast_ok');
  });

  it('draws the ok icon for success and info toasts', async () => {
    const atlas = sizedAtlas({
      toast_9slice: { w: 24, h: 24 },
      toast_ok: { w: 16, h: 16 },
      toast_warn: { w: 16, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container, rerender } = render(
      <SpriteToast tone="success">
        <span>Saved</span>
      </SpriteToast>,
    );
    await waitFor(() => {
      expect(drawnIn(container, atlas)).toContain('toast_ok');
    });
    rerender(
      <SpriteToast tone="info">
        <span>Heads up</span>
      </SpriteToast>,
    );
    await waitFor(() => {
      expect(drawnIn(container, atlas)).toContain('toast_ok');
    });
    expect(drawnIn(container, atlas)).not.toContain('toast_warn');
  });
});
