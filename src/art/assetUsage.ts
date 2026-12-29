/**
 * Exhaustive usage registry for every sprite in the supplied art pack.
 *
 * The pack has 345 sprite entries: 177 in `common.json` and 28 in each of the
 * six city atlases. Mappings are keyed by sprite name (the same name is shared
 * across atlases for `bg_*` and `hq_tower_*`), giving 305 distinct names.
 * `assetUsage.test.ts` fails when a pack sprite is unmapped or a key names a
 * sprite that does not exist.
 */

export const CITY_ATLAS_KEYS = [
  'brightport',
  'amberfield',
  'neon_heights',
  'pinevale',
  'duskhaven',
  'frostmere',
] as const;

export type CityAtlasKey = (typeof CITY_ATLAS_KEYS)[number];

export interface AssetMapping {
  surface: string;
  how: string;
}

function map(surface: string, how: string): AssetMapping {
  return { surface, how };
}

const GENERATED_UI: Record<string, readonly AssetMapping[]> = {
  gen_coin: [map('Generated icon atlas', '32x32 generated currency icon; v1 review required')],
  gen_rp_badge: [map('Generated icon atlas', '32x32 generated reward-point badge; v1 review required')],
  gen_wallet: [map('Generated icon atlas', '32x32 generated wallet icon; v1 review required')],
  gen_player_portrait: [map('Generated icon atlas', '32x32 generated player portrait; v1 review required')],
  gen_shopfront: [map('Generated icon atlas', '32x32 generated shopfront icon; v1 review required')],
  gen_checklist: [map('Generated icon atlas', '32x32 generated checklist icon; v1 review required')],
  gen_trophy: [map('Generated icon atlas', '32x32 generated trophy icon; v1 review required')],
  gen_achievement_badge: [map('Generated icon atlas', '32x32 generated achievement badge; v1 review required')],
  gen_energy: [map('Generated icon atlas', '32x32 generated energy icon; v1 review required')],
  gen_boost_x2: [map('Generated icon atlas', '32x32 generated boost icon; v1 review required')],
  gen_watch_ad: [map('Generated icon atlas', '32x32 generated watch-ad icon; v1 review required')],
  gen_sleep: [map('Generated icon atlas', '32x32 generated sleep icon; v1 review required')],
  gen_regular_customer: [map('Generated icon atlas', '32x32 generated regular-customer icon; v1 review required')],
  gen_chest_closed: [map('Generated icon atlas', '32x32 generated closed chest; v1 review required')],
  gen_chest_open: [map('Generated icon atlas', '32x32 generated open chest; v1 review required')],
  gen_settings: [map('Generated icon atlas', '32x32 generated settings icon; v1 review required')],
  gen_close: [map('Generated icon atlas', '32x32 generated close icon; v1 review required')],
  gen_back: [map('Generated icon atlas', '32x32 generated back icon; v1 review required')],
  gen_home: [map('Generated icon atlas', '32x32 generated home icon; v1 review required')],
  gen_upgrade: [map('Generated icon atlas', '32x32 generated upgrade icon; v1 review required')],
  gen_level_up: [map('Generated icon atlas', '32x32 generated level-up icon; v1 review required')],
  gen_warning: [map('Generated icon atlas', '32x32 generated warning icon; v1 review required')],
  gen_success: [map('Generated icon atlas', '32x32 generated success icon; v1 review required')],
  gen_locked: [map('Generated icon atlas', '32x32 generated locked icon; v1 review required')],
  gen_delivery_van: [map('Generated icon atlas', '32x32 generated delivery van; v1 review required')],
};

