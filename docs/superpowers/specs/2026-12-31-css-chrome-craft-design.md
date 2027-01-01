# Market Hustle — Craft CSS Chrome Design

**Date:** 2026-12-31
**Status:** Approved in brainstorming (direction, type system and Home layout chosen by the owner)
**Supersedes (where it differs):** `2026-12-25-market-hustle-art-redesign-design.md` §2.2–2.3 on UI chrome and typography. The atlas stays for icons, props and the city scene; chrome is CSS.

## 1. Context and goal

The UI chrome is drawn in CSS (`.card`, `.btn`, `.plate`, `.shelf-card`, `.awning` in `src/index.css`) with pack sprites used as icons and props. Three visual problems make the app feel less polished than its city art:

1. **Two dialects.** Pixel-art world sits beside smooth CSS gradients, soft shadows and web-form typography.
2. **Three type families.** Atlas 5×7 pixel font for headings, Lilita One for counters/buttons, Nunito for body — the seam shows on every screen.
3. **Home is crowded.** HUD, RP plaque, city plaque, two floating buttons, move strip, buy modes, shelf cards, page dots and nav leave the city ~58% of the screen.

Goal: make the chrome feel like one deliberate, chunky pixel-world UI without redrawing sprites — unify type to **pixel headings + Nunito everywhere else**, tighten the palette to tokens, give controls real pressed/disabled/focus states, and rebalance Home so the city gets more room.

## 2. Typography

- **Drop Lilita One.** Remove the `@fontsource/lilita-one` import and dependency; remove `--font-display`.
- **Pixel font** (atlas `font_*` via `PixelText`) stays for top-level headings: `ScreenTitle` (Shop, Tasks, Crew, Hustle Sprint, Menu), the HUD city plaque, the coin balance, and the TopBar city name.
- **Nunito** (700/900, already bundled) takes every other role: `.title`, `.plate`, `.section-title`, `.btn`, `.badge`, `.shelf-price`, segmented controls, stat values.
- **Integer sizes only for `PixelText`.** `drawPixelText` floors its size, so a `size={1.5}` call draws 1× glyphs in a 1.5× canvas. HUD city plaque uses `size={2}`; TopBar uses `size={2}` for names up to 11 characters and `size={1}` above that.

## 3. Palette

Keep the existing warm wood ramp; add named tokens in `@theme` so components stop repeating near-duplicate hexes:

| Token | Value | Replaces |
|---|---|---|
| `--color-gold-ink` | `#3a2300` | text on gold (`#3a2300`) |
| `--color-gold-deep` | `#b97a0c` | gold button edge / inset (`#b97a0c`, `#c98a14`) |
| `--color-wood` | `#8a4f2e` | sign, icon buttons (`#8a4f2e`) |
| `--color-wood-hi` | `#c4793f` | wood inset highlight (`#c4793f`) |
| `--color-wood-lo` | `#5f321d` | nav bar, move strip, frame gradient (`#5f321d`, `#53301d`) |
| `--color-panel-hi` | `#8a5231` | card inset (`#8a5231`) |
| `--color-teal-lo` | `#5c9292` | tile inset (`#5c9292`) |

- Gold surfaces unify on `--color-gold` (`#ffd45a`): nav active tab, shelf level pill, gold buttons, onboarding dot ring, progress active dot (ember for the dot itself).
- `#241a3a` (nine uses of a second near-black plum) is replaced by `--color-ink` (`#2b1c26`).
- `#ffe2a8` → `--color-lilac`; `#8fc4c4` → `--color-teal`.
- Floating reward numbers share one `.float-text` outline (ink, four-way) instead of two different arbitrary shadows.

## 4. Interaction states

- **Pressed:** `.btn` keeps its existing press; add matching `translateY(2px)` press to `.shelf-card`, `.icon-btn`, `.round-btn` and a new `.nav-btn` class on bottom-nav items.
- **Disabled:** existing `.btn:disabled` and global `cursor: default`; shelf cards keep their greyed price tag and gain no press transform.
- **Focus:** global `:focus-visible` gold outline stays; cream `.shelf-card` gets an ink outline plus gold halo so the ring is visible on paper.
- **Reduced motion:** unchanged — `.reduce-motion *` kills transitions/animations; remove the dead `.fab` reference.

## 5. Home layout

All three approved changes:

1. **Lean shelf.** Buy-mode row 52 → ~33px, cards ~146 → ~113px (single-line 11px name, 24px price/need, tighter padding), page-dot row 16 → 12px.
2. **Relocation strip.** The 46px `.move-sign` becomes a thin strip (truck sprite, one-line `Move to X` + `0 / 20B`, slim progress bar, `Move!` when ready). `role="group" aria-label="Move to next city"`.
3. **Boost moves into the strip; Story fab is removed.** Boost becomes a compact `.btn` pill (ember when eligible, dark when not, `pulse-soft` only when eligible) keeping its `aria-label="Watch a test ad for double income and 10 RP"` and disabled reason `title`. Story remains reachable from the Menu hub; the duplicate floating button over the city is gone. `.fab`/`.fab-hot` CSS is deleted.

Measured target at 390×844: city scene grows from 490px to roughly 560px (the 581px prototype hid the strip entirely; the thin strip is not zero-height).

## 6. Testing

- Component tests (jsdom): Story is no longer a button on Home and is still reachable in the Menu hub; the boost button lives inside the `Move to next city` group; existing `Move!`, `Watch a test ad`, shelf and tap tests keep passing unchanged.
- Visual verification: Playwright screenshots at 390×844 and 360×640 for Home, Shop, Tasks, Crew, Sprint, Menu; measured city height reported.
- Gate: `npm run verify` (typecheck, lint, unit tests, build) green.
