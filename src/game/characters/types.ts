/** Shared, save-independent contracts for non-player character content. */
export type CharacterRole = 'customer' | 'employee' | 'business_owner' | 'special';
export type CharacterAction = 'idle' | 'walk' | 'work' | 'celebrate';
export type CharacterRarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export interface CharacterAppearance {
  readonly skin: string;
  readonly hair: string;
  readonly hairColor: string;
  readonly outfit: string;
  readonly accent: string;
  readonly accessory: string | null;
}

export interface CharacterDefinition {
  readonly id: string;
  readonly name: string;
  readonly role: CharacterRole;
  readonly rarity: CharacterRarity;
  readonly appearance: CharacterAppearance;
  readonly personality: string;
  readonly actions: readonly CharacterAction[];
}

export interface CharacterMotionFrame {
  readonly bodyY: number;
  readonly armAngle: number;
  readonly legOffset: number;
  readonly sparkle: boolean;
}

export interface CharacterAnimation {
  readonly durationMs: number;
  readonly frames: readonly CharacterMotionFrame[];
}
