# Market Hustle: Telegram idle game design

*Dec 20, 2026 · Oluwadamilare*

> This is the readable Markdown version of the original PDF: [market-hustle-design.pdf](./market-hustle-design.pdf)

## Concept

**Market Hustle** (working title) is a Telegram Mini App idle game in which players grow a small business into a global company, and half of the ad revenue the game earns goes back to them.

- **Setting:** a business tycoon with fictional cities. It is culturally neutral, with nothing tied to Nigeria or any other country.
- **Audience:** Nigeria first, then global. The neutral theme and wording keep that expansion open.
- **Rhythm:** 2–3 sessions a day, with an 8-hour offline earnings cap.
- **Ads:** Adsgram rewarded video, shown only as optional boosts.
- **Money:** players earn Reward Points (RP) and share a monthly cash pool. The player side is 50% of ad revenue.
- **Budget:** $0 to build and launch.

## Core loop

The game runs on five nested loops, from seconds to a season, so every visit has a short goal and a long one.

1. **Seconds:** tap the business for a small bonus and buy upgrades as soon as they are affordable. The first upgrade takes under 10 seconds.
2. **Each session (2–3 a day):** collect up to 8 hours of offline earnings, spend them on upgrades, then optionally watch a boost ad.
3. **Daily:** a login streak and 3 small goals, which pay Reward Points.
4. **Weekly:** a leaderboard with a prize pool.
5. **Season (4 weeks):** a themed event with fresh rankings, limited collectibles and the next story chapter.

Long-term progression comes from four systems:

- **Relocation (prestige):** reset into a bigger fictional city (same 6 businesses, new look, steeper costs) for a permanent income bonus. An engaged player reaches the first relocation in about 3 days.
- **Seasons:** fresh rankings each season.
- **Collection:** staff and shop types to collect, each with a small perk.
- **Story chapters:** a light rags-to-riches storyline that unlocks in stages.

Proposed retention touches: a streak freeze day, a welcome-back bonus after a few days away, and a bot message when the offline cap is full.

## Coins economy

Coins run the game and are unlimited, and they can never be converted into Reward Points. Each upgrade level costs more than the last and adds a fixed income.

$$\text{cost}(n) = \text{base} \times 1.15^{n}$$

**Worked example:** a first business with base cost 10 Coins that adds 0.5 Coins per second per level. Payback time is cost ÷ income.

| Level | Next-level cost (Coins) | Payback time |
|------:|------------------------:|--------------|
| 1  | 11.5   | 23 s |
| 10 | 40.5   | 81 s |
| 25 | 329    | about 11 min |
| 50 | 10,837 | about 6 h |

Costs outgrow income, so every business slows down. Unlock the next business when payback reaches 10–15 minutes (about level 25 for the first business). Each new business costs about 50x more and earns about 10x more; the simulator chose these values so the pacing targets below hold.

- **Session rule:** the next goal on screen costs 40–120% of one 8-hour offline window's earnings.
- **Offline earnings:** 8-hour cap at 100% rate. A later Warehouse upgrade can raise the cap to 12 or 16 hours.

### Pacing to the first relocation

| Day | Target |
|----:|--------|
| 1 | Business 3 unlocked, first boost watched |
| 2 | Business 5, first season goals |
| 3 | Relocate to the second city (+50% permanent income; later relocations +25% each) |

Simulator results for a regular player (3 visits a day): business 3 at 6 h, business 5 at 24 h, business 6 at 48 h, relocation at 3.0 days. Casual players relocate at 4.0 days, heavy players at 2.25 days, and players who never watch ads at 3.25 days. Settings: 1.15x cost growth per level, income doubles every 25 levels, about 20 billion lifetime Coins to relocate, 4 ads a day for new accounts. Test changes in the balance simulator.

### Later cities

