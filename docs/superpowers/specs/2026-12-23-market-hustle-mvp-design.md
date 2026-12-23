# Market Hustle — Playable MVP Design Specification

**Date:** 2026-12-23
**Status:** Approved in brainstorming; ready for implementation planning
**Source of truth for concept:** upstream `README.md` and `docs/design-document.md` in this repository. Where this spec intentionally differs (pacing, features, disclaimers), this spec governs the MVP.

## 1. Goal and success criteria

Build a polished, playable browser MVP of Market Hustle that preserves the idle-tycoon concept while delivering a complete vertical slice:

- A complete core loop: tap → buy business upgrades → reach milestones → unlock six businesses → relocate through six fictional cities → repeat the final city indefinitely.
- A clear, optional challenge mode with explicit win/lose states: **Hustle Sprint**.
- Light meta systems: daily streak, three randomized daily goals, RP ledger, staff collectibles, achievements, local records, preview tools, and onboarding.
- Polished pixel-storefront presentation using the supplied CC0 art atlas as the hero scene, with warm, readable UI, synthesized WebAudio SFX, and original music produced offline with `music-skill`.
- Full keyboard, touch, and responsive support, accessibility basics, local persistence with resilient error handling, and an optional Telegram Mini App shell.
- Automated unit, component, and browser E2E tests plus Sprint balance simulations; manual audio/visual verification; complete setup and player documentation.

**Non-goals / explicit limits:** no backend, accounts, cloud saves, real ad network, real payouts, wallets, referrals, leaderboards, seasons, story chapters, or real-money value. RP is labeled **Preview RP** and has no monetary value or redemption. `SDT` is not integrated. The upstream prototype zip files are reference only and are not modified.

## 2. Gameplay design

### 2.1 Core loop and controls

- A single-page game with a persistent HUD, a city stage, a tap action, relocation progress, and five content tabs: **Upgrades**, **Daily**, **Sprint**, **Crew**, **More**.
- Tap inputs: the big tap button, the stage canvas/shop, or `Space`/`Enter` when focus is not on an interactive control. Every accepted tap earns coins, plays feedback, and increments main-game tap counters.
- Taps are rate-limited to **10 accepted taps per rolling 1000 ms window** in both main game and Sprint. Ignored taps earn nothing and trigger no purchase or state change. Rate limiting uses real time and is unaffected by preview speed.
- Initial state: Brightport, 0 coins, all six business levels at 0, relocation count 0, permanent bonus 0%, starter daily state, Sprint Stage 1, no staff/achievements claimed, preview speed ×1. Street Stand (tier 0) is the only tier initially available to buy.
- Main game has **no win/lose ending**. Reaching Frostmere awards the **Global Company** milestone; relocation continues indefinitely through Frostmere II, III, ….
- **New Game** in More permanently resets progress, records, staff, achievements, Sprint state, RP ledger, daily/streak state, and onboarding completion after a destructive confirmation. It creates a fresh save with a new seed, fresh first-run daily roll, and `nextEntryId = 1`, copying over only the SFX, Music, and Reduce Motion settings.

### 2.2 Businesses, costs, and income

Six business tiers exist in every city. Each city atlas supplies its own six names while the same six tiers and formulas apply.

| Tier | Brightport | Amberfield | Neon Heights | Pinevale | Duskhaven | Frostmere (all repeats) | Base cost | Base income/s per level |
|---:|---|---|---|---|---|---|---:|---:|
| 0 | Street Stand | Fruit Cart | Noodle Cart | Berry Stall | Lantern Cart | Cocoa Kiosk | 10 | 0.5 |
| 1 | Corner Shop | Seed Shop | Gadget Shop | Outfitter | Curio Shop | Knitwear Shop | 500 | 5 |
| 2 | Bakery | Cider House | Arcade Cafe | Honey House | Tea House | Soup Kitchen | 25,000 | 50 |
| 3 | Workshop | Flour Mill | Robot Lab | Carpentry Yard | Glassworks | Ice Works | 1,250,000 | 500 |
| 4 | Warehouse | Grain Depot | Drone Hub | Timber Depot | Ferry Dock | Sled Freight | 62,500,000 | 5,000 |
| 5 | HQ Tower | HQ Tower | HQ Tower | HQ Tower | HQ Tower | HQ Tower | 3,125,000,000 | 50,000 |

- **Tier availability:** tier `0` is always purchasable. Tier `i > 0` can be purchased only when tier `i - 1` (current city) is at level ≥ 25. A tier at level 0 is not owned; the first purchase buys level 1. Once bought, a tier stays available for the rest of the city.
- **Next-level cost:** `baseCost[tier] × 2^relocationCount × 1.15^level × costFactor`, where `costFactor = max(0.9, 1 − 0.05 × unlockedCostDiscountStaff)` and cost-discount staff are Baker and Mechanic. Costs may be fractional internally; comparisons allow a small floating-point tolerance. Displayed costs are formatted compactly; exact values appear in accessible labels/tooltips.
- **Bulk cost** for buying `k` levels from current level: geometric series `firstCost × (1.15^k − 1) / 0.15`, where `firstCost = baseCost[tier] × 2^relocationCount × 1.15^level × costFactor`.
- **Buy modes:** `×1`, `×10`, `×100`, and `Max`. Fixed modes purchase exactly that many levels and are disabled unless the full bulk cost is affordable. `Max` buys `floor(log(1 + coins × 0.15 / firstCost) / log(1.15))` levels, clamped to at most **1,000 levels per press**; the Max action is disabled unless at least 1 level is affordable.
- **Income per tier:** `baseIncome[tier] × level × 2^floor(level / 25) × globalIncomeMultiplier`, where `globalIncomeMultiplier = (1 + permanentBonusPct / 100) × (1 + 0.05 × cashierUnlocked)`. Income is summed over all tiers. A tier at level 0 earns nothing. Milestones occur at levels 25, 50, 75, … (income multiplier doubles at each).
- **Cashier** staff unlock is evaluated immediately; all perks activate as soon as the staff is unlocked.
- **Tap gain (main game):** `(1 + 0.05 × effectiveIncomePerSec) × (1 + 0.05 × hustleBadgeClaimed)`, where `effectiveIncomePerSec = incomePerSec × (boostActive ? 2 : 1)`. The flat 1-coin base is not multiplied by boost; the income-linked portion is. The Hustle Badge bonus applies only after the badge achievement is claimed.
- **Tap gain (Sprint):** `1 + 0.05 × sprintIncomePerSec`, with no boost, permanent bonus, staff discount/income perk, or Hustle Badge.
- **Income display:** show coins, income/s, costs, and boosts with compact formatting (`1.23K`, `4.56M`, `7.89B`, `1.23T`, `Qa`, `Qi`, `Sx`, `Sp`, `Oc`, `No`, `Dc`, then scientific notation), using three significant digits. Accessible labels carry the exact value.

### 2.3 Cities, relocation, and stay bonus

City is derived from `relocationCount`:

