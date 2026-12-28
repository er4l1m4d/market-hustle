/**
 * Static game content and tunable constants.
 *
 * Pure data and numbers only: no clock, DOM, storage or React.
 */

import type {
  AchievementDef,
  AchievementId,
  CityDef,
  DailyTemplateDef,
  StaffDef,
  StaffSetDef,
} from './types';

// --- Businesses -----------------------------------------------------------

/** Base cost per business tier (index = tier 0..5). */
export const BUSINESS_BASE_COSTS = [10, 500, 25_000, 1_250_000, 62_500_000, 3_125_000_000] as const;

/** Base income per second per level, per business tier. */
export const BUSINESS_BASE_INCOME = [0.5, 5, 50, 500, 5_000, 50_000] as const;

// --- Cities ---------------------------------------------------------------

export const CITY_DEFS = [
  {
    id: 'brightport',
    name: 'Brightport',
    atlasKey: 'brightport',
    businessNames: [
      'Street Stand',
      'Corner Shop',
      'Bakery',
      'Workshop',
      'Warehouse',
      'HQ Tower',
    ],
    businessIds: [
      'street_stand',
      'corner_shop',
      'bakery',
      'workshop',
      'warehouse',
      'hq_tower',
    ],
  },
  {
    id: 'amberfield',
    name: 'Amberfield',
    atlasKey: 'amberfield',
    businessNames: [
      'Fruit Cart',
      'Seed Shop',
      'Cider House',
      'Flour Mill',
      'Grain Depot',
      'HQ Tower',
    ],
    businessIds: [
      'fruit_cart',
      'seed_shop',
      'cider_house',
      'flour_mill',
      'grain_depot',
      'hq_tower',
    ],
  },
  {
    id: 'neon_heights',
    name: 'Neon Heights',
    atlasKey: 'neon_heights',
    businessNames: [
      'Noodle Cart',
      'Gadget Shop',
      'Arcade Cafe',
      'Robot Lab',
      'Drone Hub',
      'HQ Tower',
    ],
    businessIds: [
      'noodle_cart',
      'gadget_shop',
      'arcade_cafe',
      'robot_lab',
      'drone_hub',
      'hq_tower',
    ],
  },
  {
    id: 'pinevale',
    name: 'Pinevale',
    atlasKey: 'pinevale',
    businessNames: [
      'Berry Stall',
      'Outfitter',
      'Honey House',
      'Carpentry Yard',
      'Timber Depot',
      'HQ Tower',
    ],
    businessIds: [
      'berry_stall',
      'outfitter',
      'honey_house',
      'carpentry_yard',
      'timber_depot',
      'hq_tower',
    ],
  },
  {
    id: 'duskhaven',
    name: 'Duskhaven',
    atlasKey: 'duskhaven',
    businessNames: [
      'Lantern Cart',
      'Curio Shop',
      'Tea House',
      'Glassworks',
      'Ferry Dock',
      'HQ Tower',
    ],
    businessIds: [
      'lantern_cart',
      'curio_shop',
      'tea_house',
      'glassworks',
      'ferry_dock',
      'hq_tower',
    ],
  },
  {
    id: 'frostmere',
    name: 'Frostmere',
    atlasKey: 'frostmere',
    businessNames: [
      'Cocoa Kiosk',
      'Knitwear Shop',
      'Soup Kitchen',
      'Ice Works',
      'Sled Freight',
      'HQ Tower',
    ],
    businessIds: [
      'cocoa_kiosk',
      'knitwear_shop',
      'soup_kitchen',
      'ice_works',
      'sled_freight',
      'hq_tower',
    ],
  },
] as const satisfies readonly CityDef[];

// --- Staff ----------------------------------------------------------------

