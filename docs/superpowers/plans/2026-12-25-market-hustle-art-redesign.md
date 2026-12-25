# Market Hustle Pack-Driven Pixel UI Redesign and Meta Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the supplied art pack the game's design system and turn Story, Seasons, and Rankings into real local-only features without changing core economy rules or losing old saves.

**Architecture:** Pure, clock-injected modules (`story.ts`, `ranking.ts`, `season.ts`) own all rules; `save.ts` migrates in place; the existing external store records season actions at exact transition points and returns from More sub-views before tabs; async-capable providers with local offline adapters feed Seasons/Rankings hooks. A canvas city backdrop (fixed, full-viewport, city-atlas backgrounds) sits behind all screens, and a sprite kit (nine-slice panels, buttons, tabs, toggles, bars, icons, staff cards, modal/toast frames) reskins every screen while keeping real DOM controls.

**Tech Stack:** React 19, strict TypeScript, Vite 7, Tailwind CSS 4, Vitest + React Testing Library + jsdom, Playwright (system Chrome/Edge), axe-core (`wcag2a`/`wcag2aa`), ESLint.

**Spec:** `docs/superpowers/specs/2026-12-25-market-hustle-art-redesign-design.md` (approved at `255f5c0`). The plan argues from the spec; read both. The earlier MVP spec/plan remain authoritative for untouched mechanics. Work on branch `feat/art-redesign`.

## Global Constraints

- Save key stays `market-hustle:save:v1`, `version: 1`; `story`/`season` are additive slices; old saves preserve every existing field; New Game resets new slices and keeps SFX/Music/Reduce Motion.
- No backend, accounts, cloud saves, network code, real ad SDK, real payouts, or wallets. RP is always labeled **Preview RP**; every new RP ledger entry is type `'engagement'`.
- Core economy, income, upgrades, simulated ads, offline earnings, Sprint quotas/timers, daily goals/streak, staff perks are unchanged. New features are meta-progression and presentation only.
- Every one of the 345 sprites in all seven atlases (common 177 + 6 cities × 28) is mapped in `src/art/assetUsage.ts` and shown on a real surface; every `font_*` glyph is rendered. Art files under `public/art/` and the original zip are not modified.
- Pixel font (`font_*`) only for headings, HUD counters, tab labels, buttons, short labels; Plus Jakarta Sans for sentences/rules/help; JetBrains Mono optional for numeric tables/logs. Convention for every UI task: where a task writes a heading/button/tab/short-label string as plain text, render it through `<PixelText text={STRING.toUpperCase()} size={...} label={string} />` inside the same real `<h2>`/`<h3>`/`<button>` element unless the text is a sentence or contains characters the glyph set lacks (`*`, `/`, `·`, `—`); keep the accessible name identical to the plain string (the `label` prop supplies it) so tests and axe queries by role + name keep working. Body copy, hints, rules, help text and history prose stay real HTML text.
- Keep existing accessible names/roles/selectors that tests rely on (e.g. `Relocate to …`, `Watch Ad`, tabs, `Sound effects`, `Music`, `How to Play`, `Simulate 8h away`, `Start Sprint`, `Start Round 1`, `Pause`, dialog roles, `stage-container`, `toast-viewport`, `app-shell`, `app-grid`). Sprite layers are decorative (`aria-hidden`).
- Reduced motion (`reduceMotion` persisted setting or OS default) stops `city_wipe`, `tap_burst`, customer walk, flames, pulses, pulses; static frames only.
- TDD per task: write failing test, run it, implement minimal code, run it, commit. Use `npx vitest run <file>` for a focused unit run, `npm run verify` (typecheck + lint + test + build) before every commit, and `npx playwright test <spec>` for focused E2E. Full `npm run test:e2e` takes ~10 minutes; run it in the final task.

## Review Focus

Failure modes the spec implies but individual feature tests can miss; each is pinned by the named task's tests:

1. **Season rank reward paid twice or lost** when the app reloads while `pendingOffline` blocks writes, or when the clock is set backwards/forwards across season boundaries. Expected: exactly one ledger entry and one history row per season transition. Tests: Tasks 3, 5, 17.
2. **Sprint win double-counting season points**: a winning expiry emits both `sprintRoundClear` and `sprintWin`; only +30 may be recorded. Tests: Task 5.
3. **Pre-change save losing data**: a JSON save written by `main` (no `story`/`season`) must load with coins, levels, relocation, ledger, daily/streak, staff, achievements, Sprint, settings intact and defaults added. Tests: Task 1, Task 17.
4. **Backgrounds still coming from `common` or clipped**: the four `bg_*` layers must be requested from the city atlas, stage height 320, and visible at all five viewports. Tests: Tasks 6, 7, 17.
5. **A sprite or font glyph never shown / missing mapping**: coverage test fails on unmapped or unknown sprite names; font corpus renders every glyph; final audit checks each mapped surface exists. Tests: Tasks 8, 9, 10, 17.
6. **Providers hanging or failing**: Seasons/Rankings screens must show loading/error states, not crash or stay blank. Tests: Task 4, 15, 16.
7. **More sub-screen focus/Back trap**: Esc and Telegram BackButton step sub-screen → hub, focus moves to heading and back to the activating card. Tests: Tasks 5, 14, 17.

---

## File Structure

**New pure modules**
- `src/game/story.ts` — chapter defs, unlock checks, `storyStatus`, `markChapterRead`.
- `src/game/ranking.ts` — rival names/seeds, season + sprint boards, tie-break, rank rewards.
- `src/game/season.ts` — season epoch/index/countdown math, goal/tier defs, rotation, action recording, goal/tier claims, rollover archive + rank reward.

**New platform/data**
- `src/platform/providers.ts` — `SeasonProvider`, `RankingProvider` interfaces and DTOs.
- `src/platform/localProviders.ts` — local offline adapters over pure modules.
- `src/ui/providers.tsx` — `GameDataProvider`, `useSeasonOverview`, `useRankingBoards`.

**New art**
- `src/art/assetUsage.ts` — every sprite name → surface(s).
- `docs/asset-usage.md` — human table (written in final task from the registry).
- `src/art/__tests__/assetUsage.test.ts`, `src/art/__tests__/fontCorpus.test.ts`.

**New UI kit (`src/ui/kit/`)**
- `nineSlice.ts` — pure `drawNineSlice` geometry + shared 9-slice atlas drawing.
- `atlas.ts` (`useAtlas`), `draw.ts` (`drawScaledSprite`), `SpriteSurface.tsx` — canvas-backed decorative surface (ResizeObserver, DPR/pixelated, atlas load/fallback).
- `SpriteIcon.tsx`, `SpritePanel.tsx`, `SpriteButton.tsx`, `SpriteToggle.tsx`, `SpriteTabs.tsx`, `SpriteBar.tsx`, `SpriteStaffCard.tsx`, `SpriteModal.tsx`, `SpriteToast.tsx`.
- `src/ui/CityBackdrop.tsx` — full-viewport city scene replacing `src/ui/CityStageView.tsx` (old file removed after callers migrate).
- Screens: `src/ui/tabs/StoryScreen.tsx`, `src/ui/tabs/SeasonScreen.tsx`, `src/ui/tabs/RankingsScreen.tsx`, with the More hub and sub-screen switch in `src/ui/tabs/MoreTab.tsx` (Task 15/16 replace Task 14 stubs with the same paths).

**Modified**
- `src/game/types.ts` (new slice/event/runtime types), `src/game/save.ts` (defaults + migration), `src/art/cityStage.ts` (city-atlas backgrounds, 320 height, backdrop layout, pixel text unchanged in spirit), `src/art/atlas.ts` only if a helper export is needed.
- `src/store/gameStore.ts` (season/story actions, rollover, More runtime + back decision), `src/platform/telegram.ts` (`return-more-hub`).
- `src/ui/AppShell.tsx`, `Hud.tsx`, `Modal.tsx`, `ToastViewport.tsx`, `PixelText.tsx`, `TapControls.tsx`, `RelocationBar.tsx`, `SprintMode.tsx`, `ErrorBoundary.tsx`, `tabs/*.tsx`, `modals/*.tsx`, `src/index.css`, `src/App.tsx`.
- Tests/fixtures: `src/test/fixtures.ts` (`makeSave`), `e2e/helpers.ts` (`makeE2eSave`), `src/ui/__tests__/*`, `src/art/__tests__/cityStage.test.ts`, `e2e/*.spec.ts`, `README.md` (final task).

---

### Task 1: Data model, Story rules, season math, save migration, fixtures

**Files:**
- Modify: `src/game/types.ts` (after `SaveStaff`/`SaveAchievements` and in `SaveV1`; events after `saveFailed`; runtime after `CrewSegment`)
- Create: `src/game/story.ts`, `src/game/season.ts` (constants/math only in this task), `src/game/__tests__/story.test.ts`, `src/game/__tests__/seasonMath.test.ts`
- Modify: `src/game/save.ts:146-260` (`createFreshSave`, `newGameSave`, `normalizeSave`), `src/game/__tests__/save.test.ts` (add migration cases), `src/test/fixtures.ts` (`makeSave`), `e2e/helpers.ts` (`makeE2eSave`)
- Modify any test literal that constructs a full `SaveV1` (find with `npm run typecheck`).

**Interfaces:**
- Consumes: existing `SaveV1`, `normalizeSave`, `knownDeduped`, `nonNegInt`, `isRecord`, `createFreshSave`, `newGameSave` in `save.ts`.
- Produces (in `src/game/types.ts`):

```ts
export type StoryChapterId = 'empty_pocket' | 'first_stall' | 'first_hire' | 'moving_day' | 'first_branch' | 'skyline';
export interface SaveStory { readIds: string[] }
export type SeasonGoalId = 'daily_goals' | 'sprint_rounds' | 'achievements' | 'relocations';
export type SeasonTierId = 'tier_20' | 'tier_50' | 'tier_100' | 'tier_175' | 'tier_275' | 'tier_400';
export type SeasonAction = 'daily_goal' | 'daily_streak' | 'sprint_round_clear' | 'sprint_win' | 'achievement_claim' | 'relocation';
export interface SeasonCounters { dailyGoals: number; sprintRounds: number; achievements: number; relocations: number }
export interface SeasonHistoryEntry { seasonIndex: number; points: number; rank: number; rewardRp: number }
export interface SaveSeason {
  seasonIndex: number;
  points: number;
  claimedGoalIds: string[];
  claimedTierIds: string[];
  counters: SeasonCounters;
  history: SeasonHistoryEntry[];
}
// SaveV1 gains: story: SaveStory; season: SaveSeason;
export type MoreView = 'hub' | 'story' | 'chapter' | 'season' | 'rankings' | 'preview-tools' | 'settings';
// GameEvent gains:
// | { type: 'chapterRead'; chapterId: StoryChapterId }
// | { type: 'seasonGoalClaimed'; goalId: SeasonGoalId; rp: number; bonusPoints: number }
// | { type: 'seasonTierClaimed'; tierId: SeasonTierId; rp: number }
// | { type: 'seasonRolled'; seasonIndex: number; previous: SeasonHistoryEntry }
// RuntimeState gains: moreView: MoreView; storyChapterId: StoryChapterId | null;
```

- Produces (in `story.ts`):

```ts
export interface StoryChapterDef { id: StoryChapterId; number: number; title: string; scene: string; paragraph: string; unlockHint: string }
export const STORY_CHAPTER_IDS: readonly StoryChapterId[];
export const STORY_CHAPTER_DEFS: readonly StoryChapterDef[]; // in chapter order, scene = `story_${id}`
export function chapterUnlocked(save: SaveV1, id: StoryChapterId): boolean;
export interface StoryChapterStatus { def: StoryChapterDef; unlocked: boolean; read: boolean; isNew: boolean }
export function storyStatus(save: SaveV1): StoryChapterStatus[]; // isNew = unlocked && !read
export interface StoryTransitionResult { state: SaveV1; ok: boolean; reason?: 'locked'; events: GameEvent[] }
export function markChapterRead(save: SaveV1, id: StoryChapterId): StoryTransitionResult;
```

- Produces (in `season.ts`, math only this task):

```ts
export const SEASON_LENGTH_DAYS = 28;
export const SEASON_DURATION_MS = SEASON_LENGTH_DAYS * 24 * 60 * 60 * 1000;
export const SEASON_EPOCH_UTC_MS = Date.UTC(2026, 0, 1);
export const SEASON_HISTORY_LIMIT = 12;
export const SEASON_GOAL_IDS: readonly SeasonGoalId[]; // daily_goals, sprint_rounds, achievements, relocations
export const SEASON_TIER_IDS: readonly SeasonTierId[]; // tier_20, tier_50, tier_100, tier_175, tier_275, tier_400
export interface SeasonGoalDef { id: SeasonGoalId; title: string; target: number; rp: number; bonusPoints: number }
export interface SeasonTierDef { id: SeasonTierId; threshold: number; rp: number }
export const SEASON_GOAL_DEFS: Record<SeasonGoalId, SeasonGoalDef>;
export const SEASON_TIER_DEFS: readonly SeasonTierDef[];
export function seasonIndexForDay(nowMs: number): number;
export function seasonStartMs(seasonIndex: number): number;
export function seasonEndMs(seasonIndex: number): number;
export function seasonCountdownMs(seasonIndex: number, nowMs: number): number;
export function elapsedSeasonFraction(nowMs: number, seasonIndex: number): number;
export function activeSeasonGoals(seasonIndex: number): SeasonGoalDef[];
export function createSeasonState(seasonIndex: number): SaveSeason;
```

Exact values:
- Goals: `daily_goals` title `Claim daily goals`, target 5, rp 10, bonusPoints 25; `sprint_rounds` `Clear Sprint rounds`, 6, 15, 35; `achievements` `Claim achievements`, 2, 15, 35; `relocations` `Relocate to a new city`, 1, 20, 50.
- Tiers: `tier_20` threshold 20 rp 5; `tier_50` 50 / 10; `tier_100` 100 / 15; `tier_175` 175 / 20; `tier_275` 275 / 25; `tier_400` 400 / 35.
- `seasonIndexForDay`: `!Number.isFinite` → 0; else `Math.max(0, Math.floor((nowMs - SEASON_EPOCH_UTC_MS) / SEASON_DURATION_MS))` (UTC boundaries from raw ms).
- `seasonStartMs(i)`: `SEASON_EPOCH_UTC_MS + Math.max(0, Math.floor(i)) * SEASON_DURATION_MS`; `seasonEndMs = start + DURATION`.
- `seasonCountdownMs(i, now)`: `Math.min(SEASON_DURATION_MS, Math.max(0, seasonEndMs(i) - now))`.
- `elapsedSeasonFraction(now, i)`: `(now - seasonStartMs(i)) / SEASON_DURATION_MS` clamped to 0..1 (non-finite → 0).
- `activeSeasonGoals(i)`: `start = ((Math.max(0, Math.floor(i)) % 4) + 4) % 4`; returns `SEASON_GOAL_DEFS` for rotation index `(start + offset) % 4` for offset 0,1,2 (so season 0 → daily_goals, sprint_rounds, achievements).
- `createSeasonState(i)`: `seasonIndex: Math.max(0, Math.floor(i))`, points 0, empty claimed arrays, zero counters, `history: []`.

Story copy (exact):
- ids/numbers/titles in order: `empty_pocket` 1 Empty Pocket, `first_stall` 2 First Stall, `first_hire` 3 First Hire, `moving_day` 4 Moving Day, `first_branch` 5 First Branch, `skyline` 6 Skyline.
- Unlock predicates: `empty_pocket` always; `first_stall` `save.economy.bestLevelByTier.some(l => l >= 1)`; `first_hire` `save.staff.unlockedIds.length > 0`; `moving_day` `save.economy.relocationCount > 0`; `first_branch` `(save.economy.bestLevelByTier[3] ?? 0) >= 1`; `skyline` `(save.economy.bestLevelByTier[5] ?? 0) >= 1`.
- Hints: `Buy your first business level.`, `Unlock your first crew member.`, `Relocate to your next city.`, `Own the fourth business (tier 3) in any city.`, `Own an HQ Tower (tier 5) in any city.` (Empty Pocket hint may be empty string.)
- Paragraphs: Empty Pocket "You have a few coins, one stall, and a city full of people who need something. Tap the market, make your first sale, and see what a little hustle can build."; First Stall "One level on the board means the market knows your name. Keep serving customers, stack up coins, and get ready for the next upgrade."; First Hire "Your first hire walks in with a perk and a plan. A good crew makes every sale go further, so check in with them from the Crew tab."; Moving Day "The next city is open for business. A new market means new prices and fresh faces, while the progress you already earned comes along for the ride."; First Branch "A fourth business in one city is more than a side project. You are running a real branch now, and the skyline is starting to notice."; Skyline "An HQ Tower in your name changes the view. You built a market from an empty pocket into a skyline. Keep hustling at your own pace.".

- [ ] **Step 1: Write failing tests for story rules and season math.** In `story.test.ts` use `const base = makeSave();` and build overrides from full nested objects, e.g. `makeSave({ economy: { ...base.economy, bestLevelByTier: [1, 0, 0, 0, 0, 0] } })`. Cases:

```ts
it('lists six chapters in order; Empty Pocket is the only fresh unlock', () => {
  const status = storyStatus(makeSave());
  expect(status.map((s) => s.def.id)).toEqual(['empty_pocket', 'first_stall', 'first_hire', 'moving_day', 'first_branch', 'skyline']);
  expect(status.map((s) => s.def.scene)).toEqual(STORY_CHAPTER_IDS.map((id) => `story_${id}`));
  expect(status[0]).toMatchObject({ unlocked: true, read: false, isNew: true });
  expect(status.slice(1).every((s) => !s.unlocked && !s.read && !s.isNew)).toBe(true);
});
it.each([...])('unlocks %s only from its own progress', ...) // one case per unlock predicate, true and false
// first_branch true with bestLevelByTier [9, 9, 9, 1, 0, 0]; false with [9, 9, 9, 0, 0, 0]
// skyline true with bestLevelByTier [0, 0, 0, 0, 0, 1] even when relocationCount is 2 (permanence)
it('refuses locked chapters, marks read once and emits chapterRead once', () => {
  const fresh = makeSave();
  const locked = markChapterRead(fresh, 'first_hire');
  expect(locked).toMatchObject({ ok: false, reason: 'locked', events: [] });
  expect(locked.state).toEqual(fresh);
  const first = markChapterRead(makeSave({ staff: { unlockedIds: ['cashier'], claimedSetIds: [] } }), 'first_hire');
  expect(first.ok).toBe(true);
  expect(first.state.story.readIds).toEqual(['first_hire']);
  expect(first.events).toEqual([{ type: 'chapterRead', chapterId: 'first_hire' }]);
  expect(storyStatus(first.state).find((s) => s.def.id === 'first_hire')).toMatchObject({ unlocked: true, read: true, isNew: false });
  const again = markChapterRead(first.state, 'first_hire');
  expect(again.ok).toBe(true);
  expect(again.events).toEqual([]);
  expect(again.state.story.readIds).toEqual(['first_hire']);
});
```

`seasonMath.test.ts`: index 0 at `Date.UTC(2026,0,1)`, 0 at `Date.UTC(2026,0,28) - 1`, 1 at `Date.UTC(2026,0,28)`, negative/`NaN` → 0; `seasonEndMs(3) - seasonStartMs(3) === SEASON_DURATION_MS`; countdown equals duration at season start, 0 after end, never above duration; `elapsedSeasonFraction` 0 at start, 0.5 mid-season, clamped 1 after end; `activeSeasonGoals(0)` ids `[daily_goals, sprint_rounds, achievements]`, `activeSeasonGoals(1)` `[sprint_rounds, achievements, relocations]`, `activeSeasonGoals(4)` equals season 0, targets/rp/bonus equal the table above; `SEASON_TIER_DEFS` thresholds/RP equal the table above; `createSeasonState(5)` expected object.

- [ ] **Step 2: Run to confirm failure.** `npx vitest run src/game/__tests__/story.test.ts src/game/__tests__/seasonMath.test.ts` → FAIL (modules/exports not found). Add the type additions and both modules, then rerun → PASS.

