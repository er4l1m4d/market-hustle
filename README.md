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