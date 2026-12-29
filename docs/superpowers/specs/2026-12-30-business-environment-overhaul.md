# Business & Environment Artwork Overhaul

**Branch:** `art/business-environment-overhaul`  
**Base:** `main`  
**Status:** In progress — first district-finishing pass implemented.

## Art direction

Market Hustle should feel like a hand-built, warm pixel-art world. Keep the existing parchment, timber, teal and gold language as the shared foundation. Each city gets its own materials, lighting and street personality; none should become a generic recolour of another city.

### District identities

| City | Visual identity | Material / accent language |
| --- | --- | --- |
| Brightport | Busy harbour market | Weathered blue timber, sea-glass teal, warm brass, gulls and water glints |
| Amberfield | Orchard and grain town | Sun-baked clay, harvest ochre, leaf green, field details |
| Neon Heights | Playful technology district | Deep indigo, electric teal, restrained coral-pink signage |
| Pinevale | Woodland craft settlement | Pine green, honey amber, timber and planted verges |
| Duskhaven | Lantern-lit waterfront | Muted plum, dusk violet, amber lights and reflective details |
| Frostmere | Snowbound trading town | Frosted blue, pale stone, warm cocoa accents and snow glints |

### Business progression language

The six business tiers should read as a progression in scale and permanence, not merely six unrelated buildings:

1. **Street-level starter:** temporary, handmade, open-air and approachable.
2. **Small storefront:** permanent frontage, clearer signage and a defined customer entrance.
3. **Specialist venue:** a stronger roofline, a recognisable trade-specific feature and richer trim.
4. **Workshop / production site:** visible equipment, service access and functional exterior details.
5. **Large operation:** broader footprint cues, loading/storage elements and stronger structural rhythm.
6. **Headquarters:** the district landmark, tallest/most legible silhouette and a signature city-specific crown.

The current six city atlases already contain individual 64×64 business sprites and separate locked/idle/flash states. Brightport's idle sprites have eight frames; the other city packs currently expose two. This pass preserves those assets and builds a coherent environment finish around them rather than silently replacing existing artwork.

## Implemented in this pass

- Added a reusable six-city palette and district resolver in `src/art/districtDetails.ts`.
- Added city-specific pixel details: harbour glints and gull cues, harvest/foliage details, neon signage accents, lantern glows and frost particles.
- Added a shared street finish with curb, paving rhythm and district-specific material patterns.
- Added small district edge fixtures above the rear plots, deliberately kept clear of customer paths.
- Integrated the finish into the existing `drawStreet` pipeline, so it renders in the live city scene without changing save data or gameplay.
- Added tests for six-city coverage, pixel-aligned drawing and reduced-motion determinism.

## Remaining work

- Review all six city atlases at native scale and identify weak/mismatched business silhouettes.
- Produce a proper master business-art sheet and per-tier visual variants, keeping each city's trade identity.
- Expand environmental set dressing beyond the street edge: skyline landmarks, trees/harbour/market structures, weather and ambient motion.
- Add visual QA for all six cities at the actual scene scale and across reduced-motion mode.
- Run typecheck, lint, unit tests, build and browser tests; no verification is claimed until those commands or CI workflows have actually run.

## Constraints

- Keep the art crisp at integer pixel scale; no smoothing or gradients.
- Preserve warm timber, parchment, teal and gold as the shared world language.
- Avoid luxury-real-estate aesthetics, sterile dashboard styling and excessive neon.
- Ambient animation must be deterministic under reduced motion.
- No economy, progression, customer simulation or save-format changes.
- This PR is based directly on `main` and does not rely on PRs #1–#3.
