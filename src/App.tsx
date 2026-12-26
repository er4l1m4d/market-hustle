/**
 * Root wiring: starts the store loop, forwards visibility/pagehide, attaches
 * audio and the Telegram shell, and renders the shell inside the error
 * boundary and store provider. Cleanup stops (never disposes) the store so
 * StrictMode's remount keeps save/runtime state intact.
 */

import { useEffect } from 'react';
import { AudioManager } from './audio/audioManager';
import { initTelegramShell } from './platform/telegram';
import type { GameStore } from './store/gameStore';
import { GameStoreContext } from './store/useGame';
import { AppShell } from './ui/AppShell';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { GameDataProvider } from './ui/providers';

export default function App({ store }: { store: GameStore }) {
  useEffect(() => {
    store.start();

    const onVisibilityChange = (): void => {
      store.handleVisibilityChange(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onPageHide = (): void => {
      store.flushSave();
    };
    window.addEventListener('pagehide', onPageHide);

    const audio = new AudioManager({ store });
    const detachAudio = audio.attach();
    const detachTelegram = initTelegramShell(store);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      detachAudio();
      detachTelegram();
      store.stop();
    };
  }, [store]);

  return (
    <ErrorBoundary>
      <GameStoreContext.Provider value={store}>
        <GameDataProvider>
          <AppShell adProvider={store.getAdPresenter()} />
        </GameDataProvider>
      </GameStoreContext.Provider>
    </ErrorBoundary>
  );
}
