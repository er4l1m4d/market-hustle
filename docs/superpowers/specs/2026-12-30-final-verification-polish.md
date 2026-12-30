# Market Hustle — Final Verification and Polish

**Date:** 2026-12-30
**Status:** Verification harness and six-city smoke coverage added on `test/final-verification-polish`; execution pending hosted runner availability.

## Purpose

Number 6 is the project-wide verification pass. It should catch rendering regressions, responsive layout failures, gameplay/save compatibility issues and accessibility regressions before the visual work is considered ready.

## Added in this pass

- A six-city Playwright smoke test that loads Brightport, Amberfield, Neon Heights, Pinevale, Duskhaven and Frostmere at a mobile viewport and checks that the city canvas contains painted, non-uniform pixel data.
- A dedicated GitHub Actions workflow that runs typecheck, lint, unit tests, production build and Playwright E2E tests using the installed Chromium browser.
- A release checklist that keeps code verification, accessibility, responsive behaviour, save integrity and native-scale visual review as explicit gates.

## Existing coverage reviewed

The repository already has Playwright coverage for:
- Core onboarding, tapping, buying, daily claims, relocation and save persistence.
- Axe WCAG smoke checks across City, Shop, Tasks, Crew, Sprint and modal/menu screens.
- Keyboard navigation and Escape behaviour.
- Mobile/tablet/desktop layout overflow and canvas paint.
- Telegram shell integration and storage failures.

Reduced-motion behaviour is covered by the focused animation-polish PR tests, including the in-game setting and operating-system preference. It is intentionally not duplicated in this PR: this verification branch is based on `main` and remains independent of PR #5. The reduced-motion behaviour must be rechecked in the combined integration preview after the feature PRs are approved for integration.

The final verification run should execute the existing E2E suite alongside the new city-specific checks, not replace it.

## Required release checks

- [ ] `npm run verify` passes: typecheck, lint, unit tests and production build.
- [ ] `npm run test:e2e` passes, including all six city paint checks.
- [ ] Axe reports no serious or critical accessibility violations.
- [ ] No unexpected browser console errors.
- [ ] No horizontal overflow at 360×640, 390×844 and 1280×800.
- [ ] Save reload, corrupt-save recovery, and storage-unavailable flows remain functional.
- [ ] Native-scale visual review confirms city silhouettes, street details, character readability and business-tier differentiation.
- [ ] Re-run integration checks against a combined preview containing PRs #1–#5 after those independent PRs are approved for integration.

## Current limitations

The GitHub Actions runner service has repeatedly marked jobs failed before assigning a runner: runner ID is zero, runner name is empty, and no job steps execute. This is infrastructure failure, not a test result. A successful hosted run is still required.

The connected GitHub workflow can verify code and browser smoke tests, but it cannot substitute for a human visual review at native scale. No screenshot baseline or visual pass is claimed here.

All feature PRs remain independent and unmerged. This verification PR adds only new workflow, test and documentation files; it does not merge or alter PRs #1–#5.
