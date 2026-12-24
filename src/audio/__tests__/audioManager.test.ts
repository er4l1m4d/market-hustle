/**
 * AudioManager wiring: snapshot sync, event mapping, one-time gesture unlock
 * and cleanup ownership. Engines are recording fakes; no real AudioContext.
 */
import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MusicEngine } from '../music';
import { SfxEngine } from '../sfx';
import { AudioManager } from '../audioManager';
import { createTestStore, makeSave } from '../../test/fixtures';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

interface FakeMusic {
  update: ReturnType<typeof vi.fn>;
  unlock: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
  engine: MusicEngine;
}

interface FakeSfx {
  setEnabled: ReturnType<typeof vi.fn>;
  unlock: ReturnType<typeof vi.fn>;
  play: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
  engine: SfxEngine;
}

function fakeMusicEngine(): FakeMusic {
  const update = vi.fn<(save: unknown, sprintActive: boolean, musicEnabled: boolean, visible: boolean) => void>();
  const unlock = vi.fn(() => Promise.resolve());
  const dispose = vi.fn();
  return { update, unlock, dispose, engine: { update, unlock, dispose } as unknown as MusicEngine };
}

function fakeSfxEngine(): FakeSfx {
  const setEnabled = vi.fn<(enabled: boolean) => void>();
  const unlock = vi.fn(() => Promise.resolve());
  const play = vi.fn<(id: string) => void>();
  const dispose = vi.fn();
  return {
    setEnabled,
    unlock,
    play,
    dispose,
    engine: { setEnabled, unlock, play, dispose } as unknown as SfxEngine,
  };
}

/** Minimal Window stand-in backed by a real EventTarget. */
function fakeWindow(): { win: Window; dispatch: (type: string) => void } {
  const target = new EventTarget();
  const win = {
    addEventListener: (type: string, listener: EventListener, options?: boolean | AddEventListenerOptions) => {
      target.addEventListener(type, listener, options);
    },
    removeEventListener: (type: string, listener: EventListener, options?: boolean | EventListenerOptions) => {
      target.removeEventListener(type, listener, options);
    },
  } as unknown as Window;
  return {
    win,
    dispatch: (type: string) => {
      target.dispatchEvent(new Event(type));
    },
  };
}

