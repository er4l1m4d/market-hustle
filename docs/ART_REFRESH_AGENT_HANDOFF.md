# Market Hustle — Art Refresh & Agent Handoff

> Status: art direction and production contract. This document is additive: preserve the existing game runtime and art pack until replacement assets have passed visual and automated QA.

## 1. Goal

Refresh the presentation of Market Hustle without changing the game's economy, progression, screen semantics, accessibility, or Telegram Mini App constraints. Keep the existing warm, playful pixel-art identity, but make sprites more expressive, environments more legible, and UI hierarchy cleaner.

The reference project is [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge). Use its `generate2dsprite`, `video2dsprite`, `generate2dmap`, and `generate2dmedia` workflows for image-generated art and deterministic cleanup/export. Use `codeart2d` only when explicitly requested or when the media route reports `no-route`; do not silently replace image-generated art with code-drawn substitutes.

## 2. What already exists — do not break it

- The game is a React + TypeScript + Vite Telegram Mini App.
- The stage is a logical **180 × 320** pixel canvas. Its parallax layers are `bg_sky`, `bg_skyline`, `bg_midground`, and `bg_ground`.
- `src/art/atlas.ts` imports bundled PNG/JSON atlas pairs and indexes sprites by name. The current sprite contract is `{ name, x, y, w, h, frames, fps }`; animation frames are arranged horizontally in one row.
- `src/art/cityStage.ts` draws sprites with smoothing disabled and positions the hero building at the existing stage anchor. Preserve the stage geometry and anchors unless the implementation explicitly updates and tests them.
- There are six city atlases: `brightport`, `amberfield`, `neon_heights`, `pinevale`, `duskhaven`, and `frostmere`. Common UI art lives in `common.png/common.json`.
- `src/art/assetUsage.ts` is the exhaustive sprite-to-surface registry. Tests fail for missing or unregistered sprites. Update it whenever atlas names change.
- `src/ui/art.tsx` and the shared UI primitives consume the atlas. Keep UI behavior and semantic HTML in React; art is decorative presentation, never the source of game state.

Before editing, inspect the latest versions of `src/art/atlas.ts`, `src/art/cityStage.ts`, `src/art/assetUsage.ts`, `src/ui/art.tsx`, `src/ui/kit.tsx`, `src/ui/Shell.tsx`, `src/index.css`, and all relevant screen components. Do not rely on this brief as a substitute for reading current code.

## 3. Visual direction

**Keep:** cozy handcrafted pixel art, warm market-town charm, chunky readable silhouettes, dark cocoa outlines, parchment/cream surfaces, gold coin accents, leafy green success states, muted teal secondary accents, and ember/red warning states.

**Improve:** cleaner pixel clusters, consistent outline weight, more distinct silhouettes between businesses, richer but controlled material shading, clearer foreground/background separation, expressive staff/customer poses, more readable icon silhouettes at 16–24 px, and stronger contrast between primary and secondary actions.

**Avoid:** cyberpunk/neon redesign, photorealism, glossy 3D, smooth vector gradients inside pixel sprites, tiny illegible details, baked-in labels/numbers, and stylistic drift between cities.

Palette anchors from the current UI (treat as starting points, not a requirement to recolour every existing asset):
- cocoa/ink: `#2a211c` / `#2b1c26`
- deep wood: `#3a2216`, `#4a2a1a`, `#6b3d24`
- parchment: `#fff3da`, `#ecdcb8`, `#ffe2a8`
- gold: `#f2b63c`, `#ffd45a`
- leaf: `#a5ee86`
- teal: `#2f8f83`, `#8fc4c4`
- ember: `#b44a32`, `#f57a35`

The supplied concept images are visual exploration only. They are not production sprite atlases: generated layouts may contain inconsistent labels, merged cells, imperfect grid alignment, or decorative backgrounds. Never slice a concept board and ship it directly.

## 4. Production batches

Work in small reviewable batches. Generate one master style sample and get visual approval before scaling the direction across the full pack.

