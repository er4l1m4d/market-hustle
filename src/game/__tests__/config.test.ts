import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENT_DEFS,
  BUSINESS_BASE_COSTS,
  BUSINESS_BASE_INCOME,
  CITY_DEFS,
  CONSTANTS,
  DAILY_TEMPLATE_DEFS,
  SPRINT_BASE_QUOTAS,
  SPRINT_ROUND_RAMP,
  SPRINT_STAGE_STEP,
  SPRINT_START_BANKROLLS,
  STAFF_DEFS,
  STAFF_SET_DEFS,
  STREAK_REWARDS,
} from '../config';

describe('business constants', () => {
  it('matches the spec base costs', () => {
    expect(BUSINESS_BASE_COSTS).toEqual([10, 500, 25_000, 1_250_000, 62_500_000, 3_125_000_000]);
  });

  it('matches the spec base income per second', () => {
    expect(BUSINESS_BASE_INCOME).toEqual([0.5, 5, 50, 500, 5_000, 50_000]);
  });

  it('has one cost and income entry per tier', () => {
    expect(BUSINESS_BASE_COSTS).toHaveLength(6);
    expect(BUSINESS_BASE_INCOME).toHaveLength(6);
  });
});

describe('CITY_DEFS', () => {
  it('lists the six cities in spec order', () => {
    expect(CITY_DEFS.map((city) => city.id)).toEqual([
      'brightport',
      'amberfield',
      'neon_heights',
      'pinevale',
      'duskhaven',
      'frostmere',
    ]);
    expect(CITY_DEFS.map((city) => city.name)).toEqual([
      'Brightport',
      'Amberfield',
      'Neon Heights',
      'Pinevale',
      'Duskhaven',
      'Frostmere',
    ]);
  });

  it('uses the city id as the atlas key', () => {
    for (const city of CITY_DEFS) {
      expect(city.atlasKey).toBe(city.id);
      expect(city.businessNames).toHaveLength(6);
      expect(city.businessIds).toHaveLength(6);
    }
  });

  it('matches the spec tier names and ids per city', () => {
    expect(CITY_DEFS[0].businessNames).toEqual([
      'Street Stand',
      'Corner Shop',
      'Bakery',
      'Workshop',
      'Warehouse',
      'HQ Tower',
    ]);
    expect(CITY_DEFS[0].businessIds).toEqual([
      'street_stand',
      'corner_shop',
      'bakery',
      'workshop',
      'warehouse',
      'hq_tower',
    ]);
    expect(CITY_DEFS[1].businessNames).toEqual([
      'Fruit Cart',
      'Seed Shop',
      'Cider House',
      'Flour Mill',
      'Grain Depot',
      'HQ Tower',
    ]);
    expect(CITY_DEFS[2].businessNames).toEqual([
      'Noodle Cart',
      'Gadget Shop',
      'Arcade Cafe',
      'Robot Lab',
      'Drone Hub',
      'HQ Tower',
    ]);
    expect(CITY_DEFS[3].businessNames).toEqual([
      'Berry Stall',
      'Outfitter',
      'Honey House',
      'Carpentry Yard',
      'Timber Depot',
      'HQ Tower',
    ]);
    expect(CITY_DEFS[4].businessNames).toEqual([
      'Lantern Cart',
      'Curio Shop',
      'Tea House',
      'Glassworks',
      'Ferry Dock',
      'HQ Tower',
    ]);
    expect(CITY_DEFS[5].businessNames).toEqual([
      'Cocoa Kiosk',
      'Knitwear Shop',
      'Soup Kitchen',
      'Ice Works',
      'Sled Freight',
      'HQ Tower',
    ]);
  });

  it('keeps Frostmere ids available for repeat cities', () => {
    const frostmere = CITY_DEFS[5];
    expect(frostmere.businessIds).toEqual([
      'cocoa_kiosk',
      'knitwear_shop',
      'soup_kitchen',
      'ice_works',
      'sled_freight',
      'hq_tower',
    ]);
  });
});

