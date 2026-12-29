/**
 * Domain contracts for the Market Hustle MVP.
 *
 * This file is pure TypeScript: no React, DOM, storage, audio, clock or RNG.
 * Later game modules and the store share these exact shapes.
 */

// --- Player choices -------------------------------------------------------

export type BuyMode = 1 | 10 | 100 | 'max';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

// --- Identifiers ----------------------------------------------------------

export type CityId =
  | 'brightport'
  | 'amberfield'
  | 'neon_heights'
  | 'pinevale'
  | 'duskhaven'
  | 'frostmere';

export type StaffId = 'cashier' | 'baker' | 'packer' | 'mechanic' | 'performer' | 'inventor';

export type StaffSetId = 'street-crew' | 'metro-ops';

export type AchievementId =
  | 'sprint-first-win'
  | 'sprint-stage-3'
  | 'sprint-stage-5'
  | 'hustle-badge'
  | 'mg-first-lv25'
  | 'mg-first-relocation'
  | 'mg-reach-neon-heights'
  | 'mg-reach-pinevale'
  | 'mg-reach-duskhaven'
  | 'mg-reach-frostmere';

export type DailyTemplateId =
  | 'taps'
  | 'buy_levels'
  | 'watch_ads'
  | 'offline_haul'
  | 'earn_coins'
  | 'boost_time'
  | 'sprint_rounds'
  | 'sprint_win';

// --- Content definitions --------------------------------------------------

export type StaffRarity = 'common' | 'rare' | 'epic';

export type StaffPerk = 'coins' | 'cheaper' | 'offline' | 'boost';

export interface CityDef {
  readonly id: CityId;
  readonly name: string;
  readonly atlasKey: CityId;
  readonly businessNames: readonly [string, string, string, string, string, string];
  readonly businessIds: readonly [string, string, string, string, string, string];
}

export interface StaffDef {
  readonly id: StaffId;
  readonly name: string;
  readonly setId: StaffSetId;
  readonly rarity: StaffRarity;
  readonly perk: StaffPerk;
  readonly conditionText: string;
  readonly perkText: string;
}

export interface StaffSetDef {
  readonly id: StaffSetId;
  readonly name: string;
  readonly staffIds: readonly StaffId[];
  readonly bonusRp: number;
}

export interface AchievementDef {
  readonly id: AchievementId;
  readonly name: string;
  readonly group: 'sprint' | 'main';
  readonly description: string;
  readonly rp: number;
}

export type DailyCategory = 'Actions' | 'Boost' | 'Coins' | 'Sprint';

export interface DailyTemplateDef {
  readonly id: DailyTemplateId;
  readonly label: string;
  readonly category: DailyCategory;
  readonly difficulty: Difficulty;
  readonly baseRp: number;
}

// --- RP ledger and daily goals --------------------------------------------

export type RpEntryType = 'ad' | 'engagement' | 'achievement';

export interface RpEntry {
  id: number;
  at: number;
  type: RpEntryType;
  amount: number;
  source: string;
}

export interface DailyGoal {
  templateId: DailyTemplateId;
  target: number;
  difficulty: Difficulty;
  baseRp: number;
  rp: number;
}

/** Per-local-day progress counters (spec §4.3). */
export interface DailyCounters {
  taps: number;
  levelsBought: number;
  coinsEarned: number;
  adsWatched: number;
  offlineHauls: number;
  boostMs: number;
  sprintRounds: number;
  sprintWins: number;
}

// --- Offline, ads, and Sprint runtime contracts ---------------------------

export interface OfflineHaul {
  kind: 'normal' | 'simulated';
  computedAt: number;
  rawElapsedMs: number;
  countedMs: number;
  boostedMs: number;
  normalMs: number;
  totalCoins: number;
  capped: boolean;
  capMs: number;
  afterBoostMs: number;
  afterCooldownMs: number;
}

export interface AdSession {
  ticketId: string;
  boostDurationMs: number;
  startedAt: number;
}

