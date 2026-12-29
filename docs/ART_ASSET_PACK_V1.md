# Market Hustle — Generated Art Pack v1

## Approved direction
- **World art:** hybrid pixel art — detailed isometric buildings and environments, simpler readable characters.
- **UI:** preserve the original warm market identity: timber browns, parchment cream, teal, leaf green and gold.
- **Avoid:** generic dark/navy dashboards, flattened UI screenshots as runtime UI, and generated text baked into assets.

The current src/index.css has been restored to the original warm palette on this branch. The existing UI system remains the source of truth for layout and interaction styling.

## Generated deliverable
The first generated asset pack is available as market_hustle_art_pack_v1.zip in the accompanying handoff. It contains:
- generated_v1.png: transparent 160×160 PNG atlas with 25 icon frames, each 32×32.
- generated_v1.json: atlas metadata using the runtime's image,size,sprites[] shape.
- manifest.json: stable asset IDs, frame geometry, anchors, palette, source and review status.
- references/: generated visual direction boards. These are references, not runtime art.

The icon atlas includes coin, RP badge, wallet, player portrait, shopfront, checklist, trophy, achievement badge, energy, ×2 boost, watch-ad, sleep, regular customer, closed/open chest, settings, close, back, home, upgrade, level-up, warning, success, lock and delivery van.

## Asset integration contract
The game runtime uses imported atlas JSON/PNG pairs in src/art/assets/. To integrate the pack:
1. Copy generated_v1.png and generated_v1.json into src/art/assets/.
2. Import both in src/art/atlas.ts and register a new generated_v1 source in ATLAS_SOURCES.
3. Add each new sprite ID to src/art/assetUsage.ts with its actual consuming surface and intended display size.
4. Add tests for atlas dimensions, sprite bounds, unique IDs and asset-usage completeness.
5. Only then switch individual UI surfaces to the new IDs.

Do not replace common.png or any city atlas wholesale: the existing pack contains 345 atlas entries and its names are referenced throughout the game. The generated v1 atlas is additive.

## Quality status and limitations
The 25 icons were cropped from a generated concept sheet, keyed by flood-filling only connected near-black background pixels, centered and packed into fixed 32×32 frames. They are a first-pass generated asset pack, not a fully approved production art bible. The manifest marks them needs_visual_qa; review each icon at native size for edge fringe, readability, palette consistency and semantic accuracy before shipping.

The concept boards are not production sprite sheets. Character animation must be generated from one approved character master per identity, one action per clip, then registered and reviewed. Environment refreshes must be generated as dedicated city plates / tile and prop kits, not cropped from a UI mockup.

## Next production batches
1. Approve player and customer character masters.
2. Generate idle and walk cycles from each approved master; keep a fixed canvas and feet anchor.
3. Build dedicated prop kits and business-tier art for all six cities.
4. Generate city-specific environment plates and tilesets.
5. Integrate reviewed assets incrementally, preserving existing game logic, save data, atlas IDs and customer simulation.

## Source and tooling
Art direction and asset pipeline are based on the supplied Agent Sprite Forge repository. Use generate2dsprite for masters, props, icons and FX; video2dsprite for character action clips; and generate2dmap for city plates, tiles and map props. Keep prompts, masters, contact sheets, manifests, QA reports and final exports together.