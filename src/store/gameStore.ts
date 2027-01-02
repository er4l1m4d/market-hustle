/**
 * External game store: owns the save, transient runtime state, time,
 * persistence and every side effect (toasts, events, storage).
 *
 * All game rules stay in the pure `src/game/*` modules; this layer only
 * orchestrates them. No React import lives here - `useGame.ts` is the only
 * React binding.
 */

import { SimulatedAdProvider } from '../ads/SimulatedAdProvider';
import type { AdOutcome, AdPresentingProvider, RewardAdProvider } from '../ads/RewardAdProvider';
import { claimAchievement } from '../game/achievements';
import { adAvailability, completeAdReward, createAdSession } from '../game/ads';
import {
  ACHIEVEMENT_DEFS,
  CITY_DEFS,
  CONSTANTS,
  STAFF_DEFS,
  STAFF_SET_DEFS,
} from '../game/config';
import { claimDailyGoal, claimStreak, ensureCalendarDay } from '../game/daily';
import {
  advanceWorld,
  applyMainTap,
  buyBusiness,
  canAfford,
  consumeTapWindow,
  dealAvailable,
  dealCost,
} from '../game/economy';
import { formatCompact, formatDuration } from '../game/format';
import { collectOfflineHaul, settleOfflineOnLoad, simulateOffline8h } from '../game/offline';
import { relocate, relocationPreview, resolveCity } from '../game/relocation';
import { createFreshSave, newGameSave, serializeSave } from '../game/save';
import {
  claimSeasonGoal as claimSeasonGoalRule,
  claimSeasonTier as claimSeasonTierRule,
  recordSeasonAction,
  rolloverSeason,
} from '../game/season';
import {
  beginSprintRound as beginSprintRoundRun,
  expireSprintRound,
  pauseSprintRun,
  resumeSprintRun,
  sprintBuy as buySprintLevels,
  sprintTap,
  startNextSprintRound as startNextSprintRoundRun,
  startSprintRun,
  tickSprintTimer,
} from '../game/sprint';
import { claimStaffSet, reconcileStaffUnlocks } from '../game/staff';
import { markChapterRead } from '../game/story';
import type {
  AchievementId,
  BuyMode,
  CrewSegment,
  DailyTemplateId,
  GameEvent,
  GameSnapshot,
  ModalState,
  MoreView,
  RuntimeState,
  SaveV1,
  SeasonGoalId,
  SeasonTierId,
  SimSpeed,
  StaffSetId,
  StoryChapterId,
  TabId,
  Toast,
} from '../game/types';
import { LocalSaveStorage, type SaveStorage } from './saveStorage';

// --- Constants ------------------------------------------------------------

const DEFAULT_TICK_INTERVAL_MS = 100;
const DEFAULT_AUTOSAVE_MS = 2000;
const DEFAULT_TOAST_TTL_MS = 3500;
const TOAST_LIMIT = 4;

const TAB_IDS: readonly TabId[] = ['home', 'upgrades', 'daily', 'sprint', 'crew', 'more'];
const CREW_SEGMENTS: readonly CrewSegment[] = ['staff', 'achievements'];
const SIM_SPEEDS: readonly SimSpeed[] = [1, 10, 100];

/** Mirrors the tips normalizeSave accepts (save.ts owns the persisted list). */
const KNOWN_TIPS: readonly string[] = [
  'tap-hint',
  'unlock-hint',
  'boost-hint',
  'relocation-ready',
  'relocate-hint',
  'tour-start',
  'tour-tap',
  'tour-shelf',
  'tour-boost',
  'tour-move',
  'tour-nav',
  'tour-shop',
  'tour-sprint',
  'tour-tasks',
  'tour-crew',
  'tour-more',
];

// --- Small defaults -------------------------------------------------------

function defaultSeed(): number {
  return Math.floor(Math.random() * 0x1_0000_0000);
}

function defaultPrefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  } catch {
    return false;
  }
}

/** Runtime-checked view of a provider that can present and cancel an overlay. */
function asPresentingProvider(provider: RewardAdProvider): AdPresentingProvider | null {
  const candidate = provider as Partial<AdPresentingProvider>;
  return typeof candidate.playAd === 'function' &&
    typeof candidate.subscribe === 'function' &&
    typeof candidate.getOverlaySnapshot === 'function' &&
    typeof candidate.cancel === 'function'
    ? (provider as AdPresentingProvider)
    : null;
}

function isDismissibleModal(modal: ModalState): boolean {
  if (modal === null) return false;
  return (
    modal.kind === 'relocation' ||
    modal.kind === 'new-game' ||
    (modal.kind === 'onboarding' && modal.replay)
  );
}

// --- Public contracts -----------------------------------------------------

export interface GameStoreDeps {
  storage?: SaveStorage;
  adProvider?: RewardAdProvider;
  now?: () => number;
  makeSeed?: () => number;
  prefersReducedMotion?: () => boolean;
  tickIntervalMs?: number;
  autosaveMs?: number;
  toastTtlMs?: number;
}

export interface BackDecision {
  visible: boolean;
  action:
    | 'cancel-ad'
    | 'resume-pause'
    | 'dismiss-modal'
    | 'pause'
    | 'return-more-hub'
    | 'return-upgrades'
    | null;
}

