/**
 * Full-viewport canvas city backdrop: integer 2x/3x scaling from the viewport,
 * city-atlas parallax backgrounds, real rAF customer animation (paused while
 * hidden, reduced motion, or a Sprint round is playing), purchase flashes,
 * relocation wipe/banner, pay particles, and a readable fallback when art
 * fails to load.
 */

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  loadAtlas,
  loadCustomersMeta,
  type Atlas,
  type CustomersMeta,
} from '../art/atlas';
import {
  drawBackdrop,
  fitBackdrop,
  heroTierFromLevels,
  type BackdropLayout,
  type CityStageInput,
  type StageParticle,
} from '../art/cityStage';
import { advanceCustomerSim, createCustomerSim, type CustomerSim } from '../art/customerSim';
import { CITY_DEFS } from '../game/config';
import { resolveCity } from '../game/relocation';
import { useGameEvents, useGameSelector, useGameStore } from '../store/useGame';

export interface CityBackdropProps {
  mode?: 'main' | 'sprint';
}

interface LoadedAssets {
  common: Atlas;
  city: Atlas;
  meta: CustomersMeta;
}

interface ViewportSize {
  width: number;
  height: number;
}

const FLASH_MS = 600;
const BANNER_MS = 1800;
const WIPE_TEXT_MS = 900;
const PARTICLE_LIFE_MS = 600;
/** city_wipe animates at 10 fps over 6 frames (100 ms per frame). */
const WIPE_FRAME_MS = 100;
const WIPE_FRAMES = 6;

function readViewport(): ViewportSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

function wipeFrame(elapsedMs: number): number {
  const raw = Math.floor(Math.max(0, elapsedMs) / WIPE_FRAME_MS) % WIPE_FRAMES;
  return raw < 0 ? raw + WIPE_FRAMES : raw;
}

export function CityBackdrop({ mode = 'main' }: CityBackdropProps) {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const runtimeVisible = useGameSelector((snapshot) => snapshot.runtime.visible);
  const sprint = useGameSelector((snapshot) => snapshot.runtime.sprint);
  const reduceMotion = save.settings.reduceMotion;
  const paused = sprint?.phase === 'playing';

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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>(readViewport);
  const [assets, setAssets] = useState<LoadedAssets | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [wipeText, setWipeText] = useState<string | null>(null);
  const layout = fitBackdrop(viewport.width, viewport.height);

  // Asset promises are memoized per mounted backdrop (common/meta survive a
  // city change); loadAtlas itself caches resolved atlases.
  const promiseCacheRef = useRef<Map<string, Promise<unknown>>>(new Map());

  const simRef = useRef<CustomerSim | null>(null);
  const particlesRef = useRef<StageParticle[]>([]);
  const flashUntilRef = useRef(0);
  const bannerRef = useRef<{ text: string; until: number } | null>(null);
  const wipeTextRef = useRef<string | null>(null);
  const wipeStartRef = useRef<number | null>(null);
  const assetsRef = useRef<LoadedAssets | null>(null);
  const layoutRef = useRef<BackdropLayout>(layout);
  const stateRef = useRef({
    cityIndex: city.cityIndex,
    heroTier: hero.tier,
    heroOwned: hero.owned,
    businessId: heroBusinessId,
    heroLevel: hero.level,
    reduceMotion,
  });
  useEffect(() => {
    layoutRef.current = layout;
    stateRef.current = {
      cityIndex: city.cityIndex,
      heroTier: hero.tier,
      heroOwned: hero.owned,
      businessId: heroBusinessId,
      heroLevel: hero.level,
      reduceMotion,
    };
  });

  // --- Viewport tracking. ---------------------------------------------------
  useEffect(() => {
    const update = (): void => {
      setViewport(readViewport());
    };
    window.addEventListener('resize', update);
    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      visualViewport?.removeEventListener('resize', update);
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
      // A rejection must not poison later mounts of this backdrop instance.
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
      if (!reduced) flashUntilRef.current = performance.now() + FLASH_MS;
    } else if (event.type === 'unlock') {
      if (mode !== 'main') return;
      if (!reduced) flashUntilRef.current = performance.now() + FLASH_MS;
    } else if (event.type === 'relocation' && mode === 'main' && !reduced) {
      const now = performance.now();
      bannerRef.current = { text: event.toCity, until: now + BANNER_MS };
      wipeStartRef.current = now;
      wipeTextRef.current = event.toCity;
      setWipeText(event.toCity);
    }
  });

  useEffect(() => {
    if (wipeText === null) return;
    const timer = setTimeout(() => {
      wipeTextRef.current = null;
      wipeStartRef.current = null;
      setWipeText(null);
    }, WIPE_TEXT_MS);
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
        .filter((particle) => particle.age < PARTICLE_LIFE_MS);
    }

    const flash = !current.reduceMotion && timestamp < flashUntilRef.current;
    const banner =
      !current.reduceMotion &&
      bannerRef.current !== null &&
      timestamp < bannerRef.current.until
        ? {
            text: bannerRef.current.text,
            alpha: Math.max(0, Math.min(1, (bannerRef.current.until - timestamp) / BANNER_MS)),
          }
        : undefined;
    const wipeStart = wipeStartRef.current;
    const wipe =
      !current.reduceMotion && wipeTextRef.current !== null && wipeStart !== null
        ? { frame: wipeFrame(timestamp - wipeStart) }
        : undefined;

    context.imageSmoothingEnabled = false;
    if (typeof context.setTransform === 'function') {
      const ratio = window.devicePixelRatio || 1;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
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
      ...(wipe !== undefined ? { wipe } : {}),
    };
    drawBackdrop(context, input, layoutRef.current);
  };

  // --- Animation loop (or one static reduced-motion/paused frame). -----------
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
      if (running || reduceMotion || paused || isHidden()) return;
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
    // Registered regardless of the initial hidden state so a backdrop mounted
    // while hidden still starts animating when the document becomes visible.
    document.addEventListener('visibilitychange', onVisibility);

    if (reduceMotion || paused) {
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
  }, [
    assets,
    reduceMotion,
    paused,
    runtimeVisible,
    viewport.width,
    viewport.height,
    mode,
    hero.tier,
    hero.level,
    city.cityIndex,
  ]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    // Only direct canvas taps count (content layered above handles its own).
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

  const dpr = window.devicePixelRatio || 1;

  return (
    <>
      {loadFailed ? (
        <div
          role="note"
          className="city-backdrop-fallback fixed inset-0 z-0 flex items-center justify-center bg-paper p-4 text-center font-bold"
        >
          Stage preview unavailable — controls still work
        </div>
      ) : assets !== null ? (
        <canvas
          ref={canvasRef}
          data-testid="stage-container"
          width={Math.round(viewport.width * dpr)}
          height={Math.round(viewport.height * dpr)}
          role="img"
          aria-label={stageLabel}
          onPointerDown={handlePointerDown}
          className="city-backdrop pixelated fixed inset-0 z-0 block h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />
      ) : null}
      {wipeText !== null && !reduceMotion ? (
        <div
          data-testid="stage-wipe"
          className="stage-wipe pointer-events-none fixed inset-x-0 top-3 z-20 flex justify-center"
        >
          <span className="pixel-frame bg-gold px-4 py-2 text-lg font-extrabold">{wipeText}</span>
        </div>
      ) : null}
    </>
  );
}