| `relocationCount` | City label | Atlas key |
|---:|---|---|
| 0 | Brightport | `brightport` |
| 1 | Amberfield | `amberfield` |
| 2 | Neon Heights | `neon_heights` |
| 3 | Pinevale | `pinevale` |
| 4 | Duskhaven | `duskhaven` |
| 5 | Frostmere | `frostmere` |
| 6+ | Frostmere II, III, IV, … (`roman(relocationCount − 4)`) | `frostmere` |

- **Relocation target:** `20,000,000,000 × 2^relocationCount` coins earned **in the current city** (`cityLifetimeCoins`, which only ever increases from coin gains in that city; spending coins does not reduce it). Relocation is available whenever `cityLifetimeCoins ≥ target`, regardless of current wallet balance.
- **Relocation bonus (per-city ramp):** the 1-based destination relocation number `n = relocationCount + 1` contributes `min(50, 25 + 5 × (n − 1))` percentage points: relocations 1–6 give **+25%, +30%, +35%, +40%, +45%, +50%**, and every later relocation gives **+50%**.
- **Stay/overshoot bonus:** at relocation time, add `30 × max(0, min(3, floor(log2(cityLifetimeCoins / target))))` percentage points (and `0` percentage points while `cityLifetimeCoins < target`), i.e. +30% at 2× target, +60% at 4×, +90% at 8× and beyond.
- The total awarded percentage (`base ramp + stay bonus`) is added to `permanentBonusPct`, which permanently raises income via `1 + permanentBonusPct / 100`.
- **Relocation effect:** `relocationCount += 1`, `coins = 0`, `cityLifetimeCoins = 0`, all six business levels reset to 0. Staff, staff set claims, achievements/claims, Sprint state, daily state, streak, RP ledger, settings, and lifetime records are kept.
- **Relocation confirmation modal** shows: destination city, base ramp bonus, current stay bonus and next doubling threshold, total bonus to be added, and what resets vs. what is kept.
- **Stage display:** relocation progress bar shows `cityLifetimeCoins / target`, current stay bonus, and next stay-bonus threshold. Once target is reached, the bar becomes a ready state with the Relocate action; staying longer visibly raises the stay bonus up to +90%.
- **Global Company:** reaching Frostmere (`relocationCount ≥ 5`) permanently marks the Global Company milestone and completes the corresponding achievement condition. Repeating Frostmere continues the same rules with doubled costs/targets per relocation.

### 2.4 Offline earnings

- **Cap:** `8 hours + 1 hour if Packer unlocked + 2 hours if Inventor unlocked`, maximum 11 hours.
- **Calculation:** on a real-time absence of `elapsed = max(0, now − lastSeenAt)`, earnings use the saved state at departure: current unboosted income/s (including permanent bonus and Cashier) × time, with ×2 applied for the overlapping portion where boost remains, then normal rate for the rest. Time beyond the cap earns nothing. Boost remaining always burns by the full real elapsed time (down to 0), even beyond the offline cap.
- **Normal return flow:** if `elapsed ≥ 60 seconds` and unboosted income/s > 0, hold the haul as a pending offline reward and show the Offline Earnings modal on load; coins/lifetime counters are credited only when the player presses **Collect**. While this modal is pending, main-game world time is paused and autosaves keep the pre-credit state and departure `lastSeenAt` unchanged, so refreshing or closing recomputes the same pending haul instead of losing or duplicating it. Collecting credits once and sets `lastSeenAt` to the current time. If elapsed is under 60 seconds or income is 0, credit any earnings silently during the load tick.
- **Modal contents:** time away, effective time counted, whether the cap was reached, boosted time vs. normal time, and total coins. A single **Collect** button credits the haul (adding to safe-number lifetime totals, `cityLifetimeCoins`, and daily counters) and closes the modal. Collected hauls (normal or simulated) increment the daily and lifetime `offlineHauls` counters; silent sub-60-second credit does not. The modal cannot be dismissed without collecting.
- **Simulate 8h away (preview tool):** pauses main-game world time, runs the same calculation with an 8-hour synthetic absence from the current state (including current boost), immediately burns boost/cooldown as if 8 hours passed, and opens the same modal marked “Preview simulation”. Collecting credits coins normally; `lastSeenAt` is neither rewound nor advanced by the simulation itself.
- Negative elapsed (clock skew) is treated as 0. Offline earnings never generate RP.

### 2.5 Boost and simulated reward ads

- **Reward:** each completed reward ad grants **+10 RP**, **+1 hour** of ×2 total coin income, plus **+10 minutes** if Performer is unlocked (70 minutes per ad). The ×2 boost multiplies all main-game coin income (idle, offline, and the income-linked portion of taps); it does not affect RP or Sprint.
- **Storage cap:** 3 hours. An ad is available only if `boostRemainingMs + adBoostDurationMs ≤ 3h`. Otherwise the Watch Ad button is disabled with the reason “Boost storage full”.
- **Cooldown:** 20 seconds after a completed ad ends before another ad can start. Canceled/early-closed ads give no reward and start no cooldown.
- **Daily caps:** **8** completed ads per local day before the first relocation (`relocationCount = 0`); **20** per local day from the first relocation onward (`relocationCount ≥ 1`). Caps reset at local day rollover.
- **Ad availability reasons:** daily cap reached, cooldown remaining (seconds), boost storage full, or another ad active. When multiple apply, use precedence: another ad active → daily cap reached → boost storage full → cooldown remaining (shown in whole seconds, rounded up). The button shows the active reason and is disabled.
- **Simulated overlay flow:** pressing Watch Ad creates a single-use runtime ticket and opens a full-screen 5-second overlay clearly labeled as a preview/simulated rewarded ad (no real ad network). A real-time 5-second countdown runs while the overlay is visible; the player may close the overlay or press Esc to cancel early (no reward, no cooldown). At 0 it auto-completes once with no extra claim click: the store validates the `ticketId` and unused state, consumes the ticket, closes the overlay, and applies the reward exactly once. Duplicate completion calls are ignored. Tests cover cancel, single completion, double-callback rejection, caps, cooldown, and storage cap.
- **Seam:** all ad presentation goes through a `RewardAdProvider` contract whose single `playAd()` call resolves exactly once with `'completed'` or `'cancelled'`; providers never mutate game state. The MVP uses a simulated provider backed by the overlay; an Adsgram adapter can later resolve the same outcome without changing game rules. The store creates/validates/consumes the ticket, enforces eligibility, and applies the reward. The eligibility check and boost duration are computed from staff unlocked before the ad starts; completing the ad then applies the reward and only afterward re-evaluates staff unlocks, so the ad that unlocks Performer grants 60 minutes and later ads grant 70 minutes. No Adsgram SDK is included.

### 2.6 RP ledger and settlement guard