export const STAFF_DEFS = [
  {
    id: 'cashier',
    name: 'Cashier',
    setId: 'street-crew',
    rarity: 'common',
    perk: 'coins',
    conditionText: '25 lifetime main-game taps',
    perkText: '+5% coin income',
  },
  {
    id: 'baker',
    name: 'Baker',
    setId: 'street-crew',
    rarity: 'common',
    perk: 'cheaper',
    conditionText: 'Tier 1 shop reaches Lv 10 at any time in the main game',
    perkText: '−5% upgrade costs',
  },
  {
    id: 'packer',
    name: 'Packer',
    setId: 'street-crew',
    rarity: 'common',
    perk: 'offline',
    conditionText: 'Complete your first relocation',
    perkText: '+1 hour offline cap',
  },
  {
    id: 'mechanic',
    name: 'Mechanic',
    setId: 'metro-ops',
    rarity: 'rare',
    perk: 'cheaper',
    conditionText: 'Win a Hustle Sprint once',
    perkText: '−5% upgrade costs',
  },
  {
    id: 'performer',
    name: 'Performer',
    setId: 'metro-ops',
    rarity: 'rare',
    perk: 'boost',
    conditionText: 'Watch 3 completed reward ads lifetime',
    perkText: '+10 minutes boost duration per ad',
  },
  {
    id: 'inventor',
    name: 'Inventor',
    setId: 'metro-ops',
    rarity: 'epic',
    perk: 'offline',
    conditionText: 'Reach Neon Heights',
    perkText: '+2 hours offline cap',
  },
] as const satisfies readonly StaffDef[];

export const STAFF_SET_DEFS = [
  {
    id: 'street-crew',
    name: 'Street Crew',
    staffIds: ['cashier', 'baker', 'packer'],
    bonusRp: 25,
  },
  {
    id: 'metro-ops',
    name: 'Metro Ops',
    staffIds: ['mechanic', 'performer', 'inventor'],
    bonusRp: 25,
  },
] as const satisfies readonly StaffSetDef[];

// --- Achievements ---------------------------------------------------------

export const ACHIEVEMENT_RP = {
  'sprint-first-win': 20,
  'sprint-stage-3': 20,
  'sprint-stage-5': 30,
  'hustle-badge': 50,
  'mg-first-lv25': 10,
  'mg-first-relocation': 25,
  'mg-reach-neon-heights': 25,
  'mg-reach-pinevale': 35,
  'mg-reach-duskhaven': 50,
  'mg-reach-frostmere': 100,
} as const satisfies Record<AchievementId, number>;

export const ACHIEVEMENT_DEFS = [
  {
    id: 'sprint-first-win',
    name: 'First Win',
    group: 'sprint',
    description: 'Win any Hustle Sprint',
    rp: 20,
  },
  {
    id: 'sprint-stage-3',
    name: 'Rising Tempo',
    group: 'sprint',
    description: 'Reach Sprint Stage 3',
    rp: 20,
  },
  {
    id: 'sprint-stage-5',
    name: 'Market Maverick',
    group: 'sprint',
    description: 'Reach Sprint Stage 5',
    rp: 30,
  },
  {
    id: 'hustle-badge',
    name: 'Hustle Badge',
    group: 'sprint',
    description: 'Win a Hustle Sprint on 5 unique local days',
    rp: 50,
  },
  {
    id: 'mg-first-lv25',
    name: 'First Milestone',
    group: 'main',
    description: 'Take any business to Lv 25 in the main game',
    rp: 10,
  },
  {
    id: 'mg-first-relocation',
    name: 'New Horizons',
    group: 'main',
    description: 'Relocate for the first time',
    rp: 25,
  },
  {
    id: 'mg-reach-neon-heights',
    name: 'Neon Nights',
    group: 'main',
    description: 'Reach Neon Heights',
    rp: 25,
  },
  {
    id: 'mg-reach-pinevale',
    name: 'Into the Pines',
    group: 'main',
    description: 'Reach Pinevale',
    rp: 35,
  },
  {
    id: 'mg-reach-duskhaven',
    name: 'Harbor Lights',
    group: 'main',
    description: 'Reach Duskhaven',
    rp: 50,
  },
  {
    id: 'mg-reach-frostmere',
    name: 'Global Company',
    group: 'main',
    description: 'Reach Frostmere',
    rp: 100,
  },
] as const satisfies readonly AchievementDef[];

// --- Daily goal templates -------------------------------------------------

