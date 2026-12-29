# Market Hustle — Character Roster

## Goal
Create a reusable, visually consistent population of customers, employees, business owners, and special NPCs, independent of the player-avatar PR.

## Included
- Stable, hand-authored identities with role, rarity, personality, appearance, and supported actions.
- Role-based roster queries and stable ID lookup.
- Deterministic procedural appearance variation keyed by entity ID.
- Shared idle, walk, work, and celebrate animation timing/frame contracts, including reduced-motion support.
- A reusable pixel-style SVG character renderer.
- A live city roster layer mounted in the Home / TapStage scene.
- Customer identities rotate through market foot traffic.
- Visible employee characters are derived from the player's unlocked staff count.
- Business-owner visits rotate on the city scene clock; business unlock events can bring an owner into the market.
- Achievement-ready and relocation events can bring a special visitor into the market.
- Reduced-motion mode freezes roster animation and does not start the scene timer.
- Unit tests for roster role coverage, deterministic variation, animation contracts, customer/owner presence, and staff-unlock rendering.

## Architecture
Domain contracts live under `src/game/characters`; character drawing lives under `src/art/roster`; `src/ui/RosterStage.tsx` connects roster roles to the live city scene. The stage is mounted through Home's existing TapStage children layer and does not modify the canvas simulation, save schema, economy, or staff unlock rules.

## Deliberate boundaries
This pass is visual character population and event-driven visitor presentation. It does not introduce new economy rewards, dialogue trees, hiring mechanics, or persistent NPC state. Existing customer service/economy simulation remains authoritative; the roster layer adds named character identities to the visible market rather than replacing that simulation. Employee count mirrors actual unlocked staff, while the current art roster supplies the visible employee archetypes.

## Independence
Based directly on `main`; no dependency on PRs #1 or #2. Current changed paths are disjoint from both PRs, so each can be reviewed and merged independently.
