# Market Hustle — Animation and Interaction Polish

**Date:** 2026-12-30
**Status:** Implementation and dedicated CI workflow are on `feat/animation-interaction-polish`; automated verification and native-scale visual QA are pending.

## Goal

Make the existing city feel more alive through small, readable interaction beats while ensuring decorative movement respects the player's reduced-motion setting.

## Changes

- Customer service phases now have a restrained one-pixel vertical bob.
- The payment bubble briefly pops upward when the customer enters the pay phase.
- Both effects are deterministic from the existing simulation clock and are fully static under reduced motion.
- Tap feedback no longer creates floating animated coin labels when either the in-game reduced-motion setting or the operating-system preference is enabled.
- Upgrade-shelf business sprites stop their looping animation under the same combined preference.

## Compatibility and non-goals

- No economy, upgrade, customer payout, progression, or save-data rules were changed.
- Customer phase timing and pay-count boundaries remain unchanged.
- The existing pixel-art atlases and sprite IDs are unchanged.
- The changes are independent of PRs #1–#4, touch no files modified by those PRs, and are based on `main`.

## Tests added

- Customer simulation tests for the service bob, payment pop, and reduced-motion static offsets.
- City renderer tests for the actual sprite/bubble drawing offsets.
- City screen tests covering both sides of the preference: tap feedback is suppressed under in-game and operating-system reduced-motion settings; normal tap feedback and upgrade-shelf sprite loops remain active by default.

## Verification still required

Run `npm run verify` and `npm run test:e2e`, then inspect the city at native scale and confirm:
- The customer bob and payment pop are subtle rather than distracting.
- No motion remains in the tap feedback or upgrade-shelf sprite loops when reduced motion is enabled.

A dedicated GitHub Actions workflow runs `npm run verify` and `npm run test:e2e`. Its first attempt failed before any steps ran because GitHub did not assign a hosted runner; a retry has been requested. No automated test or visual QA result is claimed in this document.