export type SprintPhase = 'round_intro' | 'playing' | 'paused' | 'round_clear' | 'won' | 'lost';

export interface SprintRound {
  roundIndex: 0 | 1 | 2;
  bankroll: number;
  coins: number;
  earned: number;
  quota: number;
  levels: number[];
}

export interface SprintRun {
  stage: number;
  roundIndex: 0 | 1 | 2;
  round: SprintRound;
  completedScore: number;
  timeRemainingMs: number;
  phase: SprintPhase;
}

// --- Save v1 slices (spec §4.3) -------------------------------------------

export interface EconomyCounters {
  taps: number;
  levelsBought: number;
  adsWatched: number;
  offlineHauls: number;
}

export interface SaveMeta {
  seed: number;
  createdAt: number;
  lastSeenAt: number;
  lastSavedAt: number;
}

/** Cosmetic player identity. Values are stable asset IDs, not display labels. */
export interface SaveAvatar {
  skinTone: string;
  hairstyle: string;
  hairColor: string;
  outfit: string;
  accessory: string;
}

export interface SaveOnboarding {
  completed: boolean;
  tipsSeen: string[];
}

export interface SaveSettings {
  sfx: boolean;
  music: boolean;
  reduceMotion: boolean;
}

export interface SaveEconomy {
  coins: number;
  /** Length 6: levels in the current city. */
  levels: number[];
  /** Length 6: 1 when that tier's one-off supplier deal is bought this city. */
  deals: number[];
  relocationCount: number;
  cityLifetimeCoins: number;
  permanentBonusPct: number;
  lifetimeCoinsEarned: number;
  counters: EconomyCounters;
  /** Length 6: lifetime best level per tier in the main game. */
  bestLevelByTier: number[];
}

export interface SaveBoost {
  remainingMs: number;
  cooldownMs: number;
}

export interface SaveAds {
  dayKey: string;
  watchedToday: number;
}

export interface SaveRp {
  nextEntryId: number;
  entries: RpEntry[];
}

export interface SaveDaily {
  dayKey: string;
  bracketAtRoll: number;
  /** Length 3. */
  goals: DailyGoal[];
  counters: DailyCounters;
  claimedTemplateIds: string[];
}

export interface SaveStreak {
  lastClaimDate: string | null;
  cycleDay: number;
}

export interface SaveSprint {
  stage: number;
  wins: number;
  roundsPlayed: number;
  bestScore: number;
  winningDays: string[];
}

export interface SaveStaff {
  unlockedIds: string[];
  claimedSetIds: string[];
}

export interface SaveAchievements {
  claimedIds: string[];
}

export type StoryChapterId =
  | 'empty_pocket'
  | 'first_stall'
  | 'first_hire'
  | 'moving_day'
  | 'first_branch'
  | 'skyline';

export interface SaveStory {
  readIds: string[];
}

export type SeasonGoalId = 'daily_goals' | 'sprint_rounds' | 'achievements' | 'relocations';

export type SeasonTierId =
  | 'tier_20'
  | 'tier_50'
  | 'tier_100'
  | 'tier_175'
  | 'tier_275'
  | 'tier_400';

export type SeasonAction =
  | 'daily_goal'
  | 'daily_streak'
  | 'sprint_round_clear'
  | 'sprint_win'
  | 'achievement_claim'
  | 'relocation';

export interface SeasonCounters {
  dailyGoals: number;
  sprintRounds: number;
  achievements: number;
  relocations: number;
}

export interface SeasonGoalDef {
  id: SeasonGoalId;
  title: string;
  target: number;
  rp: number;
  bonusPoints: number;
}

export interface SeasonTierDef {
  id: SeasonTierId;
  threshold: number;
  rp: number;
}

export interface SeasonHistoryEntry {
  seasonIndex: number;
  points: number;
  rank: number;
  rewardRp: number;
}

