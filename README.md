# Market Hustle

**Game design document for a Telegram Mini App idle game** where players grow a small business into a global company — and **50% of the ad revenue the game earns goes back to them**.

📄 **Read it here:** [docs/design-document.md](./docs/design-document.md) (Markdown) · [docs/market-hustle-design.pdf](./docs/market-hustle-design.pdf) (original PDF)

---

## What is this?

Market Hustle (working title) is an idle/tycoon game designed for Telegram Mini Apps. Players tap, upgrade, and relocate through fictional cities, while earning **Reward Points (RP)** that share a monthly cash pool funded by Adsgram rewarded-video ad revenue.

- 🏙️ **Setting:** business tycoon in fictional, culturally neutral cities
- 🌍 **Audience:** Nigeria first, then global
- 🔁 **Loop:** five nested loops — seconds, sessions, daily, weekly, and a 4-week season
- 🚚 **Prestige:** "Relocation" resets you into a bigger city for a permanent income bonus (first relocation in ~3 days for an engaged player)
- 💰 **Economy:** unlimited Coins for upgrades; RP is the only thing that shares cash
- 🤝 **Referrals:** a revenue-share pool, so farming can never make the game owe more
- 🛡️ **Anti-cheat:** server-authoritative state, one-time ad tickets, a 0–100 cash-out risk score, and daily ad reconciliation with the ad network
- 🧱 **Stack:** $0 budget — BotFather bot, free-tier host, Supabase free tier, TON/USDT payouts
- 🗓️ **Plan:** a phased 12-week build plan with a per-phase checklist and "done when" gates

## Contents of the document

| Section | Highlights |
|---------|------------|
| Concept | Setting, audience, rhythm, monetization model |
| Core loop | 5 nested loops + 4 long-term progression systems |
| Coins economy | 1.15x cost curve, payback math, 8-hour offline cap |
| Pacing | Simulator-verified day targets to first relocation and beyond |
| Reward Points & cash pool | RP sources, settlement guard, floating payout rate |
| Referrals | Proportional revenue-share pot with guardrails |
| Boost ads & limits | Adsgram rewarded video, daily caps, 3-min gap |
| Payouts & wallets | USDT/TON, TON Connect, $1 minimum cash-out |
| Anti-cheat | Server authority, ad proof, cash-out risk scoring |
| Art & licences | CC0-only pixel art pipeline |
| Build plan & checklist | 6 phases, ~12 weeks, with done-when gates |
| Risks | Traffic bottleneck, ad-rate uncertainty, legal notes |

## Repo contents

```
market-hustle/
├── README.md                      ← you are here
└── docs/
    ├── design-document.md         ← readable Markdown version
    └── market-hustle-design.pdf   ← original PDF (16 pages)
```

## Author

**Oluwadamilare** · December 20, 2026

> Working title. All numbers marked *(proposed)* are starting values to be tuned with real data.

---

## Playable MVP (local browser build)

The upstream design document above describes the full product vision. This repository also
contains a **playable, local-only browser MVP** implementing the core loop from that vision:
tap to earn coins, buy six businesses per city, relocate through six cities for permanent
bonuses, collect **Preview RP** from daily goals, streaks, crew sets and achievements, watch
*simulated* preview ads for a ×2 boost, play the standalone **Hustle Sprint** mode
(three 60-second rounds against coin quotas, Sprint coins are temporary and never touch the
main wallet), and progress through **Story** chapters, 28-day **Seasons** and **Rankings**
boards. The whole interface is drawn from the supplied pixel-art pack, over a full-viewport
city backdrop. Progress is stored in your browser's `localStorage` only.

### Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:4173 (Vite; dev and preview share this port)
npm run build      # production build to dist/
npm run preview    # preview the production build
```

### Use it as a Telegram Mini App

The production build is on Vercel at <https://playmarkethustle.vercel.app>; pushes to
`main` deploy there automatically and branch pushes get preview URLs.

1. In Telegram, open **@BotFather** and send `/newbot` to create a bot.
2. In BotFather: **Bot Settings → Menu Button → Configure menu button**, set the URL to
   `https://playmarkethustle.vercel.app` and a title such as `Play`.
3. Open the bot and press the menu button (or share `https://t.me/<your_bot>?startapp`).

