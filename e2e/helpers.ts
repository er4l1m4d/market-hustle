/**
 * Shared Playwright E2E helpers (Task 20).
 *
 * Self-contained: no imports from src/test (jsdom/testing-library modules must
 * not leak into the Playwright browser-test process). Save fixtures are plain
 * objects deep-merged over a complete SaveV1 baseline mirroring
 * `src/test/fixtures.ts`.
 */
import { expect, type Page } from '@playwright/test';

export const SAVE_KEY = 'market-hustle:save:v1';
export const CORRUPT_BACKUP_KEY = 'market-hustle:save:corrupt';

/** Fixed local noon used by deterministic (fake-clock) tests. */
export const FAKE_NOW = new Date(2027, 0, 5, 12, 0, 0).getTime();

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/** Local calendar date key ("YYYY-MM-DD") — local copy of game/calendar. */
export function localDateKey(now: number | Date): string {
  const date = typeof now === 'number' ? new Date(now) : now;
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Date key `offsetDays` calendar days from `now` (local components). */
export function dateKeyOffset(now: number, offsetDays: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() + offsetDays);
  return localDateKey(date);
}

const DEFAULT_GOALS = [
  { templateId: 'taps', target: 10, difficulty: 'Easy', baseRp: 5, rp: 5 },
  { templateId: 'earn_coins', target: 100, difficulty: 'Medium', baseRp: 8, rp: 8 },
  { templateId: 'watch_ads', target: 3, difficulty: 'Easy', baseRp: 5, rp: 5 },
] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObj = Record<string, any>;

/** Recursive merge: plain objects merge, arrays and primitives replace. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mergeValue(base: any, patch: any): any {
  if (patch === undefined) return base;
  if (Array.isArray(base) || Array.isArray(patch)) return patch;
  if (
    base !== null &&
    typeof base === 'object' &&
    patch !== null &&
    typeof patch === 'object'
  ) {
    const merged: AnyObj = { ...(base as AnyObj) };
    for (const [key, value] of Object.entries(patch as AnyObj)) {
      merged[key] = mergeValue(merged[key], value);
    }
    return merged;
  }
  return patch;
}

/**
 * A complete, valid SaveV1 at `now` (dayKeys match the local date of `now`,
 * deterministic seed 1234), deep-merged with `overrides`. Mirrors
 * `src/test/fixtures.ts#makeSave` defaults (onboarding completed).
 */
export function makeE2eSave(now: number, overrides: AnyObj = {}): AnyObj {
  const dayKey = localDateKey(now);
  const base: AnyObj = {
    version: 1,
    meta: { seed: 1234, createdAt: now, lastSeenAt: now, lastSavedAt: now },
    onboarding: { completed: true, tipsSeen: [] },
    settings: { sfx: true, music: true, reduceMotion: false },
    economy: {
      coins: 0,
      levels: [0, 0, 0, 0, 0, 0],
      relocationCount: 0,
      cityLifetimeCoins: 0,
      permanentBonusPct: 0,
      lifetimeCoinsEarned: 0,
      counters: { taps: 0, levelsBought: 0, adsWatched: 0, offlineHauls: 0 },
      bestLevelByTier: [0, 0, 0, 0, 0, 0],
    },
    boost: { remainingMs: 0, cooldownMs: 0 },
    ads: { dayKey, watchedToday: 0 },
    rp: { nextEntryId: 1, entries: [] },
    daily: {
      dayKey,
      bracketAtRoll: 0,
      goals: DEFAULT_GOALS.map((goal) => ({ ...goal })),
      counters: {
        taps: 0,
        levelsBought: 0,
        coinsEarned: 0,
        adsWatched: 0,
        offlineHauls: 0,
        boostMs: 0,
        sprintRounds: 0,
        sprintWins: 0,
      },
      claimedTemplateIds: [],
    },
    streak: { lastClaimDate: null, cycleDay: 1 },
    sprint: { stage: 1, wins: 0, roundsPlayed: 0, bestScore: 0, winningDays: [] },
    staff: { unlockedIds: [], claimedSetIds: [] },
    achievements: { claimedIds: [] },
    story: { readIds: [] },
    // Mirrors src/game/season.ts#seasonIndexForDay (28-day seasons since
    // 2026-01-01 UTC); inlined to keep this helper self-contained.
    season: {
      seasonIndex: Math.max(0, Math.floor((now - Date.UTC(2026, 0, 1)) / (28 * 86_400_000))),
      points: 0,
      claimedGoalIds: [],
      claimedTierIds: [],
      counters: { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 },
      history: [],
    },
  };
  return mergeValue(base, overrides) as AnyObj;
}

