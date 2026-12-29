# Market Hustle — Character Roster

## Goal
Establish a consistent, reusable population of customers, employees, business owners, and special NPCs without coupling this work to the player-avatar PR.

## Included
- Stable, hand-authored character identities with role, rarity, personality, appearance, and supported actions.
- Role-based roster queries and stable ID lookup.
- Deterministic procedural appearance variation keyed by entity ID (no random flicker between renders).
- Shared idle, walk, work, and celebrate animation timing/frame contracts, including reduced-motion support.
- A reusable pixel-style SVG sprite component for previews and roster cards.
- Unit tests for role coverage, unique IDs, action suitability, deterministic variation, and animation behavior.

## Architecture
All domain contracts live under `src/game/characters`; the reusable view lives under `src/art/roster`. This PR is based on `main` and deliberately does not import the player-avatar branch or alter shared scene/store files. It can therefore be reviewed and merged independently.

## Follow-up integration
Connect roster instances to customer traffic, staff slots, business-owner encounters, and special-event spawning in the scene/game loop. The current implementation provides the content and rendering primitives; it does not yet replace existing live NPC/gameplay entities or add spawn/economy behavior.