Each relocation moves the player to a new fictional city with the same 6 businesses in a new look. Costs rise 2x per city and the lifetime Coins needed to relocate double. Relocating gives a permanent income bonus: at least +50% after the first relocation and at least +25% more after each later one. These are the minimums, paid if the player relocates the moment the target is reached. A player who keeps playing past the target earns a bigger bonus: an extra +30% for each doubling of lifetime Coins beyond the target, counting up to 3 doublings (+90% at most). The +30% and the cap of 3 are chosen, based on simulator tests: for the regular player, the best wait is about 1.5 doublings, which gets them to city 6 around day 37 instead of day 40, and the saving grows to about 19% by city 9. Waiting 4 doublings backfires (day 51). Players get 10 ads a day once they have relocated.

| Relocation | Regular player reaches it | Gap since the last |
|------------|---------------------------|--------------------|
| City 1 to 2 | day 3.0 | 3.0 days |
| City 2 to 3 | day 6.5 | 3.5 days |
| City 3 to 4 | day 13.0 | 6.5 days |
| City 4 to 5 | day 22.5 | 9.5 days |
| City 5 to 6 | day 39.5 | 17.0 days |

The game launches with 6 cities. New cities follow around day 30 and day 90 after launch, then every 2–3 months, because each city takes about twice as long as the one before. The regular player reaches city 7 at day 71, city 8 at day 135 and city 9 at day 257; heavy players reach them at days 61, 115 and 218. Until the next city arrives, a player at the last city can repeat it under the same rule as any relocation: reset at the target for the minimum bonus, or keep playing for a bigger one. Casual players reach city 6 at day 53, heavy players at day 32.5, and players who never watch ads at day 45. The balance simulator models these cities, but not yet the extra bonus for waiting.

## Reward Points and the cash pool

Only Reward Points (RP) share in the cash pool, and the player side is 50% of verified ad revenue, so the game never owes more than it has received.

Ways to earn RP: boost ads, sponsored tasks, daily streak and goals, achievements, collection sets, season goals and rank, an active-days bonus, and a one-time wallet bonus. Referrals pay from their own pool, not in RP.

| Source | Type | Amount | Limit |
|--------|------|--------|-------|
| Boost ad | Backed by ad revenue | 10 RP | 10 a day (4 for new accounts) |
| Sponsored task (Adsgram task ads) | Backed by ad revenue | 15 RP (proposed) | 3 a day |
| Daily streak and goals | Engagement | up to 20 RP a day | daily |
| One-time achievements | Engagement | 10–50 RP each (proposed) | once each |
| Collection set completion | Engagement | 25 RP per set (proposed) | once per set |
| Season event goals | Engagement | up to 100 RP a season (proposed) | per season |
| Season leaderboard rank | Engagement | by final rank | per season |
| Monthly active-days bonus | Engagement | 50 RP for 20 active days (proposed) | monthly |
| Wallet connect | One-time | 20 RP | once |

- 10 RP per completed boost ad, up to 100 RP a day from ads.
- Streak plus daily goals: at most 20 RP a day.
- **Settlement guard:** engagement RP (everything not backed by an ad or a sponsored task) cannot exceed 30% of the month's total RP. If it does, it is scaled down proportionally.

The payout rate floats with revenue:

$$\text{RP value} = \frac{\text{player pool for the month}}{\text{total RP issued that month}}$$

The referral pool is 10% of the player side (chosen). The split of the rest, 70% base RP share and 20% weekly leaderboard prizes, is proposed.

**Worked example:** 1,000 daily players, 6 ads each a day, $2 per 1,000 ad views (an estimate; check the Adsgram dashboard).

| Step | Amount |
|------|--------|
| Revenue (6,000 ads a day) | $12 a day, $360 a month |
| Player side (50%) | $180 |
| Base RP share (70%) | $126 |
| Weekly prizes (20%) | $36 |
| Referral pool (10%) | $18 |

The average player earns about $0.13 a month from the base share, so cash comes mainly from prizes and referrals. Set a $1 minimum cash-out and let balances roll over.

## Referrals

Referrers split a fixed referral pool in proportion to the verified ad revenue their friends generate, so there is no head-count cap and farming cannot make the game owe more.