export interface GameStore {
  getSnapshot(): GameSnapshot;
  subscribe(listener: () => void): () => void;
  subscribeEvents(listener: (event: GameEvent) => void): () => void;
  start(): void;
  stop(): void;
  dispose(): void;
  tick(now?: number): void;
  handleVisibilityChange(visible: boolean, now?: number): void;
  flushSave(now?: number): boolean;
  tapMain(now?: number, source?: 'button' | 'stage' | 'keyboard'): void;
  buy(tier: number, mode: BuyMode, now?: number): void;
  buyDeal(tier: number, now?: number): void;
  openRelocation(now?: number): void;
  confirmRelocation(now?: number): void;
  openNewGame(now?: number): void;
  confirmNewGame(now?: number): void;
  simulateEightHours(now?: number): void;
  collectOffline(now?: number): void;
  claimGoal(templateId: DailyTemplateId, now?: number): void;
  claimStreak(now?: number): void;
  claimStaffSet(setId: StaffSetId, now?: number): void;
  claimAchievement(id: AchievementId, now?: number): void;
  claimSeasonGoal(goalId: SeasonGoalId, now?: number): void;
  claimSeasonTier(tierId: SeasonTierId, now?: number): void;
  setTab(tab: TabId): void;
  openMoreView(view: Exclude<MoreView, 'hub' | 'chapter'>, now?: number): void;
  openStoryChapter(chapterId: StoryChapterId, now?: number): void;
  closeMoreView(): void;
  setCrewSegment(segment: CrewSegment): void;
  setSimSpeed(speed: SimSpeed): void;
  updateSettings(
    patch: Partial<{ sfx: boolean; music: boolean; reduceMotion: boolean }>,
    now?: number,
  ): void;
  markTipSeen(tip: string, now?: number): void;
  completeOnboarding(replay: boolean, now?: number): void;
  replayOnboarding(): void;
  cancelModal(now?: number): void;
  dismissToast(id: number): void;
  handleEscape(now?: number): void;
  getBackDecision(): BackDecision;

  // Hustle Sprint: the run lives in runtime state; only round expiry touches the save.
  startSprint(now?: number): void;
  beginSprintRound(now?: number): void;
  tapSprint(now?: number): void;
  buySprint(tier: number, mode: BuyMode, now?: number): void;
  startNextSprintRound(now?: number): void;
  sprintPause(now?: number): void;
  sprintResume(now?: number): void;
  sprintRestart(now?: number): void;
  sprintQuit(now?: number): void;
  sprintRetry(now?: number): void;
  viewSprintAchievements(now?: number): void;
  exitSprint(now?: number): void;

  // Simulated reward ads.
  watchAd(now?: number): void;
  getAdPresenter(): AdPresentingProvider | null;
}

// --- Implementation -------------------------------------------------------

class ExternalGameStore implements GameStore {
  private readonly storage: SaveStorage;
  private readonly adProvider: RewardAdProvider;
  private readonly now: () => number;
  private readonly makeSeed: () => number;
  private readonly prefersReducedMotion: () => boolean;
  private readonly tickIntervalMs: number;
  private readonly autosaveMs: number;
  private readonly toastTtlMs: number;

  private save: SaveV1;
  private runtime: RuntimeState;
  private snapshot: GameSnapshot;
  private lastTick: number;
  private tapWindow: number[] = [];
  private dirty = false;
  private ticketSeq = 0;
  /** Return instant recorded while an ad overlay deferred offline settlement. */
  private deferredVisibilityAt: number | null = null;

  private readonly listeners = new Set<() => void>();
  private readonly eventListeners = new Set<(event: GameEvent) => void>();
  private readonly toastTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private tickTimer: ReturnType<typeof setInterval> | undefined;
  private autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  private nextToastId = 1;
  private disposed = false;

  constructor(deps: GameStoreDeps = {}) {
    this.now = deps.now ?? (() => Date.now());
    this.makeSeed = deps.makeSeed ?? defaultSeed;
    this.prefersReducedMotion = deps.prefersReducedMotion ?? defaultPrefersReducedMotion;
    this.tickIntervalMs = deps.tickIntervalMs ?? DEFAULT_TICK_INTERVAL_MS;
    this.autosaveMs = deps.autosaveMs ?? DEFAULT_AUTOSAVE_MS;
    this.toastTtlMs = deps.toastTtlMs ?? DEFAULT_TOAST_TTL_MS;
    this.storage = deps.storage ?? new LocalSaveStorage();
    this.adProvider = deps.adProvider ?? new SimulatedAdProvider({ now: this.now });

    const now = this.now();

    // Runtime and time state first: load-time toasts need somewhere to go.
    this.runtime = {
      simSpeed: 1,
      tab: 'home',
      crewSegment: 'staff',
      moreView: 'hub',
      storyChapterId: null,
      modal: null,
      sprint: null,
      adSession: null,
      pendingOffline: null,
      toasts: [],
      storageBanner: null,
      visible: true,
    };
    this.lastTick = now;
    this.tapWindow = [];
    this.dirty = false;

    const loaded = this.storage.load(now, () =>
      createFreshSave(now, {
        seed: this.makeSeed(),
        settings: { reduceMotion: this.prefersReducedMotion() },
      }),
    );

    // Notices first, then calendar, staff and offline settlement.
    if (loaded.notice === 'storage-unavailable') {
      this.patchRuntime({ storageBanner: 'storage-unavailable' });
      this.pushToast('Storage unavailable — progress won’t be saved this session', 'warn');
    } else if (loaded.notice === 'corrupt-reset') {
      this.patchRuntime({ storageBanner: 'corrupt-reset' });
      this.pushToast('Save was damaged — started fresh', 'info');
    }

    const calendar = ensureCalendarDay(loaded.save, now);
    for (const event of calendar.events) this.toastForEvent(event);

    const staff = reconcileStaffUnlocks(calendar.state);
    for (const staffId of staff.unlocked) {
      this.toastForEvent({ type: 'staffUnlocked', staffId });
    }

    const settled = settleOfflineOnLoad(staff.state, now);
    const rolled = rolloverSeason(settled.state, now);
    this.save = rolled.state;
    if (rolled.rolled) {
      for (const event of rolled.events) this.toastForEvent(event);
    }
    if (settled.mode === 'pending' && settled.haul !== undefined) {
      this.patchRuntime({ pendingOffline: settled.haul, modal: { kind: 'offline', haul: settled.haul } });
    }
    if (this.runtime.modal === null && !this.save.onboarding.completed) {
      this.patchRuntime({ modal: { kind: 'onboarding', replay: false } });
    }

    // Silent sub-60s credits and boost/lastSeen burns must be stored at once so
    // a reload cannot credit them twice. Pending absences never write.
    const changed = serializeSave(loaded.save) !== serializeSave(this.save);
    if (changed && this.runtime.pendingOffline === null) this.persist(now);

    this.snapshot = { save: this.save, runtime: this.runtime };
  }

