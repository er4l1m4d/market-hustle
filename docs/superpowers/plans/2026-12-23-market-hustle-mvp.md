# Market Hustle Playable MVP Implementation Plan

> **Completion status:** All 20 tasks have been implemented and verified; the final verification record is under "Manual verification record" at the end of this plan. Step checkboxes in Tasks 1–19 remain as originally authored planning history.
>
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved local-only, browser-playable Market Hustle MVP: a pixel-storefront idle tycoon with six businesses and six fictional cities, relocation, offline hauls, simulated reward ads, a Preview RP ledger, daily goals/streak, staff, achievements, Hustle Sprint, original offline-rendered music, local save recovery, and an optional Telegram shell.

**Architecture:** React 19 renders a single-page game shell over a typed external store (`useSyncExternalStore`). All rules live in pure `src/game/*` functions that take explicit `now`/elapsed/IDs and return updated state plus typed events; side effects live in the store, storage adapter, simulated ad provider, art/canvas controllers, and WebAudio engines. UI is split into five tabs plus stage/modals, with pure canvas helpers and a seeded customer simulation.

**Tech Stack:** React 19, strict TypeScript, Vite 7, Tailwind CSS 4 (`@tailwindcss/vite`), Fontsource variable fonts, Vitest + Testing Library + jsdom, Playwright with system Chrome/Edge + axe, ESLint + typescript-eslint, WebAudio, and `owoevan-dev/music-skill` (outside the app runtime/CI) for original Ogg music.

**Spec:** `docs/superpowers/specs/2026-12-23-market-hustle-mvp-design.md`

## Global Constraints

- The spec and upstream `README.md` / `docs/design-document.md` are the source of truth; the five original zip files remain untouched and uncommitted, excluded by `.gitignore`.
- No backend, accounts/cloud saves, real ad SDK/network, wallets, cash payouts, referrals, leaderboards, seasons, story chapters, or real-money value. RP is always labeled **Preview RP**; ads are simulated previews behind `RewardAdProvider`.
- `src/game/*` never imports React, DOM, audio, storage, `Date.now()`, or `Math.random()`. Calendar/clock/RNG/storage/audio are injected into or owned outside the pure core.
- Exact constants: business base costs `[10, 500, 25_000, 1_250_000, 62_500_000, 3_125_000_000]`; base income/s `[0.5, 5, 50, 500, 5_000, 50_000]`; relocation target `20_000_000_000 * 2^relocationCount`; cost discount `max(0.9, 1 - 0.05 * discounts)`; boost cap 3h, cooldown 20s, ad +10 RP, +60min boost (+10min with Performer), daily ad caps 8 before relocation / 20 after; offline cap `8h + 1h Packer + 2h Inventor`; streak ladder `[5,10,20,40,80,160,320]`; admissions above all follow the spec tables.
- Sprint constants: bankrolls `[25, 25_000, 200_000_000]`, quotas `[300, 6_500, 1_100_000]`, round ramps `[1, 1.05, 1.10]`, stage multiplier `1 + 0.06 * (stage - 1)`, three 60s rounds, temporary economy only. Tune only if bot calibration tests fail, document evidence in the commit/plan.
- Saves use localStorage key `market-hustle:save:v1` (v1 JSON), corrupt backup key `market-hustle:save:corrupt`, New Game clears all progress/RP/staff/achievements/Sprint/daily/onboarding, keeps only SFX/Music/Reduce Motion settings plus a new seed and `nextEntryId=1`.
- Art pack files are copied unmodified from `market_hustle_art.zip` into `public/art/`; draw pixel assets at integer scale with `image-rendering: pixelated`. Fonts come only from local `@fontsource-variable/plus-jakarta-sans` and `@fontsource-variable/jetbrains-mono`.
- Music deliverables are four committed Oggs `public/audio/music/{base,groove,lift,sprint}.ogg`; source/editable project and provenance live in `music/`; no FluidSynth/Python/network music in runtime or CI.
- Follow the approved visual direction (cream paper, charcoal ink, gold/teal/brick accents, hard offset shadows, no purple/neon/glass/dashboard look), accessibility rules, modal Esc/focus rules, responsive viewports (360×640, 390×844, 768×1024, 1280×800, 1440×900), and every command gate in the spec.

## Review Focus

1. **Pending offline haul across refresh/close** — a normal haul must be recomputed from the unchanged departure state and `lastSeenAt`, never lost or credited twice; the modal cannot dismiss without Collect. Tests in Tasks 5, 10, 15, 20.
2. **Clock skew and day rollover** — moving the device date backward freezes daily goals/counters and ad daily counts without erasing stored keys; a later real date resumes correctly; negative elapsed earns nothing. Tests in Tasks 5, 7, 10, 15.
3. **Ad ticket single-use and reward timing** — cancel/early close gives nothing/no cooldown; 5s auto-complete with duplicated callbacks credits once; Performer applies only to later ads; disabled reason precedence is ad active → daily cap → storage full → cooldown. Tests in Tasks 6, 11, 15, 20.
4. **Sprint mode isolation and real-time timer** — main coins/levels/city/RP/boost cannot change through Sprint taps/purchases; hidden/paused/abandoned/refreshed rounds never update records; only timer-zero rounds count and win/loss finalizes once. Tests in Tasks 8, 9, 16, 19, 20.
5. **Save corruption and storage failure** — invalid JSON/unsupported saves back up best-effort and start fresh with a notice; blocked storage continues in memory with a visible retryable banner; normalization never throws on partial/out-of-range/unknown data. Tests in Tasks 10, 15, 20.

---

## File Structure (created/modified)

```text
package.json, package-lock.json, index.html, vite.config.ts, tsconfig*.json,
eslint.config.js, vitest.config.ts, playwright.config.ts, .gitignore
src/main.tsx, src/App.tsx, src/index.css, src/vite-env.d.ts
src/game/
  types.ts config.ts rng.ts calendar.ts format.ts rp.ts staff.ts achievements.ts
  progress.ts economy.ts relocation.ts offline.ts ads.ts daily.ts sprint.ts
  sprintBot.ts save.ts
src/store/
  saveStorage.ts gameStore.ts useGame.ts
src/ads/RewardAdProvider.ts SimulatedAdProvider.ts
src/audio/musicManifest.ts music.ts sfx.ts audioManager.ts
src/art/atlas.ts customerSim.ts cityStage.ts
src/ui/
  AppShell.tsx Hud.tsx CityStageView.tsx TapControls.tsx RelocationBar.tsx
  PixelText.tsx Icon.tsx ToastViewport.tsx Onboarding.tsx ErrorBoundary.tsx
  Modal.tsx tabs/UpgradesTab.tsx tabs/DailyTab.tsx tabs/SprintTab.tsx
  SprintMode.tsx tabs/CrewTab.tsx tabs/MoreTab.tsx
  modals/RelocationModal.tsx modals/NewGameModal.tsx modals/OfflineModal.tsx
  modals/AdOverlay.tsx modals/SettingsPanel.tsx
src/platform/telegram.ts
src/test/setup.ts fixtures.ts
public/art/*.png *.json (unmodified copies), public/audio/music/*.ogg
music/ (music-skill project/source, rendered Oggs copied to public, README.md)
e2e/*.ts, tests/screenshots/*.png (gitignored)
README.md (add Playable MVP section), docs/superpowers/specs/... (existing)
```

### Task 1: Scaffold, tooling, and unmodified asset copy

**Files:**
- Create: `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/vite-env.d.ts`, `src/test/setup.ts`, `src/App.test.tsx`
- Create: `public/art/` copied from `market_hustle_art.zip` (`dist/*.png`, `dist/*.json` only; do not edit the zip)

**Interfaces:**
- Produces: npm scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `typecheck` (`tsc -b --noEmit`), `lint` (`eslint .`), `test` (`vitest run`), `test:e2e` (`playwright test`), `verify` (`npm run typecheck && npm run lint && npm run test && npm run build`).
- Produces: Vite config with `@vitejs/plugin-react` + `@tailwindcss/vite`; Vitest `jsdom` setup importing `@testing-library/jest-dom/vitest`; Playwright `webServer` = `npm run dev -- --host 127.0.0.1 --port 4173`, `use.channel` = `'chrome'` with fallback noted to Edge (`'msedge'`) if Chrome launch fails.

**Steps:**
- [ ] **Step 1: Initialize npm and install pinned-compatible dependencies**

Run: `npm init -y`, then install `react react-dom` and dev dependencies `vite @vitejs/plugin-react typescript @types/react @types/react-dom tailwindcss @tailwindcss/vite @fontsource-variable/plus-jakarta-sans @fontsource-variable/jetbrains-mono vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test @axe-core/playwright eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh globals`. Use React 19, Vite 7, Tailwind 4, strict TypeScript. Run `npx playwright install` only if system Chrome/Edge channels are unavailable; default to system channels.

- [ ] **Step 2: Configure quality gates and ignore rules**

`tsconfig.app.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noFallthroughCasesInSwitch`, `jsx: react-jsx`, `moduleResolution: bundler`, include `src`. ESLint flat config extends `js. recommended`, `typescript-eslint.strictTypeChecked` (or recommended-type-checked with parserOptions projectService), react-hooks and react-refresh; ignore `dist`, `node_modules`, `music/**`, `public/art/**`, `e2e/**` only where type-aware lint needs no project. `.gitignore`: `node_modules`, `dist`, `test-results`, `playwright-report`, `tests/screenshots`, `*.tsbuildinfo`, `.env*`, and all five original zip names. `index.html` sets title “Market Hustle”, viewport with `viewport-fit=cover`, theme color `#F4B740`, root div, module `/src/main.tsx`.

- [ ] **Step 3: Copy art assets without altering the archive**

Extract `market_hustle_art.zip` to a temp folder and copy `dist/*.png` and `dist/*.json` to `public/art/` (expect `common`, `customers`, `staff`, and six city PNG/JSON pairs). Verify `git status --short` shows the original zips untracked/ignored and no zip bytes changed (`Get-FileHash` before/after if needed).

- [ ] **Step 4: Write smoke test and app entry**

`src/App.test.tsx`:
```ts
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';
describe('App', () => {
  it('renders the Market Hustle landmark heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /market hustle/i })).toBeInTheDocument();
  });
});
```
Write minimal `App.tsx` heading and `main.tsx` render; `index.css` imports Tailwind plus both Fontsource variable font CSS (`@fontsource-variable/plus-jakarta-sans/index.css`, `@fontsource-variable/jetbrains-mono/index.css`) and defines `image-rendering: pixelated` utility later.

- [ ] **Step 5: Verify and commit**

Run: `npm run verify`. Expected: typecheck/lint/unit/build pass; `npm run test:e2e -- --list` lists zero or config-valid tests without launch errors.
```bash
git add .gitignore package.json package-lock.json index.html vite.config.ts tsconfig*.json eslint.config.js vitest.config.ts playwright.config.ts src public/art
git commit -m "chore: scaffold Market Hustle MVP and copy CC0 art"
```

### Task 2: Domain contracts, constants, formatting, calendar, and RNG

