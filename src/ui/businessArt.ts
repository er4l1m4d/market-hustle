/**
 * Per-tier and per-city sprite name helpers for business cards.
 * Tier badges are shared across cities; building and icon sprite names come
 * from the current city's business ids (`CITY_DEFS[].businessIds`).
 */

export const TIER_BADGES = [
  'badge_stall',
  'badge_shop',
  'badge_cafe',
  'badge_workshop',
  'badge_warehouse',
  'badge_hq',
] as const;

export type BuildingSpriteState = 'locked' | 'idle' | 'flash';

export function buildingSpriteName(businessId: string, state: BuildingSpriteState): string {
  return `${businessId}_${state}`;
}

export function businessIconName(businessId: string): string {
  return `${businessId}_icon`;
}

export function tierBadgeName(tier: number): string {
  return TIER_BADGES[Math.min(Math.max(0, Math.floor(tier)), TIER_BADGES.length - 1)] ?? 'badge_stall';
}