- RP is shown as **Preview RP** (subtitle/accessible description: preview points only, not cash, no withdrawals or redemption). Balance is always the sum of ledger entries; there is no separate editable balance.
- **Ledger entries:** append-only `{ id: number, at: epochMs, type: 'ad' | 'engagement' | 'achievement', amount: positive integer, source: string }`. Entries are added only for completed ads, claimed daily goals, claimed streak rewards, claimed staff set bonuses, and claimed achievements. Claims are idempotent and guarded by stored claim state; `source` includes the unique claim key (for example `daily-goal:<date>:<templateId>`, `streak:<date>`, `achievement:<id>`, `staff-set:<setId>`, `ad`).
- **Settlement guard helper:** pure function `countedRp(ledger, monthKey, monthKeyOf = localMonthKey)` filters to entries whose local-calendar month key (`YYYY-MM`, derived from `at` by `monthKeyOf`) equals `monthKey`. It returns `{ adRp, rawEngagementRp, countedEngagementRp, countedTotalRp }`, where `adRp` is the sum of `'ad'` entries, `rawEngagementRp` is the sum of non-ad-backed `'engagement'` and `'achievement'` entries, `maxEngagement = adRp × 0.3 / 0.7`, `countedEngagementRp = min(rawEngagementRp, floor(maxEngagement))`, and `countedTotalRp = adRp + countedEngagementRp`. `monthKeyOf` is injectable for deterministic tests. This is a documented boundary for a future backend and is unit-tested (including the zero-ad case); the MVP UI displays raw ledger totals and makes no revenue or payout claims.
- New Game clears the ledger and resets `nextEntryId` to 1.

### 2.7 Daily streak

- One manual claim per local calendar day in Daily. The reward ladder doubles from +5 RP for cycle day 1 through +320 RP for cycle day 7: **5, 10, 20, 40, 80, 160, 320**.
- **Claim logic** (computed at claim time from `lastClaimDate`, `cycleDay`, and the current local date): if the last claim was yesterday, advance `cycleDay = cycleDay % 7 + 1` (day 7 → next day wraps to day 1); if the last claim was today, already claimed; if the current local date is earlier than `lastClaimDate` (clock moved backwards), block claims until the calendar catches up; if the last claim was earlier than yesterday or null, start at day 1. Reward is `5 × 2^(cycleDay − 1)`. Claiming appends an engagement ledger entry with source `streak:<dateKey>`.
- Missing a local day breaks the streak; the next claim is day 1. Day display shows the next reward or today’s claimed status. Calendar logic uses local date keys and calendar-day numbers, never 24-hour arithmetic.

### 2.8 Daily goals

- At each local day rollover (and on first run), roll **three distinct goals** from the pool below using a deterministic PRNG seeded from the save seed and local date key. Rolls are stored in the save with their targets and RP values so reloads keep the same goals for that day. Goals expire unclaimed at the next rollover.
- **Progress bracket:** `B = relocationCount + highestOwnedTierIndex`, where `highestOwnedTierIndex` is the largest main-game tier index with `bestLevelByTier[tier] > 0`, or 0 if none (range 0..5; Sprint never affects it). The bracket is computed at roll time and stored for the day. Daily targets and RP scale with that bracket.
- **Roll values:** `baseIncomePerSecAtRoll` is the unboosted main-game income/s at roll time (including permanent bonus and Cashier, excluding temporary boost). `niceRound(x)` rounds to two significant digits. The `boost_time` target is stored in milliseconds (minutes × 60,000).

| Template | Category | Difficulty | Base RP | Target at roll (bracket `B`) | Counted progress (main-game only unless noted) |
|---|---|---|---:|---|---|
| `taps` | Actions | Easy | 5 | `40 + 10 × min(B, 10)` (40–140) | Main-game accepted taps |
| `buy_levels` | Actions | Easy | 5 | `15 + 5 × min(B, 8)` (15–55) | Main-game upgrade levels bought (levels, not purchases) |
| `watch_ads` | Boost | Easy | 5 | `1 + min(2, floor(B / 3))` (1–3) | Completed reward ads today |
| `offline_haul` | Coins | Easy | 5 | `1` | Collected offline earnings hauls today (normal or simulated preview) |
| `earn_coins` | Coins | Medium | 8 | `niceRound(max(100, baseIncomePerSecAtRoll × (120 + 30 × min(B, 10))))`; `niceRound` rounds to two significant digits | Main-game coins earned today from any source |
| `boost_time` | Boost | Medium | 8 | `10 + 5 × min(B, 4)` minutes (10–30) | World-time boost-active while the app is open (not offline) |
| `sprint_rounds` | Sprint | Medium | 8 | `1 + min(2, floor(B / 3))` (1–3) | Sprint rounds completed today (win or loss at timer end; not abandoned rounds) |
| `sprint_win` | Sprint | Hard | 12 | `1` | Sprint runs won today |

- **RP reward per goal:** `baseRP(difficulty) + min(B, 10)`, where base RP is Easy 5, Medium 8, Hard 12. At B ≥ 10 each goal pays +10 over base (Easy 15, Medium 18, Hard 22).
- Each goal is claimed independently once progress ≥ target. Claiming appends an engagement RP ledger entry and marks it claimed. Unclaimed progress is kept until day end.
- Goal cards show label, progress bar, current/target, difficulty badge with icon + text, and RP reward. A claimable indicator appears on the Daily tab.
- Daily counters reset at every local day rollover and are updated only by the events listed above.

### 2.9 Staff collectibles

Staff are auto-collected when their condition is met (no manual claim), announced with a toast, and activate their perks immediately. Unlock conditions are re-evaluated after every relevant state change and on load. Each staff card shows its unlock condition progress and unlocked state.

| Staff | Set | Unlock condition | Perk |
|---|---|---|---|
| Cashier | Street Crew | 25 lifetime main-game taps | +5% coin income |
| Baker | Street Crew | Tier 1 shop (Corner Shop in Brightport) reaches Lv 10 at any time in the main game (`bestLevelByTier[1] ≥ 10`) | −5% upgrade costs |
| Packer | Street Crew | Complete first relocation (`relocationCount ≥ 1`) | +1 hour offline cap |
| Mechanic | Metro Ops | Win a Hustle Sprint once (`sprint.wins ≥ 1`) | −5% upgrade costs |
| Performer | Metro Ops | Watch 3 completed reward ads lifetime | +10 minutes boost duration per ad |
| Inventor | Metro Ops | Reach Neon Heights (`relocationCount ≥ 2`) | +2 hours offline cap |

- Baker and Mechanic discounts stack additively before the floor: each unlocked discount subtracts 5 percentage points, giving `costFactor = max(0.9, 1 − 0.05 × unlockedDiscountCount)`; both unlocked therefore produce a cost factor of 0.9.
- **Set completion:** when all three staff in Street Crew or Metro Ops are unlocked, a manual **Claim set bonus** button appears in Crew and grants **+25 RP** once per set (engagement ledger source `staff-set:<setId>`). Claiming is idempotent. The Crew tab badge shows claimable set bonuses and achievements.

### 2.10 Achievements

All achievements use lifetime/main-game counters, show a progress bar, and become claimable at completion. They are claimed manually in **Crew → Achievements**; claiming appends an achievement ledger entry and marks the ID claimed. Claimable achievements persist indefinitely. `claimedIds` prevents duplicates.