### Batch A — Common UI atlas
- Resource icons: coin, reward point, boost, wallet, staff, season, streak, achievement, settings, close, back, lock, info, warning, success.
- Navigation icons for Upgrades, Daily, Sprint, Crew, and More; selected and unselected states.
- Reusable panel, modal, toast, button, tab, toggle, progress bar, cap meter, and timer frames.
- Six business-tier badges, six staff/collection badges, and clear empty/locked/claimed states.
- Every control state must remain distinguishable in grayscale and at the smallest rendered size.

### Batch B — People and motion
- One player/owner character master, approved before animation.
- Six staff portraits with distinct roles and silhouettes.
- Four customer looks plus office/client and van customer variants, retaining the existing gameplay roles.
- For walking NPCs: standing + walk loop; optional order/receive/pay/walk-out beats only if the current customer simulation can use them.
- For staff: portrait first; optional idle/bounce/celebrate clips only where a screen actually displays motion.
- Maintain identity, clothing, hair, proportions, facing, and palette across every frame. No new props or costume changes between frames.

### Batch C — Business and city art
- Preserve the six existing city identities and six business tiers per city. Improve the silhouette and visual storytelling of each tier rather than replacing the progression with unrelated buildings.
- Refresh the four parallax layers per city as a coherent set with consistent horizon, lighting, and depth.
- Add modular props only when a screen or scene has a real use for them: signs, crates, planters, lamps, awnings, benches, delivery van, market goods, construction details.
- Keep the 180 × 320 stage composition and hero-building anchor compatible with `cityStage.ts`.

### Batch D — Feedback and effects
- Coin/pay particles, purchase flash, level-up sparkle, unlock burst, relocation wipe, boost pulse, season reward reveal, and toast/status accents.
- Prefer short, legible effects with reduced-motion fallbacks. Do not add persistent motion that competes with the tap/upgrade loop.

### Batch E — UI polish
- Review the home/city HUD, Upgrades cards, Daily goals, Sprint, Crew, More hub, Story, Seasons, Rankings, and all modals.
- Improve hierarchy, spacing, information grouping, tap targets, and empty/locked/ready states while retaining the existing warm palette.
- Keep text, numbers, prices, progress, and interactive states as live DOM text. Never bake text into generated art.
- Keep keyboard navigation, focus visibility, reduced-motion support, responsive layout, and Telegram safe-area behavior intact.

## 5. Agent Sprite Forge workflow

1. Install Agent Sprite Forge and its dependencies following its upstream README. Keep all five skill folders together because scripts call sibling skills by relative path.
2. Run the Forge capability check once. Record the resolved image/video route and provenance in the output manifest; do not claim image generation if no route ran.
3. Read the relevant skill's `SKILL.md` and referenced contract before issuing commands.
4. For each character, create a master still with `generate2dsprite`, show multiple takes, and obtain approval before animation. Do not animate a concept-board crop.
5. For ordinary character actions, use `video2dsprite` / `sprite_set.py` from the approved master. Plan only actions the game needs. Review every action contact sheet and final sheet; numeric QA cannot judge identity or anatomy.
6. For icons, props, and effects, use the image-generation route and the deterministic sheet/palette/registration/export tools. For maps and environment layers, use `generate2dmap`, not the sprite skill.
7. Use pixel finish / pixel-look tools for this game's sprites. Do not ask the image model to invent a pixel grid and assume it is exact; let the Forge measure and finish onto a consistent grid.
8. Run the relevant QC, inspect review images at 1× and intended display scale, and retain source prompts, route receipts, QA JSON, palette, and provenance.
9. Export transparent PNGs and a manifest. Keep a lossless source copy; use nearest-neighbour rendering for pixel art.

## 6. Runtime adapter contract

Agent Sprite Forge exports richer animation metadata than the current Market Hustle atlas loader. Do not wire its output directly into the game without an adapter.

The final game-facing atlas sidecar must match the existing shape:

```json
{
  "image": "common.png",
  "size": [1024, 1024],
  "sprites": [
    { "name": "icon_coin_v2", "x": 0, "y": 0, "w": 24, "h": 24, "frames": 1, "fps": 0 },
    { "name": "cust_a_walk_v2", "x": 0, "y": 32, "w": 24, "h": 32, "frames": 6, "fps": 8 }
  ]
}
```