- [ ] **Step 3: Implement save defaults and migration in `src/game/save.ts`.**
  - `createFreshSave(now, opts)` returns `story: { readIds: [] }` and `season: createSeasonState(seasonIndexForDay(now))` (import from `story.ts`/`season.ts`; `season.ts` and `story.ts` import only `types.ts`, so no cycle).
  - `newGameSave(previousSettings, now, newSeed)` starts from `createFreshSave` with the previous settings, so both slices reset; do not change its existing signature.
  - `normalizeSave(raw, now)`: default both slices when missing or not records (`story` → `{ readIds: [] }`; `season` → `createSeasonState(seasonIndexForDay(now))`). When present: `story.readIds = knownDeduped(rawStory.readIds, STORY_CHAPTER_IDS)`; `season.seasonIndex = nonNegInt(rawSeason.seasonIndex, seasonIndexForDay(now))` (a stored index higher than the clock's current index is preserved); `points = nonNegInt(rawSeason.points, 0)`; `claimedGoalIds = knownDeduped(rawSeason.claimedGoalIds, SEASON_GOAL_IDS)`; `claimedTierIds = knownDeduped(rawSeason.claimedTierIds, SEASON_TIER_IDS)`; each counter `nonNegInt(rawCounters[k], 0)`; `history` keeps only record entries whose four fields are finite numbers, stored as `{ seasonIndex: nonNegInt, points: nonNegInt, rank: Math.max(1, nonNegInt), rewardRp: nonNegInt }`, then `.slice(-SEASON_HISTORY_LIMIT)`. Do not alter any existing field's normalization.
  - Update `makeSave` base literal in `src/test/fixtures.ts` with `story: { readIds: [] }` and `season: createSeasonState(seasonIndexForDay(BASE_NOW))` (keep the existing override style), and `makeE2eSave` in `e2e/helpers.ts` with the same defaults computed from `FAKE_NOW` (inline `Math.floor((Date.parse(FAKE_NOW) - Date.UTC(2026, 0, 1)) / (28 * 86400000))` or an import; either must yield the same index). Run `npm run typecheck` and fix every remaining literal.

- [ ] **Step 4: Add migration tests to `save.test.ts`** (a `describe('story and season slices')` block):
  - Build a legacy save by `const { story, season, ...legacy } = createFreshSave(NOW, { seed: 42, settings: ... })` with distinctive values set on the copy: coins 1234, `bestLevelByTier` `[2,1,0,0,0,0]`, `relocationCount` 1, `cityIndex` 1, one RP entry, daily progress, streak, unlocked staff, a claimed achievement, `sprint.bestScore` 777, sfx/music false, reducedMotion true, onboarding complete. `normalizeSave(legacy, NOW + 30 * 86_400_000)` preserves all of those fields and adds `story = { readIds: [] }` and `season = createSeasonState(2)` (30 days after `NOW` in this fixture's epoch-relative sense; compute expected with `seasonIndexForDay`).
  - Missing `story` only keeps a custom `season`; missing `season` only keeps a custom `story`.
  - Invalid values: `seasonIndex: -5` → current index; `seasonIndex: 7` while clock is in season 2 → stays 7; `points: 'x'` and `-3` → 0; `claimedGoalIds: ['daily_goals', 'bogus', 'daily_goals']` → `['daily_goals']`; `claimedTierIds: ['tier_20', 'tier_999']` → `['tier_20']`; counters `{ dailyGoals: 'x', sprintRounds: -1 }` → zeros; history with 20 valid entries plus junk → last 12 valid entries; `story.readIds: ['skyline', 'nope', 'skyline']` → `['skyline']`.
  - `parseSave(serializeSave(save), NOW)` → `ok: true`, `repaired: false`, deep-equals `save`; `parseSave` of the legacy JSON returns `repaired: true` and the migrated save.
  - `newGameSave(prev.settings, NOW, 7)` on a save with read chapters, claimed season goals/tiers and history → `story.readIds` `[]`, `season` equals `createSeasonState(seasonIndexForDay(NOW))`, settings equal `prev.settings`.

- [ ] **Step 5: Run tests and verify.** `npx vitest run src/game/__tests__/story.test.ts src/game/__tests__/seasonMath.test.ts src/game/__tests__/save.test.ts`, then `npm run verify`. Expected: all pass, typecheck clean.

- [ ] **Step 6: Commit.** `git add src/game/types.ts src/game/story.ts src/game/season.ts src/game/save.ts src/game/__tests__/story.test.ts src/game/__tests__/seasonMath.test.ts src/game/__tests__/save.test.ts src/test/fixtures.ts e2e/helpers.ts <any other literal fix>` then `git commit -m "feat: add story and season save model with migration"`.

---

### Task 2: Deterministic ranking module

**Files:**
- Create: `src/game/ranking.ts`, `src/game/__tests__/ranking.test.ts`

**Interfaces:**
- Consumes: `hashString`, `mulberry32` from `src/game/rng.ts`.
- Produces:

```ts
export interface RankingEntry { id: string; name: string; score: number; isPlayer: boolean; rank: number }
export interface RankedBoard { entries: RankingEntry[]; playerRank: number }
export const SEASON_RIVAL_NAMES: readonly string[]; // 9 names: Mara Pennywhistle, Tobias Crumb, Juniper Vale, Otto Brasswick, Lena Sugarfoot, Silas Quill, Nora Tuppence, Gideon Moss, Pia Sunbeam
export const SPRINT_RIVAL_NAMES: readonly string[];  // 8 names: Blitz Betty, Quick Quill, Dash Okafor, Rapid Rosa, Turbo Tamsin, Swift Soren, Nifty Nia, Bolt Bram
export const SPRINT_RIVAL_SCORES: readonly number[]; // [12000, 6500, 3200, 1800, 900, 420, 180, 60]
export const PLAYER_ENTRY_ID = 'player';
export const PLAYER_NAME = 'You';
export interface SeasonRival { id: string; name: string; target: number }
export function seasonRivals(seasonIndex: number): SeasonRival[]; // ids season_rival_1..9
export function seasonBoard(playerPoints: number, seasonIndex: number, elapsedFraction: number): RankedBoard; // 10 rows
export function rankForSeason(playerPoints: number, seasonIndex: number, elapsedFraction: number): number; // 1..10
export function sprintBoard(playerBestScore: number): RankedBoard; // 9 rows
export function rankRewardRp(rank: number): number; // 1→100, 2→60, 3→40, 4..10→20, else 0
```

Rules: `seasonRivals(i)`: `rng = mulberry32(hashString('season:' + Math.max(0, Math.floor(i))))`; for n = 1..9 in order, `target = 80 + Math.floor(rng() * 420)` (80–499), `{ id: 'season_rival_' + n, name: SEASON_RIVAL_NAMES[n - 1]!, target }`. Rival season score = `Math.floor(target * clamp01(elapsedFraction))`, with non-finite/negative elapsed → 0 and >1 → 1. Player score = `Number.isFinite(n) && n > 0 ? Math.floor(n) : 0`. Board sort: score descending; equal score → rival before player; two rivals tied → `id` ascending (`localeCompare` is locale-dependent, use `<`/`>` code-unit comparison); player entry `{ id: 'player', name: 'You', score, isPlayer: true }`. `rank` assigned 1..n after sorting. `rankForSeason` returns `seasonBoard(...).playerRank`. `sprintBoard` pairs the 8 rivals with fixed scores and ids `sprint_rival_1..8`; the same sort/tie rules apply. Implement one shared `buildBoard(rivals, playerScore)` helper.

- [ ] **Step 1: Write `ranking.test.ts`.**
  - `seasonRivals(7)` equals `seasonRivals(7)` called again and differs from `seasonRivals(8)`; 9 rivals, ids `season_rival_1..9`, names equal `SEASON_RIVAL_NAMES`, every target integer in `[80, 499]`.
  - `seasonBoard(0, 7, 0)`: all rival scores 0, player score 0, the player is last (`playerRank === 10`) because equal rivals come first; `entries.map(e => e.rank)` equals `[1..10]`.
  - Monotonic rivals: for each rival, score at elapsed 0.5 ≥ elapsed 0.25; at 0.75 every rival score equals `Math.floor(target * 0.75)`; elapsed 2 and 1 give the same board; elapsed -1 behaves as 0.
  - Player points: `seasonBoard(100000, 7, 1).playerRank === 1`; `rankForSeason(100000, 7, 1) === 1`; invalid/negative player points count as 0.
  - Tie rule: pick any rival score `s` from `seasonBoard(0, 7, 1)`, call `seasonBoard(s, 7, 1)` → the player's entry comes immediately after every rival with score `s` and `playerRank` equals 1 + count of rivals with score ≥ `s`.
  - `sprintBoard(6500)`: rival scores sorted equal `SPRINT_RIVAL_SCORES`; the player is listed after `sprint_rival_2` (tie 6500) with rank 3; `sprintBoard(0).playerRank === 9`; `sprintBoard(999999).playerRank === 1`; exactly one `isPlayer` entry named `You`.
  - `rankRewardRp`: `1→100, 2→60, 3→40, 4→20, 5→20, 10→20, 11→0, 0→0, -1→0, NaN→0`.
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/game/__tests__/ranking.test.ts`), implement `ranking.ts`, rerun → PASS.
- [ ] **Step 3: Commit.** `git add src/game/ranking.ts src/game/__tests__/ranking.test.ts` / `git commit -m "feat: add deterministic season and sprint ranking boards"`.

---

### Task 3: Season transitions — actions, goals, tiers, rollover

**Files:**
- Modify: `src/game/season.ts` (append transitions; keep Task 1 exports unchanged)
- Create: `src/game/__tests__/season.test.ts`

**Interfaces:**
- Consumes: Task 1 `SaveSeason`, `SeasonAction`, `SeasonGoalId`, `SeasonTierId`, `SeasonHistoryEntry`, `activeSeasonGoals`, `SEASON_GOAL_DEFS`, `SEASON_TIER_DEFS`, `SEASON_TIER_IDS`, `SEASON_HISTORY_LIMIT`, `createSeasonState`, `seasonIndexForDay`; Task 2 `rankForSeason`, `rankRewardRp`; `appendRp(save, { type, amount, source, at })` from `rp.ts`.
- Produces:

```ts
export const SEASON_ACTION_POINTS: Record<SeasonAction, number>; // daily_goal 5, daily_streak 10, sprint_round_clear 10, sprint_win 30, achievement_claim 15, relocation 25
export function seasonNumber(seasonIndex: number): number; // Math.max(0, Math.floor(seasonIndex)) + 1 (display number)
export interface SeasonGoalProgress { def: SeasonGoalDef; progress: number; claimed: boolean; claimable: boolean }
export interface SeasonTierProgress { def: SeasonTierDef; claimed: boolean; reached: boolean; claimable: boolean }
export function seasonGoalProgress(save: SaveV1): SeasonGoalProgress[]; // active goals in rotation order
export function seasonTierProgress(save: SaveV1): SeasonTierProgress[]; // SEASON_TIER_DEFS order
export interface SeasonTransitionResult { state: SaveV1; ok: boolean; reason?: 'not-active' | 'not-reached' | 'already-claimed' | 'out-of-order'; events: GameEvent[] }
export function recordSeasonAction(save: SaveV1, action: SeasonAction): SaveV1; // pure, always succeeds, no events
export function claimSeasonGoal(save: SaveV1, goalId: SeasonGoalId, nowMs: number): SeasonTransitionResult;
export function claimSeasonTier(save: SaveV1, tierId: SeasonTierId, nowMs: number): SeasonTransitionResult;
export interface SeasonRolloverResult { state: SaveV1; rolled: boolean; archived: SeasonHistoryEntry | null; events: GameEvent[] }
export function rolloverSeason(save: SaveV1, nowMs: number): SeasonRolloverResult;
```

Pinned rules:
- `recordSeasonAction` adds `SEASON_ACTION_POINTS[action]` to `season.points` and increments exactly one counter where one exists: `daily_goal → counters.dailyGoals`, `sprint_round_clear → counters.sprintRounds`, `achievement_claim → counters.achievements`, `relocation → counters.relocations`; `daily_streak` and `sprint_win` only add points. Never mutates the input.
- Goal progress `progress = counters[counterForGoal]` with `daily_goals → dailyGoals`, `sprint_rounds → sprintRounds`, `achievements → achievements`, `relocations → relocations`; `claimed = season.claimedGoalIds.includes(id)`; `claimable = !claimed && progress >= def.target`.
- `claimSeasonGoal` checks in order: not in `activeSeasonGoals(seasonIndex)` → `not-active`; already claimed → `already-claimed`; `progress < target` → `not-reached`. Success: `appendRp(save, { type: 'engagement', amount: def.rp, source: `Season ${seasonNumber(idx)} goal ${goalId}`, at: nowMs })`, add `def.bonusPoints` to points, append goalId to `claimedGoalIds`, event `{ type: 'seasonGoalClaimed', goalId, rp: def.rp, bonusPoints: def.bonusPoints }`. Failure returns the input save unchanged and no events.
- `seasonTierProgress`: `claimed = claimedTierIds.includes(id)`; `reached = points >= threshold`; `claimable = reached && !claimed && every earlier tier in SEASON_TIER_DEFS is claimed`.
- `claimSeasonTier` checks in order: already claimed → `already-claimed`; `points < threshold` → `not-reached`; any earlier tier unclaimed → `out-of-order`. Success: `appendRp(save, { type: 'engagement', amount: def.rp, source: `Season ${seasonNumber(idx)} tier ${tierId}`, at: nowMs })`, append tierId to `claimedTierIds`, event `{ type: 'seasonTierClaimed', tierId, rp: def.rp }`. Failure returns input unchanged, no events.
- `rolloverSeason`: `target = seasonIndexForDay(nowMs)`. If `target <= save.season.seasonIndex` return `{ state: save, rolled: false, archived: null, events: [] }` (this also freezes a save whose stored season is ahead of the clock; target never goes backwards). Otherwise archive the stored season at final state: `rank = rankForSeason(points, storedIndex, 1)`, `rewardRp = rankRewardRp(rank)`, `archived = { seasonIndex: storedIndex, points, rank, rewardRp }`; `history = [...stored.history, archived].slice(-SEASON_HISTORY_LIMIT)`; new season = `{ ...createSeasonState(target), history }`; if `rewardRp > 0` append one ledger entry `{ type: 'engagement', amount: rewardRp, source: `Season ${seasonNumber(storedIndex)} rank #${rank}`, at: nowMs }` on top of the new season save. Event `{ type: 'seasonRolled', seasonIndex: target, previous: archived }`. Skipped seasons (clock jumped several seasons) are not archived or compensated; only the stored season is archived once and the state resets to `target`.

- [ ] **Step 1: Write `season.test.ts`** with helpers `const base = makeSave(); const inSeason = (idx: number, patch: Partial<SaveSeason> = {}) => makeSave({ season: { ...createSeasonState(idx), ...patch } });` and `const rpEntries = (s: SaveV1) => s.rp.entries`. Cases:
  - **Action points table**: `it.each([['daily_goal',5],['daily_streak',10],['sprint_round_clear',10],['sprint_win',30],['achievement_claim',15],['relocation',25]])` on `inSeason(2)`: points equal the value; input save unchanged; only the mapped counter increments (`daily_streak`/`sprint_win` leave all counters at 0); two actions accumulate (e.g. two `daily_goal` → 10 points and `dailyGoals: 2`); claimed arrays and ledger untouched; no events API.
  - **Goal progress and rotation**: season 0 goals `daily_goals`, `sprint_rounds`, `achievements`; progress reads counters; claimable only at target. Season 3 active goals are `relocations`, `daily_goals`, `sprint_rounds` (rotation `(idx%4, idx%4+1, idx%4+2)`).
  - **Goal claims**: `daily_goals` goal in season 0 with `counters.dailyGoals: 5` and points 25 → success: points 50 (25 + 25 bonus), `claimedGoalIds ['daily_goals']`, one new ledger entry `{ type: 'engagement', amount: 10, source: 'Season 1 goal daily_goals', at: NOW }`, event `seasonGoalClaimed { goalId: 'daily_goals', rp: 10, bonusPoints: 25 }`. Below target → `not-reached`, state unchanged, no events. Second claim → `already-claimed`, no extra RP or points. A goal not active this season (e.g. `relocations` in season 0) even when target met → `not-active`. Verify the other three goals' rp values via `it.each`: `sprint_rounds` 15 RP + 35 bonus at 6 rounds; `achievements` 15 RP + 35 bonus at 2; `relocations` 20 RP + 50 bonus at 1.
  - **Tiers**: thresholds/RP table (`tier_20` 5, `tier_50` 10, `tier_100` 15, `tier_175` 20, `tier_275` 25, `tier_400` 35). In season 4 with 19 points: `tier_20` → `not-reached`; at 20 points → success, ledger entry `{ type: 'engagement', amount: 5, source: 'Season 5 tier tier_20', at: NOW }`, event `seasonTierClaimed { tierId: 'tier_20', rp: 5 }`, points unchanged (tiers do not add points). At 50 points with `tier_20` claimed, `tier_50` succeeds (10 RP, source `Season 5 tier tier_50`); at 50 points without `tier_20` claimed, `tier_50` → `out-of-order`; claiming `tier_20` twice → `already-claimed`; `tier_100` at 99 points with tiers 20 and 50 claimed → `not-reached`. `seasonTierProgress` reports `claimable` true only for the next reached tier.
  - **Rollover**:
    - Stored season index 2 (display Season 3), points 100000, history `[]`, now at `seasonStartMs(3)` → `rolled: true`, `archived = { seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 }`, state season is `{ ...createSeasonState(3), history: [archived] }`, ledger gained exactly one entry `{ type: 'engagement', amount: 100, source: 'Season 3 rank #1', at: now }`, `nextEntryId` +1, event `seasonRolled { seasonIndex: 3, previous: archived }`.
    - Stored season 2, 0 points, now in season 3 → player rank 10 → reward 20, source `Season 3 rank #10`.
    - One millisecond before the boundary (`seasonEndMs(2) - 1`) → `rolled: false`, same state reference, no events, ledger unchanged. Same season far into it (e.g. `seasonStartMs(2) + 20 days`) → no roll. Clock behind stored index (stored 5, now in season 2) → no roll, `seasonIndex` stays 5.
    - Clock jumps over several seasons (stored 2, now in season 6) → one archive for index 2, new state index 6 with history `[archived2]` (no synthetic seasons 3–5), one ledger entry (if reward > 0).
    - Applying `rolloverSeason` again to the result with the same `nowMs` → `rolled: false` and ledger unchanged (reload cannot double-pay).
    - History bound: history prefilled with 12 valid entries (indices 0..11) + rollover → length 12, first entry dropped, archived appended last.
    - Pre-existing history and ledger entries are preserved (ledger ids/sources intact, `nextEntryId` continues).
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/game/__tests__/season.test.ts`), implement, rerun → PASS.
- [ ] **Step 3: Commit.** `git add src/game/season.ts src/game/__tests__/season.test.ts` / `git commit -m "feat: add season points, goal/tier claims, and rollover"`.

---

### Task 4: Providers, local offline adapters, and React data hooks

**Files:**
- Create: `src/platform/providers.ts`, `src/platform/localProviders.ts`, `src/ui/providers.tsx`, `src/ui/__tests__/providers.test.tsx`

**Interfaces:**
- Consumes: pure modules from Tasks 1–3 (`seasonIndexForDay`, `seasonNumber`, `seasonStartMs`, `seasonEndMs`, `seasonCountdownMs`, `elapsedSeasonFraction`, `seasonGoalProgress`, `seasonTierProgress`, `createSeasonState`; `seasonBoard`, `sprintBoard`, `rankForSeason`), `useGameStore`, `useGameSelector` from `src/store/useGame.ts`, `SaveV1`.
- Produces (`src/platform/providers.ts`):

```ts
export interface SeasonGoalView { def: SeasonGoalDef; progress: number; claimed: boolean; claimable: boolean }
export interface SeasonTierView { def: SeasonTierDef; claimed: boolean; reached: boolean; claimable: boolean }
export interface SeasonOverview {
  seasonIndex: number; seasonNumber: number; points: number;
  nowMs: number; startsAtMs: number; endsAtMs: number; countdownMs: number;
  goals: SeasonGoalView[]; tiers: SeasonTierView[]; history: SeasonHistoryEntry[];
  rank: number; elapsedFraction: number; board: RankedBoard;
}
export interface RankingBoards { seasonIndex: number; seasonNumber: number; elapsedFraction: number; season: RankedBoard; sprint: RankedBoard }
export interface SeasonProvider { getSeasonOverview(save: SaveV1, nowMs: number): Promise<SeasonOverview> }
export interface RankingProvider { getRankings(save: SaveV1, nowMs: number): Promise<RankingBoards> }
```

`src/platform/localProviders.ts`:
```ts
export function createLocalSeasonProvider(): SeasonProvider;
export function createLocalRankingProvider(): RankingProvider;
```
Both use the save's stored `season.seasonIndex` (never the wall clock's season) so a backwards clock cannot show a future season; `elapsed = elapsedSeasonFraction(nowMs, idx)`; ranking calls `seasonBoard(save.season.points, idx, elapsed)`, `rankForSeason(...)`, `sprintBoard(save.sprint.bestScore)`. They resolve immediately (`Promise.resolve`, async functions), contain no network calls, and do not mutate the save.

`src/ui/providers.tsx`:
```tsx
export interface AsyncData<T> { status: 'loading' | 'ready' | 'error'; data: T | null; error: string | null; reload: () => void }
export interface GameDataProviderProps { children: ReactNode; season?: SeasonProvider; ranking?: RankingProvider; now?: () => number }
export function GameDataProvider(props: GameDataProviderProps): ReactElement;
export function useSeasonOverview(): AsyncData<SeasonOverview>;
export function useRankingBoards(): AsyncData<RankingBoards>;
```
`GameDataProvider` supplies providers (defaults `createLocalSeasonProvider()` / `createLocalRankingProvider()`) and a clock (default `Date.now`) by context; `GameDataProvider` is optional around the app because hooks fall back to those same defaults. Each hook reads `save = useGameSelector((s) => s.save)`, keeps `{status, data, error, attempt}` state, and in an effect (deps: `save`, provider, `now`, `attempt`) sets `loading` (only when it has no data for the current inputs), calls the provider with `(save, now())`, and on resolve/reject sets `ready` or `error` unless cancelled. `reload()` increments `attempt`. Error text: `err instanceof Error && err.message ? err.message : fallback` (fallback `Season data unavailable` / `Ranking data unavailable`). Never throw from a rejected provider.

- [ ] **Step 1: Write `providers.test.tsx`** using the same store harness as other UI tests (`createGameStore` with memory storage and a fixed `now`, wrapped in `GameStoreContext.Provider`; stop the store in `afterEach`).
  - Local season adapter via hook: `status` becomes `ready`; `data.seasonIndex === save.season.seasonIndex`; `seasonNumber === index + 1`; `startsAtMs === seasonStartMs(idx)`; `endsAtMs - startsAtMs === SEASON_DURATION_MS`; `countdownMs === seasonEndMs(idx) - now`; `goals.length === 3` in rotation order with `progress`, `claimed`, `claimable`; `tiers.length === 6`; `history` equals the save's; `rank` equals `rankForSeason(points, idx, elapsed)`; `board.entries.length === 10`.
  - Local ranking adapter via hook: `season.entries.length === 10`, `sprint.entries.length === 9`, the player entry appears in both, `elapsedFraction` equals `elapsedSeasonFraction(now, idx)`.
  - Loading then ready: inject a season provider whose promise is resolved manually; probe shows `loading` with `data: null`; after resolving inside `act`, shows `ready` with the resolved object; provider received the store's save and `now()` value.
  - Error then retry: provider rejects with `new Error('offline')` → probe shows `error` `'offline'`, `data: null`, screen did not crash; switch the fake provider to resolve and call `reload()` from the probe → `ready` with data. A rejection with a non-Error value shows the fallback message.
  - Hooks work without `GameDataProvider` (local defaults).
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/ui/__tests__/providers.test.tsx`), implement the three files, rerun → PASS.
- [ ] **Step 3: Commit.** `git add src/platform/providers.ts src/platform/localProviders.ts src/ui/providers.tsx src/ui/__tests__/providers.test.tsx` / `git commit -m "feat: add season and ranking providers with local offline adapters"`.

---

### Task 5: Store wiring — season actions, rollover persistence, story reads, More back navigation, Telegram

**Files:**
- Modify: `src/store/gameStore.ts` (imports; `BackDecision` line 126; `GameStore` interface around lines 141-165; constructor lines 228-282; `tick` lines 353-404; `toastForEvent` lines 611-668; `confirmRelocation` lines 729-743; expiry block around line 388; `claimGoal`/`claimStreak`/`claimAchievement` lines 1084-1123; `setTab` lines 1126-1133; `confirmNewGame` lines 753+ runtime literal; `handleEscape` lines 1230-1266; `getBackDecision` lines 1267-1285)
- Modify: `src/platform/telegram.ts` (`TelegramStore` Pick line 33-36; `onBackClick` lines 112-127)
- Create: `src/store/__tests__/gameStore.season.test.ts`, `src/store/__tests__/gameStore.more.test.ts`
- Modify: `src/store/__tests__/gameStore.test.ts` (runtime literal assertions at ~line 78 and any other full-runtime `toEqual`), `src/platform/__tests__/telegram.test.ts`

**Interfaces:**
- Consumes: `recordSeasonAction(save, action): SaveV1`, `claimSeasonGoal`, `claimSeasonTier`, `rolloverSeason(save, now)` from `season.ts`; `markChapterRead(save, id)`, `storyStatus` from `story.ts`; `createSeasonState`, `seasonNumber` from `season.ts`; existing `applySave`, `patchRuntime`, `emitEvents`, `toastForEvent`, `persist`, `flushSave`, `newGameSave`.
- Produces on `GameStore`:

```ts
openMoreView(view: Exclude<MoreView, 'hub' | 'chapter'>, now?: number): void;
openStoryChapter(chapterId: StoryChapterId, now?: number): void;
closeMoreView(): void;
claimSeasonGoal(goalId: SeasonGoalId, now?: number): void;
claimSeasonTier(tierId: SeasonTierId, now?: number): void;
// BackDecision['action'] gains 'return-more-hub'
```

Behavior to implement:
1. **Runtime defaults**: constructor runtime literal and `confirmNewGame` runtime literal both include `moreView: 'hub', storyChapterId: null`. `packages`/`GameDataProvider` untouched.
2. **New toasts** in `toastForEvent`: `seasonGoalClaimed` → `Season goal claimed: +${rp} Preview RP, +${bonusPoints} season points` (success); `seasonTierClaimed` → `Season reward claimed: +${rp} Preview RP` (success); `seasonRolled` → `previous.rewardRp > 0 ? \`Season ${previous.seasonIndex + 1} ended — rank #${previous.rank}: +${previous.rewardRp} Preview RP\` : \`Season ${previous.seasonIndex + 1} ended — rank #${previous.rank}\`` (info). `chapterRead` stays silent (default).
3. **One helper for season points**: `private recordSprintSeason(state: SaveV1, events: readonly GameEvent[]): SaveV1` — if events contain `sprintWin` return `recordSeasonAction(state, 'sprint_win')`; else if they contain `sprintRoundClear` return `recordSeasonAction(state, 'sprint_round_clear')`; else return `state` unchanged. In `tick`’s expiry block, `this.save = this.recordSprintSeason(expired.state, expired.events)` (a win therefore adds +30 only and does not increment `counters.sprintRounds`). At the successful (`result.ok`) paths: `claimGoal` → `this.applySave(recordSeasonAction(result.state, 'daily_goal'), result.events)`; `claimStreak` → `'daily_streak'`; `claimAchievement` → `'achievement_claim'`; `confirmRelocation` → `'relocation'`. Do not add season points to `claimStaffSet`, taps, ads, buys, offline collection, or failed claims.
4. **Season claims**:
```ts
claimSeasonGoal(goalId, now?) {
  const at = this.resolveNow(now);
  this.tick(at);
  const result = claimSeasonGoal(this.save, goalId, at);
  if (!result.ok) return;
  this.applySave(result.state, result.events);
}
```
`claimSeasonTier` mirrors it. (Method names may shadow the imported functions; imported bindings are still in scope inside methods.)
5. **More navigation**:
   - `openMoreView(view, now?)`: no-op when `sprint !== null` or `tab !== 'more'`; when `view === 'season'`, run `const rolled = rolloverSeason(this.save, at); if (rolled.rolled) this.applySave(rolled.state, rolled.events);` (works even when the tab is hidden); then `patchRuntime({ moreView: view, storyChapterId: null }); notify();`.
   - `openStoryChapter(chapterId, now?)`: no-op unless `sprint === null && tab === 'more'`; run `markChapterRead(this.save, chapterId)`; if `!result.ok` return (do not change runtime); if `result.state !== this.save || result.events.length > 0` call `applySave(result.state, result.events)`; then `patchRuntime({ moreView: 'chapter', storyChapterId: chapterId }); notify();` (re-opening an already-read chapter opens it without emitting or duplicating).
   - `closeMoreView()`: if already hub with null chapter id, return (no notify); else patch `{ moreView: 'hub', storyChapterId: null }` and notify.
   - `setTab(tab)`: keep existing guards. If `tab === current`: return as before unless `tab === 'more'` and (`moreView !== 'hub'` or `storyChapterId !== null`), in which case reset both to hub/null, notify, return. Otherwise patch `{ tab, moreView: 'hub', storyChapterId: null }` and notify.
   - `getBackDecision()`: insert after the Sprint block and before `tab !== 'upgrades'`: `if (this.runtime.tab === 'more' && this.runtime.moreView !== 'hub') return { visible: true, action: 'return-more-hub' };`.
   - `handleEscape(now?)`: after the existing sprint-playing pause branch, if `tab === 'more' && moreView !== 'hub'`, patch `{ moreView: 'hub', storyChapterId: null }` and notify. Dialogs/ads/Sprint keep precedence.
6. **Rollover at load** (constructor): after `const settled = settleOfflineOnLoad(...)`, run `const rolled = rolloverSeason(settled.state, now); this.save = rolled.state; if (rolled.rolled) for (const event of rolled.events) this.toastForEvent(event);`. Keep the existing `changed`/`persist(now)` block unchanged: with no pending offline the rolled save is written at once (existing `pendingOffline === null` condition); with a pending offline nothing is written, the stored departure save stays, and `collectOffline` later persists the in-memory save (already rolled once). Do not call `persist` elsewhere in the constructor.
7. **Rollover on day roll** (`tick`): directly after `this.emitEvents(calendar.events)` and **before** the `pendingOffline !== null` early return, run `const seasonRoll = rolloverSeason(this.save, at); if (seasonRoll.rolled) this.applySave(seasonRoll.state, seasonRoll.events);`. This means a season boundary crossed while offline is held is still rolled in memory and emitted, without persisting until collection. Do not add another rollover call after the pending-offline return.
8. **Telegram**: add `'closeMoreView'` to the `TelegramStore` `Pick` and in `onBackClick`: `if (action === 'return-more-hub') store.closeMoreView(); else if (action === 'return-upgrades') store.setTab('upgrades'); else store.handleEscape();`.

- [ ] **Step 1: Write `gameStore.season.test.ts`** reusing the harness from `gameStore.test.ts` (fixed `clock`, fake timers, `memoryStorage(serializeSave(makeSave(clock, overrides)))`, `forceRuntime`) and the existing meta-claim fixture overrides around `gameStore.test.ts` lines 530–615 for eligible goals/streak/achievements, lines ~800–830 for relocation, and a `playWinningSprint` copy from `gameStore.sprintAds.test.ts` lines 96–131. Inject `clock` through the test store’s `now: () => clock`. Cases:
  - **Points per transition, once**: each of `claimGoal(eligibleTemplate, clock)` → +5 points and `counters.dailyGoals + 1`; `claimStreak(clock)` → +10; `claimAchievement(eligibleId, clock)` → +15 and `counters.achievements + 1`; relocation (`openRelocation(clock); confirmRelocation(clock)` on an eligible save) → +25 and `counters.relocations + 1`. Repeating each store call (duplicate claim) leaves points and counters unchanged. Existing RP amounts/ledger entries from those actions are unchanged in count and source.
  - **Sprint**: from a fresh store, `playWinningSprint` → season points `50`, `counters.sprintRounds === 2` (rounds 1 and 2 each +10; winning round +30 only, not +40), no season ledger entries, and `sprintWin` was emitted exactly once. Clearing only round 1 (earn quota, jump clock to expiry, `tick`) → +10 points, `counters.sprintRounds === 1`; continuing the same run to the win adds +40 more (round 2 +10, win +30).
  - **Season goal/tier via store**: seed `season` with `points: 25`, `counters.dailyGoals: 5` in season index `i`; `setTab('more'); openMoreView('season')`; subscribe a listener; `store.claimSeasonGoal('daily_goals', clock)` → snapshot `points === 50`, one new ledger entry `{ type: 'engagement', amount: 10, source: 'Season ' + (i+1) + ' goal daily_goals', at: clock }`, toast `Season goal claimed: +10 Preview RP, +25 season points`, autosave scheduled (fake timers / `flushSave(clock)` writes it). A second identical call changes nothing and does not notify or add RP. Calling with an unmet/inactive/claimed goal is a no-op with no notify. Same pattern for `claimSeasonTier('tier_20', clock)` at 20 points → +5 RP source `Season N tier tier_20`, toast `Season reward claimed: +5 Preview RP`; second call no-op.
  - **Load rollover, no pending offline**: `clock = seasonStartMs(3) + 60_000`; storage seeded with `makeSave(clock, { season: { ...createSeasonState(2), points: 100000 } })` (recent `lastSeen` so no pending offline); create store → snapshot `season.seasonIndex === 3`, `history` equals `[{ seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 }]`, ledger gained exactly one `{ type: 'engagement', amount: 100, source: 'Season 3 rank #1', at: clock }`, storage raw was rewritten immediately and equals `serializeSave(snapshot.save)`; toast `Season 3 ended — rank #1: +100 Preview RP`. Creating a second store from the same storage leaves exactly one such ledger entry and one history row.
  - **Load rollover with pending offline, paid once after collection**: `clock = seasonStartMs(3) + 60_000`; seed storage with a save whose `lastSeen` is 2 h earlier (still season 2; e.g. built from `makeSave(clock - 7_200_000, { season: {...createSeasonState(2), points: 100000} })`) and some income so the haul is positive. Create store → `runtime.pendingOffline !== null`, `modal.kind === 'offline'`; snapshot save already shows season 3, one history row and one rank ledger entry; **storage raw still has `seasonIndex: 2` and no rank ledger entry**. `store.collectOffline(clock)` → storage raw now has `seasonIndex: 3`, the archive row, and exactly one rank-reward entry. A second store from that storage pays nothing more (still one entry, one archive row).
  - **Day-roll rollover in `tick` + event**: start a store at `clock = seasonEndMs(2) - 1000` with season 2 points 100000; subscribe events; set `clock = seasonEndMs(2) + 1000; store.tick(clock)` → season 3, one archive, one rank ledger entry, one `seasonRolled` event `{ seasonIndex: 3, previous: { seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 } }`; a second `tick(clock)` adds nothing; `flushSave(clock)` persists.
  - **Tick rollover while pending offline**: create the pending-offline store in season 2 before the boundary, then jump `clock = seasonStartMs(3) + 1000` and `store.tick(clock)` → in-memory snapshot is season 3 with one rank entry, `seasonRolled` emitted, storage raw still the old season-2 save with no reward; `store.collectOffline(clock)` persists; reloading from storage pays no second reward.
  - **Backwards clock**: storage save in season 6 with history `[h]`; store clock in season 2 with `lastSeen` at that clock; load and `tick(clock + 1000)` → `season.seasonIndex === 6`, history still `[h]`, no new ledger reward.
  - **Season screen open rolls over once**: store started at `seasonEndMs(2) - 1000` with season 2 points 100000; `setTab('more')`; set `clock = seasonStartMs(3) + 1000`; `openMoreView('season')` → moreView `'season'`, season 3, one archive and one rank ledger entry, autosave scheduled; `openMoreView('story')`, then `openMoreView('season')` again with a later clock in season 3 → still one archive/reward.
- [ ] **Step 2: Write `gameStore.more.test.ts`** reusing the same harness:
  - Fresh runtime has `moreView: 'hub'`, `storyChapterId: null`.
  - `setTab('more')`; `openMoreView('story')` → `moreView 'story'`; `getBackDecision()` equals `{ visible: true, action: 'return-more-hub' }`; `closeMoreView()` → hub/null and decision `{ visible: true, action: 'return-upgrades' }`; `closeMoreView()` again does not notify. For each of `'season'`, `'rankings'`, `'preview-tools'`, `'settings'`: `openMoreView(v)` sets `moreView`, clears any `storyChapterId`, and `handleEscape(clock)` returns to hub with tab still `'more'`.
  - `openMoreView('rankings')` while tab is `'upgrades'` → no-op. While a dismissible modal is open (e.g. `openRelocation` on eligible save, or onboarding replay), `getBackDecision()` still reports the modal action, and `handleEscape` dismisses the modal first; the next `handleEscape` closes the More sub-view.
  - `openStoryChapter`: on a save with `staff.unlockedIds: ['cashier']`, after `setTab('more')` → `moreView 'chapter'`, `storyChapterId 'first_hire'`, `save.story.readIds` contains it, one `chapterRead` event, autosave scheduled; calling again emits no further event, leaves one id, keeps view; opening an already-read chapter after `openMoreView('story')` opens it without events. Locked chapter (fresh save, `first_hire`) → no state/runtime change, no event, no notify. `openStoryChapter('empty_pocket')` while tab is `'upgrades'` → no-op.
  - `setTab` resets: from More/`'season'` to `'daily'` → hub/null; from `'upgrades'` to `'more'` → hub/null; `setTab('more')` while on More in `'season'` → hub/null and notifies; `setTab('daily')` while already `'daily'` → no notify.
  - **New Game**: read `empty_pocket`, set season points/claims/history, `setTab('more'); openMoreView('settings')`, `openNewGame(clock); confirmNewGame(clock)` → runtime `{ moreView: 'hub', storyChapterId: null }`, `save.story.readIds []`, `save.season` equals `createSeasonState(seasonIndexForDay(clock))` with empty history, `storyStatus(save)[0]` is `isNew: true`, settings (sfx/music/reduceMotion) preserved, ledger empty.
- [ ] **Step 3: Run to confirm failure** (`npx vitest run src/store/__tests__/gameStore.season.test.ts src/store/__tests__/gameStore.more.test.ts`), implement, fix runtime-literal assertions in `gameStore.test.ts`, rerun those plus the existing store suites (`npx vitest run src/store`) → PASS.
- [ ] **Step 4: Telegram test**: in `telegram.test.ts` add a fake store whose `getBackDecision` returns `{ visible: true, action: 'return-more-hub' }`; fire the fake BackButton click → `closeMoreView` called once, `handleEscape`/`setTab` not called; existing `'return-upgrades'` case still calls `setTab('upgrades')`; BackButton visibility still mirrors `visible`. Run `npx vitest run src/platform/__tests__/telegram.test.ts` → PASS.
- [ ] **Step 5: `npm run verify`**, then commit: `git add src/store/gameStore.ts src/platform/telegram.ts src/store/__tests__/gameStore.season.test.ts src/store/__tests__/gameStore.more.test.ts src/store/__tests__/gameStore.test.ts src/platform/__tests__/telegram.test.ts` / `git commit -m "feat: wire seasons, story reads, and More navigation into the store"`.

---

### Task 6: City-atlas backgrounds, 320-tall scene, and backdrop layout math

**Files:**
- Modify: `src/art/cityStage.ts` (background atlas source, `STAGE_HEIGHT`, split background/dynamic drawing, add `fitBackdrop`/`drawBackdrop`, extend `StageContext`)
- Modify: `src/art/__tests__/cityStage.test.ts`
- Modify: `src/ui/__tests__/shell.test.tsx` only where the 320-tall stage changes an assertion (final replacement happens in Task 7)

**Interfaces:**
- Consumes: `Atlas`, `AtlasSprite` from `atlas.ts`; existing `drawSprite`, `drawPixelText`, `PIXEL_TEXT_COLORS`, `normalizePixelText`, `heroTierFromLevels`, `heroSpriteNames`, `CityStageInput`, `STAGE_WIDTH = 180`, `HERO_X = 58`, `HERO_Y = 134`, `BACKGROUND_LAYERS`.
- Produces (additions/changes in `cityStage.ts`):

```ts
export const STAGE_WIDTH = 180;
export const STAGE_HEIGHT = 320; // was 208
export const BACKGROUND_LAYERS = ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground'] as const;
export interface StageContext {
  // existing members unchanged, plus optional transform hooks used by drawBackdrop:
  save?(): void; restore?(): void; translate?(x: number, y: number): void;
}
export function drawCityBackground(ctx: StageContext, input: CityStageInput): void; // the four bg layers, from input.city only
export function drawCityDynamic(ctx: StageContext, input: CityStageInput): void;  // hero, customers, bubbles, tap bursts, welcome banner, coins/items
export function drawCityStage(ctx: StageContext, input: CityStageInput): void;    // drawCityBackground then drawCityDynamic
export interface BackdropLayout {
  scale: 2 | 3;
  tileWidth: number;   // STAGE_WIDTH * scale
  tileHeight: number;  // STAGE_HEIGHT * scale
  columns: number;     // max(1, ceil(viewportWidth / tileWidth))
  offsetX: number;     // -floor((columns * tileWidth - viewportWidth) / 2)
  offsetY: number;     // viewportHeight - tileHeight (negative crops the sky; positive means sky fill above)
  centerColumn: number; // clamp(floor((viewportWidth / 2 - offsetX) / tileWidth), 0, columns - 1)
  viewportWidth: number;
  viewportHeight: number;
}
export function fitBackdrop(viewportWidth: number, viewportHeight: number): BackdropLayout; // scale = viewportWidth < 540 ? 2 : 3
export function drawBackdrop(ctx: StageContext, input: CityStageInput, layout: BackdropLayout): void;
```

`drawCityBackground`: for each `name` in `BACKGROUND_LAYERS`, look up `input.city.sprites[name]` and draw it from `input.city.image` at the scene origin (0,0) covering the full 180×320 scene; missing sprites are skipped. **Never** look up background names in `input.common`; `common` is only for dynamic sprites (hero parts, customers, bubbles, tap bursts, coins, banner, `city_wipe` continues to come from `common`).

`drawBackdrop`: uses `ctx.save?.()`/`ctx.translate?.(dx, dy)`/`ctx.restore?.()`; (1) for every column, stack `bg_sky` from the city atlas at `(colX, offsetY - k * tileHeight)` for `k = 1..ceil(max(0, offsetY) / tileHeight)` to fill a tall-viewport gap above the scene (drawn from the city atlas, never stretched); (2) for each column `0..columns-1` translate to `(offsetX + col * tileWidth, offsetY)` and call `drawCityBackground`; (3) translate to the center column and call `drawCityDynamic` only (hero/customers exist once); (4) when `input.wipe` is active (existing wipe input/frame), draw `city_wipe` over every column at stage origin so the whole viewport wipes.

Pinned `fitBackdrop` results:

| viewport | scale | tile | columns | offsetX | offsetY | centerColumn |
|---|---|---|---|---|---|---|
| 360×640 | 2 | 360×640 | 1 | 0 | 0 | 0 |
| 390×844 | 2 | 360×640 | 2 | -165 | 204 | 1 |
| 768×1024 | 3 | 540×960 | 2 | -156 | 64 | 1 |
| 1280×800 | 3 | 540×960 | 3 | -170 | -160 | 1 |
| 1440×900 | 3 | 540×960 | 3 | -90 | -60 | 1 |

- [ ] **Step 1: Update `cityStage.test.ts` first.** Move `bg_sky`, `bg_skyline`, `bg_midground`, `bg_ground` out of the test’s `COMMON_SPRITES` into a `CITY_SPRITES` list; add a **separate** `common` atlas that also contains decoy `bg_*` sprites (with the same names but different source rectangles and image) to prove the atlas choice. Tests:
  - `expect(STAGE_HEIGHT).toBe(320)`; drawing a scene with `drawCityStage` covers the full 320 height (background ground draw destination height 320).
  - **Background source atlas**: record `drawImage` calls `{ image, sx, sy, sw, sh, dx, dy, dw, dh }`; the four background draws use `cityAtlas.image` and the city bg sprites’ source rects, and no draw of a `bg_*` source rect uses `commonAtlas.image`; the four bg draws come first in order `bg_sky → bg_skyline → bg_midground → bg_ground`; hero/customers follow. (Fails on the current bug where backgrounds are looked up in `common`.)
  - Existing scene assertions updated for the new indices and 320 height: hero drawn at `(HERO_X, HERO_Y)` after the 4 background draws (or find by source rect, not a magic index), customers and bubbles still drawn, `_flash`/`_locked` hero variants, tap bursts, welcome banner, wipe still verified.
  - `fitBackdrop` table above (`it.each`), plus `drawBackdrop`: for 390×844 the sky layer is drawn from the city atlas for the top-gap tiles, every column gets the four bg layers from the city atlas, the hero sprite is drawn exactly once (center column) with the right source rect, and with wipe active `city_wipe` is drawn once per column from `common`; for 1280×800 there is no sky top-gap fill but three columns of backgrounds and one dynamic pass. Extend the recording context with `save/restore/translate` no-ops.
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/art/__tests__/cityStage.test.ts`), implement the changes in `cityStage.ts`, rerun → PASS.
- [ ] **Step 3: Fix knock-on assertions**: run `npx vitest run src/ui/__tests__/shell.test.tsx src/art`; adjust only assertions that encode the old 208 height or old background draw list. Do not weaken tap/pause/reduced-motion assertions. Run `npm run verify` → PASS.
- [ ] **Step 4: Commit.** `git add src/art/cityStage.ts src/art/__tests__/cityStage.test.ts src/ui/__tests__/shell.test.tsx` / `git commit -m "fix: draw city backgrounds from the city atlas at full 320px height"`.

---

### Task 7: `CityBackdrop` full-viewport scene; retire `CityStageView`

**Files:**
- Create: `src/ui/CityBackdrop.tsx`, `src/ui/__tests__/cityBackdrop.test.tsx`
- Delete: `src/ui/CityStageView.tsx`
- Modify: `src/ui/AppShell.tsx` (render backdrop once; remove `<CityStageView />` from the grid; layout layering; `data-testid="stage-container"` moves to the canvas), `src/ui/SprintMode.tsx` (remove inline `<CityStageView mode="sprint" />` at line ~114), `src/index.css` (fixed full-viewport canvas + stacking helpers), `src/ui/__tests__/shell.test.tsx` (mock `drawBackdrop` instead of `drawCityStage`; delete the `describe('CityStageView')` block and fix stage assertions)
- Test: `src/ui/__tests__/cityBackdrop.test.tsx` (port the old stage tests; keep every behavioral assertion)

**Interfaces:**
- Consumes: `loadAtlas`, `loadCustomersMeta`, `Atlas`, `CustomersMeta`; `drawBackdrop`, `fitBackdrop`, `heroTierFromLevels`, `BackdropLayout`, `CityStageInput`, `StageParticle`; `advanceCustomerSim`, `createCustomerSim`, `CustomerSim`; `resolveCity`, `CITY_DEFS`; `useGameStore`, `useGameSelector`, `useGameEvents`.
- Produces:

```tsx
export interface CityBackdropProps { mode?: 'main' | 'sprint' }
export function CityBackdrop(props: CityBackdropProps): ReactElement;
```

Behavior (carry over from `CityStageView` unless stated):
- One `<canvas>` fixed to the viewport (`className="city-backdrop pixelated fixed inset-0 z-0 block h-full w-full"`, `style={{ imageRendering: 'pixelated' }}`), `role="img"`, aria-label exactly as before: main `${city.name} market: ${heroName} level ${level}`; sprint `${city.name} Sprint market: ${heroName} level ${level} (temporary Sprint store)`. `data-testid="stage-container"` is on the canvas. On pointerdown with `event.target === event.currentTarget` (and not inside a button/link/input): `mode === 'sprint' ? store.tapSprint() : store.tapMain(undefined, 'stage')`.
- Viewport tracking: state `{ width, height }` initialised from `window.innerWidth/innerHeight`, updated on `window` `resize` (and `visualViewport?.resize` when present). `layout = fitBackdrop(width, height)`. Canvas backing store = `Math.round(width * dpr) × Math.round(height * dpr)` where `dpr = window.devicePixelRatio || 1`; draw with `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`, `ctx.imageSmoothingEnabled = false`, then `drawBackdrop(ctx, input, layout)`.
- Hero/levels: main uses `save.economy.levels` and `resolveCity(save.economy.relocationCount)`; `mode === 'sprint' && sprint !== null` uses `sprint.round.levels` with the same city. Assets: `common` atlas, `city:${city.atlasKey}` atlas, `customers` meta, memoized per mount (same `promiseCacheRef` pattern); failed load shows a fixed, visible `role="note"` element with text `Stage preview unavailable — controls still work` and no canvas.
- Event reactions and animation state (customer sim, pay particles at `{x: 90, y: floor_y - 26, age: 0}`, 600 ms particle life/600 ms flash, 1800 ms welcome banner, 900 ms wipe label) are ported unchanged, including `data-testid="stage-wipe"` text while `wipeText !== null && !reduceMotion`.
- **Single loop**: one rAF chain. It runs only when `assets !== null`, not `reduceMotion`, `runtimeVisible`, `document.visibilityState !== 'hidden'`, and `runtime.sprint?.phase !== 'playing'` (the spec's “phase not idle” pause). `visibilitychange` listener is registered regardless of initial state. Reduced motion draws exactly one static frame (`drawFrame(performance.now(), 0)`, no rAF, no flash/banner/particles, no wipe).
- `AppShell`: render `<CityBackdrop mode={sprint !== null ? 'sprint' : 'main'} />` as the first child of the root `data-testid="app-shell"` div. Remove `<CityStageView />` from the grid column (left column keeps `TapControls` + `RelocationBar`). Keep `data-testid="app-grid"` and all existing grid classes except adding `relative z-10`; give the storage banner, Sprint header/SprintMode wrapper, Hud and nav stacking above the canvas (`relative z-10` / nav keeps its existing z-index and adds stacking as needed). The root div loses the opaque `bg-paper` background (use `bg-transparent`); modal host and toast viewport keep their high layers.

- [ ] **Step 1: Write `cityBackdrop.test.tsx`** by porting the old `describe('CityStageView')` tests and fixtures (mocked `loadAtlas`/`loadCustomersMeta`, recording canvas context, manual rAF queue, `renderWithStore`), with these assertions:
  - Main mode renders `role="img"` named `/Brightport market:/` after load, canvas has `pixelated` class and `style.imageRendering === 'pixelated'`, `data-testid="stage-container"` is the canvas, and `drawBackdrop` was called with a layout equal to `fitBackdrop(window.innerWidth, window.innerHeight)`, the `common` atlas, the `brightport` city atlas and the expected hero tier/ownership. Canvas backing size equals `Math.round(width * dpr) × Math.round(height * dpr)`; changing `window.innerWidth/innerHeight` and firing `resize` calls `drawBackdrop` again with the new viewport layout.
  - Sprint mode with a `playing` Sprint run uses `sprint.round.levels` for the hero and labels `/Sprint market/`; the same store in main mode labels `/market:/` with the main levels.
  - Switching city (relocation or save override with `relocationCount` crossing the threshold) loads the new city atlas (`loadAtlas` called with that city's `atlasKey`) and passes it to `drawBackdrop`; `common` and `customers` are loaded once across the switch.
  - Tap: `fireEvent.pointerDown(canvas)` calls the store's `tapMain(undefined, 'stage')` in main mode (spy on `store.tapMain`), `tapSprint()` in sprint mode; a pointerdown on an element inside the grid/panel does not call either.
  - Loop: after load `rafPending.size === 1`; one rAF tick draws once and schedules exactly one next frame; with `document.visibilityState` “hidden” + `visibilitychange` → `rafPending.size === 0`, no draws while hidden; “visible” + event → resumes and draws. With the Sprint run in `playing` phase, no rAF is scheduled; after the run leaves `playing` it starts. Under `reduceMotion` there is one draw and zero pending rAF frames, and the `CityStageInput` has no `banner`/`particles`; a purchase flash or banner does not animate.
  - Purchase event sets `flash` true within its window and false after; relocation event shows `stage-wipe` with the destination city name and removes it after 900 ms (fake timers), not shown under reduced motion.
  - Load failure: `loadAtlas` rejects → `screen.findByRole('note')` has the fallback text, no canvas; restore `loadAtlas` in the next test.
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/ui/__tests__/cityBackdrop.test.tsx`), implement `CityBackdrop.tsx`, wire `AppShell`/`SprintMode`, delete `CityStageView.tsx`, rerun → PASS.
- [ ] **Step 3: Update `shell.test.tsx`**: replace the `drawCityStage` mock with `drawBackdrop: vi.fn(actual.drawBackdrop)` (keep `fitBackdrop` actual) and delete the `describe('CityStageView')` block; `findByRole('img', { name: /Brightport market:/ })`, the `app-shell reduce-motion` class, `app-grid`, storage banner, tabs and toast assertions remain, with canvas queries updated from the 208/416/624 heights to viewport-sized canvases. Run `npx vitest run src/ui/__tests__` → PASS.
- [ ] **Step 4: `npm run verify`**, then commit: `git add -A src/ui src/index.css` / `git commit -m "feat: add full-viewport city backdrop and retire the inline stage"`.

