/**
 * React bindings for the game store: context access, selector subscriptions
 * with equality caching, and event subscriptions.
 */

import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serializeSave } from '../../game/save';
import type { GameEvent } from '../../game/types';
import { makeSave, memoryStorage } from '../../test/fixtures';
import { createGameStore, type GameStore } from '../gameStore';
import { GameStoreContext, useGameEvents, useGameSelector, useGameStore } from '../useGame';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
let clock = NOW;

beforeEach(() => {
  clock = NOW;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeStore(): GameStore {
  const mem = memoryStorage(serializeSave(makeSave(NOW)));
  return createGameStore({
    storage: mem.storage,
    now: () => clock,
    makeSeed: () => 777,
    prefersReducedMotion: () => false,
  });
}

function wrapperFor(store: GameStore) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <GameStoreContext.Provider value={store}>{children}</GameStoreContext.Provider>;
  };
}

describe('useGame', () => {
  it('selects a slice and rerenders only when that slice changes', () => {
    const store = makeStore();
    let renders = 0;

    function Coins() {
      const coins = useGameSelector((snapshot) => snapshot.save.economy.coins);
      renders += 1;
      return <span data-testid="coins">{coins}</span>;
    }

    render(<Coins />, { wrapper: wrapperFor(store) });
    expect(screen.getByTestId('coins')).toHaveTextContent('0');
    const initialRenders = renders;

    act(() => {
      store.tapMain(NOW);
    });
    expect(screen.getByTestId('coins')).toHaveTextContent('1');
    expect(renders).toBeGreaterThan(initialRenders);

    const afterTap = renders;
    act(() => {
      store.setTab('daily'); // unrelated to the selected slice
    });
    expect(renders).toBe(afterTap);
    store.dispose();
  });

  it('honors a custom equality function for object selections', () => {
    const store = makeStore();
    let renders = 0;

    function TabView() {
      const view = useGameSelector(
        (snapshot) => ({ tab: snapshot.runtime.tab }),
        (a, b) => a.tab === b.tab,
      );
      renders += 1;
      return <span data-testid="tab">{view.tab}</span>;
    }

    render(<TabView />, { wrapper: wrapperFor(store) });
    act(() => {
      store.setTab('crew');
    });
    expect(screen.getByTestId('tab')).toHaveTextContent('crew');

    const afterTab = renders;
    act(() => {
      store.setSimSpeed(10); // same tab in a new object
    });
    expect(renders).toBe(afterTab);
    store.dispose();
  });

  it('delivers events to useGameEvents until unmount', () => {
    const store = makeStore();
    const seen: GameEvent[] = [];

    function Listener() {
      useGameEvents((event) => seen.push(event));
      return null;
    }

    const { unmount } = render(<Listener />, { wrapper: wrapperFor(store) });
    act(() => {
      store.tapMain(NOW);
    });
    expect(seen.map((event) => event.type)).toEqual(['tap']);

    unmount();
    act(() => {
      store.tapMain(NOW);
    });
    expect(seen).toHaveLength(1);
    store.dispose();
  });

  it('throws useGameStore outside a provider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    function Orphan() {
      useGameStore();
      return null;
    }

    expect(() => render(<Orphan />)).toThrow(/useGameStore/);
    consoleError.mockRestore();
  });
});