const COMMON_UI: Record<string, readonly AssetMapping[]> = {
  panel_9slice: [map('SpritePanel', '9-slice card/panel background behind content on every screen')],
  modal_9slice: [
    map(
      'SpriteModal (Modal.tsx)',
      '9-slice frame for every dialog (onboarding, relocation, new game, offline, ad, pause, win/lose)',
    ),
  ],
  toast_9slice: [map('SpriteToast (ToastViewport)', '9-slice toast frame behind each status message')],
  toast_ok: [map('SpriteToast (ToastViewport)', 'success and info toast icon')],
  toast_warn: [
    map('SpriteToast (ToastViewport)', 'warning toast icon'),
    map('AppShell storage banner', 'warning icon beside the storage-unavailable / corrupt-reset copy'),
  ],
  button_normal: [map('SpriteButton', 'button 9-slice in the default enabled state')],
  button_pressed: [map('SpriteButton', 'button 9-slice while pressed by pointer or Space/Enter')],
  button_disabled: [map('SpriteButton', 'button 9-slice when disabled')],
  button_glow: [map('SpriteButton', 'button 9-slice for primary call-to-action glow buttons')],
  btn_close: [
    map('Modal close button', 'close icon at the top-right of dismissible dialog frames'),
    map('More hub / BackButton', 'New Game card icon and the Back button icon on More sub-screens'),
  ],
  tab_bg_on: [map('SpriteTabs', 'nine-slice background of the selected tab in the bottom nav and Crew segments')],
  tab_bg_off: [map('SpriteTabs', 'nine-slice background of unselected tabs in the bottom nav and Crew segments')],
  tab_business: [map('SpriteTabs', 'Upgrades tab icon when selected')],
  tab_business_off: [map('SpriteTabs', 'Upgrades tab icon when unselected')],
  tab_goals: [
    map('SpriteTabs', 'Daily tab icon when selected'),
    map('SpriteTabs', 'Crew Achievements segment icon when selected'),
  ],
  tab_goals_off: [
    map('SpriteTabs', 'Daily tab icon when unselected'),
    map('SpriteTabs', 'Crew Achievements segment icon when unselected'),
  ],
  tab_ranks: [map('SpriteTabs', 'Sprint tab icon when selected')],
  tab_ranks_off: [map('SpriteTabs', 'Sprint tab icon when unselected')],
  tab_staff: [
    map('SpriteTabs', 'Crew tab icon when selected'),
    map('SpriteTabs', 'Crew Staff segment icon when selected'),
  ],
  tab_staff_off: [
    map('SpriteTabs', 'Crew tab icon when unselected'),
    map('SpriteTabs', 'Crew Staff segment icon when unselected'),
  ],
  tab_wallet: [map('SpriteTabs', 'More tab icon when selected')],
  tab_wallet_off: [map('SpriteTabs', 'More tab icon when unselected')],
  toggle_on: [
    map('SpriteToggle (SettingsPanel)', 'switch position for Sound effects, Music and Reduce motion when on'),
    map('More hub', 'Settings card icon'),
  ],
  toggle_off: [map('SpriteToggle (SettingsPanel)', 'switch position for Sound effects, Music and Reduce motion when off')],
  bar_frame: [
    map(
      'SpriteBar kind="progress"',
      'progress bar frame on RelocationBar (blue), Daily goal rows, Sprint quota, Crew progress, season goal rows (green) and the Sprint timer bar (ember)',
    ),
  ],
  bar_fill_green: [
    map(
      'SpriteBar kind="progress" tone="green"',
      'fill on Daily goal rows, Sprint quota, Crew progress and season goal rows',
    ),
  ],
  bar_fill_blue: [map('SpriteBar kind="progress" tone="blue"', 'fill on the RelocationBar progress meter')],
  bar_fill_ember: [map('SpriteBar kind="progress" tone="ember"', 'fill on the Sprint timer bar')],
  cap_meter: [map('SpriteBar kind="cap" on SeasonScreen header', 'season points meter toward the 400-point cap')],
  cap_full_pulse: [map('SpriteBar kind="cap" on SeasonScreen header', 'pulse frame when the 400-point cap is reached')],
  timer_ring: [map('SpriteBar kind="timer" in SprintMode', 'countdown ring frame from remaining round time')],
  wait_pips: [map('SpriteBar kind="pips" in SprintMode', 'round quota progress pips')],
  coin: [
    map('Hud', 'coin counter icon beside the coin balance'),
    map('UpgradesTab', 'coin cost labels on business cards'),
    map('CityBackdrop', 'flying pay particles above the hero building'),
  ],
  rp: [
    map('Hud', 'Preview RP counter icon'),
    map('SeasonScreen', 'Preview RP reward ledger rows'),
    map('Preview Tools panel', 'Preview RP ledger and disclaimer'),
    map('TapControls', 'reward hint icon'),
  ],
  icon_wallet: [
    map('Hud', 'wallet icon beside the Preview RP block'),
    map('SeasonScreen', 'wallet icon on the Past seasons history heading'),
    map('More hub', 'Preview Tools card icon'),
  ],
  icon_crew: [map('CrewTab', 'crew icon beside the Crew heading')],
  icon_watch_ad: [map('TapControls', 'icon on the Watch Ad button')],
  boost_x2: [
    map('Hud', 'active ×2 Boost indicator icon'),
    map('TapControls', 'boost status indicator icon'),
  ],
  boost_hours: [
    map('Hud', 'remaining boost hours frame beside the boost indicator'),
    map('TapControls', 'remaining boost duration frame'),
  ],
  icon_sleep: [map('OfflineModal', 'sleep icon in the while-you-were-away heading')],
  goal_done: [map('DailyTab', 'claimed/complete goal marker on daily goal rows')],
  goal_empty: [map('DailyTab', 'open/incomplete goal marker on daily goal rows')],
  flame_1: [map('DailyTab', 'streak flame frame for streaks of 1–2 days')],
  flame_2: [map('DailyTab', 'streak flame frame for streaks of 3–6 days')],
  flame_3: [map('DailyTab', 'streak flame frame for streaks of 7+ days')],
  streak_freeze: [map('DailyTab', 'streak marker beside the streak count')],
  cust_heart: [map('DailyTab', 'regulars marker beside the streak label')],
  chest_closed: [
    map('SeasonScreen', 'unclaimed reward tier chest'),
    map('More hub', 'Seasons card icon'),
  ],
  chest_open: [map('SeasonScreen', 'claimed reward tier chest')],
  trophy: [
    map('RankingsScreen', 'trophy on the #1 podium column'),
    map('SprintTab', 'best-score card icon'),
    map('More hub', 'Rankings card icon'),
  ],
  podium: [map('RankingsScreen', 'top-three podium backdrop behind the 2nd/1st/3rd columns')],
  rank_1: [map('RankingsScreen', '#1 rank badge on the podium column and standings row')],
  rank_2: [map('RankingsScreen', '#2 rank badge on the podium column and standings row')],
  rank_3: [map('RankingsScreen', '#3 rank badge on the podium column and standings row')],
  season_banner: [map('SeasonScreen', 'banner beside the season number and countdown')],
  chapter_card: [
    map('StoryScreen / StoryCard', 'chapter plate drawn at 2× (256×224) behind the scene and title'),
  ],
  story_empty_pocket: [
    map('StoryScreen / StoryCard', 'Empty Pocket chapter scene at 2× at logical (32,13)'),
    map('More hub', 'Story card icon'),
  ],
  story_first_stall: [map('StoryScreen / StoryCard', 'First Stall chapter scene at 2× at logical (32,13)')],
  story_first_hire: [map('StoryScreen / StoryCard', 'First Hire chapter scene at 2× at logical (32,13)')],
  story_moving_day: [map('StoryScreen / StoryCard', 'Moving Day chapter scene at 2× at logical (32,13)')],
  story_first_branch: [map('StoryScreen / StoryCard', 'First Branch chapter scene at 2× at logical (32,13)')],
  story_skyline: [map('StoryScreen / StoryCard', 'Skyline chapter scene at 2× at logical (32,13)')],
  staff_frame_common: [map('SpriteStaffCard in CrewTab', 'common-rarity card frame composited at 24×32 logical')],
  staff_frame_rare: [map('SpriteStaffCard in CrewTab', 'rare-rarity card frame composited at 24×32 logical')],
  staff_frame_epic: [map('SpriteStaffCard in CrewTab', 'epic-rarity card frame composited at 24×32 logical')],
  staff_cashier: [map('SpriteStaffCard in CrewTab', 'Cashier portrait composited at card offset (4,3)')],
  staff_vendor: [map('SpriteStaffCard in CrewTab', 'Vendor portrait composited at card offset (4,3)')],
  staff_baker: [map('SpriteStaffCard in CrewTab', 'Baker portrait composited at card offset (4,3)')],
  staff_cleaner: [map('SpriteStaffCard in CrewTab', 'Cleaner portrait composited at card offset (4,3)')],
  staff_packer: [map('SpriteStaffCard in CrewTab', 'Packer portrait composited at card offset (4,3)')],
  staff_driver: [map('SpriteStaffCard in CrewTab', 'Driver portrait composited at card offset (4,3)')],
  staff_mechanic: [map('SpriteStaffCard in CrewTab', 'Mechanic portrait composited at card offset (4,3)')],
  staff_accountant: [map('SpriteStaffCard in CrewTab', 'Accountant portrait composited at card offset (4,3)')],
  staff_performer: [map('SpriteStaffCard in CrewTab', 'Performer portrait composited at card offset (4,3)')],
  staff_mascot: [map('SpriteStaffCard in CrewTab', 'Mascot portrait composited at card offset (4,3)')],
  staff_inventor: [map('SpriteStaffCard in CrewTab', 'Inventor portrait composited at card offset (4,3)')],
  staff_grandma: [map('SpriteStaffCard in CrewTab', 'Grandma portrait composited at card offset (4,3)')],
  perk_boost: [map('SpriteStaffCard in CrewTab', 'boost perk badge composited at card offset (14,22)')],
  perk_cheaper: [map('SpriteStaffCard in CrewTab', 'cheaper perk badge composited at card offset (14,22)')],
  perk_coins: [map('SpriteStaffCard in CrewTab', 'coins perk badge composited at card offset (14,22)')],
  perk_offline: [map('SpriteStaffCard in CrewTab', 'offline perk badge composited at card offset (14,22)')],
  badge_stall: [map('UpgradesTab business cards', 'tier 0 badge on every business card in every city')],
  badge_shop: [map('UpgradesTab business cards', 'tier 1 badge on every business card in every city')],
  badge_cafe: [map('UpgradesTab business cards', 'tier 2 badge on every business card in every city')],
  badge_workshop: [map('UpgradesTab business cards', 'tier 3 badge on every business card in every city')],
  badge_warehouse: [map('UpgradesTab business cards', 'tier 4 badge on every business card in every city')],
  badge_hq: [map('UpgradesTab business cards', 'tier 5 badge on every business card in every city')],
  truck: [
    map('RelocationBar', 'moving truck beside the relocation progress meter'),
    map('RelocationModal', 'moving truck beside the destination city'),
  ],
  levelup: [
    map(
      'UpgradesTab business cards',
      'level-up sprite shown on the purchased card for the event flash window (main mode, not under reduced motion)',
    ),
  ],
  banner_welcome: [map('CityBackdrop (drawCityDynamic)', 'welcome banner behind unlock and relocation text')],
  city_wipe: [map('CityBackdrop (drawBackdrop)', 'relocation wipe overlay across every scene tile')],
  tap_burst: [map('CityBackdrop (drawCityDynamic)', 'tap and pay burst particle frame above the hero building')],
  cust_a_walk: [map('CityBackdrop customer sim', 'walking customer sprite (look A)')],
  cust_a_stand: [map('CityBackdrop customer sim', 'standing customer sprite (look A)')],
  cust_b_walk: [map('CityBackdrop customer sim', 'walking customer sprite (look B)')],
  cust_b_stand: [map('CityBackdrop customer sim', 'standing customer sprite (look B)')],
  cust_c_walk: [map('CityBackdrop customer sim', 'walking customer sprite (look C)')],
  cust_c_stand: [map('CityBackdrop customer sim', 'standing customer sprite (look C)')],
  cust_d_walk: [map('CityBackdrop customer sim', 'walking customer sprite (look D)')],
  cust_d_stand: [map('CityBackdrop customer sim', 'standing customer sprite (look D)')],
  cust_client_walk: [map('CityBackdrop customer sim', 'walking client sprite (office-type businesses)')],
  cust_client_stand: [map('CityBackdrop customer sim', 'standing client sprite (office-type businesses)')],
  cust_van: [map('CityBackdrop customer sim', 'van sprite (van-type businesses)')],
  cust_bubble: [map('CityBackdrop customer sim (drawCityDynamic)', 'order bubble behind the item icon')],
};