- **Pot:** 10% of the player pool (about 5% of total ad revenue) each month.
- **Share:** your friends' verified ad revenue ÷ all referred players' verified ad revenue × the pot.
- **Qualifying:** a friend counts after playing 3 separate days, watching 5 boost ads and finishing their first relocation.
- **Window:** rewards run for 60 days per friend.
- **Guardrails:** no single referrer takes more than 20% of the pot, and referral payouts wait for Adsgram's final revenue.
- **Crew bonus:** +1% Coins per active referred friend, up to +10%. It never affects RP.

Worked example: the pot is $5, all referred players generated $30 of verified ad revenue, and your friends generated $6. Your payout is 6 ÷ 30 × $5 = $1.00.

## Boost ads and daily limits

Ads appear only as optional boosts, and strict limits keep them from tiring players or being scripted.

| Rule | Value |
|------|-------|
| Ad source | Adsgram rewarded video |
| Boost reward | x2 earnings for 1 hour, runs while the game is closed |
| Boost storage | up to 3 hours stacked |
| Daily ads | 10 per player; proposed: 4 for new accounts, 10 after the first relocation |
| Gap between ads | at least 3 minutes (proposed) |
| RP per ad | 10 |

The 3-hour storage cap spreads ads across sessions and stops anyone from clicking all 10 ads at once.

## Payouts and wallets

Players are paid in USDT or TON to their own wallet: the base share and referral pool monthly, leaderboard prizes weekly.

- **Adsgram to us:** Adsgram pays publishers in USD₮ on TON from a $100 minimum, or one smaller withdrawal from 10 USD₮ a month between the 1st and 5th (Adsgram publisher page; confirm current terms in the dashboard).
- **Us to players:** the monthly cycle runs after Adsgram's payout lands. Until the game holds a cash float, weekly prizes are awarded weekly but paid at the monthly settlement.
- **Rate:** variable, set by the formula in the points section, so nothing is promised at a fixed rate.
- **Minimum cash-out:** $1 (proposed), with balances rolling over. Unclaimed balances expire after 12 months of inactivity, with warnings in the bot at 9 and 11 months. Expired money returns to the next player pool.
- **Wallets:** connected through TON Connect, one wallet per account, unique across all accounts, checked at first cash-out.
- **Hot wallet:** holds only a small float.
- **Reserve (proposed):** hold back 20–30% of the platform side for revenue adjustments by the ad network.

## Anti-cheat

The server decides everything: the client only sends actions, never results.

- The server computes progress from timestamps, and the client never reports earnings.
- Telegram's signed `initData` is verified on every request.
- Ad rewards follow the ad-proof rules below.
- Rate limits, ad cooldowns and per-account daily caps apply (see the boost section). New accounts get lower ad caps until their first relocation.
- One wallet per account, unique across all accounts.
- Referral rewards are tied to verified ad revenue, with qualifying rules and a 60-day window.
- Coins and RP stay strictly separate, so idle time can never be turned into cash.

### Cash-out checker

Cash-outs are paid within 1–3 days of the request. After each monthly settlement credits balances, a player requests a cash-out and an automated checker scores it from 0 to 100, so you only review the risky ones by hand. All numbers below are starting values to tune with real data.

| Score | Result | Paid |
|-------|--------|------|
| 0–29 (low) | Approved automatically | next daily batch, within 24 hours |
| 30–59 (medium) | Held and re-scored with fresh data | within 48 hours |
| 60 and above (high) | RP frozen and sent to your review queue | within 3 days if cleared |

| Signal | Points |
|--------|-------:|
| Device or IP shared with other accounts | +25 |
| Wallet funded from the same source as another account's wallet | +25 |
| Referral ring: referrer and friends share a device, IP or wallet source | +30 |
| Ad timing too regular, or activity around the clock | +20 |
| Most RP comes from ads, with little real play (few taps and upgrades) | +20 |
| Account younger than 7 days or fewer than 5 play days | +15 |
| First ever cash-out | +10 |

### Ad proof

