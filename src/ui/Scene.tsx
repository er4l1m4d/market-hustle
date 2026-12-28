/**
 * The living city: parallax backdrop, the player's businesses on their own
 * plots and the customer simulation, fitted into whatever box it is given.
 */
import { useEffect, useRef } from 'react';
import { loadAtlas, loadCustomersMeta, type Atlas, type CustomersMeta } from '../art/atlas';
import { drawCityBackground, drawCityDynamic, heroTierFromLevels, STAGE_HEIGHT, STAGE_WIDTH } from '../art/cityStage';
import { advanceCustomerSim, createCustomerSim } from '../art/customerSim';
import { drawHarbourLife, drawStreet, MIN_VIEW_HEIGHT, STREET_FLOOR_Y, STREET_SLOTS_X } from '../art/street';
import { CITY_DEFS } from '../game/config';

export function Scene({
  cityIndex,
  levels,
  reduceMotion,
}: {
  cityIndex: number;
  levels: readonly number[];
  reduceMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ levels, reduceMotion, flashUntil: 0, flashTier: -1 });

  useEffect(() => {
    const before = live.current.levels;
    const bought = levels.findIndex((level, tier) => level > (before[tier] ?? 0));
    const flash = bought >= 0 ? { flashTier: bought, flashUntil: performance.now() + 350 } : {};
    live.current = { ...live.current, ...flash, levels, reduceMotion };
  }, [levels, reduceMotion]);

  useEffect(() => {
    const def = CITY_DEFS[cityIndex] ?? CITY_DEFS[0];
    let frame = 0;
    let stopped = false;

    Promise.all([loadAtlas('common'), loadAtlas(def.atlasKey), loadCustomersMeta()])
      .then(([common, city, meta]: [Atlas, Atlas, CustomersMeta]) => {
        if (stopped) return;
        let elapsed = 0;
        let last = performance.now();
        const draw = (now: number) => {
          frame = requestAnimationFrame(draw);
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (!canvas || !ctx) return;
          const { levels: lv, reduceMotion: still, flashUntil, flashTier } = live.current;
          if (!still) elapsed += Math.min(100, now - last);
          last = now;

          const dpr = Math.min(3, window.devicePixelRatio || 1);
          const w = Math.round(canvas.clientWidth * dpr);
          const h = Math.round(canvas.clientHeight * dpr);
          if (!w || !h) return;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          // Whole-number scale that keeps all six plots in view, pinned to the road.
          const s = Math.max(1, Math.floor(Math.min(w / STAGE_WIDTH, h / MIN_VIEW_HEIGHT)));
          const x = Math.round((w - STAGE_WIDTH * s) / 2);
          const y = h - STAGE_HEIGHT * s;

          const hero = heroTierFromLevels([...lv]);
          const base = createCustomerSim(
            { ...meta, floor_y: STREET_FLOOR_Y, slots_x: STREET_SLOTS_X },
            {
              businessId: def.businessIds[hero.tier] ?? 'street_stand',
              heroLevel: hero.level,
              reduceMotion: still,
            },
          );
          const { sim } = advanceCustomerSim(base, elapsed);
          const input = {
            common,
            city,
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
          if (def.atlasKey === 'brightport') drawHarbourLife(ctx, elapsed, still);
          drawStreet(ctx, city, def.businessIds, lv, {
            elapsedMs: elapsed,
            still,
            flashTier: now < flashUntil ? flashTier : -1,
          });
          drawCityDynamic(ctx, input);
        };
        frame = requestAnimationFrame(draw);
      })
      .catch(() => undefined);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [cityIndex]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pixel absolute inset-0 h-full w-full" />;
}