| ID | Name | Condition | RP | Extra |
|---|---|---|---:|---|
| `sprint-first-win` | First Win | Win any Hustle Sprint | 20 | — |
| `sprint-stage-3` | Rising Tempo | Reach Sprint Stage 3 | 20 | — |
| `sprint-stage-5` | Market Maverick | Reach Sprint Stage 5 | 30 | — |
| `hustle-badge` | Hustle Badge | Win a Hustle Sprint on 5 unique local days | 50 | Permanently +5% tap power once claimed |
| `mg-first-lv25` | First Milestone | Take any business to Lv 25 in the main game | 10 | — |
| `mg-first-relocation` | New Horizons | Relocate for the first time | 25 | — |
| `mg-reach-neon-heights` | Neon Nights | Reach Neon Heights (`relocationCount ≥ 2`) | 25 | — |
| `mg-reach-pinevale` | Into the Pines | Reach Pinevale (`relocationCount ≥ 3`) | 35 | — |
| `mg-reach-duskhaven` | Harbor Lights | Reach Duskhaven (`relocationCount ≥ 4`) | 50 | — |
| `mg-reach-frostmere` | Global Company | Reach Frostmere (`relocationCount ≥ 5`) | 100 | Marks the Global Company milestone |

- Sprint achievement conditions are checked when a run ends or stage changes; newly claimable achievements trigger a toast and badge count.
- Main-game level/sprint counts are main-game only (Sprint temporary levels do not count toward `mg-first-lv25`).

### 2.11 Hustle Sprint

Hustle Sprint is the only explicit win/lose mode. It never changes main-game coins, levels, or city progress.

**Persistent Sprint state:** `stage` starts at 1; `wins`; `roundsPlayed`; `bestScore`; `winningDays` (unique sorted local date keys). Each round that reaches timer 0 (cleared or failed) increments `roundsPlayed` and `daily.counters.sprintRounds`; abandoned/quit/restarted rounds never count. Each win increments `stage` by 1, increments `wins`, adds today’s date key to `winningDays` if absent, and updates `bestScore = max(bestScore, runScore)`. A loss updates `bestScore` if `runScore` is higher but leaves `wins`, `stage`, and `winningDays` unchanged. Losing never touches main progress.

**Run structure and scoring:**

- One run = three back-to-back 60-second rounds, each using a fresh temporary economy. Score = sum of temporary coins **earned** across all rounds played in the run. Quota progress within a round is also temporary coins earned in that round, not current wallet balance (spending does not lower quota progress). Starting bankroll does not count as earned coins.
- Temporary economy: all six tiers are purchasable at temporary level 0 from the start of each round, using base Sprint costs (`baseCost[tier] × 1.15^level`, no city multiplier, no staff discount) and income `baseIncome[tier] × level × 2^floor(level / 25)` with no permanent bonus, staff income, boost, or badge. Tap gain is `1 + 0.05 × sprintIncomePerSec`. Buy modes ×1/×10/×100/Max work identically; Max is capped at 1,000 levels per press. The 10 taps/second limit applies.
- Round starting bankrolls (replaced at the start of every round): Round 1 = **25**, Round 2 = **25,000**, Round 3 = **200,000,000** temporary coins.
- Initial base quotas at Sprint Stage 1: Round 1 = **300**, Round 2 = **6,500**, Round 3 = **1,100,000** earned coins. Within-run round ramp multipliers are `[1.00, 1.05, 1.10]`. Persistent stage multiplier is `1 + 0.06 × (stage − 1)` (additive, unbounded). `quota(round, stage) = ceil(baseQuota[round] × roundRamp[round] × stageMultiplier)`.
- **Calibration requirement:** the constants above are final unless deterministic bot simulation shows they violate the acceptance bands; if tuning is needed, values are adjusted in `config.ts` and tests are updated with evidence in the plan notes. Required bands: a competent stage-1 bot limited to ≤ 2 taps/sec clears all three rounds; a naive stage-1 bot limited to ≤ 1 tap/sec fails at least one round; higher persistent stages monotonically reduce the competent bot’s quota headroom; a stage-N run is harder than stage N−1 at the same taps. The simulator and thresholds are part of unit tests.
- A round always uses the full 60 seconds. At 0:00 the round ends: if `roundEarned ≥ quota`, the round is cleared and counts as completed; if it is Round 3 the run is won; otherwise a round-clear interstitial presents the next round’s start bankroll/quota and a **Start Round N** button. If `roundEarned < quota` at 0:00, the run is lost immediately at that round.
- **Round timing:** starts only when the player presses Start on the round interstitial; pauses do not consume time; if the tab becomes hidden while a timed round is running, it automatically pauses and opens the Pause modal. Timer uses real time and is unaffected by preview speed. A run is never persisted; reloading mid-run discards it with no penalty and no records update. Quitting from pause also discards the run without updating records.
- **Pause:** during a timed round, Esc or the Pause button opens Pause with Resume, Restart Run, and Quit to City; Esc while Pause is open resumes. Restart Run restarts from Round 1 at the same persistent stage (forfeiting the current run). While paused, taps/upgrades/timer are blocked.
- **Mode scope:** while a Sprint run is active (from pressing Start through round interstitials, timed play, pause, and result screens), the Sprint screen replaces normal tab content and boost/ad/relocation controls; only Sprint controls and its modals are usable. Intro/win/loss screens remain until the player chooses their exit/next action.
- **Win flow:** after clearing Round 3, the run is finalized (stage++, wins++, winningDays, bestScore), the win modal shows score/best/new stage and any newly completed Sprint achievements with a **View Achievements** link (exits Sprint and opens Crew → Achievements on the Crew tab) and **Back to City** (exits to Upgrades). Staff Mechanic and achievement conditions update automatically; RP is granted only when achievements are claimed manually.
- **Loss flow:** after failing a round, the run is finalized (bestScore only), the lose modal shows failed round, score/best, and offers **Retry** (starts a new run at Round 1, same stage) and **Back to City**.
- **Music/audio:** dedicated Sprint tune crossfades in for the whole Sprint screen (intro, rounds, pause, results) and back to the layered city theme on exit.
- **Sprint mini cards:** show all six tiers with level, income/s, next cost, buy-mode controls, and affordability; affordable tiers are highlighted. Tapping the stage/tap button or Space/Enter earns temp coins.
- Sprint is available from the start of the game via the Sprint tab.

### 2.12 Preview tools

Located in More → Preview Tools, clearly labeled **Preview only**:

- **Sim speed:** segmented `×1 / ×10 / ×100`, default ×1, runtime-only and reset on reload. Multiplies world-time advancement for main idle income, boost remaining burn, ad cooldown, and boost-time daily progress; it does not affect tap rate limits, Sprint timers/income/quotas, calendar/day rollovers, offline real-time cap, or ad overlay countdown.
- **Simulate 8h away:** as described in §2.4, opens the offline modal at 8 hours of earnings using the current state/boost.
- **New Game:** destructive reset flow described in §2.1 (implemented in More and guarded by confirmation).

## 3. UX, visual design, audio, and platform

### 3.1 Visual identity and typography