function fakeDocument(visibilityState: string): Document {
  return { visibilityState } as unknown as Document;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AudioManager', () => {
  it('syncs an initial snapshot on attach', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, music: music.engine, sfx: sfx.engine, win });
    const cleanup = manager.attach();

    expect(sfx.setEnabled).toHaveBeenCalledWith(true);
    expect(music.update).toHaveBeenCalledTimes(1);
    expect(music.update).toHaveBeenCalledWith(
      handle.store.getSnapshot().save,
      false,
      true,
      true,
    );
    cleanup();
    handle.store.dispose();
  });

  it('passes sprintActive and settings through on every snapshot', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, music: music.engine, sfx: sfx.engine, win });
    const cleanup = manager.attach();
    music.update.mockClear();
    sfx.setEnabled.mockClear();

    act(() => {
      handle.store.updateSettings({ sfx: false, music: false });
    });
    expect(sfx.setEnabled).toHaveBeenCalledWith(false);
    expect(music.update).toHaveBeenCalledWith(
      handle.store.getSnapshot().save,
      false,
      false,
      true,
    );

    act(() => {
      handle.store.startSprint();
    });
    expect(music.update).toHaveBeenLastCalledWith(
      handle.store.getSnapshot().save,
      true,
      false,
      true,
    );
    cleanup();
    handle.store.dispose();
  });

  it('passes visible=false when the document is hidden', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win } = fakeWindow();
    const manager = new AudioManager({
      store: handle.store,
      music: music.engine,
      sfx: sfx.engine,
      win,
      doc: fakeDocument('hidden'),
    });
    const cleanup = manager.attach();
    expect(music.update).toHaveBeenCalledWith(
      handle.store.getSnapshot().save,
      false,
      true,
      false,
    );
    cleanup();
    handle.store.dispose();
  });

  it('maps store events through sfxForEvent to sfx.play', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, music: music.engine, sfx: sfx.engine, win });
    const cleanup = manager.attach();

    act(() => {
      handle.store.tapMain();
    });
    expect(sfx.play).toHaveBeenCalledWith('tap');

    act(() => {
      handle.store.buy(0, 1);
    });
    expect(sfx.play).toHaveBeenCalledWith('denied');
    cleanup();
    handle.store.dispose();
  });

  it('unlocks both engines once on the first gesture only', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win, dispatch } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, music: music.engine, sfx: sfx.engine, win });
    const cleanup = manager.attach();

    dispatch('pointerdown');
    expect(sfx.unlock).toHaveBeenCalledTimes(1);
    expect(music.unlock).toHaveBeenCalledTimes(1);

    dispatch('keydown');
    dispatch('pointerdown');
    expect(sfx.unlock).toHaveBeenCalledTimes(1);
    expect(music.unlock).toHaveBeenCalledTimes(1);
    cleanup();
    handle.store.dispose();
  });

  it('cleanup unsubscribes, removes gesture listeners, spares injected engines, and is idempotent', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const music = fakeMusicEngine();
    const sfx = fakeSfxEngine();
    const { win, dispatch } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, music: music.engine, sfx: sfx.engine, win });
    const cleanup = manager.attach();
    cleanup();
    cleanup();

    expect(music.dispose).not.toHaveBeenCalled();
    expect(sfx.dispose).not.toHaveBeenCalled();

    dispatch('pointerdown');
    expect(sfx.unlock).not.toHaveBeenCalled();
    expect(music.unlock).not.toHaveBeenCalled();

    music.update.mockClear();
    sfx.play.mockClear();
    act(() => {
      handle.store.tapMain();
    });
    expect(music.update).not.toHaveBeenCalled();
    expect(sfx.play).not.toHaveBeenCalled();
    handle.store.dispose();
  });

  it('reattach after cleanup recreates owned engines instead of reusing disposed ones', () => {
    const updateSpy = vi.spyOn(MusicEngine.prototype, 'update');
    const disposeMusicSpy = vi.spyOn(MusicEngine.prototype, 'dispose');
    const setEnabledSpy = vi.spyOn(SfxEngine.prototype, 'setEnabled');
    const disposeSfxSpy = vi.spyOn(SfxEngine.prototype, 'dispose');
    const handle = createTestStore({ save: makeSave(NOW) });
    const { win } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, win });

    const firstCleanup = manager.attach();
    firstCleanup();
    expect(disposeMusicSpy).toHaveBeenCalledTimes(1);
    expect(disposeSfxSpy).toHaveBeenCalledTimes(1);

    // Reattach must build fresh owned engines (new instances), not reuse the
    // disposed ones from the first attach.
    const secondCleanup = manager.attach();
    expect(new Set(updateSpy.mock.instances).size).toBe(2);
    expect(new Set(setEnabledSpy.mock.instances).size).toBe(2);

    secondCleanup();
    expect(disposeMusicSpy).toHaveBeenCalledTimes(2);
    expect(disposeSfxSpy).toHaveBeenCalledTimes(2);
    expect(new Set(disposeMusicSpy.mock.instances).size).toBe(2);
    expect(new Set(disposeSfxSpy.mock.instances).size).toBe(2);
    handle.store.dispose();
  });

  it('cleanup disposes only engines it constructed itself', () => {
    const disposeMusic = vi.spyOn(MusicEngine.prototype, 'dispose');
    const disposeSfx = vi.spyOn(SfxEngine.prototype, 'dispose');
    const handle = createTestStore({ save: makeSave(NOW) });
    const { win } = fakeWindow();
    const manager = new AudioManager({ store: handle.store, win });
    const cleanup = manager.attach();
    cleanup();
    cleanup();
    expect(disposeMusic).toHaveBeenCalledTimes(1);
    expect(disposeSfx).toHaveBeenCalledTimes(1);
    handle.store.dispose();
  });
});