  // --- Subscriptions ------------------------------------------------------

  getSnapshot(): GameSnapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeEvents(listener: (event: GameEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  private notify(): void {
    if (this.disposed) return;
    this.snapshot = { save: this.save, runtime: this.runtime };
    for (const listener of [...this.listeners]) listener();
  }

  private patchRuntime(patch: Partial<RuntimeState>): void {
    this.runtime = { ...this.runtime, ...patch };
  }

  private emitEvents(events: readonly GameEvent[]): void {
    for (const event of events) {
      for (const listener of [...this.eventListeners]) listener(event);
      this.toastForEvent(event);
    }
  }

  // --- Lifecycle ----------------------------------------------------------

  start(): void {
    if (this.disposed || this.tickTimer !== undefined) return;
    this.tickTimer = setInterval(() => {
      this.tick();
    }, this.tickIntervalMs);
  }

  stop(): void {
    if (this.tickTimer === undefined) return;
    clearInterval(this.tickTimer);
    this.tickTimer = undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.cancelAutosave();
    this.clearToastTimers();
    this.listeners.clear();
    this.eventListeners.clear();
    this.disposed = true;
  }

  // --- Time ---------------------------------------------------------------

  private resolveNow(now?: number): number {
    return now ?? this.now();
  }

  tick(now: number = this.now()): void {
    if (!this.runtime.visible) return;
    const at = Number.isFinite(now) ? now : this.now();

    // Clock-backwards guard: never move lastTick backward, never go negative.
    let realDelta = 0;
    if (at > this.lastTick) {
      realDelta = at - this.lastTick;
      this.lastTick = at;
    }

    const calendar = ensureCalendarDay(this.save, at);
    if (calendar.state !== this.save) this.save = calendar.state;
    this.emitEvents(calendar.events);

    const seasonRoll = rolloverSeason(this.save, at);
    if (seasonRoll.rolled) this.applySave(seasonRoll.state, seasonRoll.events);

    if (this.runtime.pendingOffline !== null) {
      // A pending absence freezes the world; only the clock reference moves.
      this.notify();
      return;
    }

    const events: GameEvent[] = [];
    const sprint = this.runtime.sprint;
    if (sprint !== null && sprint.phase === 'playing') {
      // Sprint time is real time: simSpeed never applies to its timer.
      const beforeSeconds = Math.ceil(sprint.timeRemainingMs / 1000);
      let run = tickSprintTimer(sprint, realDelta);
      const afterSeconds = Math.ceil(run.timeRemainingMs / 1000);

      // Each of 3/2/1 crossed downward this tick, descending for big jumps.
      for (const seconds of [3, 2, 1] as const) {
        if (beforeSeconds > seconds && afterSeconds <= seconds) {
          events.push({ type: 'sprintCountdown', seconds });
        }
      }

      if (run.timeRemainingMs <= 0) {
        const expired = expireSprintRound(this.save, run, at);
        run = expired.run;
        if (expired.ok) {
          this.save = this.recordSprintSeason(expired.state, expired.events);
          this.dirty = true;
        }
        events.push(...expired.events);
      }
      if (run !== sprint) this.patchRuntime({ sprint: run });
    }

    // Main idle income keeps running while any Sprint screen or ad overlay is open.
    const advanced = advanceWorld(this.save, realDelta * this.runtime.simSpeed);
    if (advanced.state !== this.save) {
      this.save = advanced.state;
      this.dirty = true;
    }
    if (this.dirty) this.ensureAutosave();

    this.emitEvents(events);
    this.notify();
  }

  handleVisibilityChange(visible: boolean, now: number = this.now()): void {
    if (visible) {
      this.patchRuntime({ visible: true });
      this.lastTick = now;

      if (this.runtime.pendingOffline !== null) {
        this.notify();
        return;
      }
      if (this.runtime.adSession !== null) {
        // The ad overlay is still up: settle once finishAd clears it.
        this.deferredVisibilityAt = now;
        this.notify();
        return;
      }
      this.settleReturn(now);
      return;
    }

    // Advance to the hide instant while still visible, then stop time.
    if (this.runtime.visible) this.tick(now);
    this.patchRuntime({ visible: false });
    this.lastTick = now;
    // A new departure supersedes any deferred return settlement.
    this.deferredVisibilityAt = null;

    // A playing run auto-pauses; it never resumes by itself.
    const sprint = this.runtime.sprint;
    if (sprint !== null && sprint.phase === 'playing') {
      this.patchRuntime({ sprint: pauseSprintRun(sprint), modal: { kind: 'pause' } });
    }

    // Store the departure time so hidden time counts as an absence.
    if (this.runtime.pendingOffline === null && this.persist(now)) {
      this.cancelAutosave();
    }
    this.notify();
  }

  /** Shared return-from-hidden settlement (also used after a deferred ad). */
  private settleReturn(now: number): void {
    const settled = settleOfflineOnLoad(this.save, now);

    if (settled.mode === 'pending' && settled.haul !== undefined) {
      this.save = settled.state;
      this.patchRuntime({
        pendingOffline: settled.haul,
        modal: { kind: 'offline', haul: settled.haul },
      });
      this.notify();
      return;
    }

    const changed = serializeSave(settled.state) !== serializeSave(this.save);
    this.save = settled.state;
    if (changed) {
      this.dirty = true;
      this.scheduleAutosave();
    }
    this.notify();
  }

  // --- Persistence --------------------------------------------------------

  private cancelAutosave(): void {
    if (this.autosaveTimer === undefined) return;
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = undefined;
  }

  private scheduleAutosave(): void {
    this.cancelAutosave();
    this.autosaveTimer = setTimeout(() => {
      this.runAutosave();
    }, this.autosaveMs);
  }

  /** Tick-driven changes keep the earliest deadline so autosave is not starved. */
  private ensureAutosave(): void {
    if (this.autosaveTimer !== undefined) return;
    this.autosaveTimer = setTimeout(() => {
      this.runAutosave();
    }, this.autosaveMs);
  }

  private runAutosave(): void {
    this.autosaveTimer = undefined;
    if (this.disposed || !this.dirty) return;
    // While hidden, lastSeenAt is the departure time and must be preserved.
    this.persist(this.now(), this.runtime.visible);
    this.notify();
  }

  private persist(now: number, touchLastSeen = true): boolean {
    // A pending absence must leave the stored departure save byte-identical.
    if (this.runtime.pendingOffline !== null) return true;

    const persisted: SaveV1 = {
      ...this.save,
      meta: {
        ...this.save.meta,
        lastSavedAt: now,
        lastSeenAt: touchLastSeen ? now : this.save.meta.lastSeenAt,
      },
    };

    if (this.storage.save(persisted)) {
      this.save = persisted;
      this.dirty = false;
      const cleared = this.runtime.storageBanner;
      if (cleared !== null) {
        this.patchRuntime({ storageBanner: null });
        if (cleared === 'storage-unavailable') this.pushToast('Saving restored', 'success');
      }
      return true;
    }

    const wasUnavailable = this.runtime.storageBanner === 'storage-unavailable';
    this.patchRuntime({ storageBanner: 'storage-unavailable' });
    this.emitEvents([{ type: 'saveFailed', message: 'Storage write failed' }]);
    if (!wasUnavailable) {
      this.pushToast('Storage unavailable — progress won’t be saved this session', 'warn');
    }
    this.dirty = true;
    this.scheduleAutosave();
    return false;
  }

  flushSave(now?: number): boolean {
    const at = this.resolveNow(now);
    this.cancelAutosave();
    if (this.runtime.pendingOffline !== null) return true;
    const ok = this.persist(at);
    this.notify();
    return ok;
  }

  // --- Toasts -------------------------------------------------------------

  private pushToast(message: string, tone: Toast['tone']): void {
    const toast: Toast = { id: this.nextToastId, message, tone };
    this.nextToastId += 1;

    const toasts = [...this.runtime.toasts, toast];
    while (toasts.length > TOAST_LIMIT) {
      const evicted = toasts.shift();
      if (evicted !== undefined) {
        const timer = this.toastTimers.get(evicted.id);
        if (timer !== undefined) {
          clearTimeout(timer);
          this.toastTimers.delete(evicted.id);
        }
      }
    }
    this.patchRuntime({ toasts });

    this.toastTimers.set(
      toast.id,
      setTimeout(() => {
        this.dismissToast(toast.id);
      }, this.toastTtlMs),
    );
  }

  dismissToast(id: number): void {
    const timer = this.toastTimers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.toastTimers.delete(id);
    }
    if (!this.runtime.toasts.some((toast) => toast.id === id)) return;
    this.patchRuntime({ toasts: this.runtime.toasts.filter((toast) => toast.id !== id) });
    this.notify();
  }

  private clearToastTimers(): void {
    for (const timer of this.toastTimers.values()) clearTimeout(timer);
    this.toastTimers.clear();
  }

  private businessName(tier: number): string {
    const city = CITY_DEFS[resolveCity(this.save.economy.relocationCount).cityIndex];
    return city?.businessNames[tier] ?? `Business ${String(tier + 1)}`;
  }

  private staffName(id: string): string {
    return STAFF_DEFS.find((def) => def.id === id)?.name ?? id;
  }

  private achievementName(id: string): string {
    return ACHIEVEMENT_DEFS.find((def) => def.id === id)?.name ?? id;
  }

  private staffSetName(id: string): string {
    return STAFF_SET_DEFS.find((def) => def.id === id)?.name ?? id;
  }

  /** Complete event-to-toast mapping; events without an entry stay silent. */
  private toastForEvent(event: GameEvent): void {
    switch (event.type) {
      case 'dayRolled':
        this.pushToast('A new day in the market — daily goals refreshed', 'info');
        break;
      case 'unlock':
        this.pushToast(`${this.businessName(event.tier)} unlocked`, 'success');
        break;
      case 'milestone':
        this.pushToast(
          `${this.businessName(event.tier)} reached Lv ${String(event.level)} — income ×2`,
          'success',
        );
        break;
      case 'staffUnlocked':
        this.pushToast(`${this.staffName(event.staffId)} joined your crew!`, 'success');
        break;
      case 'achievementReady':
        this.pushToast(`Achievement ready: ${this.achievementName(event.achievementId)}`, 'info');
        break;
      case 'relocation':
        this.pushToast(
          `Relocated to ${event.toCity} (+${String(event.bonusPct)}% permanent income)`,
          'success',
        );
        break;
      case 'offlineCollected':
        this.pushToast(`Collected ${formatCompact(event.amount)} coins`, 'success');
        break;
      case 'adRewarded':
        this.pushToast(
          `+${String(event.rp)} Preview RP · ${formatDuration(event.boostMs)} ×2 boost`,
          'success',
        );
        break;
      case 'adCancelled':
        this.pushToast('Ad cancelled — no reward', 'info');
        break;
      case 'rpClaimed':
        this.pushToast(`+${String(event.amount)} Preview RP claimed`, 'success');
        break;
      case 'staffSetClaimed':
        this.pushToast(
          `${this.staffSetName(event.setId)} bonus claimed: +${String(event.rp)} Preview RP`,
          'success',
        );
        break;
      case 'achievementClaimed':
        this.pushToast(
          `${this.achievementName(event.achievementId)} claimed: +${String(event.rp)} Preview RP`,
          'success',
        );
        break;
      case 'seasonGoalClaimed':
        this.pushToast(
          `Season goal claimed: +${String(event.rp)} Preview RP, +${String(event.bonusPoints)} season points`,
          'success',
        );
        break;
      case 'seasonTierClaimed':
        this.pushToast(`Season reward claimed: +${String(event.rp)} Preview RP`, 'success');
        break;
      case 'seasonRolled': {
        const previous = event.previous;
        this.pushToast(
          previous.rewardRp > 0
            ? `Season ${String(previous.seasonIndex + 1)} ended — rank #${String(previous.rank)}: +${String(previous.rewardRp)} Preview RP`
            : `Season ${String(previous.seasonIndex + 1)} ended — rank #${String(previous.rank)}`,
          'info',
        );
        break;
      }
      default:
        break;
    }
  }

  // --- Action plumbing ----------------------------------------------------

  /** Apply a pure result: store the state, emit its events and autosave. */
  private applySave(state: SaveV1, events: readonly GameEvent[]): void {
    this.save = state;
    this.emitEvents(events);
    this.dirty = true;
    this.scheduleAutosave();
    this.notify();
  }

  private modalAfterOffline(): ModalState {
    if (!this.save.onboarding.completed) return { kind: 'onboarding', replay: false };
    if (this.runtime.sprint?.phase === 'paused') return { kind: 'pause' };
    return null;
  }

  /** Record the season action for a Sprint round settlement, at most once. */
  private recordSprintSeason(state: SaveV1, events: readonly GameEvent[]): SaveV1 {
    if (events.some((event) => event.type === 'sprintWin')) {
      return recordSeasonAction(state, 'sprint_win');
    }
    if (events.some((event) => event.type === 'sprintRoundClear')) {
      return recordSeasonAction(state, 'sprint_round_clear');
    }
    return state;
  }

  // --- Main actions -------------------------------------------------------

  tapMain(now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);

    const limited = consumeTapWindow(this.tapWindow, at);
    this.tapWindow = limited.history;
    if (!limited.accepted) return;

    const tapped = applyMainTap(this.save, at);
    this.applySave(tapped.state, tapped.events);
  }