Adsgram can send your server a confirmation after each ad (the Reward URL), but it is optional and aimed at apps with more than 50,000 daily users, so it may not be available at launch. It sends the Telegram user ID only, not an ID for the specific ad. Until it is enabled:

- Before each ad, the server issues a one-time session ticket and starts a timer. The ticket expires and cannot be reused.
- The ad only pays RP if the player returns with a valid ticket after the minimum watch time.
- Every day, the ads the game recorded are compared with the ads Adsgram reports in its dashboard. A large gap pauses the accounts behind it and scales their RP down.
- Ask Adsgram support to enable the Reward URL. When it works, each paid ad also needs a matching Adsgram confirmation.
- Payouts come from real ad revenue, so faked ads can never make the game owe more. They can only dilute honest players' share, which the daily comparison is there to catch.

### Account weighting

- Telegram Premium accounts and older accounts (estimated from the Telegram user ID) earn full RP.
- Accounts that look very new earn about half RP for their first 7 days in the game, then full RP. An honest new user is slowed, never blocked.

### Bot checks

Assumed, not yet confirmed: checks run invisibly (timing, IP and device). Only a flagged account sees a light challenge before its next ad.

### Flagged accounts

- A flag freezes the account's RP and cash-out while it is reviewed.
- The player can appeal inside the bot.
- If the farming is confirmed, the frozen RP is voided and cash eligibility is removed. Voided RP leaves the monthly total, so honest players get a slightly higher rate.
- If it was a false flag, everything is restored in full.

## Art, assets and licences

The game uses pixel art built from CC0 sprite packs, edited to give it its own look.

- **CC0 only:** no attribution needed, and the assets can be edited and used commercially. A game that earns ad revenue counts as commercial use, so non-commercial licences are out.
- **Sources:** free packs such as those on Kenney and OpenGameArt, recoloured and modified. Check that each asset is CC0 before using it.
- **Asset log:** record each asset's source URL, licence, date and edits.
- **Look:** culturally neutral, with no real-country imagery.

## Zero-budget stack and growth

Launch costs $0 on free tiers, and the real bottleneck is traffic, not tools.

- **Build (proposed):** a Telegram bot through BotFather, the Mini App on a free host such as Vercel or Cloudflare Pages, Supabase's free tier for the database, and a TON hot wallet with a small float.
- **Cash flow:** no player cash can be paid before Adsgram's first payout arrives.
- **Growth:** the team's campus and organiser networks, Telegram communities, referrals and leaderboards.
- **Adsgram:** Mini Apps are reviewed in about 4–10 hours and must be working at the time of review. The page I read lists no minimum traffic for Mini Apps. Payouts start at $100, or $10 once a month between the 1st and 5th, and take 1–3 business days. The Reward URL may need a support request.

## Build plan

The game is built by vibecoding with Claude at 10–15 hours a week, which is about 12 weeks (120–180 hours). This is an estimate; adjust after the first two phases show your real pace.

| Phase | Weeks | What gets built |
|-------|-------|-----------------|
| 0. Setup | 1 | Apply to Adsgram and read its requirements and reward callback. Create the bot in BotFather, the GitHub repo and the Supabase project. Pick the six city names and the CC0 sprite packs. |
| 1. Server core | 2–3 | Verify Telegram `initData` on every request. Database tables. The idle engine: earnings from timestamps, the 8-hour offline cap, 6 businesses, upgrades. A plain placeholder screen is enough. |
| 2. Game UI | 4–5 | Pixel-art screens, tap bonus, relocation to the next city, daily streak and goals. Check the numbers against the balance simulator. |
| 3. Ads and RP | 6–7 | Adsgram boosts with one-time session tickets and a minimum watch time, the daily comparison with Adsgram's dashboard, daily caps and the 3-minute gap, and an append-only RP ledger. |
| 4. Social and wallets | 8 | Weekly leaderboard, referral tracking, TON Connect wallet linking. |
| 5. Anti-cheat and payouts | 9–10 | Signal logging, the cash-out risk score, a simple admin review page, and the monthly settlement script. |
| 6. Closed beta | 11–12 | About 50 friends play. Tune the economy and anti-cheat scores. Run a payout dry-run with tiny test amounts. Then public launch. |