---

### Task 8: Sprite kit foundations — 9-slice geometry, surface, icon, panel, button, toggle

**Files:**
- Create: `src/ui/kit/nineSlice.ts`, `src/ui/kit/atlas.ts` (`useAtlas(name)` hook), `src/ui/kit/SpriteSurface.tsx`, `src/ui/kit/SpriteIcon.tsx`, `src/ui/kit/SpritePanel.tsx`, `src/ui/kit/SpriteButton.tsx`, `src/ui/kit/SpriteToggle.tsx`
- Create tests: `src/ui/kit/__tests__/nineSlice.test.ts`, `src/ui/kit/__tests__/helpers.tsx`, `src/ui/kit/__tests__/primitives.test.tsx`
- Modify: `src/index.css` (sprite text/backing tokens)

**Interfaces:**
- Consumes: `loadAtlas`, `Atlas`, `AtlasSprite`; `drawSprite` from `../../art/cityStage`.
- Produces (`src/ui/kit/nineSlice.ts`):

```ts
export interface SliceInsets { top: number; right: number; bottom: number; left: number }
export interface NineSliceRect { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number }
export const NINE_SLICE_INSETS: Record<'panel_9slice' | 'modal_9slice' | 'toast_9slice' | 'button_normal' | 'button_pressed' | 'button_disabled' | 'button_glow' | 'tab_bg_on' | 'tab_bg_off', SliceInsets>;
export function computeNineSlice(source: { x: number; y: number; w: number; h: number }, insets: SliceInsets, dest: { x: number; y: number; w: number; h: number }, scale: number): NineSliceRect[];
export function drawNineSlice(ctx: CanvasRenderingContext2D, atlas: Atlas, spriteName: keyof typeof NINE_SLICE_INSETS, dest: { x: number; y: number; w: number; h: number }, scale: number): boolean;
```
Insets: `panel_9slice` 5 all sides; `modal_9slice` 6 all sides; `toast_9slice` 5 all sides; all four `button_*` `{ top: 4, right: 5, bottom: 4, left: 5 }`; `tab_bg_on`/`tab_bg_off` 5 all sides. Geometry: corners at `scale × inset`; clamp corner sizes so left+right ≤ dest.w and top+bottom ≤ dest.h (`cl = min(insets.left*scale, floor(w/2))`, `cr = min(insets.right*scale, w - cl)`, same for rows); middle source spans `w - left - right`; emit row-major non-empty pieces (tl, top, tr, left, center, right, bl, bottom, br) skipping any zero width/height piece. `drawNineSlice` uses the first frame rect, sets `ctx.imageSmoothingEnabled = false`, draws each rect with `drawImage(atlas.image, sx, sy, sw, sh, dx, dy, dw, dh)`, returns `false` without drawing when the sprite is missing.