Inside Telegram the app loads the official WebApp SDK and applies the safe-area and stable
viewport sizes; outside Telegram it runs as the same web app with no SDK loaded.

### Tests

```bash
npm run verify           # typecheck + lint + unit/component tests + build
npm run test:e2e         # Playwright browser E2E (gameplay, Sprint, resilience, accessibility, meta, backdrop)
npm run verify:backdrop  # checks the backdrop screenshots pixel-for-pixel against the city atlas
```

E2E uses the locally installed system Chrome by default (`channel: 'chrome'`, no browser
downloads). If Chrome is unavailable, use Edge instead:

```powershell
$env:PW_CHANNEL='msedge'; npm run test:e2e   # PowerShell
PW_CHANNEL=msedge npm run test:e2e            # Git Bash / POSIX
```

E2E screenshots are written to `tests/screenshots/` (git-ignored): responsive
`viewport-*.png`, `desktop-upgrades.png`, `desktop-sprint-intro.png`,
`reduced-motion.png`, `meta-story-*.png` / `meta-seasons.png` / `meta-rankings.png`, and the
atlas-verified `backdrop-*.png` frames. `npm run verify:backdrop` (Python 3 + Pillow) compares
the backdrop captures to the city atlas composite and exits non-zero on any mismatch.

### Controls

- **Tap** the big gold button, tap the city stage canvas, or press **Space/Enter** (with no
  button focused, the key handler taps; on a focused button it activates that button once).
- **1–5** switch the Upgrades / Daily / Sprint / Crew / More tabs; **←/→/Home/End** move
  between tabs when the tab bar is focused.
- **Esc** closes dismissible dialogs, cancels a simulated ad, resumes a paused Sprint, or
  pauses a playing Sprint round. Blocking dialogs (offline earnings, Sprint round
  intro/clear/won/lost, first-run onboarding) have no Esc/close path by design.
- Buy amounts (**×1 / ×10 / ×100 / Max**) are shared per screen (Upgrades and Sprint).

### Features

- Six businesses per city across six cities (Brightport → Amberfield → Neon Heights →
  Pinevale → Duskhaven → Frostmere, then Frostmere II, III, …), milestone income doublings
  every 25 levels, relocation stay bonuses, and offline earnings (8h base cap, up to 11h
  with staff).
- Daily goals + 7-day streak ladder, six unlockable staff with two set bonuses, and ten
  achievements — all paying Preview RP into a visible ledger.
- Simulated reward ads: 5-second preview overlay, +10 Preview RP and +60 minutes of ×2
  boost per completed ad (+10 minutes with the Performer), 20s cooldown, 3h boost cap,
  daily caps (8 before first relocation, 20 after).
- Hustle Sprint: persistent stage/best score/wins/winning days, quota scaling, pause on
  tab-hide, and a Hustle Badge tap-power bonus after winning on 5 unique days.
- **Story**: six chapters unlocked by lifetime progress, a chapter reader with chapter-card
  art, read/new tracking and a NEW badge on the More hub.
- **Seasons**: 28-day UTC seasons with rotating goals, six sequential reward tiers (chests
  worth 5–35 Preview RP), a points cap bar, and season rollover that archives history and
  pays a 100/60/40/20 Preview RP rank reward once per ended season.
- **Rankings**: deterministic `This Season` and all-time `Sprint Best` boards with podiums,
  highlighted `You` rows and no client-side re-sorting.
- The **More** tab is a hub: Story, Seasons, Rankings, Preview Tools (×1/×10/×100 sim speed
  and “Simulate 8h away”), Settings, and New Game, plus Records, How to Play and the
  preview disclaimer.
- Accessibility: full keyboard play, focus-trapped dialogs with focus restoration,
  reduced-motion setting + `prefers-reduced-motion` emulation support, and axe-checked
  WCAG 2.0 A/AA surfaces (no violations in the E2E axe run).
- **New Game** (More tab) resets coins, levels, cities, RP, staff, achievements, Sprint
  records, daily progress, onboarding and the save seed — but **keeps your SFX / Music /
  Reduce Motion settings**.

### Preview-only disclaimers (read before drawing conclusions)

- **Preview RP has no cash value.** There are no withdrawals, redemptions, payouts, or
  real-money anything in this build.
