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
  // Matching bollards and tiny planted verges frame the street without hiding buildings or visitors.
  for (const x of [5, 169]) {
    pixel(ctx, x, 279, 5, 9, p.ink);
    pixel(ctx, x + 1, 280, 3, 5, p.trim);
    pixel(ctx, x, 278, 5, 2, p.light);
    pixel(ctx, x - 1, 287, 7, 2, p.shadow);
  }

  if (city === 'brightport' || city === 'duskhaven') {
    for (const x of [25, 151]) {
      pixel(ctx, x, 281, 5, 5, p.shadow);
      pixel(ctx, x + 1, 278, 3, 4, p.foliage);
      pixel(ctx, x + 2, 276, 2, 3, p.light);
    }
  } else if (city === 'amberfield' || city === 'pinevale') {
    for (const x of [25, 151]) {
      pixel(ctx, x, 283, 7, 3, p.shadow);
      pixel(ctx, x + 1, 280, 5, 4, p.foliage);
      pixel(ctx, x + 3, 278, 2, 3, p.light);
    }
  } else {
    for (const x of [25, 151]) {
      pixel(ctx, x, 283, 7, 3, p.ink);
      pixel(ctx, x + 1, 281, 5, 2, p.accent);
      pixel(ctx, x + 2, 278, 3, 3, p.light);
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
      const x = 8 + i * 26;
      pixel(ctx, x, 125 + (i % 3) * 4, 2, 2, p.foliage);
      pixel(ctx, x + 2, 126 + (i % 3) * 4, 2, 1, p.light);
    }
  } else if (city === 'neon_heights') {
    for (let i = 0; i < 5; i += 1) {
      const x = 12 + i * 37;
      pixel(ctx, x, 116 + (i % 2) * 8, 5, 1, p.accent);
      pixel(ctx, x + 2, 117 + (i % 2) * 8, 1, 2, p.light);
    }
  } else if (city === 'pinevale') {
    for (let i = 0; i < 6; i += 1) {
      const x = 7 + i * 31;
      pixel(ctx, x, 126 + (i % 2) * 5, 3, 2, p.foliage);
      pixel(ctx, x + 1, 124 + (i % 2) * 5, 2, 2, p.light);
    }
  } else if (city === 'duskhaven') {
    for (let i = 0; i < 6; i += 1) {
      const x = 11 + i * 30;
      pixel(ctx, x, 107 + (i % 2) * 7, 2, 2, p.light);
      pixel(ctx, x + 2, 108 + (i % 2) * 7, 2, 1, p.accent);
    }
  } else {
    for (let i = 0; i < 8; i += 1) {
      const x = (5 + i * 25 + tick * (i % 2 === 0 ? 1 : 0)) % 178;
      pixel(ctx, x, 118 + (i % 3) * 5, 2, 2, p.light);
    }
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
  drawDistrictAtmosphere(ctx, palette, city, elapsedMs, still);
  drawRoadFinish(ctx, palette, city, elapsedMs, still);
  drawStreetMarkers(ctx, palette, city);
}
