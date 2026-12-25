# Market Hustle — Pack-Driven Pixel UI Redesign and Meta Features Design Specification

**Date:** 2026-12-25
**Status:** Approved in brainstorming; ready for implementation planning
**Supersedes (where it differs):** `2026-12-23-market-hustle-mvp-design.md` on UI presentation and the exclusion of story chapters, seasons, and rankings. All other MVP rules (economy, Sprint, ads, RP ledger, save resilience, accessibility) remain in force.
**Source of truth for concept:** upstream `README.md` and `docs/design-document.md`. Where this spec intentionally differs (local-only services, Preview RP, no real payouts/ads), this spec governs.

## 1. Context and goal

The playable MVP shipped with a hand-built Tailwind card interface and wired only a small subset of the supplied CC0 art pack (`market_hustle_art.zip`). Background layers were looked up in the wrong atlas (`common`) and silently never rendered, and most of the pack — 9-slice panels/modals, buttons, toggles, tabs, bars, icons, story scenes, season banner, rank/podium/trophy — was unused. Story chapters, seasons, and leaderboards were also excluded from the MVP.

This change makes the supplied art pack the design system of the game and turns the cut meta features into real, local-only features:

- **Full pack-driven pixel UI** across every screen: the pack's atlas sprites define panels, buttons, tabs, toggles, bars, icons, typography, and backgrounds. Real DOM controls remain underneath for accessibility, keyboard, and tests.
- **Full-screen city backdrop**: the current city's background layers, hero building, customers, and effects fill the viewport behind the UI; switching cities changes the whole scene.
- **Story, Seasons, and Rankings** become real features: six milestone-unlocked story cards, local four-week seasons with goals/rewards/history, and local Season + Sprint ranking boards with deterministic rivals. Data sits behind async-capable provider interfaces with local offline adapters (backend-ready seams).
- **Every sprite in the pack is visibly used** and mapped to a surface in an audited asset registry, enforced by a test.
- **Existing saves migrate losslessly** in place.
- **Core economy and rules are unchanged**: income, upgrades, relocation, ads (simulated), offline earnings, Sprint quotas/timers, daily goals/streak, staff perks, and Preview RP labeling work exactly as before. New features add meta progression and presentation only.

**Non-goals:** no backend, accounts, cloud saves, network code, real ad SDK, real payouts, wallets, or real-money value. RP remains **Preview RP** with no monetary value. No gameplay balance changes to income, costs, ads, or Sprint.

## 2. Visual system and asset coverage

### 2.1 Full-screen city scene

- A `CityBackdrop` replaces `CityStageView` as a fixed full-viewport, interactive scene behind all screens.
- It draws the current city atlas at integer pixel scale (2x/3x with crop or edge fill; verified at 360x640, 390x844, 768x1024, 1280x800, 1440x900 and mobile): `bg_sky`, `bg_skyline`, `bg_midground`, `bg_ground` from the **city** atlas (fixing the wrong-atlas bug), then the hero building (`locked`/`idle`/`flash`), customers, bubbles, tap bursts, welcome banner, coins/items, and `city_wipe` on relocation.
- A unit test must prove the background layers are drawn from the **city** atlas (not `common`), and E2E must verify the background art is actually visible via pixel sampling.
- On Upgrades/Sprint, tapping the scene still earns coins. The gold tap button and HUD are layered over the scene in sprite frames.
- Splash/static/error fallback behavior carries over from the existing stage; reduced motion stops animation (static frames).
- The backdrop pauses when the tab is hidden and when the phase is not idle; a single animation loop is used.

### 2.2 Sprite UI kit (replaces Tailwind card chrome)

Real DOM `<button>`, `<input>`, and headings stay underneath for accessibility; the art supplies frames, state visuals, and decoration.

- `SpritePanel`: `panel_9slice` for cards/panels; `modal_9slice` for dialogs; `toast_9slice` with `toast_ok`/`toast_warn` for toasts.
- `SpriteButton`: `button_normal`, `button_pressed`, `button_disabled`, `button_glow` for primary CTAs; keeps keyboard focus rings and AA contrast.
- `SpriteTabs`: `tab_bg_on`/`tab_bg_off` with the five tab icon pairs (`tab_business`/`tab_business_off`, `tab_goals`/`tab_goals_off`, `tab_ranks`/`tab_ranks_off`, `tab_staff`/`tab_staff_off`, `tab_wallet`/`tab_wallet_off`).
- `SpriteToggle`: `toggle_on`/`toggle_off`.
- `SpriteBar`: `bar_frame` + `bar_fill_green`/`bar_fill_blue`/`bar_fill_ember`, `cap_meter`, `timer_ring`, `wait_pips`, `cap_full_pulse`.
- Icons/status sprites have explicit homes: `coin`, `rp`, `icon_sleep`, `icon_wallet`, `icon_crew`, `icon_watch_ad`, `boost_x2`, `boost_hours`, `goal_done`, `goal_empty`, `chest_closed`, `chest_open`, `flame_1..3`, `streak_freeze`, `cust_heart`, `trophy`, `podium`, `rank_1..3`, `season_banner`, `chapter_card`, `story_*`, `truck`, `levelup`, `badge_*`, `staff_*` with `staff_frame_common`/`rare`/`epic` and `perk_*` composited using the offsets in `staff.json` (card 24x32, staff at 4,3, perk at 14,22), and the five per-city business icons.
- Upgrades cards show each business's full 64x64 building sprite (`_locked`/`_idle`/`_flash` on purchase) with its icon badge, so every tier's art in every city is visible, not only the current hero building.