Rules for the build:

- The server owns all game state from day one. Never move earnings logic into the client to save time.
- The RP ledger only ever adds rows, so every point can be traced.
- Do not promise cash to players until Adsgram's first payout has arrived.
- Launch gate: Adsgram has approved the Mini App and the session-ticket ad flow with the daily comparison works. The Reward URL is added when Adsgram enables it.

## Build checklist

Work from top to bottom. Each phase ends with a "done when" test: do not start the next phase until it is true. Tick items as you finish them.

### Phase 0: Setup (week 1)

- Create the bot in Telegram with BotFather (send `/newbot`). Save the bot token in a password manager and never paste it into code or chat.
- Create a private GitHub repo and add a `.gitignore` that excludes `.env` files.
- Create a Supabase project on the free tier and save its URL and keys as secrets.
- Pick the free host for the Mini App. Check each host's free-plan terms first: Vercel's free Hobby plan is for non-commercial use, and a game that earns ad revenue is commercial. Cloudflare's free tier is the safer starting point (confirm in its terms).
- Register as a publisher at Adsgram, add the Mini App as a platform, and create a Reward ad unit. Moderation takes hours, so do it early.
- Message Adsgram support: ask them to enable the Reward URL for your ad unit and to confirm any traffic requirements.
- Choose the six city names and a colour theme for each.
- Download CC0 sprite packs and record each in the asset log with its URL, licence, date and edits.
- **Done when:** the bot opens a blank Mini App page inside Telegram and Adsgram has your ad unit in review.

### Phase 1: Server core (weeks 2–3)

- Set up the project structure and keep every secret in environment variables.
- Verify Telegram's signed `initData` on every request and reject old sign-ins.
- Create the tables: players, business levels, and an events table that records every change.
- Build the engine: income per second, offline earnings with the 8-hour cap, buying upgrades, doubling every 25 levels, and the tap bonus.
- Write tests that copy the simulator: a regular player should have business 3 around 6 hours and relocate around day 3.
- Add rate limits and a unique request ID on every action that changes state, so a repeated request cannot be applied twice.
- Build a plain placeholder screen with Coins and a buy button.
- **Done when:** you can buy upgrades in Telegram, closing and reopening gives the right offline earnings, and editing a request by hand cannot change your Coins.

### Phase 2: Game UI (weeks 4–5)

- Edit the sprites into your own look and draw the six businesses.
- Build the tap, upgrade, offline-earnings and relocation screens, including a meter for the waiting bonus.
- Add the daily streak and three daily goals.
- Test on a cheap Android phone and on a slow connection.
- Compare in-game pacing with the simulator for all four player types.
- **Done when:** a friend plays for three days without you explaining anything.

### Phase 3: Ads and RP (weeks 6–7)

- Add the Adsgram SDK and set it up once per ad unit.
- Build the ad-session step: the server issues a one-time ticket that expires, and records the start time.
- Build the claim step: it checks the ticket, the minimum watch time, the daily cap (4 for new accounts, 10 after the first relocation) and the 3-minute gap.
- Build the boost: x2 earnings for 1 hour, stored up to 3 hours, running while the game is closed.
- Build the RP ledger so rows are only ever added, each with a source.
- Add the Reward URL endpoint with a secret in the URL, as soon as Adsgram enables it, and match each confirmation to a ticket.
- Write the daily comparison: ads the game recorded against ads in the Adsgram dashboard (enter the dashboard figure by hand at first).
- **Done when:** a test account gets RP exactly once per ad, reusing a ticket does nothing, and two ads within 3 minutes are refused.

### Phase 4: Social and wallets (week 8)

- Build the weekly leaderboard and record prize amounts.
- Build referral links, the qualifying rules (3 separate days, 5 boost ads, first relocation) and the 60-day window.
- Link wallets with TON Connect, one wallet per account and unique across accounts, with the one-time 20 RP bonus.
- **Done when:** two test accounts can refer each other only in the ways the rules allow, and a second account cannot use the same wallet.