- **Reward ads are simulated previews.** No real ad network is loaded and no ad revenue
  exists; the “ad” is a 5-second in-game overlay.
- **No backend, accounts, or cloud saves.** The save lives under the localStorage key
  `market-hustle:save:v1` on this device/browser only. Clearing site data deletes it;
  a corrupt save is backed up to `market-hustle:save:corrupt` and the game starts fresh.
- **Telegram Mini App shell**: when the page is opened from Telegram (the URL carries
  `tgWebApp*` parameters) it loads Telegram's official `telegram-web-app.js` SDK, calls
  `ready`/`expand`, sets header/background colours, maps the BackButton to in-game back
  actions, and publishes safe-area, content-safe-area and stable viewport sizes as CSS
  variables. There is no backend, `initData` is not verified, and no Telegram data is sent
  anywhere. Outside Telegram the SDK is not loaded and the page is a plain web app.

### Audio & music

- Four original Ogg loops live in `public/audio/music/` (`base.ogg`, `groove.ogg`, `lift.ogg`
  are sample-aligned layers of the main theme; `sprint.ogg` is the Sprint loop). Provenance,
  tooling (music-skill, MIT), layer mapping and decode checks are documented in
  [`music/README.md`](./music/README.md). Audio starts only after your first
  click/keypress (browser autoplay rules), the music bus runs through a limiter for
  headroom, and Sprint crossfades down/up around runs.
- Toggle music/SFX from the HUD buttons or the switches in **More → Settings**; settings
  persist in the local save. SFX are synthesized in-browser; no audio samples are shipped.

### Art

City/customer/staff sprite atlases in `public/art/` come from the CC0 pixel-art pack in
`market_hustle_art.zip`, copied **unmodified** into `public/art/`. The bundled copy in
`src/art/assets/` is partly redrawn: `tools/art/build_sprites.py` adds eight-frame
Brightport buildings, a construction plot and taller four-frame customers, and
`tools/art/paint_brightport.py` repaints Brightport's four background layers. Run them in
that order, because the first one rewrites the Brightport atlas. The supplied pack is the
game's design system: every panel, modal, button, tab, toggle, progress/timer bar, icon,
staff card, toast, story card and the pixel font is drawn from the shared `common` atlas
with integer nearest-neighbour scaling, and the full-viewport city backdrop is composed
from the active city's own atlas (2× below 540px wide, 3× above). Each of the 345 sprite
entries (305 unique names) is mapped to the surface that draws it in
[`docs/asset-usage.md`](./docs/asset-usage.md), generated from `ASSET_USAGE` in
`src/art/assetUsage.ts`; registry and doc coverage are both unit-tested. If art fails to
load, the backdrop shows a readable fallback note and all controls keep working.

### Docs

- MVP design spec: [`docs/superpowers/specs/2026-12-23-market-hustle-mvp-design.md`](./docs/superpowers/specs/2026-12-23-market-hustle-mvp-design.md)
- Implementation plan (incl. the Sprint calibration record): [`docs/superpowers/plans/2026-12-23-market-hustle-mvp.md`](./docs/superpowers/plans/2026-12-23-market-hustle-mvp.md)
- Music provenance: [`music/README.md`](./music/README.md)

### Known limitations

- **No real ads, no real RP value, no payouts** — see disclaimers above.
- **Local-only save**: one save per browser profile; no sync, no accounts, no anti-cheat
  (the upstream design's server authority is out of scope for this MVP).
- **Telegram is shell-only**: the SDK and layout integration work, but there is no identity,
  `initData` verification, cloud save, payments or deep-link handling yet — progress stays
  in the viewer's browser.
- **Sprint quotas are calibrated constants** (`SPRINT_BASE_QUOTAS = [100, 500, 80_000]`
  × round ramp `[1, 1.05, 1.10]` → stage-1 quotas 100 / 525 / 88,000, +6% per stage): the
  spec's original quotas were unreachable for the reference bot, so only the quota
  constants were rescaled during Task 9 — see the calibration record in the plan.
- Manual *listening* verification of the music/SFX mix (layer balance, crossfades, no
  clipping by ear) is pending a human pass; assets are verified to load (HTTP 200,
  non-empty) and decode in-browser by `e2e/resilience.spec.ts`.