describe('STAFF_DEFS', () => {
  it('lists six staff in spec order with matching rarities and perks', () => {
    expect(STAFF_DEFS.map((staff) => staff.id)).toEqual([
      'cashier',
      'baker',
      'packer',
      'mechanic',
      'performer',
      'inventor',
    ]);
    expect(STAFF_DEFS.map((staff) => staff.rarity)).toEqual([
      'common',
      'common',
      'common',
      'rare',
      'rare',
      'epic',
    ]);
    expect(STAFF_DEFS.map((staff) => staff.perk)).toEqual([
      'coins',
      'cheaper',
      'offline',
      'cheaper',
      'boost',
      'offline',
    ]);
  });

  it('assigns each staff member to a set with copy and names', () => {
    expect(STAFF_DEFS.map((staff) => staff.setId)).toEqual([
      'street-crew',
      'street-crew',
      'street-crew',
      'metro-ops',
      'metro-ops',
      'metro-ops',
    ]);
    expect(STAFF_DEFS.map((staff) => staff.name)).toEqual([
      'Cashier',
      'Baker',
      'Packer',
      'Mechanic',
      'Performer',
      'Inventor',
    ]);
    for (const staff of STAFF_DEFS) {
      expect(staff.conditionText.length).toBeGreaterThan(0);
      expect(staff.perkText.length).toBeGreaterThan(0);
    }
  });
});

describe('STAFF_SET_DEFS', () => {
  it('groups the staff into two sets worth 25 RP each', () => {
    expect(STAFF_SET_DEFS).toEqual([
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
    ]);
  });
});

describe('ACHIEVEMENT_DEFS', () => {
  it('lists ten achievements in spec order with exact RP', () => {
    expect(ACHIEVEMENT_DEFS.map((achievement) => achievement.id)).toEqual([
      'sprint-first-win',
      'sprint-stage-3',
      'sprint-stage-5',
      'hustle-badge',
      'mg-first-lv25',
      'mg-first-relocation',
      'mg-reach-neon-heights',
      'mg-reach-pinevale',
      'mg-reach-duskhaven',
      'mg-reach-frostmere',
    ]);
    expect(ACHIEVEMENT_DEFS.map((achievement) => achievement.rp)).toEqual([
      20, 20, 30, 50, 10, 25, 25, 35, 50, 100,
    ]);
  });

  it('uses the spec names and groups', () => {
    expect(ACHIEVEMENT_DEFS.map((achievement) => achievement.name)).toEqual([
      'First Win',
      'Rising Tempo',
      'Market Maverick',
      'Hustle Badge',
      'First Milestone',
      'New Horizons',
      'Neon Nights',
      'Into the Pines',
      'Harbor Lights',
      'Global Company',
    ]);
    expect(ACHIEVEMENT_DEFS.map((achievement) => achievement.group)).toEqual([
      'sprint',
      'sprint',
      'sprint',
      'sprint',
      'main',
      'main',
      'main',
      'main',
      'main',
      'main',
    ]);
    for (const achievement of ACHIEVEMENT_DEFS) {
      expect(achievement.description.length).toBeGreaterThan(0);
    }
  });
});

