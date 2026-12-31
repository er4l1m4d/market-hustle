# Craft CSS Chrome Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify the CSS-drawn chrome on pixel headings + Nunito, tokenise the palette, add real control states, and give Home's city more room.

**Architecture:** CSS-first change in `src/index.css` plus small TSX edits in `Home`, `UpgradeShelf`, `Hud`, `Shell`, `kit` and screens that hard-code palette hexes. No game logic, no atlas changes.

**Tech Stack:** React 19, Tailwind CSS v4 (`@theme` tokens), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-31-css-chrome-craft-design.md`

## Global Constraints

- No game logic or economy changes; existing `Move!`, `Watch a test ad`, tap, shelf and relocation behaviours stay intact.
- No atlas/sprite edits; CC0 pipeline untouched.
- `npm run verify` must pass at the end.
- Keep the working tree uncommitted (owner has not asked for commits).

## Review Focus

- Long city names (`Neon Heights`, `Frostmere II`, 12 chars) must not overflow the TopBar or render half-scaled pixel glyphs.
- Boost disabled states (cooldown, daily cap, storage full) must still expose the button with its reason title and readable countdown.
- Locked shelf cards with long business names (`Carpentry Yard`) must not overflow the 24px need row.
- Short phones (≤700px tall) must keep the lean shelf without double-compressing names/prices.
- Focus ring must be visible on cream shelf cards, not just dark wood.

---

### Task 1: Home relocation strip, boost pill and Story fab removal

**Files:**
- Modify: `src/ui/screens/Home.tsx`
- Modify: `src/ui/UpgradeShelf.tsx` (page-dot row height)
- Modify: `src/index.css` (`.move-sign`, `.fab` removal)
- Test: `src/ui/__tests__/home.test.tsx`

**Interfaces:**
- Produces: `role="group"` named `Move to next city` wrapping the relocation progress, `Move!` button and boost button.
- Consumes: `Button` from `src/ui/kit.tsx` (tone, className, disabled, aria-label, title pass through).

- [ ] **Step 1: Update the Story test and add the strip test**

In `src/ui/__tests__/home.test.tsx`, replace `opens the story from the Story button` with:

```tsx
it('keeps Story in the Menu hub instead of a floating button over the city', async () => {
  const user = userEvent.setup();
  const store = setup();
  expect(screen.queryByRole('button', { name: /Story/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Menu' }));
  expect(store.getSnapshot().runtime.tab).toBe('more');
  expect(screen.getByRole('button', { name: /^Story/ })).toBeInTheDocument();
});

it('puts the boost button in the relocation strip', () => {
  setup();
  const strip = screen.getByRole('group', { name: 'Move to next city' });
  expect(within(strip).getByRole('button', { name: /Watch a test ad/ })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/ui/__tests__/home.test.tsx`
Expected: FAIL — Story button exists on Home; no `Move to next city` group.

- [ ] **Step 3: Implement the strip and boost pill in `Home.tsx`**

Remove `openStory`, `storyStatus`, `haptic` imports and the Story fab. Wrap the move strip in `role="group" aria-label="Move to next city"` with truck, one-line label + progress, `Move!` (tone gold, `!min-h-8 !px-3 !py-1 !text-sm`), and the boost `Button` (tone ember when eligible else dark, `!min-h-8 !gap-1 !px-2 !py-1 !text-xs`, `pulse-soft` when eligible, same `aria-label` and `title` as the old fab).

- [ ] **Step 4: Lean the strip and shelf CSS; delete `.fab`**

- `.move-sign`: `padding: 2px 10px; gap: 8px; border-top: 3px solid var(--color-ink); background: var(--color-wood-lo);`
- `.shelf`: `padding: 18px 10px 0;`
- `.shelf-controls`: `padding: 0 2px 3px;` and buttons `min-height: 30px; font-size: 12px;`
- `.shelf-track`: `padding-bottom: 2px;`
- `.shelf-card`: `gap: 0; padding: 2px 4px 4px;`
- `.shelf-name`: `height: 13px; -webkit-line-clamp: 1; font-size: 11px; line-height: 13px;`
- `.shelf-price, .shelf-need`: `min-height: 24px; font-size: 11px;` (`.shelf-need` keeps 10px)
- `.shelf-level`: `min-width: 18px; font-size: 10px; line-height: 13px;`
- Delete `.fab`, `.fab-hot`, the `.fab` reduced-motion line and `.fab` rules inside the `max-height: 700px` query.
- `UpgradeShelf` dots row: `h-4` → `h-3`.

- [ ] **Step 5: Run the tests and verify green**

Run: `npx vitest run src/ui/__tests__/home.test.tsx src/ui/__tests__/modals.test.tsx src/ui/__tests__/shell.test.tsx`
Expected: PASS.

### Task 2: Typography — pixel headings + Nunito, drop Lilita One

**Files:**
- Modify: `src/index.css` (imports, `@theme`, `.title`, `.plate`, `.section-title`, `.btn`, `.badge`, `.shelf-price`)
- Modify: `src/ui/kit.tsx` (`font-display` → `font-black`)
- Modify: `src/ui/Hud.tsx` (city plaque `size={2}`)
- Modify: `src/ui/Shell.tsx` (TopBar name `size={city.name.length > 11 ? 1 : 2}`)
- Modify: `package.json` / `package-lock.json` (`npm uninstall @fontsource/lilita-one`)

**Interfaces:**
- Produces: no `--font-display` token; `title` is Nunito 900.

- [ ] **Step 1:** Remove the Lilita import, replace `--font-display` usages with `var(--font-sans)` + `font-weight: 900`, set `.title { font-family: var(--font-sans); font-weight: 900; letter-spacing: 0; }`, replace `font-display` in `kit.tsx`.
- [ ] **Step 2:** Fix `PixelText` fractional sizes: HUD city plaque `size={2}`; TopBar `size={city.name.length > 11 ? 1 : 2}`.
- [ ] **Step 3:** `npm uninstall @fontsource/lilita-one`; run `npm run build` and confirm the Lilita woff2 is gone from `dist/`.

### Task 3: Palette tokens and interaction states

**Files:**
- Modify: `src/index.css` (`@theme` tokens; `.card`, `.tile`, `.btn-gold`, `.btn-dark`, `.icon-btn`, `.round-btn`, `.sign`, `.shelf-level`; add `.float-text`, `.nav-btn`, press/focus states)
- Modify: `src/ui/Shell.tsx`, `src/ui/Hud.tsx`, `src/ui/Overlays.tsx`, `src/ui/TapStage.tsx`, `src/ui/Feedback.tsx`, `src/ui/screens/Tasks.tsx`, `src/ui/screens/Sprint.tsx`, `src/ui/screens/More.tsx`

**Interfaces:**
- Produces: Tailwind utilities `bg-teal`, `bg-gold`, `bg-wood-lo`, `text-gold-ink`, `text-lilac`, `bg-ink/25`, `bg-ember`; CSS classes `.float-text`, `.nav-btn`.

- [ ] **Step 1:** Add the tokens from the spec §3 and replace the duplicated hexes in CSS and TSX.
- [ ] **Step 2:** Add pressed states for `.shelf-card`, `.icon-btn`, `.round-btn`, `.nav-btn`; add `.shelf-card:focus-visible` ink outline + gold halo; add `.float-text` and use it in `TapStage` and `Feedback`.
- [ ] **Step 3:** Run `npm run verify` and capture screenshots at 390×844 and 360×640; measure the Home city height.

### Task 4: Final verification

- [ ] `npm run verify` green.
- [ ] Playwright screenshots of Home, Shop, Tasks, Crew, Sprint, Menu at 390×844; check long-name city and locked cards.
- [ ] Report measured city height and any caveats.
