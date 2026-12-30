/**
 * The living city: parallax backdrop, the player's businesses on their own
 * plots and the customer simulation, fitted into whatever box it is given.
 *
 * The canvas pauses while its tab is hidden and renders only on state changes
 * when reduced motion is enabled.
 */
import { useEffect, useRef } from 'react';
import { loadAtlas, loadCustomersMeta, type Atlas, type CustomersMeta } from '../art/atlas';
import { drawCityBackground, drawCityDynamic, heroTierFromLevels, STAGE_HEIGHT, STAGE_WIDTH } from '../art/cityStage';
import { advanceCustomerSim, createCustomerSim } from '../art/customerSim';
import { drawDust, drawHarbourLife, drawStreet, STREET_FLOOR_Y, STREET_SLOTS_X } from '../art/street';
import { CITY_DEFS } from '../game/config';
import { useGameEvents } from '../store/useGame';

const FLASH_MS = 350;
const DUST_MS = 500;
const SQUASH_MS = 220;
/** Art pixels from the top of the back row down to the bottom of the stage. */
const STREET_HEIGHT = 172;

export function Scene({
  cityIndex,
  levels,
  reduceMotion,
  topInset = 0,
}: {
  cityIndex: number;
  levels: readonly number[];
  reduceMotion: boolean;
  /** CSS pixels at the top covered by overlaid controls. */
  topInset?: number | undefined;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const redrawRef = useRef<((now: number) => void) | null>(null);
  const live = useRef({ levels, reduceMotion, boughtAt: 0, boughtTier: -1, tappedAt: 0, elapsedMs: 0 });

  useGameEvents((event) => {
    if (event.type === 'tap') live.current = { ...live.current, tappedAt: performance.now() };
  });

  useEffect(() => {
    const before = live.current.levels;
    const bought = levels.findIndex((level, tier) => level > (before[tier] ?? 0));
    const flash = bought >= 0 ? { boughtTier: bought, boughtAt: performance.now() } : {};
    live.current = { ...live.current, ...flash, levels, reduceMotion };
    if (reduceMotion) redrawRef.current?.(performance.now());
  }, [levels, reduceMotion]);

  useEffect(() => {
    const def = CITY_DEFS[cityIndex] ?? CITY_DEFS[0];
    let frame = 0;
    let stopped = false;
    let assetsReady = false;
    let assets: { common: Atlas; city: Atlas; meta: CustomersMeta } | null = null;
    let last = performance.now();

    const schedule = () => {
      if (stopped || !assetsReady || document.hidden || live.current.reduceMotion || frame !== 0) return;
      frame = requestAnimationFrame(draw);
    };

    const draw = (now: number) => {
      frame = 0;
      if (stopped || document.hidden) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        schedule();
        return;
      }

      const loaded = assets;
      if (!loaded) return;
      const state = live.current;
      if (!state.reduceMotion) state.elapsedMs += Math.min(100, Math.max(0, now - last));
      last = now;
      const elapsed = state.elapsedMs;

      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) {
        schedule();
        return;
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // Whole-number scale that keeps all six plots in view, pinned to the road.
      const room = h - topInset * dpr;
      const s = Math.max(1, Math.floor(Math.min(w / STAGE_WIDTH, room / STREET_HEIGHT)));
      const x = Math.round((w - STAGE_WIDTH * s) / 2);
      const y = h - STAGE_HEIGHT * s;

      const hero = heroTierFromLevels([...state.levels]);
      const base = createCustomerSim(
        { ...loaded.meta, floor_y: STREET_FLOOR_Y, slots_x: STREET_SLOTS_X },
        {
          businessId: def.businessIds[hero.tier] ?? 'street_stand',
          heroLevel: hero.level,
          reduceMotion: state.reduceMotion,
        },
      );
      const { sim } = advanceCustomerSim(base, elapsed);
      const input = {
        common: loaded.common,
        city: loaded.city,
        cityIndex,
        heroTier: hero.tier,
        heroOwned: true,
        hideHero: true,
        flash: false,
        sim,
      };

      // Sky behind everything, then the backdrop repeated to fill wide boxes.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#4f93bd';
      ctx.fillRect(0, 0, w, h);
      const extra = Math.ceil(Math.max(0, x) / (STAGE_WIDTH * s));
      for (let col = -extra; col <= extra; col += 1) {
        ctx.setTransform(s, 0, 0, s, x + col * STAGE_WIDTH * s, y);
        drawCityBackground(ctx, input);
      }
      ctx.setTransform(s, 0, 0, s, x, y);
      if (def.atlasKey === 'brightport') drawHarbourLife(ctx, elapsed, state.reduceMotion);
      const sinceBuy = now - state.boughtAt;
      drawStreet(ctx, loaded.city, def.businessIds, state.levels, {
        elapsedMs: elapsed,
        still: state.reduceMotion,
        flashTier: sinceBuy < FLASH_MS ? state.boughtTier : -1,
        squashTier: hero.tier,
        squash: Math.max(0, Math.sin((Math.PI * (now - state.tappedAt)) / SQUASH_MS)) * (now - state.tappedAt < SQUASH_MS ? 1 : 0),
      });
      drawCityDynamic(ctx, input);
      if (!state.reduceMotion) drawDust(ctx, state.boughtTier, sinceBuy / DUST_MS);

      schedule();
    };

    redrawRef.current = draw;

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      // Do not advance the simulation by the time spent in a background tab.
      last = performance.now();
      draw(last);
    };

    const onResize = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (assetsReady && !document.hidden) draw(performance.now());
    };
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
    if (canvasRef.current) resizeObserver?.observe(canvasRef.current);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize);
    Promise.all([loadAtlas('common'), loadAtlas(def.atlasKey), loadCustomersMeta()])
      .then(([loadedCommon, loadedCity, meta]: [Atlas, Atlas, CustomersMeta]) => {
        if (stopped) return;
        assets = { common: loadedCommon, city: loadedCity, meta };
        assetsReady = true;
        draw(performance.now());
      })
      .catch(() => undefined);

    return () => {
      stopped = true;
      if (redrawRef.current === draw) redrawRef.current = null;
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [cityIndex, reduceMotion, topInset]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pixel absolute inset-0 h-full w-full" />;
}
