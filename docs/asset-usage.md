# Art pack asset usage

Every sprite in the supplied pixel-art pack is mapped to the UI surface that draws it. The pack has **345 atlas entries** (177 in `common.json` plus 28 in each of the six city atlases) covering **305 unique sprite names** (the `bg_*` backgrounds and `hq_tower_*` sprites are shared across atlases). `src/art/assetUsage.ts` (`ASSET_USAGE`) is the source of this table; `src/art/__tests__/assetUsage.test.ts` fails when a pack sprite is unmapped, and `src/art/__tests__/assetUsageDoc.test.ts` fails when a mapped name is missing from this file.

## Common sprites

| name | surface | how shown |
| --- | --- | --- |
| `badge_cafe` | UpgradesTab business cards | tier 2 badge on every business card in every city |
| `badge_hq` | UpgradesTab business cards | tier 5 badge on every business card in every city |
| `badge_shop` | UpgradesTab business cards | tier 1 badge on every business card in every city |
| `badge_stall` | UpgradesTab business cards | tier 0 badge on every business card in every city |
| `badge_warehouse` | UpgradesTab business cards | tier 4 badge on every business card in every city |
| `badge_workshop` | UpgradesTab business cards | tier 3 badge on every business card in every city |
| `banner_welcome` | CityBackdrop (drawCityDynamic) | welcome banner behind unlock and relocation text |
| `bar_fill_blue` | SpriteBar kind="progress" tone="blue" | fill on the RelocationBar progress meter |
| `bar_fill_ember` | SpriteBar kind="progress" tone="ember" | fill on the Sprint timer bar |
| `bar_fill_green` | SpriteBar kind="progress" tone="green" | fill on Daily goal rows, Sprint quota, Crew progress and season goal rows |
| `bar_frame` | SpriteBar kind="progress" | progress bar frame on RelocationBar (blue), Daily goal rows, Sprint quota, Crew progress, season goal rows (green) and the Sprint timer bar (ember) |
| `boost_hours` | Hud; TapControls | remaining boost hours frame beside the boost indicator; remaining boost duration frame |
| `boost_x2` | Hud; TapControls | active ×2 Boost indicator icon; boost status indicator icon |
| `btn_close` | Modal close button; More hub / BackButton | close icon at the top-right of dismissible dialog frames; New Game card icon and the Back button icon on More sub-screens |
| `button_disabled` | SpriteButton | button 9-slice when disabled |
| `button_glow` | SpriteButton | button 9-slice for primary call-to-action glow buttons |
| `button_normal` | SpriteButton | button 9-slice in the default enabled state |
| `button_pressed` | SpriteButton | button 9-slice while pressed by pointer or Space/Enter |
| `cap_full_pulse` | SpriteBar kind="cap" on SeasonScreen header | pulse frame when the 400-point cap is reached |
| `cap_meter` | SpriteBar kind="cap" on SeasonScreen header | season points meter toward the 400-point cap |
| `chapter_card` | StoryScreen / StoryCard | chapter plate drawn at 2× (256×224) behind the scene and title |
| `chest_closed` | SeasonScreen; More hub | unclaimed reward tier chest; Seasons card icon |
| `chest_open` | SeasonScreen | claimed reward tier chest |
| `city_wipe` | CityBackdrop (drawBackdrop) | relocation wipe overlay across every scene tile |
| `coin` | Hud; UpgradesTab; CityBackdrop | coin counter icon beside the coin balance; coin cost labels on business cards; flying pay particles above the hero building |
| `cust_a_stand` | CityBackdrop customer sim | standing customer sprite (look A) |
| `cust_a_walk` | CityBackdrop customer sim | walking customer sprite (look A) |
| `cust_b_stand` | CityBackdrop customer sim | standing customer sprite (look B) |
| `cust_b_walk` | CityBackdrop customer sim | walking customer sprite (look B) |
| `cust_bubble` | CityBackdrop customer sim (drawCityDynamic) | order bubble behind the item icon |
| `cust_c_stand` | CityBackdrop customer sim | standing customer sprite (look C) |
| `cust_c_walk` | CityBackdrop customer sim | walking customer sprite (look C) |
| `cust_client_stand` | CityBackdrop customer sim | standing client sprite (office-type businesses) |
| `cust_client_walk` | CityBackdrop customer sim | walking client sprite (office-type businesses) |
| `cust_d_stand` | CityBackdrop customer sim | standing customer sprite (look D) |
| `cust_d_walk` | CityBackdrop customer sim | walking customer sprite (look D) |
| `cust_heart` | DailyTab | regulars marker beside the streak label |
| `cust_van` | CityBackdrop customer sim | van sprite (van-type businesses) |
| `flame_1` | DailyTab | streak flame frame for streaks of 1–2 days |
| `flame_2` | DailyTab | streak flame frame for streaks of 3–6 days |
| `flame_3` | DailyTab | streak flame frame for streaks of 7+ days |
| `goal_done` | DailyTab | claimed/complete goal marker on daily goal rows |
| `goal_empty` | DailyTab | open/incomplete goal marker on daily goal rows |
| `icon_crew` | CrewTab | crew icon beside the Crew heading |
| `icon_sleep` | OfflineModal | sleep icon in the while-you-were-away heading |
| `icon_wallet` | Hud; SeasonScreen; More hub | wallet icon beside the Preview RP block; wallet icon on the Past seasons history heading; Preview Tools card icon |
| `icon_watch_ad` | TapControls | icon on the Watch Ad button |
| `item_backpack` | CityBackdrop customer sim (drawCityDynamic) | item_backpack order icon in the customer bubble |
| `item_bag` | CityBackdrop customer sim (drawCityDynamic) | item_bag order icon in the customer bubble |
| `item_berries` | CityBackdrop customer sim (drawCityDynamic) | item_berries order icon in the customer bubble |
| `item_bottle` | CityBackdrop customer sim (drawCityDynamic) | item_bottle order icon in the customer bubble |
| `item_bread` | CityBackdrop customer sim (drawCityDynamic) | item_bread order icon in the customer bubble |
| `item_chair` | CityBackdrop customer sim (drawCityDynamic) | item_chair order icon in the customer bubble |
| `item_chip` | CityBackdrop customer sim (drawCityDynamic) | item_chip order icon in the customer bubble |
| `item_cocoa` | CityBackdrop customer sim (drawCityDynamic) | item_cocoa order icon in the customer bubble |
| `item_crate` | CityBackdrop customer sim (drawCityDynamic) | item_crate order icon in the customer bubble |
| `item_drink` | CityBackdrop customer sim (drawCityDynamic) | item_drink order icon in the customer bubble |
| `item_file` | CityBackdrop customer sim (drawCityDynamic) | item_file order icon in the customer bubble |
| `item_flour` | CityBackdrop customer sim (drawCityDynamic) | item_flour order icon in the customer bubble |
| `item_fruit` | CityBackdrop customer sim (drawCityDynamic) | item_fruit order icon in the customer bubble |
| `item_gamepad` | CityBackdrop customer sim (drawCityDynamic) | item_gamepad order icon in the customer bubble |
| `item_gear` | CityBackdrop customer sim (drawCityDynamic) | item_gear order icon in the customer bubble |
| `item_grain` | CityBackdrop customer sim (drawCityDynamic) | item_grain order icon in the customer bubble |
| `item_handset` | CityBackdrop customer sim (drawCityDynamic) | item_handset order icon in the customer bubble |
| `item_honey` | CityBackdrop customer sim (drawCityDynamic) | item_honey order icon in the customer bubble |
| `item_ice` | CityBackdrop customer sim (drawCityDynamic) | item_ice order icon in the customer bubble |
| `item_key` | CityBackdrop customer sim (drawCityDynamic) | item_key order icon in the customer bubble |
| `item_lantern` | CityBackdrop customer sim (drawCityDynamic) | item_lantern order icon in the customer bubble |
| `item_log` | CityBackdrop customer sim (drawCityDynamic) | item_log order icon in the customer bubble |
| `item_mug` | CityBackdrop customer sim (drawCityDynamic) | item_mug order icon in the customer bubble |
| `item_noodles` | CityBackdrop customer sim (drawCityDynamic) | item_noodles order icon in the customer bubble |
| `item_parcel` | CityBackdrop customer sim (drawCityDynamic) | item_parcel order icon in the customer bubble |
| `item_seeds` | CityBackdrop customer sim (drawCityDynamic) | item_seeds order icon in the customer bubble |
| `item_soup` | CityBackdrop customer sim (drawCityDynamic) | item_soup order icon in the customer bubble |
| `item_teacup` | CityBackdrop customer sim (drawCityDynamic) | item_teacup order icon in the customer bubble |
| `item_yarn` | CityBackdrop customer sim (drawCityDynamic) | item_yarn order icon in the customer bubble |
| `levelup` | UpgradesTab business cards | level-up sprite shown on the purchased card for the event flash window (main mode, not under reduced motion) |
| `modal_9slice` | SpriteModal (Modal.tsx) | 9-slice frame for every dialog (onboarding, relocation, new game, offline, ad, pause, win/lose) |
| `panel_9slice` | SpritePanel | 9-slice card/panel background behind content on every screen |
| `perk_boost` | SpriteStaffCard in CrewTab | boost perk badge composited at card offset (14,22) |
| `perk_cheaper` | SpriteStaffCard in CrewTab | cheaper perk badge composited at card offset (14,22) |
| `perk_coins` | SpriteStaffCard in CrewTab | coins perk badge composited at card offset (14,22) |
| `perk_offline` | SpriteStaffCard in CrewTab | offline perk badge composited at card offset (14,22) |
| `podium` | RankingsScreen | top-three podium backdrop behind the 2nd/1st/3rd columns |
| `rank_1` | RankingsScreen | #1 rank badge on the podium column and standings row |
| `rank_2` | RankingsScreen | #2 rank badge on the podium column and standings row |
| `rank_3` | RankingsScreen | #3 rank badge on the podium column and standings row |
| `rp` | Hud; SeasonScreen; Preview Tools panel; TapControls | Preview RP counter icon; Preview RP reward ledger rows; Preview RP ledger and disclaimer; reward hint icon |
| `season_banner` | SeasonScreen | banner beside the season number and countdown |
| `staff_accountant` | SpriteStaffCard in CrewTab | Accountant portrait composited at card offset (4,3) |
| `staff_baker` | SpriteStaffCard in CrewTab | Baker portrait composited at card offset (4,3) |
| `staff_cashier` | SpriteStaffCard in CrewTab | Cashier portrait composited at card offset (4,3) |
| `staff_cleaner` | SpriteStaffCard in CrewTab | Cleaner portrait composited at card offset (4,3) |
| `staff_driver` | SpriteStaffCard in CrewTab | Driver portrait composited at card offset (4,3) |
| `staff_frame_common` | SpriteStaffCard in CrewTab | common-rarity card frame composited at 24×32 logical |
| `staff_frame_epic` | SpriteStaffCard in CrewTab | epic-rarity card frame composited at 24×32 logical |
| `staff_frame_rare` | SpriteStaffCard in CrewTab | rare-rarity card frame composited at 24×32 logical |
| `staff_grandma` | SpriteStaffCard in CrewTab | Grandma portrait composited at card offset (4,3) |
| `staff_inventor` | SpriteStaffCard in CrewTab | Inventor portrait composited at card offset (4,3) |
| `staff_mascot` | SpriteStaffCard in CrewTab | Mascot portrait composited at card offset (4,3) |
| `staff_mechanic` | SpriteStaffCard in CrewTab | Mechanic portrait composited at card offset (4,3) |
| `staff_packer` | SpriteStaffCard in CrewTab | Packer portrait composited at card offset (4,3) |
| `staff_performer` | SpriteStaffCard in CrewTab | Performer portrait composited at card offset (4,3) |
| `staff_vendor` | SpriteStaffCard in CrewTab | Vendor portrait composited at card offset (4,3) |
| `story_empty_pocket` | StoryScreen / StoryCard; More hub | Empty Pocket chapter scene at 2× at logical (32,13); Story card icon |
| `story_first_branch` | StoryScreen / StoryCard | First Branch chapter scene at 2× at logical (32,13) |
| `story_first_hire` | StoryScreen / StoryCard | First Hire chapter scene at 2× at logical (32,13) |
| `story_first_stall` | StoryScreen / StoryCard | First Stall chapter scene at 2× at logical (32,13) |
| `story_moving_day` | StoryScreen / StoryCard | Moving Day chapter scene at 2× at logical (32,13) |
| `story_skyline` | StoryScreen / StoryCard | Skyline chapter scene at 2× at logical (32,13) |
| `streak_freeze` | DailyTab | streak marker beside the streak count |
| `tab_bg_off` | SpriteTabs | nine-slice background of unselected tabs in the bottom nav and Crew segments |
| `tab_bg_on` | SpriteTabs | nine-slice background of the selected tab in the bottom nav and Crew segments |
| `tab_business` | SpriteTabs | Upgrades tab icon when selected |
| `tab_business_off` | SpriteTabs | Upgrades tab icon when unselected |
| `tab_goals` | SpriteTabs | Daily tab icon when selected; Crew Achievements segment icon when selected |
| `tab_goals_off` | SpriteTabs | Daily tab icon when unselected; Crew Achievements segment icon when unselected |
| `tab_ranks` | SpriteTabs | Sprint tab icon when selected |
| `tab_ranks_off` | SpriteTabs | Sprint tab icon when unselected |
| `tab_staff` | SpriteTabs | Crew tab icon when selected; Crew Staff segment icon when selected |
| `tab_staff_off` | SpriteTabs | Crew tab icon when unselected; Crew Staff segment icon when unselected |
| `tab_wallet` | SpriteTabs | More tab icon when selected |
| `tab_wallet_off` | SpriteTabs | More tab icon when unselected |
| `tap_burst` | CityBackdrop (drawCityDynamic) | tap and pay burst particle frame above the hero building |
| `timer_ring` | SpriteBar kind="timer" in SprintMode | countdown ring frame from remaining round time |
| `toast_9slice` | SpriteToast (ToastViewport) | 9-slice toast frame behind each status message |
| `toast_ok` | SpriteToast (ToastViewport) | success and info toast icon |
| `toast_warn` | SpriteToast (ToastViewport); AppShell storage banner | warning toast icon; warning icon beside the storage-unavailable / corrupt-reset copy |
| `toggle_off` | SpriteToggle (SettingsPanel) | switch position for Sound effects, Music and Reduce motion when off |
| `toggle_on` | SpriteToggle (SettingsPanel); More hub | switch position for Sound effects, Music and Reduce motion when on; Settings card icon |
| `trophy` | RankingsScreen; SprintTab; More hub | trophy on the #1 podium column; best-score card icon; Rankings card icon |
| `truck` | RelocationBar; RelocationModal | moving truck beside the relocation progress meter; moving truck beside the destination city |
| `wait_pips` | SpriteBar kind="pips" in SprintMode | round quota progress pips |

