# Market Hustle — Art Direction & Agent Handoff

Status: visual direction and production contract. The concept sheets are references, **not production sprite atlases**: do not crop their mock UI or character poses into the game. Rebuild each deliverable as an individual transparent PNG or a validated atlas with metadata.

## 1. Visual direction

Preserve the game's warm timber / parchment interface identity and refine it into a cleaner, more legible pixel-art business sim:

- **World:** lively, readable pixel-art city scenes; retain the six fictional city identities and their distinct architecture.
- **UI:** warm timber surfaces, parchment cards, teal details, leaf-green positive actions, gold for currency and rewards, red only for danger.
- **Characters:** compact, expressive, consistent pixel silhouettes with clear role-specific clothing and readable poses at native size.
- **Rendering:** nearest-neighbour/pixelated presentation for pixel assets; transparent backgrounds for sprites; integer scaling where possible.
- **Hierarchy:** strong screen title, clear currency/income HUD, one obvious primary action, compact secondary actions, and consistent card spacing.

Suggested starting tokens (adjust against actual art samples before rollout):

| Token | Value | Use |
|---|---|---|
| background | #3A2216 | app shell / scene framing |
| panel | #6B3D24 | cards and panels |
| border | #2B1C26 | dividers and outlines |
| primary | #33812A | primary CTA / positive state |
| accent | #FFD45A | coins / highlights |
| text | #FFF3DA | primary text |
| muted | #FFE2A8 | secondary text |
| danger | #C94432 | errors / destructive state |

Do not recolour the six city atlases blindly: city art may keep its own palette. Apply the warm UI tokens to UI surfaces and create city-specific accent palettes only where the game already supports them.

## 2. Scope and asset inventory

Build in this order so the biggest shared surfaces improve first:

1. **UI kit:** panel corners/9-slice, buttons (normal/pressed/disabled/primary), tabs, HUD resource icons, progress bars, modal frame, toast states, toggles, badges, empty/locked states.
2. **Core city scene:** six city backdrops and their six business tiers; preserve existing sprite IDs and atlas contracts where possible.
3. **People:** player/hero master, customer looks A–D, office client, van customer; idle and walk loops before one-shot gestures.
4. **Business props:** shop goods, crates, bags, tools, delivery van, signs and city-specific decorative props.
5. **Progression:** staff portraits, story chapter illustrations, season reward chests, achievement and ranking badges.
6. **FX:** coin pop, purchase confirmation, level-up burst, unlock sparkle, relocation wipe and boost indicator.

Keep the current game systems and their semantics unchanged. This is a presentation and asset pass, not a redesign of the economy, save format, progression, ad rules or reward-point logic.

## 3. Agent-sprite-forge production workflow

Use the companion repository's skills as the production pipeline rather than hand-coding sprite pixels:

- `generate2dsprite`: generate one approved master per character/prop, then key, register, finish, QA and export. For pixel characters, use its pixel-look workflow so all poses share a measured pixel lattice.
- `video2dsprite`: derive character motion from an approved master, one action per clip; keep feet planted and identity, scale, facing and palette consistent. Review contact sheets before accepting.
- `generate2dmap`: use for environment plates, tiles, props and parallax backgrounds, not the character pipeline.
- `codeart2d`: use only when explicitly requested or when the media router reports no route. Disclose code-drawn output; do not silently substitute it for generated art.

Before producing a batch, inspect the relevant skill's current instructions and run its doctor/route check. Never claim a route or generation succeeded unless the tool reports a real artifact. Keep all work in a new versioned output directory.

## 4. File and metadata contract

Recommended structure:

```
public/art/
  ui/
    panels/ buttons/ tabs/ icons/ bars/ badges/ portraits/
  characters/
    player/ customers/ staff/
  cities/
    brightport/ amberfield/ neon_heights/ pinevale/ duskhaven/ frostmere/
  props/
  fx/
  manifests/
    assets.json
    animations.json
    palettes.json
```

For every asset, record:

- stable `id` (snake_case), category, source prompt/spec, source route and generation/version;
- PNG path, width, height, colour mode and alpha/transparency expectation;
- logical frame size, frame count, frame order, FPS and loop/one-shot flag for animations;
- anchor/pivot (especially feet), intended display size, facing and scale;
- palette ID, usage locations, existing game sprite ID mapping and review status.

Use a manifest entry shaped like:

```json
{
  "id": "customer_a_walk",
  "category": "character_animation",
  "file": "characters/customers/customer_a_walk.png",
  "frame": { "width": 32, "height": 48, "count": 6, "fps": 8, "loop": true },
  "anchor": { "x": 16, "y": 46 },
  "facing": "right",
  "palette": "market_hustle_v1",
  "reviewStatus": "pending"
}
```

The example frame dimensions are illustrative only. Measure and set dimensions from the approved master; do not force every asset into 32×48.

## 5. Integration rules

- Preserve the existing atlas JSON shape: `image`, `size`, and `sprites[]` with `name,x,y,w,h,frames,fps`. The current runtime uses horizontal frame strips (`x + frame * w)); do not silently switch to grid sheets.
- Preserve existing sprite names and update `src/art/assetUsage.ts` whenever adding, replacing or removing a sprite. Keep the exhaustive asset-usage tests passing.
- Keep art loading and drawing in `src/art`; keep game rules in `src/game`. UI components consume sprite IDs through the existing art primitives.
- Use transparent PNG for individual sprites and atlas images. Never bake labels, prices, button copy or dynamic numbers into art; render those in React/HTML.
- Keep source masters, editable specs, final frames, atlas JSON, QA reports and contact sheets. The game should consume only final exports.
- Use CSS for responsive layout, text and interaction states; use sprite art for visual surfaces and illustrations. Do not use a flattened screenshot as a game screen.

## 6. Quality gates

Every batch must include a contact sheet and machine-readable report. Check:

- transparent edges have no key-colour fringe;
- frames have consistent canvas size, character scale, feet/anchors and palette;
- walk cycles alternate leg silhouettes and loop without a pop;
- no unintended text, extra limbs, missing props, changing identity or clipped pixels;
- sprites remain readable at actual 1× game display size and at the game's integer upscale;
- reduced-motion mode still works and animations do not become required to understand state;
- atlas metadata references real frame bounds and every sprite has an asset-usage mapping.

Do not merge a batch with unreviewed animation frames or failed QA. Run `npm run verify`, `npm run test:e2e` and the backdrop verification after integration.

## 7. Suggested implementation sequence

1. Approve the hybrid world-art direction and original warm UI palette using the supplied concept boards.
2. Generate and review the UI kit; integrate the palette and UI primitives in isolation.
3. Generate the player/customer/staff masters and their first animation loops.
4. Refresh the six city/business art sets without changing atlas IDs or game logic.
5. Add props, progression art and FX; update the asset usage registry and tests.
6. Run full verification and compare screenshots at mobile and desktop sizes.

**Important:** the concept boards are mood/layout references. They contain illustrative text and mock screens that may be malformed; never treat that text or any flattened UI mockup as production content.