- **Direction:** Pixel storefront, warm and readable. City atlas art is the hero; content panels are warm cream paper (`#FFF6E6`-family) with charcoal ink (high contrast `#241D1A`-family), 2–3px borders, hard offset shadows, rounded-but-chunky corners, and tactile buttons with a visible pressed translation. Palette accents: gold for primary/coins, teal for positive/boost, brick for danger; no purple gradients, neon glow, blurry glass, or generic AI-dashboard styling.
- **Fonts:** `@fontsource-variable/plus-jakarta-sans` for body/UI copy and headings, `@fontsource-variable/jetbrains-mono` for tabular stats/values. No Google Fonts/network fonts. Large display headings and key stage numbers (city title, coin balance, Sprint timer) use the atlas 5×7 bitmap glyphs (`common` atlas) at integer scale, uppercase and limited to supported glyphs; all other text uses Plus Jakarta Sans.
- **Icons:** atlas 16×16 icons where suitable, crisp inline SVG fallbacks where not. Every icon-only button has an accessible name.
- **Art assets:** copy the art pack’s `dist/*.png` and `dist/*.json` for `common`, all six cities, `staff.json`, and `customers.json` into `public/art/`. Do not edit source zips. Pixel assets render with `image-rendering: pixelated` and integer scaling only.

### 3.2 Layout and navigation

- **Desktop/tablet landscape (≥ 1024px):** top HUD spans the app; two-column body with a sticky left **stage column** (city stage, tap button, boost chip/control, relocation progress) and a right **console** panel containing the active tab content.
- **Mobile/narrow (< 1024px):** single-column flow with stage hero, HUD, tap/boost/relocation controls, active tab content, and a sticky bottom 5-tab bar with safe-area padding. The stage may be full-bleed on a 360px-wide screen. No horizontal scrolling at 360px.
- **Top HUD:** city name + city step/relocation count, coin balance, income/s (with boost indicator), Preview RP balance, SFX toggle, Music toggle, and a button/menu for How to Play/Settings where suitable. Values update smoothly at ~10 Hz.
- **Tabs:**
  - **Upgrades:** business cards for all six tiers. Card shows name, atlas building icon, level, income/s contribution, next-level cost, next ×2 milestone (level and remaining levels), buy buttons ×1/×10/×100/Max (shared segmented mode selector at top + per-card Buy action), locked state with unlock condition progress. Unlocking/buying triggers flash/toast. A one-time tip explains unlocking the next tier at Lv 25.
  - **Daily:** streak card (ladder day, next reward, Claim button/claimed state) and three daily goal cards (label, progress bar, current/target, difficulty icon + text, RP, Claim button at completion). Shows local-day reset note.
  - **Sprint:** intro/explainer card (3×60s rounds, quota rules, stage and rewards), current persistent Stage, best score, Hustle Badge progress (winning days count up to 5, then claimed state), Start Sprint button. When a run is active, the Sprint mode screen replaces normal tab content/chrome as described in §2.11.
  - **Crew:** segmented **Staff | Achievements**. Staff grid of six cards with perk, unlock condition progress, unlocked/locked state, set headers (Street Crew / Metro Ops) with complete-set +25 RP claim buttons. Achievements grouped Sprint / Main game with progress bar, RP, Claim button, claimed state. Claimable-count badge on the Crew tab and on the corresponding segment.
  - **More:** records/stats, How to Play (replays onboarding), Settings (SFX, Music, Reduce Motion), Preview Tools (sim speed, Simulate 8h away, New Game), RP disclaimer, and app version.

### 3.3 City stage and canvas

- `<canvas>` logical drawing area is **180 × 208** pixels, drawn at integer 2× (360 × 416 CSS px) on narrow screens and 3× (540 × 624 CSS px) on wider/desktop column, with pixelated rendering and no fractional scaling. Background layers draw in order `bg_sky → bg_skyline → bg_midground → bg_ground` from the active city atlas (cropped to the logical scene), then the hero building at the atlas reference position (64×64 at x=58, y=134), then customers/effects.
- **Hero building:** the highest-tier business currently owned in the main game, using atlas idle/flash frames. Before any business is owned, show tier 0 in its locked/closed state; buying a new highest tier swaps the hero. On relocation, swap to the new city atlas with a brief wipe and city banner. In Sprint, hero building reflects the highest temporary tier owned (tier 0 when none).
- **Customers:** driven by `customers.json` metadata: phases walk-in → order → receive → pay → walk-out at 10 fps, crowd count 1/2/3 based on the hero tier's level bands (<25, 25–49, 50+; Sprint uses temporary hero level). Customer look/type and ordered item come from the city/customer metadata; order bubbles show item icons; paying customers emit coin-pop particles toward the coin HUD. Animation pauses when the document is hidden. Under Reduce Motion customers stay in static poses (order/pay bubbles still appear, no walk/float movement) and flash/shake effects are disabled.
- Tapping the canvas/shop uses pointer events and maps to the same tap action; the stage is `role="img"` with an accessible label (city + hero shop), while tapping is always available through the real `<button>` tap control.
- **Relocation progress** is shown in the stage column with bonus/stay-bonus previews; **boost chip** shows remaining boost and opens the ad flow/disabled reason.
- Canvas errors (asset load failure) show a graceful fallback panel with text and keep the HTML controls usable.

### 3.4 Key flows and modals

- **Onboarding (first run):** skippable three-step modal carousel over the game: (1) Tap the market to earn coins, (2) Buy upgrades and reach Lv 25 to unlock the next business, (3) Relocate for permanent bonuses and try Hustle Sprint. Back/Next/Skip; finishing or skipping marks onboarding complete. Replayable read-only from More → How to Play. One-time contextual hints (stored in `onboarding.tipsSeen`): tap hint before first tap, unlock hint on first purchase, boost hint when first eligible, relocation-ready pointer. Hints are dismissible/non-blocking.
- **Reward ad overlay:** full-screen modal, clearly labeled simulated preview ad; real-time 5s countdown; no early-complete control; X close/Esc cancels with no reward; at 0 it auto-completes once, closes, and grants the reward with a toast.
- **Offline modal:** as §2.4, blocking Collect button; shows preview/simulated tag when from Preview Tools.
- **Relocation confirmation modal:** as §2.3.
- **Sprint interstitials/modals:** round intro, round clear, pause, win, lose as §2.11.
- **New Game confirmation:** explains resets vs preserved settings; destructive confirm button; second click not required beyond modal explicit confirm.
- **Base modal behavior:** portal, `role="dialog"`, `aria-modal`, labelled heading, focus trap, and focus restoration to the trigger. Esc applies the top modal’s safe action: cancel the ad overlay; dismiss relocation/New Game confirmations without applying them; resume from Pause. Non-dismissible blocking modals (onboarding until Skip/finish, offline Collect, Sprint round intro/clear/win/lose) ignore Esc. When no modal is open, Esc only opens Pause during a timed Sprint round. Mobile presents wide modals as bottom sheets with safe-area padding; desktop centers dialogs.
- **Toasts:** bottom/top-center stack, max 4, auto-dismiss ~3.5s, `aria-live="polite"`; used for unlocks, achievements claimable/claimed, staff unlocks, ad reward, save errors, day rollover.
- **Top-level error boundary:** friendly fallback with Reload / Reset local save options.

