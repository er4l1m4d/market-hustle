/**
 * Hand-authored pixel finishing pass for the six city districts.
 *
 * The supplied building atlases remain the structural artwork. This layer adds
 * a consistent street-level finish, city-specific material cues and small
 * ambient details without replacing the existing silhouettes or game assets.
 * All geometry is drawn on the 180x320 logical stage with smoothing disabled.
 */
import type { StageContext } from './cityStage';

export type DistrictId =
  | 'brightport'
  | 'amberfield'
  | 'neon_heights'
  | 'pinevale'
  | 'duskhaven'
  | 'frostmere';

export interface DistrictPalette {
  ink: string;
  trim: string;
  light: string;
  ground: string;
  accent: string;
  foliage: string;
  shadow: string;
}

export const DISTRICT_PALETTES: Readonly<Record<DistrictId, DistrictPalette>> = {
  brightport: {
    ink: '#293d50', trim: '#397f91', light: '#f6d88c', ground: '#d8c49c',
    accent: '#e58b54', foliage: '#568c70', shadow: '#426b7d',
  },
  amberfield: {
    ink: '#51402c', trim: '#a66a35', light: '#f9df91', ground: '#c9a96c',
    accent: '#d67d3d', foliage: '#71884a', shadow: '#87613a',
  },
  neon_heights: {
    ink: '#24233f', trim: '#6b58a5', light: '#b9f4ed', ground: '#55506d',
    accent: '#ed79ae', foliage: '#4d9c91', shadow: '#353451',
  },
  pinevale: {
    ink: '#344332', trim: '#718a55', light: '#f4d78c', ground: '#b9a77a',
    accent: '#c87b45', foliage: '#52794b', shadow: '#6b6242',
  },
  duskhaven: {
    ink: '#3d354d', trim: '#8b6684', light: '#ffd58a', ground: '#8d7880',
    accent: '#d28b64', foliage: '#647b69', shadow: '#51495f',
  },
  frostmere: {
    ink: '#35485d', trim: '#83aabd', light: '#fff0c8', ground: '#c5d9dc',
    accent: '#c86f67', foliage: '#6f9995', shadow: '#718c9c',
  },
};

const CITY_BY_FIRST_BUSINESS: Readonly<Record<string, DistrictId>> = {
  street_stand: 'brightport',
  fruit_cart: 'amberfield',
  noodle_cart: 'neon_heights',
  berry_stall: 'pinevale',
  lantern_cart: 'duskhaven',
  cocoa_kiosk: 'frostmere',
};