const ITEM_IDS = [
  'backpack',
  'bag',
  'berries',
  'bottle',
  'bread',
  'chair',
  'chip',
  'cocoa',
  'crate',
  'drink',
  'file',
  'flour',
  'fruit',
  'gamepad',
  'gear',
  'grain',
  'handset',
  'honey',
  'ice',
  'key',
  'lantern',
  'log',
  'mug',
  'noodles',
  'parcel',
  'seeds',
  'soup',
  'teacup',
  'yarn',
] as const;

const ITEM_MAPPINGS: Record<string, readonly AssetMapping[]> = Object.fromEntries(
  ITEM_IDS.map((item) => [
    `item_${item}`,
    [map('CityBackdrop customer sim (drawCityDynamic)', `item_${item} order icon in the customer bubble`)],
  ]),
);

const CITY_BACKGROUNDS: Record<string, readonly AssetMapping[]> = {
  bg_sky: [
    map('CityBackdrop (drawCityBackground / top-gap fill)', 'top sky layer tiled across every scene column from the current city atlas'),
  ],
  bg_skyline: [map('CityBackdrop (drawCityBackground)', 'skyline layer tiled across every scene column from the current city atlas')],
  bg_midground: [map('CityBackdrop (drawCityBackground)', 'midground layer tiled across every scene column from the current city atlas')],
  bg_ground: [map('CityBackdrop (drawCityBackground)', 'ground layer tiled across every scene column from the current city atlas')],
};