### 3.5 Audio

- **Music pipeline:** original music composed, rendered, and mastered offline with `owoevan-dev/music-skill` (FluidSynth inside its toolchain; installed outside the repo with only needed banks). Final audio committed as Ogg in `public/audio/music/`; editable score/project and render instructions in `music/`.
  - **Main city theme:** warm market groove, 90–120s seamless loop, three aligned layers (`base`, `groove`, `lift`). Layer activation in main game: **Base** always when music plays; **Groove** permanently on after first relocation and temporarily on whenever boost is active or relocation is ready; **Lift** only while boost is active or relocation is ready. Fade ramps ~800ms. During Sprint, main layers keep looping silently (gains ramp to 0 while staying sample-synced) while the Sprint tune takes over; on exit, the Sprint tune fades out and the main layers ramp back to their active gains.
  - **Sprint tune:** dedicated 45–60s uptempo loop in the same key/harmonic family; crossfade ~600ms on entering/leaving Sprint.
  - **Playback:** WebAudio decodes Oggs once and starts layers sample-aligned (`AudioBufferSourceNode.loop = true`), routes layers through per-layer gain ramps into a music-bus limiter/headroom gain to prevent clipping when layers sum, then master gain. Music starts only after the first user gesture and when Music is enabled. Music toggle fades to 0 and prevents playback; tab hidden pauses/suspends music and resumes when visible if enabled. Asset load failure is silent/non-blocking.
- **SFX (all synthesized WebAudio, no files):** tap (short pluck/blip, alternating pitch), purchase (ascending two-note), error/denied (soft low thud), business unlock (three-note chime), milestone (sparkle arpeggio), ad start, ad reward, RP claim/achievement, staff unlock, relocation fanfare, Sprint countdown ticks, round clear, win fanfare, lose descending motif. All respect the SFX toggle and are triggered from store events/user actions, never from render loops.
- **Audio settings:** SFX and Music toggles in HUD and More → Settings, persisted immediately; default on. No volume slider required. Audio context is created/resumed on first gesture.

### 3.6 Accessibility, input, and responsiveness

- Semantic HTML landmarks, real buttons, headings hierarchy, labelled controls, visible 3px focus rings with high contrast, 44px minimum touch targets, `touch-action: manipulation`, no hover-only actions, no double-tap zoom delay on game controls.
- Keyboard: Tab order reaches all controls; Space/Enter taps only when focus is not on an interactive control; `1`–`5` switch tabs when no modal is open; arrow keys move within the tablist; Esc follows the base modal rule or opens Pause during a timed Sprint round; focus trap and restoration in every modal.
- Contrast: WCAG AA for text and controls; status never conveyed by color alone (icons + text + progress values). Live regions announce milestones, RP rewards, win/lose, offline/claim results, save errors — not every tap.
- Reduce Motion: honors `prefers-reduced-motion` as the default on first run and offers a persisted override in Settings. Disables shake/float bursts/walk animation/wipe transitions; keeps state feedback.
- Responsive/tested viewports: 360×640, 390×844, 768×1024, 1280×800, 1440×900. Use `dvh`/safe-area insets; no horizontal overflow at 360px.
- Atlas glyph text stays large and decorative; all essential labels/values have accessible text/aria labels.

### 3.7 Telegram Mini App shell and persistence

- **Telegram shell (`src/platform/telegram.ts`):** guarded optional integration, no network/SDK dependency required for normal web. If a Telegram WebApp object exists: call `ready()` and `expand()`, set header/background colors to the app palette when APIs exist, read theme/safe-area values if available, and wire BackButton. BackButton is visible only when it has an action: if a dismissible modal is open, it applies that modal’s safe dismiss action; if a non-dismissible blocking modal is open, it is hidden; otherwise, if a timed Sprint round is active, it opens Pause; otherwise, if another tab is active, it returns to Upgrades; otherwise it is hidden. The app works identically without Telegram.
- **Local save:** `localStorage` key `market-hustle:save:v1` storing a version-1 JSON save. Throttled autosave (~2s) plus save on tab hide/pagehide. `lastSeenAt` epoch ms updated on meaningful saves/hide.
- **Load/recovery:** missing save → fresh save. Corrupt JSON → attempt backup of raw string to `market-hustle:save:corrupt` (best-effort), start fresh, show a non-blocking notice. Valid JSON with missing/out-of-range/unknown fields → normalize each slice to safe defaults/clamps (finite numbers, non-negative coin/levels, valid ledger entries, deduped claimed IDs, known staff/achievement IDs only). Unsupported/missing version with unusable shape → same backup/fresh path. Storage blocked (`SecurityError`/quota) → continue in memory with a visible banner “Storage unavailable — progress won’t be saved this session”; retry saves on changes and clear banner if later successful.
- **Day/clock rules:** local date key `YYYY-MM-DD` and local calendar day numbers; rollover resets daily goals, daily counters, ad daily count, and claimed goal state, and rolls new goals. If the device date moves backwards (current local date is earlier than the stored `daily.dayKey`/`ads.dayKey`), freeze daily/ads state and grant no new daily rewards, goals, or ad counts until the local date reaches the stored key; only a strictly later local date triggers rollover, and stored keys never move backward. Streak resets are computed on claim from calendar-day gaps. Negative time deltas are ignored.
- **RP disclaimer / version** are shown in More and README.

## 4. Architecture

### 4.1 Stack and dependencies

- React 19, TypeScript (strict), Vite 7, Tailwind CSS 4 (`@tailwindcss/vite`), `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/jetbrains-mono`.
- Dev/test: Vitest, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `@playwright/test` (system Chrome/Edge channel), `@axe-core/playwright`, ESLint + typescript-eslint + react-hooks/react-refresh plugins.
- No runtime state library or backend; a small typed external store with `useSyncExternalStore` selectors keeps dependencies lean and re-renders scoped.

### 4.2 Module layout

```text
src/
  main.tsx, App.tsx, index.css
  game/            pure TypeScript domain (no React/DOM/audio imports)
    types.ts, config.ts, businesses.ts, economy.ts, relocation.ts, offline.ts,
    boost.ts, daily.ts, staff.ts, achievements.ts, sprint.ts, rp.ts,
    save.ts, rng.ts, format.ts, index.ts
  store/
    gameStore.ts   external store, actions, tick/advance, event bus, autosave
    useGame.ts     selector hooks
  ads/
    RewardAdProvider.ts, SimulatedAdProvider logic/session
  audio/
    sfx.ts, music.ts, audioManager.ts
  art/
    atlas.ts, cityStage.ts, customerSim.ts, pixelGlyphs.tsx
  ui/
    AppShell.tsx, Hud.tsx, CityStageView.tsx, TapControls.tsx, RelocationBar.tsx,
    tabs/UpgradesTab.tsx, tabs/DailyTab.tsx, tabs/SprintTab.tsx, SprintMode.tsx,
    tabs/CrewTab.tsx, tabs/MoreTab.tsx, modals/*, ToastViewport.tsx,
    Onboarding.tsx, ErrorBoundary.tsx, PixelText.tsx, Icon.tsx
  platform/telegram.ts
  test/            test utilities/fixtures
music/             music-skill project source + README (rendered outputs copied to public/audio/music)
public/art/        atlas PNG/JSON from the art pack
public/audio/music/base.ogg, groove.ogg, lift.ogg, sprint.ogg
e2e/               Playwright specs
docs/              upstream docs + this spec
```