  buy(tier: number, mode: BuyMode, now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);

    const result = buyBusiness(this.save, tier, mode, at);
    if (!result.ok) {
      this.emitEvents([{ type: 'denied', reason: result.reason ?? 'unaffordable' }]);
      return;
    }
    this.applySave(result.state, result.events);
  }

  buyDeal(tier: number, now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);
    if (!dealAvailable(this.save, tier)) return;
    const cost = dealCost(this.save, tier);
    if (!canAfford(this.save.economy.coins, cost)) return;
    const next: SaveV1 = {
      ...this.save,
      economy: {
        ...this.save.economy,
        coins: this.save.economy.coins - cost,
        deals: this.save.economy.deals.map((owned, index) => (index === tier ? 1 : owned)),
      },
    };
    this.applySave(next, [{ type: 'purchase', tier, levels: 0, cost, sprint: false }]);
  }

  openRelocation(now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);
    if (!relocationPreview(this.save).canRelocate) return;
    this.patchRuntime({ modal: { kind: 'relocation' } });
    this.notify();
  }

  confirmRelocation(now?: number): void {
    if (this.runtime.sprint !== null) return;
    const modal = this.runtime.modal;
    if (modal === null || modal.kind !== 'relocation') return;

    const at = this.resolveNow(now);
    this.tick(at);
    if (!relocationPreview(this.save).canRelocate) return;

    const result = relocate(this.save, at);
    if (!result.ok) return;
    this.patchRuntime({ modal: null });
    this.applySave(recordSeasonAction(result.state, 'relocation'), result.events);
  }

  openNewGame(now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    this.tick(this.resolveNow(now));
    this.patchRuntime({ modal: { kind: 'new-game' } });
    this.notify();
  }

  confirmNewGame(now?: number): void {
    if (this.runtime.sprint !== null) return;
    const modal = this.runtime.modal;
    if (modal === null || modal.kind !== 'new-game') return;

    const at = this.resolveNow(now);
    this.cancelAutosave();
    this.clearToastTimers();

    this.save = newGameSave(this.save.settings, at, this.makeSeed());
    this.runtime = {
      simSpeed: 1,
      tab: 'home',
      crewSegment: 'staff',
      moreView: 'hub',
      storyChapterId: null,
      modal: { kind: 'onboarding', replay: false },
      sprint: null,
      adSession: null,
      pendingOffline: null,
      toasts: [],
      storageBanner: this.runtime.storageBanner,
      visible: this.runtime.visible,
    };
    this.tapWindow = [];
    this.lastTick = at;

    // Write the new save immediately so the old one is never persisted.
    this.persist(at);
    this.notify();
  }

  // --- Hustle Sprint ------------------------------------------------------

  /** Move the clock reference forward to `at`; never rewind it. */
  private syncLastTick(at: number): void {
    if (Number.isFinite(at) && at > this.lastTick) this.lastTick = at;
  }

  startSprint(now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.modal !== null || this.runtime.adSession !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);
    // The run is runtime-only: the persistent stage is read, never written.
    this.patchRuntime({ sprint: startSprintRun(this.save.sprint.stage), tab: 'sprint' });
    this.syncLastTick(at);
    this.notify();
  }

  beginSprintRound(now?: number): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'round_intro') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: beginSprintRoundRun(sprint) });
    this.syncLastTick(this.resolveNow(now));
    this.notify();
  }

  tapSprint(now?: number): void {
    const at = this.resolveNow(now);
    this.tick(at);

    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'playing') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    // One rolling window shared with the main game.
    const limited = consumeTapWindow(this.tapWindow, at);
    this.tapWindow = limited.history;
    if (!limited.accepted) return;

    const tapped = sprintTap(sprint);
    this.patchRuntime({ sprint: tapped.run });
    this.emitEvents([{ type: 'tap', source: 'sprint', gain: tapped.gain }]);
    this.notify();
  }

  buySprint(tier: number, mode: BuyMode, now?: number): void {
    const at = this.resolveNow(now);
    this.tick(at);

    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'playing') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    const result = buySprintLevels(sprint, tier, mode);
    if (!result.ok) {
      this.emitEvents([{ type: 'denied', reason: result.reason ?? 'unaffordable' }]);
      return;
    }
    this.patchRuntime({ sprint: result.run });
    this.emitEvents([
      { type: 'purchase', tier, levels: result.levelsBought, cost: result.cost, sprint: true },
    ]);
    this.notify();
  }

  startNextSprintRound(now?: number): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'round_clear') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: startNextSprintRoundRun(sprint) });
    this.syncLastTick(this.resolveNow(now));
    this.notify();
  }

  sprintPause(now?: number): void {
    const at = this.resolveNow(now);
    this.tick(at);

    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'playing') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: pauseSprintRun(sprint), modal: { kind: 'pause' } });
    this.notify();
  }

  sprintResume(now?: number): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'paused') return;
    if (this.runtime.modal?.kind !== 'pause' || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: resumeSprintRun(sprint), modal: null });
    this.syncLastTick(this.resolveNow(now));
    this.notify();
  }

  sprintRestart(now?: number): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'paused') return;
    if (this.runtime.modal?.kind !== 'pause' || this.runtime.adSession !== null) return;

    // Forfeits the run: no records or counters change.
    this.patchRuntime({ sprint: startSprintRun(this.save.sprint.stage), modal: null });
    this.syncLastTick(this.resolveNow(now));
    this.notify();
  }

  sprintQuit(): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'paused') return;
    if (this.runtime.modal?.kind !== 'pause' || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: null, modal: null, tab: 'home' });
    this.notify();
  }

  sprintRetry(now?: number): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'lost') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: startSprintRun(this.save.sprint.stage), tab: 'sprint' });
    this.syncLastTick(this.resolveNow(now));
    this.notify();
  }

  viewSprintAchievements(): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || sprint.phase !== 'won') return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: null, modal: null, tab: 'crew', crewSegment: 'achievements' });
    this.notify();
  }

  exitSprint(): void {
    const sprint = this.runtime.sprint;
    if (sprint === null || (sprint.phase !== 'won' && sprint.phase !== 'lost')) return;
    if (this.runtime.modal !== null || this.runtime.adSession !== null) return;

    this.patchRuntime({ sprint: null, modal: null, tab: 'home' });
    this.notify();
  }

  // --- Simulated ads ------------------------------------------------------

  watchAd(now?: number): void {
    if (this.runtime.adSession !== null) {
      const availability = adAvailability(this.save, { adActive: true });
      this.emitEvents([{ type: 'denied', reason: availability.reason ?? 'ad_active' }]);
      return;
    }
    if (this.runtime.sprint !== null) {
      this.emitEvents([{ type: 'denied', reason: 'sprint_active' }]);
      return;
    }
    if (this.runtime.modal !== null) {
      this.emitEvents([{ type: 'denied', reason: 'modal_open' }]);
      return;
    }

    // Roll the calendar before checking eligibility on the fresh day.
    const at = this.resolveNow(now);
    this.tick(at);

    const availability = adAvailability(this.save, { adActive: false });
    if (!availability.eligible) {
      this.emitEvents([{ type: 'denied', reason: availability.reason ?? 'ineligible' }]);
      return;
    }

    const ticketId = `t${String(++this.ticketSeq)}`;
    const created = createAdSession(this.save, ticketId, at, { adActive: false });
    if (!created.ok || created.session === undefined) {
      this.emitEvents([
        {
          type: 'denied',
          reason: created.availability.reason ?? availability.reason ?? 'ineligible',
        },
      ]);
      return;
    }

    this.patchRuntime({ adSession: created.session });
    this.emitEvents([{ type: 'adStarted', ticketId }]);
    this.notify();

    try {
      const promise = this.adProvider.playAd({
        ticketId,
        overlayDurationMs: CONSTANTS.AD_COUNTDOWN_MS,
      });
      promise.then(
        (outcome) => {
          this.finishAd(ticketId, outcome === 'completed' ? 'completed' : 'cancelled');
        },
        () => {
          this.finishAd(ticketId, 'cancelled');
        },
      );
    } catch {
      // A throwing or malformed provider settles as a cancellation, never rethrown.
      this.finishAd(ticketId, 'cancelled');
    }
  }

  getAdPresenter(): AdPresentingProvider | null {
    return asPresentingProvider(this.adProvider);
  }

  /**
   * The single guarded settlement for every ad completion path. The ticket is
   * compared (and cleared) before any reward, so duplicate or late callbacks
   * from a misbehaving provider cannot double-credit.
   */
  private finishAd(ticketId: string, outcome: AdOutcome): void {
    const session = this.runtime.adSession;
    if (session === null || session.ticketId !== ticketId) return;

    const finishNow = this.now();
    if (this.runtime.visible) this.tick(finishNow);

    const current = this.runtime.adSession;
    if (current === null || current.ticketId !== ticketId) return;

    if (outcome === 'completed') {
      const rewarded = completeAdReward(this.save, current, finishNow);
      this.patchRuntime({ adSession: null });
      this.applySave(rewarded.state, rewarded.events);
    } else {
      this.patchRuntime({ adSession: null });
      this.emitEvents([{ type: 'adCancelled', ticketId }]);
      this.notify();
    }

    if (this.deferredVisibilityAt !== null && this.runtime.visible) {
      // Settle at the recorded return instant: finishAd already ticked the
      // return-to-finish interval online above, so settling at finishNow
      // would credit/burn it a second time as offline time.
      const returnAt = this.deferredVisibilityAt;
      this.deferredVisibilityAt = null;
      this.settleReturn(returnAt);
    }
  }

  // --- Offline ------------------------------------------------------------

  simulateEightHours(now?: number): void {
    if (this.runtime.modal !== null || this.runtime.adSession !== null || this.runtime.sprint !== null) {
      return;
    }
    const at = this.resolveNow(now);
    this.tick(at);

    const simulated = simulateOffline8h(this.save, at);
    this.save = simulated.state;
    this.patchRuntime({
      pendingOffline: simulated.haul,
      modal: { kind: 'offline', haul: simulated.haul },
    });
    this.dirty = true;
    this.notify();
  }

  collectOffline(now?: number): void {
    const pending = this.runtime.pendingOffline;
    const modal = this.runtime.modal;
    if (pending === null || modal === null || modal.kind !== 'offline' || modal.haul !== pending) {
      return;
    }

    const at = this.resolveNow(now);
    this.tick(at);

    const haul = pending;
    const collected = collectOfflineHaul(this.save, haul, at, haul.kind === 'normal');
    this.save = collected.state;
    this.lastTick = at;
    this.patchRuntime({ pendingOffline: null, modal: null });
    this.emitEvents(collected.events);
    this.dirty = true;
    this.scheduleAutosave();
    this.patchRuntime({ modal: this.modalAfterOffline() });
    this.persist(at, haul.kind === 'normal');
    this.notify();
  }

  // --- Meta claims --------------------------------------------------------

  private metaBlocked(): boolean {
    return (
      this.runtime.sprint !== null ||
      this.runtime.adSession !== null ||
      this.runtime.modal !== null
    );
  }

  claimGoal(templateId: DailyTemplateId, now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimDailyGoal(this.save, templateId, at);
    if (!result.ok) return;
    this.applySave(recordSeasonAction(result.state, 'daily_goal'), result.events);
  }

  claimStreak(now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimStreak(this.save, at);
    if (!result.ok) return;
    this.applySave(recordSeasonAction(result.state, 'daily_streak'), result.events);
  }

  claimStaffSet(setId: StaffSetId, now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimStaffSet(this.save, setId, at);
    if (!result.ok) return;
    this.applySave(result.state, result.events);
  }

  claimAchievement(id: AchievementId, now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimAchievement(this.save, id, at);
    if (!result.ok) return;
    this.applySave(recordSeasonAction(result.state, 'achievement_claim'), result.events);
  }

  claimSeasonGoal(goalId: SeasonGoalId, now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimSeasonGoalRule(this.save, goalId, at);
    if (!result.ok) return;
    this.applySave(result.state, result.events);
  }

  claimSeasonTier(tierId: SeasonTierId, now?: number): void {
    if (this.metaBlocked()) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const result = claimSeasonTierRule(this.save, tierId, at);
    if (!result.ok) return;
    this.applySave(result.state, result.events);
  }

  // --- Runtime setters ----------------------------------------------------

  setTab(tab: TabId): void {
    if (this.runtime.sprint !== null) return;
    if (!TAB_IDS.includes(tab)) return;
    if (this.runtime.tab === tab) {
      if (
        tab === 'more' &&
        (this.runtime.moreView !== 'hub' || this.runtime.storyChapterId !== null)
      ) {
        this.patchRuntime({ moreView: 'hub', storyChapterId: null });
        this.notify();
      }
      return;
    }
    this.patchRuntime({ tab, moreView: 'hub', storyChapterId: null });
    this.notify();
  }

  openMoreView(view: Exclude<MoreView, 'hub' | 'chapter'>, now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.tab !== 'more') return;
    if (view === 'season') {
      const at = this.resolveNow(now);
      const rolled = rolloverSeason(this.save, at);
      if (rolled.rolled) this.applySave(rolled.state, rolled.events);
    }
    this.patchRuntime({ moreView: view, storyChapterId: null });
    this.notify();
  }

  openStoryChapter(chapterId: StoryChapterId, now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.tab !== 'more') return;
    void this.resolveNow(now);
    const result = markChapterRead(this.save, chapterId);
    if (!result.ok) return;
    if (result.state !== this.save || result.events.length > 0) {
      this.applySave(result.state, result.events);
    }
    this.patchRuntime({ moreView: 'chapter', storyChapterId: chapterId });
    this.notify();
  }

  closeMoreView(): void {
    if (this.runtime.moreView === 'hub' && this.runtime.storyChapterId === null) return;
    this.patchRuntime({ moreView: 'hub', storyChapterId: null });
    this.notify();
  }

  setCrewSegment(segment: CrewSegment): void {
    if (this.runtime.sprint !== null) return;
    if (!CREW_SEGMENTS.includes(segment)) return;
    if (this.runtime.crewSegment === segment) return;
    this.patchRuntime({ crewSegment: segment });
    this.notify();
  }

  setSimSpeed(speed: SimSpeed): void {
    if (this.runtime.sprint !== null) return;
    if (!SIM_SPEEDS.includes(speed)) return;
    if (this.runtime.simSpeed === speed) return;
    this.patchRuntime({ simSpeed: speed });
    this.notify();
  }

  // --- Settings, tips, onboarding -----------------------------------------

  updateSettings(
    patch: Partial<{ sfx: boolean; music: boolean; reduceMotion: boolean }>,
    now?: number,
  ): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null) return;
    const at = this.resolveNow(now);
    this.tick(at);

    const settings = { ...this.save.settings };
    if (patch.sfx !== undefined) settings.sfx = patch.sfx;
    if (patch.music !== undefined) settings.music = patch.music;
    if (patch.reduceMotion !== undefined) settings.reduceMotion = patch.reduceMotion;

    this.save = { ...this.save, settings };
    this.dirty = true;
    this.persist(at);
    this.notify();
  }

  markTipSeen(tip: string, now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null) return;
    if (!KNOWN_TIPS.includes(tip)) return;
    if (this.save.onboarding.tipsSeen.includes(tip)) return;

    const at = this.resolveNow(now);
    this.tick(at);

    this.save = {
      ...this.save,
      onboarding: {
        ...this.save.onboarding,
        tipsSeen: [...this.save.onboarding.tipsSeen, tip],
      },
    };
    this.dirty = true;
    this.scheduleAutosave();
    this.notify();
  }

  completeOnboarding(replay: boolean, now?: number): void {
    if (this.runtime.sprint !== null) return;
    const modal = this.runtime.modal;
    if (modal === null || modal.kind !== 'onboarding' || modal.replay !== replay) return;

    const at = this.resolveNow(now);
    this.tick(at);

    this.patchRuntime({ modal: null });
    if (!replay) {
      const tipsSeen = this.save.onboarding.tipsSeen.includes('tour-start')
        ? this.save.onboarding.tipsSeen
        : [...this.save.onboarding.tipsSeen, 'tour-start'];
      this.save = {
        ...this.save,
        onboarding: { ...this.save.onboarding, completed: true, tipsSeen },
      };
      this.dirty = true;
      this.scheduleAutosave();
    }
    this.notify();
  }

  replayOnboarding(): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null || this.runtime.modal !== null) {
      return;
    }
    const tipsSeen = this.save.onboarding.tipsSeen.filter((tip) => !tip.startsWith('tour-'));
    this.save = {
      ...this.save,
      onboarding: { ...this.save.onboarding, tipsSeen: [...tipsSeen, 'tour-start'] },
    };
    this.dirty = true;
    this.patchRuntime({ modal: { kind: 'onboarding', replay: true } });
    this.scheduleAutosave();
    this.notify();
  }

  // --- Modals and navigation ---------------------------------------------

  cancelModal(now?: number): void {
    if (this.runtime.sprint !== null || this.runtime.adSession !== null) return;
    if (!isDismissibleModal(this.runtime.modal)) return;

    this.tick(this.resolveNow(now));
    this.patchRuntime({ modal: null });
    this.notify();
  }

  handleEscape(now?: number): void {
    const at = this.resolveNow(now);
    this.tick(at);

    if (this.runtime.adSession !== null) {
      const presenter = this.getAdPresenter();
      if (presenter !== null) {
        presenter.cancel();
        return;
      }
      // No presenting provider: fall through to the normal modal/Sprint rules.
    }

    const modal = this.runtime.modal;
    if (modal !== null && modal.kind === 'pause') {
      this.patchRuntime({ modal: null });
      const sprint = this.runtime.sprint;
      if (sprint !== null && sprint.phase === 'paused') {
        this.patchRuntime({ sprint: resumeSprintRun(sprint) });
      }
      this.notify();
      return;
    }
    if (isDismissibleModal(modal)) {
      this.patchRuntime({ modal: null });
      this.notify();
      return;
    }
    if (modal !== null) return; // offline and first-run onboarding are blocking

    const sprint = this.runtime.sprint;
    if (sprint !== null && sprint.phase === 'playing') {
      this.patchRuntime({ sprint: pauseSprintRun(sprint), modal: { kind: 'pause' } });
      this.notify();
      return;
    }
    if (this.runtime.tab === 'more' && this.runtime.moreView !== 'hub') {
      this.patchRuntime({ moreView: 'hub', storyChapterId: null });
      this.notify();
    }
  }

  getBackDecision(): BackDecision {
    if (this.runtime.adSession !== null) return { visible: true, action: 'cancel-ad' };

    const modal = this.runtime.modal;
    if (modal !== null && modal.kind === 'pause') return { visible: true, action: 'resume-pause' };
    if (isDismissibleModal(modal)) return { visible: true, action: 'dismiss-modal' };
    if (modal !== null) return { visible: false, action: null };

    const sprint = this.runtime.sprint;
    if (sprint !== null) {
      return sprint.phase === 'playing'
        ? { visible: true, action: 'pause' }
        : { visible: false, action: null };
    }

    if (this.runtime.tab === 'more' && this.runtime.moreView !== 'hub') {
      return { visible: true, action: 'return-more-hub' };
    }
    if (this.runtime.tab !== 'home') return { visible: true, action: 'return-upgrades' };
    return { visible: false, action: null };
  }
}

/** Create the store; every dependency is injectable for tests. */
export function createGameStore(deps: GameStoreDeps = {}): GameStore {
  return new ExternalGameStore(deps);
}
