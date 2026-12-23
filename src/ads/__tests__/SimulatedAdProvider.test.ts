import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimulatedAdProvider } from '../SimulatedAdProvider';

/** Provider driven by the fake clock/timers installed in beforeEach. */
function createProvider(): SimulatedAdProvider {
  return new SimulatedAdProvider({ now: () => Date.now() });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SimulatedAdProvider overlay', () => {
  it('shows the overlay, stays pending until the countdown ends, then completes', async () => {
    const provider = createProvider();
    const listener = vi.fn();
    provider.subscribe(listener);

    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 5000 });

    expect(provider.getOverlaySnapshot()).toEqual({
      visible: true,
      ticketId: 't1',
      durationMs: 5000,
      endsAt: 6000,
    });
    expect(listener).toHaveBeenCalledTimes(1);

    const settled = vi.fn();
    void outcome.then(settled);

    await vi.advanceTimersByTimeAsync(4999);
    expect(settled).not.toHaveBeenCalled();
    expect(provider.getOverlaySnapshot().visible).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toBe('completed');
    expect(settled).toHaveBeenCalledWith('completed');
    expect(provider.getOverlaySnapshot()).toEqual({
      visible: false,
      ticketId: null,
      durationMs: 0,
      endsAt: 0,
    });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('returns the same snapshot object until the overlay changes', async () => {
    const provider = createProvider();
    const hidden = provider.getOverlaySnapshot();
    expect(provider.getOverlaySnapshot()).toBe(hidden);

    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 1000 });
    const visible = provider.getOverlaySnapshot();
    expect(visible).not.toBe(hidden);
    expect(provider.getOverlaySnapshot()).toBe(visible);

    await vi.advanceTimersByTimeAsync(1000);
    await outcome;
    expect(provider.getOverlaySnapshot()).not.toBe(visible);
  });
});

describe('SimulatedAdProvider settlement', () => {
  it('resolves cancelled on cancel and ignores the timer afterwards', async () => {
    const provider = createProvider();
    const listener = vi.fn();
    provider.subscribe(listener);

    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 5000 });
    const settled = vi.fn();
    void outcome.then(settled);

    await vi.advanceTimersByTimeAsync(2500);
    provider.cancel();

    await expect(outcome).resolves.toBe('cancelled');
    expect(settled).toHaveBeenCalledTimes(1);
    expect(provider.getOverlaySnapshot().visible).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(5000);
    provider.cancel();
    expect(settled).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('ignores a duplicate timer callback after settling', async () => {
    const timerCallbacks: (() => void)[] = [];
    const clearTimer = vi.fn();
    const provider = new SimulatedAdProvider({
      now: () => 1000,
      setTimer: (fn) => {
        timerCallbacks.push(fn);
        return timerCallbacks.length;
      },
      clearTimer,
    });
    const listener = vi.fn();
    provider.subscribe(listener);

    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 5000 });
    const fireTimer = timerCallbacks[0];
    if (!fireTimer) throw new Error('expected a scheduled timer');

    provider.cancel();
    await expect(outcome).resolves.toBe('cancelled');
    expect(clearTimer).toHaveBeenCalledWith(1);

    const settledSnapshot = provider.getOverlaySnapshot();
    const notifyCount = listener.mock.calls.length;

    fireTimer();
    expect(provider.getOverlaySnapshot()).toBe(settledSnapshot);
    expect(listener).toHaveBeenCalledTimes(notifyCount);
  });

  it('accepts a new ticket after the previous ad settles', async () => {
    const provider = createProvider();

    const first = provider.playAd({ ticketId: 't1', overlayDurationMs: 5000 });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(first).resolves.toBe('completed');

    const second = provider.playAd({ ticketId: 't2', overlayDurationMs: 3000 });
    expect(provider.getOverlaySnapshot()).toEqual({
      visible: true,
      ticketId: 't2',
      durationMs: 3000,
      endsAt: 9000,
    });

    await vi.advanceTimersByTimeAsync(3000);
    await expect(second).resolves.toBe('completed');
  });

  it("throws 'Ad already active' while an ad is playing", async () => {
    const provider = createProvider();
    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 1000 });

    expect(() => provider.playAd({ ticketId: 't2', overlayDurationMs: 1000 })).toThrow(
      new Error('Ad already active'),
    );

    await vi.advanceTimersByTimeAsync(1000);
    await expect(outcome).resolves.toBe('completed');
  });

  it('stops notifying after unsubscribe', async () => {
    const provider = createProvider();
    const listener = vi.fn();
    const unsubscribe = provider.subscribe(listener);
    unsubscribe();

    const outcome = provider.playAd({ ticketId: 't1', overlayDurationMs: 1000 });
    expect(listener).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    await outcome;
  });
});