- **Pure core rule:** `src/game/*` functions accept explicit inputs (`now`, elapsed, RNG, IDs) and never read `Date.now()`, `Math.random()`, `localStorage`, audio, or React. Store/controllers own side effects. Core transitions return updated state plus typed events where the UI/audio needs them.
- **Events:** typed `GameEvent` union, e.g. `tap`, `purchase`, `unlock`, `milestone`, `relocation`, `adStarted`, `adRewarded`, `adCancelled`, `rpClaimed`, `staffUnlocked`, `achievementReady`, `achievementClaimed`, `sprintRoundClear`, `sprintWin`, `sprintLose`, `dayRolled`, `saveFailed`. The store publishes events to audio/toasts; core tests assert events directly.
- **Store:** initializes from `loadSave()`, runs a 100ms tick while visible, syncs elapsed time at the start of every action, applies actions through core functions, updates runtime slices (Sprint run, ad session, modals, sim speed), notifies subscribers, and schedules autosave. Hidden tab stops UI ticking; visibility return syncs elapsed. Components select only needed slices via `useSyncExternalStore`.
- **Runtime-only state (not saved):** preview sim speed, active Sprint run (including pause state), ad overlay session/ticket, pending offline haul awaiting Collect, transient modals/toasts, current tab (can default to Upgrades on reload). Active Sprint and ad sessions are abandoned on reload.

### 4.3 State model (save v1)

```ts
type SaveV1 = {
  version: 1;
  meta: { seed: number; createdAt: number; lastSeenAt: number; lastSavedAt: number };
  onboarding: { completed: boolean; tipsSeen: string[] };
  settings: { sfx: boolean; music: boolean; reduceMotion: boolean };
  economy: {
    coins: number;
    levels: number[];                 // length 6, current city
    relocationCount: number;
    cityLifetimeCoins: number;
    permanentBonusPct: number;
    lifetimeCoinsEarned: number;
    counters: { taps: number; levelsBought: number; adsWatched: number; offlineHauls: number };
    bestLevelByTier: number[];        // length 6, lifetime best per tier (main game)
  };
  boost: { remainingMs: number; cooldownMs: number };
  ads: { dayKey: string; watchedToday: number };
  rp: { nextEntryId: number; entries: RpEntry[] };
  daily: {
    dayKey: string;
    bracketAtRoll: number;
    goals: DailyGoal[];               // length 3: templateId, target, difficulty, baseRp, rp
    counters: { taps: number; levelsBought: number; coinsEarned: number; adsWatched: number;
                offlineHauls: number; boostMs: number; sprintRounds: number; sprintWins: number };
    claimedTemplateIds: string[];
  };
  streak: { lastClaimDate: string | null; cycleDay: number };
  sprint: { stage: number; wins: number; roundsPlayed: number; bestScore: number; winningDays: string[] };
  staff: { unlockedIds: string[]; claimedSetIds: string[] };
  achievements: { claimedIds: string[] };
};
```

- RP balance = sum of `rp.entries[].amount`; ledger entries are append-only within a save; only New Game clears them.
- Daily `dayKey` and `ads.dayKey` both follow the current local date; rollover updates them together. Daily goal roll seed uses `meta.seed` + new `dayKey`.
- `bestLevelByTier` drives Baker/achievement progress and highest-tier-owned derivation; never decreases on relocation (except New Game reset).
- `winningDays` stores unique local date strings and never resets except New Game. `sprint.stage` starts at 1 and only increases on wins.
- Explicit derived helpers: city index/label, target, relocation preview, income per tier/total/effective, tap gain, cost/bulk/max-affordable, staff perk aggregation, daily goal progress/claimability, achievement progress/claimability, RP balance/counts, Sprint quotas. Derived values are not duplicated in saves.

### 4.4 Time model

- **Real time:** calendar dates, tap rate limiting, Sprint round timer, ad overlay countdown, offline elapsed.
- **World time:** `worldDelta = realDelta × simSpeed` (sim speed 1, 10, or 100). Used for main idle income and coin/lifetime counters (with boost split at expiry), boost remaining burn, ad cooldown burn, and `boost_time` daily progress. Tap gain uses current effective income rate (not source of passive accrual).
- Each advance computes the portion of worldDelta while boost is active separately from the normal portion (rate ×2 vs ×1), decrements boost remaining, then applies normal-rate income; taps and purchases sync time first. `boostMsToday` increments by the boost-active portion while the app is open.
- Load/offline: apply real elapsed against saved state, burn boost/cooldown (full envelope, boost floor 0, cooldown floor 0), compute capped earnings, then either credit silently or hold pending haul for the modal. World sim speed resets to ×1 on reload.
- Main game continues advancing by worldDelta while the Sprint screen or ad overlay is open; Sprint itself always uses real deltas and ignores sim speed.

### 4.5 Ad seam

- `RewardAdProvider` contract: a single `playAd()` call resolves once with `'completed'` or `'cancelled'` and holds no game state; the simulated provider is backed by the 5s overlay. The store opens a single session/ticket, rejects concurrent sessions, and applies the reward only on a validated, consumed successful completion. Cancel/close resolves `'cancelled'` with no reward or cooldown. A later Adsgram-backed provider can implement the same contract behind the same store action.

### 4.6 Music production pipeline

- Install `music-skill` outside the repo (tooling folder) with Python venv and only the sampled banks/synths needed for the warm market groove and Sprint tune; use its loop/layer render pipeline (FluidSynth) and verify its loop seam, exact length, layer alignment, and loudness checks.
- Compose and render: main city theme as a three-layer loop (90–120s) and a dedicated Sprint tune (45–60s, same key/harmonic family, faster). Copy final `loop.ogg` / layer Oggs into `public/audio/music/` under stable names; keep the editable project files, notes/MIDI where practical, render command summary, and licenses in `music/`.
- Playback manifest in code lists the four Ogg files and layer IDs; no FluidSynth/Python in the app or CI. Document that music-skill is MIT, its banks are CC0/free-for-any-use/MIT, and the produced tracks are original for this project.

## 5. Testing and verification

### 5.1 Unit tests (Vitest, pure core)

