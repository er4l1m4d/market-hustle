/** Telegram haptic feedback; silently does nothing outside Telegram. */
type Kind = 'tap' | 'buy' | 'success' | 'error' | 'select';

interface Haptic {
  impactOccurred(style: 'light' | 'medium'): void;
  notificationOccurred(type: 'success' | 'error'): void;
  selectionChanged(): void;
}

export function haptic(kind: Kind): void {
  try {
    const app = (
      window as unknown as {
        Telegram?: { WebApp?: { HapticFeedback?: Haptic; isVersionAtLeast?(v: string): boolean } };
      }
    ).Telegram?.WebApp;
    if (!app?.HapticFeedback || !app.isVersionAtLeast?.('6.1')) return;
    const h = app.HapticFeedback;
    if (kind === 'tap') h.impactOccurred('light');
    else if (kind === 'buy') h.impactOccurred('medium');
    else if (kind === 'select') h.selectionChanged();
    else h.notificationOccurred(kind);
  } catch {
    // Haptics are decoration only.
  }
}