## City backgrounds and buildings

City atlases: `brightport`, `amberfield`, `neon_heights`, `pinevale`, `duskhaven`, `frostmere`.

| name | surface | how shown |
| --- | --- | --- |
| `arcade_cafe_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `arcade_cafe_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `arcade_cafe_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `arcade_cafe_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `bakery_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `bakery_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `bakery_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `bakery_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `berry_stall_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `berry_stall_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `berry_stall_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `berry_stall_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `bg_ground` | CityBackdrop (drawCityBackground) | ground layer tiled across every scene column from the current city atlas |
| `bg_midground` | CityBackdrop (drawCityBackground) | midground layer tiled across every scene column from the current city atlas |
| `bg_sky` | CityBackdrop (drawCityBackground / top-gap fill) | top sky layer tiled across every scene column from the current city atlas |
| `bg_skyline` | CityBackdrop (drawCityBackground) | skyline layer tiled across every scene column from the current city atlas |
| `carpentry_yard_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `carpentry_yard_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `carpentry_yard_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `carpentry_yard_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `cider_house_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `cider_house_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `cider_house_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `cider_house_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `cocoa_kiosk_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `cocoa_kiosk_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `cocoa_kiosk_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `cocoa_kiosk_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `corner_shop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `corner_shop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `corner_shop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `corner_shop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `curio_shop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `curio_shop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `curio_shop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `curio_shop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `drone_hub_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `drone_hub_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `drone_hub_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `drone_hub_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `ferry_dock_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `ferry_dock_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `ferry_dock_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `ferry_dock_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `flour_mill_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `flour_mill_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `flour_mill_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `flour_mill_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `fruit_cart_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `fruit_cart_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `fruit_cart_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `fruit_cart_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `gadget_shop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `gadget_shop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `gadget_shop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `gadget_shop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `glassworks_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `glassworks_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `glassworks_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `glassworks_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `grain_depot_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `grain_depot_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `grain_depot_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `grain_depot_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `honey_house_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `honey_house_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `honey_house_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `honey_house_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `hq_tower_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `hq_tower_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `hq_tower_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `hq_tower_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `ice_works_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `ice_works_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `ice_works_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `ice_works_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `knitwear_shop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `knitwear_shop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `knitwear_shop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `knitwear_shop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `lantern_cart_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `lantern_cart_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `lantern_cart_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `lantern_cart_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `noodle_cart_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `noodle_cart_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `noodle_cart_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `noodle_cart_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `outfitter_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `outfitter_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `outfitter_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `outfitter_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `robot_lab_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `robot_lab_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `robot_lab_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `robot_lab_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `seed_shop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `seed_shop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `seed_shop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `seed_shop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `sled_freight_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `sled_freight_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `sled_freight_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `sled_freight_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `soup_kitchen_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `soup_kitchen_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `soup_kitchen_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `soup_kitchen_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `street_stand_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `street_stand_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `street_stand_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `street_stand_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `tea_house_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `tea_house_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `tea_house_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `tea_house_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `timber_depot_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `timber_depot_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `timber_depot_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `timber_depot_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `warehouse_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `warehouse_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `warehouse_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `warehouse_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |
| `workshop_flash` | UpgradesTab business cards + CityBackdrop hero | full 64×64 flash building sprite on purchase in main mode |
| `workshop_icon` | UpgradesTab business cards | 32×32 city business icon on the card header for the current city atlas |
| `workshop_idle` | UpgradesTab business cards + CityBackdrop hero | full 64×64 idle building sprite on the card and as the owned hero in the backdrop |
| `workshop_locked` | UpgradesTab business cards + CityBackdrop hero | full 64×64 locked building sprite on the card and as the unowned hero in the backdrop |