Rules:
- `x,y` identify the top-left of frame 0; `w,h` are one frame's dimensions; frames are a contiguous horizontal strip.
- `frames` is a positive integer. `fps` is the playback rate expected by the existing renderer.
- Every frame in a strip has identical dimensions and baseline/root placement. For walking characters, feet must remain planted relative to the frame baseline.
- PNGs use transparency; no checkerboard, matte, shadow baked outside the intended silhouette, labels, guides, or cell borders.
- Keep a separate rich animation manifest (source frames, ticks, events, loop/one-shot, anchor, scale, palette, provenance, QA). Write a small adapter/export step to derive the current atlas JSON; do not discard Forge metadata.
- Use stable, semantic sprite names. Avoid positional names such as `sprite_17` or names that depend on atlas packing order.
- Keep new assets additive (for example, `common_v2`) until all consuming screens are migrated. Do not replace the current atlas in one unreviewed sweep.

Suggested rich manifest entry:

```json
{
  "id": "cust_a_walk_v2",
  "source": "agent-sprite-forge",
  "art_source": "image",
  "view": "side",
  "frame_size": [24, 32],
  "anchor": [12, 30],
  "loop": true,
  "fps": 8,
  "frames": ["frames/000.png", "frames/001.png", "frames/002.png"],
  "events": [],
  "palette": "market-hustle-warm-v1",
  "qa": { "status": "accepted", "reviewed_at": "YYYY-MM-DD" }
}
```

## 7. Suggested repository layout

```
art-work/
  references/
    market-hustle-art-direction.png
    market-hustle-ui-direction.png
  masters/
    player/
    staff/
    customers/
    businesses/
  source/
    prompts/
    forge-receipts/
    animation-manifests/
    qa/
  exports/
    common_v2.png
    common_v2.json
    brightport_v2.png
    brightport_v2.json
    ...
  previews/
    contact-sheets/
    in-game/
```

Only the validated exports should be copied into `src/art/assets/`. Keep working files outside the production import path.

## 8. Acceptance gates

- [ ] A single approved master establishes the pixel scale, outline weight, palette, and lighting.
- [ ] All new sprites have transparent backgrounds and clean edges; no accidental matte/halo.
- [ ] Every animation has consistent identity, frame size, baseline, and loop seam.
- [ ] Every atlas sidecar matches the runtime schema and every referenced rectangle is in bounds.
- [ ] No text, prices, values, or gameplay state are baked into images.
- [ ] `ASSET_USAGE` maps every shipped sprite to at least one real UI/scene surface.
- [ ] Existing asset-usage, atlas, stage, visual, accessibility, and E2E tests pass.
- [ ] Run `npm run verify`, `npm run test:e2e`, and `npm run verify:backdrop` where available.
- [ ] Compare before/after screenshots at mobile widths and desktop preview size.
- [ ] Check reduced-motion mode and keyboard/focus behavior.
- [ ] Preserve the existing art pack and provide a rollback path until the refreshed pack is accepted.

## 9. Implementation order

1. Inspect and screenshot current screens; map each existing sprite to its current consumer.
2. Approve one common UI icon + one staff portrait + one city building as style tests.
3. Finish Batch A common UI icons and panels; integrate behind an additive atlas.
4. Finish Batch B NPC/staff masters and only the animations needed by current screens.
5. Finish Batch C city art one city at a time, verifying the 180 × 320 stage after each city.
6. Finish Batch D effects and Batch E UI polish.
7. Update the asset registry, tests, and documentation in the same PR.
8. Ship a preview branch and compare it against the current build before merging.

## 10. Important scope boundary

This is an art/UI refresh, not a game redesign. Do not alter prices, rewards, income, timers, progression, save schema, ad logic, or RP semantics. Do not make Preview RP look like real cash, and do not imply the simulated ad flow is a live ad integration. Keep all current preview-only disclaimers visible wherever the relevant features appear.
