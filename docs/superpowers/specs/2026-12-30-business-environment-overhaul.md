# Business & Environment Artwork Overhaul

**Branch:** `art/business-environment-overhaul`  
**Base:** `main`  
**Status:** Core rendering pass implemented; final native-scale art review and repository verification remain.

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
- Added six district palettes and six distinct skyline landmarks: lighthouse, windmill, transit sign, pine, lantern arch and frost crystal.
- Added city-specific ambient motion: drifting harvest leaves, neon status lights, pine needles, lantern pulses, harbour glints and frost flecks. Reduced-motion mode freezes the art deterministically.
- Added a shared street finish with curb, paving rhythm and district-specific material patterns.
- Added district edge fixtures above the rear plots, deliberately kept clear of customer paths.
- Added a tier-aware business finishing pass for all six tiers: starter awnings and counter goods, storefront windows, specialist cornices, workshop vents/service hatches, warehouse loading bays and headquarters beacons/entrances.
- Added tiny trade-specific pixel emblems for produce, food, baking, craft/warehouse, technology, lantern/glass, clothing and transport businesses.
- Integrated the finishing pass into the existing `drawStreet` pipeline. Owned businesses receive the appropriate finish in the live city scene without changing save data or gameplay.
- Added tests for six-city coverage, all 36 city/tier combinations, pixel-aligned drawing, ambient animation and reduced-motion determinism.
- Added `.github/workflows/verify.yml` to run typecheck, lint, unit tests, production build and Playwright browser tests on pushes to this branch/main and pull requests targeting main.

## Remaining work

- Perform a native-scale visual review of all six atlases and the overlays in the actual game scene; adjust any details that obscure original business silhouettes.
- If the art direction calls for completely bespoke building silhouettes rather than the existing atlas sprites plus finishing layers, author and replace the six city atlases in a dedicated binary-asset workflow.
- Capture visual QA for all six cities, all six business tiers, customer traffic and reduced-motion mode.
- Confirm the new GitHub Actions workflow executes successfully. Two workflow attempts were created but failed before any job steps started; GitHub reported no runner assignment and no test results. Treat this as an infrastructure/runner failure, not a passing or failing code test.

## Constraints

- Keep the art crisp at integer pixel scale; no smoothing or gradients.
- Preserve warm timber, parchment, teal and gold as the shared world language.
- Avoid luxury-real-estate aesthetics, sterile dashboard styling and excessive neon.
- Ambient animation must be deterministic under reduced motion.
- No economy, progression, customer simulation or save-format changes.
- This PR is based directly on `main` and does not rely on PRs #1–#3.