export const DAILY_TEMPLATE_DEFS = [
  {
    id: 'taps',
    label: 'Tap the market',
    category: 'Actions',
    difficulty: 'Easy',
    baseRp: 5,
  },
  {
    id: 'buy_levels',
    label: 'Buy upgrade levels',
    category: 'Actions',
    difficulty: 'Easy',
    baseRp: 5,
  },
  {
    id: 'watch_ads',
    label: 'Watch reward ads',
    category: 'Boost',
    difficulty: 'Easy',
    baseRp: 5,
  },
  {
    id: 'offline_haul',
    label: 'Collect offline earnings',
    category: 'Coins',
    difficulty: 'Easy',
    baseRp: 5,
  },
  {
    id: 'earn_coins',
    label: 'Earn coins',
    category: 'Coins',
    difficulty: 'Medium',
    baseRp: 8,
  },
  {
    id: 'boost_time',
    label: 'Stay boosted',
    category: 'Boost',
    difficulty: 'Medium',
    baseRp: 8,
  },
  {
    id: 'sprint_rounds',
    label: 'Complete Sprint rounds',
    category: 'Sprint',
    difficulty: 'Medium',
    baseRp: 8,
  },
  {
    id: 'sprint_win',
    label: 'Win a Hustle Sprint',
    category: 'Sprint',
    difficulty: 'Hard',
    baseRp: 12,
  },
] as const satisfies readonly DailyTemplateDef[];

// --- Sprint ---------------------------------------------------------------

/** Temporary starting bankroll for rounds 1..3. */
export const SPRINT_START_BANKROLLS = [25, 25_000, 200_000_000] as const;

/** Stage-1 quota per round, before the round ramp and stage multiplier. */
export const SPRINT_BASE_QUOTAS = [100, 500, 80_000] as const;

/** Within-run quota ramp for rounds 1..3. */
export const SPRINT_ROUND_RAMP = [1, 1.05, 1.1] as const;

/** Additive quota multiplier per persistent stage: 1 + 0.06 * (stage - 1). */
export const SPRINT_STAGE_STEP = 0.06;

// --- Streak ---------------------------------------------------------------

/** RP ladder for streak cycle days 1..7. */
export const STREAK_REWARDS = [5, 10, 20, 40, 80, 160, 320] as const;

// --- Shared tunables ------------------------------------------------------

export const CONSTANTS = {
  RELOCATION_TARGET_BASE: 20_000_000_000,
  RELOCATION_BASE_RAMP_PCT: 25,
  RELOCATION_RAMP_STEP_PCT: 5,
  RELOCATION_MAX_BONUS_PCT: 50,
  STAY_STEP_PCT: 30,
  STAY_MAX_STEPS: 3,
  MILESTONE_STEP: 25,
  /** Per-tier doubling step: tier 0 doubles every 10 levels, the rest every 25. */
  MILESTONE_STEPS: [10, 25, 25, 25, 25, 25] as readonly number[],

  BOOST_CAP_MS: 3 * 60 * 60 * 1000,
  BOOST_COOLDOWN_MS: 5 * 60 * 1000,
  AD_BOOST_RP: 10,
  AD_BOOST_BASE_MS: 15 * 60 * 1000,
  AD_BOOST_PERFORMER_MS: 10 * 60 * 1000,
  AD_DAILY_CAP_BEFORE_RELOCATION: 8,
  AD_DAILY_CAP_AFTER_RELOCATION: 20,
  AD_COUNTDOWN_MS: 5000,

  OFFLINE_BASE_CAP_MS: 8 * 60 * 60 * 1000,
  OFFLINE_PACKER_CAP_MS: 60 * 60 * 1000,
  OFFLINE_INVENTOR_CAP_MS: 2 * 60 * 60 * 1000,
  OFFLINE_MAX_CAP_MS: 11 * 60 * 60 * 1000,
  OFFLINE_MIN_ELAPSED_MS: 60_000,

  TAP_LIMIT: 10,
  TAP_WINDOW_MS: 1000,
  MAX_BUY_LEVELS: 1000,

  SPRINT_ROUND_MS: 60_000,
  SPRINT_ROUNDS: 3,

  STAFF_SET_BONUS_RP: 25,
  ACHIEVEMENT_RP,
} as const;
