# Market Hustle — Animation and Interaction Polish

**Date:** 2026-12-30
**Status:** Implemented on `feat/animation-interaction-polish`; verification pending.

## Goal

Make the existing city feel more alive through small, readable interaction beats while ensuring that animation work does not continue unnecessarily in hidden tabs or when the player enables reduced motion.

## Changes

- Customer service phases now have a restrained one-pixel vertical bob.
- The payment bubble briefly pops upward when the customer enters the pay phase.
- Both effects are deterministic from the existing simulation clock and are fully static under reduced motion.
- The city canvas pauses its animation frame loop while the document is hidden. Returning to the tab redraws immediately without advancing the simulation by the hidden duration.
- With reduced motion enabled, the city draws once on load or state/layout changes instead of running a continuous animation loop.
- Window resizing still redraws the canvas in reduced-motion mode.
- Tap feedback no longer creates floating animated coin labels when reduced motion is enabled.
- Upgrade-shelf business sprites stop their looping animation when reduced motion is enabled.

## Compatibility and non-goals

- No economy, upgrade, customer payout, progression, or save-data rules were changed.
- Customer phase timing and pay-count boundaries remain unchanged.
- The existing pixel-art atlases and sprite IDs are unchanged.
- The changes are independent of PRs #1–#4 and are based on `main`.

## Tests added

- Customer simulation tests for the service bob, payment pop, and reduced-motion static offsets.
- City renderer tests for the actual sprite/bubble drawing offsets.
- City screen test confirming tap feedback stays still with reduced motion enabled.

## Verification still required

Run `npm run verify` and `npm run test:e2e`, then inspect the city at native scale and confirm:
- The customer bob and payment pop are subtle rather than distracting.
- The city animation resumes correctly after switching tabs.
- Resizing while reduced motion is enabled redraws the stage.
- No motion remains in the tap feedback or upgrade-shelf sprite loops when reduced motion is enabled.

No automated test or visual QA result is claimed in this document.