- Produces (`src/ui/kit/atlas.ts`): `export function useAtlas(name: AtlasName): Atlas | null` — loads via `loadAtlas(name)` in an effect, returns the atlas once resolved (cached by name in a module map so components on the same atlas share it), stays `null` while loading or on failure. `export type AtlasName = 'common' | string` (city keys such as `'brightport'` work).

- Produces (`SpriteSurface.tsx`):
```tsx
export interface SpriteSurfaceProps { draw: (ctx: CanvasRenderingContext2D, size: { width: number; height: number }) => void; className?: string; }
export function SpriteSurface(props: SpriteSurfaceProps): ReactElement; // <canvas aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }}>
```
Measures its own box with `ResizeObserver` (fallback: `window` resize + `clientWidth/Height`), renders the canvas at `round(cssW*dpr) × round(cssH*dpr)`, sets the transform to `dpr`, `imageSmoothingEnabled = false`, and calls `draw(ctx, { width: cssW, height: cssH })`. Swallows missing 2D context (draws nothing). Helper `export function pixelScaleFor(width: number): 2 | 3` = `width >= 300 ? 3 : 2`.

- Produces (`SpriteIcon.tsx`):
```tsx
export interface SpriteIconProps { name: string; atlas?: AtlasName; scale?: 2 | 3; frame?: number; className?: string; }
export function SpriteIcon(props: SpriteIconProps): ReactElement; // aria-hidden span wrapping a <canvas data-sprite={name} data-atlas={atlas ?? 'common'}> sized sprite.w*scale × sprite.h*scale (backing = CSS px); draws the given frame (default 0) of `name`; empty aria-hidden span with no canvas when sprite/atlas missing
```

- Produces (`SpritePanel.tsx`):
```tsx
export interface SpritePanelProps extends HTMLAttributes<HTMLDivElement> { padded?: boolean; children: ReactNode; }
export function SpritePanel({ padded = true, className, children, ...rest }: SpritePanelProps): ReactElement;
```
`<div className={"sprite-panel relative isolate isolate-scope " + (padded ? "p-3 sm:p-4 " : "") + className} {...rest}>` with a `<SpriteSurface>` sibling drawn first (absolute, behind; 9-slice `panel_9slice` filling the whole box at `pixelScaleFor(width)` on `#342c54`) and children in `<div className="relative z-10 min-w-0">`. CSS: `.sprite-panel { background-color: #342c54; color: #f7efe1; border-radius: 4px; }`.

- Produces (`SpriteButton.tsx`):
```tsx
export interface SpriteButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  glow?: boolean; size?: 'sm' | 'md' | 'lg'; fullWidth?: boolean; className?: string; children: ReactNode;
}
export function SpriteButton(props: SpriteButtonProps): ReactElement;
```
Real `<button>` (default `type="button"`), base `sprite-button relative isolate inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden px-3 py-2 font-bold leading-tight`, `size` paddings (`sm`: `px-2.5 py-1.5 text-sm`, `md`: `px-3.5 py-2 text-base`, `lg`: `px-5 py-2.5 text-lg`), `fullWidth` → `w-full`. Tracks `pressed` via `onPointerDown`/`onPointerUp`/`onPointerLeave`/`onPointerCancel` (and `onKeyDown`/`onKeyUp` for Space/Enter) while forwarding the consumer's handlers; sprite choice while rendering: `disabled` → `button_disabled`; else `pressed` → `button_pressed`; else `glow` → `button_glow`; else `button_normal`. The canvas draws the 9-slice for the chosen name. Text/backing CSS: normal/pressed `color: #f7efe1` on `#4267b8` (pressed `#2c3f82`), glow `color: #140f0c` on `#4a9444`, disabled `color: #e8e4ef` on `#837e9c`; `.sprite-button:focus-visible` keeps a 3px high-contrast outline (`outline: 3px solid #f7efe1; outline-offset: 3px;` plus a dark outer ring via box-shadow).

- Produces (`SpriteToggle.tsx`):
```tsx
export interface SpriteToggleProps { checked: boolean; onChange: (next: boolean) => void; label: string; className?: string; }
export function SpriteToggle(props: SpriteToggleProps): ReactElement;
```
A real `<button type="button" role="switch" aria-checked={checked} aria-label={label}>` (preserves the accessible names `Sound effects`, `Music`, `Reduce motion`), minimum 44px height, containing the label text (caller may pass children instead of duplicating) and a `SpriteIcon`-style canvas drawing `toggle_on`/`toggle_off` at 2x (24×16 → 48×32) chosen by `checked`. Wait: existing `SettingsPanel` renders the button with the visible label itself; keep `label` visible as text inside the button, so the switch is the whole row: `<button role="switch" aria-checked aria-label={label} className="...flex w-full items-center justify-between gap-3 px-1 py-2 min-h-[44px] text-left">` with `<span>{label}</span>` and the toggle canvas. Clicking calls `onChange(!checked)`.

**Styling tokens (`src/index.css`)**: add `--sprite-panel: #342c54; --sprite-cream: #f7efe1; --sprite-ink: #140f0c; --sprite-blue: #4267b8; --sprite-blue-dark: #2c3f82; --sprite-green: #4a9444; --sprite-disabled: #837e9c; --sprite-ember: #e65c2e;` and the `.sprite-panel`, `.sprite-button`, `.sprite-tab`, `.sprite-modal`, `.sprite-toast` base rules (opaque `background-color` matching the sprite interior, `color: var(--sprite-cream)`). Every canvas layer is `aria-hidden` and `pointer-events: none`; content sits in a `relative z-10` wrapper so text contrast is always against an opaque backing.