function pixel(ctx: StageContext, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawRoadFinish(ctx: StageContext, p: DistrictPalette, city: DistrictId, elapsedMs: number, still: boolean): void {
  // A clear curb separates the business plots from the customer lane.
  pixel(ctx, 0, 288, 180, 2, p.ink);
  pixel(ctx, 0, 290, 180, 1, p.light);
  pixel(ctx, 0, 291, 180, 29, p.ground);
  pixel(ctx, 0, 291, 180, 2, p.shadow);

  for (let x = 5; x < 180; x += 18) {
    pixel(ctx, x, 301 + ((x / 18) % 2), 7, 1, p.shadow);
    pixel(ctx, x + 4, 312, 3, 1, p.trim);
  }

  // City-specific paving insets make the districts read differently at a glance.
  if (city === 'brightport') {
    for (let x = 12; x < 180; x += 36) pixel(ctx, x, 296, 12, 1, p.trim);
    for (let x = 28; x < 180; x += 42) pixel(ctx, x, 316, 8, 1, p.light);
  } else if (city === 'amberfield' || city === 'pinevale') {
    for (let x = 8; x < 180; x += 24) {
      pixel(ctx, x, 296, 2, 2, p.foliage);
      pixel(ctx, x + 2, 297, 2, 1, p.accent);
    }
  } else if (city === 'neon_heights') {
    for (let x = 8; x < 180; x += 30) {
      pixel(ctx, x, 296, 8, 1, p.accent);
      pixel(ctx, x + 3, 297, 2, 1, p.light);
    }
  } else if (city === 'duskhaven') {
    for (let x = 10; x < 180; x += 32) pixel(ctx, x, 297, 2, 2, p.light);
  } else {
    for (let x = 6; x < 180; x += 28) {
      pixel(ctx, x, 296, 7, 1, p.light);
      pixel(ctx, x + 2, 297, 3, 1, p.trim);
    }
  }

  // Subtle animated reflections / drifting flecks; deterministic when reduced motion is on.
  if (city === 'brightport' || city === 'duskhaven') {
    const phase = still ? 0 : Math.floor(elapsedMs / 420);
    for (let i = 0; i < 4; i += 1) {
      const x = (17 + i * 43 + phase * (i % 2 === 0 ? 1 : -1) + 180) % 180;
      pixel(ctx, x, 305 + (i % 2) * 7, 2, 1, p.light);
    }
  }
}

function drawStreetMarkers(ctx: StageContext, p: DistrictPalette, city: DistrictId): void {
  // District edge fixtures sit above the rear plots, clear of customer traffic.
  for (const x of [5, 169]) {
    pixel(ctx, x, 136, 5, 9, p.ink);
    pixel(ctx, x + 1, 137, 3, 5, p.trim);
    pixel(ctx, x, 135, 5, 2, p.light);
    pixel(ctx, x - 1, 144, 7, 2, p.shadow);
  }

  if (city === 'brightport' || city === 'duskhaven') {
    for (const x of [25, 151]) {
      pixel(ctx, x, 140, 5, 5, p.shadow);
      pixel(ctx, x + 1, 137, 3, 4, p.foliage);
      pixel(ctx, x + 2, 135, 2, 3, p.light);
    }
  } else if (city === 'amberfield' || city === 'pinevale') {
    for (const x of [25, 151]) {
      pixel(ctx, x, 142, 7, 3, p.shadow);
      pixel(ctx, x + 1, 139, 5, 4, p.foliage);
      pixel(ctx, x + 3, 137, 2, 3, p.light);
    }
  } else {
    for (const x of [25, 151]) {
      pixel(ctx, x, 142, 7, 3, p.ink);
      pixel(ctx, x + 1, 140, 5, 2, p.accent);
      pixel(ctx, x + 2, 137, 3, 3, p.light);
    }
  }
}

function drawDistrictAtmosphere(ctx: StageContext, p: DistrictPalette, city: DistrictId, elapsedMs: number, still: boolean): void {
  const tick = still ? 0 : Math.floor(elapsedMs / 650);
  if (city === 'brightport') {
    // A few distant gulls and a warm harbour glint.
    for (let i = 0; i < 3; i += 1) {
      const x = (18 + i * 61 + tick * (i + 1)) % 176;
      pixel(ctx, x, 92 + (i % 2) * 13, 2, 1, p.ink);
      pixel(ctx, x + 2, 91 + (i % 2) * 13, 3, 1, p.light);
    }
  } else if (city === 'amberfield') {
    for (let i = 0; i < 7; i += 1) {
      const drift = (tick + i * 2) % 5;
      const x = (8 + i * 26 + drift) % 176;
      pixel(ctx, x, 125 + (i % 3) * 4 + (drift % 2), 2, 2, p.foliage);
      pixel(ctx, x + 2, 126 + (i % 3) * 4, 2, 1, p.light);
    }
  } else if (city === 'neon_heights') {
    for (let i = 0; i < 5; i += 1) {
      const x = 12 + i * 37;
      pixel(ctx, x, 116 + (i % 2) * 8, 5, 1, p.accent);
      pixel(ctx, x + 2, 117 + (i % 2) * 8, 1, 2, (tick + i) % 3 === 0 ? p.accent : p.light);
    }
  } else if (city === 'pinevale') {
    for (let i = 0; i < 6; i += 1) {
      const drift = (tick + i) % 4;
      const x = (7 + i * 31 + drift) % 178;
      pixel(ctx, x, 126 + (i % 2) * 5, 3, 2, p.foliage);
      pixel(ctx, x + 1, 124 + (i % 2) * 5, 2, 2, p.light);
    }
  } else if (city === 'duskhaven') {
    for (let i = 0; i < 6; i += 1) {
      const x = 11 + i * 30;
      const glow = (tick + i) % 3 === 0 ? p.accent : p.light;
      pixel(ctx, x, 107 + (i % 2) * 7, 2, 2, glow);
      pixel(ctx, x + 2, 108 + (i % 2) * 7, 2, 1, p.accent);
    }
  } else {
    for (let i = 0; i < 8; i += 1) {
      const x = (5 + i * 25 + tick * (i % 2 === 0 ? 1 : 0)) % 178;
      pixel(ctx, x, 118 + (i % 3) * 5, 2, 2, p.light);
    }
  }
}


/** A compact landmark silhouette gives each city a recognisable skyline cue. */
function drawDistrictLandmark(ctx: StageContext, p: DistrictPalette, city: DistrictId, elapsedMs: number, still: boolean): void {
  const glint = still ? 0 : Math.floor(elapsedMs / 900) % 2;
  if (city === 'brightport') {
    // Harbour lighthouse, with a warm rotating beacon.
    pixel(ctx, 12, 101, 10, 30, p.ink);
    pixel(ctx, 14, 96, 6, 6, p.light);
    pixel(ctx, 13, 94, 8, 2, p.trim);
    pixel(ctx, 14, 108, 6, 2, p.light);
    pixel(ctx, 14, 118, 6, 2, p.trim);
    pixel(ctx, 8, 99, 18, 1, glint ? p.light : p.accent);
  } else if (city === 'amberfield') {
    // Windmill silhouette above the orchard roofline.
    pixel(ctx, 157, 100, 3, 31, p.ink);
    pixel(ctx, 153, 96, 11, 7, p.trim);
    pixel(ctx, 158, 92, 2, 4, p.light);
    pixel(ctx, 146, 98, 12, 2, p.light);
    pixel(ctx, 160, 99, 13, 2, p.light);
    pixel(ctx, 151, 88, 2, 11, p.accent);
    pixel(ctx, 160, 102, 2, 10, p.accent);
  } else if (city === 'neon_heights') {
    // Stacked transit sign with a small animated status light.
    pixel(ctx, 11, 91, 18, 39, p.ink);
    pixel(ctx, 13, 94, 14, 11, p.trim);
    pixel(ctx, 14, 96, 12, 2, p.accent);
    pixel(ctx, 14, 100, 8, 2, p.light);
    pixel(ctx, 14, 109, 12, 2, p.trim);
    pixel(ctx, 14, 115, 12, 2, p.trim);
    pixel(ctx, 22, 97, 2, 2, glint ? p.light : p.accent);
  } else if (city === 'pinevale') {
    // Tall pine and a smaller sapling.
    pixel(ctx, 157, 113, 3, 18, p.ink);
    pixel(ctx, 151, 111, 15, 3, p.foliage);
    pixel(ctx, 153, 105, 11, 5, p.foliage);
    pixel(ctx, 155, 99, 7, 7, p.trim);
    pixel(ctx, 157, 95, 3, 5, p.light);
    pixel(ctx, 169, 119, 2, 12, p.shadow);
    pixel(ctx, 165, 115, 10, 5, p.foliage);
  } else if (city === 'duskhaven') {
    // Lantern arch: a signature warm light against the dusk palette.
    pixel(ctx, 80, 109, 3, 21, p.ink);
    pixel(ctx, 97, 109, 3, 21, p.ink);
    pixel(ctx, 80, 106, 20, 3, p.trim);
    pixel(ctx, 85, 101, 10, 5, p.ink);
    pixel(ctx, 88, 103, 4, 6, p.light);
    pixel(ctx, 89, 104, 2, 4, glint ? p.accent : p.light);
  } else {
    // Frost crystal on a low stone plinth.
    pixel(ctx, 14, 118, 15, 3, p.ink);
    pixel(ctx, 18, 108, 7, 10, p.trim);
    pixel(ctx, 20, 99, 3, 10, p.light);
    pixel(ctx, 16, 106, 11, 3, p.light);
    pixel(ctx, 17, 102, 9, 3, p.trim);
    pixel(ctx, 20, 94, 3, 5, p.light);
  }
}

/** Tiny trade glyphs make storefronts recognisable without adding a text dependency. */
function drawTradeGlyph(ctx: StageContext, id: string, x: number, y: number, p: DistrictPalette): void {
  const ink = p.ink;
  if (/fruit|berry|seed|honey|orchard/.test(id)) {
    pixel(ctx, x + 2, y, 3, 2, p.foliage);
    pixel(ctx, x + 1, y + 2, 5, 3, p.accent);
    pixel(ctx, x + 2, y + 3, 3, 1, p.light);
  } else if (/noodle|soup|cocoa|tea|cider/.test(id)) {
    pixel(ctx, x, y + 2, 7, 2, ink);
    pixel(ctx, x + 1, y + 4, 5, 2, p.accent);
    pixel(ctx, x + 2, y + 1, 3, 1, p.light);
  } else if (/bakery|flour|grain/.test(id)) {
    pixel(ctx, x + 2, y + 1, 3, 5, p.accent);
    pixel(ctx, x + 1, y + 3, 5, 2, p.light);
    pixel(ctx, x + 3, y, 1, 2, p.ink);
  } else if (/workshop|carpentry|timber|warehouse|depot/.test(id)) {
    pixel(ctx, x, y + 1, 7, 2, p.accent);
    pixel(ctx, x + 1, y + 3, 2, 3, p.light);
    pixel(ctx, x + 4, y + 3, 2, 3, p.trim);
  } else if (/gadget|arcade|robot|drone|inventor/.test(id)) {
    pixel(ctx, x + 1, y, 5, 6, ink);
    pixel(ctx, x + 2, y + 1, 3, 3, p.light);
    pixel(ctx, x + 3, y + 2, 1, 1, p.accent);
  } else if (/lantern|curio|glass|ice|frost/.test(id)) {
    pixel(ctx, x + 2, y, 3, 2, p.light);
    pixel(ctx, x + 1, y + 2, 5, 3, p.trim);
    pixel(ctx, x + 2, y + 3, 3, 1, p.accent);
  } else if (/knit|outfit|cloth/.test(id)) {
    pixel(ctx, x + 2, y, 3, 2, p.accent);
    pixel(ctx, x + 1, y + 2, 5, 4, p.trim);
    pixel(ctx, x + 3, y + 3, 1, 2, p.light);
  } else if (/ferry|dock|sled/.test(id)) {
    pixel(ctx, x, y + 3, 7, 2, p.trim);
    pixel(ctx, x + 1, y + 1, 5, 2, p.light);
    pixel(ctx, x + 3, y, 1, 2, p.accent);
  } else {
    pixel(ctx, x + 1, y + 1, 5, 4, p.accent);
    pixel(ctx, x + 2, y + 2, 3, 2, p.light);
  }
}

/** Trade-specific trim layered over a business sprite without changing its atlas. */
export function drawBusinessDetails(
  ctx: StageContext,
  businessId: string,
  tier: number,
  x: number,
  y: number,
  elapsedMs: number,
  still: boolean,
  cityIds: readonly string[],
): void {
  const city = districtForBusinesses(cityIds);
  const p = DISTRICT_PALETTES[city];
  const t = Math.max(0, Math.min(5, tier));
  const sign = businessId.includes('fruit') || businessId.includes('berry')
    ? p.foliage
    : businessId.includes('noodle') || businessId.includes('cocoa') || businessId.includes('tea') || businessId.includes('lantern') || businessId.includes('curio')
      ? p.accent
      : p.trim;

  // Every owned storefront gets a warm signboard and a lit display window.
  pixel(ctx, x + 25, y + 10, 15, 5, p.ink);
  pixel(ctx, x + 26, y + 11, 13, 3, sign);
  drawTradeGlyph(ctx, businessId, x + 30, y + 10, p);
  pixel(ctx, x + 12, y + 31, 7, 9, p.ink);
  pixel(ctx, x + 13, y + 32, 5, 7, p.light);
  pixel(ctx, x + 14, y + 33, 3, 5, p.trim);

  if (t === 0) {
    // Starter businesses feel handmade: awning stripe and counter goods.
    pixel(ctx, x + 8, y + 19, 48, 3, p.ink);
    for (let stripe = 0; stripe < 6; stripe += 1) {
      pixel(ctx, x + 9 + stripe * 8, y + 20, 4, 2, stripe % 2 ? p.light : p.accent);
    }
    pixel(ctx, x + 42, y + 43, 5, 4, p.accent);
    pixel(ctx, x + 49, y + 42, 4, 5, p.light);
  } else if (t === 1) {
    // Storefront: paired windows and a projecting sign.
    pixel(ctx, x + 42, y + 25, 9, 10, p.ink);
    pixel(ctx, x + 43, y + 26, 7, 8, p.light);
    pixel(ctx, x + 45, y + 26, 1, 8, p.trim);
    pixel(ctx, x + 52, y + 14, 5, 2, p.accent);
  } else if (t === 2) {
    // Specialist venue: richer cornice and a trade emblem.
    pixel(ctx, x + 7, y + 8, 50, 2, p.light);
    pixel(ctx, x + 29, y + 17, 7, 7, p.ink);
    pixel(ctx, x + 31, y + 18, 3, 5, p.accent);
    pixel(ctx, x + 32, y + 19, 1, 3, p.light);
  } else if (t === 3) {
    // Workshop: chimney / vent and a lit service hatch.
    pixel(ctx, x + 45, y + 2, 7, 14, p.ink);
    pixel(ctx, x + 46, y + 3, 5, 10, p.trim);
    pixel(ctx, x + 43, y + 1, 11, 2, p.light);
    pixel(ctx, x + 39, y + 40, 12, 8, p.ink);
    pixel(ctx, x + 41, y + 42, 8, 4, p.accent);
  } else if (t === 4) {
    // Large operation: loading bay and warehouse roof vents.
    pixel(ctx, x + 37, y + 36, 17, 13, p.ink);
    pixel(ctx, x + 39, y + 38, 13, 9, p.trim);
    for (let slat = 0; slat < 4; slat += 1) pixel(ctx, x + 40, y + 39 + slat * 2, 11, 1, p.light);
    pixel(ctx, x + 13, y + 4, 7, 5, p.ink);
    pixel(ctx, x + 15, y + 5, 3, 3, p.accent);
  } else {
    // Headquarters: a crown-like roof beacon and formal lit entrance.
    pixel(ctx, x + 27, y + 1, 10, 8, p.ink);
    pixel(ctx, x + 30, y - 3, 4, 5, p.light);
    pixel(ctx, x + 29, y + 2, 6, 4, p.accent);
    pixel(ctx, x + 27, y + 43, 10, 12, p.ink);
    pixel(ctx, x + 29, y + 45, 6, 10, p.light);
    pixel(ctx, x + 31, y + 46, 2, 8, p.trim);
  }

  // A small moving glint makes storefront glass feel alive without affecting the sim.
  if (!still && Math.floor(elapsedMs / 700) % 2 === 0) {
    pixel(ctx, x + 15 + (t % 3) * 2, y + 34, 1, 2, p.light);
  }
}

/** Resolve a city theme from the first business in its six-tier definition. */
export function districtForBusinesses(businessIds: readonly string[]): DistrictId {
  return CITY_BY_FIRST_BUSINESS[businessIds[0] ?? ''] ?? 'brightport';
}

/** Draw the district's finish layers. Call after the atlas background and before the plots. */
export function drawDistrictDetails(
  ctx: StageContext,
  businessIds: readonly string[],
  elapsedMs: number,
  still: boolean,
): void {
  const city = districtForBusinesses(businessIds);
  const palette = DISTRICT_PALETTES[city];
  drawDistrictLandmark(ctx, palette, city, elapsedMs, still);
  drawDistrictAtmosphere(ctx, palette, city, elapsedMs, still);
  drawRoadFinish(ctx, palette, city, elapsedMs, still);
  drawStreetMarkers(ctx, palette, city);
}