describe('DAILY_TEMPLATE_DEFS', () => {
  it('lists eight templates in spec order', () => {
    expect(DAILY_TEMPLATE_DEFS.map((template) => template.id)).toEqual([
      'taps',
      'buy_levels',
      'watch_ads',
      'offline_haul',
      'earn_coins',
      'boost_time',
      'sprint_rounds',
      'sprint_win',
    ]);
  });

  it('matches the spec categories, difficulties and base RP', () => {
    expect(DAILY_TEMPLATE_DEFS.map((template) => template.category)).toEqual([
      'Actions',
      'Actions',
      'Boost',
      'Coins',
      'Coins',
      'Boost',
      'Sprint',
      'Sprint',
    ]);
    expect(DAILY_TEMPLATE_DEFS.map((template) => template.difficulty)).toEqual([
      'Easy',
      'Easy',
      'Easy',
      'Easy',
      'Medium',
      'Medium',
      'Medium',
      'Hard',
    ]);
    expect(DAILY_TEMPLATE_DEFS.map((template) => template.baseRp)).toEqual([
      5, 5, 5, 5, 8, 8, 8, 12,
    ]);
  });

  it('gives every template a unique label', () => {
    const labels = DAILY_TEMPLATE_DEFS.map((template) => template.label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});

describe('sprint and streak constants', () => {
  it('matches the sprint tables', () => {
    expect(SPRINT_START_BANKROLLS).toEqual([25, 25_000, 200_000_000]);
    expect(SPRINT_BASE_QUOTAS).toEqual([100, 500, 80_000]);
    expect(SPRINT_ROUND_RAMP).toEqual([1, 1.05, 1.1]);
    expect(SPRINT_STAGE_STEP).toBe(0.06);
  });

  it('matches the streak ladder', () => {
    expect(STREAK_REWARDS).toEqual([5, 10, 20, 40, 80, 160, 320]);
  });
});

describe('CONSTANTS', () => {
  it('pins the core gameplay constants', () => {
    expect(CONSTANTS.TAP_LIMIT).toBe(10);
    expect(CONSTANTS.TAP_WINDOW_MS).toBe(1000);
    expect(CONSTANTS.AD_COUNTDOWN_MS).toBe(5000);
    expect(CONSTANTS.STAY_STEP_PCT).toBe(30);
    expect(CONSTANTS.STAY_MAX_STEPS).toBe(3);
    expect(CONSTANTS.MAX_BUY_LEVELS).toBe(1000);
    expect(CONSTANTS.SPRINT_ROUND_MS).toBe(60_000);
    expect(CONSTANTS.SPRINT_ROUNDS).toBe(3);
    expect(CONSTANTS.STAFF_SET_BONUS_RP).toBe(25);
    expect(CONSTANTS.OFFLINE_MIN_ELAPSED_MS).toBe(60_000);
  });

  it('matches the achievement RP table', () => {
    expect(CONSTANTS.ACHIEVEMENT_RP).toEqual({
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
    });
  });

  it('matches the relocation, boost, ads and offline rules', () => {
    expect(CONSTANTS.RELOCATION_TARGET_BASE).toBe(20_000_000_000);
    expect(CONSTANTS.RELOCATION_MAX_BONUS_PCT).toBe(50);
    expect(CONSTANTS.BOOST_CAP_MS).toBe(3 * 60 * 60 * 1000);
    expect(CONSTANTS.BOOST_COOLDOWN_MS).toBe(5 * 60 * 1000);
    expect(CONSTANTS.AD_BOOST_RP).toBe(10);
    expect(CONSTANTS.AD_BOOST_BASE_MS).toBe(15 * 60 * 1000);
    expect(CONSTANTS.AD_BOOST_PERFORMER_MS).toBe(10 * 60 * 1000);
    expect(CONSTANTS.AD_DAILY_CAP_BEFORE_RELOCATION).toBe(8);
    expect(CONSTANTS.AD_DAILY_CAP_AFTER_RELOCATION).toBe(20);
    expect(CONSTANTS.OFFLINE_BASE_CAP_MS).toBe(8 * 60 * 60 * 1000);
    expect(CONSTANTS.OFFLINE_PACKER_CAP_MS).toBe(60 * 60 * 1000);
    expect(CONSTANTS.OFFLINE_INVENTOR_CAP_MS).toBe(2 * 60 * 60 * 1000);
    expect(CONSTANTS.MILESTONE_STEP).toBe(25);
    expect(CONSTANTS.MILESTONE_STEPS).toEqual([10, 25, 25, 25, 25, 25]);
  });
});
