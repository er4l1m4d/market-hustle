# Generated Market Hustle Art Pack v1

Art direction: hybrid pixel art for world assets, with the original warm timber / parchment / teal / gold UI palette.

The downloadable ZIP contains:
- `generated_v1.png`: 160×160 transparent 5×5 atlas, 25 icons at 32×32 each.
- `generated_v1.json`: coordinates using the game's existing atlas schema.
- `manifest.json`: stable IDs, category, file paths, frame geometry, anchors, palette, provenance and review status.
- `references/`: generated concept boards for visual direction only.

The PNG is distributed in the accompanying ChatGPT artifact ZIP; place it beside these metadata files when importing the pack. It is not yet wired into the runtime atlas registry.

## Current scope and limitations

This is a first production-oriented icon batch, not the full requested art refresh. The icons were extracted from a generated concept sheet, background flood-filled, centered and packed into a consistent grid. Some individual crops may contain edge artifacts or imperfect silhouettes. Every entry is marked `needs_visual_qa`; inspect at native size before shipping.

The concept boards are mood/layout references, not runtime assets. Do not crop their flattened mock UI or character poses into the game.

## Integration checklist

1. Copy `generated_v1.png` into `src/art/assets/`.
2. Move/copy the JSON metadata into the art assets location.
3. Register the new PNG and JSON in `src/art/atlas.ts`.
4. Add each sprite ID to `src/art/assetUsage.ts`.
5. Use the existing sprite primitives; keep all text and dynamic numbers as UI text.
6. Run `npm run verify` and `npm run test:e2e`.

Character master art, action animation clips, the six city environment refreshes, and business-tier art remain separate production batches. Preserve existing game mechanics, save data and sprite identifiers during those passes.