const BUSINESS_IDS = [
  'street_stand',
  'corner_shop',
  'bakery',
  'workshop',
  'warehouse',
  'hq_tower',
  'fruit_cart',
  'seed_shop',
  'cider_house',
  'grain_depot',
  'flour_mill',
  'noodle_cart',
  'gadget_shop',
  'arcade_cafe',
  'robot_lab',
  'drone_hub',
  'berry_stall',
  'outfitter',
  'honey_house',
  'carpentry_yard',
  'timber_depot',
  'lantern_cart',
  'tea_house',
  'curio_shop',
  'glassworks',
  'ferry_dock',
  'soup_kitchen',
  'knitwear_shop',
  'cocoa_kiosk',
  'ice_works',
  'sled_freight',
] as const;

const BUSINESS_MAPPINGS: Record<string, readonly AssetMapping[]> = Object.fromEntries(
  BUSINESS_IDS.flatMap((id) => [
    [
      `${id}_locked`,
      [
        map(
          'UpgradesTab business cards + CityBackdrop hero',
          'full 64×64 locked building sprite on the card and as the unowned hero in the backdrop',
        ),
      ],
    ],
    [
      `${id}_idle`,
      [
        map(
          'UpgradesTab business cards + CityBackdrop hero',
          'full 64×64 idle building sprite on the card and as the owned hero in the backdrop',
        ),
      ],
    ],
    [
      `${id}_flash`,
      [
        map(
          'UpgradesTab business cards + CityBackdrop hero',
          'full 64×64 flash building sprite on purchase in main mode',
        ),
      ],
    ],
    [
      `${id}_icon`,
      [
        map(
          'UpgradesTab business cards',
          '32×32 city business icon on the card header for the current city atlas',
        ),
      ],
    ],
  ]),
);

const FONT_GLYPHS = [
  ...'0123456789'.split(''),
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  'apos',
  'colon',
  'comma',
  'dash',
  'dot',
  'excl',
  'plus',
  'question',
] as const;

const FONT_MAPPINGS: Record<string, readonly AssetMapping[]> = Object.fromEntries(
  FONT_GLYPHS.map((glyph) => [
    `font_${glyph}`,
    [
      map(
        'PixelText / drawPixelText',
        `pixel glyph "${glyph}" used for headings, HUD numbers, tab labels, buttons and short labels`,
      ),
    ],
  ]),
);

export const ASSET_USAGE: Readonly<Record<string, readonly AssetMapping[]>> = {
  ...COMMON_UI,
  ...GENERATED_UI,
  ...ITEM_MAPPINGS,
  ...CITY_BACKGROUNDS,
  ...BUSINESS_MAPPINGS,
  ...FONT_MAPPINGS,
};

/** Mappings for `spriteName`, or an empty list when the sprite is unknown. */
export function usageFor(spriteName: string): readonly AssetMapping[] {
  return Object.hasOwn(ASSET_USAGE, spriteName) ? (ASSET_USAGE[spriteName] ?? []) : [];
}