### 2.3 Typography

- The pack's 5x7 pixel font (`font_*` glyphs) is used for headings, HUD counters, tab labels, buttons, and short labels; rendered through `PixelText` with real-text accessibility fallback.
- Plus Jakarta Sans remains for sentences, rules, help text, and any text the glyph set cannot render; JetBrains Mono may remain for numeric log/table text where helpful.
- A font corpus test renders every glyph in the font set so no glyph is unused.

### 2.4 Asset registry and audit

- `src/art/assetUsage.ts` maps every sprite name in all seven atlases (common: 177; each of brightport, amberfield, neon_heights, pinevale, duskhaven, frostmere: 28) to the surface(s) where it appears in the game.
- A unit test reads all seven atlas JSON files and fails if any sprite lacks a mapping (or a mapping names a nonexistent sprite).
- `docs/asset-usage.md` is the human-readable table (sprite → surface → how it is shown) used for review.
- Serving all 345 sprites means every city atlas and the common atlas are exercised in the running UI; textures unused in a given session still count as mapped because the surface exists for them (e.g., each city's buildings appear when that city is current; city `bg_*` layers appear in that city).
- Copied art files in `public/art/` and the original zip remain unmodified; generators, `asset_log.csv`, and other non-runtime files in the zip are not copied into the app.

### 2.5 Accessibility and motion

- Existing keyboard/focus/axe WCAG 2.0 A/AA behavior stays intact on all existing and new screens.
- Sprite backgrounds are decorative; labels remain real DOM text; focus rings stay visible over sprites.
- Reduced motion: `city_wipe`, `tap_burst`, customer walk, flames, pulses, and other decorative animation render static frames. Reduce Motion is a persisted user setting that still overrides the OS default.
- Text contrast over city art is protected by solid/opaque panel backing.

## 3. Story, Seasons, Rankings, navigation, and saves

### 3.1 Navigation

- Bottom tabs stay: **Upgrades, Daily, Sprint, Crew, More**.
- **More** becomes a hub with six large sprite cards: **Story, Seasons, Rankings, Preview Tools, Settings, New Game**.
- Tapping Story, Seasons, or Rankings opens a sub-screen inside More with a sprite Back button; Preview Tools, Settings, and New Game keep their current behavior/entry points.
- `getBackDecision` and Esc/Telegram BackButton return from a sub-screen to the hub first (then close dialogs/tabs per existing rules). Focus moves to the sub-screen heading on open and returns to the activating hub card on close.

### 3.2 Story — six milestone-unlocked illustrated chapters

Reading only; no economy or reward changes. Each chapter shows `chapter_card` with its `story_*` scene at 2x at (32,13), the title on the plate at y=91, and a short paragraph below.

| # | Chapter | Scene | Unlock condition |
|---:|---|---|---|
| 1 | Empty Pocket | `story_empty_pocket` | Unlocked from the start |
| 2 | First Stall | `story_first_stall` | First business level bought |
| 3 | First Hire | `story_first_hire` | First staff unlocked |
| 4 | Moving Day | `story_moving_day` | First relocation |
| 5 | First Branch | `story_first_branch` | Own any city's 4th business tier (tier 3) |
| 6 | Skyline | `story_skyline` | Own an HQ Tower (tier 5) in any city |

- Unlocks are derived from existing save progress (including `bestLevelByTier` so relocation does not relock them) and are permanent.
- Opening a chapter marks it read (`story.readIds`) and removes its **NEW** badge.
- Locked cards show the chapter title and its unlock hint; opening a locked chapter is not possible.
- Short chapter copy is written in the project's plain voice; Preview RP and in-game context only, no real-money claims.

### 3.3 Seasons — local four-week seasons

- Fixed 28-day seasons from a constant epoch (UTC day boundaries); each save stores the current season index, points, claimed goal IDs, claimed tier IDs, season counters, and history.
- The Seasons screen header shows `season_banner`, season number, and a countdown to season end.
- **Auto-earned season points** (main game only for daily/achievement/relocation; Sprint counts from real runs):

| Action | Points |
|---|---:|
| Daily goal claimed | +5 each |
| Daily streak claimed | +10 |
| Sprint round cleared | +10 |
| Sprint won | +30 |
| Achievement claimed | +15 |
| Relocation | +25 |

- **Three season goals per season**, templates rotated by season index (claim daily goals / clear Sprint rounds / claim achievements / relocate). Claiming pays Preview RP (10 / 15 / 20) into the existing ledger as `engagement` with a distinct source and adds bonus season points (25 / 35 / 50).
- **Six reward tiers** at 20 / 50 / 100 / 175 / 275 / 400 points. Claiming pays 5 / 10 / 15 / 20 / 25 / 35 Preview RP (`engagement` ledger entries); `chest_closed`/`chest_open` show claimable vs claimed. Tier claims are explicit per-tier actions in order; a tier must be reached to claim.
- **Rollover:** when a save loads or a day rolls into a new season (or the Season screen opens), the previous season is archived (index, final points, final rank, rank reward) and current progress resets to the new season index. Final rank pays Preview RP automatically: 1st = 100, 2nd = 60, 3rd = 40, 4th–10th = 20, outside top 10 = 0; ledger source names the season and rank (e.g. `Season 3 rank #2`).
- Season history is kept in the save (bounded list; at least the most recent 12 seasons) and shown on the Seasons screen.
- New Game resets season state and history.

### 3.4 Rankings — local rivals with backend-ready providers

- The Rankings sub-screen has two boards: **This Season** and **Sprint Best**.
- **Season board:** the player's current season points versus 9 deterministic local rivals whose scores progress across the season (seeded by season index, increasing with elapsed season time). Final rank determines the rollover reward.
- **Sprint board:** the player's all-time `sprint.bestScore` versus 8 deterministic rivals (fixed seed).
- Top 3 are presented with `podium`, `rank_1..3`, and `trophy`; the full ten-row list highlights the player. The player's current placement is also shown on the Seasons screen.
- Rank ties are broken deterministically (player listed after an equal rival score unless specified otherwise in `ranking.ts`; documented and tested).

### 3.5 Save migration

- Same save key `market-hustle:save:v1` and `version: 1`.
- New `story` and `season` slices are additive. Old saves missing them normalize to defaults: season initialized at the current index with 0 points and empty history; story unread.
- Every existing field (coins, levels, relocation, city, RP ledger, daily/streak, staff, achievements, Sprint, settings, onboarding) is preserved; existing normalization/clamping rules still apply.
- New Game creates fresh `story`/`season` defaults and keeps SFX/Music/Reduce Motion.
- Season rollover persistence pays rank rewards exactly once even if the app closes between rollover and save.

## 4. Architecture

### 4.1 Pure game modules (`src/game/*`, no DOM/clock/storage/React)

- `story.ts`: chapter definitions (id, title, scene, paragraph, unlock predicate), unlock checks from save progress, read-marking transitions.
- `season.ts`: 28-day season math (`seasonIndexForDay`, start/end, countdown), point rules, season goal templates/counters, tier definitions and claim transitions, rollover/archive + rank reward calculation, all transitions pure and clock-injected.
- `ranking.ts`: deterministic rival generation and score curves for the season board, fixed rivals for Sprint, shared placement/sort/tie-break helpers.
- Existing modules (`economy`, `sprint`, `daily`, `staff`, `achievements`, `save`, etc.) keep their behavior. The store calls one pure season action helper at the exact successful transition points (daily goal claim, streak claim, achievement claim, relocation, Sprint round clear/win) so points cannot double-count.

### 4.2 Types and save

- `src/game/types.ts`: `SaveStory`, `SaveSeason`, season goal/tier/history types added to `SaveV1`; `SeasonPointsAction` union; `GameEvent` additions only where UI/store needs them (e.g. season goal/tier claimed, chapter read).
- `src/game/save.ts`: defaults, migration/defaulting for missing slices, validation/clamping of new fields, history bounds, claimed-ID validation against known season goal/tier IDs; `newGameSave` resets new slices and keeps settings.

### 4.3 Store integration

- Season progress recorded through one pure reducer invoked from successful transitions listed in 3.3; rollover checked on load, day roll, and Season screen open; rank reward appended to RP ledger and recorded in history atomically within the save update.
- Story read/unlock state persisted; unlocking is derived, marking read is an event.
- Store exposes selectors/state needed by the new screens and providers.

### 4.4 Providers

- In `src/platform/` (or `src/services/`): async-capable `SeasonProvider` and `RankingProvider` interfaces with local offline adapters wrapping the pure modules and store save data.
- UI consumes providers through hooks with loading and unavailable/error states (local adapters resolve quickly; tests cover the states). No network code.

### 4.5 Sprite kit and backdrop

- `src/ui/kit/`: `SpritePanel`, `SpriteButton`, `SpriteToggle`, `SpriteTabs`, `SpriteBar`, `SpriteIcon`, `SpriteStaffCard`, `SpriteModal`, `SpriteToast`, `CityBackdrop` as described in section 2.
- 9-slice geometry, atlas-loading fallbacks, integer scaling, and `image-rendering: pixelated` are shared; existing atlas loader (`src/art/*`) is reused and fixed (backgrounds from city atlas).
- Existing CSS tokens may remain for layout/spacing and body text, but card/button/tab/modal/toast chrome comes from the sprite kit.

### 4.6 Screens

- Reskin `AppShell`, HUD, all five tabs, Sprint mode, onboarding, offline/ad/relocation/pause/win/lose/new-game dialogs, toasts, and error boundary.
- `MoreTab` becomes a hub with sub-view state (`moreView`), Story detail (chapter id), Seasons, and Rankings screens; wired into Esc/BackButton/`getBackDecision`, focus management, and tab switching resets as before.
- Existing business logic calls and Preview RP labels are unchanged.

## 5. Verification

### 5.1 Unit/component tests

- Story: each unlock condition true/false, permanence via `bestLevelByTier`, locked chapter cannot open, reading marks read and clears NEW, New Game resets.
- Season: season index math at boundaries, countdown, each point source increments once (no double-count, including Sprint round clear vs win), goal template rotation, goal claim RP + bonus points once, tier claim order/eligibility/RP once, rollover archives once and pays correct rank reward, rollover on load/day roll, history bounds, New Game reset.
- Ranking: determinism for a given season index, monotonic rival progress over elapsed days, Sprint board fixed, placement/tie-break, top-3 podium selection.
- Save: migrating a pre-change save without `story`/`season` preserves all fields and adds defaults; invalid new fields are clamped; round-trip stable.
- Providers: local adapters and loading/error states in UI hooks.
- Sprite kit/backdrop: 9-slice geometry, button/toggle/tab states, city atlas backgrounds drawn (not `common`), integer scaling, reduced-motion static frames, existing fallbacks.
- Asset registry: every sprite in all seven atlases mapped; no unknown names; font corpus covers every glyph.
- Existing 669 unit tests updated for the new DOM/structure without weakening assertions.

### 5.2 E2E (Playwright, system Chrome/Edge)

- Update existing scenario groups for More-hub navigation and sprite controls.
- New coverage: Story lock/unlock/read; Seasons earn points, claim goal/tier, rollover + rank reward, history; Rankings both boards, deterministic rivals, podium; backdrop/city switching with background pixel sampling; every sprite surface reachable via a smoke/navigation path or atlas audit.
- Accessibility: axe WCAG 2.0 A/AA on all existing + new screens; keyboard/focus/BackButton behavior including More sub-screens; reduced-motion static scene.

### 5.3 Visual/manual verification

- Recapture screenshots at 360x640, 390x844, 768x1024, 1280x800, 1440x900 plus new Story/Seasons/Rankings screens and mobile; inspect them and report findings honestly (including any issues found).
- Manual audio listening remains pending for the human partner.
- `npm run verify` (unit tests + build) and full `npm run test:e2e` pass clean.

## 6. Rollout

1. Pure modules (`story.ts`, `season.ts`, `ranking.ts`), types/save migration, providers — fully unit-tested.
2. Sprite kit, city backdrop/background fix, asset registry + coverage/font tests.
3. Reskin existing shell, tabs, modals, toasts.
4. More hub + Story/Seasons/Rankings UI and store wiring.
5. E2E/a11y, screenshots, `docs/asset-usage.md`, full gates, final review, commit/merge.

## 7. Risks and mitigations

- **Pixel text/sprites hurting readability or contrast:** pixel font limited to headings/HUD/short labels; body stays sans; axe AA and focus rings enforced.
- **Full-screen canvas performance/battery:** one backdrop animation loop; pauses when hidden/inactive; static under reduced motion.
- **Scope creep in new features:** meta-only rules; core economy/ads/offline/Sprint untouched; no network code.
- **Sprite kit hiding real controls:** controls stay DOM elements; sprite layers are decorative with `aria-hidden`; axe/keyboard tests must pass on every screen.
- **Migration regressions:** additive slices with defaults; explicit old-save fixture test; existing save tests retained.
