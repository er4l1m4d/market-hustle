# Market Hustle — Player Avatar Customization

**Status:** Approved direction; first data-model slice implemented on `feat/player-avatar-customization`.
**Visual direction:** Hybrid pixel art, matching the existing Market Hustle character scale, palette, outline and animation style.

## Product decision

New players should create a small, recognizable version of themselves before entering Brightport. This gives the player a personal stake in the world and makes the little character seen on the city stage feel like *their* shopkeeper, not a generic NPC.

Customization is cosmetic only. It must never affect income, tap gain, business costs, staff perks, Sprint balance, Preview RP or progression.

## Player journey

1. First launch: show the short welcome/onboarding introduction, then **Create your shopkeeper**. Skipping the tutorial jumps to avatar creation rather than bypassing it.
2. Customize: preview the avatar live while choosing available cosmetic slots.
3. Confirm: save the choices and enter Brightport.
4. Later edits: expose **My Avatar** at the top of Crew (or the existing profile/identity area if the UI structure makes that cleaner). Players can reopen the same creator without resetting progress.
5. Existing saves: silently receive the default avatar. Do not interrupt returning players with a forced creator.

## Initial customization slots

| Slot | Starter choices | Notes |
|---|---|---|
| Skin tone | 6 tones | Consistent palette across all animation frames |
| Hairstyle | Short, curly, braids, locs, bun | Silhouette must remain readable at stage scale |
| Hair colour | Black, brown, copper, blonde | Deliberate palette, not unrestricted RGB |
| Outfit | Market apron, casual, overalls, formal | Outfit is the strongest visible player identity cue |
| Accessory | None, cap, headwrap, glasses, earrings | One slot initially to keep layering and overlap manageable |

All starter options are available immediately. Future cosmetic unlocks may be tied to milestones, story chapters or seasonal rewards, but that is a later feature and must not introduce paid/randomized cosmetics into this first version.

## Art and rendering contract

- Build the player from aligned, transparent modular layers rather than pre-rendering every possible combination.
- Current renderer layer order: shadow → body → head → hair → accessory. Each layer has its own renderer and can be replaced independently.
- Character layers share one logical coordinate space and foot anchor; animation timing is owned by the scene/renderer, not individual cosmetics.
- The same avatar composition must be used in the city stage, avatar creator preview, and any compact player/profile card.
- NPCs, customers and staff retain authored identities; player choices must not recolour the entire cast.
- Use the same idle/walk/work animation timing for every valid combination. Cosmetics must not alter gameplay hit areas or interaction logic.
- Use a small fixed palette and strong silhouette/value contrast so the player remains recognizable against all six city backdrops.
- If a cosmetic asset is missing or invalid, fall back to the corresponding default part without breaking the save or hiding the player.

## Save contract

- Persist only stable cosmetic IDs in a new `avatar` save slice.
- The current schema remains `SaveV1`; adding this optional slice is a backward-compatible normalization change, just like the existing story/season slices.
- Unknown IDs and missing fields normalize to the default selection.
- New Game returns to the default avatar.
- Do not store generated image data, arbitrary CSS colours, or external URLs in the save.
- The initial catalog lives in `src/game/avatar.ts`; art files can be added later without changing the save format.

## Acceptance criteria for the feature

- New players can customize all five slots before entering the game.
- A live preview updates immediately and matches the in-world shopkeeper after confirmation.
- Returning players are not forced through setup.
- The avatar can be edited later without losing game progress.
- All combinations use aligned layers and remain visually coherent in idle, walk and work states.
- Keyboard and touch controls work; each option has an accessible label and visible focus state.
- Reduced-motion mode disables preview animation.
- Old, partial and malformed saves load safely with defaults.
- No economy, progression, ad, RP or Sprint rules change.

## Implementation status

The branch currently includes:
- `SaveAvatar` save data, stable starter cosmetic IDs, defaults and safe normalization.
- Creator UI in onboarding and Crew, with live cosmetic controls and autosave.
- In-world shopkeeper rendering with idle bob, tap/work reaction and reduced-motion support.
- A modular character renderer in `src/art/characters/`: shared palette, typed layer contract and independently addressable shadow/body/head/hair/accessory renderers.
- Focused tests for save migration, store isolation, creator interactions, rendering variants and the modular layer contract.

The modular renderer is a structural foundation, not the final production sprite set. The next art pass should replace the hand-drawn primitive layers with aligned transparent sprite assets while preserving the stable cosmetic IDs, shared foot pivot and layer contract. The creator preview is still a separate SVG implementation and should be unified with the in-world renderer in a follow-up.

Automated verification has not yet been run in this environment. Run `npm run verify` and `npm run test:e2e` before merging.

### Character animation and art pass

- Added a dedicated animation definition module with pixel-grid idle, work and walk loops.
- Extended the shared character draw state with animation phase and action support.
- Added alternating leg poses for walking, two reach poses for work, and subtle highlight/shadow passes for more dimensional clothing, hair and face rendering.
- Reduced-motion mode selects a deterministic first frame for every action.
- Added focused animation-loop and reduced-motion tests.
- The current art remains code-drawn pixel artwork rather than final authored sprite-sheet PNGs. The layer registry and shared anchor are designed so sprite-sheet renderers can replace these procedural layers without changing cosmetic save data.