- [ ] **Step 1: `nineSlice.test.ts`**: panel 24×24 with insets 5 at scale 3 into `{x:10,y:20,w:300,h:180}` → 9 rects in row-major order; exact first rect `{sx:0,sy:0,sw:5,sh:5,dx:10,dy:20,dw:15,dh:15}`, top-middle `{sx:5,sy:0,sw:14,sh:5,dx:25,dy:20,dw:270,dh:15}`, bottom-right `{sx:19,sy:19,sw:5,sh:5,dx:295,dy:185,dw:15,dh:15}`; the union tiles the destination exactly (sum of rect areas equals 300×180, no overlaps for a sampled grid); small destination 20×12 at scale 3 → every rect has positive size and lies within the destination, no row/col extends outside; buttons use insets `{4,5,4,5}` producing a 9-patch at scale 2; `drawNineSlice` with a recording ctx draws 9 images for a full-size dest, uses the atlas image/source rects, sets `imageSmoothingEnabled = false`, and returns `false` drawing nothing when the sprite is absent.
- [ ] **Step 2: `helpers.tsx`**: mock `loadAtlas` (returns a resolved atlas with unique source rects per sprite from a `makeAtlas(names: string[])` builder: cell 32×32, `x = (index % 8) * 32`, `y = floor(index/8) * 32`, `image` = a sentinel object), a `RecordingContext` that records `drawImage(image, sx, sy, ...)` calls as `{ image, sx, sy }` and implements `setTransform`, `save/restore/translate`, `fillRect`, `clearRect`; `installCanvasMock()` stubs `HTMLCanvasElement.prototype.getContext` to return a fresh recording context per canvas, and a `MockResizeObserver` whose `observe(el)` immediately invokes the callback with `{ contentRect: { width: 320, height: 120 } }` (overridable per element); `drawnSprites(canvas, atlas)` maps recorded source rects back to sprite names. Export `cleanupCanvasMock()` for `afterEach`.
- [ ] **Step 3: `primitives.test.tsx`** (render, `await waitFor` for atlas load):
  - `SpriteIcon name="coin"` draws exactly the `coin` sprite region from the listed atlas at 2x canvas size 32×32; unknown name draws nothing and has no text; `frame={1}` uses the second frame column for a multi-frame sprite.
  - `SpritePanel` renders children visibly, exposes no extra landmark, its canvas is `aria-hidden="true"` and `pointer-events: none`, and its recording context received nine-slice draws of `panel_9slice` (top-left source at the sprite’s origin, bottom-right at sprite origin + (w-5, h-5)); text content stays outside the canvas.
  - `SpriteButton`: enabled draws `button_normal`; `fireEvent.pointerDown` → redraw uses `button_pressed`; pointer up/leave → `button_normal`; `glow` draws `button_glow`; `disabled` draws `button_disabled` and `onClick` is not called; `aria-label`/`type="submit"`/`onClick` pass through; keyboard focus ring class present (`focus-visible` outline in CSS is asserted by class, not jsdom painting).
  - `SpriteToggle`: `role="switch"`, `aria-checked` mirrors `checked`, accessible name is `label`, click calls `onChange(!checked)` once, canvas draws `toggle_on` when checked and `toggle_off` when unchecked, and the visible label text is inside the button.
- [ ] **Step 4: Run to confirm failure** (`npx vitest run src/ui/kit`), implement, rerun → PASS.
- [ ] **Step 5: `npm run verify`**, commit: `git add src/ui/kit src/index.css` / `git commit -m "feat: add sprite kit foundations (9-slice, panel, button, toggle, icon)"`.

---

### Task 9: Sprite kit controls — tabs, bars, staff card, modal frame, toast frame

**Files:**
- Create: `src/ui/kit/draw.ts` (`drawScaledSprite`), `src/ui/kit/SpriteTabs.tsx`, `src/ui/kit/SpriteBar.tsx`, `src/ui/kit/SpriteStaffCard.tsx`, `src/ui/kit/SpriteModal.tsx`, `src/ui/kit/SpriteToast.tsx`
- Create tests: `src/ui/kit/__tests__/controls.test.tsx` (reuse `helpers.tsx` from Task 8)
- Modify: `src/ui/kit/__tests__/helpers.tsx` only if the recording context needs `scale`/`translate` helpers.

**Interfaces:**
- Consumes: `useAtlas`, `SpriteSurface`, `SpriteIcon`, `pixelScaleFor`, `drawNineSlice`, `NINE_SLICE_INSETS` from Task 8; `Atlas`.
- Produces:

```ts
// draw.ts
export function drawScaledSprite(ctx: CanvasRenderingContext2D, atlas: Atlas, name: string, x: number, y: number, scale: number, frame?: number): boolean;
```

```tsx
// SpriteTabs.tsx
export interface SpriteTabItem<T extends string> { id: T; label: ReactNode; iconOn: string; iconOff: string; badge?: number; }
export interface SpriteTabsProps<T extends string> {
  items: readonly SpriteTabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;           // applied to the role="tablist" element
  idPrefix?: string;            // buttons get id `${idPrefix}-${id}`
  panelId?: (id: T) => string;  // aria-controls on the selected tab only
  tabRef?: (id: T, el: HTMLButtonElement | null) => void;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  badgeLabel?: (count: number) => string; // default `${count} claimable`
}
export function SpriteTabs<T extends string>(props: SpriteTabsProps<T>): ReactElement;
```
Each tab is a real `<button type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1} aria-controls={selected ? panelId?.(id) : undefined}>`; min height 44px; the tab canvas (absolute, behind content) draws `tab_bg_on` for the selected tab and `tab_bg_off` for the others as a 9-slice at `pixelScaleFor(tabWidth)`; the icon is `<SpriteIcon name={selected ? iconOn : iconOff} scale={2} />`; label and badge sit in `relative z-10`. Badges render only when `badge > 0` as `<span aria-label={badgeLabel(badge)} className="num ...">{badge}</span>`. CSS: `.sprite-tab[aria-selected="true"] { background-color: #4267b8; color: var(--sprite-cream); } .sprite-tab[aria-selected="false"] { background-color: #342c54; color: var(--sprite-cream); } .sprite-tab:focus-visible { outline: 3px solid var(--sprite-cream); outline-offset: -3px; }`.

```tsx
// SpriteBar.tsx
export type SpriteBarKind = 'progress' | 'timer' | 'pips' | 'cap';
export type SpriteBarTone = 'green' | 'blue' | 'ember';
export interface SpriteBarProps { kind?: SpriteBarKind; value: number; max: number; label: string; tone?: SpriteBarTone; className?: string; }
export function SpriteBar(props: SpriteBarProps): ReactElement;
```
Renders `<div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={clampedValue} data-kind={kind} data-tone={tone} className={"sprite-bar relative isolate overflow-hidden " + sizeClass + " " + className}>` with a filled `SpriteSurface` behind and no text. `kind` defaults to `'progress'`, `tone` to `'green'`. `ratio = clamp(max > 0 ? value / max : 0, 0, 1)` (non-finite value → 0). Default size classes: progress `h-4 w-full`, cap `aspect-[5/1] w-full`, pips `aspect-[7/2] w-28`, timer `h-10 w-10`. Drawing on the common atlas:
- `progress`: `drawNineSlice` `bar_frame` filling the box at `scale = pixelScaleFor(width)`; inner area = box inset by `2*scale` on each side; when `ratio > 0` draw `bar_fill_${tone}` (default `green`) into the inner left `floor(innerW * ratio / scale) * scale` pixels at full inner height (skip when the computed width is 0). `tone` colours: green `#4a9444`, blue `#4267b8`, ember `#e65c2e` (CSS backing for the progressbar).
- `timer`: draw `timer_ring` frame `min(frames - 1, floor(ratio * frames))` scaled to fit the box; backing `#342c54`.
- `pips`: draw `wait_pips` frame `min(frames - 1, floor(ratio * frames))` scaled to fit the box.
- `cap`: draw `cap_meter` frame `min(frames - 1, floor(ratio * frames))` scaled to fit; when `ratio >= 1` also draw `cap_full_pulse` frame 0 scaled to fit (reduced motion does not matter: static frame 0 is fine). Label text is not drawn by the component; screens render their own real text.

```tsx
// SpriteStaffCard.tsx
export const STAFF_CARD_SPEC = { width: 24, height: 32, staff: [4, 3], perk: [14, 22] } as const; // matches public/art/staff.json offsets
export interface SpriteStaffCardProps { staffId: string; rarity: 'common' | 'rare' | 'epic'; perk: string; scale?: 2 | 3; className?: string; }
export function SpriteStaffCard(props: SpriteStaffCardProps): ReactElement; // aria-hidden canvas, data-sprites={`${frame} ${staff} ${perk}`}, 24*scale × 32*scale CSS px; draws staff_frame_{rarity} at (0,0), staff_{staffId} at (4*scale, 3*scale), perk_{perk} at (14*scale, 22*scale), all frame 0
```

```tsx
// SpriteModal.tsx — presentational 9-slice frame used by Modal.tsx; forwards div props (role, aria-modal, aria-labelledby, ...)
export interface SpriteModalProps extends HTMLAttributes<HTMLDivElement> { children: ReactNode; }
export function SpriteModal({ className, children, ...rest }: SpriteModalProps): ReactElement;
```
`<div className={"sprite-modal relative isolate overflow-hidden rounded-[6px] " + className} {...rest}>` with `SpriteSurface` drawing `modal_9slice` via `drawNineSlice` at `pixelScaleFor(width)` over the full box and `<div className="relative z-10 p-4 sm:p-5">{children}</div>`. CSS `.sprite-modal { background-color: #342c54; color: var(--sprite-cream); }`.

```tsx
// SpriteToast.tsx
export interface SpriteToastProps { tone: 'info' | 'success' | 'warn'; children: ReactNode; className?: string; }
export function SpriteToast(props: SpriteToastProps): ReactElement;
```
`<div className={"sprite-toast relative isolate overflow-hidden rounded-[4px] " + className}>` with `SpriteSurface` drawing `toast_9slice` 9-slice; content row in `relative z-10 flex items-center gap-2 px-3 py-2`: `<SpriteIcon name={tone === 'warn' ? 'toast_warn' : 'toast_ok'} scale={2} />` then children. CSS `.sprite-toast { background-color: #342c54; color: var(--sprite-cream); }`.