**Files:**
- Create: `src/game/types.ts`, `src/game/config.ts`, `src/game/format.ts`, `src/game/calendar.ts`, `src/game/rng.ts`
- Test: `src/game/__tests__/format.test.ts`, `calendar.test.ts`, `rng.test.ts`, `config.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces exact types in `types.ts`: `BuyMode = 1|10|100|'max'`; `Difficulty = 'Easy'|'Medium'|'Hard'`; `CityId = 'brightport'|'amberfield'|'neon_heights'|'pinevale'|'duskhaven'|'frostmere'`; `StaffId = 'cashier'|'baker'|'packer'|'mechanic'|'performer'|'inventor'`; `StaffSetId = 'street-crew'|'metro-ops'`; `AchievementId = 'sprint-first-win'|'sprint-stage-3'|'sprint-stage-5'|'hustle-badge'|'mg-first-lv25'|'mg-first-relocation'|'mg-reach-neon-heights'|'mg-reach-pinevale'|'mg-reach-duskhaven'|'mg-reach-frostmere'`; `DailyTemplateId = 'taps'|'buy_levels'|'watch_ads'|'offline_haul'|'earn_coins'|'boost_time'|'sprint_rounds'|'sprint_win'`; `RpEntryType = 'ad'|'engagement'|'achievement'`; `RpEntry {id, at, type, amount, source}`; `DailyGoal {templateId, target, difficulty, baseRp, rp}`; `DailyCounters` exactly the ten counters in spec §4.3; `OfflineHaul` fields as specified in Task 5; `SprintPhase`, `SprintRound`, `SprintRun` as specified in Task 8; `AdSession` as specified in Task 6; `SaveV1` exactly spec §4.3 (slices `version`, `meta`, `onboarding`, `settings`, `economy`, `boost`, `ads`, `rp`, `daily`, `streak`, `sprint`, `staff`, `achievements`); `GameEvent`.
- `GameEvent` union members (fields exact): `tap{source:'main'|'sprint'; gain:number}`, `purchase{tier:number; levels:number; cost:number; sprint:boolean}`, `unlock{tier:number}`, `milestone{tier:number; level:number}`, `relocation{toCity:string; bonusPct:number; relocationCount:number}`, `adStarted{ticketId:string}`, `adRewarded{rp:number; boostMs:number; ticketId:string}`, `adCancelled{ticketId:string}`, `rpClaimed{amount:number; source:string}`, `staffUnlocked{staffId:StaffId}`, `staffSetClaimed{setId:StaffSetId; rp:number}`, `achievementReady{achievementId:AchievementId}`, `achievementClaimed{achievementId:AchievementId; rp:number}`, `sprintRoundClear{round:number; score:number}`, `sprintCountdown{seconds:1|2|3}`, `sprintWin{score:number; stage:number; newBest:boolean}`, `sprintLose{failedRound:number; score:number; bestScore:number}`, `dayRolled{dayKey:string}`, `offlineCollected{amount:number; simulated:boolean}`, `denied{reason:string}`, `saveFailed{message:string}`. Validation helpers return `{ok:boolean; events:GameEvent[]}` results; every reward/claim appends its own concrete events (see Task 3).
- `config.ts` exports:
  - `BUSINESS_BASE_COSTS = [10, 500, 25_000, 1_250_000, 62_500_000, 3_125_000_000] as const`, `BUSINESS_BASE_INCOME = [0.5, 5, 50, 500, 5_000, 50_000] as const`.
  - `CITY_DEFS`: six entries `{id:CityId, name, atlasKey:CityId, businessNames:[string,string,string,string,string,string], businessIds:[string,...]}` in spec order: Brightport `street_stand/corner_shop/bakery/workshop/warehouse/hq_tower`; Amberfield `fruit_cart/seed_shop/cider_house/flour_mill/grain_depot/hq_tower`; Neon Heights `noodle_cart/gadget_shop/arcade_cafe/robot_lab/drone_hub/hq_tower`; Pinevale `berry_stall/outfitter/honey_house/carpentry_yard/timber_depot/hq_tower`; Duskhaven `lantern_cart/curio_shop/tea_house/glassworks/ferry_dock/hq_tower`; Frostmere `cocoa_kiosk/knitwear_shop/soup_kitchen/ice_works/sled_freight/hq_tower`, with the spec’s display names.
  - `STAFF_DEFS`: six entries in order `cashier,baker,packer,mechanic,performer,inventor` with `{id, name, setId, rarity:'common'|'rare'|'epic', perk:'coins'|'cheaper'|'offline'|'boost', conditionText, perkText}` matching spec §2.9 and `staff.json` (cashier/baker/packer common, mechanic/performer rare, inventor epic; cashier=coins, baker/mechanic=cheaper, packer/inventor=offline, performer=boost).
  - `STAFF_SET_DEFS`: `street-crew` (name “Street Crew”, staff `cashier,baker,packer`) and `metro-ops` (name “Metro Ops”, staff `mechanic,performer,inventor`), each with `bonusRp: 25`.
  - `ACHIEVEMENT_DEFS`: ten entries in spec table order with `{id, name, group:'sprint'|'main', description, rp}` matching exact names/copy/RP (20/20/30/50/10/25/25/35/50/100).
  - `DAILY_TEMPLATE_DEFS`: eight entries with `{id, label, category, difficulty, baseRp}` matching spec §2.8.
  - `SPRINT_START_BANKROLLS = [25, 25_000, 200_000_000] as const`, `SPRINT_BASE_QUOTAS = [300, 6_500, 1_100_000] as const`, `SPRINT_ROUND_RAMP = [1, 1.05, 1.10] as const`, `SPRINT_STAGE_STEP = 0.06`, `STREAK_REWARDS = [5,10,20,40,80,160,320] as const`.
  - `CONSTANTS` containing relocation cap/target base, boost cap/cooldown/RP/duration step, ad caps, offline base/cap increments, milestone step, `OFFLINE_MIN_ELAPSED_MS=60_000`, `TAP_LIMIT=10`, `TAP_WINDOW_MS=1000`, `AD_COUNTDOWN_MS=5000`, `STAY_STEP_PCT=30`, `STAY_MAX_STEPS=3`, `MAX_BUY_LEVELS=1000`, `SPRINT_ROUND_MS=60_000`, `SPRINT_ROUNDS=3`, `STAFF_SET_BONUS_RP=25`, `ACHIEVEMENT_RP` map matching the table.
- `format.ts`: `formatCompact(n:number): string` (3 significant digits, K/M/B/T/Qa/Qi/Sx/Sp/Oc/No/Dc then normalized scientific `1.23e+36`), `formatFull(n:number): string` (`Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })`, unabbreviated with commas, max 2 fraction digits, for aria/tooltips), `formatDuration(ms:number): string` (human-readable `h/m/s` for boost and offline displays).
- `calendar.ts`: `localDateKey(now: Date | number): string` (`YYYY-MM-DD` local), `localMonthKey(now: Date | number): string` (`YYYY-MM` local), `isValidDateKey(s): boolean`, `dateKeyDayNumber(key): number` (UTC-parse of key for calendar-day gaps), `dayGap(fromKey,toKey): number`, `compareDateKeys(a,b): number` (lexicographic). The `Date | number` overloads are required because `countedRp` passes epoch numbers to `localMonthKey`.
- `rng.ts`: `hashString`, `mulberry32(seed): () => number`, `dailySeed(seed:number, dayKey:string): number`, `shuffle<T>(items: readonly T[], rng: () => number): T[]`.

**Steps:**
- [ ] **Step 1: Write failing tests**

Compact tests below; calendar tests construct local dates (`new Date(2027, 0, 5, 12, 0, 0)`) and verify:
```ts
expect(formatCompact(999)).toBe('999');
expect(formatCompact(1234)).toBe('1.23K');
expect(formatCompact(4_560_000)).toBe('4.56M');
expect(formatCompact(7_890_000_000)).toBe('7.89B');
expect(formatCompact(1.23e36)).toMatch(/^1\.23e\+36$/);
expect(formatCompact(999_999)).toBe('1M'); // rounded 3 sig digits
expect(formatFull(3_125_000_000)).toBe('3,125,000,000');
expect(localDateKey(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05');
expect(localMonthKey(new Date(2027, 0, 5, 23, 30))).toBe('2027-01');
expect(dayGap('2027-03-28', '2027-03-29')).toBe(1); // DST-safe keys
expect(isValidDateKey('2027-02-30')).toBe(false);
expect(dailySeed(42, '2027-01-05')).toBe(dailySeed(42, '2027-01-05'));
expect(dailySeed(42, '2027-01-05')).not.toBe(dailySeed(42, '2027-01-06'));
```
Config assertions: six cities × six tier names/ids, Frostmere ids available for repeats, base costs/incomes exact arrays, 7 streak rewards, 6 staff, 10 achievements, 8 daily templates. Note: if `formatCompact(999_999)` rounding to `1M` is ambiguous, define algorithm to round with `toPrecision(3)` then choose suffix from the rounded value; the test pins that behavior.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__`. Expected: FAIL with missing modules/exports.

- [ ] **Step 3: Implement types/config/utilities**

In `format.ts`, for `abs(n) >= 1000`, select suffix index `min(floor(log10(abs(n))/3), 10)`; compute `rounded = Number((abs(n) / 1000**index).toPrecision(3))`; if `rounded >= 1000`, increment index and set `rounded = rounded / 1000` (so `999_999` → `1M`); at index 11 (past `Dc`), use normalized scientific `abs(n).toExponential(2)` with trailing zeros trimmed in the mantissa and `1.23e+36` format. Trim trailing zeros in the scaled number; preserve a leading minus for negatives; non-finite returns `'0'`. `formatFull` uses `Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })`. `calendar.ts` validates real calendar dates by local components round-trip. `rng.ts` seeds Mulberry32 from `dailySeed = (hashString(dayKey) ^ (seed >>> 0)) >>> 0`.

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/game/__tests__/format.test.ts src/game/__tests__/calendar.test.ts src/game/__tests__/rng.test.ts src/game/__tests__/config.test.ts`. Expected: PASS.
```bash
git add src/game/types.ts src/game/config.ts src/game/format.ts src/game/calendar.ts src/game/rng.ts src/game/__tests__
git commit -m "feat: define MVP domain types, constants, calendar and formatting"
```

### Task 3: Preview RP ledger, staff, achievements, and progression helper

**Files:**
- Create: `src/game/rp.ts`, `src/game/staff.ts`, `src/game/achievements.ts`, `src/game/progress.ts`
- Test: `src/game/__tests__/rp.test.ts`, `staff.test.ts`, `achievements.test.ts`

**Interfaces:**
- Consumes: Task 2 types/config/calendar.
- Produces `rp.ts`: `rpBalance(save): number`; `rpEntryCount(save): {ads:number; engagement:number; achievements:number}`; `appendRp(save, entry:{type:RpEntryType; amount:number; source:string; at:number}): SaveV1` (clone-with-next-id, requires positive integer amount, throws `RangeError` for invalid amount/source); `countedRp(ledger: readonly RpEntry[], monthKey: string, monthKeyOf: (at:number)=>string = localMonthKey): {adRp:number; rawEngagementRp:number; countedEngagementRp:number; countedTotalRp:number}`.
- Produces `staff.ts`: `staffCondition(save,id): {current:number; target:number; met:boolean}`; `reconcileStaffUnlocks(save): {state:SaveV1; unlocked:StaffId[]}`; `isStaffUnlocked(save,id): boolean`; `costDiscountCount(save): number`; `offlineCapMs(save): number`; `adBoostDurationMs(save): number`; `staffSetStatus(save,setId): {staff:{id:StaffId; unlocked:boolean; claimed:boolean; condition:{current,target,met}}[]; allUnlocked:boolean; claimed:boolean; canClaim:boolean}`; `claimStaffSet(save,setId,now): {state:SaveV1; ok:boolean; reason?:'not-complete'|'already-claimed'; events:GameEvent[]}`.
- Produces `achievements.ts`: `hasGlobalCompany(save): boolean` (`relocationCount>=5`); `achievementProgress(save,id): {current:number; target:number; met:boolean; claimed:boolean}`; `claimableAchievementIds(save): AchievementId[]`; `claimAchievement(save,id,now): {state:SaveV1; ok:boolean; reason?:'not-met'|'already-claimed'; events:GameEvent[]}`.
- Produces `progress.ts`: `withProgress(prev: SaveV1, next: SaveV1, events: GameEvent[], now: number): {state:SaveV1; events:GameEvent[]}` — calls `reconcileStaffUnlocks(next)`, appends `staffUnlocked` for newly added IDs, then appends `achievementReady` for IDs in `claimableAchievementIds(state)` that were not claimable in `prev` (excluding claimed), preserving original event order (navigation/action events first). Claim event contract: `claimDailyGoal`/`claimStreak` emit one `rpClaimed{amount,source}` each; `claimStaffSet` emits one `staffSetClaimed{setId,rp}`; `claimAchievement` emits one `achievementClaimed{achievementId,rp}`; no duplicate generic `rpClaimed` alongside the specific staff-set/achievement event.

**Steps:**
- [ ] **Step 1: Write failing tests**

`rp.test.ts`:
```ts
const ledger = [
  { id: 1, at: new Date(2027, 0, 2).getTime(), type: 'ad', amount: 10, source: 'ad:t1' },
  { id: 2, at: new Date(2027, 0, 3).getTime(), type: 'engagement', amount: 4, source: 'daily-goal:2027-01-03:taps' },
  { id: 3, at: new Date(2027, 0, 4).getTime(), type: 'achievement', amount: 20, source: 'achievement:mg-first-lv25' },
  { id: 4, at: new Date(2027, 1, 1).getTime(), type: 'achievement', amount: 100, source: 'achievement:mg-reach-frostmere' },
] as const;
expect(countedRp(ledger, '2027-01')).toEqual({ adRp: 10, rawEngagementRp: 24, countedEngagementRp: 4, countedTotalRp: 14 });
expect(countedRp([], '2027-01')).toEqual({ adRp: 0, rawEngagementRp: 0, countedEngagementRp: 0, countedTotalRp: 0 });
```
Also test balance equals sum; append increments ID and not mutate; set claim source `staff-set:street-crew`.

`staff.test.ts` and `achievements.test.ts` use a `makeSave(overrides)` fixture to verify every unlock threshold exactly at threshold-1/threshold, auto-unlock once (idempotent), cost discount count 0/1/2 (floor formula tested in Task 4), offline cap 8/9/11h, boost duration 60/70min, set bonus requires all three/claim once/appends +25 engagement RP, all ten achievement conditions and claim once with exact RP (20/20/30/50/10/25/25/35/50/100), Hustle Badge effect only after claimed (tested in Task 4), Global Company at relocationCount 5. `withProgress` test: buying to trigger Baker emits `staffUnlocked` once; relocation 2 emits `achievementReady` for Neon Nights and Inventor; no duplicate `achievementReady` when transitioning again while still claimable.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/rp.test.ts src/game/__tests__/staff.test.ts src/game/__tests__/achievements.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure functions**

`countedRp` filters by `monthKeyOf(entry.at) === monthKey`; `maxEngagement = adRp * 0.3 / 0.7`; `countedEngagementRp = Math.min(rawEngagementRp, Math.floor(maxEngagement))`; both `engagement` and `achievement` are non-ad-backed for this helper. `claimStaffSet` and `claimAchievement` append entries with `appendRp` and clone claim arrays; neither calls `withProgress` to avoid recursion. `claimStaffSet` returns exactly one `staffSetClaimed` event and `claimAchievement` exactly one `achievementClaimed` event (no duplicate `rpClaimed`); daily/streak claims return one `rpClaimed` with the exact source key. `reconcileStaffUnlocks` checks conditions in config order (`cashier,baker,packer,mechanic,performer,inventor`) and appends missing IDs. Achievement progress numbers: wins/stage/winningDays count/best level/relocation targets per spec. Hustle Badge target 5 winning days.

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/game/__tests__/rp.test.ts src/game/__tests__/staff.test.ts src/game/__tests__/achievements.test.ts`. Expected: PASS.
```bash
git add src/game/rp.ts src/game/staff.ts src/game/achievements.ts src/game/progress.ts src/game/__tests__
git commit -m "feat: add Preview RP ledger, staff unlocks, achievements and progress events"
```

### Task 4: Business economy, purchases, milestones, and tap gain

**Files:**
- Create: `src/game/economy.ts`
- Test: `src/game/__tests__/economy.test.ts`

**Interfaces:**
- Consumes: `CONSTANTS`, `BUSINESS_BASE_COSTS`, `BUSINESS_BASE_INCOME`, `CITY_DEFS`, `costDiscountCount`, `isStaffUnlocked`, `withProgress`, seed helpers.
- Produces: `EPSILON` tolerance helper `canAfford(coins,cost): boolean` (`coins + 1e-9 * Math.max(1, cost) >= cost`); `costFactor(save): number = Math.max(0.9, 1 - 0.05 * costDiscountCount(save))`; `nextLevelCost(save,tier): number`; `bulkCost(save,tier,k): number`; `maxAffordableLevels(save,tier): number`; `tierAvailable(save,tier): boolean` (`tier === 0 || save.economy.levels[tier] > 0 || save.economy.levels[tier - 1] >= 25`, false outside tiers 0–5); `nextMilestone(save,tier): {level:number; remaining:number}`; `incomePerTier(save,tier): number`; `unboostedIncomePerSec(save): number`; `boostActive(save): boolean`; `effectiveIncomePerSec(save): number`; `tapGain(save): number`; `buyBusiness(save,tier,mode,now = 0): {state:SaveV1; ok:boolean; reason?:'locked'|'unaffordable'|'invalid-mode'|'invalid-tier'; levelsBought:number; cost:number; events:GameEvent[]}`; `advanceWorld(save, worldDeltaMs): {state:SaveV1; income:number}`; `consumeTapWindow(history:readonly number[], now:number, limit=10, windowMs=1000): {accepted:boolean; history:number[]}`; `applyMainTap(save, now = 0): {state:SaveV1; gain:number; events:GameEvent[]}`.
- `advanceWorld`: `delta = max(0, finite worldDeltaMs)`; if `delta === 0` return `{state: save, income: 0}`. Otherwise `boostedMs = min(delta, save.boost.remainingMs)`, `normalMs = delta - boostedMs`, `income = unboostedIncomePerSec(save) / 1000 * (2 * boostedMs + normalMs)`. Decrement `boost.remainingMs` by `boostedMs` and `boost.cooldownMs` by full `delta` (floors 0); add `income` to `coins`, `lifetimeCoinsEarned`, `cityLifetimeCoins`, and `daily.coinsEarned`; add `boostedMs` to `daily.counters.boostMs`. Pure/immutable, no events.
- `consumeTapWindow`: prune to entries `t > now - windowMs` (future timestamps from a backwards clock stay and still count); accept and append `now` iff remaining length `< limit`, otherwise reject and return the pruned history unchanged. Never returns more than `limit` entries.
- `applyMainTap`: compute `gain = tapGain(save)`, add it to `coins`/`lifetimeCoinsEarned`/`cityLifetimeCoins`/`daily.coinsEarned`, increment `economy.counters.taps` and `daily.counters.taps`, emit `tap{source:'main',gain}`, then return `withProgress(save, next, events, now)` (Cashier at 25 taps). Rate limiting stays in the store.
- Also exports `costFor(level, tier, relocationCount, costFactorValue)` and `buyCost`: `firstCost = baseCost[tier] * 2^relocationCount * 1.15^level * costFactor`; `bulk(k) = firstCost * (1.15^k - 1) / 0.15`; `max = clamp(floor(log(1 + coins*0.15/firstCost)/log(1.15)), 0, 1000)`.
- `tapGain = (1 + 0.05 * effectiveIncomePerSec) * (1 + 0.05 * (achievement 'hustle-badge' claimed ? 1 : 0))`; flat 1 is not boosted; `effectiveIncomePerSec = unboosted * (boostActive ? 2 : 1)`.

**Steps:**
- [ ] **Step 1: Write failing tests**

Cover exact table values and edge cases:
```ts
// Brightport fresh, tier 0 lvl 0
expect(nextLevelCost(fresh, 0)).toBe(10);
expect(bulkCost(fresh, 0, 10)).toBeCloseTo(10 * (1.15 ** 10 - 1) / 0.15, 10);
// maximum at exact affordability: coins = bulkCost(fresh, 0, 1000) -> 1000; coins just below next cost -> lower
// fixed ×10 disabled when coins = bulkCost - 0.01 (outside tolerance), enabled at cost
// Max disabled at 0 affordable; clamped to 1000 even with 1e30 coins
expect(tierAvailable(fresh, 1)).toBe(false);
const withTier0 = withLevels(fresh, [25, 0, 0, 0, 0, 0]);
expect(tierAvailable(withTier0, 1)).toBe(true);
expect(tierAvailable(withTier0, 2)).toBe(false);
expect(incomePerTier(withLevels(fresh, [25, 0, 0, 0, 0, 0]), 0)).toBeCloseTo(0.5 * 25 * 2, 10);
expect(incomePerTier(withLevels(fresh, [0, 0, 0, 0, 0, 0]), 0)).toBe(0);
```
Also test: relocation multiplier doubles cost (reloc 2); Baker discount factor 0.95, Mechanic stacked 0.9, floor 0.9; permanent bonus and Cashier multipliers on income; tap gain with no income, with boost active, with Hustle Badge claimed/unclaimed; buying updates `bestLevelByTier`, lifetime/daily `levelsBought`, `cityLifetimeCoins` untouched, coins debited, events `purchase`, `unlock` when first bought/unlocked, `milestone` at levels 25/50/75. `buyBusiness` with `levelsBought` events trigger `staffUnlocked` Baker at tier 1 lvl 10 via `withProgress`, and rejects invalid/locked/unaffordable without state change.
```ts
// consumeTapWindow: 10 accepted at timestamps 0..900, 11th at 999 rejected; at 1000 the t=0 entry expires and the 11th is accepted
// history never exceeds 10; rejection returns pruned history unchanged; future timestamps from a backwards clock count until they age out
// applyMainTap credits gain to coins/lifetime/cityLifetime/daily coinsEarned and both tap counters; Cashier unlocks on the 25th tap; tap gain includes boost/badge
// advanceWorld: zero/negative delta -> unchanged/0; 1s at 10/s -> 10 coins; boost active 30s of 60s at 10/s -> 10*(2*30+30)=900; boost/cooldown floors at 0;
// cooldown burns full delta; boostMsToday only counts boosted portion; daily coinsEarned tracks income
```

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/economy.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure economy**

`buyBusiness`: validate tier integer 0..5, `tierAvailable`, and mode; resolve k (`mode==='max' ? maxAffordableLevels : mode`); for fixed modes require k levels affordable (cost via `bulkCost`); for max require k>=1; compute cost, debit with `Math.max(0, coins-cost)`, add levels, update best levels and lifetime/daily `levelsBought` counters; attach events (`purchase{tier,levels,cost,sprint:false}`, `unlock` if previous level was 0 and tier becomes owned, `milestone` for each multiple of 25 crossed); call `withProgress(save, next, events, now)` and return the reconciled state/events with `ok:true`. Rejections return the original `state`, `ok:false`, reason, `levelsBought:0`, `cost:0`, and no events.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/game/__tests__/economy.test.ts`. Expected: PASS.
```bash
git add src/game/economy.ts src/game/__tests__/economy.test.ts
git commit -m "feat: implement business costs, bulk/max purchases, income and tap gain"
```

### Task 5: Cities, relocation, stay bonus, and offline earnings

**Files:**
- Create: `src/game/relocation.ts`, `src/game/offline.ts`
- Test: `src/game/__tests__/relocation.test.ts`, `offline.test.ts`

**Interfaces:**
- Consumes Task 2 constants/calendar/types, economy `unboostedIncomePerSec`, staff/perf cap, Task 3 progress.
- Produces `relocation.ts`: `roman(n:number): string` (1→I, 4→IV etc. up to repeats); `resolveCity(relocationCount): {cityIndex:number; name:string; atlasKey:CityId}` (0–5 names; 6→“Frostmere II”, 7→“Frostmere III”; atlasKey `frostmere`); `relocationTarget(save): number`; `stayBonusPct(save): number`; `nextStayThreshold(save): {coins:number; bonusPct:number} | null` (`steps = staySteps(save)`; if `steps >= 3` return null; else `{coins: relocationTarget(save) * 2 ** (steps + 1), bonusPct: 30 * (steps + 1)}`); `relocationPreview(save): {canRelocate:boolean; targetCoins:number; destination:{name:string; atlasKey:CityId}; baseRampPct:number; stayBonusPct:number; totalBonusPct:number; nextThresholdCoins:number|null; nextThresholdPct:number|null}` (next fields from `nextStayThreshold`); `relocate(save, now): {state:SaveV1; ok:boolean; reason?:'not-ready'; events:GameEvent[]}`.
- Stay rule: `steps = cityLifetimeCoins < target ? 0 : Math.min(3, Math.floor(Math.log2(cityLifetimeCoins / target)))` (clamp negative/NaN to 0), bonus `30 * steps`; base ramp `Math.min(50, 25 + 5 * relocationCount)`.
- Produces `offline.ts`: `type OfflineSettlement = {mode:'none'|'silent'|'pending'; state:SaveV1; haul?:OfflineHaul}`; `offlineCapMs(save)` already in staff; `computeOfflineHaul(save, elapsedMs, kind:'normal'|'simulated', now): OfflineHaul`; `settleOfflineOnLoad(save, now): OfflineSettlement`; `simulateOffline8h(save, now): {state:SaveV1; haul:OfflineHaul}`; `collectOfflineHaul(save, haul, now, touchLastSeen = false): {state:SaveV1; events:GameEvent[]}`.
- `OfflineHaul` fields: `{kind, computedAt, rawElapsedMs, countedMs, boostedMs, normalMs, totalCoins, capped, capMs, afterBoostMs, afterCooldownMs}`. `countedMs = min(max(0, rawElapsedMs), capMs)` using saved unboosted income and saved `boost.remainingMs` at departure for overlap; full `max(0, elapsed)` burns boost and cooldown to `max(0, value - elapsed)` even beyond cap; `capped = rawElapsedMs > capMs`; negative elapsed → 0.

**Steps:**
- [ ] **Step 1: Write failing relocation tests**

Assert city mapping through `Frostmere IV`; target `20e9 * 2^reloc`; base ramp relocations 1..7 = +25/+30/+35/+40/+45/+50/+50; stay bonus: below target=0 (explicit clamp test even 0.99×), at 1×=0, 2×=30, 4×=60, 8×=90, 16×=90; total preview; relocation at eligibility adds base+stay to existing `permanentBonusPct`, increments count, zeros coins/cityLifetime/levels, keeps bestLevelByTier, staff, RP ledger, daily, streak, Sprint, settings, achievements claims; emits relocation + progress events; relocation at every repeat works; not ready no-op.

- [ ] **Step 2: Write failing offline tests**

```ts
// 10h absence with 100 coins/s unboosted and no staff: cap 8h, total 100*28800 = 2_880_000
// Packer adds 1h, Inventor adds 2h, max 11h
// boostRemaining=30min, absence 2h, cap>=2h, rate=10/s -> 10*(2*1800 + 5400)=90_000; afterBoostMs=0
// absence 20h with Packer+Inventor -> counted 11h, afterBoostMs and afterCooldownMs both 0
// negative elapsed -> raw=0, total=0, counters unchanged; elapsed=59_999 at 10/s -> silent credit, no offlineHauls counter
// elapsed>=60s & income>0 -> pending, state unchanged (lastSeenAt unchanged), no coins until collect
// pending recompute: same save + later now gives recomputed haul from same lastSeenAt; collect once credits coins/lifetime/city/daily coins/offlineHauls/counters and sets lastSeenAt=now
// income=0 even with 8h -> none, no counter
// simulateOffline8h burns boost/cooldown immediately, returns simulated haul, does not advance lastSeenAt; collect does not advance lastSeenAt
```
`settleOfflineOnLoad` never mutates saved `lastSeenAt` in pending mode; for none/silent it sets `lastSeenAt=now` and burns boost/cooldown; silent earnings credit without incrementing offline haul counters.

- [ ] **Step 3: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/relocation.test.ts src/game/__tests__/offline.test.ts`. Expected: FAIL.

- [ ] **Step 4: Implement pure modules**

`relocate` checks `cityLifetimeCoins >= target`, computes total, clones and updates, sets `permanentBonusPct += baseRampPct + stayBonusPct`, increments relocation count, resets coins/cityLifetime/levels, and emits `relocation{toCity: destination display name from resolveCity(newCount).name, bonusPct: totalAwarded, relocationCount: newCount}` then calls `withProgress(save,next,events,now)`. `collectOfflineHaul` credits `totalCoins` to coins/lifetime/cityLifetime/daily.coinsEarned, increments `economy.counters.offlineHauls` and `daily.counters.offlineHauls` once, sets `boost.remainingMs=afterBoostMs`, `boost.cooldownMs=afterCooldownMs`; sets `meta.lastSeenAt=now` only when `touchLastSeen` is true (the store passes `true` only for normal pending collection, never for simulated hauls); emits `offlineCollected{amount: totalCoins, simulated: haul.kind==='simulated'}` and runs `withProgress` for any resulting staff/achievement events. `simulateOffline8h` already applies burn to returned state; collect must not burn again. Use `withProgress`.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- src/game/__tests__/relocation.test.ts src/game/__tests__/offline.test.ts`. Expected: PASS.
```bash
git add src/game/relocation.ts src/game/offline.ts src/game/__tests__
git commit -m "feat: add relocation progression, stay bonus and offline haul settlement"
```

### Task 6: Boost and simulated reward-ad rules

**Files:**
- Create: `src/game/ads.ts`
- Test: `src/game/__tests__/ads.test.ts`

**Interfaces:**
- Consumes: Task 2 config/constants, `adBoostDurationMs`, `appendRp`, `withProgress`.
- Produces: `adDailyCap(save): 8 | 20` (`relocationCount === 0 ? 8 : 20`); `adAvailability(save, ctx:{adActive:boolean}): {eligible:boolean; reason:null|'ad_active'|'daily_cap'|'storage_full'|'cooldown'; remainingMs?:number}`; `adUnavailableMessage(reason, remainingMs?): string`; `createAdSession(save, ticketId, now, ctx:{adActive:boolean}): {ok:boolean; session?:AdSession; availability:ReturnType<typeof adAvailability>}`; `cancelAd(session, ticketId): {cancelled:boolean; events:GameEvent[]}`; `completeAdReward(save, session, now): {state:SaveV1; events:GameEvent[]}`.
- `AdSession = {ticketId:string; boostDurationMs:number; startedAt:number}` (duration is snapshot of `adBoostDurationMs(save)` at start).
- Availability order: if `ctx.adActive` → `ad_active`; else if `ads.watchedToday >= adDailyCap(save)` → `daily_cap`; else if `boost.remainingMs + adBoostDurationMs(save) > 10_800_000` (tolerance 1e-6) → `storage_full`; else if `boost.cooldownMs > 0` → `cooldown` with `remainingMs`; else eligible. Messages: “Another simulated ad is already playing”, “Daily ad limit reached”, “Boost storage full”, ``Cooldown: ${Math.ceil(remainingMs/1000)}s``.
- `completeAdReward`: append +10 RP (`type:'ad'`, source `ad:${session.ticketId}`), add `session.boostDurationMs` to `boost.remainingMs`, set `boost.cooldownMs=20_000`, increment `ads.watchedToday` by 1, `economy.counters.adsWatched` by 1, `daily.counters.adsWatched` by 1; then `withProgress` so Performer (third lifetime ad) unlocks after the reward. No ad cooldown change on cancel; cancel returns `{cancelled: session.ticketId===ticketId, events: cancelled ? [{type:'adCancelled',ticketId}] : []}`.

**Steps:**
- [ ] **Step 1: Write failing tests**

Cover:
```ts
// fresh: 1st ad session boostDurationMs=3_600_000, eligible true
// with Performer already unlocked: 4_200_000; ad completing to unlock Performer uses 3_600_000, next ad 4_200_000
// storage: remaining=3h-60min -> without Performer eligible (exact fit), with Performer not eligible ('storage_full')
// storage: remaining=3h-70min+1ms -> with Performer storage_full; at exact fit eligible
// cooldown: 20_000 -> reason cooldown remainingMs=20_000; 20_001 -> ceil = 21s text; 0 eligible
// daily cap: day 0 -> 8 ads allowed, 9th daily_cap; relocation>=1 -> 20 allowed
// precedence: adActive beats daily_cap beats storage_full beats cooldown
// reward: state coins unchanged, boost += duration, cooldown=20_000, RP balance +10, ledger source 'ad:ticket-1', counters +1 each, ads.watchedToday +1
// third lifetime ad unlocks Performer via withProgress and emits staffUnlocked + adRewarded
// cancel: mismatch ticket returns cancelled false, cancel does not add RP/boost/cooldown/watched
```
Use `makeSave` fixture with `ads.dayKey` equal to the local date of `now`; tests inject `now = new Date(2027,0,5,12).getTime()`.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/ads.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure module**

Keep `completeAdReward` a pure transition; ticket uniqueness and single consumption are enforced by the runtime store/provider in Tasks 11 and 15. Store rolls calendar day before start and before completion.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/game/__tests__/ads.test.ts`. Expected: PASS.
```bash
git add src/game/ads.ts src/game/__tests__/ads.test.ts
git commit -m "feat: implement boost eligibility, simulated ad rewards and cooldowns"
```

### Task 7: Daily goals, calendar rollover, and streak

**Files:**
- Create: `src/game/daily.ts`
- Test: `src/game/__tests__/daily.test.ts`

**Interfaces:**
- Consumes: `calendar.ts`, `unlockedCostDiscount?` no; `economy.unboostedIncomePerSec`, `rp.appendRp`, config, RNG, types.
- Produces: `niceRound(x:number): number` (two significant digits; 0→0); `highestOwnedTierIndex(save): number`; `dailyBracket(save): number`; `rollDailyGoals(save, dayKey): {goals:DailyGoal[]; bracketAtRoll:number}`; `isCalendarFrozen(save, now): boolean`; `ensureCalendarDay(save, now): {state:SaveV1; rolled:boolean; frozen:boolean; events:GameEvent[]}`; `goalProgress(save, templateId): number`; `goalStatus(save, templateId): {goal:DailyGoal; current:number; target:number; claimable:boolean; claimed:boolean}`; `claimDailyGoal(save, templateId, now): {state:SaveV1; ok:boolean; reason?:'not-found'|'not-complete'|'already-claimed'|'frozen'; events:GameEvent[]}`; `streakStatus(save, now): {cycleDay:number; reward:number; claimedToday:boolean; blockedBackwards:boolean}`; `claimStreak(save, now): {state:SaveV1; ok:boolean; reason?:'already-claimed'|'backwards'; reward:number; events:GameEvent[]}`.
- Goal roll: `B = relocationCount + highestOwnedTierIndex` where highest index is largest tier with `bestLevelByTier[tier] > 0` (0 if none). Seed `dailySeed(save.meta.seed, dayKey)`, shuffle `DAILY_TEMPLATE_DEFS` IDs (8 templates) and take first 3, compute targets from spec table using `B`, `baseIncomePerSecAtRoll = unboostedIncomePerSec(save)`:
  - taps `40+10*min(B,10)`; buy_levels `15+5*min(B,8)`; watch_ads `1+min(2,floor(B/3))`; offline_haul `1`; earn_coins `niceRound(max(100, baseIncome * (120+30*min(B,10))))`; boost_time `(10+5*min(B,4))*60_000`; sprint_rounds `1+min(2,floor(B/3))`; sprint_win `1`.
  - RP reward = base RP by difficulty (Easy 5, Medium 8, Hard 12) + `min(B,10)`. Store `difficulty`, `baseRp`, `rp`.
- Progress mapping: taps→`daily.counters.taps`; buy_levels→`levelsBought`; watch_ads→`adsWatched`; offline_haul→`offlineHauls`; earn_coins→`coinsEarned`; boost_time→`boostMs`; sprint_rounds→`sprintRounds`; sprint_win→`sprintWins`.
- Calendar freeze: `today < max(daily.dayKey, ads.dayKey)` freezes both slices and returns no rollover/events; a strictly newer date rolls daily goals/counters/claimedTemplateIds and resets `ads.watchedToday` for `ads.dayKey` independently; stored keys never move backward; `daily.dayKey` and `ads.dayKey` otherwise advance to today. On roll, `bracketAtRoll` and goals are stored, counters zeroed, `claimedTemplateIds=[]`, event `dayRolled`.
- Streak: `cycleDay` 1..7; claim computes from `lastClaimDate`, stored `cycleDay`, today key. If already claimed today reject; if today < lastClaimDate reject `'backwards'`; if last is yesterday next = `cycleDay % 7 + 1`; if null or earlier than yesterday next=1; reward `5 * 2^(next-1)`. On success append engagement RP source `streak:${todayKey}`, set `lastClaimDate=todayKey`, `cycleDay=next`.

**Steps:**
- [ ] **Step 1: Write failing tests**

Tests use `now` local dates. Assertions:
```ts
// deterministic same seed+date; three distinct template IDs; different date differs
// all 8 templates target/RP at B=0, B=4, B=10, B=15 (verify earn_coins niceRound and boost_time ms)
// roll at boost active uses unboosted income; bracketAtRoll stored; rolls survive JSON round-trip
// each goal claimable only at current>=target; claim appends engagement RP and source daily-goal:<dayKey>:<templateId>; second claim rejected and balance unchanged
// rollover resets counters/ads count/claims and rolls new goals, emits dayRolled; frozen backwards does nothing, even on 2027-01-04 when stored 2027-01-05
// equal day does no rollover; later date resumes and rolls
// streak days 1..7 rewards 5,10,20,40,80,160,320; day 7 then next day wraps to 5; same-day double rejected; missing a day resets to day 1; clock moved earlier blocked until catch-up
// claimStreak appends source streak:<dateKey>, ledger id increments
```
Use `makeSave` with zero income for simple rolls; additional cases set tier 4 income to test `earn_coins`.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/daily.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure module**

`ensureCalendarDay` returns the same object (or normalized clone) without mutations when frozen/equal; when rolling, clone slices immutably. `claimDailyGoal` rejects when frozen. `rollDailyGoals` uses current save state before counter reset; `baseIncomePerSecAtRoll` computed with boost ignored. `niceRound`: `x===0 ? 0 : Number(x.toPrecision(2))`.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/game/__tests__/daily.test.ts`. Expected: PASS.
```bash
git add src/game/daily.ts src/game/__tests__/daily.test.ts
git commit -m "feat: add daily goal rolls, calendar freeze/rollover and streak claims"
```

### Task 8: Hustle Sprint pure engine

**Files:**
- Create: `src/game/sprint.ts`
- Test: `src/game/__tests__/sprint.test.ts`

**Interfaces:**
- Consumes: config, types, `withProgress`, `isCalendarFrozen` from daily, `resolveCity`-independent first bankroll.
- Types in `types.ts`: `SprintPhase = 'round_intro'|'playing'|'paused'|'round_clear'|'won'|'lost'`; `SprintRound {roundIndex:0|1|2; bankroll:number; coins:number; earned:number; quota:number; levels:number[]}`; `SprintRun {stage:number; roundIndex:0|1|2; round:SprintRound; completedScore:number; timeRemainingMs:number; phase:SprintPhase}`.
- Produces: `sprintQuota(roundIndex, stage): number = Math.ceil(SPRINT_BASE_QUOTAS[roundIndex] * SPRINT_ROUND_RAMP[roundIndex] * (1 + 0.06*(stage-1)))`; `createSprintRound(roundIndex, stage): SprintRound`; `startSprintRun(stage): SprintRun` (round 0, `phase:'round_intro'`, `timeRemainingMs:60_000`, `completedScore:0`); `beginSprintRound(run): SprintRun` (only `round_intro`→`playing`); `startNextSprintRound(run): SprintRun` (only `round_clear`, creates next round, `phase:'playing'`, timer 60_000); `sprintIncomePerSec(run): number` (sum `baseIncome[tier]*level*2^floor(level/25)`); `sprintNextCost(run,tier): number` (`baseCost[tier]*1.15^level`); `sprintBulkCost(run,tier,k)`; `sprintMaxAffordableLevels(run,tier)` (cap 1000); `sprintTap(run): {run:SprintRun; gain:number}` (only playing; gain `1+0.05*sprintIncomePerSec`, adds to coins and earned); `sprintBuy(run,tier,mode): {run:SprintRun; ok:boolean; reason?:'phase'|'tier'|'mode'|'unaffordable'; cost:number; levelsBought:number}` (only playing); `tickSprintTimer(run, realDeltaMs): SprintRun` (only playing, clamp delta≥0, floor at 0); `pauseSprintRun(run): SprintRun` (only playing); `resumeSprintRun(run): SprintRun` (only paused); `runScore(run): number` (`completedScore` plus current round `earned` when phase is `round_intro|playing|paused|lost`; for `round_clear` and `won` the current/final round earned is already included in `completedScore`, so it is not added twice); `expireSprintRound(save, run, now): {state:SaveV1; run:SprintRun; ok:boolean; events:GameEvent[]}`.
- `expireSprintRound` rules: only when `run.phase==='playing' && timeRemainingMs<=0`, else `ok:false` unchanged. If `round.earned < round.quota`: loss immediately. Otherwise round 0/1 → round clear; round 2 → win. In every case (clear/loss/win): increment `sprint.roundsPlayed`; if not calendar frozen increment `daily.counters.sprintRounds`; win additionally increments `stage` and `wins`, adds today’s local date key to sorted unique `winningDays`, sets `bestScore = max(bestScore, finalScore)`, and increments `daily.counters.sprintWins` when not frozen. Loss sets `bestScore = max(bestScore, finalScore)` only. For a clear, `finalScore = run.completedScore + round.earned`, store that in `completedScore`, keep `round.earned` for display, and set phase `round_clear`. For a loss, `completedScore` stays unchanged (the current round is still present), phase becomes `lost`, and `runScore` is `completedScore + round.earned`. For a win, add final round `earned` into `completedScore`, set phase `won`, and `runScore` equals that total. `newBest = finalScore > previousBestScore`. Events (all round numbers are 1-based `roundIndex + 1`): clear `sprintRoundClear{round: roundIndex + 1, score: finalScore}`, loss `sprintLose{failedRound: roundIndex + 1, score: finalScore, bestScore: nextBest}`, win `sprintWin{score: finalScore, stage: nextStage, newBest}` where `nextStage` is the post-increment stage. Run `withProgress` for Mechanic/achievement readiness. Timers use 1e-6 tolerance for quota comparison (`earned + 1e-6 >= quota`).

**Steps:**
- [ ] **Step 1: Write failing tests**

Cover:
```ts
expect(sprintQuota(0,1)).toBe(300); expect(sprintQuota(1,1)).toBe(6500); expect(sprintQuota(2,1)).toBe(1_100_000);
expect(sprintQuota(0,2)).toBe(Math.ceil(300*1*1.06));
// quote stage 10 grows additively: ceil(1_100_000*1.1*(1+0.06*9))
// new round levels all 0, coins equals bankroll [25, 25_000, 200_000_000], earned 0; starting bankroll not earned
// sprintBuy ×1/×10/×100/Max costs baseCost*1.15^level only; max caps 1000; all six tiers purchasable at level 0; no relocation/city/staff discount
// sprintIncome, tap gain 1+0.05*income, spending lowers wallet not earned/quota progress
// pause blocks tap/buy/timer; resume restores; tick only playing; negative delta ignored; timer clamps at 0
// timer 0 with earned<quota -> lost, one roundsPlayed + daily sprintRounds, bestScore only, wins/stage/winningDays unchanged, no main state mutation (compare JSON of non-sprint slices except daily.sprintRounds)
// round_clear event round is 1-based (round 1), then startNext -> roundIndex 1 with new bankroll/quota and timer 60_000
// loss event failedRound is 1-based and its score includes the failed round's earned coins; runScore(lost) does too
// no double counting: cleared round earned appears once in completedScore; won/round_clear scores equal completedScore
// clear all 3 -> won: stage+1, wins+1, winningDays unique (same-day second win no duplicate), bestScore max, roundsPlayed+3 total, Mechanic unlocks, sprint achievements ready event emitted once
// calling expire again on won/lost/round_clear is no-op ok:false with no duplicate counts
// backwards calendar: save round/win counters still update but daily.sprintRounds/sprintWins frozen; no other main-game slices change
```
Main-state immutability check compares `save.economy`, `boost`, `rp`, `staff` (except Mechanic unlock), `achievements.claimedIds` before/after.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/sprint.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure engine**

Use immutable clones per transition. `sprintBuy` checks phase `'playing'`; computes k like economy without city/discount; returns unchanged run on rejection. `tickSprintTimer` returns new run; store detects countdown milestones. `startSprintRun` sets `roundIndex` consistent with `round.roundIndex`. `startNextSprintRound` only from `round_clear`; `completedScore` is preserved and current round is replaced.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/game/__tests__/sprint.test.ts`. Expected: PASS.
```bash
git add src/game/sprint.ts src/game/__tests__/sprint.test.ts
git commit -m "feat: implement Hustle Sprint temporary economy and round state machine"
```

### Task 9: Deterministic Sprint bots and balance calibration

**Files:**
- Create: `src/game/sprintBot.ts`
- Test: `src/game/__tests__/sprintBot.test.ts`

**Interfaces:**
- Produces: `type SprintBotStrategy = 'competent'|'naive'`; `simulateSprintRun(stage:number, opts:{tapsPerSecond:1|2; strategy:SprintBotStrategy; tickMs?:100; maxSeconds?:60}): {rounds:{earned:number; quota:number; cleared:boolean}[]; clearedAll:boolean; finalScore:number}`.
- Simulation: each round starts with `startSprintRun(stage)`, `beginSprintRound`, then 60s in `tickMs=100` increments using `tickSprintTimer`; taps occur on the real schedule (2/sec → every 500ms; 1/sec → every 1000ms) beginning at that interval; each accepted tap calls `sprintTap`; after each tick and tap, bot may buy using `sprintBuy` until no desired affordable purchase or guard of 200 purchases/tick:
  - `competent`: among all tiers whose next single-level cost is affordable, pick the tier maximizing marginal income per coin `(income(level+1)-income(level))/nextCost`, tie lowest tier; buys ×1 repeatedly (no bankroll hoarding).
  - `naive`: only tier 0 is considered; once per second (on tap tick) buys one ×1 level if affordable; never buys bulk.
- Return each round’s earned/quota/cleared; if a round is not cleared, later rounds are not simulated (record failed round and stop); `clearedAll` true only when all 3 cleared.
- Calibration contract: Stage 1 competent 2 taps/s clears all 3 rounds; Stage 1 naive 1 tap/s fails at least one round; for stages 1..5 competent quota headroom `earned - quota` is strictly decreasing as stage increases for each round, and for each round at fixed taps/stage N run is harder than stage N-1 (`quota(stage) > quota(stage-1)` and slack strictly less). If any of these fail, adjust ONLY constants `SPRINT_BASE_QUOTAS` or `SPRINT_ROUND_RAMP` in `config.ts` (keep `SPRINT_STAGE_STEP=0.06`, bankrolls, 60s duration fixed) until tests pass; record before/after bot numbers and reason in `docs/superpowers/plans/2026-12-23-market-hustle-mvp.md` under “Calibration record” and in the commit message.

**Steps:**
- [ ] **Step 1: Write failing bot tests**

```ts
const competent = simulateSprintRun(1, { tapsPerSecond: 2, strategy: 'competent' });
expect(competent.clearedAll).toBe(true);
const naive = simulateSprintRun(1, { tapsPerSecond: 1, strategy: 'naive' });
expect(naive.clearedAll).toBe(false);
for (const round of [0, 1, 2]) {
  const slack = [1, 2, 3, 4, 5].map((stage) =>
    simulateSprintRun(stage, { tapsPerSecond: 2, strategy: 'competent' }).rounds[round]!,
  ).map((r) => r.earned - r.quota);
  for (let i = 1; i < slack.length; i++) expect(slack[i]!).toBeLessThan(slack[i - 1]!);
}
```
Also determinism test: same args produce deeply equal result; competent at stage 1 earns starting bankroll not counted (`earned` equals tap/buy production only; verify bot returned earned differs from wallet conceptually via engine tests); record exact numbers in test comments when first passing.

- [ ] **Step 2: Run test to confirm failure or band failure**

Run: `npm test -- src/game/__tests__/sprintBot.test.ts`. Expected: FAIL (missing module), then expose any band failure. If bands fail, tune only allowed constants, update dependent exact-quota tests in Tasks 8/9, and write “Calibration record” with old/new constants and per-round bot earned/quota numbers.

- [ ] **Step 3: Implement deterministic bot and tune if required**

Use only pure sprint functions; no random/time calls. Keep loops bounded; when round phase is not playing break.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/game/__tests__/sprint.test.ts src/game/__tests__/sprintBot.test.ts`. Expected: PASS.
```bash
git add src/game/sprintBot.ts src/game/config.ts src/game/__tests__/sprint*.test.ts docs/superpowers/plans/2026-12-23-market-hustle-mvp.md
git commit -m "test: calibrate Hustle Sprint with deterministic competent and naive bots"
```

### Task 10: Save creation, normalization, serialization, and storage recovery

**Files:**
- Create: `src/game/save.ts`, `src/store/saveStorage.ts`
- Test: `src/game/__tests__/save.test.ts`, `src/store/__tests__/saveStorage.test.ts`

**Interfaces:**
- Consumes: Task 2 constants/calendar/config, daily `rollDailyGoals`, `reconcileStaffUnlocks`, types.
- Produces `save.ts`: `SAVE_VERSION=1`, `SAVE_KEY='market-hustle:save:v1'`, `CORRUPT_BACKUP_KEY='market-hustle:save:corrupt'`, `DEFAULT_REDUCED_MOTION=false`; `createFreshSave(now:number, opts:{seed:number; settings?:Partial<{sfx:boolean; music:boolean; reduceMotion:boolean}>}): SaveV1`; `parseSave(raw:string, now:number): {ok:true; save:SaveV1; repaired:boolean} | {ok:false; reason:'invalid-json'|'unsupported-or-unusable'}`; `normalizeSave(raw:unknown, now:number): SaveV1 | null`; `serializeSave(save:SaveV1): string`; `newGameSave(previousSettings:{sfx:boolean; music:boolean; reduceMotion:boolean}, now:number, newSeed:number): SaveV1`.
- Fresh save exact: version 1; `meta {seed, createdAt:now, lastSeenAt:now, lastSavedAt:now}`; onboarding `{completed:false, tipsSeen:[]}`; settings defaults sfx/music true, reduceMotion from opts.settings (default false); economy coins 0, levels `[0,0,0,0,0,0]`, relocationCount 0, cityLifetimeCoins 0, permanentBonusPct 0, lifetimeCoinsEarned 0, counters all 0, bestLevelByTier zeros; boost 0/0; ads dayKey today watched 0; rp nextEntryId 1 entries []; daily dayKey today, bracketAtRoll/goals rolled, counters zeros, claimedTemplateIds []; streak null/1; sprint stage 1/wins 0/roundsPlayed 0/bestScore 0/winningDays []; staff unlocked/claimedSetIds []; achievements claimedIds []. `newGameSave` equals fresh with preserved settings and new seed, `nextEntryId=1`.
- `normalizeSave` requires object with numeric `version===1`; otherwise null. For version 1 missing/partial slices, fill defaults and clamp: finite nonnegative numbers (coins/counters/lifetime/etc), six-element nonnegative integer level arrays, integer relocationCount≥0, counters integers≥0, boost remaining 0..3h and cooldown 0..20s, ads watched 0..20, valid dayKeys (invalid→today), `rp.entries` filtered to valid `{id positive int, at finite≥0, type valid, amount positive int, source nonempty}` with duplicate IDs removed, `nextEntryId=max(valid input, next after max id, 1)`, RP balance remains sum; daily state is trusted only if `daily.dayKey` is valid, `daily.bracketAtRoll` is a nonnegative integer, `daily.goals` has exactly 3 entries with distinct known `templateId`s, valid `Difficulty`, and positive integer `target`, `baseRp`, and `rp`; otherwise reroll that day's goals with `rollDailyGoals` and replace `bracketAtRoll`; `claimedTemplateIds` filtered to today’s goal templates; streak cycleDay clamped 1..7 and date valid/null; sprint stage int≥1, counts≥0, bestScore finite≥0, winningDays unique valid sorted keys; staff/achievement IDs filtered to known and deduped; `bestLevelByTier[tier] = max(normalizedSavedBest, levels[tier])`; settings booleans fallback defaults; `onboarding.tipsSeen` deduped known tip strings (`tap-hint`, `unlock-hint`, `boost-hint`, `relocation-ready`); timestamps finite nonnegative fallback now; seed finite unsigned 32-bit fallback 1. No throw on unknown fields; unknown keys dropped.
- `SaveStorage` interface in `saveStorage.ts`: `load(now:number, makeFresh:()=>SaveV1): {save:SaveV1; notice:'corrupt-reset'|'storage-unavailable'|null}`; `save(save:SaveV1): boolean`. `LocalSaveStorage` constructor `(storage?: Pick<Storage,'getItem'|'setItem'>, key=SAVE_KEY, backupKey=CORRUPT_BACKUP_KEY)`. When `storage` is omitted, resolve `window.localStorage` lazily inside each operation inside `try/catch`; the constructor itself must never read `window.localStorage` (its getter can throw `SecurityError`). Load: resolving storage or `getItem` throws → `makeFresh()`, notice `'storage-unavailable'`; missing → fresh notice null; parse ok → save; parse fail → best-effort `setItem(backupKey, raw)` (ignore backup failure), fresh, notice `'corrupt-reset'`; save catches storage-resolution/`setItem` errors (quota/security), returns false.

**Steps:**
- [ ] **Step 1: Write failing save tests**

Cover:
```ts
const fresh = createFreshSave(new Date(2027,0,5,12).getTime(), { seed: 123, settings: { reduceMotion: true } });
expect(parseSave(serializeSave(fresh), now)).toMatchObject({ ok: true, repaired: false, save: fresh }); // deep equal
expect(parseSave('{not json', now)).toEqual({ ok: false, reason: 'invalid-json' });
expect(parseSave(JSON.stringify({ version: 2 }), now)).toEqual({ ok: false, reason: 'unsupported-or-unusable' });
expect(parseSave('null', now).ok).toBe(false);
// version 1 with garbage slices: negative coins/levels, NaN/Infinity, wrong array lengths, unknown staff/achievements, duplicate ledger IDs, invalid ledger entries, unknown goal templates
// invalid daily goals (wrong length, duplicate template, bad difficulty, non-positive/non-integer target/baseRp/rp, negative/non-integer bracketAtRoll) are rerolled for the normalized dayKey
// cycleDay 99, winningDays duplicates/unsorted, backward dayKey preserved not replaced
// valid version 1 with unknown extra keys: dropped, no throw, bestLevelByTier >= levels, nextEntryId > max id
// newGameSave(preserved, now2, 999): settings equal, all progress zero, seed 999, nextEntryId 1, goals rolled for now2
```
Storage tests with fake `Storage`:
- missing → fresh, notice null
- valid save string → loaded normalized
- corrupt JSON → `market-hustle:save:corrupt` equals raw, fresh save, notice `'corrupt-reset'`
- backup `setItem` throws → still fresh with notice, no throw
- injected `getItem` throws SecurityError → fresh, notice `'storage-unavailable'`; injected `save` throws → false
- jsdom `window.localStorage` getter redefined to throw SecurityError: `new LocalSaveStorage()` does not throw in its constructor, `load` returns fresh + `'storage-unavailable'`, `save` returns false
- `save` succeeds true; `setItem` throws quota → false; later success true (store retry tested Task 15).

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/game/__tests__/save.test.ts src/store/__tests__/saveStorage.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement pure save helpers and adapter**

Implement `normalizeSave` as a total function using local `isRecord`, `finiteNonNeg`, `intInRange` helpers; never mutate input. Validate stored daily goals/bracket before accepting them; when invalid, call `rollDailyGoals` with the normalized dayKey. Fresh save calls `rollDailyGoals` after setting `meta.seed` and `relocationCount=0`, using dayKey today. Do not auto-unlock staff inside normalize; store reconciles with events (Task 15). Implement `LocalSaveStorage` with a private `resolve()` helper used by both `load` and `save`; only call `window.localStorage` inside that try/catch, never in a default parameter or constructor body.

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/game/__tests__/save.test.ts src/store/__tests__/saveStorage.test.ts`. Expected: PASS.
```bash
git add src/game/save.ts src/store/saveStorage.ts src/game/__tests__/save.test.ts src/store/__tests__/saveStorage.test.ts
git commit -m "feat: add resilient save creation, normalization and localStorage recovery"
```

### Task 11: Simulated reward-ad provider behind the seam

**Files:**
- Create: `src/ads/RewardAdProvider.ts`, `src/ads/SimulatedAdProvider.ts`
- Test: `src/ads/__tests__/SimulatedAdProvider.test.ts`

**Interfaces:**
- `RewardAdProvider.ts`: `export type AdOutcome = 'completed' | 'cancelled'`; `export interface AdRequest { ticketId:string; overlayDurationMs:number }`; `export interface RewardAdProvider { playAd(request: AdRequest): Promise<AdOutcome> }`; `export interface AdOverlaySnapshot { visible:boolean; ticketId:string|null; durationMs:number; endsAt:number }`; `export interface AdPresentingProvider extends RewardAdProvider { subscribe(listener:()=>void):()=>void; getOverlaySnapshot(): AdOverlaySnapshot; cancel(): void }`. Document that providers never mutate game state and resolve exactly once; an Adsgram adapter only needs `playAd`.
- `SimulatedAdProvider.ts`: `export class SimulatedAdProvider implements AdPresentingProvider` constructor `(deps?:{now?:()=>number; setTimer?:(fn:()=>void, ms:number)=>unknown; clearTimer?:(handle:unknown)=>void})`; public `playAd`, `cancel`, `subscribe`, `getOverlaySnapshot`. Constants: overlay countdown uses `request.overlayDurationMs` (store passes `AD_COUNTDOWN_MS=5000`), mockable timers default `setTimeout/clearTimeout`.
- Behavior: `playAd` sets overlay `{visible:true, ticketId, durationMs, endsAt: now()+durationMs}`, notifies, creates one timer, returns a Promise resolved on timer (`'completed'`) or `cancel()` (`'cancelled'`), whichever occurs first; `finish(outcome)` guarded by `settled` boolean so timer firing after cancel or cancel twice is a no-op; after settle clears timer, sets overlay `{visible:false, ticketId:null, durationMs:0, endsAt:0}`, notifies, resolves once. Calling `playAd` while active throws `Error('Ad already active')`; after settle can be called again with a new ticket.

**Steps:**
- [ ] **Step 1: Write failing provider tests**

Vitest fake timers: create provider with injectable clock starting at 1000; assert `playAd({ticketId:'t1', overlayDurationMs:5000})` makes overlay visible with endsAt=6000; `advanceTimersByTime(4999)` promise pending, overlay still visible; `advanceTimersByTime(1)` resolves `'completed'`, overlay hidden, notify count 2; calling `cancel()` and timer again leaves one resolution. Cancel test: call cancel at 2.5s → resolves `'cancelled'`, advancing 5s causes no second resolution/notification. Duplicate-callback test: capture timer callback, call after settle → no change. New play after settle gets new ticket/endsAt. Overlay getter returns stable object until change.

- [ ] **Step 2: Run test to confirm failure**

Run: `npm test -- src/ads/__tests__/SimulatedAdProvider.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement provider and contract**

No React/store imports. Keep overlay snapshot object replaced on changes. Guard `finish` with `if (settled) return`.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/ads/__tests__/SimulatedAdProvider.test.ts`. Expected: PASS.
```bash
git add src/ads/RewardAdProvider.ts src/ads/SimulatedAdProvider.ts src/ads/__tests__
git commit -m "feat: add single-resolution simulated reward-ad provider"
```

### Task 12: Art atlas loading, customer simulation, canvas drawing, and pixel text

**Files:**
- Create: `src/art/atlas.ts`, `src/art/customerSim.ts`, `src/art/cityStage.ts`, `src/ui/PixelText.tsx`, `src/ui/Icon.tsx`
- Test: `src/art/__tests__/customerSim.test.ts`, `src/art/__tests__/atlas.test.ts`, `src/ui/__tests__/PixelText.test.tsx`

**Interfaces:**
- `atlas.ts`: `AtlasSprite {name,x,y,w,h,frames,fps}`; `Atlas {image: CanvasImageSource|HTMLImageElement; sprites: Record<string,AtlasSprite>; json: {image:string; size:[number,number]; sprites:AtlasSprite[]}}`; `loadAtlas(name:string): Promise<Atlas>` fetching `/art/${name}.json`, loading `/art/${image}`, caching per name and sharing in-flight promises; rejects on non-ok/bad image. `loadCustomersMeta(): Promise<CustomersMeta>` fetch `/art/customers.json`. Types match metadata: `fps`, `phases_in_frames`, `crowd_by_level` keys `'1-24'|'25-49'|'50+'`, `stagger_frames`, `floor_y`, `slots_x.person/van`, `businesses[id]{type:'person'|'van'; looks:string[]; item:string}`.
- `customerSim.ts` pure: `type CustomerPhase='walk_in'|'order'|'receive'|'pay'|'walk_out'`; `CustomerView {slot:number; kind:'person'|'van'; look:string; item:string; phase:CustomerPhase; frame:number; x:number; y:number; visible:boolean; bubble:'item'|'coin'|null}`; `CustomerSim {meta:CustomersMeta; businessId:string; crowd:number; elapsedMs:number; reduceMotion:boolean}`; `createCustomerSim(meta, opts:{businessId:string; heroLevel:number; reduceMotion?:boolean}): CustomerSim`; `advanceCustomerSim(sim, deltaMs): {sim:CustomerSim; payCount:number}`; `customerViews(sim): CustomerView[]`; `customerSpriteName(view): string`; `crowdForLevel(meta, level): 1|2|3` (`<25`→1, `<50`→2, else 3; level 0→1); `frameCount(meta, phase): number`.
- Phase timing: total = sum phase frames (46 at 10fps); cycle = total + `stagger_frames` (61); each slot `slot` has local = `(floor(elapsedMs*fps/1000) - slot*stagger_frames) mod cycle` in `[0,cycle)`; visible when local < total; derive phase/frame across `walk_in, order, receive, pay, walk_out`; payCount counts slots whose phase crosses from before-`pay` to `pay` during that advance (once per wave). Walk sprites use frame `floor(localSeconds*5) % 2` for `cust_<look>_walk` (van uses `cust_van`), stand phases use frame 0 of `cust_<look>_stand`; bubble is `'item'` during `order`/`receive`, `'coin'` during `pay`, else null. Under `reduceMotion`, views keep `x=slotX`, `y=floor_y`, same phase/frame for bubbles but drawing uses standing/static pose (no walk/float movement); payCount still increments. `reduceMotion` also disables hero flash, city wipe/banner animation, and particle effects: `drawCityStage` ignores `flash` and `particles`, draws the hero idle frame 0, and CityStageView spawns no particles. `y=floor_y`. Business meta missing → fall back to first business.
- `cityStage.ts`: pure-ish canvas helpers `BACKGROUND_LAYERS=['bg_sky','bg_skyline','bg_midground','bg_ground'] as const`; `heroTierFromLevels(levels:number[]): {tier:number; owned:boolean; level:number}` (highest index with level>0, else tier 0 locked); `drawSprite(ctx, atlas, name, x, y, opts?:{frame?:number})` draws exact source rect, integer coords, `imageSmoothingEnabled=false`; `heroSpriteNames(city, tier, owned): {idle:string; flash:string; locked:string}` using `CITY_DEFS[cityIndex].businessIds[tier]`; `drawCityStage(ctx, input:{common:Atlas; city:Atlas; cityIndex:number; heroTier:number; heroOwned:boolean; flash:boolean; sim:CustomerSim; banner?:{text:string; alpha:number}; particles?:{x:number;y:number;age:number}[]}): void`. Draw logical 180×208: background layers at (0,0) cropped naturally, hero at (58,134) using `businessId_locked` when unowned or `_flash`/`_idle` when owned (`_idle` 2 frames at 2fps using sim.elapsedMs), then customer views back-to-front; bubble uses `cust_bubble` at (view.x-1, view.y-26) then item icon `item_<item>` or `coin` at offset (3,3); no text labels inside canvas. Reduce Moving customers: static stand/van sprite (frame 0) positioned at slot even during walk phases; bubbles still appear. `drawSprite` and draw order are tested with a recording fake 2D context (no jsdom canvas needed).
- `PixelText.tsx`: `<PixelText text size={number} color?="ink"|"gold"|"cream"|"teal"|"brick" label?:string className?>`; loads common atlas via `loadAtlas('common')`, renders `<canvas role="img" aria-label={label ?? text}>` with backing size `text.length*6*size` × `8*size` (5×7 glyph + 1px gap, height 8) drawing `font_<CHAR>` from common atlas with tint (offscreen canvas or source-atop fill) via `drawPixelText`; uppercases and supports A–Z, 0–9 and `.,!?-:'+`, unknown chars as space; while loading/error renders `<span role="img" aria-label={label ?? text} className=...>{text}</span>` so content is always accessible. Never uses network fonts.
- `Icon.tsx`: `AtlasIcon({name, fallback, label?, size?})` renders 16×16/atlas icon when common atlas available and CSS-pixelated, otherwise inline SVG fallback with `aria-hidden`; icon-only buttons must pass `label`.

**Steps:**
- [ ] **Step 1: Write failing tests**

`customerSim.test.ts`: use a small meta fixture copied from `public/art/customers.json` shape (fps 10, phases 12/10/4/8/12, stagger 15, floor_y 201, customer phase frame counts); assert crowd 1/2/3 at levels 0,24,25,49,50,100; at elapsed 0 only slot 0 visible in `walk_in` frame 0, at 1000ms frame around order start etc.; run 20s in 100ms steps and count phase transitions into pay equals one per slot wave; business `grain_depot` uses van slot and `cust_van`; reduceMotion keeps x at slot and y 201 while bubble still appears during order/pay; elapsed negative delta does not rewind; `payCount` increments exactly once at each wave’s pay start.
`atlas.test.ts` with mocked fetch/Image loader: loads once/caches/in-flight dedupes, rejects non-ok; sprite lookup; hero tier picks highest owned or locked tier 0 level 0.
`cityStage` recording-context test: draw calls order names starts `bg_sky,bg_skyline,bg_midground,bg_ground,<hero>_locked/…` then customer sprites; hero coordinates 58,134; sprite frame source x uses `sprite.x + frame*w`; reduceMotion skips walk sprite name during walk-in. `PixelText.test.tsx`: renders accessible label, uppercases glyph calls, falls back to real text on atlas load rejection.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/art src/ui/__tests__/PixelText.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement modules**

Implement atlas loading with `fetch`, `new Image()`, `img.decode()` fallback `onload`. `drawSprite` must skip frames beyond declared count; canvas context setup in `CityStageView` later sets transform integer scale. `PixelText` supports `aria-label` for every visible canvas and decorative icon fallback.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/art src/ui/__tests__/PixelText.test.tsx`. Expected: PASS.
```bash
git add src/art src/ui/PixelText.tsx src/ui/Icon.tsx src/ui/__tests__
git commit -m "feat: add atlas loader, deterministic customer sim, stage drawing and pixel text"
```

### Task 13: Produce original music with music-skill and document provenance

**Files:**
- Create (source/edit): `music/README.md`, `music/main/` project files (`compose.py`, `song.json`, notes `brief.md`, `revisions.md`, `decisions.md`, final `loop.json`/report references, layer metadata), `music/sprint/` project files
- Create (final assets): `public/audio/music/base.ogg`, `groove.ogg`, `lift.ogg`, `sprint.ogg`
- Modify: `docs/superpowers/plans/2026-12-23-market-hustle-mvp.md` (Calibration/audio record section if needed)

**Interfaces:**
- Consumes: external `owoevan-dev/music-skill` MIT tooling (documented SKILL version 0.17.0 or the exact commit/tag used). Do not add Python/FluidSynth dependencies to `package.json`, app runtime, or CI.
- Produces: four decodeable Ogg Vorbis loops with exact project mapping: main layers rendered by music-skill as `layers/base.ogg`, `layers/groove.ogg`, `layers/lift.ogg` from ONE main-theme project, copied unchanged to `public/audio/music/{base,groove,lift}.ogg`; Sprint tune `loop.ogg` copied unchanged to `public/audio/music/sprint.ogg`; all sample-aligned layers for main share identical duration/loop points. `music/README.md` records skill source + commit/tag, setup/render commands, bank/preset licenses, creative brief, loop/loudness check results, final asset mapping, and confirms only skill output was used (no external recordings/music).

**Steps:**
- [ ] **Step 1: Install music-skill outside the repository**

Choose a short temp/tooling root such as `C:\Users\hp\AppData\Local\Temp\music-skill-tool` (path under 120 chars for FluidSynth). Obtain the repo at a pinned commit (download archive or `git clone https://github.com/owoevan-dev/music-skill` then record `git rev-parse HEAD`), install its skill contents per its README. Create a venv, install `skills/music-production/requirements.txt`, run `bootstrap.py` with a runtime/config under that tooling root. Verify `studio.py doctor --config <config>` passes. Install no optional soundbanks unless the chosen warm groove/Sprint arrangement needs them; if using Surge XT, ensure bootstrap installed it; otherwise use built-in GM/synth engines. Do not write tooling/cache into the repo.

- [ ] **Step 2: Compose and render the main city theme**

Follow the music-skill workflow (brief → words → form/theme → project → performance → treatment → review rounds → full render) for a 90–120s seamless loop: warm market groove, inviting, hand-played feel, mid-tempo (about 100–112 BPM), a memorable lead/hook, light syncopated groove, supportive bass/percussion; no sad/ominous mood. The project must define `loop.start_bar: 0` from bar 1 with no fade-in and `loop.layers` with exactly layer IDs `base`, `groove`, `lift`, every track assigned to one layer (bus chain `"chain":"bus"`); `base` must sound complete alone (foundation/bass/harmony/percussion), `groove` adds rhythmic motion, `lift` adds brightness/lead energy and works on top of both. Use the skill’s own composition/render scripts (project files under `music/main/`). Run its `review`, `round` (at least one revision round addressing questions or decisions), and `render` into `music/main/final` until technical checks pass and the render writes `loop.json` and `layers/{base,groove,lift}.ogg`. Confirm the three layer Oggs exist, have identical duration/loop sample count, and each non-empty.

- [ ] **Step 3: Compose and render the Sprint tune**

In `music/sprint/`, compose a dedicated 45–60s uptempo loop in the SAME key/harmonic family as the main theme, faster (about 130–140 BPM), driving percussion/rhythmic lead for a timed challenge, still warm/optimistic not aggressive. Record the shared key and tempo plan in `music/README.md` and brief notes. Use the same music-skill workflow through full render; project has `loop.start_bar: 0`; render `loop.ogg` and checks. Copy `music/main/final/layers/base.ogg` → `public/audio/music/base.ogg`, `groove.ogg` → `groove.ogg`, `lift.ogg` → `lift.ogg`, and `music/sprint/final/loop.ogg` → `public/audio/music/sprint.ogg` (byte-identical copies; verify hashes).

- [ ] **Step 4: Document and verify assets**

Write `music/README.md` with: tool commit, skill license MIT and any bank licenses/credits, exact commands used, brief/words summary, key/tempo/length/layer mapping, loop seam/loudness check outputs, note that playback requires the web music-bus limiter/headroom because layers sum before the master limiter. Run a quick decode check with FFprobe/FFmpeg if available (all four `.ogg` Vorbis decode, nonzero duration) and record commands/results. Check `git status` ensures no runtime caches/large tooling; commit only source + Oggs.

- [ ] **Step 5: Commit**

```bash
git add music public/audio/music docs/superpowers/plans/2026-12-23-market-hustle-mvp.md
git commit -m "feat: compose and render original layered city and Sprint music"
```
Note: if `music-skill` rendering is blocked by environment/network, stop and report the blocker; do not substitute generated/placeholder/external audio.

**Audio record (2026-12-23):** rendered with `music-skill` v0.17.0 at commit `a1ac2f3688aad82f15b09450b843ba782cbcf656` (MIT), tooling outside the repo at `C:\Users\hp\AppData\Local\Temp\music-skill-tool` (FluidSynth 2.6.3, FFmpeg 9.0.2, MS Basic bank MIT; no Surge XT). Main theme: C major, 104 BPM, 48 bars, 110.769 s, layers `base`/`groove`/`lift` from one project, master -14.0 LUFS / -1.1 dBTP; Sprint: C major, 132 BPM, 32 bars, 58.182 s, master -14.0 LUFS / -1.41 dBTP. Both final renders `TECHNICAL_PASS_AUDITION_PENDING`, every check passed; all four committed Oggs decode and carry loop tags. Sources, commands, hashes and checks: `music/README.md`.

### Task 14: WebAudio music engine and synthesized SFX

**Files:**
- Create: `src/audio/musicManifest.ts`, `src/audio/music.ts`, `src/audio/sfx.ts`
- Test: `src/audio/__tests__/musicTargets.test.ts`, `src/audio/__tests__/sfx.test.ts`

**Interfaces:**
- `musicManifest.ts`: `MUSIC_TRACKS = {base:'/audio/music/base.ogg', groove:'/audio/music/groove.ogg', lift:'/audio/music/lift.ogg', sprint:'/audio/music/sprint.ogg'} as const`; `export type MusicTrack = keyof typeof MUSIC_TRACKS`; `MAIN_LAYERS=['base','groove','lift'] as const`; `MAIN_FADE_S=0.8`, `SPRINT_FADE_S=0.6`; `musicLayerTargets(save:SaveV1, sprintActive:boolean, musicEnabled:boolean, visible:boolean): {base:number; groove:number; lift:number; sprint:number}`. If `!musicEnabled || !visible` all 0. If `sprintActive`: `{base:0,groove:0,lift:0,sprint:1}`. Else `sprint:0, base:1`, `boostOrReady = boostActive(save) || relocationPreview(save).canRelocate`, `groove = save.economy.relocationCount >= 1 || boostOrReady ? 1 : 0`, `lift = boostOrReady ? 1 : 0`.
- `music.ts`: `export class MusicEngine` constructor `(deps?:{createContext?:()=>AudioContext; fetch?:typeof fetch; decode?: (ctx:AudioContext, data:ArrayBuffer)=>Promise<AudioBuffer>})`. Public `async unlock(): Promise<void>` (create/resume context once, load/decode all four tracks once; all load/decode/fetch failures caught/logged via `console.warn` only and keep engine silent/non-blocking); `update(save, sprintActive, musicEnabled, visible): void`; `dispose(): void`. Audio graph: each decoded layer → per-layer GainNode (0..1) → music-bus headroom gain (0.6) → DynamicsCompressorNode configured as limiter (threshold -8, knee 6, ratio 16, attack 0.003, release 0.25) → master GainNode (0/1) → destination. Sources: main three `AudioBufferSourceNode`s created once after decode, loop=true, sample-aligned by starting all at `ctx.currentTime + 0.05` (same start time); never stopped while engine alive. Gains target 0/1 with `linearRampToValueAtTime` using 0.8s time constant (`setTargetAtTime` or scheduled linear ramp from current value to target over MAIN_FADE_S) only when target changes. Sprint source: created when sprintActive first true and update enabled/visible; starts at `ctx.currentTime`, loop=true, its gain ramps 0→1 over 0.6s; when sprintActive false, its gain ramps 1→0 over 0.6s and source stops after fade; recreate on next Sprint. While Sprint active, main layers ramp to 0 but sources keep looping silently. Master music toggle: when disabled, ramp master gain to 0 and do not start new Sprint sources; when enabled and the context is unlocked, ramp master gain to 1. Visibility: while hidden (`visible=false`) suspend the context (`void ctx.suspend()`); when visible again and `musicEnabled` is true resume it (`void ctx.resume()`), leaving the context suspended while music is disabled. Before the first gesture (`unlock()` not called), `update` only stores the desired state and creates no AudioContext. If `musicEnabled` is false at unlock, decoding may load buffers, but no sources start until playback is enabled after a gesture; if never enabled, no sound. `dispose()` stops/disconnects sources and nodes and closes the context (idempotent, never throws).
- `sfx.ts`: `export type SfxId = 'tap'|'purchase'|'denied'|'unlock'|'milestone'|'adStart'|'adReward'|'rpClaim'|'staffUnlock'|'relocation'|'countdown'|'roundClear'|'win'|'lose'`; `sfxForEvent(event:GameEvent): SfxId | null` mapping: tap→tap, purchase→purchase, denied→denied, unlock→unlock, milestone→milestone, adStarted→adStart, adRewarded→adReward, rpClaimed/staffSetClaimed/achievementClaimed→rpClaim, staffUnlocked→staffUnlock, relocation→relocation, sprintCountdown→countdown, sprintRoundClear→roundClear, sprintWin→win, sprintLose→lose; all others null. `export class SfxEngine { constructor(deps?:{createContext?:()=>AudioContext}); async unlock(): Promise<void>; setEnabled(enabled:boolean): void; play(id:SfxId): void; dispose(): void }`. Synthesized only with oscillators/gain envelopes/noise buffer: tap short pluck/blip (alternate base pitch per call, two-note pattern alternating), purchase ascending two-note, denied soft low thud, unlock three-note chime, milestone sparkle arpeggio, adStart short upward sweep, adReward bright chime, rpClaim/achievement two-note coin/chime, staffUnlock warm chord pluck, relocation fanfare, countdown short tick, roundClear bright arpeggio, win longer fanfare, lose descending motif. `play` no-ops if disabled/context not unlocked; never throws if WebAudio node creation fails (catch); respects SFX toggle immediately; no audio files.

**Steps:**
- [ ] **Step 1: Write failing pure tests**

`musicTargets.test.ts`: fresh save + enabled/visible → `{base:1,groove:0,lift:0,sprint:0}`; boost active → groove 1 lift 1; relocation-ready (fixture with `cityLifetimeCoins >= target`, boost 0) → groove 1 lift 1; relocationCount 1 non-ready → groove 1 lift 0; relocationCount 2 non-ready → groove 1 lift 0; Sprint active → main 0/sprint 1 even with boost/ready; disabled or hidden → all 0. `sfx.test.ts`: exact mapping for every event type, unmapped returns null; maybe mock AudioContext for `unlock` no-throw. MusicEngine integration test with a small fake AudioContext/gain/compressor graph: after unlock and update with enabled, main sources start same time, loop true; update with Sprint creates sprint source and sets layer gain targets (assert ramp calls toward 0/1); exit Sprint ramps main back and stops sprint after 0.6s; hidden calls suspend; visible calls resume; load failure resolves unlock without throwing and update no-throw. Keep fake minimal but explicit.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/audio`. Expected: FAIL.

- [ ] **Step 3: Implement manifest, targets, engines**

Make all WebAudio node calls defensive inside try/catch for asset/runtime failures. Use `audioCtx.currentTime` and `setValueAtTime` before ramps. `update` is idempotent (skip if target state unchanged). Do not import store or React.

- [ ] **Step 4: Verify and commit**

Run: `npm test -- src/audio`. Expected: PASS.
```bash
git add src/audio src/audio/__tests__
git commit -m "feat: add layered WebAudio music engine and synthesized SFX"
```

### Task 15: Game store foundation, time/autosave, main actions, and meta claims

**Files:**
- Create: `src/store/gameStore.ts`, `src/store/useGame.ts`
- Test: `src/store/__tests__/gameStore.test.ts`, `src/store/__tests__/useGame.test.tsx`

**Interfaces:**
- `types.ts` additions: `SimSpeed = 1|10|100`; `TabId = 'upgrades'|'daily'|'sprint'|'crew'|'more'`; `CrewSegment='staff'|'achievements'`; `ModalState = {kind:'onboarding'; replay:boolean} | {kind:'relocation'} | {kind:'new-game'} | {kind:'offline'; haul:OfflineHaul} | {kind:'pause'} | null`; `Toast = {id:number; message:string; tone:'info'|'success'|'warn'}`; `RuntimeState {simSpeed; tab; crewSegment; modal; sprint:SprintRun|null; adSession:AdSession|null; pendingOffline:OfflineHaul|null; toasts:Toast[]; storageBanner:'corrupt-reset'|'storage-unavailable'|null; visible:boolean}`; `GameSnapshot {save:SaveV1; runtime:RuntimeState}`.
- `gameStore.ts` exports `type GameStoreDeps = {storage?:SaveStorage; adProvider?:RewardAdProvider; now?:()=>number; makeSeed?:()=>number; prefersReducedMotion?:()=>boolean; tickIntervalMs?:number; autosaveMs?:number; toastTtlMs?:number}` and `createGameStore(deps?:GameStoreDeps): GameStore`.
- `GameStore` public surface (all `now` params default `deps.now()`, return void unless noted): `getSnapshot(): GameSnapshot`; `subscribe(listener:()=>void):()=>void`; `subscribeEvents(listener:(e:GameEvent)=>void):()=>void`; `start(): void`; `stop(): void`; `dispose(): void`; `tick(now?:number): void`; `handleVisibilityChange(visible:boolean, now?:number): void`; `flushSave(now?:number): boolean`; `tapMain(now?:number, source?:'button'|'stage'|'keyboard'): void`; `buy(tier:number, mode:BuyMode, now?:number): void`; `openRelocation(now?:number): void`; `confirmRelocation(now?:number): void`; `openNewGame(now?:number): void`; `confirmNewGame(now?:number): void`; `simulateEightHours(now?:number): void`; `collectOffline(now?:number): void`; `claimGoal(templateId:DailyTemplateId, now?:number): void`; `claimStreak(now?:number): void`; `claimStaffSet(setId:StaffSetId, now?:number): void`; `claimAchievement(id:AchievementId, now?:number): void`; `setTab(tab:TabId): void`; `setCrewSegment(segment:CrewSegment): void`; `setSimSpeed(speed:SimSpeed): void`; `updateSettings(patch:Partial<{sfx:boolean; music:boolean; reduceMotion:boolean}>, now?:number): void`; `markTipSeen(tip:string, now?:number): void`; `completeOnboarding(replay:boolean, now?:number): void`; `replayOnboarding(): void`; `cancelModal(now?:number): void`; `dismissToast(id:number): void`; `handleEscape(now?:number): void`; `getBackDecision(): {visible:boolean; action:'cancel-ad'|'resume-pause'|'dismiss-modal'|'pause'|'return-upgrades'|null}`. Tasks 16 adds Sprint/ad action methods to this same class.
- Constructor/load: initialize `runtime` first with all defaults (`simSpeed:1`, `tab:'upgrades'`, `crewSegment:'staff'`, `modal:null`, `sprint:null`, `adSession:null`, `pendingOffline:null`, `toasts:[]`, `storageBanner:null`, `visible:true`) and `lastTick=now`, `tapWindow=[]`, `dirty=false`, before any toast is pushed. Resolve `storage = deps.storage ?? new LocalSaveStorage()` and call `storage.load(now, makeFresh)` where `makeFresh = () => createFreshSave(now, {seed: makeSeed(), settings:{reduceMotion: prefersReducedMotion()}})`. Handle the notice first: `'storage-unavailable'` sets `runtime.storageBanner='storage-unavailable'` and pushes the warn toast “Storage unavailable — progress won’t be saved this session”; `'corrupt-reset'` sets `runtime.storageBanner='corrupt-reset'` and pushes the info toast “Save was damaged — started fresh”. Then apply `ensureCalendarDay(loaded, now)` (queue a `dayRolled` toast if rolled), reconcile newly met staff via `reconcileStaffUnlocks` (queue `staffUnlocked` toasts), and call `settleOfflineOnLoad(saveAfterCalendar, now)`. If `mode==='pending'`, set `save=settled.state` (calendar/day-rolled state), `pendingOffline=settled.haul`, `modal={kind:'offline',haul}`; otherwise set `save=settled.state` (including silent credit and `lastSeenAt`/boost burn). If still no modal and `!save.onboarding.completed`, set `modal={kind:'onboarding',replay:false}`. Track whether the serialized save changed during load (`serializeSave(loaded) !== serializeSave(save)`); when changed and `pendingOffline === null`, call `persist(now)` synchronously before returning so silent sub-60s credits and `lastSeenAt`/boost burn are immediately stored and cannot double-credit on reload. When pending, perform no write (and `persist` skips writes while pending). Do NOT start timers in the constructor. Constructor-discovered events are queued to `toasts` directly because no subscribers exist yet.
- `start()`: sets interval `tickIntervalMs=100` calling `tick()`. `stop()` clears interval. `dispose()` calls `stop`, clears autosave/toast timers, clears listeners (ensure no notify after).
- `tick(now)`: no-op if `!runtime.visible`. Compute real delta with clock-backwards guard (if `now <= lastTick`, delta=0 and never move `lastTick` backward; else delta=now-lastTick, lastTick=now). Sync calendar via `ensureCalendarDay` (events). If `pendingOffline` is non-null: only update `lastTick` and notify, no world/timer advancement. Else run Sprint timer handling (Task 16) using **real delta**, then `advanceWorld(save, realDelta * runtime.simSpeed)` (main world continues during Sprint/ad overlay). Emit events, update state, schedule autosave if dirty, notify every tick.
- Guards: while `runtime.sprint !== null`, every non-Sprint gameplay/meta/settings action (`tapMain`, `buy`, `openRelocation`, `confirmRelocation`, `openNewGame`, `confirmNewGame`, `simulateEightHours`, `claimGoal`, `claimStreak`, `claimStaffSet`, `claimAchievement`, `updateSettings`, `markTipSeen`, `completeOnboarding`, `replayOnboarding`, `setTab`, `setCrewSegment`, `setSimSpeed`, `cancelModal`) is ignored with no state change, notify, or storage write. The single modal-resolution exception is `collectOffline` while the blocking offline modal is open (`pendingOffline !== null && modal.kind === 'offline'`): a hidden-return absence can surface that modal over an auto-paused Sprint run, and collecting only credits the main-game haul before restoring the pause modal. `handleEscape`, `getBackDecision`, `tick`, and `flushSave` also remain callable during Sprint. `tapMain`/`buy` are ignored while `runtime.adSession !== null` or `runtime.modal !== null`. `openRelocation` requires no sprint/ad/modal AND `relocationPreview(save).canRelocate`; `confirmRelocation` requires the relocation modal and `canRelocate`. `openNewGame` requires no sprint/ad/modal; `confirmNewGame` requires the new-game modal. Meta claims require no sprint/ad/modal. Settings/tips/replay are ignored while an ad is active. `cancelModal` is ignored while an ad is active. Actions first call `this.tick(now)` to sync time/calendar (unless hidden), except `confirmNewGame` which resets time state. `tapMain`: shared limiter rejects over-limit taps with no event and no coin; accepted taps call `applyMainTap`, emit returned events, and audio reacts only to accepted `tap` events. `buy`: calls `buyBusiness(save,tier,mode,now)`, emits its events, or emits `denied{reason}` on rejection. `confirmRelocation`: calls `relocate(save,now)`, mounts returned events, closes modal on success.
- Autosave/persist: every persisted state-changing action sets `dirty=true` and schedules one throttled `persist` after `autosaveMs=2000` (clear any existing autosave timer before scheduling; tests call `flushSave` or fake timers). Internal `persist(now, touchLastSeen = true)` returns boolean. While `pendingOffline !== null`, it performs no storage call and no meta mutation, does not clear `dirty`, and returns `true` so the stored departure save stays byte-identical; `flushSave(now)` also returns `true` without writing in this state. Otherwise compute `persisted = {...save, meta:{...save.meta, lastSavedAt:now, lastSeenAt: touchLastSeen ? now : save.meta.lastSeenAt}}` and call `storage.save(persisted)`. On success: set `save=persisted`, clear `dirty`, and clear `storageBanner` if non-null (push the success toast “Saving restored” only when the cleared banner was `'storage-unavailable'`). On failure: set `storageBanner='storage-unavailable'`, emit `saveFailed`, push the warn toast “Storage unavailable — progress won’t be saved this session” only when transitioning from a non-unavailable banner, keep `dirty=true`, and retry after `autosaveMs`. `flushSave(now)` cancels pending autosave work and persists immediately (or skips as above when pending), returning the result. Toasts: max 4 newest, auto-dismiss after `toastTtlMs=3500` via per-toast timers, `dismissToast` removes by id and clears its timer. Complete toast mapping: `dayRolled` → “A new day in the market — daily goals refreshed”; `unlock` → `<business> unlocked`; `milestone` → `<business> reached Lv <level> — income ×2`; `staffUnlocked` → `<staff name> joined your crew!`; `achievementReady` → `Achievement ready: <achievement name>`; `relocation{toCity,bonusPct}` → `Relocated to <toCity> (+<bonusPct>% permanent income)` (core sets `toCity` to the destination display name); `offlineCollected` → `Collected <formatCompact(amount)> coins`; `adRewarded` → `+<rp> Preview RP · <formatDuration(boostMs)> ×2 boost`; `adCancelled` → “Ad cancelled — no reward”; `rpClaimed` → `+<amount> Preview RP claimed`; `staffSetClaimed` → `<set name> bonus claimed: +<rp> Preview RP`; `achievementClaimed` → `<achievement name> claimed: +<rp> Preview RP`. `tap`, `purchase`, `adStarted`, `sprintRoundClear`, `sprintWin`, `sprintLose`, `denied`, and `saveFailed` have no generic duplicate toast (Sprint results use blocking modals; ad availability reasons are inline); save failure uses its dedicated transition toast above.
- Offline actions: `simulateEightHours` allowed only with no modal, no ad session, no Sprint run; calls `simulateOffline8h(save, now)`, sets `save` to returned state (boost/cooldown immediately burned), stores returned simulated haul in `pendingOffline` and `modal={kind:'offline',haul}`; pauses world via pending; `lastSeenAt` unchanged. `collectOffline` allowed only with `pendingOffline` and matching offline modal haul (including when the modal sits over an auto-paused Sprint run); calls `collectOfflineHaul(save, haul, now, haul.kind==='normal')` (pure function emits `offlineCollected{amount: totalCoins, simulated: haul.kind==='simulated'}` plus progress events), clears pending/modal, sets `lastTick=now`, emits returned events, schedules/clears toasts and autosave, and persists immediately with `touchLastSeen = haul.kind === 'normal'` (simulated collection preserves `lastSeenAt`). After closing, set `modal` to `{kind:'onboarding',replay:false}` if onboarding is incomplete; otherwise restore `{kind:'pause'}` if `runtime.sprint?.phase === 'paused'` (Sprint never auto-resumes); otherwise `null`. `pendingOffline` is never persisted. Normal collection sets `lastSeenAt=now`; simulated collection leaves it unchanged.
- Onboarding/settings/new game: `completeOnboarding(replay,now)` is accepted only when the onboarding modal matches `replay`; it closes the modal; when `replay===false` it sets `save.onboarding.completed=true` and schedules autosave (replay just closes without changing the save). `replayOnboarding()` allowed only with no modal/ad sets `modal={kind:'onboarding',replay:true}`. `cancelModal` closes relocation/new-game/onboarding-replay only; it ignores offline/first-run onboarding/pause. `confirmNewGame` calls `newGameSave(save.settings, now, makeSeed())`; cancels autosave and clears all toast timers, then resets runtime to `simSpeed=1`, `tab='upgrades'`, `crewSegment='staff'`, `sprint=null`, `adSession=null`, `pendingOffline=null`, `toasts=[]`, and **always** `modal={kind:'onboarding',replay:false}` (new save onboarding is incomplete), resets `tapWindow=[]`, `lastTick=now`, sets `save` to the new save, and calls `persist(now)` immediately so the old save is never written; if storage fails the banner remains and retry is scheduled. `updateSettings` applies the patch to `save.settings` and persists immediately. `markTipSeen` adds a unique known tip and schedules autosave. `setTab`/`setCrewSegment`/`setSimSpeed` are runtime-only and notify (validating the provided values). `handleEscape`: cancel an active ad through the resolved provider’s callable `cancel()` (runtime shape check; exposed publicly as `getAdPresenter()` in Task 16), else resume Pause, else close a dismissible modal (relocation/new-game/onboarding replay), ignore offline/first-run onboarding, else if the Sprint phase is `playing` pause it, else no-op. `getBackDecision`: ad active → `{visible:true,action:'cancel-ad'}`; modal pause → `{true,'resume-pause'}`; dismissible modal (relocation/new-game/onboarding replay) → `{true,'dismiss-modal'}`; non-dismissible modal (offline/first-run onboarding) → `{false,null}`; sprint run exists → playing `{true,'pause'}`, other phases `{false,null}`; tab !== 'upgrades' → `{true,'return-upgrades'}`; else `{false,null}`.
- `useGame.ts`: `GameStoreContext = createContext<GameStore|null>(null)`, `useGameStore()` throws if missing, `useGameSelector<T>(selector:(s:GameSnapshot)=>T, isEqual?: (a:T,b:T)=>boolean): T` using `useSyncExternalStore(store.subscribe, getSnapshotWithRefCache)` with `Object.is` default; `useGameEvents(handler:(e:GameEvent)=>void)` subscribes in effect; provider component can live in `App.tsx`.

**Steps:**
- [ ] **Step 1: Write failing store tests**

Use fake storage (`memoryStorage` with call log and raw snapshot), fake timers/current time mutable `let clock=...`, fixed seed. Tests:
```ts
// init fresh missing save -> onboarding modal, fresh daily goals, visible true; no tick timer until start(); notices are pushed after runtime/toasts initialization
// corrupt notice sets banner/toast; storage unavailable sets banner/toast; storage unavailable retries on flush/autosave and clears banner plus "Saving restored" toast on later success
// silent load: stored save lastSeenAt 30s ago with boost/cooldown -> immediate sync storage write on construction, silent coins credited once, lastSeenAt=now and boost/cooldown burned; reloading from that storage later does not double-credit the old interval
// pending offline load (elapsed>=60s, income>0): modal offline, world paused across ticks, flushSave/tick trigger zero storage writes and stored raw stays byte-identical with departure lastSeenAt/pre-credit counters, repeated init from same storage recomputes same haul, collect writes once and credits once, second collect no-op, normal collect sets lastSeenAt=now
// tapMain 11th within 1000ms ignored no coins; after 1000ms accepted; buy ×1/×10/Max updates and emits purchase; denied when locked/unaffordable
// tick uses realDelta*simSpeed (sim 10, 100ms -> 1s world income); sim speed does not affect tap limiter; clock backwards ignored
// autosave throttles: multiple changes within 2000ms -> one save at timer; flushSave immediate; save failure sets banner and retries, successful retry clears; race retries use current state
// simulateEightHours burns boost/cooldown immediately, pauses tick, pending flush skips storage, collect credits and persists once with lastSeenAt still unchanged; onboarding appears after collect if incomplete
// relocation modal preview/cancel no change; openRelocation ignored when canRelocate is false; confirm resets/keeps per spec
// new game confirm cancels pending autosave/toast timers, preserves sfx/music/reduceMotion, resets seed/RP/staff/achievements/daily/sprint, nextEntryId 1, always opens onboarding replay:false, and writes only the new save (never old state)
// claims: daily goal/streak/staff set/achievement idempotent, events emitted with matching toasts (ad reward/claim/RP/staff set/achievement/relocation/offline); toasts max 4 and expire at 3500ms
// onboarding skip/finish sets completed and closes; replay closes without change; Esc rules for modals; getBackDecision table for ad/pause/dismissible/non-dismissible/sprint/tab/none
// updateSettings persists immediately; subscribe/selector rerenders on relevant changes
```
Use `createGameStore({storage, now:()=>clock, makeSeed:()=>777, prefersReducedMotion:()=>false, adProvider:fakeProvider})`.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/store/__tests__/gameStore.test.ts src/store/__tests__/useGame.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement store core and selector hook**

Keep action helpers small (`setState(next, events, now, opts)` clones snapshot, emits, notifies, schedules). `persist` returns boolean. Every `events` emission also feeds toast mapping. Make `subscribeEvents` listeners called synchronously before/with notify so UI/audio can react. Avoid emitting `tap` on ignored taps. `now` dependency injectable for tests; default `Date.now`. Use exact `serializeSave` string comparison for load-change detection and storage assertions.

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/store/__tests__/gameStore.test.ts src/store/__tests__/useGame.test.tsx src/game/__tests__/economy.test.ts`. Expected: PASS.
```bash
git add src/game/types.ts src/game/economy.ts src/game/__tests__/economy.test.ts src/store/gameStore.ts src/store/useGame.ts src/store/__tests__
git commit -m "feat: add external game store, time sync, persistence, main actions and meta claims"
```

### Task 16: Store Sprint actions, simulated-ad ticket flow, visibility, and Telegram back decisions

**Files:**
- Modify: `src/store/gameStore.ts` (add Sprint/ad methods to `GameStore`), `src/store/__tests__/gameStore.test.ts`
- Test: `src/store/__tests__/gameStore.sprintAds.test.ts`

**Interfaces:**
- Additional `GameStore` methods: `tapSprint(now?:number): void`; `buySprint(tier:number, mode:BuyMode, now?:number): void`; `startSprint(now?:number): void`; `beginSprintRound(now?:number): void`; `startNextSprintRound(now?:number): void`; `sprintPause(now?:number): void`; `sprintResume(now?:number): void`; `sprintRestart(now?:number): void`; `sprintQuit(now?:number): void`; `sprintRetry(now?:number): void`; `viewSprintAchievements(now?:number): void`; `exitSprint(now?:number): void`; `watchAd(now?:number): void`; `getAdPresenter(): AdPresentingProvider | null`. `getAdPresenter` returns the resolved ad provider only when its runtime shape satisfies `AdPresentingProvider` (`playAd`, `subscribe`, `getOverlaySnapshot`, and `cancel` are all functions); otherwise it returns null. `sprintBuyMode` UI stays local; no `getSprintHeroTier()` helper is needed (UI derives from `runtime.sprint?.round.levels`).
- Sprint runtime actions (all use real time, never `simSpeed`; main non-Sprint actions stay blocked whenever `runtime.sprint !== null`; each action is ignored unless its stated phase/preconditions hold and no ad session is active; runtime-only changes notify only):
  - `startSprint(now)`: allowed only when `sprint===null`, `modal===null`, and `adSession===null`; sync tick; set `sprint=startSprintRun(save.sprint.stage)`, `tab='sprint'`, `lastTick=now`; notify. Never touches `save`.
  - `beginSprintRound(now)`: allowed only phase `round_intro` and no modal/ad; call pure `beginSprintRound(run)`, set `lastTick=now`; notify.
  - `tapSprint(now)`: run `tick(now)` first; require `sprint?.phase==='playing'`, `modal===null`, `adSession===null`; apply shared `consumeTapWindow(runtime.tapWindow, now)` limiter (same rolling window as main); accepted → `sprintTap(run)`, update run/tapWindow, emit `tap{source:'sprint',gain}`; rejected ignored with no gain/event/state change.
  - `buySprint(tier,mode,now)`: run `tick(now)`; require playing and no modal/ad; call pure `sprintBuy(run,tier,mode)`; on ok update run and emit `purchase{tier,levels,cost,sprint:true}`; on rejection emit `denied{reason}` and leave run unchanged.
  - `startNextSprintRound(now)`: only phase `round_clear` and no modal/ad; call pure `startNextSprintRound(run)`, set `lastTick=now`; notify.
  - `sprintPause(now)`: run `tick(now)` first; only when phase `playing`, `modal===null`, `adSession===null` → `pauseSprintRun`, `modal={kind:'pause'}`; notify. Only the Sprint timer and controls freeze while paused; main idle world still advances in `tick` per §4.4.
  - `sprintResume(now)`: only phase `paused` with `modal?.kind==='pause'` and no ad → `resumeSprintRun`, `modal=null`, `lastTick=now`; notify.
  - `sprintRestart(now)`: only phase `paused` with `modal?.kind==='pause'` and no ad → `sprint=startSprintRun(save.sprint.stage)` (Round 1 `round_intro`, same persistent stage), `modal=null`, `lastTick=now`; forfeits the run with no records/counters changed.
  - `sprintQuit(now)`: only phase `paused` with `modal?.kind==='pause'` and no ad → `sprint=null`, `modal=null`, `tab='upgrades'`; no record changes.
  - `sprintRetry(now)`: only phase `lost` and no modal/ad → `sprint=startSprintRun(save.sprint.stage)` (Round 1 `round_intro` at the same stage), `tab='sprint'`, `lastTick=now`; no record changes.
  - `viewSprintAchievements(now)`: only phase `won` and no modal/ad → `sprint=null`, `modal=null`, `tab='crew'`, `crewSegment='achievements'`.
  - `exitSprint(now)`: only phase `won` or `lost` and no modal/ad → `sprint=null`, `modal=null`, `tab='upgrades'`.
- Sprint timer in `tick` (only when no pending offline): calendar sync first. If `sprint.phase==='playing'` (checked after any previous phase transition): call `tickSprintTimer(run, realDelta)`; emit `sprintCountdown{seconds}` for each of 3,2,1 whose `Math.ceil(remainingMs/1000)` is crossed downward during this tick (in descending order; skip when already 0); if the new run has `timeRemainingMs<=0`, call `expireSprintRound(save, timedRun, now)` and replace `save`/`sprint` with the returned state/run, emitting all returned events. Then advance main world with `advanceWorld(save, realDelta * runtime.simSpeed)` (pending offline already returned above); main idle income continues while the Sprint screen, pause, intro, results, or ad overlay is open per §4.4. Apply events, schedule autosave if dirty, notify. No Sprint timer consumption while phase is not `playing` (round_intro, paused, round_clear, won, lost).
- Visibility: `handleVisibilityChange(false, now)` first advances to `now` while still visible (`tick(now)` when visible, so elapsed up to hide counts), then sets `visible=false` and `lastTick=now`; if `sprint.phase==='playing'`, pause it and set `modal={kind:'pause'}`; if `pendingOffline===null`, attempt to persist immediately with `touchLastSeen=true` (a storage failure keeps/updates the banner via normal `persist` handling) so departure time is stored, then clear tick work; hidden `tick` calls are no-ops. `handleVisibilityChange(true, now)`: set `visible=true`, `lastTick=now`; if `pendingOffline` already exists keep it and do not settle again; else if `adSession!==null`, record a private `deferredVisibilityAt=now` and skip offline settlement until the ad finishes (the overlay is still active); otherwise call the shared return-settlement helper now. Return-settlement helper: `settleOfflineOnLoad(save, now)`; `mode==='pending'` → set state to returned state, `pendingOffline=haul`, `modal={kind:'offline',haul}` (pausing the still-paused Sprint run if any); `'silent'`/`'none'` → set settled state, keep an existing pause modal, mark dirty/schedule persist when changed. If an ad was deferred, run this helper with current time from `finishAd` after the ad session clears while visible. Sprint never auto-resumes on visibility return. A fresh store/reload discards the active Sprint run with no records.
- Ad actions (store enforces ticket + eligibility; provider only resolves):
  - Store resolves `adProvider = deps.adProvider ?? new SimulatedAdProvider({now: deps.now})`. `watchAd(now)`: if `adSession!==null`, call `adAvailability(save, {adActive:true})` (returns `ad_active`) and emit `denied{reason:'ad_active'}` without calling the provider or ticking, then return. If `sprint!==null`, emit `denied{reason:'sprint_active'}` and return; if `modal!==null`, emit `denied{reason:'modal_open'}` and return. Otherwise sync tick/calendar via `tick(now)`; call `adAvailability(save, {adActive:false})`; if `!eligible`, emit `denied{reason}` (UI already shows the inline reason; no provider call/no state change) and return. Generate `ticketId = 't' + (++ticketSeq)`, call `createAdSession(save, ticketId, now, {adActive:false})`; if `!ok` emit `denied{reason:availability.reason ?? 'ineligible'}`; else set `adSession=session`, emit `adStarted{ticketId}`, notify, then invoke `provider.playAd({ticketId, overlayDurationMs:AD_COUNTDOWN_MS})` inside try/catch. Attach handlers directly with `promise.then(outcome => finishAd(ticketId, outcome === 'completed' ? 'completed' : 'cancelled'), () => finishAd(ticketId,'cancelled'))`; any synchronous throw from `playAd` (or from attaching then) calls `finishAd(ticketId,'cancelled')` and is never rethrown.
  - `finishAd(ticketId,outcome)`: first check `runtime.adSession?.ticketId===ticketId`; if not, return immediately (duplicate/late callback is a no-op with no tick, reward, or notification). Compute `finishNow=now()`; if visible, call `this.tick(finishNow)` to advance main world/calendar across the real ad time (simSpeed applies), then re-check that the same session/ticket is still active. If `outcome==='completed'`: call `completeAdReward(currentSave, session, finishNow)` (Performer duration snapshot unaffected; new calendar day already rolled), clear `adSession` before applying/notifying, set save/result, emit all returned events including `adRewarded` and any `staffUnlocked`/`achievementReady`, push mapped toasts, schedule autosave, notify. If `outcome==='cancelled'` or unknown: clear `adSession`, emit `adCancelled{ticketId}`, change nothing in save (no RP/boost/cooldown/watched/counters), notify. After either outcome, if `deferredVisibilityAt!==null` and visible, clear it and run the return-settlement helper with current time.
  - Because the session is cleared/compared before reward and `completeAdReward` is applied at most once per ticket, duplicate completion callbacks cannot double-credit even if a misbehaving provider calls its continuation twice; a provider rejection or synchronous throw settles as cancellation with no reward.
  - `handleEscape` while an ad is active calls `getAdPresenter()?.cancel()` (the runtime-checked provider; no unsafe cast) when non-null; otherwise falls back to Task 15 modal/sprint logic. Cancellation from overlay close resolves `'cancelled'` through the same `finishAd` guard.
- Telegram back decision is implemented in Task 15; this task verifies it against Sprint and ad runtime states.

**Steps:**
- [ ] **Step 1: Write failing Sprint store tests**

Using fake provider, memory storage, mutable clock, and fake timers:
```ts
// startSprint creates round_intro at save.sprint.stage and tab 'sprint'; start ignored if modal/ad/run exists; begin -> playing
// Sprint timer uses realDelta unaffected by simSpeed=100; main idle world continues accruing with simSpeed during playing, paused, intro, and results
// with a zero-main-income fixture, Sprint actions/ticks leave main economy, boost, RP, settings, staff (except Mechanic on first win), and achievements claimed IDs unchanged; only save.sprint plus calendar-valid daily.sprintRounds/sprintWins change
// while run active, all non-Sprint actions are ignored with no state/event/storage change: tapMain, buy, openRelocation, confirmRelocation, openNewGame, confirmNewGame, simulateEightHours, claimGoal, claimStreak, claimStaffSet, claimAchievement, updateSettings, markTipSeen, completeOnboarding, replayOnboarding, setTab, setCrewSegment, setSimSpeed, cancelModal (flushSave still allowed)
// 10 accepted taps per rolling second shared with main; rejected taps earn no temp coins and emit no event; buySprint modifies temp levels/coins only; save.economy untouched
// pause blocks tap/buy/Sprint timer while main world keeps ticking; Esc resumes; sprintRestart only from paused resets run to round 0/intro/timer 60000 at same stage with no record/counter change; sprintQuit only from pause clears run/modal, returns tab upgrades, no records
// countdown events at 3,2,1 (descending even across a large tick); at 0 with earned<quota -> lost, roundsPlayed+1, bestScore updated, wins/stage/winningDays unchanged; extra tick on lost/round_clear/won is no-op; sprintRetry only from lost starts round_intro at same stage
// win via deterministic helper playWinningSprint(store, clock): tap at <=10/s and buySprint mode 'max' through all three rounds; phase round_clear -> startNextSprintRound; final won increments stage/wins/roundsPlayed once, adds one unique winningDays, updates bestScore, unlocks Mechanic and emits achievementReady once; viewSprintAchievements only from won -> run null, tab crew, crewSegment achievements; exitSprint only from won/lost -> run null, tab upgrades
// invalid-phase calls (sprintQuit while playing, exitSprint during intro/round_clear, viewSprintAchievements before won, sprintRetry before lost, sprintRestart while playing) are ignored
// hidden while playing -> tick to hide time, phase paused + modal pause, immediate storage write with lastSeenAt=hideTime; hidden ticks no-op; returning visible does not auto-resume
// returning visible after <60s with income silently credits/burns without a modal and keeps pause modal; after >=60s opens pending offline modal over the paused run, tick/flushSave skip writes, and collectOffline (allowed modal-resolution exception) credits once then restores the pause modal; reload-equivalent new store discards the run with no records
```
A winning helper may take up to ~1800 100ms steps; use a deterministic loop, no private store hooks.

- [ ] **Step 2: Write failing ad store tests**

With fake provider whose `playAd` returns a deferred promise (or a deliberately misbehaving thenable), memory storage, and fake timers/clock:
```ts
// eligible watchAd sets adSession, emits adStarted, calls provider with {ticketId, overlayDurationMs:5000}; second watchAd while active calls adAvailability with adActive:true and emits denied{reason:'ad_active'} without calling provider again
// completion resolves -> ledger +10, boost + session duration, cooldown 20000, ads.watchedToday+1, adSession null, emits adRewarded + any staff/achievement events; session cleared before notify
// duplicate callback rejection: a deliberately misbehaving fake whose thenable invokes the fulfillment continuation twice still credits once and leaves cooldown/ledger/watch counters single; a late provider cancel after completion is a visible-provider no-op
// synchronous provider throw and rejected promise both settle as cancellation: adSession null, adCancelled emitted, no RP/boost/cooldown/watched/counters
// cancelled resolution -> adCancelled, no RP/boost/cooldown/watched, another ad immediately eligible; cooldown starts only after completed ad
// third completed ad unlocks Performer after reward (third session duration 60min); then advance world 70min to make storage room; fourth eligible session duration 70min and provider still gets overlayDurationMs 5000
// eligibility precedence and denied reasons with fabricated saves: active ad > daily_cap (8 fresh, 20 after relocation>=1) > storage_full (3h-60min+1ms without Performer; 3h-70min+1ms with Performer) > cooldown (remainingMs reported); exact-fit storage allowed; denied calls do not invoke provider or mutate save
// calendar rollover during ad: start at local 23:59:58, resolve at +5s -> tick rolls daily/ads day, reward counts watchedToday=1 on new day, daily goals rolled, session ticket still paid
// main world continues during ad: simSpeed 10, resolve after 5s -> 50s world idle income added before reward; boost begins at completion and is not applied retroactively
// visibility hidden with active ad persists hide time; returning while ad still active defers offline settlement until finishAd, then pending offline opens if absent >=60s
// hide with Sprint playing auto-pauses; return after >=60s pending offline blocks world and collecting restores pause; return after <60s silent settlement keeps pause
// getBackDecision: ad active -> cancel-ad; pause modal -> resume-pause; relocation/new-game/onboarding replay -> dismiss-modal; offline/first-run onboarding -> hidden; sprint playing -> pause; sprint intro/round_clear/won/lost -> hidden; other tab -> return-upgrades; upgrades default hidden
```
For state fabrication, use `createFreshSave`, mutate fields to valid values, serialize into memory storage before constructing the store.

- [ ] **Step 3: Run tests to confirm failure**

Run: `npm test -- src/store/__tests__/gameStore.sprintAds.test.ts`. Expected: FAIL.

- [ ] **Step 4: Implement Sprint/ad methods and visibility**

Ensure every async ad completion re-enters through a single guarded method; clear/compare ticket before applying reward. Never throw from provider rejection; treat as cancel. In `watchAd`, roll calendar before availability check. Use `this.tick(now)` only when visible; updates lastTick. `handleEscape` while ad active calls `this.getAdPresenter()?.cancel()`. Verify `getAdPresenter()` returns the simulated provider (shape-valid) and returns null for a plain `RewardAdProvider` lacking `subscribe`/`getOverlaySnapshot`/`cancel`; tests cover both.

- [ ] **Step 5: Verify and commit**

Run: `npm run typecheck && npm test -- src/store`. Expected: PASS.
```bash
git add src/game/types.ts src/store/gameStore.ts src/store/__tests__/gameStore.sprintAds.test.ts src/store/__tests__/gameStore.test.ts
git commit -m "feat: wire Hustle Sprint, simulated ads, visibility and back decisions into store"
```

### Task 17: App shell, HUD, stage, Upgrades, toasts, onboarding, and blocking modals

**Files:**
- Create: `src/ui/AppShell.tsx`, `src/ui/Hud.tsx`, `src/ui/CityStageView.tsx`, `src/ui/TapControls.tsx`, `src/ui/RelocationBar.tsx`, `src/ui/ToastViewport.tsx`, `src/ui/Onboarding.tsx`, `src/ui/ErrorBoundary.tsx`, `src/ui/Modal.tsx`, `src/ui/tabs/UpgradesTab.tsx`, `src/ui/modals/RelocationModal.tsx`, `src/ui/modals/NewGameModal.tsx`, `src/ui/modals/OfflineModal.tsx`, `src/ui/modals/AdOverlay.tsx`, `src/test/fixtures.ts`
- Modify: `src/ui/Icon.tsx` (accept atlas name for city building icons), `src/index.css` (design tokens, layout, animations, reduced-motion CSS)
- Test: `src/ui/__tests__/shell.test.tsx`, `src/ui/__tests__/upgrades.test.tsx`, `src/ui/__tests__/modals.test.tsx`, `src/ui/__tests__/onboarding.test.tsx`, `src/ui/__tests__/errorBoundary.test.tsx`

**Interfaces:**
- `src/test/fixtures.ts`: `memoryStorage(seedRaw?:string|null)` returning `{storage: SaveStorage; raw:()=>string|null}` plus `createTestStore(opts?:{save?:SaveV1; now?:()=>number; ...})`; `makeSave(now, overrides?)` for component/E2E-like fixtures (no production import).
- `AppShell.tsx`: exported props `{ adProvider?: AdPresentingProvider | null }` (default `null`); reads the store from `useGameStore()`. Renders `Hud` at top; desktop (`≥1024px`) two-column grid: sticky left stage column (`CityStageView`, `TapControls`, `RelocationBar`), right console with active tab, and mobile single column with stage/HUD/tap/boost/relocation, active tab content, sticky bottom `role="tablist"` 5-tab bar with `aria-selected`, badges (daily claimable goals count, Crew claimable sets+achievements count using pure `goalStatus`/staff-set/achievement helpers in this task; Task 18 switches to selectors), icons+text labels, 44px targets and safe-area padding. Task 17 builds standalone: only `UpgradesTab` is real; tabs `daily`, `sprint`, `crew`, `more` render labeled placeholder sections (`<section aria-label="Daily">Daily — coming next</section>`, etc.) that Task 18/19 replace, and when `runtime.sprint !== null` render the full-width Sprint placeholder `<section aria-label="Hustle Sprint">Hustle Sprint</section>` hiding tabs/stage controls (replaced by `SprintMode` in Task 19). Always renders a persistent `storageBanner` above the app and modals (fixed, high z-index, does not disappear behind dialogs): when `'storage-unavailable'` render `role="alert"` text “Storage unavailable — progress won’t be saved this session”; when `'corrupt-reset'` render `role="status"` text “Save was damaged — started fresh”. Renders `<ToastViewport/>` after/above the modal host (higher z-index than modal overlays) and the modal host: onboarding, relocation, new-game, offline, pause, plus `<AdOverlay provider={adProvider}/>`. Sets `.reduce-motion` on the app root when `save.settings.reduceMotion`. Global keyboard handling uses one `window.addEventListener('keydown', handler)` installed in an effect (not a React handler on the shell) because modals/ad overlay portal outside the root: ignore composing/defaultPrevented events. `Escape` → `store.handleEscape()` (prevent default). `Space`/`Enter` → only when target is non-interactive/editable (not matching `button,a,input,select,textarea,summary,[role=button],[role=tab],[role=menuitem],[contenteditable]`) AND no modal AND no ad session; if `runtime.sprint?.phase==='playing'` call `tapSprint(now)`, otherwise call `tapMain(now,'keyboard')` (store ignores main taps during non-playing Sprint states); prevent default on handled keys. Digits `1`–`5` (no Ctrl/Meta/Alt) → only when no modal, `runtime.sprint===null`, and target is not editable (`input,textarea,select,[contenteditable]`); call `setTab` for that tab index and prevent default. Tablist arrow keys move focus/selection within the tab buttons. Use CSS `min-height:100dvh`, safe-area env padding, no horizontal overflow at 360px.
- `Hud.tsx`: city title uses `PixelText` for the large city name with accessible label `${city.name} — City ${relocationCount + 1}` (inside a real heading), and coin balance uses `PixelText` for the compact value with accessible label `${formatFull(coins)} coins` plus a visible “Coins” label; income/s `effectiveIncomePerSec` with boost indicator icon+“×2 Boost” text when active, **Preview RP** balance (sum) clearly labeled preview-only, Sound effects toggle button with `aria-pressed` and accessible name “Sound effects” (plus visible On/Off text), Music toggle with `aria-pressed` and accessible name “Music”, “How to Play” button → `replayOnboarding()`. Use local font body, tabular JetBrains Mono for numeric values, atlas icons where suitable. Do not show interactive controls in Sprint (hidden by AppShell).
- `CityStageView.tsx`: props `{mode?: 'main'|'sprint'}` (default `'main'`). Canvas logical 180×208; measure the stage container with ResizeObserver (fallback window resize) and use integer scale **3× if container content width ≥540px, otherwise 2×** — never fractional scaling; remove any `max-width:100%` shrink behavior. Backing store `180*scale × 208*scale`; ctx transform `scale`, smoothing false; CSS width/height fixed `180*scale`px × `208*scale`px with `imageRendering:'pixelated'`; mobile stage wrapper is full-bleed with no horizontal padding so 360px CSS width fits a 2× canvas; desktop container at least 540px fits 3×. Stage `role="img"` with descriptive `aria-label` (`"<City> market: <hero business name> level <n>"` for main; similar Sprint temp-store label in Sprint mode). `pointerdown` on canvas calls `tapMain(now,'stage')` in main mode or `tapSprint(now)` when `mode==='sprint'` (and no tap when the pointer target is an interactive child); `mode='sprint'` reads levels/stage/city from `runtime.sprint` (hero reflect highest temporary tier owned, tier 0 when none), `mode='main'` from main economy. Loads common + active city atlas + customer meta; draws via `drawCityStage`; animates customer sim with real rAF deltas and pauses/cancels rAF while `document.visibilityState==='hidden'` or `runtime.visible===false`, resuming on visible. On city change (main) shows brief wipe overlay + city name banner unless `save.settings.reduceMotion`. On purchase/unlock event flashes hero `_flash` ~300ms; on paying customer moves spawn coin-pop particles toward HUD. When `save.settings.reduceMotion` is true: pass `reduceMotion` to `drawCityStage`/sim, never trigger flash, wipe/banner animation, or particles, draw static hero frame 0 and static customer poses, and disable any shake/float CSS effects. On atlas/meta load failure renders readable fallback panel “Stage preview unavailable — controls still work” while tap button remains; cleanup rAF/load cancellation. Render `<canvas>` only when loaded. Memoize asset promises.
- `TapControls.tsx`: large tap button with `aria-label={`Tap to earn ${formatFull(gain)} coins`}` showing compact `+{formatCompact(gain)}` and calls `tapMain(now,'button')`; primary gold style with pressed translate disabled under reduceMotion. Boost card: shows remaining boost time (`formatDuration`), “Watch Ad” button with +10 Preview RP and boost duration text (`formatDuration(adBoostDurationMs(save))`), disabled with visible reason from `adAvailability(save,{adActive: runtime.adSession!==null})` via `adUnavailableMessage`; button click calls `watchAd()`. Show dismissible one-time hints: before first tap (`economy.counters.taps===0 && !tipsSeen.includes('tap-hint')`: “Tap the market to earn coins” with Dismiss → markTipSeen); boost hint when `adAvailability(...).eligible && economy.counters.adsWatched===0 && !tipsSeen.includes('boost-hint')` (“Watch a short simulated preview ad for ×2 income” + dismiss). No hint blocks controls.
- `RelocationBar.tsx`: progress bar `role="progressbar"` with `aria-valuemin=0`, `aria-valuemax=target` (use rounded?), `aria-valuenow=min(cityLifetime,target)` and text compact current / target; shows current stay bonus (+0/30/60/90%), next doubling threshold (`nextStayThreshold`), and when ready a gold ready state + button “Relocate to <destination>” → `openRelocation()`. Progress bar turns ready state and labeled `aria-label="Relocation progress"`; dismissible relocation-ready pointer tip (`relocation-ready`) when canRelocate and unseen. One-time tip dismiss buttons call `markTipSeen`.
- `Modal.tsx`: props `{titleId:string; labelledBy?:string; onClose?:()=>void; dismissible?:boolean; closeLabel?:string; children; footer?:ReactNode; wide?:boolean; testId?:string; overlayClassName?:string; panelClassName?:string}`. Portal to `document.body`; overlay fixed; panel `role="dialog" aria-modal="true" aria-labelledby={titleId}`, heading rendered by parent with id. On mount save `document.activeElement`, focus first `[data-autofocus]` else first focusable else panel (`tabIndex=-1`); on unmount restore focus if still connected. Keydown Tab trap cycles focusable within panel; no internal Escape handling (global AppShell handler owns Esc per spec). If `dismissible && onClose` render close button with `aria-label={closeLabel ?? 'Close dialog'}` and 16px atlas icon or inline SVG. Mobile bottom-sheet styling with safe-area padding; desktop centered. Background `aria-hidden` not required but portal outside app root. Optional class hooks let `AdOverlay` reuse the same focus trap, restoration, and portal layout.
- `Onboarding.tsx`: three steps exact copy: (1) “Tap the market to earn coins.” (2) “Buy upgrades and reach Lv 25 to unlock the next business.” (3) “Relocate for permanent bonuses and try Hustle Sprint.”; step counter; Back (disabled step 0), Next, Skip (first-run)/Close (replay), finish on final Next; calls `completeOnboarding(replay)`. First-run modal is non-dismissible (no X; `onClose` only provided when replay); replay read-only Close/Skip. Uses `PixelText` heading or styled heading with actual text. Focus moves to heading/step button; test skip/finish/replay.
- `ToastViewport.tsx`: fixed top/bottom-center stack max 4 from runtime (store caps), each `role="status"` with tone icon + text + dismiss button `aria-label="Dismiss notification"`; container `aria-live="polite" aria-atomic="false"`; pointer-events only on toasts; auto-dismiss timers in store. Avoid announcing every tick.
- `ErrorBoundary.tsx`: class component `getDerivedStateFromError`; fallback panel heading “Something went wrong”, explanation, buttons “Reload” (`window.location.reload()`) and “Reset local save” (`localStorage.removeItem(SAVE_KEY); window.location.reload()` wrapped try/catch), with test injectable `onReset` optional. Catches render errors only.
- `UpgradesTab.tsx`: local `buyMode` state `1|10|100|'max'` default 1, shared segmented selector `role="group" aria-label="Buy amount"` with buttons ×1/×10/×100/Max (`aria-pressed`), then six business cards in tier order using current city `businessNames/businessIds` and city atlas `_icon` via `Icon` (fallback inline pixel-ish SVG); each card shows name, `Lv {level}`, income/s contribution, next level cost (compact + `aria-label` with exact `formatFull`), next milestone `nextMilestone` (“Next ×2 at Lv {level} — {remaining} levels”), unlocked/owned vs locked with unlock condition progress “{prevTierName} Lv {prevLevel}/25” (`role=progressbar` or text+bar), and one Buy button (`Buy ×1/×10/×100` or `Buy Max`; disabled when locked, invalid max, or not affordable using `canAfford`/`maxAffordableLevels`; show bulk cost compact on fixed modes, for Max show `+{maxLevels} Lv` and disabled when 0; exact cost in aria-label). Buy button calls `store.buy(tier,buyMode)`. Dismissible one-time unlock hint (`unlock-hint`) appears after first owned level (“Reach Lv 25 to unlock the next business”) until dismissed. Tier availability: tier 0 always; tier i>0 enabled only `tierAvailable`. Cards have clear focus states and keep Buy accessible names unique per business. Test locked/affordable/max disabled, mode applies to all cards, buy calls store, hint persists after dismissal.
- `RelocationModal` heading “Relocate to {destination.name}?”, content destination, base ramp, current stay bonus, next threshold/next bonus (or max reached), total bonus, “Resets: coins, business levels, city progress” and “Kept: Preview RP, staff, achievements, daily/streak, Sprint records, settings”, buttons Cancel → `cancelModal()`, Relocate → `confirmRelocation()`; `NewGameModal` heading “Start a new game?”, copy reset vs kept settings only, buttons Cancel/“New Game” destructive → `confirmNewGame()`; `OfflineModal` heading “Offline Earnings” with “Preview simulation” badge when `haul.kind==='simulated'`, rows for time away (raw elapsed), effective time counted, cap reached Yes/No, boosted time vs normal time, total coins (formatFull aria), single blocking button “Collect” → `collectOffline()`, no close button, not dismissible; `AdOverlay` subscribes via `useSyncExternalStore` to `AdPresentingProvider` (prop/context), renders nothing when not visible; when visible reuses `<Modal>` (same portal, focus trap, focus restoration; custom overlay/panel classes, `dismissible`, `closeLabel="Cancel simulated ad"`, `onClose={() => provider.cancel()}`, no extra close button) with heading “Simulated preview ad”, text “Preview only — no real ad network. Finish the countdown for +10 Preview RP and a temporary boost.”, countdown seconds `Math.max(0, Math.ceil((endsAt-Date.now())/1000))` updated every 100ms (real time), progressbar, no claim/complete button; at 0 shows “Finishing…” until provider hides; Esc handled by store via provider.cancel. All modal components use `Modal` and `aria-labelledby` unique ids via `useId`. Tests cover focus trap/restoration for both standard modals and AdOverlay.
- CSS tokens in `index.css` with Tailwind `@theme` or CSS variables: paper `#FFF6E6`, ink `#241D1A`, gold `#F4B740`, teal `#157F78`/mint, brick `#B84A3A`, border widths 2–3px, hard offset shadows `4px 4px 0`, pressed translate 2px, radii chunky (10–18px). Body background warm cream with subtle pixel-grid/no gradients; no blur/glass/purple/neon. Use `@fontsource-variable` families; body Plus Jakarta Sans, stats JetBrains Mono. Focus-visible outline 3px solid teal/ink offset 2px. Buttons `min-height:44px`, `touch-action:manipulation`. `@media (prefers-reduced-motion: reduce)` and `.reduce-motion` disable animations/transitions (except essential opacity feedback), and JS canvas honors save.settings.reduceMotion. Safe-area utilities. Test computed styles not required, but tests assert reduced-motion class or behavior where relevant.

**Steps:**
- [ ] **Step 1: Write failing component/interaction tests**

Mock `art/atlas` loaders and canvas `getContext('2d')` with a recording fake. Use `renderWithStore(ui, store)` wrapping context. Cover:
- AppShell: tabs clickable and `1`–`5` switch when no modal/sprint and target non-editable; digits ignored while a modal is open, during Sprint, or from inputs/contenteditable; arrow keys move focus/selection within tablist; active tab content changes (placeholders for unbuilt tabs); daily/crew badges reflect claimable counts; window-level key handler works when focus is in a portaled dialog; Space/Enter on body/non-interactive target taps (keyboard source) with no modal/ad, but is ignored on button/tab/input/contenteditable; while Sprint is playing Space routes to tapSprint and never tapMain, and during intro/round_clear/won/lost no tap or main coin change occurs; handled keys call preventDefault; Escape calls store.handleEscape (including from portal); mobile tablist exists and desktop grid class presence; Sprint run placeholder replaces HUD controls/tabs; `.reduce-motion` root class follows settings. Storage banner: force `storage-unavailable` via failing storage and `corrupt-reset` via bad raw save; banner renders above an open modal with role alert/status and remains text-accessible; ToastViewport is after modal host in DOM with higher z-index/live region.
- Hud: PixelText city title exposes accessible city/step label; coin balance exposes exact `formatFull` label (e.g. “1,234.5 coins”) plus visible Coins label; Sound effects/Music buttons have accessible names and aria-pressed toggles calling updateSettings; boost indicator includes text not color alone.
- CityStageView: mock ResizeObserver and container width 539 -> 2× scale with backing 360×416 and CSS 360×416px; width 540 -> 3× with 540×624; no fractional/max-width shrinking classes; 360px stage wrapper is full-bleed; canvas pointerdown calls tapMain in main mode and tapSprint in sprint mode; reduceMotion disables flash/wipe/particles and passes static poses to draw; document.visibilityState hidden cancels rAF and visible restarts; loader failure shows fallback text with controls still usable.
- Upgrades: shared buy mode buttons apply to card Buy labels; locked tier disabled with “Lv 25” condition; affordable ×1 enabled, unaffordable ×10 disabled; Max shows count and disabled at 0; clicking Buy updates store/coins/level; unlock hint appears after purchase and dismiss persists `tipsSeen`; exact cost aria-label contains full value.
- TapControls/RelocationBar: tap button aria-label includes exact `formatFull(gain)` and calls tapMain; before first tap hint visible/dismiss works; boost button disabled with visible reason and enabled when eligible; relocation bar progress attributes, ready button opens modal, stay/next-threshold text, tip dismiss.
- Onboarding: three-step navigation Back/Next, Skip and finish call completeOnboarding; first-run has no close; replay has Close and does not alter completed; step labels exact.
- Modals: Relocation renders preview numbers and Confirm/Cancel call actions; NewGame confirm destructive; Offline blocking rows/Collect/no close; focus moves into dialog, Tab wraps, unmount restores trigger focus; Esc is delegated to store (AppShell test covers); AdOverlay reuses Modal instrumentation (focus enters, Tab traps, close button labelled “Cancel simulated ad” calls provider.cancel, unmount restores focus), appears on provider snapshot, shows countdown 5→0, never renders a claim/complete control.
- ToastViewport renders live region and dismiss; ErrorBoundary catches a throwing child and calls injectable reset.

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/ui/__tests__`. Expected: FAIL.

- [ ] **Step 3: Implement UI/CSS**

Keep components in focused files; share button/panel class helpers in `index.css` (`@layer components` e.g. `.btn`, `.panel`, `.chip`, `.pixel-frame`) rather than duplicating long class strings (escape variants for ×/colon in Tailwind as needed). All interactive controls are native `<button>`/inputs. Use `useGameSelector` so stage/HUD/tab components subscribe to only needed slices; avoid new object selectors without equality (use `useShallow`-style helper or select primitives/arrays already in snapshot). `CityStageView` uses ResizeObserver to choose 2×/3× from container width and draws via integer ctx transform; fix the canvas CSS width/height to the chosen integer multiple (`flex: none`, no `max-width:100%`, no fractional CSS transforms). Stage wrapper is full-bleed on mobile with horizontal overflow clipped so 360px viewport holds the 360px canvas. Layer order in `index.css`: game UI < modal backdrop/panel < storage banner < toast viewport; AdOverlay shares Modal classes for z-index/focus handling. All animation/transition/flash rules are disabled under `@media (prefers-reduced-motion: reduce)` and `.reduce-motion`, and `CityStageView` likewise skips rAF work when hidden. Hints use `role="note"` with dismiss button and no focus trap.

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/ui/__tests__`. Expected: PASS.
```bash
git add src/ui src/index.css src/test/fixtures.ts
git commit -m "feat: build game shell, stage, Upgrades, onboarding, toasts and modal flows"
```

### Task 18: Daily, Crew, and More tabs with claim badges and Preview Tools

**Files:**
- Create: `src/ui/tabs/DailyTab.tsx`, `src/ui/tabs/CrewTab.tsx`, `src/ui/tabs/MoreTab.tsx`, `src/ui/modals/SettingsPanel.tsx`, `src/store/selectors.ts`
- Modify: `src/ui/AppShell.tsx` (switch badge counts to `selectClaimableCounts`; replace Daily/Crew/More placeholders with real tabs), `src/ui/__tests__/shell.test.tsx` (update placeholder assertions for the real tabs)
- Test: `src/ui/__tests__/daily.test.tsx`, `src/ui/__tests__/crew.test.tsx`, `src/ui/__tests__/more.test.tsx`, `src/store/__tests__/selectors.test.ts`

**Interfaces:**
- `src/store/selectors.ts`: `selectClaimableCounts(snapshot: GameSnapshot): {goals:number; sets:number; achievements:number; crewTotal:number}` (calls pure `goalStatus`/`staffSetStatus`/`claimableAchievementIds`, no mutation; `crewTotal = sets + achievements`). Export used by `AppShell` tab badges; Task 18 updates `AppShell` to use this selector in place of Task 17's inline helper calls.
- `DailyTab.tsx`: compute `const frozen = isCalendarFrozen(save, Date.now())` on render. Streak card heading “Daily Streak”, shows today’s/next reward from `streakStatus` (7-day ladder with cycle day highlight, reward `5→320 Preview RP`), Claim button disabled when `claimedToday || blockedBackwards || frozen`; show “Claimed today” when claimed or the frozen message “Day progress is frozen until the device date catches up.” when frozen (otherwise the claim button); click calls `claimStreak()`. Three goal cards in stored order from `save.daily.goals`: label via `DAILY_TEMPLATE_DEFS`, category, difficulty badge (icon + text Easy/Medium/Hard; never color alone), RP reward `+{goal.rp} Preview RP`, progress bar `role="progressbar"` min 0 max target now min(current,target) with accessible label, `current/target` text (compact visible + exact `formatFull` aria), and Claim button when current≥target and not claimed → `claimGoal(templateId)`; that Claim button is **disabled** while `frozen` (frozen notice shown near the goals, no claim allowed); claimed state “Claimed” with button hidden/disabled. Goal cards carry `data-template={goal.templateId}`. Footer note “Resets at local midnight.” plus the frozen notice when frozen. No planning notes or unresolved questions in the component.
- `CrewTab.tsx`: local/stored `crewSegment` via `setCrewSegment`; segmented buttons “Staff” and “Achievements” with `role="tablist"`/`role="tab"` `aria-selected`, count badges `selectClaimableCounts` (sets count on Staff; achievements count on Achievements). Staff view groups by `STAFF_SET_DEFS` order (Street Crew, Metro Ops): set header with unlocked count `n/3`, bonus text `+25 Preview RP set bonus`, status/Claim button enabled only when `staffSetStatus(setId).canClaim` → `claimStaffSet(setId)`, “Set bonus claimed” when claimed. Each staff card renders common-atlas sprites through the shared `AtlasIcon`/icon component using `staff_frame_${rarity}`, `perk_${perk}`, and `staff_${id}` (names exist in `common.json`, e.g. `staff_frame_epic`, `perk_coins`, `staff_inventor`), with inline SVG/drawn fallback when an icon/atlas is missing. Card shows name, rarity/set, perk description, unlock condition progress current/target + “Unlocked” badge + perk active text; locked card still shows perk description and progress. Mark `data-staff={staff.id}`.
- Achievements view groups Sprint achievements (`sprint-first-win`, `sprint-stage-3`, `sprint-stage-5`, `hustle-badge`) then Main game (remaining six in config order); each card shows name, condition text (from `ACHIEVEMENT_DEFS` description), progress bar current/target (for binary target 1), `+{rp} Preview RP`, Claim button if `claimableAchievementIds` includes and not claimed → `claimAchievement(id)`, or “Claimed” status; Hustle Badge card notes “After claiming: +5% tap power”. Claimed feedback live via toast and badge updates. Overlay no.
- `SettingsPanel.tsx`: three switch buttons (`role="switch"` aria-checked) SFX, Music, Reduce Motion → `updateSettings({sfx: !...})` etc; immediately persisted by store. Each row label + current state text On/Off. Optional hint reduced motion note. Works standalone and embedded in More.
- `MoreTab.tsx`: sections:
  - Records card: lifetime coins, current city/relocation count, lifetime taps, levels bought, ads watched, offline hauls, Sprint wins/stage/best score/winning days. Use `formatCompact` with exact aria labels; no fake metrics.
  - How to Play button → `replayOnboarding()`.
  - Settings section embedding `SettingsPanel`.
  - Preview Tools section clearly labeled “Preview only” with note “Preview tools do not represent real rewards or real ad behavior.”: Sim Speed segmented ×1/×10/×100 (`aria-pressed`, current `runtime.simSpeed`) calls `setSimSpeed`; button “Simulate 8h away” calls `simulateEightHours`; button “New Game…” calls `openNewGame`; explanation for each (speed affects main world only, not Sprint/timers/ad/caps; simulation opens the offline collect modal; New Game resets progress but keeps settings). This tab is not rendered during Sprint (the store also guards the actions).
  - Disclaimer card: “Preview RP only — preview points with no cash value, no withdrawals, and no redemption. Reward ads are simulated previews; no real ad network is used.” Version `v0.1.0` with an `import.meta.env` fallback constant. No external links are rendered in this card.
- Styling: cards consistent cream panels, 2–3px borders/hard shadows, section headings, mono stats, responsive grid (Crew cards 1 col mobile/2 col desktop), no horizontal overflow at 360px. All buttons native.

**Steps:**
- [ ] **Step 1: Write failing tests**

`daily.test.tsx`: freeze the test system clock with `vi.setSystemTime` to match the store fixture and reset in `afterEach`. Render DailyTab with fresh store fixture; streak Claim calls store and updates to claimed/reward in RP balance; with next-day fixture reward 10; blocked backwards fixture disables Claim + message; **frozen fixture** (stored daily/ads dayKey ahead of current local date) shows the frozen message and disables both streak Claim and any claimable goal's Claim button, and clicking/attempting does not change RP; after advancing the clock to the stored date, claims become enabled; goal cards render three goals; set a daily counter equal to target → Claim appears, click appends RP and changes to Claimed, second click impossible; difficulty badge has visible text. Assert progressbar `aria-valuenow/max` and exact `formatFull` aria text.
`crew.test.tsx`: badge counts from fixture with ready goal/set/achievement; switch segments updates; locked staff progress text (e.g., cashier 5/25); unlocked staff shows Unlocked and perk; set button disabled until all 3 then claim → RP +25, claimed, second click absent; each achievement card progress/claim once; Hustle Badge note; claiming achievement updates Crew badge count; verify all six staff and ten achievements render (group headings Sprint/Main game, Street Crew/Metro Ops).
`more.test.tsx`: records show fixture values formatted; How to Play triggers onboarding replay; each Settings switch calls updateSettings and persists (spy storage save or inspect snapshot), `aria-checked` flips; Preview Tools speed buttons set runtime simSpeed only (not save); Simulate 8h opens offline modal/pending; New Game opens confirm modal without resetting; disclaimer and version text present; labels “Preview only” and “Preview RP”.
`selectors.test.ts`: counts match pure helpers for combinations (goal claimable, set claimable, achievement claimable).

- [ ] **Step 2: Run tests to confirm failure**

Run: `npm test -- src/ui/__tests__/daily.test.tsx src/ui/__tests__/crew.test.tsx src/ui/__tests__/more.test.tsx src/store/__tests__/selectors.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement tabs and selectors**

Use pure status helpers for all display; never duplicate reward formulas in components. `DailyTab` computes frozen state with `isCalendarFrozen(save, Date.now())` and disables streak/goal claim controls while frozen (tests align store fixtures with `vi.setSystemTime`). Icons for difficulty use atlas/inline SVG + visible word. `SettingsPanel` accepts optional `className`. More uses `formatFull` aria-label on stat values. Replace `AppShell`'s Task 17 inline badge counting with `useGameSelector(selectClaimableCounts)` (or compute from the selected snapshot), remove the inline helpers, swap the Daily/Crew/More placeholder branches for `<DailyTab/>`, `<CrewTab/>`, `<MoreTab/>`, and update `shell.test.tsx` assertions that referenced placeholder copy. For E2E stability add `data-testid` only where role/name is insufficient (prefer accessible names).

- [ ] **Step 4: Verify and commit**

Run: `npm run typecheck && npm test -- src/ui/__tests__/daily.test.tsx src/ui/__tests__/crew.test.tsx src/ui/__tests__/more.test.tsx src/store/__tests__/selectors.test.ts`. Expected: PASS.
```bash
git add src/ui/tabs/DailyTab.tsx src/ui/tabs/CrewTab.tsx src/ui/tabs/MoreTab.tsx src/ui/modals/SettingsPanel.tsx src/ui/AppShell.tsx src/ui/__tests__/shell.test.tsx src/store/selectors.ts src/ui/__tests__ src/store/__tests__/selectors.test.ts
git commit -m "feat: add Daily, Crew, More tabs with Preview Tools and claim badges"
```

### Task 19: Sprint UI, audio manager, Telegram shell, and App wiring

**Files:**
- Create: `src/ui/tabs/SprintTab.tsx`, `src/ui/SprintMode.tsx`, `src/audio/audioManager.ts`, `src/platform/telegram.ts`
- Modify: `src/ui/AppShell.tsx` (render `SprintMode` when `runtime.sprint`, pass ad presenter), `src/ui/__tests__/shell.test.tsx` (update Sprint-branch assertions to `SprintMode` where they asserted placeholder copy), `src/store/gameStore.ts` (`getAdPresenter(): AdPresentingProvider | null`), `src/App.tsx`, `src/main.tsx`, `src/App.test.tsx`
- Test: `src/ui/__tests__/sprint.test.tsx`, `src/audio/__tests__/audioManager.test.ts`, `src/platform/__tests__/telegram.test.ts`, `src/App.test.tsx`

**Interfaces:**
- `SprintTab.tsx`: intro card when `runtime.sprint === null`: heading “Hustle Sprint”, explanation “Three 60-second rounds. Each round gives a fresh bankroll and a coin-earned quota. Spend coins on temporary upgrades, earn your quota before time runs out, and clear all three rounds to win.”; persistent Stage, best score, wins, winning-days progress (`winningDays.length/5`, Hustle Badge claimed status/note), stage quota multiplier note, no main-progress effects note; Start Sprint button → `startSprint()`. Start always available (unless blocked by modal handled by AppShell).
- `SprintMode.tsx`: full Sprint screen (root `<section aria-label="Hustle Sprint">`) from intro through result; uses city atlas names/business ids from `resolveCity(save.economy.relocationCount)` and temporary `run.round.levels`; reuses the shared `CityStageView` with `mode="sprint"` (its canvas pointer taps and tapped controls route to `tapSprint`; do not build a second canvas implementation) plus six tier mini cards and a Sprint tap button. Layout responsive: desktop two-column arena/cards, mobile single column; no normal tabs/HUD controls. Renders appropriate blocking overlays using `Modal` (with `dismissible=false` except Pause resume via Esc, and close button hidden on blocking phases):
  - `round_intro`: title “Round 1”, bankroll and quota, 60 seconds, final “Start Round 1” button → `beginSprintRound()`.
  - `playing`: timer renders `mm:ss` with `PixelText` (5×7 atlas glyphs; accessible label `Time remaining ${seconds} seconds`) from `run.timeRemainingMs` (ceil seconds, 01:00→00:00), quota progress bar/values `round.earned/quota`, total `runScore(run)`, stage/round label, Pause button → `sprintPause()`. Cards for all six tiers: name, `Lv {level}`, income/s, next cost, state text “Affordable”/“Need X more” (not color alone), next-cost aria labels exact; shared buy mode buttons ×1/×10/×100/Max; Buy button disabled if not affordable/phase; affordable cards visually highlighted. Sprint tap button label `Tap to earn ${formatFull(gain)} coins` (gain `1 + 0.05 * sprintIncomePerSec(run)` for the current round) calls `tapSprint()`; the same helper feeds the shared `CityStageView mode="sprint"` pointer taps. Score/quota only from earned, never wallet. Buying uses `buySprint(tier,mode)`. Disable controls if phase not playing. All buttons 44px.
  - `round_clear`: blocking interstitial “Round {n} Clear!”, round earned, total score, next round bankroll & quota, button “Start Round {n+1}” → `startNextSprintRound()`.
  - `paused` when `runtime.modal?.kind==='pause'`: Pause modal heading “Paused”, buttons Resume → `sprintResume()`, Restart Run → `sprintRestart()`, Quit to City → `sprintQuit()`; Esc resumes via AppShell global handler; while modal open arena is inert/covered and taps/upgrades blocked (store also guards).
  - `won`: blocking modal heading “Sprint Won!”, score, best, new stage, list of newly ready/claimable Sprint achievements (from `claimableAchievementIds(save)` filtered to sprint IDs; show name + RP; if Mechanic newly unlocked show “Mechanic unlocked”), buttons “View Achievements” → `viewSprintAchievements()`, “Back to City” → `exitSprint()`.
  - `lost`: blocking modal heading “Sprint Lost”, failed round number, earned/quota, score and best score, buttons “Retry” → `sprintRetry()`, “Back to City” → `exitSprint()`.
  - No Esc/back dismissal for round_intro/round_clear/won/lost (store decision hides/blocks); Pause only via its buttons/Esc.
- `audioManager.ts`: `export class AudioManager { constructor(deps:{store:GameStore; music?:MusicEngine; sfx?:SfxEngine; doc?:Document; win?:Window}); attach(): () => void }`. On attach: subscribe to store snapshots and events; construct default engines only when not injected and remember whether each engine is owned; on every snapshot (and immediately on attach) set `sfx.setEnabled(snapshot.save.settings.sfx)` and call `music.update(snapshot.save, snapshot.runtime.sprint!==null, snapshot.save.settings.music, snapshot.runtime.visible && doc.visibilityState!=='hidden')`; map events via `sfxForEvent` and call `sfx.play(id)` when non-null; register one-time capture `pointerdown` + `keydown` listeners on `win` that call `void sfx.unlock(); void music.unlock()` (both catch internally) and remove themselves. The returned cleanup unsubscribes from the store, removes any remaining gesture listeners, and disposes only engines constructed by this manager (never injected test/fake engines). Music starts only after the first gesture via the engines. The SFX toggle immediately gates plays. Tab hidden/visible flows through `snapshot.visible`/`visibilityState` → `MusicEngine` suspends/resumes. Do not import React.
- `telegram.ts`: `TelegramBackButtonLike {show(); hide(); onClick(cb); offClick?(cb)}`; `TelegramWebAppLike {ready?(); expand?(); setHeaderColor?(c:string); setBackgroundColor?(c:string); themeParams?:Record<string,string>; safeAreaInset?:{top:number;bottom:number;left:number;right:number}; BackButton?:TelegramBackButtonLike}`; `getTelegramWebApp(): TelegramWebAppLike | null` reads `(window as unknown as {Telegram?:{WebApp?:TelegramWebAppLike}}).Telegram?.WebApp` defensively; `initTelegramShell(store: Pick<GameStore,'getSnapshot'|'subscribe'|'handleEscape'|'setTab'|'getBackDecision'>): () => void`. If no WebApp return noop. On init try `ready()`, `expand()`, set header `#F4B740` and background `#FFF6E6` where methods exist; if `safeAreaInset` exists set CSS vars `--tg-safe-top/bottom/left/right` on `document.documentElement`; if `themeParams`/`theme` exists only read (do not override app palette). BackButton: subscribe and on each snapshot show when `decision.visible` else hide; register one onClick handler that re-reads decision; if action `'return-upgrades'` calls `store.setTab('upgrades')`, all other actions call `store.handleEscape()` (cancel-ad/resume-pause/dismiss-modal/pause). Cleanup: offClick handler if available, hide BackButton, unsubscribe; wrap every platform call in try/catch so missing APIs/no Telegram never throw. Does not load any SDK/network.
- `App.tsx`: `export default function App({store}:{store:GameStore})`; effect on mount: `store.start()`; `const onVis=()=>store.handleVisibilityChange(document.visibilityState==='visible'); document.addEventListener('visibilitychange',onVis); const onPageHide=()=>store.flushSave(); window.addEventListener('pagehide',onPageHide); const audio=new AudioManager({store}); const detachAudio=audio.attach(); const detachTelegram=initTelegramShell(store);` cleanup removes listeners, detaches audio/telegram, calls `store.stop()` (not dispose so StrictMode remount works). Render `<ErrorBoundary><GameStoreContext.Provider value={store}><AppShell adProvider={store.getAdPresenter()} /></GameStoreContext.Provider></ErrorBoundary>` so render failures anywhere in the app shell are caught by the friendly fallback. `main.tsx`: create `const store=createGameStore()` once, render `<StrictMode><App store={store}/></StrictMode>`; imports fonts/CSS.
- `AppShell.tsx` change: when `runtime.sprint !== null` render `<SprintMode/>` in place of the normal two-column body/HUD controls/tab bar (top slim brand bar with `h1` “Market Hustle” remains, no interactive HUD controls); pass the `adProvider` prop to `AdOverlay`. Task 18 already removed the Daily/Crew/More tab placeholders; all five tabs are now real components.

**Steps:**
- [ ] **Step 1: Write failing Sprint UI tests**

Mock art/canvas. Drive Sprint state through real store actions plus a deterministic helper loop (as in Task 16) rather than private hooks: `startSprint` → round_intro shows Start Round 1; click → playing; affordable cards are marked/highlighted, changing the buy mode applies to card Buy controls, Buy raises the temporary level and leaves `save.economy` unchanged; tapping the Sprint button (and tapping the `CityStageView mode="sprint"` canvas) increases earned/quota progress and never main coins; the timer renders through `PixelText` with accessible label `Time remaining … seconds` and shows 01:00 → 00:59 under a fake clock; Pause opens the Pause modal with three buttons and Esc through AppShell resumes; Restart resets to Round 1 intro at the same stage; Quit returns to Upgrades with records unchanged. For clear/loss/won fixtures, run real store actions with a deterministic loop and fake timers: round_clear shows Start Round 2 and clicking it starts the timer; won shows View Achievements (lands on Crew achievements) and Back to City; lost Retry keeps stage and Back to City exits; all blocking overlays have no Close button. Verify `AppShell` renders `SprintMode` (not the normal HUD/tabs) while a run exists, and that `AdOverlay` renders nothing when `getAdPresenter()` returns null for a fake provider lacking the presenting methods.

- [ ] **Step 2: Write failing AudioManager/Telegram/App tests**

AudioManager with fake `Store` or real test store, fake music/sfx: attach syncs initial update; each snapshot update passes current save/sprintActive/music/visible; toggle settings calls update; events call sfxForEvent ids; first pointerdown unlocks both once, second gesture doesn't; cleanup removes listeners/subscriptions; hidden doc passes false. Telegram mock as Global `window.Telegram = {WebApp: mock}`: ready/expand/colors called; BackButton visible changes on state (hidden on Upgrades, shown on Daily, hidden on non-dismissible offline/onboarding, shown on relocation modal then click dismisses, shown on playing Sprint then click pauses, shown on ad then click cancels simulated provider if fake), click callbacks action mapping; no WebApp returns noop and no throw; methods throwing are caught. App test: render with test store, effect calls start, Visibility change calls handler, pagehide flushes, heading renders; main App renders AppShell with tabs (mock art). Update `src/App.test.tsx`.

- [ ] **Step 3: Run tests to confirm failure**

Run: `npm test -- src/ui/__tests__/sprint.test.tsx src/audio/__tests__/audioManager.test.ts src/platform/__tests__/telegram.test.ts src/App.test.tsx`. Expected: FAIL.

- [ ] **Step 4: Implement and integrate**

Keep the AppShell Sprint branch a simple presentational switch. Ensure `AdOverlay` gets `store.getAdPresenter()` — the store returns its provider only when it satisfies `AdPresentingProvider` (function-typed `playAd`, `subscribe`, `getOverlaySnapshot`, `cancel`), else null (plain `RewardAdProvider` fakes yield null); handle a null provider gracefully by rendering no overlay. The global AppShell keyboard handler must call `tapSprint` for Space/Enter when the Sprint phase is `playing` and never call `tapMain` during a run. `App` wraps `AppShell` in `ErrorBoundary`; ensure the boundary catches a throwing child in `App.test.tsx` and the fallback Reload/Reset actions exist. Sprint `CityStageView mode="sprint"` canvas pointer taps and the Sprint tap button both call `tapSprint`. Under StrictMode, start/stop effects must not reset save/state.

- [ ] **Step 5: Verify and commit**

Run: `npm run typecheck && npm test`. Expected: all unit/component tests PASS.
```bash
git add src/ui/tabs/SprintTab.tsx src/ui/SprintMode.tsx src/ui/AppShell.tsx src/audio/audioManager.ts src/platform src/App.tsx src/main.tsx src/App.test.tsx src/store/gameStore.ts src/ui/__tests__/sprint.test.tsx src/ui/__tests__/shell.test.tsx src/audio/__tests__/audioManager.test.ts
git commit -m "feat: add Hustle Sprint UI, audio wiring, Telegram shell and App integration"
```

### Task 20: Browser E2E, accessibility/responsive checks, README, and final verification

**Files:**
- Create: `e2e/helpers.ts`, `e2e/gameplay.spec.ts`, `e2e/sprint.spec.ts`, `e2e/resilience.spec.ts`, `e2e/accessibility.spec.ts`
- Modify: `README.md` (append Playable MVP section while keeping upstream content), `playwright.config.ts` if needed for channel fallback
- Test: all E2E specs + `npm run verify`

**Interfaces:**
- `e2e/helpers.ts`: `gotoFresh(page, opts?)` clears localStorage via `addInitScript` or `page.goto` then `evaluate(localStorage.removeItem('market-hustle:save:v1'))` + reload; `seedSave(page, save)` uses `page.addInitScript` to set `localStorage.setItem('market-hustle:save:v1', JSON.stringify(save))` only if absent; `makeE2eSave(now, overrides)` produces valid `SaveV1` with daily/dayKeys matching current real local date (or Playwright clock-installed date) and deterministic seed; `collectConsoleErrors(page)` fails on `console.error`/`pageerror` except known non-blocking audio autoplay warnings (assert none related to app). Use system Chrome channel by default (`channel: 'chrome'`), with config/env override `PW_CHANNEL=msedge` documented; no browser downloads in normal path.
- E2E clock strategy: use `page.clock.install({time: new Date(2027,0,5,12,0,0)})` before app load where deterministic timers/dates matter, and `page.clock.fastForward(ms)`/`runFor(ms)`; for real-flow tests use real clock. After reload with Playwright clock, seeded dayKeys must match clock local date (construct fixture with same local date or let fresh save roll).
- `gameplay.spec.ts` MUST cover:
  1. First-run onboarding: three steps visible, Next/Back/Skip, skip marks completed (reload no onboarding); tap hint visible/dismiss; tap button, stage canvas pointer tap, and Space/Enter keyboard tap earn coins (Space on focused button does not double); buy Street Stand ×1 after coins; buy modes ×10/Max gating with seeded rich save; unlock locked tier condition text. Replays onboarding from More → How to Play closes with Close and does not clear completion.
  2. Preview Tools: set ×100, tick/read income growth faster than ×1; `Simulate 8h away` opens “Preview simulation” offline modal, world paused behind modal (coins unchanged), Collect credits expected haul and hauls counter; boost time/cooldown behavior with seeded boost active/cooling fixture.
  3. Simulated ad: seeded eligible save; click Watch Ad opens the modal with heading “Simulated preview ad”; close it via the “Cancel simulated ad” button before 5s → cancelled, no RP/boost/cooldown/watched change; start again, fast-forward the clock 5000ms → overlay closes automatically, Preview RP +10, boost +60min, cooldown is active and the disabled reason shows remaining seconds; seeded daily-cap, storage-full, and cooldown fixtures each show their disabled reason and message (reason precedence and active-ad denial are unit-covered). Reload persists RP/boost/ledger/counters.
  4. Daily/streak/goals: seeded save with claimable tap goal and streak yesterday cycle 2 → Daily tab claim goal +5 Preview RP, claim streak +10, buttons become claimed/disabled; Crew tab claim ready set bonus +25 and achievement +20/100, badges clear; verify RP total matches ledger sum displayed in HUD.
  5. Relocation: seeded save relocationCount 0 with `cityLifetimeCoins >= target` and stay bonus at 2× → RelocationBar ready; open Relocate modal shows destination Amberfield, base +25%, stay +30%, total +55%, threshold; Confirm → city name Amberfield, art canvas atlas changes (sprite/aria label), coins/levels/cityLifetime zero, permanentBonusPct +55, staff/RP/daily retained; subsequent Frostmere fixture shows `Frostmere II` naming after relocation 6; new-tier names/icons show.
  6. Hustle Sprint: from the Sprint tab intro start a run → Round 1 intro shows bankroll/quota → Start Round 1. For **loss**, start Round 1 and advance the Playwright clock 60,000ms without earning the quota → lost modal shows failed round 1 and score/best score; `save.sprint.roundsPlayed` and `daily.counters.sprintRounds` increment once, while `wins`, `stage`, and `winningDays` stay unchanged; Retry starts a new run at Round 1 intro at the same persistent stage. For **win**, use a deterministic UI helper driven by the Playwright clock: click the accessible Sprint tap button 10 times in one batch (fast DOM `.click()` calls inside `page.evaluate`, exercising the real React handlers), then advance 1000ms with `page.clock.runFor(1000)` so the 100ms tick consumes exactly 1s of real round time and the 10-tap window rolls over; repeat for 60s per round, clicking affordable Buy (×1/×Max) controls between batches using the same shared buy-mode controls. Clear all three stage-1 rounds; verify round_clear → Start Round 2 → won modal: stage 2, wins 1, `winningDays` contains today’s local date, best score equals the final run score, Mechanic unlocked, Sprint achievements claimable in Crew, View Achievements lands on Crew→Achievements, Back to City lands on Upgrades. Because main idle income still accrues per §4.4 while any Sprint screen is open, run the exact-isolation check from a **zero-main-income fixture** (no owned businesses): Sprint taps/buys add no main coins, RP, boost, or achievement claims, the only main-side changes being the win’s Mechanic auto-unlock and achievement-ready state; also assert main coins never receive Sprint earned amounts. Pause via the Pause button and resume via Esc; then pause → Restart Run resets to Round 1 intro at the same stage, and pause → Quit to City returns to Upgrades, neither updating records. Hide the page during a timed round (override `document.visibilityState` to `'hidden'` and dispatch `visibilitychange`, or use a second page/CDP lifecycle) → auto-pause modal appears and the Sprint timer stays frozen when visible again; refresh mid-run → run is discarded with no record/counter change. A stage-2 seeded save shows the harder Round 1 quota `318` (`ceil(300 × 1.06)`).
  7. Persistence/recovery: buy a business and toggle a setting → reload shows both persisted and no onboarding; corrupt JSON in localStorage → reload shows the corrupt-reset status/toast and fresh onboarding, and the backup key contains the raw corrupt text. Storage-unavailable (immediate banner): `addInitScript` overrides both `Storage.prototype.getItem` and `Storage.prototype.setItem` to throw (`SecurityError`/quota error) → the app loads fresh in memory and the `role=\"alert\"` banner “Storage unavailable — progress won’t be saved this session” is visible without any prior user action; tapping/buying still updates on-screen values; reloading under the same override starts fresh again (nothing was saved). Also cover the write-only failure where only `setItem` throws (load/seed normally, then make a purchase or settings change): the banner appears once persistence is attempted and gameplay continues in memory. Clearing the banner after a later successful retry is unit-covered. Silent-load no-double-credit: seed a save with positive income, `meta.lastSeenAt` 30s before the installed Playwright clock time, active boost, and positive boost cooldown; on load there is no offline modal, the sub-60s coins and boost/cooldown burn are credited silently once and written synchronously to storage (`lastSeenAt` becomes now); reloading immediately at the same fake time credits nothing further or re-burns boost, and reloading after advancing the clock 30s credits/burns only that new 30s. New Game: toggle one setting (e.g. SFX off) with Music/Reduce Motion seeded differently, open More → New Game… → confirm dialog; confirming resets coins/levels/city progress/RP/staff/achievements/Sprint/daily/onboarding and seed, preserves all three settings, opens fresh onboarding, and the next ledger entry uses `nextEntryId` 1; Cancel changes nothing.
- `sprint.spec.ts`: holds scenario 6, including win/lose/pause/hidden/refresh. For the main-state isolation assertion, use a zero-main-income seeded fixture and compare persisted main-game fields before and after (read localStorage; ignore only timestamps `lastSavedAt`/`lastSeenAt` and the Sprint/daily-Sprint record fields): Sprint play may change only `save.sprint`, `daily.counters.sprintRounds`/`sprintWins`, Mechanic unlock, and achievement-ready records. A separate positive-income case asserts main coins increase only by §4.4 idle accrual over the known fake-clock elapsed time during Sprint and never by Sprint earned/tap/buy amounts. Use a 120s test timeout for the win loop and drive tap/buy clicks via fast DOM `.click()` calls inside `page.evaluate` so the loop completes quickly.
- `resilience.spec.ts`:
  8. Telegram shell smoke: `page.addInitScript` defines `window.Telegram={WebApp:{ready, expand, setHeaderColor, setBackgroundColor, BackButton:{show, hide, onClick, offClick}}}` with a call log; load the app and assert `ready`/`expand`/color calls; BackButton starts hidden on Upgrades; switch to Daily via its tab → `show` called; invoke the stored click handler → returns to Upgrades; with a seeded relocation-ready save open the Relocation modal → handler dismisses the modal; start a Sprint round into `playing` → handler opens Pause (Pause modal visible); without any `window.Telegram` the app loads and plays normally.
  9. Assets/audio: `request` responses for `/art/{common,staff,customers, six cities}.{json,png}` (use fetch list) and `/audio/music/{base,groove,lift,sprint}.ogg` return 200 with non-empty bodies; toggle SFX/Music off/on in More/HUD and ensure aria-checked/pressed, reload settings persist; no console errors from audio; assert HUD boost/music controls states. (Canvas non-zero backing store in responsive test.)
  10. Responsive/visual: for viewports `360×640`, `390×844`, `768×1024`, `1280×800`, `1440×900` load a seeded save with some progress + normal UI; assert `document.documentElement.scrollWidth <= window.innerWidth + 1` no horizontal overflow, main HUD/tab controls visible, canvas has width/height >0 and CSS size matches integer multiple (360/540), bottom tab bar visible on <1024 with safe-area padding. Before each screenshot wait for `document.fonts.ready`, atlas loads and canvas draws (no stage fallback panel; canvas backing store non-zero), and use `animations: 'disabled'` or wait for transient feedback to settle; save each to `tests/screenshots/viewport-<w>x<h>.png`; also capture Desktop Upgrades and Sprint intro for review. Assert reduced-motion class/behavior by emulating `reducedMotion:'reduce'` and toggling the setting. Do not compare golden images automatically; screenshots are reviewed manually/agent-inspected.
  11. Axe smoke: `new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()` on fresh onboarding, main Upgrades, Daily, Crew (both segments), More, Sprint intro, relocation/offline/ad/pause modals (seeded fixtures); assert no `violations` with impact `critical` or `serious`; record lower-impact issues known if any (fix all practical). Keyboard-only smoke: Tab into onboarding buttons, skip, arrow through tabs, Enter/Space buy/tap, Esc modal behavior; focus trap/restoration asserted.
- `accessibility.spec.ts`: holds axe/keyboard tests.
- Browser E2E note: any flaky real-time cooldown/timer tests must use `page.clock` or seeded fixtures, never long sleeps. Run serial/fullyParallel false only where clock/localStorage conflicts require; prefer isolated contexts per test.

**Steps:**
- [x] **Step 1: Write E2E helpers and specs first**

Implement all scenarios listed above with accessible role/name locators (`getByRole`, `getByLabel`) and stable `data-testid` only where unavoidable. Make tests independent and fast; use Playwright clock/fixtures. Capture `page.on('console')` and `page.on('pageerror')` in each test and assert no errors after filtering known non-app noise. Set `test.describe.configure({mode:'serial'})` only per file if needed; ensure localStorage seeded via `addInitScript` before `goto('/')`.

- [x] **Step 2: Run E2E and fix product/test issues**

Run: `npm run test:e2e`. Expected: initially failures reveal selector/behavior gaps; fix product code (preserve spec) or test timing until all pass. For Chrome channel failure, run `PW_CHANNEL=msedge npm run test:e2e` (PowerShell `$env:PW_CHANNEL='msedge'; npm run test:e2e`) and document the chosen system browser. Ensure the Vite dev server produces no console errors; add an inline SVG favicon to avoid a favicon 404, and filter only known non-app noise (never app errors).

- [x] **Step 3: Review screenshots and manual audio**

Inspect screenshots at `tests/screenshots/` with the image reading tool: check layout, hierarchy, contrast, no overlap/truncation, pixelated art at integer scale, warm cream/gold/teal/brick style, no generic dashboard look; adjust CSS and re-run E2E so screenshots are current. Play music/SFX manually via `npm run dev` in Chrome/Edge (and/or inspect audio with `ffplay`/browser): confirm all four Oggs load/decode, main layers start in sync, groove/lift activation states (base only, +groove, +lift), Sprint crossfade down/up, no clipping at bus limiter, SFX sounds distinct and toggles mute, reduced-motion disables movement. Record manual check as performed by the executing agent/human partner (do not claim listening if not actually heard; if audio cannot be auditioned in the environment, flag it explicitly for the user to listen and mark as pending rather than passed).

- [x] **Step 4: Update README with Playable MVP section**

Append a clearly marked “## Playable MVP (local browser build)” section after upstream intro/context (keep upstream concept/design sections intact): what the game is / current scope; quick start `npm install`, `npm run dev`, build/preview; test commands `npm run verify`, `npm run test:e2e` and browser channel note; controls (tap button/stage/Space/Enter, 1–5 tabs, arrows, Esc modal rules); features list; explicit preview-only disclaimers (“Preview RP has no cash value/withdrawals/redemption; reward ads are simulated previews with no real ad network; no backend/accounts/cloud saves/real payouts; local save key and localStorage behavior; New Game resets progress keeping SFX/Music/Reduce Motion”); Telegram optional cosmetic shell note; music provenance (`music/README.md`, music-skill MIT, original tracks, Ogg mapping, bus limiter) and art provenance (CC0 pack from `market_hustle_art.zip` copied unmodified to `public/art/`); links to `docs/superpowers/specs/2026-12-23-market-hustle-mvp-design.md`, `music/README.md`, `docs/superpowers/plans/2026-12-23-market-hustle-mvp.md`; known limitations (no real ads/RP value, local-only save, Telegram cosmetic, Sprint calibration constants if tuned). Also mention `audio/music` starts after first gesture, music/SFX toggles in HUD/More.

- [x] **Step 5: Final quality gate and evidence**

Run: `npm run verify` then `npm run test:e2e`. Expected: both pass with zero failures; collect counts/timing and screenshot list. Verify `git status --short` has no unintended files, original zips unchanged/ignored, no test artifacts/screenshots staged, public assets present. Run `npm run preview` smoke (`npm run build` already done; optionally curl/preview once) and `npm run dev` manual smoke. Check `git diff --stat` for accidental edits to upstream docs/spec (spec untouched). Record final verification results in the completion response (not as claims without command evidence), including any manual audio/listening pending items, and note known limitations. Ensure `music/README.md` and root README links valid. Add any Sprint tuning evidence to the “Calibration record” below if constants changed.

- [x] **Step 6: Commit**

```bash
git add README.md e2e playwright.config.ts src package.json public music docs/superpowers/plans/2026-12-23-market-hustle-mvp.md
git commit -m "test: add E2E coverage, accessibility/responsive review and MVP documentation"
```

---

## Calibration record

Task 9 tuning (only `SPRINT_BASE_QUOTAS` changed; `SPRINT_ROUND_RAMP` stayed `[1, 1.05, 1.1]`, and `SPRINT_STAGE_STEP = 0.06`, the bankrolls and the 60s round were untouched):

- Before: `SPRINT_BASE_QUOTAS = [300, 6_500, 1_100_000]` (stage-1 quotas 300 / 6_825 / 1_210_000).
- After: `SPRINT_BASE_QUOTAS = [100, 500, 80_000]` (stage-1 quotas 100 / 525 / 88_000; stage-5 quotas 124 / 651 / 109_120).
- Competent bot, 2 taps/s, earned per round (stage-independent): 136.225 / 723.8 / 124_234.5, finalScore 125_094.525. Against the old quotas it failed round 1 (136.225 < 300), so rounds 2-3 were never simulated and the stage-headroom band could not exist.
- Naive bot, 1 tap/s, stage 1: earned 65.625 in round 1 against quota 100, so it still fails immediately (calibration requires at least one failed round).
- Stage-5 competent slack: 12.225 / 72.8 / 15_114.5, all positive, so stages 1-5 all clear and the slack strictly shrinks with each stage (quota grows 6% additively per stage while bot earnings are stage-independent).
- Reason: the spec quotas were unreachable for the brief's fixed bot rules (x1 purchases, 200 buys/step, 120 or 60 taps), so only the allowed quota constants were rescaled; every dependent exact-quota expectation in `sprint.test.ts`, `config.test.ts` and the calibration numbers in `sprintBot.test.ts` were updated.

## Manual verification record

Record during Task 20: commands run and pass/fail counts; screenshots reviewed; manual music/SFX/visual checks performed or explicitly marked pending for the human partner (with reason); known limitations.

**Task 20 execution record (2026-12-24):**

- `npm run verify` → PASS (typecheck, lint, unit/component **669 tests / 40 files**, production build). One pre-existing visual defect found by screenshot review was fixed: `formatCompact` rendered raw float tails for values < 1000 (e.g. `53.50250105473703 coins`); sub-1000 values now round to 3 significant digits (`src/game/format.ts`), with unit tests and boundary promotion of `[999.5, 1000)` to `1K` added in round-1 review fixes.
- `npm run test:e2e` → PASS **58/58** (gameplay 22, sprint 8, resilience 13, accessibility 15) on the system **Chrome** channel (`PW_CHANNEL` override to `msedge` supported but not needed). First full parallel run had 2 load flakes (retry/total timeouts), fixed via a 60s default test timeout and tighter assertions; final run is clean.
- Axe (WCAG 2.0 A/AA; `withTags(['wcag2a','wcag2aa'])`) across onboarding, Upgrades, Daily, Crew (both segments), More, Sprint intro, and relocation/offline/ad/pause modals: **0 violations of any impact** on all 11 screens. Widening to WCAG 2.1 tags was piloted and currently reports `label-content-name-mismatch` (serious) on existing aria-labelled controls; kept as a documented future a11y improvement rather than claiming 2.1 coverage.
- Screenshots captured to `tests/screenshots/` (gitignored, not committed): viewports 360x640, 390x844, 768x1024, 1280x800, 1440x900 plus Desktop Upgrades and Sprint intro; every capture was visually inspected by the executing agent. Found and fixed the float-tail formatting defect; re-captured after the fix. Transient staff-unlock toasts are waited out before capture so shots are not taken under overlays. Remaining visual notes: the stage has a large empty sky area above the building (by design/integer scaling), everything else laid out without overlap or truncation at all five viewports.
- Audio: all four Oggs verified over HTTP (200, non-empty) and by in-browser `decodeAudioData` (positive durations); HUD/More toggles and persistence are E2E-covered. **Manual listening (layer balance, crossfades, limiter clipping by ear) is PENDING for the human partner** — the agent cannot audition audio in this environment and does not claim to have heard it.
- Production `npm run preview` smoke: index 200 with app title, `base.ogg` 200 (2,055,808 bytes); server stopped afterwards.
- Known limitations unchanged from the README: no real ads/RP value, local-only save, Telegram cosmetic shell, calibrated Sprint quotas (stage-1 100/525/88,000).
- Round-1 review fixes (final re-verification): strengthened the paused Preview simulation modal check to advance paused fake time and require exact unchanged coins; replaced the Sprint isolation subset check with a full-save deep diff stripping only timestamps, Sprint/daily-Sprint records and the allowed Mechanic unlock; added `formatCompact` float-tail/boundary unit tests; corrected axe scope wording to WCAG 2.0 A/AA. Re-ran `npm run verify` (669/669 unit tests, 40 files, build OK) and `npm run test:e2e` (58/58, ~5.9m, system Chrome). Manual audio listening remains pending for the human partner.
- Whole-branch review (`094e7a9..28b057c`): **Approved**, 0 Critical / 0 Important / 6 Minor. Final fix wave applied: README dev URL corrected to `http://127.0.0.1:4173` and Sprint quota wording now includes the round ramp; removed the unconditional `@media (prefers-reduced-motion: reduce)` CSS block so a persisted "Reduce Motion = Off" wins over the OS preference (first-run default still seeded from `matchMedia`), with computed `transitionDuration` assertions in S10; clarified New Game modal reset/kept-settings copy and its unit test; added a top completion-status note to this plan; removed an unused E2E import. Post-fix-wave `npm run verify` → PASS (669/669, 40 files, build) and `npm run test:e2e` → PASS **58/58** (9.8m, system Chrome, axe 0 violations on all 11 surfaces; one earlier full run hit a load-induced 60s timeout on the relocation axe test that passed alone in 21.9s). Remaining documented minor: simulated-ad countdown keeps running while the tab is hidden and can reward before offline settlement; WCAG 2.1 `label-content-name-mismatch` on existing aria-labelled controls; per-task deferred minors in the SDD ledger.