/** Season index at `now` (28-day UTC seasons since 2026-01-01). */
export function seasonIndexAt(now: number): number {
  return Math.max(0, Math.floor((now - Date.UTC(2026, 0, 1)) / (28 * 86_400_000)));
}

/**
 * Complete save with the Season and Story slices seeded at `now`'s season
 * index, deep-merged with `overrides` (season/story overrides merge into
 * those slices, so a partial patch keeps the other defaults).
 */
export function seedMetaSave(now: number, overrides: AnyObj = {}): AnyObj {
  const season = mergeValue({ seasonIndex: seasonIndexAt(now) }, overrides.season ?? {});
  return makeE2eSave(now, { ...overrides, season });
}

/**
 * Seed the save via addInitScript (runs before app scripts on every
 * navigation; only writes when the key is absent so reloads keep progress).
 */
export async function seedSave(page: Page, save: AnyObj): Promise<void> {
  const raw = JSON.stringify(save);
  await page.addInitScript(
    ({ key, value }) => {
      try {
        if (window.localStorage.getItem(key) === null) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Storage may be intentionally broken by a test; the app must cope.
      }
    },
    { key: SAVE_KEY, value: raw },
  );
}

/** Seed a raw localStorage value (e.g. corrupt JSON) only when absent. */
export async function seedRaw(page: Page, key: string, raw: string): Promise<void> {
  await page.addInitScript(
    ({ k, v }) => {
      try {
        if (window.localStorage.getItem(k) === null) {
          window.localStorage.setItem(k, v);
        }
      } catch {
        // Intentional storage failures are exercised by dedicated tests.
      }
    },
    { k: key, v: raw },
  );
}

/**
 * Install a PAUSED Playwright fake clock before navigation (deterministic
 * time). `page.clock.install` alone lets fake time flow with real time, which
 * leaks into exact timer/cooldown assertions; `pauseAt` freezes it so only
 * explicit `runFor`/`fastForward` calls advance timers.
 */
export async function installClock(page: Page, time: number = FAKE_NOW): Promise<void> {
  await page.clock.pauseAt(time);
}

/** Seed a save, optionally installing the fake clock first, then load `/`. */
export async function gotoSeeded(
  page: Page,
  save: AnyObj,
  opts: { clockTime?: number } = {},
): Promise<void> {
  if (opts.clockTime !== undefined) await installClock(page, opts.clockTime);
  await seedSave(page, save);
  await page.goto('/');
}

/** Load with empty storage (first-run experience) via goto + remove + reload. */
export async function gotoFresh(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Fresh contexts start empty; removal errors are not fatal here.
    }
  }, SAVE_KEY);
  await page.reload();
}

/** Read and parse the persisted save (null when absent/unreadable). */
export async function readSave(page: Page): Promise<AnyObj | null> {
  return page.evaluate((key) => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
    } catch {
      return null;
    }
  }, SAVE_KEY);
}

/** Read a raw localStorage value (null when absent/unreadable). */
export async function readRaw(page: Page, key: string): Promise<string | null> {
  return page.evaluate((k) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  }, key);
}

/** Poll the persisted save until `predicate` holds (real-time waits). */
export async function waitForSaved(
  page: Page,
  predicate: (save: AnyObj) => boolean,
  timeout = 8_000,
): Promise<AnyObj> {
  let last: AnyObj | null = null;
  await expect
    .poll(
      async () => {
        last = await readSave(page);
        return last !== null && predicate(last);
      },
      { timeout, message: 'persisted save did not reach the expected state' },
    )
    .toBe(true);
  return last as AnyObj;
}

/** Ledger balance (sum of entry amounts) for a parsed save object. */
export function rpSum(save: AnyObj): number {
  const entries = (save?.rp?.entries ?? []) as Array<{ amount: number }>;
  return entries.reduce((sum, entry) => sum + entry.amount, 0);
}

// --- Console/page-error watch -------------------------------------------------

/**
 * Known non-app noise: headless audio autoplay warnings and the benign
 * ResizeObserver loop notice. Everything else console.error/pageerror fails.
 */
const BENIGN_NOISE: readonly RegExp[] = [
  /The AudioContext was not allowed to start/i,
  /AudioContext was not allowed to start/i,
  /play\(\) failed because the user/i,
  /ResizeObserver loop/i,
  /favicon\.ico/i,
];

