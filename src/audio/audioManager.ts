/**
 * Audio wiring: keeps the music/SFX engines in sync with the game store.
 *
 * On attach the current snapshot is synced immediately and every later
 * snapshot updates the SFX gate and the music layer state. Game events map
 * through `sfxForEvent`. Music/SFX unlock on the first pointer/key gesture
 * (capture, once); cleanup unsubscribes and disposes only engines this
 * manager constructed itself — injected engines are never disposed. After a
 * cleanup disposed owned engines, a later attach recreates them.
 */

import type { GameSnapshot } from '../game/types';
import type { GameStore } from '../store/gameStore';
import { MusicEngine } from './music';
import { SfxEngine, sfxForEvent } from './sfx';

export interface AudioManagerDeps {
  store: GameStore;
  music?: MusicEngine;
  sfx?: SfxEngine;
  doc?: Document;
  win?: Window;
}

function safeUnlock(engine: { unlock(): Promise<void> }): void {
  try {
    void Promise.resolve(engine.unlock()).catch(() => undefined);
  } catch {
    // Engines catch internally; this guards fakes/mocks that throw sync.
  }
}

export class AudioManager {
  private readonly store: GameStore;
  private music: MusicEngine;
  private sfx: SfxEngine;
  private readonly doc: Document;
  private readonly win: Window;
  private readonly ownMusic: boolean;
  private readonly ownSfx: boolean;
  private cleanup: (() => void) | null = null;
  /** Set when cleanup disposed owned engines; the next attach recreates them. */
  private ownedEnginesDisposed = false;

  constructor(deps: AudioManagerDeps) {
    this.store = deps.store;
    this.ownMusic = deps.music === undefined;
    this.ownSfx = deps.sfx === undefined;
    this.music = deps.music ?? new MusicEngine();
    this.sfx = deps.sfx ?? new SfxEngine();
    this.doc = deps.doc ?? document;
    this.win = deps.win ?? window;
  }

  attach(): () => void {
    if (this.cleanup !== null) return this.cleanup;

    // A previous cleanup disposed any owned engines; build fresh ones so a
    // reattach never reuses disposed instances. Injected engines are kept.
    if (this.ownedEnginesDisposed) {
      if (this.ownMusic) this.music = new MusicEngine();
      if (this.ownSfx) this.sfx = new SfxEngine();
      this.ownedEnginesDisposed = false;
    }

    const store = this.store;
    const doc = this.doc;
    const win = this.win;
    const sfx = this.sfx;
    const music = this.music;

    const syncSnapshot = (snapshot: GameSnapshot): void => {
      sfx.setEnabled(snapshot.save.settings.sfx);
      music.update(
        snapshot.save,
        snapshot.runtime.sprint !== null,
        snapshot.save.settings.music,
        snapshot.runtime.visible && doc.visibilityState !== 'hidden',
      );
    };

    const unsubscribe = store.subscribe(() => {
      syncSnapshot(store.getSnapshot());
    });
    const unsubscribeEvents = store.subscribeEvents((event) => {
      const id = sfxForEvent(event);
      if (id !== null) sfx.play(id);
    });

    let gestureDone = false;
    const removeGestureListeners = (): void => {
      win.removeEventListener('pointerdown', onGesture, { capture: true });
      win.removeEventListener('keydown', onGesture, { capture: true });
    };
    const onGesture = (): void => {
      if (gestureDone) return;
      gestureDone = true;
      removeGestureListeners();
      safeUnlock(sfx);
      safeUnlock(music);
    };
    win.addEventListener('pointerdown', onGesture, { capture: true });
    win.addEventListener('keydown', onGesture, { capture: true });

    // Sync the current state immediately, before any store change.
    syncSnapshot(store.getSnapshot());

    let cleaned = false;
    const cleanup = (): void => {
      if (cleaned) return;
      cleaned = true;
      this.cleanup = null;
      unsubscribe();
      unsubscribeEvents();
      if (!gestureDone) removeGestureListeners();
      if (this.ownMusic) {
        this.ownedEnginesDisposed = true;
        try {
          music.dispose();
        } catch {
          // Disposal must never break cleanup.
        }
      }
      if (this.ownSfx) {
        this.ownedEnginesDisposed = true;
        try {
          sfx.dispose();
        } catch {
          // Disposal must never break cleanup.
        }
      }
    };
    this.cleanup = cleanup;
    return cleanup;
  }
}
