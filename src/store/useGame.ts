/**
 * React bindings for the external game store.
 *
 * `useGameSelector` subscribes through `useSyncExternalStore` and caches the
 * selected value per snapshot so equal selections never re-render. This is the
 * only React-aware file in the store layer.
 */

import { createContext, useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import type { GameEvent, GameSnapshot } from '../game/types';
import type { GameStore } from './gameStore';

export const GameStoreContext = createContext<GameStore | null>(null);

/** The store from context; throws when rendered outside the provider. */
export function useGameStore(): GameStore {
  const store = useContext(GameStoreContext);
  if (store === null) {
    throw new Error('useGameStore must be used inside a GameStoreContext provider');
  }
  return store;
}

/**
 * Select a slice of the snapshot. `getSelection` returns the cached value while
 * the snapshot is unchanged and while `isEqual` (default `Object.is`) says the
 * new selection matches, so object selectors can pass a shallow comparator.
 */
export function useGameSelector<T>(
  selector: (snapshot: GameSnapshot) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const store = useGameStore();
  const cache = useRef<{ snapshot: GameSnapshot; value: T } | null>(null);

  const getSelection = (): T => {
    const snapshot = store.getSnapshot();
    const cached = cache.current;
    if (cached !== null && cached.snapshot === snapshot) return cached.value;

    const value = selector(snapshot);
    if (cached !== null && isEqual(cached.value, value)) {
      cache.current = { snapshot, value: cached.value };
      return cached.value;
    }
    cache.current = { snapshot, value };
    return value;
  };

  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(listener),
    [store],
  );

  return useSyncExternalStore(subscribe, getSelection, getSelection);
}

/** Subscribe a (possibly changing) handler to store events for the effect's lifetime. */
export function useGameEvents(handler: (event: GameEvent) => void): void {
  const store = useGameStore();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(
    () =>
      store.subscribeEvents((event) => {
        handlerRef.current(event);
      }),
    [store],
  );
}
