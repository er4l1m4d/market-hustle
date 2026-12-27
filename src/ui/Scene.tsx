/**
 * The living city: parallax backdrop, the player's businesses and the
 * customer simulation, cover-fitted into whatever box it is given.
 */
import { useEffect, useRef } from 'react';
import { loadAtlas, loadCustomersMeta, type Atlas, type CustomersMeta } from '../art/atlas';
import { drawCityBackground, drawCityDynamic, drawSprite, heroTierFromLevels } from '../art/cityStage';
import { advanceCustomerSim, createCustomerSim } from '../art/customerSim';
import { CITY_DEFS } from '../game/config';

const SIDE_SLOTS = [24, 124, 0, 148, 74] as const;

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
  const live = useRef({ levels, reduceMotion, flashUntil: 0, total: 0 });

  useEffect(() => {
    const total = levels.reduce((a, b) => a + b, 0);
    if (total > live.current.total) live.current.flashUntil = performance.now() + 350;
    live.current = { ...live.current, levels, reduceMotion, total };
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
          const { levels: lv, reduceMotion: still, flashUntil } = live.current;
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
          const s = Math.max(1, Math.ceil(Math.max(w / 180, h / 320)));
          const x = Math.round((w - 180 * s) / 2);
          const y = Math.round(Math.min(0, Math.max(h - 320 * s, h * 0.5 - 172 * s)));
          ctx.setTransform(s, 0, 0, s, x, y);
          ctx.imageSmoothingEnabled = false;

          const hero = heroTierFromLevels([...lv]);
          const base = createCustomerSim(meta, {
            businessId: def.businessIds[hero.tier] ?? 'street_stand',
            heroLevel: hero.level,
            reduceMotion: still,
          });
          const { sim } = advanceCustomerSim(base, elapsed);
          const input = {
            common,
            city,
            cityIndex,
            heroTier: hero.tier,
            heroOwned: true,
            flash: now < flashUntil,
            sim,
          };
          drawCityBackground(ctx, input);
          // Every other business you own joins the street.
          let slot = 0;
          lv.forEach((level, tier) => {
            const at = SIDE_SLOTS[slot];
            if (tier === hero.tier || level <= 0 || at === undefined) return;
            drawSprite(ctx, city, `${String(def.businessIds[tier])}_icon`, at, at === 74 ? 108 : 166);
            slot += 1;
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