export interface SaveSeason {
  seasonIndex: number;
  points: number;
  claimedGoalIds: string[];
  claimedTierIds: string[];
  counters: SeasonCounters;
  history: SeasonHistoryEntry[];
}

export interface SaveV1 {
  version: 1;
  meta: SaveMeta;
  onboarding: SaveOnboarding;
  avatar: SaveAvatar;
  settings: SaveSettings;
  economy: SaveEconomy;
  boost: SaveBoost;
  ads: SaveAds;
  rp: SaveRp;
  daily: SaveDaily;
  streak: SaveStreak;
  sprint: SaveSprint;
  staff: SaveStaff;
  achievements: SaveAchievements;
  story: SaveStory;
  season: SaveSeason;
}

// --- Events ---------------------------------------------------------------

export type GameEvent =
  | { type: 'tap'; source: 'main' | 'sprint'; gain: number }
  | { type: 'purchase'; tier: number; levels: number; cost: number; sprint: boolean }
  | { type: 'unlock'; tier: number }
  | { type: 'milestone'; tier: number; level: number }
  | { type: 'relocation'; toCity: string; bonusPct: number; relocationCount: number }
  | { type: 'adStarted'; ticketId: string }
  | { type: 'adRewarded'; rp: number; boostMs: number; ticketId: string }
  | { type: 'adCancelled'; ticketId: string }
  | { type: 'rpClaimed'; amount: number; source: string }
  | { type: 'staffUnlocked'; staffId: StaffId }
  | { type: 'staffSetClaimed'; setId: StaffSetId; rp: number }
  | { type: 'achievementReady'; achievementId: AchievementId }
  | { type: 'achievementClaimed'; achievementId: AchievementId; rp: number }
  | { type: 'sprintRoundClear'; round: number; score: number }
  | { type: 'sprintCountdown'; seconds: 1 | 2 | 3 }
  | { type: 'sprintWin'; score: number; stage: number; newBest: boolean }
  | { type: 'sprintLose'; failedRound: number; score: number; bestScore: number }
  | { type: 'dayRolled'; dayKey: string }
  | { type: 'offlineCollected'; amount: number; simulated: boolean }
  | { type: 'denied'; reason: string }
  | { type: 'saveFailed'; message: string }
  | { type: 'chapterRead'; chapterId: StoryChapterId }
  | { type: 'seasonGoalClaimed'; goalId: SeasonGoalId; rp: number; bonusPoints: number }
  | { type: 'seasonTierClaimed'; tierId: SeasonTierId; rp: number }
  | { type: 'seasonRolled'; seasonIndex: number; previous: SeasonHistoryEntry };

export type GameEventType = GameEvent['type'];

// --- Runtime UI state (store) ---------------------------------------------

export type SimSpeed = 1 | 10 | 100;

export type TabId = 'home' | 'upgrades' | 'daily' | 'sprint' | 'crew' | 'more';

export type CrewSegment = 'staff' | 'achievements';

export type MoreView =
  | 'hub'
  | 'story'
  | 'chapter'
  | 'season'
  | 'rankings'
  | 'preview-tools'
  | 'settings';

export type ModalState =
  | { kind: 'onboarding'; replay: boolean }
  | { kind: 'relocation' }
  | { kind: 'new-game' }
  | { kind: 'offline'; haul: OfflineHaul }
  | { kind: 'pause' }
  | null;

export interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn';
}

/** Transient UI state that is never persisted. */
export interface RuntimeState {
  simSpeed: SimSpeed;
  tab: TabId;
  crewSegment: CrewSegment;
  moreView: MoreView;
  storyChapterId: StoryChapterId | null;
  modal: ModalState;
  sprint: SprintRun | null;
  adSession: AdSession | null;
  pendingOffline: OfflineHaul | null;
  toasts: Toast[];
  storageBanner: 'corrupt-reset' | 'storage-unavailable' | null;
  visible: boolean;
}

export interface GameSnapshot {
  save: SaveV1;
  runtime: RuntimeState;
}