/** Attach console/pageerror listeners; returns the collected app errors. */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  const isBenign = (text: string): boolean => BENIGN_NOISE.some((re) => re.test(text));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (isBenign(text)) return;
    errors.push(`console.error: ${text}`);
  });
  page.on('pageerror', (err) => {
    const text = String((err as { message?: string })?.message ?? err);
    if (isBenign(text)) return;
    errors.push(`pageerror: ${text}`);
  });
  return errors;
}

/** Assert no app console/page errors were collected. */
export function expectNoConsoleErrors(errors: readonly string[]): void {
  expect(errors, `unexpected console/page errors:\n${errors.join('\n')}`).toEqual([]);
}

// --- HUD / DOM reads (work under both real and fake clocks) -------------------

function parseNumber(text: string | null | undefined): number {
  if (!text) return Number.NaN;
  const cleaned = text.replace(/[^0-9.\-]/g, '');
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? value : Number.NaN;
}

/** Current HUD coin balance parsed from the coins PixelText aria-label. */
export async function hudCoins(page: Page): Promise<number> {
  const label = await page.evaluate(() => {
    const el = document.querySelector('header [aria-label$=" coins"]');
    return el?.getAttribute('aria-label') ?? null;
  });
  return parseNumber(label);
}

/** Current HUD Preview RP balance parsed from its aria-label. */
export async function hudRp(page: Page): Promise<number> {
  const label = await page.evaluate(() => {
    const el = document.querySelector('[aria-label$="Preview RP, preview only"]');
    return el?.getAttribute('aria-label') ?? null;
  });
  return parseNumber(label);
}

/** DOM-click a button by exact aria-label or visible text (fake-clock safe). */
export async function domClickButton(
  page: Page,
  match: { label?: string; text?: string },
): Promise<boolean> {
  return page.evaluate((m) => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('button')];
    const found = buttons.find((button) => {
      if (button.disabled) return false;
      if (m.label !== undefined && button.getAttribute('aria-label') === m.label) return true;
      if (m.text !== undefined && button.textContent?.trim() === m.text) return true;
      return false;
    });
    if (!found) return false;
    found.click();
    return true;
  }, match);
}

/** Read { exists, disabled } for a button by exact aria-label. */
export async function domButtonState(
  page: Page,
  label: string,
): Promise<{ exists: boolean; disabled: boolean }> {
  return page.evaluate((ariaLabel) => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('button')];
    const found = buttons.find((b) => b.getAttribute('aria-label') === ariaLabel);
    if (!found) return { exists: false, disabled: false };
    return { exists: true, disabled: found.disabled };
  }, label);
}

/** True when the page body text contains `text` (fake-clock safe checks). */
export async function bodyTextHas(page: Page, text: string): Promise<boolean> {
  return page.evaluate((needle) => document.body?.innerText.includes(needle) ?? false, text);
}

/** Poll (Node-side, real time) until a DOM predicate holds under fake clock. */
export async function waitForDom(
  page: Page,
  predicate: (arg: string) => Promise<boolean>,
  arg: string,
  timeout = 10_000,
): Promise<void> {
  await expect
    .poll(async () => predicate(arg), { timeout, message: `DOM condition not met: ${arg}` })
    .toBe(true);
}

// --- Backdrop taps and More hub navigation ------------------------------------

/**
 * Viewport point (8px grid scan) where the full-viewport backdrop canvas is
 * the top-most element, so a mouse tap lands on the scene instead of on
 * layered UI panels. Throws a clear message when nothing is uncovered.
 */
export async function findBackdropPoint(page: Page): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(() => {
    const backdrop = document.querySelector('[data-testid="stage-container"]');
    if (backdrop === null) return null;
    for (let y = 4; y < window.innerHeight; y += 8) {
      for (let x = 4; x < window.innerWidth; x += 8) {
        if (document.elementFromPoint(x, y) === backdrop) return { x, y };
      }
    }
    return null;
  });
  if (point === null) {
    throw new Error('No uncovered backdrop point found on the 8px viewport grid');
  }
  return point;
}

const MORE_SUBSCREEN_HEADINGS: Record<string, RegExp> = {
  Story: /^Story$/,
  Seasons: /^Season \d+$/,
  Rankings: /^Rankings$/,
  'Preview Tools': /^Preview Tools$/,
  Settings: /^Settings$/,
};

/** Open the More tab, then one hub card, and wait for its sub-screen heading. */
export async function openMoreCard(page: Page, name: string): Promise<void> {
  const heading = MORE_SUBSCREEN_HEADINGS[name];
  if (heading === undefined) throw new Error(`Unknown More hub card: ${name}`);
  await page.getByRole('tab', { name: /More/ }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
}