## Font glyphs

Drawn by `PixelText` / `drawPixelText` from the common atlas.

| name | surface | how shown |
| --- | --- | --- |
| `font_0` | PixelText / drawPixelText | pixel glyph "0" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_1` | PixelText / drawPixelText | pixel glyph "1" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_2` | PixelText / drawPixelText | pixel glyph "2" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_3` | PixelText / drawPixelText | pixel glyph "3" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_4` | PixelText / drawPixelText | pixel glyph "4" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_5` | PixelText / drawPixelText | pixel glyph "5" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_6` | PixelText / drawPixelText | pixel glyph "6" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_7` | PixelText / drawPixelText | pixel glyph "7" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_8` | PixelText / drawPixelText | pixel glyph "8" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_9` | PixelText / drawPixelText | pixel glyph "9" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_A` | PixelText / drawPixelText | pixel glyph "A" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_B` | PixelText / drawPixelText | pixel glyph "B" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_C` | PixelText / drawPixelText | pixel glyph "C" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_D` | PixelText / drawPixelText | pixel glyph "D" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_E` | PixelText / drawPixelText | pixel glyph "E" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_F` | PixelText / drawPixelText | pixel glyph "F" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_G` | PixelText / drawPixelText | pixel glyph "G" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_H` | PixelText / drawPixelText | pixel glyph "H" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_I` | PixelText / drawPixelText | pixel glyph "I" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_J` | PixelText / drawPixelText | pixel glyph "J" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_K` | PixelText / drawPixelText | pixel glyph "K" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_L` | PixelText / drawPixelText | pixel glyph "L" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_M` | PixelText / drawPixelText | pixel glyph "M" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_N` | PixelText / drawPixelText | pixel glyph "N" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_O` | PixelText / drawPixelText | pixel glyph "O" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_P` | PixelText / drawPixelText | pixel glyph "P" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_Q` | PixelText / drawPixelText | pixel glyph "Q" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_R` | PixelText / drawPixelText | pixel glyph "R" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_S` | PixelText / drawPixelText | pixel glyph "S" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_T` | PixelText / drawPixelText | pixel glyph "T" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_U` | PixelText / drawPixelText | pixel glyph "U" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_V` | PixelText / drawPixelText | pixel glyph "V" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_W` | PixelText / drawPixelText | pixel glyph "W" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_X` | PixelText / drawPixelText | pixel glyph "X" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_Y` | PixelText / drawPixelText | pixel glyph "Y" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_Z` | PixelText / drawPixelText | pixel glyph "Z" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_apos` | PixelText / drawPixelText | pixel glyph "apos" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_colon` | PixelText / drawPixelText | pixel glyph "colon" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_comma` | PixelText / drawPixelText | pixel glyph "comma" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_dash` | PixelText / drawPixelText | pixel glyph "dash" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_dot` | PixelText / drawPixelText | pixel glyph "dot" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_excl` | PixelText / drawPixelText | pixel glyph "excl" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_plus` | PixelText / drawPixelText | pixel glyph "plus" used for headings, HUD numbers, tab labels, buttons and short labels |
| `font_question` | PixelText / drawPixelText | pixel glyph "question" used for headings, HUD numbers, tab labels, buttons and short labels |