- [ ] **Step 1: Write `controls.test.tsx`.**
  - `SpriteTabs`: 5 items `['upgrades','daily','sprint','crew','more']` mapped to icon pairs `tab_business`, `tab_goals`, `tab_ranks`, `tab_staff`, `tab_wallet` (each with `_off` variant). `getByRole('tablist', { name: 'Game sections' })`; 5 `tab` roles with the labels; selected tab `aria-selected="true"`, `tabindex="0"`, `aria-controls="panel-upgrades"`; others `aria-selected="false"`, `tabindex="-1"`, no `aria-controls`; `idPrefix="tab"` gives ids `tab-upgrades`, …; click on another tab calls `onChange('daily')`; keydown on the tablist reaches `onKeyDown`; `tabRef` receives each button; selected tab canvas drew `tab_bg_on` + `tab_business`, an unselected one drew `tab_bg_off` + `tab_goals_off`; badge 2 renders `aria-label="2 claimable"`, badge 0 renders none.
  - `SpriteBar` progress: role/aria values and label; clamping (`value > max` → `aria-valuenow` = max but ratio 1; negative/NaN → 0); draws `bar_frame` + `bar_fill_green` by default, `bar_fill_blue`/`bar_fill_ember` with those tones; ratio 0.5 fill rect has the expected width; value 0 draws the frame and no fill sprite; a wide 320px box uses 9-slice (9 `bar_frame` draws).
  - `SpriteBar` `timer` at 0.75 draws `timer_ring` with frame index `min(12, floor(0.75*13)) = 9`; at 0 draws frame 0; at 1 draws frame 12. `pips` at 0.5 draws `wait_pips` frame 2 (of 0..3). `cap` at 0.5 draws `cap_meter` frame 4 (of 0..8) and no `cap_full_pulse`; at max draws `cap_meter` frame 8 and `cap_full_pulse` frame 0.
  - `SpriteStaffCard` at scale 2: canvas 48×64, aria-hidden, draws in order `staff_frame_common` at dest (0,0), `staff_cashier` at dest (8,6), `perk_coins` at dest (28,44); `rarity="epic"` uses `staff_frame_epic`; `perk="offline"` draws `perk_offline`.
  - `SpriteModal`: renders children, forwards `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; canvas `aria-hidden` and drew 9-slice `modal_9slice` (9 draws on a 320px box).
  - `SpriteToast`: `tone="warn"` draws `toast_warn` and nine-slice `toast_9slice`; `tone="success"` and `"info"` draw `toast_ok`; children visible.
- [ ] **Step 2: Run to confirm failure** (`npx vitest run src/ui/kit`), implement, rerun → PASS.
- [ ] **Step 3: `npm run verify`**, commit: `git add src/ui/kit` / `git commit -m "feat: add sprite kit controls (tabs, bars, staff card, modal and toast frames)"`.

---

### Task 10: Asset registry, coverage test, font corpus test

**Files:**
- Create: `src/art/assetUsage.ts`, `src/art/__tests__/assetUsage.test.ts`, `src/art/__tests__/fontCorpus.test.ts`

**Interfaces:**
- Produces (`src/art/assetUsage.ts`):

```ts
export const CITY_ATLAS_KEYS = ['brightport', 'amberfield', 'neon_heights', 'pinevale', 'duskhaven', 'frostmere'] as const;
export interface AssetMapping { surface: string; how: string }
export const ASSET_USAGE: Readonly<Record<string, readonly AssetMapping[]>>;
export function usageFor(spriteName: string): readonly AssetMapping[]; // [] when unknown
```
`ASSET_USAGE` covers all 345 sprite names across `public/art/common.json` and the six city JSONs. Names that only exist in city atlases are listed once and mapped for every city (e.g. `bg_sky` → `CityBackdrop`, one entry is enough since the mapping is by sprite name). Every entry names a real component/screen and says how the sprite is shown. Use these homes (Tasks 11–16 build exactly these surfaces and must draw the listed sprites):

| Sprites | Surface | How shown |
|---|---|---|
| `panel_9slice` | `SpritePanel` | 9-slice card/panel background behind content on every screen |
| `modal_9slice` | `SpriteModal` (`Modal.tsx`) | 9-slice frame for every dialog (onboarding, relocation, new game, offline, ad, pause, win/lose) |
| `toast_9slice`, `toast_ok`, `toast_warn` | `SpriteToast` (`ToastViewport`) | 9-slice toast frame + success/info or warning icon |
| `button_normal`, `button_pressed`, `button_disabled`, `button_glow` | `SpriteButton` | Button 9-slice in normal, pressed, disabled and glow (primary CTA) states |
| `btn_close` | `Modal` close button | Icon at the top-right of dialog frames |
| `tab_bg_on`, `tab_bg_off` | `SpriteTabs` | Selected/unselected tab backgrounds in bottom nav and Crew segments |
| `tab_business`, `tab_business_off`, `tab_goals`, `tab_goals_off`, `tab_ranks`, `tab_ranks_off`, `tab_staff`, `tab_staff_off`, `tab_wallet`, `tab_wallet_off` | `SpriteTabs` (bottom nav; `tab_staff`/`tab_goals` also on Crew segments) | Active/inactive icons for Upgrades, Daily, Sprint, Crew, More/Preview Tools |
| `toggle_on`, `toggle_off` | `SpriteToggle` (SettingsPanel) | Switch position for Sound effects, Music, Reduce motion |
| `bar_frame`, `bar_fill_green`, `bar_fill_blue`, `bar_fill_ember` | `SpriteBar kind="progress"` | Frames/fills on RelocationBar (blue), Daily goal rows, Sprint quota, Crew progress and season goal rows (green), Sprint timer bar (ember) |
| `cap_meter`, `cap_full_pulse` | `SpriteBar kind="cap"` on `SeasonScreen` header | Season points meter toward the 400-point cap; pulse frame when the cap is reached |
| `timer_ring` | `SpriteBar kind="timer"` in `SprintMode` | Countdown ring frames from remaining round time |
| `wait_pips` | `SpriteBar kind="pips"` in `SprintMode` | Round quota progress pips |
| `coin` | `Hud`, `UpgradesTab`, `CityBackdrop` coin particles | Coin counter icon, cost labels, flying pay particles |
| `rp` | `Hud`, `SeasonScreen`, `Preview Tools`, `TapControls` | Preview RP counter and reward ledgers |
| `icon_wallet` | `Hud` Preview RP block and `SeasonScreen` history heading | Wallet icon beside Preview RP |
| `icon_crew` | `CrewTab` heading | Crew icon beside the heading |
| `icon_watch_ad`, `boost_x2`, `boost_hours` | `TapControls` ("Watch Ad" button) and `Hud` boost indicator | Ad button icons; active boost indicator with remaining boost hours frame |
| `icon_sleep` | `OfflineModal` | Sleep icon in the "while you were away" heading |
| `goal_done`, `goal_empty` | `DailyTab` goal rows | Claimed/complete vs open/incomplete goal marker |
| `flame_1`, `flame_2`, `flame_3` | `DailyTab` streak card | Flame frame for streak length 1–2 / 3–6 / 7+ |
| `streak_freeze` | `DailyTab` streak card | Streak marker beside the streak count |
| `cust_heart` | `DailyTab` streak card | Regulars marker beside the streak label |
| `chest_closed`, `chest_open` | `SeasonScreen` reward tiers | Unclaimed / claimed chest beside each tier |
| `trophy`, `podium`, `rank_1`, `rank_2`, `rank_3` | `RankingsScreen` (and `trophy` on `SprintTab` best-score card) | Top-3 podium with trophy and rank badges; medal beside top-3 list rows |
| `season_banner` | `SeasonScreen` header | Banner beside season number and countdown |
| `chapter_card`, `story_empty_pocket`, `story_first_stall`, `story_first_hire`, `story_moving_day`, `story_first_branch`, `story_skyline` | `StoryScreen` / `StoryCard` | Chapter plate with `story_*` scene at 2× (32,13), title at y=91; cards for all six chapters (dimmed while locked) |
| `staff_frame_common`, `staff_frame_rare`, `staff_frame_epic`, `staff_cashier`…`staff_vendor` (all 12 staff sprites), `perk_boost`, `perk_cheaper`, `perk_coins`, `perk_offline` | `SpriteStaffCard` in `CrewTab` staff list | Composited 24×32 card (frame, staff at 4,3, perk at 14,22) at 2×/3× |
| `badge_stall`, `badge_shop`, `badge_cafe`, `badge_workshop`, `badge_warehouse`, `badge_hq` | `UpgradesTab` business cards | Tier badge on each business card, mapped by tier index (0–5) in every city |
| `truck` | `RelocationBar` and `RelocationModal` | Moving truck beside relocation progress / destination |
| `levelup` | `UpgradesTab` business cards | Level-up sprite shown on the purchased card for the event flash window (static frame 0 under reduced motion) |
| `banner_welcome` | `CityBackdrop` (`drawCityDynamic`) | Welcome banner behind unlock/relocation text |
| `city_wipe` | `CityBackdrop` (`drawBackdrop`) | Relocation wipe overlay across every tile |
| `cust_a_walk`, `cust_a_stand`, `cust_b_walk`, `cust_b_stand`, `cust_c_walk`, `cust_c_stand`, `cust_d_walk`, `cust_d_stand`, `cust_client_walk`, `cust_client_stand`, `cust_van`, `cust_bubble` | `CityBackdrop` customer sim | Walking/standing customers, van, order bubble |
| `item_*` (29) | `CityBackdrop` customer sim (`drawCityDynamic`) | Item icon shown in each business’s customer order bubble |
| `bg_sky`, `bg_skyline`, `bg_midground`, `bg_ground` | `CityBackdrop` (`drawCityBackground` / top-gap fill) | Full-viewport tiled city background from the current city atlas |
| `<businessId>_locked`, `<businessId>_idle`, `<businessId>_flash`, `<businessId>_icon` for the six per-city business ids (e.g. Brightport `street_stand`, Amberfield `fruit_cart`, Frostmere `cocoa_kiosk`; ids in `CITY_DEFS[].businessIds`, every city has its own set plus `hq_tower`) | `UpgradesTab` business cards + `CityBackdrop` hero | Full 64×64 building (locked/idle/flash) and 32×32 icon on each city’s business cards; hero building in the backdrop |
| `font_*` (44 glyphs) | `PixelText` / `drawPixelText` | Headings, HUD numbers, tab labels, buttons, short labels across the app |

- [ ] **Step 1: Write `assetUsage.test.ts`** (node fs read of `public/art/*.json`; resolve `process.cwd()`):
  - Gather `commonNames` and per-city name sets. Assert `commonNames.length === 177` and each city atlas has 28 names; union size is 345 (report mismatches in the message if the pack differs, and do not hard-code a different count silently).
  - Every union name has at least one mapping in `ASSET_USAGE` (failure message lists all missing names, sorted).
  - Every key of `ASSET_USAGE` exists in the union (failure lists unknown names).
  - Every mapping has a non-empty `surface` and `how`; `usageFor('coin').length > 0`, `usageFor('not_a_sprite')` is `[]`.
  - Every `font_*` atlas name is mapped to `PixelText`/`drawPixelText`.
  - All six city atlases map `bg_sky`, `bg_skyline`, `bg_midground`, `bg_ground` to `CityBackdrop` (i.e. the four names are in `ASSET_USAGE` with surface containing `CityBackdrop`).
- [ ] **Step 2: Write `fontCorpus.test.ts`**: read common font sprites; define `CORPUS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:+-?!\''` (plus lowercase `'abcdefghijklmnopqrstuvwxyz'` to exercise normalization); render `drawPixelText(recordingCtx, atlas, CORPUS, { size: 1 })`; map recorded source rects to sprite names and assert the drawn set equals all `font_*` names from the atlas (every glyph drawn at least once, no unknown glyph requested). Then mount `<PixelText text={CORPUS} size={1} />` with `loadAtlas` mocked to the same atlas and assert its canvas drew the same complete glyph set (proves the component path uses the pixel font, not only the helper).
- [ ] **Step 3: Run to confirm failure** (`npx vitest run src/art/__tests__/assetUsage.test.ts src/art/__tests__/fontCorpus.test.ts`), write `assetUsage.ts`, then rerun → PASS. Do not define mappings to sprite names that are not in the atlases.
- [ ] **Step 4: `npm run verify`**, commit: `git add src/art/assetUsage.ts src/art/__tests__/assetUsage.test.ts src/art/__tests__/fontCorpus.test.ts` / `git commit -m "test: map every art-pack sprite and cover the pixel font corpus"`.

---

### Task 11: Reskin the shell — backdrop layering, HUD, bottom tabs, storage banner

**Files:**
- Modify: `src/ui/AppShell.tsx`, `src/ui/Hud.tsx`, `src/index.css`
- Test: `src/ui/__tests__/shell.test.tsx`

**Interfaces:**
- Consumes: `SpriteTabs`, `SpritePanel`, `SpriteButton`, `SpriteIcon`, `PixelText`, `CityBackdrop` (Task 7), `tab_*` icon pairs, `icon_wallet`, `boost_x2`, `boost_hours`, `coin`, `rp`.
- Produces: no new exports; DOM/ARIA contract below is the contract Tasks 14–17 rely on.

Changes:
- **AppShell**: root keeps `data-testid="app-shell"`, `min-h-[100dvh] relative`, `text-ink` text default where needed, and toggles `reduce-motion`; no opaque page background (the backdrop shows through). Storage banners keep `.storage-banner sticky top-0 z-[80]` and their `role="alert"`/`role="status"` + existing copy; chrome comes from `SpritePanel` with a `toast_warn` icon (`SpriteIcon`) and cream text. The storage banner stays sticky at the top of the normal flow above the backdrop (`relative z-[80]`).
- **Hud**: wrap the header groups in compact `SpritePanel`s (`padded={false}` + explicit padding) and scroll-friendly wrapping (`flex flex-wrap`). Keep every accessible name exactly: city `h1` (PixelText label `${city.name} — City N`), coin element carrying `aria-label={`${formatFull(coins)} coins`}` (the `formatCompact` value rendered with `PixelText`, coin `SpriteIcon name="coin"`), income `aria-label={`${formatFull(income)} coins per second`}`, Preview RP wrapper `aria-label={`${String(rp)} Preview RP, preview only`}` with `SpriteIcon name="rp"` and `SpriteIcon name="icon_wallet"` and a real text `(preview only)`, buttons `Sound effects`, `Music`, `How to Play` (Sound effects/Music via `SpriteButton size="sm"` keeping `aria-pressed` and the On/Off text; How to Play via `SpriteButton size="sm"`). Boost indicator keeps `data-testid="boost-indicator"` and copy `×2 Boost` (keep existing boost copy text so tests find it); show `SpriteIcon name="boost_x2"` and, alongside, `SpriteIcon name="boost_hours" frame={boostHoursFrame(remainingMs)}` where `boostHoursFrame(ms) = clamp(Math.ceil(ms / 3_600_000) - 1, 0, 3)` (inline helper in Hud). Keep the sound/music buttons enabled during all phases as today.
- **Bottom tabs**: render `SpriteTabs<TabId>` in place of the hand-written nav + `TabIcon` SVGs (delete `TabIcon`). `items` in order `upgrades` (`tab_business`/`tab_business_off`, label `Upgrades`), `daily` (`tab_goals`/`tab_goals_off`, `Daily`, badge `dailyBadge`), `sprint` (`tab_ranks`/`tab_ranks_off`, `Sprint`), `crew` (`tab_staff`/`tab_staff_off`, `Crew`, badge `crewBadge`), `more` (`tab_wallet`/`tab_wallet_off`, `More`). Labels are rendered with `PixelText` (`text={label.toUpperCase()}` at `size={1}`, `label={label}`) so each tab’s accessible name stays `Upgrades`/`Daily`/`Sprint`/`Crew`/`More`. Keep `role="tablist" aria-label="Game sections"` on the tablist element with classes `tabbar fixed inset-x-0 bottom-0 z-20 flex … lg:sticky lg:bottom-auto` (the existing `z-10`, `sticky`, `bottom-0` classes remain), each tab `min-h-[44px]`, `idPrefix="tab"`, `panelId={(id) => `panel-${id}`}`, roving tabindex from `SpriteTabs`, `tabRef` feeding `tabButtonRefs`, `onKeyDown={handleTablistKeyDown}`, and `onChange={(id) => store.setTab(id)}`.
- **Grid layering**: `data-testid="app-grid"` keeps its classes plus `relative z-10`; the HUD header, Sprint-mode wrapper and tabbar sit above the backdrop (`relative z-10` / the tabbar's own z). The `CityBackdrop` remains the only full-viewport canvas.
- CSS in `src/index.css`: keep layout utilities; add `.tabbar` styling that no longer paints an opaque paper bar over the canvas beyond the sprite tabs themselves (transparent background, no border needed), and keep focus rings visible on the sprite tabs over the city art.

- [ ] **Step 1: Update `shell.test.tsx`** for the new DOM without dropping assertions: tablist still found by role/name with classes `z-10`/`sticky`/`bottom-0`; each tab button has `min-h-[44px]`, `role="tab"`, id `tab-<id>`, selected tab `tabIndex 0`; tab labels are accessible (`getByRole('tab', { name: 'Upgrades' })` etc.); the tab buttons contain a canvas with `data-sprite` equal to `tab_business` for the selected Upgrades tab and `tab_goals_off` for the unselected Daily tab (atlas mocked as in the existing file, including the `tab_*` sprites); badges still expose `aria-label="${n} claimable"`; HUD accessible names (`… coins`, `… Preview RP, preview only`, `… coins per second`) unchanged; `Sound effects`/`Music`/`How to Play` still found by role button with `aria-pressed` on the toggles; storage banner keeps `.storage-banner`, `sticky`, `top-0`, `role` and copy; `boost-indicator` shows `boost_x2` and a `boost_hours` canvas when `boostActive` is true (fixture with an active boost) and is absent otherwise; `app-shell` still gets `reduce-motion`.
- [ ] **Step 2: Implement the reskin**, run `npx vitest run src/ui/__tests__/shell.test.tsx` → PASS.
- [ ] **Step 3: `npm run verify`** (other UI tests may need small selector fixes for the new tab/HUD DOM — keep their behavioral assertions), commit: `git add src/ui/AppShell.tsx src/ui/Hud.tsx src/index.css src/ui/__tests__` / `git commit -m "feat: reskin the app shell, HUD and bottom tabs with sprite UI"`.

---

### Task 12: Reskin tab screens — Upgrades buildings, Daily, Sprint, Crew, Relocation, Tap controls, Sprint mode

**Files:**
- Modify: `src/ui/tabs/UpgradesTab.tsx`, `src/ui/tabs/DailyTab.tsx`, `src/ui/tabs/SprintTab.tsx`, `src/ui/tabs/CrewTab.tsx`, `src/ui/TapControls.tsx`, `src/ui/RelocationBar.tsx`, `src/ui/SprintMode.tsx`, `src/index.css`
- Tests: `src/ui/__tests__/shell.test.tsx` (Upgrades/TapControls/Relocation/SprintMode sections), `daily.test.tsx`, `crew.test.tsx`, other `src/ui/__tests__/*` touching these screens

**Interfaces:**
- Consumes: Task 8–9 kit; `useAtlas`, `getAtlas`/`loadAtlas`; `CITY_DEFS`, `resolveCity`, business/staff/daily/sprint config and selectors already used by these files; `useGameEvents`, `useGameSelector`, `useGameStore`.
- Produces: no new exported game logic. Component behavior below; every existing `data-testid`, `aria-label`, role and visible text that E2E or unit tests use must survive (grep the test files before editing).

Changes:
- **UpgradesTab** (most important):
  - Each business card is a `SpritePanel` (keep any `data-testid`/heading structure the tests query) and shows, for the **current city atlas** (`city.atlasKey`):
    - the full 64×64 building sprite at 2× via `SpriteIcon`: `name = `${businessId}_${state}``, `atlas={city.atlasKey}`, `scale={2}`, where `state` is `'locked'` when the tier is unowned (`level === 0` and not unlocked), else `'idle'`; on a `purchase` event for this tier in main mode (`event.tier === tier && !event.sprint`), and not under `reduceMotion`, show `'flash'` for 300 ms and `SpriteIcon name="levelup" scale={2}` for 1200 ms (clearing timers on unmount; static `idle`/`locked` under `reduceMotion`).
    - the city business icon `SpriteIcon name={`${businessId}_icon`} atlas={city.atlasKey} scale={1}` (32×32, `businessId = cityDef.businessIds[tier]`) and the tier badge `SpriteIcon name={TIER_BADGES[tier]}` where `TIER_BADGES = ['badge_stall', 'badge_shop', 'badge_cafe', 'badge_workshop', 'badge_warehouse', 'badge_hq'] as const` (export it from `src/ui/businessArt.ts` together with `buildingSpriteName(businessId, state)`); badges are per tier, business/building/icon names are per city via `cityDef.businessIds[tier]`.
    - Buy / Max buttons as `SpriteButton` (`glow` on the affordable primary Buy; keep existing aria-labels and disabled reasons); cost labels prefixed with `SpriteIcon name="coin" scale={1}`; income/milestone text unchanged.
  - Heading and business names are real text in headings; decorative sprites are `aria-hidden`. (Remove the old inline `BuildingFallback` SVG once the sprite absorbs its role; if a fallback is still needed when the city atlas fails to load, show the icon/name text only and never block buying.)
  - Note the per-city ids: `brightport` `street_stand, corner_shop, bakery, workshop, warehouse, hq_tower`; `amberfield` `fruit_cart, seed_shop, cider_house, grain_depot, flour_mill, hq_tower`; `neon_heights` `noodle_cart, gadget_shop, arcade_cafe, robot_lab, drone_hub, hq_tower`; `pinevale` `berry_stall, outfitter, honey_house, carpentry_yard, timber_depot, hq_tower`; `duskhaven` `lantern_cart, tea_house, curio_shop, glassworks, ferry_dock, hq_tower`; `frostmere` `soup_kitchen, knitwear_shop, cocoa_kiosk, ice_works, sled_freight, hq_tower`. `cityDef.businessIds` is the source of truth; no hard-coded Brightport ids in rendering.
- **DailyTab**: goal rows as `SpritePanel` with `SpriteIcon name={done ? 'goal_done' : 'goal_empty'} scale={2}`; claim buttons `SpriteButton`; goal progress uses `SpriteBar kind="progress" tone="green"` with the same aria label text; streak card uses `SpriteIcon` `flame_1` (streak 1–2), `flame_2` (3–6), `flame_3` (7+) by current streak length, plus `streak_freeze` and `cust_heart` markers.
- **SprintTab**: panels/buttons via kit; best-score card shows `SpriteIcon name="trophy" scale={2}`; `Start Sprint` stays a `SpriteButton`.
- **CrewTab**: heading gets `SpriteIcon name="icon_crew" scale={2}`; the Staff/Achievements segment control becomes `SpriteTabs` (`ariaLabel="Crew sections"`, ids `crew-tab-staff`/`crew-tab-achievements`, icons `tab_staff`/`tab_staff_off` and `tab_goals`/`tab_goals_off`), preserving `role="tab"` names `Staff` and `Achievements`; each unlocked/locked staff row is a `SpritePanel` containing `<SpriteStaffCard staffId={def.id} rarity={def.rarity} perk={def.perk} scale={3} />` (use the property names the staff definitions already expose; `staff.json` keys match the game’s staff ids and rarity values `common`/`rare`/`epic`); perk text, unlock state, claim buttons (`SpriteButton`), and member progress (`SpriteBar kind="progress"`) keep their labels; set-bonus claim keeps `aria-label={`Claim ${set.name} set bonus`}`.
- **TapControls**: tap button as `SpriteButton glow size="lg"` (keep its accessible name/text and total gain text); Watch Ad button as `SpriteButton` with `SpriteIcon name="icon_watch_ad" scale={1}` (keep `aria-label="Watch Ad"`, cooldown reason, `aria-disabled`/disabled semantics); boost text keeps `SpriteIcon name="boost_x2"`.
- **RelocationBar**: `SpritePanel` + `SpriteIcon name="truck" scale={2}` + `SpriteBar kind="progress" tone="blue" label="Relocation progress"` + `SpriteButton glow` (keep `aria-label={`Relocate to ${nextCity}`}`, stay-bonus tip text, all `aria-label`s from the existing file).
- **SprintMode**: remove inline stage (done in Task 7); wrap panels in `SpritePanel`; buttons as `SpriteButton`; timer: `PixelText` seconds text plus `SpriteBar kind="timer" value={remainingMs} max={CONSTANTS.SPRINT_ROUND_MS} label="Sprint timer"` (or the existing timer label text — keep existing aria labels/search strings); quota: `SpriteBar kind="pips" value={earned} max={quota} label="Round quota progress"` beside the existing numeric quota; keep `Pause`, round intro/clear/win/lose buttons, ad button, `Start Round 1`, stage/round text, and all `data-testid`s.

- [ ] **Step 1: Write/adjust failing tests first** (one test file change per screen as you go): in `shell.test.tsx` Upgrades section add assertions that, for a Brightport save, a locked tier renders a canvas with `data-sprite="street_stand_locked"` and an owned tier renders `data-sprite="<businessId>_idle"` from the **current city atlas** (mock `loadAtlas` so each city atlas has the 28 real sprite names; `data-sprite` on `SpriteIcon` canvases), plus canvases `data-sprite="street_stand_icon"` and `data-sprite="badge_stall"`; after `purchase` in main mode (not reduced motion) `data-sprite="<businessId>_flash"` appears and reverts to `_idle` after the timer; under `reduceMotion` no `_flash` or `levelup` appears. Relocation to Amberfield switches cards to Amberfield sprite names (e.g. `fruit_cart_locked`/`fruit_cart_idle` and `fruit_cart_icon`). Daily tests assert `goal_done`/`goal_empty`/`flame_*` canvases for claimed/streak states; Crew tests assert one `staff_frame_{rarity}` canvas per staff row and the `staff_<id>` / `perk_<perk>` sprites appear in the recorded draws (or canvas `data-*` attr if SpriteStaffCard exposes the composed names); SprintMode tests assert `timer_ring` and `wait_pips` canvases exist; TapControls tests assert `Watch Ad` still the same button with an `icon_watch_ad` canvas; RelocationBar asserts `truck` and the Relocate button name.
- [ ] **Step 2: Implement screen by screen**, running the relevant test file after each (`npx vitest run src/ui/__tests__/shell.test.tsx src/ui/__tests__/daily.test.tsx src/ui/__tests__/crew.test.tsx`). Keep every existing behavioral assertion; only selector/class expectations for replaced chrome may change.
- [ ] **Step 3: `npm run verify`**, commit: `git add src/ui src/index.css` / `git commit -m "feat: reskin tab screens and show every business building sprite"`.

---

### Task 13: Reskin dialogs, toasts, onboarding and error boundary

**Files:**
- Modify: `src/ui/Modal.tsx`, `src/ui/ToastViewport.tsx`, `src/ui/Onboarding.tsx`, `src/ui/modals/OfflineModal.tsx`, `src/ui/modals/RelocationModal.tsx`, `src/ui/modals/NewGameModal.tsx`, `src/ui/modals/AdOverlay.tsx`, `src/ui/SprintMode.tsx` (pause/win/lose dialogs it owns), `src/ui/ErrorBoundary.tsx`, `src/ui/tabs/MoreTab.tsx` only where it renders the `How to Play` replay button (content moves in Task 14)
- Tests: `src/ui/__tests__/modals.test.tsx`, `src/ui/__tests__/errorBoundary.test.tsx`, `src/ui/__tests__/shell.test.tsx` (toast section)

**Interfaces:**
- Consumes: `SpriteModal`, `SpriteToast`, `SpriteButton`, `SpritePanel`, `SpriteIcon` (`btn_close`, `icon_sleep`, `truck`, `toast_ok`, `toast_warn`, `levelup`, `trophy`), `PixelText`, existing `Modal` props (`titleId`/`labelledBy`, `onClose`, `dismissible`, `closeLabel`, `children`, `footer`, `wide`, `testId`, `overlayClassName`, `panelClassName`).
- Produces: `Modal` panel markup `<SpriteModal role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby=… data-testid={testId} className={panelClassName}>`; overlay keeps `fixed inset-0` high z-index and backdrop dimming and the existing click-outside/close blocking rules (including blocking offline/onboarding dialogs, and the existing “close only when dismissible” logic). All portal/Tab-trap/focus-restore/Esc handling stays in `Modal.tsx`.

Changes:
- **Modal**: panel chrome is `SpriteModal` (9-slice `modal_9slice`, `#342c54` backing, cream text). Close button (when `dismissible`) is a real `<button type="button" aria-label={closeLabel}>` containing `SpriteIcon name="btn_close" scale={2}`; keep its 44px hit area. Titles stay real heading elements (`<h2 id={titleId}>`) with the text content unchanged; screens may render a `PixelText` inside the heading with `label` equal to the visible title so heading accessible names remain `How to Play`, `Pause`, `New Game`, `Moving Day`, etc. Footers use `SpriteButton`.
- **Each dialog** swaps chrome to the kit and preserves all copy, headings, accessible names and button labels: `NewGameModal` confirm button becomes `SpriteButton variant="danger"` (old `.btn-brick` assertion replaced by `data-variant="danger"` / `.sprite-button-danger`), cancel `SpriteButton`; `OfflineModal` heading gets `SpriteIcon name="icon_sleep"`; `RelocationModal` gets `SpriteIcon name="truck"`; `Onboarding` keeps its step headings/text/“Next”/“Got it” names and PixelText title; `AdOverlay` keeps its cancel/close semantics and counts as an overlay outside dialog semantics as today; Sprint pause/win/lose dialogs use the same `Modal`/`SpriteModal` and keep their button names; `ErrorBoundary` fallback uses `SpritePanel` + `SpriteButton` and keeps its current message/actions.
- **ToastViewport**: keep `data-testid="toast-viewport"`, `aria-live="polite"`, container positioning classes; each toast is a `<div role="status">` (or existing role) wrapping `<SpriteToast tone={toast.tone}>` with the message text and a real `<button type="button" aria-label="Dismiss notification">` calling `store.dismissToast(id)`. Tone mapping: `info`/`success` → `toast_ok`, `warn` → `toast_warn`.

- [ ] **Step 1: Update tests first**: `modals.test.tsx` — every dialog still opens with the same `role="dialog"` and heading names, has `aria-modal="true"`, close button accessible name, focus trap/restore behavior unchanged; the confirm New Game button exposes `data-variant="danger"` and class `sprite-button`; `modals.test.tsx` line ~178 updates from `btn-brick`; panel is a `SpriteModal` (canvas sibling with `aria-hidden="true"` and 9-slice modal draws in the recording ctx). `errorBoundary.test.tsx` keeps behavior. Toast tests in `shell.test.tsx`: `toast-viewport` still has `aria-live="polite"`, toasts are still `role="status"`, `Dismiss notification` button still dismisses, warn toasts draw `toast_warn`, success/info draw `toast_ok`, `toast_9slice` is drawn by a canvas inside the toast.
- [ ] **Step 2: Implement**, run `npx vitest run src/ui/__tests__/modals.test.tsx src/ui/__tests__/errorBoundary.test.tsx src/ui/__tests__/shell.test.tsx` → PASS.
- [ ] **Step 3: `npm run verify`**, commit: `git add src/ui` / `git commit -m "feat: reskin dialogs, toasts, onboarding and error boundary"`.

---

### Task 14: More hub, sub-screen routing, focus management, Story UI

**Files:**
- Create: `src/ui/tabs/StoryScreen.tsx` (list + chapter views; exports `StoryCard`, `drawStoryCard`)
- Create: `src/ui/__tests__/story.test.tsx`
- Modify: `src/ui/tabs/MoreTab.tsx` (hub + sub-screen switch: `story`/`chapter` → `StoryScreen`, `season` → `SeasonScreen` (Task 15), `rankings` → `RankingsScreen` (Task 16), `preview-tools` and `settings` panels), `src/App.tsx` (wrap `<AppShell />` in `<GameDataProvider>` inside the store provider), `src/ui/__tests__/more.test.tsx` (navigate through the hub first where needed)

**Interfaces:**
- Consumes: `storyStatus`, `STORY_CHAPTER_DEFS` from `src/game/story`; `runtime.moreView`, `runtime.storyChapterId`; store methods `openMoreView`, `closeMoreView`, `openStoryChapter`, `openNewGame`, `replayOnboarding`, `setSimSpeed`, `simulateEightHours`; `SpritePanel`, `SpriteButton`, `SpriteIcon`, `SpriteSurface`, `PixelText`, `drawPixelText`, `drawSprite`, `useAtlas` (`common`); `SettingsPanel`; `useSeasonOverview`/`useRankingBoards` only through child screens.
- Produces: `StoryCard` (`{ def: StoryChapterDef; atlas: Atlas | null }` or internally loads the common atlas via `useAtlas('common')`), `drawStoryCard(ctx, atlas, def)`; `MoreTab` remains the default export used by `AppShell`, still guarded by `tab === 'more'` and `sprint === null` in the store.

**More hub behavior (`MoreTab.tsx`):**
- Outer `<section aria-label="More" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">`; sub-screens render inside it.
- `moreView === 'hub'` (`data-testid="more-hub"`): `<h2>More</h2>`; a `SpritePanel padded={false} className="p-3"` containing a `grid grid-cols-2 gap-3 sm:grid-cols-3` of six real `<button type="button" className="sprite-hub-card ..." aria-label={label}>` cards. Each card: `<SpriteIcon name={icon} scale={2} />` + `<PixelText text={label.toUpperCase()} size={1} label={label} />` (or real text span; the button's `aria-label` is the exact accessible name) + a one-line body-font hint. Cards in order:
  - `Story` — icon `story_empty_pocket`; `onClick={() => store.openMoreView('story')}`; when any chapter `isNew`, render `<span data-testid="story-new-badge" className="...">NEW</span>` (decorative; name stays `Story`).
  - `Seasons` — icon `chest_closed`; `openMoreView('season')`.
  - `Rankings` — icon `trophy`; `openMoreView('rankings')`.
  - `Preview Tools` — icon `icon_wallet`; `openMoreView('preview-tools')`.
  - `Settings` — icon `toggle_on`; `openMoreView('settings')`.
  - `New Game` — icon `btn_close`; `onClick={() => store.openNewGame()}` (opens the existing confirm modal; no sub-screen).
- Below the cards on the hub, keep the existing `Records` section (all `RecordRow`s and labels unchanged, wrapped in `SpritePanel`), the `How to Play` section (button name `How to Play` → `store.replayOnboarding()`), and the `About this preview` disclaimer/version panel. `more.test.tsx` records/How-to-Play assertions continue to pass on the default hub render.
- `moreView === 'preview-tools'`: `<BackButton />` + `<h2 tabIndex={-1} ref={headingRef}>Preview Tools</h2>` + the existing Preview Tools panel content verbatim: `Preview only` chip, disclaimer sentence, `Sim speed` group with buttons `×1`/`×10`/`×100` (`aria-pressed`, `store.setSimSpeed`), `Simulate 8h away` (→ `store.simulateEightHours()`), `New Game…` danger button (→ `store.openNewGame()`), all existing helper copy.
- `moreView === 'settings'`: `<BackButton />` + `<h2 tabIndex={-1} ref={headingRef}>Settings</h2>` + `<SettingsPanel />` (switch rows `Sound effects`/`Music`/`Reduce motion` keep `role="switch"` via `SpriteToggle` from Task 8; labels are `SpriteToggle` `label` props).
- `BackButton`: `<SpriteButton size="sm" onClick={() => store.closeMoreView()}><SpriteIcon name="btn_close" scale={1} /><PixelText text="BACK" size={1} label="Back" /></SpriteButton>` — the button's accessible name must be exactly `Back` (the `PixelText` `role="img"` label contributes `Back`; do not add extra visible English text or an `aria-label` unless tested). Place at the top of every sub-screen (Story list, Seasons, Rankings, Preview Tools, Settings). On the Story chapter view the same button calls `store.openMoreView('story')` instead.
- Focus: `MoreTab` keeps `cardRefs` (`Partial<Record<MoreView, HTMLButtonElement | null>>`) and `lastViewRef`. On `moreView` change: if it is `'preview-tools'`/`'settings'`/`'season'`/`'rankings'`, call `headingRef.current?.focus()` after paint (heading `tabIndex={-1}`); if it becomes `'hub'` and `lastViewRef.current` was a card view, focus that card's button. `StoryScreen` handles focus for `story`/`chapter` itself (below). Update `lastViewRef` after reading it.
- `src/App.tsx`: `<GameDataProvider><AppShell adProvider={store.getAdPresenter()} /></GameDataProvider>` inside `GameStoreContext.Provider` (hooks already fall back to local defaults, the provider makes the data layer explicit).

**Story UI (`StoryScreen.tsx`):**
- Reads `moreView`, `storyChapterId`, `save`; `status = storyStatus(save)`.
- **List (`moreView === 'story'`):** top row `<BackButton />` (calls `store.closeMoreView()` → hub) + `<h2 tabIndex={-1} ref={listHeadingRef}>Story</h2>`; intro sentence body font. `<ul>` of six chapter rows (`data-testid={`story-card-${def.id}`}`):
  - Unlocked: `<li><button type="button" aria-label={def.title} className="sprite-panel ... flex w-full items-center gap-3 p-3 text-left" onClick={() => store.openStoryChapter(def.id)}>` containing `<SpriteIcon name={def.scene} scale={2} />`, a number chip `Chapter {def.number}`, the title as visible text (`<span className="font-extrabold">{def.title}</span>`), and status text: `NEW` badge when `isNew` (`data-testid="story-new-badge-<id>"`), `Read` when `read && !isNew`.
  - Locked: `<li><div role="group" aria-label={`${def.title} (locked)`} className="sprite-panel ... flex w-full items-center gap-3 p-3">` with the same icon (dimmed via a wrapper class, still opaque backing), `Chapter {def.number}`, title, and `<p className="mt-1 text-sm">{def.unlockHint}</p>` (real text, cream on `#342c54`; never rely on disabled-button opacity). No button is rendered for locked chapters, so they cannot open.
- **Chapter (`moreView === 'chapter'` with non-null `storyChapterId`):** resolve `def = STORY_CHAPTER_DEFS.find(d => d.id === storyChapterId)`; if missing, render the list. Top row `<BackButton />` whose click calls `store.openMoreView('story')` (back to the list) + `<h2 tabIndex={-1} ref={chapterHeadingRef}>{def.title}</h2>` (accessible name is the exact title, e.g. `Empty Pocket`). Then `<StoryCard def={def} />` and a `SpritePanel` containing the `def.paragraph` in body font (`<p className="text-base leading-relaxed">`). Focus: on mount/`storyChapterId` change focus `chapterHeadingRef`; when returning to `'story'` with a remembered chapter id, focus that chapter's button (`cardRefs` in `StoryScreen`); when entering `'story'` from the hub, focus `listHeadingRef`.
- **`StoryCard` / `drawStoryCard`:** `<StoryCard>` renders a single `<canvas width={256} height={224} role="img" aria-label={`${def.title} chapter card`} className="pixelated block max-w-full" style={{ width: 256, height: 224, imageRendering: 'pixelated' }} />`; in an effect when `useAtlas('common')` resolves, get the 2D context, set `imageSmoothingEnabled = false`, and call `drawStoryCard(ctx, atlas, def)`:
  ```ts
  export function drawStoryCard(ctx: CanvasRenderingContext2D, atlas: Atlas, def: StoryChapterDef): void {
    // 2x destination: chapter_card 128x112 -> 256x224 at (0,0)
    drawSpriteAt(ctx, atlas, 'chapter_card', 0, 0, 2);
    // story scene 32x32 at logical (32,13) -> dest (64,26), 64x64
    drawSpriteAt(ctx, atlas, def.scene, 64, 26, 2);
    // title glyphs at logical y=91 -> 182 px, size 2 (16 px tall, 12 px per char)
    ctx.save(); ctx.translate(0, 182); drawPixelText(ctx, atlas, def.title.toUpperCase(), { size: 2, color: 'cream' }); ctx.restore();
  }
  ```
  Implement the 2× plate/scene with a local helper `drawSpriteAt(ctx, atlas, name, x, y, scale)` that looks up the sprite and calls `ctx.drawImage(atlas.image, sprite.x, sprite.y, sprite.w, sprite.h, x, y, sprite.w * scale, sprite.h * scale)` (returns `false` if missing). Logical spec satisfied: `chapter_card` 128×112 at 2×, `story_*` 32×32 at 2× positioned at (32,13) logical, title at y=91 logical → 182 px, paragraph below in HTML. Under reduced motion the canvas is static (no rAF). Missing atlas leaves the canvas blank; heading and paragraph remain readable.

- [ ] **Step 1: Write `story.test.tsx`** with the shared store harness (`NOW = new Date(2026, 0, 15, 12, 0, 0).getTime()`; canvas mock + `loadAtlas` mock from Task 8 helpers returning a common atlas containing `chapter_card`, `story_*`, `font_*`, `panel_9slice`, icons):
  - Fresh save: `<MoreTab />` shows hub heading `More` and six buttons with names `Story`, `Seasons`, `Rankings`, `Preview Tools`, `Settings`, `New Game`; Story card shows `story-new-badge`; Records/`How to Play` still present.
  - Click `Story` → `store.getSnapshot().runtime.moreView === 'story'`; heading `Story`; `Empty Pocket` is a button with a `story_empty_pocket` canvas and `NEW`; the other five titles are not buttons and their hint text (`Buy your first business level.` etc.) is visible; focus is on the `Story` heading.
  - Click `Empty Pocket` → runtime `{ moreView: 'chapter', storyChapterId: 'empty_pocket' }`; `save.story.readIds` contains `empty_pocket`; heading `Empty Pocket` focused; canvas recorded draws include `chapter_card`, `story_empty_pocket`, and `font_*` glyphs; paragraph text visible; Back → `moreView 'story'`, `NEW` gone on Empty Pocket, `Read` shown, focus on the Empty Pocket chapter button; clicking the already-read chapter again adds no `chapterRead` event.
  - Hub badge clears after reading the only unlocked chapter.
  - `Back` from the Story list → `moreView 'hub'` and focus returns to the `Story` hub card.
  - Escape (`store.handleEscape(NOW)`) from `'story'` or `'chapter'` → hub (store-level behavior; add a UI test firing `keydown` Escape on `window` through AppShell only if AppShell is rendered; otherwise assert store state + focus effect).
  - Settings sub-screen: click `Settings` → heading `Settings` focused, `Sound effects`/`Music` switches present (`role="switch"`), `Back` → hub with focus on the `Settings` card. Preview Tools sub-screen: click `Preview Tools` → heading `Preview Tools`, `Sim speed` buttons `aria-pressed`, `Simulate 8h away` opens offline modal, `New Game…` opens confirm modal, `Back` → hub.
  - Locked chapter game store guard: opening `first_hire` via hub list is impossible (no button); calling `store.openStoryChapter('first_hire')` on fresh save leaves runtime at `'story'`.
- [ ] **Step 2: Run failing (`npx vitest run src/ui/__tests__/story.test.tsx`), implement `StoryScreen.tsx` and `MoreTab.tsx` hub/switch (temporarily rendering simple placeholders with the real headings for `SeasonScreen`/`RankingsScreen` only if those files do not exist yet — they are created in Tasks 15–16, so add them in those tasks and keep imports until then behind those tasks; if implementing strictly in order, create the two files as minimal stubs returning `<section aria-label="Seasons"><h2>Seasons</h2></section>` / `<h2>Rankings</h2>` in this task and flesh them out next), update `more.test.tsx` for hub navigation, rerun → PASS.**
- [ ] **Step 3: `npm run verify`**, commit: `git add src/App.tsx src/ui/tabs src/ui/__tests__` / `git commit -m "feat: add More hub with sub-screen focus management and Story chapters"`.

---

### Task 15: Seasons screen

**Files:**
- Create (replace Task 14 stub): `src/ui/tabs/SeasonScreen.tsx`, `src/ui/__tests__/seasonScreen.test.tsx`

**Interfaces:**
- Consumes: `useSeasonOverview` (`AsyncData<SeasonOverview>`), `store.claimSeasonGoal(goalId)`, `store.claimSeasonTier(tierId)`, `store.closeMoreView()`, `formatDuration` from `src/game/format`, `seasonNumber` from `src/game/season`; kit (`SpritePanel`, `SpriteButton`, `SpriteIcon`, `SpriteBar`, `PixelText`).
- Produces: `export function SeasonScreen(): ReactElement` rendered by `MoreTab` when `moreView === 'season'`.

Structure:
- Top row: `<BackButton />` (same component/props as Task 14: accessible name `Back`, calls `store.closeMoreView()`) + `<h2 tabIndex={-1} ref={headingRef}>Season {data.seasonNumber}</h2>` (visible and accessible text `Season N`, where `data.seasonNumber` is already 1-based; e.g. `Season 1` for index 0). Focus the heading on mount and whenever `status` becomes `ready` (heading only rendered when ready; guard by ref). The MoreTab focus effect handles views; SeasonScreen additionally focuses when its heading first appears after loading.
- `status === 'loading'`: `<p role="status" className="text-sm">Loading season…</p>` inside the section.
- `status === 'error'`: `<div role="alert">` with `<p>{data.error ?? 'Season data unavailable'}</p>` and `<SpriteButton onClick={reload}>Retry</SpriteButton>`.
- `status === 'ready'` with `overview`:
  - **Header panel** (`SpritePanel`): `<SpriteIcon name="season_banner" scale={2} />`; big `PixelText text={`SEASON ${overview.seasonNumber}`} size={2} label={`Season ${overview.seasonNumber}`}` (decorative duplicate of the heading; or omit and keep heading only); countdown `<p className="num">Season ends in {formatDuration(overview.countdownMs)}</p>`; points `<p className="num"><strong>{formatFull(overview.points)}</strong> season points</p>`; `<SpriteBar kind="cap" value={overview.points} max={400} label="Season points to cap" />` with caption `Cap: 400 points`; rank line `<p className="num">Rank #{overview.rank} this season</p>`.
  - **Goals panel** (heading `<h3>Season goals</h3>`): map `overview.goals` (`SeasonGoalView[]`): each `SpritePanel` row with title (`def.title`), reward text `+${def.bonusPoints} season points · +${def.rp} Preview RP`, progress text `${Math.min(progress, def.target)} / ${def.target}`, `<SpriteBar kind="progress" tone="green" value={Math.min(progress, def.target)} max={def.target} label={`${def.title} progress`} />`, and one `SpriteButton` with `aria-label={`Claim goal: ${def.title}`}`: when `claimed` render disabled text `Claimed`; when `!claimable` render disabled `Claim`; when `claimable` render `glow` `Claim` calling `store.claimSeasonGoal(def.id)`. (Keep the `aria-label` constant so tests can assert enabled/disabled state transitions.)
  - **Rewards panel** (heading `<h3>Season rewards</h3>`): map `overview.tiers` (`SeasonTierView[]`): each row `SpriteIcon name={t.claimed ? 'chest_open' : 'chest_closed'} scale={2}`, label `${t.def.threshold} points`, `+${t.def.rp} Preview RP`, state text (`Claimed` / `Ready` when `t.reached && t.claimable` / `Locked` otherwise; for `reached && !claimed && !claimable` show `Claim earlier rewards first`), and `<SpriteButton aria-label={`Claim season reward: ${t.def.threshold} points`} disabled={!t.claimable} glow={t.claimable} onClick={() => store.claimSeasonTier(t.def.id)}>{t.claimed ? 'Claimed' : 'Claim'}</SpriteButton>` (button always present; disabled unless claimable).
  - **History panel** (heading `<h3><SpriteIcon name="icon_wallet" scale={1} /> Past seasons</h3>`): when `overview.history.length === 0`, `<p>No finished seasons yet.</p>`; otherwise `<ol>` newest first (`[...overview.history].reverse()`): each `<li>` `Season {seasonNumber(entry.seasonIndex)} — {formatFull(entry.points)} pts — rank #{entry.rank} — +{entry.rewardRp} Preview RP` (render numbers in `.num` spans; hidden sprites none required).
- Buttons disabled until the provider returns refreshed data: the store applies the claim synchronously and notifies; `useSeasonOverview`'s effect sees the new `save` reference, sets loading only when it has no data? (Task 4 says loading only when no data for current inputs; otherwise keep previous data until the new promise resolves) — implement tests with `findBy`/`waitFor` for the updated state.

- [ ] **Step 1: Write `seasonScreen.test.tsx`** using `createTestStore` (`NOW = new Date(2026, 0, 15, 12, 0, 0).getTime()`, season index 0, season number 1; `makeSave(NOW, { season: { ...createSeasonState(0), ... } })`), `renderWithStore(<MoreTab />, store)`, then click hub `Seasons`:
  - Loading/ready: immediately `Loading season…` is visible (`role="status"`), then `await findByRole('heading', { name: 'Season 1' })`; `Season ends in {formatDuration(seasonEndMs(0) - NOW)}` is visible; `Role progressbar` name `Season points to cap` has `aria-valuenow` equal to points and `aria-valuemax` 400; `Rank #10 this season` at 0 points (10 entries: 9 rivals ahead — assert against `rankForSeason(0, 0, elapsedSeasonFraction(NOW, 0))`); three goal rows `Claim daily goals`, `Clear Sprint rounds`, `Claim achievements` with `0 / 5`, `0 / 6`, `0 / 2` and disabled `Claim goal: …` buttons; six reward rows `20 points` … `400 points` each with disabled `Claim season reward: …` button; three `chest_closed` canvases? six (`data-sprite="chest_closed"` count 6); `No finished seasons yet.`.
  - Goal claim: save with `counters.dailyGoals: 5`, points 25. Button `Claim goal: Claim daily goals` enabled (`not.toBeDisabled`); click → `store.getSnapshot().save.season.points === 50`, RP ledger has `{ type: 'engagement', amount: 10, source: 'Season 1 goal daily_goals' }`; eventually row shows `Claimed` with disabled button, points text `50`, cap bar `aria-valuenow` 50; toast `Season goal claimed: +10 Preview RP, +25 season points` appears.
  - Tier claim + order: save with points 100, no claims. `Claim season reward: 20 points` and `50 points` and `100 points` enabled, `175 points` disabled. Click `20 points` → points still 100, RP +5, ledger source `Season 1 tier tier_20`, toast `Season reward claimed: +5 Preview RP`; row shows `chest_open` canvas and `Claimed`; `50 points` still enabled; click `50 points` → +10 RP; `Claim season reward: 20 points` disabled on second look.
  - Out-of-order guard through UI: save with points 100 and `claimedTierIds: []` — after claiming `50` first the store rejects (`out-of-order`), so listener count/RP unchanged (covered in store tests; UI test asserts calling the disabled 100 button does nothing). Simpler UI state test: points 100, `claimedTierIds: ['tier_20']` → `50 points` enabled, `100 points` enabled.
  - History: save with history `[{ seasonIndex: 0, points: 120, rank: 2, rewardRp: 60 }, { seasonIndex: 1, points: 300, rank: 1, rewardRp: 100 }]` (current index 2 injected by seeding `season.seasonIndex: 2`; then the screen heading is `Season 3`) → list newest first: `Season 2 — 300 pts — rank #1 — +100 Preview RP` before `Season 1 — 120 pts — rank #2 — +60 Preview RP`.
  - Error/retry: render `<GameDataProvider season={fakeSeasonProvider}><MoreTab /></GameDataProvider>` with store: first call rejects `new Error('offline')` → `role="alert"` shows `offline`; switch fake to resolve with `overviewFromLocal(save, NOW)` and click `Retry` → heading `Season 1` appears. Loading state uses a manually resolved promise: `Loading season…` then resolves.
  - Back button and Escape return to hub; heading focused after load.
- [ ] **Step 2: Run failing (`npx vitest run src/ui/__tests__/seasonScreen.test.tsx`), implement `SeasonScreen.tsx` replacing the stub, rerun → PASS; also rerun `story.test.tsx`.**
- [ ] **Step 3: `npm run verify`**, commit: `git add src/ui/tabs/SeasonScreen.tsx src/ui/__tests__/seasonScreen.test.tsx` / `git commit -m "feat: add Seasons screen with goals, reward chests and history"`.

---

### Task 16: Rankings screen

**Files:**
- Create (replace Task 14 stub): `src/ui/tabs/RankingsScreen.tsx`, `src/ui/__tests__/rankings.test.tsx`

**Interfaces:**
- Consumes: `useRankingBoards` (`AsyncData<RankingBoards>`), `RankedBoard`/`RankingEntry`, `store.closeMoreView()`, `formatFull`, kit (`SpritePanel`, `SpriteButton`, `SpriteIcon`, `PixelText`).
- Produces: `export function RankingsScreen(): ReactElement` rendered by `MoreTab` when `moreView === 'rankings'`.

Structure:
- Top row: `<BackButton />` (name `Back` → `store.closeMoreView()`) + `<h2 tabIndex={-1} ref={headingRef}>Rankings</h2>` focused on mount/ready.
- `loading`: `<p role="status">Loading rankings…</p>`; `error`: `role="alert"` with message and `Retry` `SpriteButton` calling `reload`; same pattern as SeasonScreen.
- `ready`: two `<section aria-label={title}>` panels (`SpritePanel`) in order:
  - `This Season` — subline `Season {boards.seasonNumber} · {boards.season.entries.length} hustlers` and `Your rank: #{boards.season.playerRank}`.
  - `Sprint Best` — subline `All-time best Sprint scores` and `Your rank: #{boards.sprint.playerRank}`.
- Each `BoardSection` (`{ title, board, highlightSeason?: boolean }`):
  - Heading `<h3>{title}</h3>`.
  - **Podium** (`role="group" aria-label={`${title} top three`}`): `<SpriteIcon name="podium" scale={2} />` (decorative) with a 3-column `<ol>` of `board.entries.slice(0, 3)`: each item shows `<SpriteIcon name={`rank_${index + 1}`} scale={2} />`, `<SpriteIcon name="trophy" scale={2} />` on the #1 column only, the entry name as real text, and score `formatFull(entry.score)` in `.num`. Player entries get `data-player="true"` and `className="rank-player"` plus visible marker text `You`. Podium column order 2nd, 1st, 3rd visually is optional; DOM order is rank 1, 2, 3 for screen readers.
  - **Full standings**: `<ol aria-label={`${title} standings`} className="flex flex-col gap-1">` of every `entry` in board order (never re-sort client-side): each `<li data-testid={`rank-row-${entry.id}`} aria-current={entry.isPlayer ? 'true' : undefined} className={entry.isPlayer ? 'rank-row rank-row-player ...' : 'rank-row ...'}>` containing: rank number in a `.num` span; for `entry.rank <= 3` also `<SpriteIcon name={`rank_${entry.rank}`} scale={1} />`; name text (`entry.name`); score `<span className="num">{formatFull(entry.score)}</span>`; for the player add a visible `You` tag. Accessible text reads `<rank> <name> <score>` naturally.
  - `.rank-row-player { background-color: #4267b8; color: var(--sprite-cream); }` with a 2px cream outline or left bar so the highlight is not color-only (also the `You` text); `.rank-row` has opaque `#342c54` backing and cream text for contrast.
- Ties are displayed exactly as returned by `seasonBoard`/`sprintBoard` (player after an equal rival); no extra tie-breaking UI.

- [ ] **Step 1: Write `rankings.test.tsx`** (store harness with `NOW`, canvas mocks; navigate via hub `Rankings` button):
  - Fresh save (`points: 0`, `sprint.bestScore: 0`): `Loading rankings…` then `findByRole('heading', { name: 'Rankings' })`; headings `This Season` and `Sprint Best`; `This Season` has `Your rank: #10` and 10 list items in `getByRole('list', { name: 'This Season standings' })`; `Sprint Best` has `Your rank: #9` and 9 items; the player row (`data-testid="rank-row-player"`) is last on both, has `aria-current="true"`, class `rank-row-player`, and visible text `You`; top-three groups (`role="group"`, name `This Season top three` / `Sprint Best top three`) each have 3 items and canvases with `data-sprite="podium"`, `rank_1`, `rank_2`, `rank_3`, and `trophy`.
  - Player on top: save with `season: { ...createSeasonState(0), points: 100000 }` and `sprint.bestScore: 50000` → both `Your rank: #1`; the player row is first in each standings list (`getAllByRole('listitem')[0]` within the list) and appears inside the podium group; list items ranked 4+ contain no `rank_*` canvas (only the top 3 rows do).
  - Tie: save with `sprint.bestScore: 6500` → `Sprint Best standings` shows `Quick Quill` (6500) immediately before the `You` row, player rank `#3`, and `aria-current="true"` on the player row only.
  - Season points change re-runs the provider: seed 0 → ranks; act updates save (`store.claimSeasonGoal` or re-render with new store save) → standings update after `waitFor`.
  - Error/retry via `<GameDataProvider ranking={fakeRankingProvider}><RankingsScreen /></GameDataProvider>` + store: rejected `new Error('offline')` → alert text `offline`; switch fake to resolve and click `Retry` → headings appear. Loading via manually resolved promise shows `Loading rankings…`.
  - Consistency: render `SeasonScreen` and `RankingsScreen` for the same save (e.g. points 400) and assert the Seasons `Rank #N this season` line equals the Rankings `This Season` `Your rank: #N` value.
  - Back → hub; Escape handled by store; focus moves to the `Rankings` heading on open.
- [ ] **Step 2: Run failing (`npx vitest run src/ui/__tests__/rankings.test.tsx`), implement `RankingsScreen.tsx` replacing the stub, rerun → PASS; rerun `story.test.tsx` and `seasonScreen.test.tsx`.**
- [ ] **Step 3: `npm run verify`**, commit: `git add src/ui/tabs/RankingsScreen.tsx src/ui/__tests__/rankings.test.tsx` / `git commit -m "feat: add Rankings screen with season and Sprint boards"`.

---

### Task 17: E2E updates, new meta/backdrop coverage, accessibility, screenshots, asset audit report, docs and full gates

**Files:**
- Modify: `e2e/helpers.ts` (add `findBackdropPoint(page)`, `openMoreCard(page, name)`, `seedMetaSave` helpers), `e2e/gameplay.spec.ts`, `e2e/sprint.spec.ts`, `e2e/resilience.spec.ts`, `e2e/accessibility.spec.ts`
- Create: `e2e/meta.spec.ts`, `e2e/backdrop.spec.ts`, `scripts/verify_backdrop.py`, `docs/asset-usage.md`, `src/art/__tests__/assetUsageDoc.test.ts`
- Modify: `package.json` (add `"verify:backdrop": "python scripts/verify_backdrop.py"`), `README.md`

**Interfaces / selector contract:** `canvas.pixelated` matches the backdrop (kit canvases use `style.imageRendering` without the `pixelated` class; `StoryCard` also has `pixelated` but only renders on the chapter view); `[data-testid="stage-container"]` is the backdrop canvas; bottom navigation is `[role="tablist"][aria-label="Game sections"]` (not `nav`); tabs stay `role="tab"` with names `Upgrades`, `Daily`, `Sprint`, `Crew`, `More`; More hub cards are buttons named `Story`, `Seasons`, `Rankings`, `Preview Tools`, `Settings`, `New Game`; sub-screen Back buttons are named `Back`; Story chapter cards are buttons named by chapter title; Seasons/rankings surfaces use the headings and aria-labels pinned in Tasks 14–16.

**Existing E2E updates (grep first; do not drop any behavioral scenario):**
- `e2e/helpers.ts`: `findBackdropPoint(page)`: `page.evaluate` scans the viewport on an 8 px grid for a point where `document.elementFromPoint(x, y)?.matches('[data-testid="stage-container"]')`, returning the first match (fail with a clear message if none). `openMoreCard(page, name)`: clicks tab `More`, waits for heading `More`, then clicks the hub button `name` and waits for the sub-screen heading. `seedMetaSave(now, overrides)` wraps `makeE2eSave` and adds `season`/`story` overrides.
- `e2e/gameplay.spec.ts`:
  - Direct stage-canvas tap (~line 96): replace `canvas.click({ position: {x:24,y:24} })` with `const point = await findBackdropPoint(page); await page.mouse.click(point.x, point.y);` before/after coin assertion (the tap now lands on an uncovered part of the full-viewport backdrop). Keep the tap-button and Space/Enter checks.
  - Canvas-label assertions (~505, ~535) still query `canvas.pixelated` first match; verify they read the backdrop's `aria-label` (`… market: Fruit Cart …`, `Frostmere II market: Cocoa Kiosk level 0`) — keep.
  - Any test that clicked a control inside More must first use `openMoreCard(page, 'Preview Tools')` (Simulate 8h away, Sim speed) or `openMoreCard(page, 'Settings')`; onboarding replay stays on the hub (`section[aria-label="How to Play"]` button `How to Play`).
- `e2e/sprint.spec.ts`: canvas-label query (~437) reads the Sprint-mode backdrop (`/Sprint market/`); no stage is rendered inside `SprintMode`; keep all Sprint scenarios and add the `timer_ring`/`wait_pips` canvases existence via `[data-kind="timer"]`/`[data-kind="pips"]` when the round is playing (they are inside the Sprint screen, not covered by the backdrop).
- `e2e/resilience.spec.ts`: `waitForStageReady` still waits for `canvas.pixelated` with `width > 0`. In the S10 viewport loop replace the old integer-stage assertions (`canvasWidth % 180 === 0`, `canvasClientWidth === canvasWidth`, `nav[aria-label="Game sections"]`) with: `const canvas = document.querySelector('[data-testid="stage-container"]')`; its rect covers the viewport (`left <= 0`, `top <= 0`, `right >= innerWidth - 1`, `bottom >= innerHeight - 1`); backing size equals `Math.round(rect.width * devicePixelRatio)` × `Math.round(rect.height * devicePixelRatio)`; tabbar queried as `[role="tablist"][aria-label="Game sections"]` stays pinned at the bottom on widths < 1024; no horizontal overflow. Update `VIEWPORTS` to exactly `360×640`, `390×844`, `768×1024`, `1280×800`, `1440×900`. Add reduced-motion test: `page.emulateMedia({ reducedMotion: 'reduce' })`, seed save, wait ready, screenshot `reduced-motion.png`; trigger a Buy and relocate (eligible save) → no `data-sprite="levelup"`, no `[data-testid="stage-wipe"]`; canvas still painted (`width > 0`). Update screenshots for desktop Upgrades/Sprint intro (existing paths) — they now show the sprite UI and backdrop.
- `e2e/accessibility.spec.ts`: update S11 `More tab with Preview Tools` → audit the **More hub** first (heading `More`, six cards), then open each sub-screen and audit it: Story list (`axeAudit(page,'more-story')`), a chapter (`more-story-chapter`), Seasons (`more-seasons`), Rankings (`more-rankings`), Preview Tools (`more-preview-tools` with `Simulate 8h away` visible), Settings (`more-settings`). Keep all existing 11 surface audits (onboarding, upgrades, daily, crew staff, crew achievements, more hub, sprint intro, relocation modal, offline modal via Preview Tools, ad modal, pause modal) and the keyboard scenario. Add keyboard checks: Tab to `More` tab, Enter, `Story` card → Enter → focus is on heading `Story`; Escape → hub and focus returns to the `Story` card; same for `Seasons` and `Rankings`; opening a chapter with Enter moves focus to the chapter heading and Escape returns to the hub. Verify axe has zero serious/critical violations on every new surface.
- All other E2E selectors that depend on replaced chrome (card class `panel`, `btn` buttons, `PixelText` role img labels) must be re-checked: grep `e2e/` for `.panel`, `button.btn`, `btn-`, `nav[`, `stage-container`, `canvas.pixelated`, `PixelText`-driven names and keep every existing assertion passing either unchanged or with a selector updated to the new DOM while preserving the behavior being tested.

**New E2E (`e2e/meta.spec.ts`, fake clock `FAKE_NOW`, seeded via `makeE2eSave`):**
- *Story*: seed a save with no staff unlocked and no levels → More hub shows `story-new-badge`; open `Story` → only `Empty Pocket` is a button, `First Hire` has its hint and is not a button; open Empty Pocket → heading `Empty Pocket`, paragraph text visible, canvas `[aria-label="Empty Pocket chapter card"]` present; Back → list, `NEW` cleared on Empty Pocket, `Read` shown; hub badge gone; reload page → still read, no NEW.
- *Seasons goals/tiers*: seed `season` at the fake-clock season index `i` with `points: 25`, `counters.dailyGoals: 5`; open `Seasons` → heading `Season ${i + 1}`; `Season ends in` line visible; claim `Claim goal: Claim daily goals` → toast contains `Season goal claimed: +10 Preview RP, +25 season points`, HUD Preview RP increases by 10, points text `50`, button disabled/Claimed; claim `Claim season reward: 20 points` → RP +5, chest flips (`data-sprite="chest_open"` appears), button disabled. Reload → points 50, goal Claimed, chest still open, RP unchanged.
- *Season rollover once*: seed save with `season: { ...createSeasonState(i - 1), points: 100000 }` and an empty ledger; load page → toast `Season ${i} ended — rank #1: +100 Preview RP`; `save` (read via `localStorage` after autosave or after `page.waitForTimeout` + reload) shows `season.seasonIndex === i`, `history` length 1 with the old season points 100000/rank 1/reward 100, ledger has exactly one `Season ${i} rank #1` +100 entry; open Seasons → heading `Season ${i + 1}` and `Past seasons` lists `Season ${i} — 100,000 pts — rank #1 — +100 Preview RP`; reload again → RP unchanged, history still length 1, no second toast.
- *Rankings*: seed same rolling save with `sprint.bestScore: 50000` and `points: 100000`; open `Rankings` → `This Season` `Your rank: #1`, `Sprint Best` `Your rank: #1`, both standings lists start with a `You` row marked `aria-current="true"`, podium groups show `podium`/`rank_1`/`trophy` canvases; Rigging: no client re-sort (assert list order matches `RankingsScreen`'s provider via unit tests; E2E only asserts `You` first when clearly dominant).
- *Taps in More sub-screens*: while on the Story list, tap an uncovered backdrop point (`findBackdropPoint`) → coins increase (tap handler remains bound on the scene canvas behind the console). This is the "tapping scene still earns coins" proof on a second screen.
- *Legacy save migration*: write a pre-redesign save JSON (built by taking `makeE2eSave`, deleting `story` and `season`, setting distinctive coins 4321, levels `[3,1,0,0,0,0]`, `relocationCount: 1`, an RP ledger entry, daily/streak progress, `staff.unlockedIds: ['cashier']`, `sprint.bestScore: 777`, `settings: { sfx: false, music: true, reducedMotion: false }`, onboarding complete) straight into `localStorage` under the save key (helper `seedRawSave(page, obj)`), then load → no crash, no storage banner (`storage-unavailable`/`corrupt-reset` absent; the additive migration is the Task 1 `repaired: true` case but never resets data), HUD shows the preserved coins/level data, Crew lists `Cashier`, Settings shows SFX off / Music on, Story shows First Hire unlocked and Empty Pocket NEW, Seasons shows `Season ${i + 1}` with 0 points and `No finished seasons yet.`; the normalized save persisted on the next change contains both new slices and keeps every legacy field.
- *Seasons/rankings error-free load*: no fallback text (`Season data unavailable`, `Ranking data unavailable`) appears in any meta flow.

**New E2E (`e2e/backdrop.spec.ts`) + `scripts/verify_backdrop.py`:**
- For each pair `(city save, viewport)` in `(Brightport fresh, 390×844)`, `(Brightport fresh, 1280×800)`, `(Amberfield relocationCount 1, 390×844)`: `page.setViewportSize`, `gotoSeeded` with `reducedMotion: true` (static frame is deterministic), wait for stage ready, `page.waitForTimeout(150)`, then `page.evaluate` returns `document.querySelector('[data-testid="stage-container"]').toDataURL('image/png')` and the spec writes the decoded PNG to `tests/screenshots/backdrop-<city>-<w>x<h>.png`. Also assert in-page that the canvas is not blank and its top-left most tile pixel is not the old page paper `#fff6e6`.
- `scripts/verify_backdrop.py` (Python 3 + PIL, no other deps): loads `public/art/<city>.json` + image, reimplements `fitBackdrop` (same formulas as Task 6) and `drawBackdrop`'s layout for a non-center column and the center column; for each screenshot reads canvas pixels at fixed logical sample points: sky region `(20, 20)`, skyline/midground region `(20, 150)`, ground `(20, 300)` mapped through the leftmost non-center column's tile transform (for 1280×800 with 3 columns use the left column), and compares each to the composited atlas layer (`bg_ground` over `bg_midground` over `bg_skyline` over `bg_sky` at that logical point) scaled to the canvas. Allow exact equality (lossless PNG, no smoothing); print each point's expected/actual RGBA and fail non-zero on mismatch. Assert Brightport and Amberfield sample sets differ in at least one point; assert every sample is opaque and none equals `#fff6e6`. For the center column of 390×844, sample `(90, 200)` (hero feet/ground area) and assert it differs from the plain background composite (dynamic hero drawn) unless the hero sprite pixel is transparent, in which case skip that point with a printed note. Run as `npm run verify:backdrop` after the spec has produced the PNGs.
- Note: `toDataURL` on the canvas is in backing-store pixels (dpr 1 in Playwright default), matching `rect.width × rect.height`.

**Screenshots:** In `e2e/resilience.spec.ts` (or `meta.spec.ts`) capture, with `animations: 'disabled'` after load: `tests/screenshots/viewport-{360x640,390x844,768x1024,1280x800,1440x900}.png` (main Upgrades, seeded save), `tests/screenshots/meta-story-list.png`, `meta-story-chapter.png`, `meta-seasons.png`, `meta-rankings.png` at 390×844 and 1280×800, plus `desktop-upgrades.png` / `desktop-sprint-intro.png` retained.

**Asset audit + docs:**
- Create `docs/asset-usage.md`: a human-readable table generated from the mapping (one row per sprite name: `name | surface | how shown`, grouped Common / City backgrounds & buildings / Font glyphs), covering all 345 sprites, plus a short "How to audit" section (`npx vitest run src/art/__tests__/assetUsage.test.ts`, `npm run test:e2e`, `npm run verify:backdrop`, where screenshots live) and a manual-audio-listening note (still pending for the human partner).
- Add `src/art/__tests__/assetUsageDoc.test.ts`: reads `docs/asset-usage.md`; asserts every key of `ASSET_USAGE` appears in the doc as `` `sprite_name` `` and every city atlas sprite is covered; fails listing missing names (keeps the doc in sync with the registry).
- Also assert in a quick script/test (can live in `assetUsage.test.ts`) that all 345 sprites are drawn somewhere in the shipped UI: unit tests from Tasks 7–16 must reference every sprite family; where a sprite is only drawn dynamically (customer sim frames, item icons, boost hours frames, flame tiers, chest states), the existing sim/component tests or the new screen tests assert its source rect appears in recorded draws. Inspect the Task 7–16 test names as a checklist; add any missing assertion (e.g. `CityBackdrop` draws every `cust_*`, `item_*`, `bubble`, `van`, `truck`, `banner_welcome`, `city_wipe`; `CrewTab` draws every staff/perk; `UpgradesTab` draws every business sprite in every city via the six-city relocation loop).
- `README.md`: update features (Story, Seasons, Rankings), art pack usage and `docs/asset-usage.md` link, preview-only RP disclaimer, scripts (`verify`, `verify:backdrop`, `test:e2e`), screenshots location, note that audio must still be manually listened to.

- [ ] **Step 1: Update existing E2E** per above; run the affected specs individually while iterating (`npx playwright test e2e/gameplay.spec.ts`, `e2e/sprint.spec.ts`, `e2e/resilience.spec.ts`, `e2e/accessibility.spec.ts`).
- [ ] **Step 2: Write new specs + script**, run `npx playwright test e2e/meta.spec.ts e2e/backdrop.spec.ts`, then `npm run verify:backdrop` → PASS with printed samples. Inspect the generated screenshots by reading the PNGs (check: no default-paper rectangles, no missing sprites, readable contrast, tab bar visible, backdrop fills the viewport, no horizontal overflow).
- [ ] **Step 3: Write `docs/asset-usage.md` and `assetUsageDoc.test.ts`; add any missing sprite-draw assertions found in the audit; run `npx vitest run src/art/__tests__` → PASS. Update `README.md`.**
- [ ] **Step 4: Full gates** from a clean state: `npm run verify` (typecheck + lint + all unit tests + build) → PASS; `npm run test:e2e` (all specs, full run) → PASS with zero failures and zero axe serious/critical violations; `npm run verify:backdrop` → PASS. Confirm `git status` shows no changes under `public/art/`, the two original zips, or upstream concept docs beyond `README.md`/`docs/asset-usage.md`.
- [ ] **Step 5: Commit and hand off.** `git add -A docs e2e scripts src package.json README.md tests/screenshots` (check whether `tests/screenshots` is tracked or ignored as before; keep the repo's existing convention) / `git commit -m "test: cover meta features, backdrop pixels, accessibility and asset audit"`. Do **not** push or merge into `main`; report the gate results, screenshot paths and the remaining manual audio-listening item to the user and wait for their go-ahead to merge `feat/art-redesign` into `main`.

---

## Plan self-review notes

- Spec coverage: §1 art pack/UI → Tasks 6–13; §2 CityBackdrop → Tasks 6–7, 17 (pixel proof); §3 new features (Story) → Tasks 1, 5, 14, 17; Seasons → Tasks 1, 3–5, 15, 17; Rankings → Task 2, 4, 16, 17; navigation/More → Tasks 1, 5, 14; save migration/rollover-once → Tasks 1, 3, 5, 17; meta-only/Preview RP → every UI task uses `Preview RP` and existing economy modules stay untouched; §7 accessibility/E2E/docs → Tasks 17 (plus per-task unit a11y assertions).
- Type consistency: `MoreView`, `StoryChapterId`, `SeasonGoalId`, `SeasonTierId`, `SeasonOverview`, `RankingBoards`, `AsyncData`, the five store methods, `data-sprite`/`data-kind` hooks and the `Back` button name are used consistently across Tasks 1–17.
- Every task has a failing-test-first step, an implementation step, a targeted test run and a `npm run verify` + commit step; Task 17 is the only one requiring the full E2E run.
