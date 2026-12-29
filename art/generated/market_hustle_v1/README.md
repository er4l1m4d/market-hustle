# Generated Market Hustle Art Pack v1

Art direction: hybrid pixel art for world assets, with the original warm timber / parchment / teal / gold UI palette.

The downloadable ZIP contains:
- `generated_v1.png`: 160×160 transparent 5×5 atlas, 25 icons at 32×32 each.
- `generated_v1.json`: coordinates using the game's existing atlas schema.
- `manifest.json`: stable IDs, category, file paths, frame geometry, anchors, palette, provenance and review status.
- `references/`: generated concept boards for visual direction only.

The PNG is also installed at `src/art/assets/generated_v1.png`, with its JSON sidecar registered as the `generated_v1` atlas in `src/art/atlas.ts`. The source pack remains in this folder for agent handoff and reproducibility.

## Current scope and limitations

This is a first production-oriented icon batch, not the full requested art refresh. The icons were extracted from a generated concept sheet, background flood-filled, centered and packed into a consistent grid. Some individual crops may contain edge artifacts or imperfect silhouettes. Every entry is marked `needs_visual_qa`; inspect at native size before shipping.

The concept boards are mood/layout references, not runtime assets. Do not crop their flattened mock UI or character poses into the game.

## Integration checklist

1. [x] Copy `generated_v1.png` into `src/art/assets/`.
2. [x] Add JSON metadata beside the atlas.
3. [x] Register the atlas in `src/art/atlas.ts`.
4. [x] Register all 25 sprite IDs in `src/art/assetUsage.ts`.
5. [ ] Connect selected icons to UI surfaces after visual review.
6. [ ] Run `npm run verify` and `npm run test:e2e` in a project checkout.

Character master art, action animation clips, the six city environment refreshes, and business-tier art remain separate production batches. Preserve existing game mechanics, save data and sprite identifiers during those passes.