## Notes

- `bar_fill_ember` is mapped to the Sprint timer bar in the art home table, but the shipped Sprint timer is drawn with the `timer_ring` sprite (`SpriteBar kind="timer"`) and the quota with `wait_pips` (`SpriteBar kind="pips"`). No shipped surface draws `bar_fill_ember` today; it stays mapped so the audit covers the whole pack.
- Audio (the four `public/audio/music/*.ogg` tracks) still needs a **manual listening pass** by a human partner; the E2E suite only checks that each track serves and decodes.

## How to audit

```bash
npx vitest run src/art/__tests__/assetUsage.test.ts    # registry covers all 345 entries / 305 names
npx vitest run src/art/__tests__/assetUsageDoc.test.ts  # this document lists every mapped name
npm run verify                                          # typecheck + lint + unit tests + build
npm run test:e2e                                        # full Playwright suite (axe + screenshots)
npm run verify:backdrop                                 # backdrop pixels vs the city atlas composite
```

E2E screenshots are written to `tests/screenshots/` (git-ignored): `viewport-*.png`, `desktop-upgrades.png`, `desktop-sprint-intro.png`, `reduced-motion.png`, `meta-story-list.png`, `meta-story-chapter.png`, `meta-seasons.png`, `meta-rankings.png` and `backdrop-*.png`.