### Phase 5: Anti-cheat and payouts (weeks 9–10)

- Log the signals: hashed IP, device details and ad timing.
- Apply the account weighting (half RP for the first 7 days on very new accounts).
- Build the cash-out risk score and the freeze, review and appeal flow.
- Build a password-protected admin page with the review queue.
- Write the monthly settlement script: RP value, the 30% limit on engagement RP, the referral pool, the 20–30% reserve and the 12-month expiry.
- Set up the payout wallet with a small float and a daily payout limit.
- Set up automatic database backups.
- Run a dry-run month with 50 test accounts and fake revenue.
- **Done when:** the dry run pays out exactly the pool, to the cent, and a faked account lands in your review queue.

### Phase 6: Beta and launch (weeks 11–12)

- Run a closed beta with about 50 friends for at least 7 days.
- Track day-1 and day-7 return rates, ads per daily player and how many accounts get flagged.
- Re-run the simulator with the real numbers and adjust.
- Write a short rules page: RP is not cash until settlement, the rate floats, and balances expire after 12 months of inactivity. Add a privacy note on what data you keep.
- Set up a support channel for players.
- Soft-launch in a few small Telegram communities before any big push.
- Do not promise cash until Adsgram's first payout has arrived.
- After launch: review ad revenue against claimed ads every week, and plan city 7 for about day 30 and city 8 for about day 90.

## Risks and honest numbers

- **Traffic is the real bottleneck.** The worked example earns about $360 a month at 1,000 daily players, and that assumes $2 per 1,000 views, which is only an estimate. Plan how the first 1,000 players will find the game before you build the late phases.
- **Test the real ad rate early.** Ad prices in Nigeria may be much lower than the launch-era figures I found. Run the beta with real ads, read the actual earnings in Adsgram's dashboard, and put them into the simulator before you promise players anything.
- **Players see points, not cash.** Until the first settlement, players only hold RP. Say this clearly in the game so nobody feels misled.
- **Check the rules on paying players.** Paying real money to users may carry legal or tax duties where you live, and Telegram and Adsgram have their own terms. I am not a lawyer, so read both terms and get local advice before launch.
- **Free tiers have limits.** Free Supabase projects are paused after a period of inactivity and have storage limits, so keep backups and plan to upgrade when revenue allows. Check the current limits before launch.
- **Telegram sign-in proves identity, not a human.** The signed `initData` shows which account is calling, but a script can still run a real account. That is why the ad tickets, caps, risk score and daily comparison exist.
- **Rough launch targets (proposed, not guarantees).** Treat about 30% of players returning on day 1 and about 10% on day 7 as a healthy sign for a casual mobile game. If the beta is far below this, fix the first three days before spending effort on growth.
- **Keep the first version small.** If the 12 weeks slip, cut collections, seasons and story chapters first. The loop, ads, RP and payouts are the parts that must work.

## Open decisions and next steps

### Next steps

1. Extend the balance simulator beyond the first city and test the upgrade curves for later cities.
2. Choose the six fictional city names and the relocation thresholds.
3. Ask Adsgram support to enable the Reward URL, and submit the Mini App for moderation.
4. Tune the anti-cheat scores and thresholds with real launch data, and build the cash-out review queue.
5. Start Phase 0 of the build plan: set up the bot, repo and database, and pick the city names and sprite packs.

### Proposed, not yet confirmed

- 70/20 split of the player side between the base RP share and weekly prizes.
- 4 ads a day for new accounts, and a 3-minute gap between ads.
- Streak freeze day, welcome-back bonus, and a bot message when the offline cap is full.
- A 20–30% reserve of platform-side revenue for ad-network adjustments.
- $1 minimum cash-out with rollover.
- Cash-out risk scores and thresholds, and the bot-check style (invisible, with a challenge only for flagged accounts).

### Open questions

- Will Adsgram enable the Reward URL for a new app, and how soon?