- **Economy:** cost per tier/relocation, staff discount stacking/floor, geometric bulk costs, ×1/×10/×100/Max (including 1,000 cap and exact-boundary affordability), unlock gating at Lv 25, income formula including ×2 per 25 levels, permanent/Cashier multipliers, tap gain with boost and Hustle Badge only after claim, 10-per-rolling-second limiter.
- **Relocation:** target doubling, city labels/atlas mapping through Frostmere IV, base ramp 25→50, stay bonus including 0 clamp below target and 2×/4×/8×/16× caps, total bonus accumulation, resets and preserved state, relocation preview.
- **Offline:** 8h cap, +1h Packer, +2h Inventor, boost overlap split, boost burns past cap, negative elapsed, 60s modal threshold, zero income, simulated 8h, pending haul recomputed across refresh without loss or double credit, credit on collect only.
- **Boost/ads:** 3h storage fit with/without Performer, 20s world cooldown, 8/20 daily caps before/after relocation, rollover reset, RP +10, ticket single-use/cancel/duplicate rejection, disabled reason precedence, boost income/offline application.
- **RP:** balance = sum, idempotent claim sources, ledger append-only, `countedRp` 30% guard math/floor, non-ad total includes achievement entries, zero-ad case.
- **Daily/streak:** deterministic three distinct goals per seed/date, bracket targets and RP tiers, base-income-at-roll and `boost_time` ms target, progress counters and claim idempotence, rollover clears counters/claims, streak days 1–7 doubling, day 8 wrap, missed-day reset, same-day double claim rejected, backwards clock freeze/protection.
- **Staff/achievements:** each unlock threshold, auto-unlock, perk activation (income/cost/offline cap/boost duration), set bonus claim once, all achievement conditions/progress, claim once, Hustle Badge tap bonus gate, Global Company flag.
- **Sprint:** round bankrolls/temp economy/reset, buy modes at Lv 0, no main bonuses, quota formula with round ramp and stage multiplier, timer expiry clear/loss, `roundsPlayed`/daily round counters only on timer-end completion, win after 3 rounds updates stage/wins/winningDays/bestScore once, loss updates bestScore only, pause/resume/restart/quit/refresh rules, mode scope blocks main actions, daily counters, Mechanic unlock, 10 taps/sec, no main-state mutation beyond records/staff.
- **Sprint simulation:** deterministic stage-1 competent bot (≤2 taps/sec, smart buying) clears; naive bot (≤1 tap/sec) fails; monotonic stage scaling tests; assert configured quotas meet the bands in §2.11.
- **Save:** serialize/parse round-trip, normalization of partial/out-of-range saves, corrupt JSON backup/fresh path, unsupported version handling, storage-unavailable in-memory fallback adapter, New Game keeps settings and clears progress, autosave throttle hooks.

### 5.2 Component tests (RTL + jsdom)

- Mock canvas/audio/asset fetch. Cover onboarding (skip, finish, replay), tab switching via click/keyboard, buy mode gating and purchase, daily/streak claim states, staff/achievement claim and badge counts, More settings toggles, Preview Tools, reward ad cancel/complete (timer fake), offline modal collect, relocation confirmation, New Game confirm, Sprint intro/round/pause/win/lose/retry, focus/Esc behavior of the base modal, error boundary fallback.

### 5.3 Browser E2E (Playwright with system Chrome/Edge)

- Use Playwright clock control and save fixtures where needed; run against Vite preview/dev with no console errors. Scenarios:
  1. First-run onboarding → skip/finish → tap → buy Street Stand → buy modes; keyboard Space/Enter tap.
  2. Preview Tools: ×100 speed, Simulate 8h away → offline modal → collect; boost time and cooldown behavior.
  3. Simulated ad: cancel gives nothing; completed 5s ad grants RP/boost, then cooldown/cap/full-storage disabled reasons.
  4. Daily streak and goal claim, staff/achievement claim flow, set bonus claim.
  5. Relocation readiness via fixture → bonus preview/stay bonus → confirm reset → new city atlas/name → continued cities.
  6. Sprint loss (miss quota) and win flow with clock/fixtures → records/stage/winningDays, achievements claimable, main progress untouched; pause/hidden behavior; refresh discard.
  7. Persistence across reload; corrupt save recovery; storage-unavailable banner (init script); New Game preserves settings.
  8. Telegram shell smoke with mocked `window.Telegram.WebApp` (ready/expand/colors/BackButton visible/click).
  9. Responsive screenshots at 360×640, 390×844, 768×1024, 1280×800, 1440×900; assert no horizontal overflow, main UI visible, canvas has non-zero sized backing store.
  10. Asset checks: art JSON/PNG and all four music Oggs return 200; toggling Music/SFX persists and no audio errors.
  11. Axe accessibility smoke on the main tabs/onboarding/modals (no critical/serious violations); keyboard-only tab/modal smoke.
- **Manual verification:** listen to main layers with each state (base only, +groove, +lift, Sprint tune), verify seamless loop and no clipping; check SFX; visually inspect screenshots at all viewports and reduced-motion mode; confirm sprite integer scaling.

### 5.4 Commands and quality gates

- `npm run dev` — local dev server.
- `npm run build` — typecheck + production Vite build.
- `npm run preview` — serve production build.
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run verify` (typecheck + lint + unit/component + build; E2E run separately or included as documented).

## 6. Tooling, documentation, and delivery

- Initialize npm project at repo root; commit lockfile and configs (`vite.config.ts`, `tsconfig*.json`, `eslint.config.*`, `vitest.config.*`, `playwright.config.ts`, `.gitignore`). `.gitignore` excludes `node_modules`, `dist`, test artifacts/screenshots, and the reference zip files; original zips stay untouched on disk.
- Copy art atlas assets from `market_hustle_art.zip` into `public/art/` without altering the zip. Copy built music Oggs into `public/audio/music/`.
- Root `README.md` gains a clearly marked playable-MVP section (keeping upstream context): what the game is, run/build/test commands, controls, preview-only disclaimers (no cash value, simulated ads, Preview RP), local save behavior, Telegram shell note, music/art provenance and licenses, and links to `docs/superpowers/specs/2026-12-23-market-hustle-mvp-design.md` and `music/README.md`.
- `music/README.md` documents the music-skill version/toolchain setup, banks used, render commands, final asset mapping, checks run (seam/loop/loudness), and licenses.
- Final delivery verification records: passing `npm run verify`, passing E2E run, screenshot review at target viewports, manual audio check, and known limitations/assumptions (no real ads/RP value, local-only save, Telegram cosmetic shell, Sprint constants tuned via documented simulation).

## 7. Assumptions and constraints

- Only the art pack and originally produced music are shipped as assets; no external copyrighted music or art is used. Fonts are bundled locally via Fontsource.
- The MVP is single-player/local-only; any anti-cheat or RP settlement enforcement is represented only by the pure `countedRp` helper and future-facing seams.
- The design document’s cash payout, leaderboards, referrals, seasons, story chapters, sponsored tasks, wallets, and real Adsgram integration are out of scope; they are not advertised or simulated as real money features.
- RP has no spend sink in the MVP; it is a transparent preview balance/ledger.
- Calendar behavior follows the player’s local device date/time; tests inject dates for determinism. Sprint quotas may be tuned only within the calibration acceptance rules in §2.11.
