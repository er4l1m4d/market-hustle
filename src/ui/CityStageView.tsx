/**
 * Canvas city stage: integer 2x/3x scaling from the container width, real
 * rAF customer animation (paused while hidden), purchase flashes, relocation
 * wipe/banner, pay particles, and a readable fallback when art fails to load.
 */

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  loadAtlas,
  loadCustomersMeta,
  type Atlas,
  type CustomersMeta,
} from '../art/atlas';
import {
  drawCityStage,
  heroTierFromLevels,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type CityStageInput,
  type StageParticle,
} from '../art/cityStage';
import { advanceCustomerSim, createCustomerSim, type CustomerSim } from '../art/customerSim';
import { CITY_DEFS } from '../game/config';
import { resolveCity } from '../game/relocation';
import { useGameEvents, useGameSelector, useGameStore } from '../store/useGame';

export interface CityStageViewProps {
  mode?: 'main' | 'sprint';
}

interface LoadedAssets {
  common: Atlas;
  city: Atlas;
  meta: CustomersMeta;
}

const WIDE_BREAKPOINT = 540;

export function CityStageView({ mode = 'main' }: CityStageViewProps) {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const runtimeVisible = useGameSelector((snapshot) => snapshot.runtime.visible);
  const sprint = useGameSelector((snapshot) => snapshot.runtime.sprint);
  const reduceMotion = save.settings.reduceMotion;

  const city = resolveCity(save.economy.relocationCount);
  const cityDef = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];
  const levels = mode === 'sprint' && sprint !== null ? sprint.round.levels : save.economy.levels;
  const hero = heroTierFromLevels(levels);
  const heroName = cityDef.businessNames[hero.tier] ?? 'Business';
  const heroBusinessId = cityDef.businessIds[hero.tier] ?? 'street_stand';
  const stageLabel =
    mode === 'sprint'
      ? `${city.name} Sprint market: ${heroName} level ${String(hero.level)} (temporary Sprint store)`
      : `${city.name} market: ${heroName} level ${String(hero.level)}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState<2 | 3>(2);
  const [assets, setAssets] = useState<LoadedAssets | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [wipeText, setWipeText] = useState<string | null>(null);

  // Asset promises are memoized per mounted stage (common/meta survive a
  // city change); loadAtlas itself caches resolved atlases.
  const promiseCacheRef = useRef<Map<string, Promise<unknown>>>(new Map());

  const simRef = useRef<CustomerSim | null>(null);
  const particlesRef = useRef<StageParticle[]>([]);
  const flashUntilRef = useRef(0);
  const bannerRef = useRef<{ text: string; until: number } | null>(null);
  const assetsRef = useRef<LoadedAssets | null>(null);
  const stateRef = useRef({
    cityIndex: city.cityIndex,
    heroTier: hero.tier,
    heroOwned: hero.owned,
    businessId: heroBusinessId,
    heroLevel: hero.level,
    reduceMotion,
    scale,
  });
  useEffect(() => {
    stateRef.current = {
      cityIndex: city.cityIndex,
      heroTier: hero.tier,
      heroOwned: hero.owned,
      businessId: heroBusinessId,
      heroLevel: hero.level,
      reduceMotion,
      scale,
    };
  });

  // --- Container measurement: integer scale only. -------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    const applyWidth = (width: number): void => {
      setScale(width >= WIDE_BREAKPOINT ? 3 : 2);
    };
    applyWidth(container.clientWidth);
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry !== undefined) applyWidth(entry.contentRect.width);
      });
      observer.observe(container);
      return () => {
        observer.disconnect();
      };
    }
    const onResize = (): void => {
      applyWidth(container.clientWidth);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // --- Asset loading. -------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    const cache = promiseCacheRef.current;
    const memoized = <T,>(key: string, load: () => Promise<T>): Promise<T> => {
      const existing = cache.get(key);
      if (existing !== undefined) return existing as Promise<T>;
      const pending = load();
      cache.set(key, pending);
      // A rejection must not poison later mounts of this stage instance.
      pending.catch(() => {
        if (cache.get(key) === pending) cache.delete(key);
      });
      return pending;
    };

    const load = async (): Promise<void> => {
      try {
        const [common, cityAtlas, meta] = await Promise.all([
          memoized('common', () => loadAtlas('common')),
          memoized(`city:${city.atlasKey}`, () => loadAtlas(city.atlasKey)),
          memoized('customers', () => loadCustomersMeta()),
        ]);
        if (cancelled) return;
        const next: LoadedAssets = { common, city: cityAtlas, meta };
        assetsRef.current = next;
        setAssets(next);
        setLoadFailed(false);
      } catch {
        if (cancelled) return;
        setLoadFailed(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [city.atlasKey]);

  // --- Event reactions: flash, wipe/banner. ---------------------------------
  useGameEvents((event) => {
    const reduced = stateRef.current.reduceMotion;
    if (event.type === 'purchase') {
      if (event.sprint !== (mode === 'sprint')) return;
      if (!reduced) flashUntilRef.current = performance.now() + 300;
    } else if (event.type === 'unlock') {
      if (mode !== 'main') return;
      if (!reduced) flashUntilRef.current = performance.now() + 300;
    } else if (event.type === 'relocation' && mode === 'main' && !reduced) {
      bannerRef.current = { text: event.toCity, until: performance.now() + 1800 };
      setWipeText(event.toCity);
    }
  });

  useEffect(() => {
    if (wipeText === null) return;
    const timer = setTimeout(() => {
      setWipeText(null);
    }, 900);
    return () => {
      clearTimeout(timer);
    };
  }, [wipeText]);

  // --- Drawing. ---------------------------------------------------------------
  const drawFrame = (timestamp: number, deltaMs: number): void => {
    const loaded = assetsRef.current;
    const canvas = canvasRef.current;
    if (loaded === null || canvas === null) return;
    const context = canvas.getContext('2d');
    if (context === null) return;

    const current = stateRef.current;
    if (
      simRef.current === null ||
      simRef.current.businessId !== current.businessId ||
      simRef.current.reduceMotion !== current.reduceMotion
    ) {
      const created = createCustomerSim(loaded.meta, {
        businessId: current.businessId,
        heroLevel: current.heroLevel,
        reduceMotion: current.reduceMotion,
      });
      simRef.current =
        simRef.current === null ? created : { ...created, elapsedMs: simRef.current.elapsedMs };
    }
    let sim = simRef.current;
    if (!current.reduceMotion && deltaMs > 0) {
      const advanced = advanceCustomerSim(sim, deltaMs);
      sim = advanced.sim;
      simRef.current = sim;
      if (advanced.payCount > 0) {
        for (let i = 0; i < advanced.payCount; i += 1) {
          particlesRef.current.push({ x: 90, y: loaded.meta.floor_y - 26, age: 0 });
        }
      }
    }

    if (!current.reduceMotion && particlesRef.current.length > 0) {
      particlesRef.current = particlesRef.current
        .map((particle) => ({
          x: particle.x + deltaMs * 0.02,
          y: particle.y - deltaMs * 0.03,
          age: particle.age + deltaMs,
        }))
        .filter((particle) => particle.age < 600);
    }

    const flash = !current.reduceMotion && timestamp < flashUntilRef.current;
    const banner =
      !current.reduceMotion &&
      bannerRef.current !== null &&
      timestamp < bannerRef.current.until
        ? {
            text: bannerRef.current.text,
            alpha: Math.max(0, Math.min(1, (bannerRef.current.until - timestamp) / 1800)),
          }
        : undefined;

    context.imageSmoothingEnabled = false;
    if (typeof context.setTransform === 'function') {
      context.setTransform(current.scale, 0, 0, current.scale, 0, 0);
    }
    const input: CityStageInput = {
      common: loaded.common,
      city: loaded.city,
      cityIndex: current.cityIndex,
      heroTier: current.heroTier,
      heroOwned: current.heroOwned,
      flash,
      sim,
      ...(banner !== undefined ? { banner } : {}),
      ...(current.reduceMotion ? {} : { particles: particlesRef.current }),
    };
    drawCityStage(context, input);
  };

  // --- Animation loop (or one static reduced-motion frame). ------------------
  useEffect(() => {
    if (assets === null) return;
    const isHidden = (): boolean =>
      !runtimeVisible || document.visibilityState === 'hidden';

    let rafId = 0;
    let running = false;
    let lastTimestamp: number | null = null;
    const loop = (timestamp: number): void => {
      const delta = lastTimestamp === null ? 0 : Math.min(100, Math.max(0, timestamp - lastTimestamp));
      lastTimestamp = timestamp;
      drawFrame(timestamp, delta);
      rafId = requestAnimationFrame(loop);
    };
    const start = (): void => {
      if (running || reduceMotion || isHidden()) return;
      running = true;
      lastTimestamp = null;
      rafId = requestAnimationFrame(loop);
    };
    const stop = (): void => {
      if (running) {
        cancelAnimationFrame(rafId);
        running = false;
      }
      lastTimestamp = null;
    };
    const onVisibility = (): void => {
      if (isHidden()) {
        stop();
      } else {
        start();
      }
    };
    // Registered regardless of the initial hidden state so a stage mounted
    // while hidden still starts animating when the document becomes visible.
    document.addEventListener('visibilitychange', onVisibility);

    if (reduceMotion) {
      drawFrame(performance.now(), 0);
    } else {
      start();
    }
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // drawFrame reads all mutable state through refs, so the loop is keyed
    // only by the inputs that must restart it.
  }, [assets, reduceMotion, runtimeVisible, scale, hero.tier, hero.level, city.cityIndex]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    // Only direct canvas taps count (margins/fallback panel/backgrounds do not).
    if (event.target !== event.currentTarget) return;
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, select, textarea')) {
      return;
    }
    if (mode === 'sprint') {
      store.tapSprint();
    } else {
      store.tapMain(undefined, 'stage');
    }
  };

  return (
    <div ref={containerRef} className="stage-wrap w-full px-0" data-testid="stage-container">
      <div className="relative mx-auto w-full" style={{ height: STAGE_HEIGHT * scale }}>
        {loadFailed ? (
          <div
            role="note"
            className="pixel-frame flex h-full items-center justify-center p-4 text-center font-bold"
          >
            Stage preview unavailable — controls still work
          </div>
        ) : assets !== null ? (
          <canvas
            ref={canvasRef}
            width={STAGE_WIDTH * scale}
            height={STAGE_HEIGHT * scale}
            role="img"
            aria-label={stageLabel}
            onPointerDown={handlePointerDown}
            className="pixelated mx-auto block"
            style={{
              width: STAGE_WIDTH * scale,
              height: STAGE_HEIGHT * scale,
              imageRendering: 'pixelated',
              flex: 'none',
            }}
          />
        ) : (
          <div className="pixel-frame h-full w-full" aria-hidden="true" />
        )}
        {wipeText !== null && !reduceMotion ? (
          <div
            data-testid="stage-wipe"
            className="stage-wipe pointer-events-none absolute inset-x-0 top-3 flex justify-center"
          >
            <span className="pixel-frame bg-gold px-4 py-2 text-lg font-extrabold">{wipeText}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
