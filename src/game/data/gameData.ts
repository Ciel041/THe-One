import {
  ArenaId,
  ArenaPreset,
  ArmorId,
  ArmorSet,
  CameraMode,
  ColorwaySwatch,
  CombatStyle,
  CombatStyleId,
  DecoOption,
  FighterBaseStats,
  WeightProfile,
} from '../types';

export const FIXED_DT = 1 / 60;
export const ARENA_RADIUS = 15.0; // 30x30 unit diameter arena
export const MAX_SPECTATORS = 10;

// Combat tuning constants
export const PARRY_WINDOW_FRAMES = 10; // ~167ms at 60Hz on fresh Block press
export const PARRY_GUARD_REFUND = 26;
export const PARRY_STAMINA_REFUND = 32;
export const PARRY_ATTACKER_HITSTUN = 30;

export const JUMP_STAMINA_COST = 12;
export const DASH_STAMINA_COST = 18;
export const SHADOW_STEP_STAMINA_COST = 28;
export const SHADOW_STEP_DURATION_FRAMES = 14;
export const SHADOW_STEP_COOLDOWN_FRAMES = 72; // 1.2s
export const SHADOW_STEP_IFRAMES: [number, number] = [0, 12];

export const CAMERA_MODES: CameraMode[] = [
  '3RD_PERSON_P1',
  'SPLIT_3RD_PERSON',
  '3RD_PERSON_P2',
  'DYNAMIC_ARENA',
  'SPECTATOR_ORBIT',
];

export const CAMERA_MODE_LABELS: Record<CameraMode, string> = {
  '3RD_PERSON_P1': '3rd Person (P1 Over-Shoulder)',
  SPLIT_3RD_PERSON: 'Split-Screen 3rd Person (1v1)',
  '3RD_PERSON_P2': '3rd Person (P2 Over-Shoulder)',
  DYNAMIC_ARENA: 'Shared Dynamic Arena Cam',
  SPECTATOR_ORBIT: 'Spectator Broadcast Orbit',
};

export const CAMERA_MODE_SHORT: Record<CameraMode, string> = {
  '3RD_PERSON_P1': '3rd P1',
  SPLIT_3RD_PERSON: 'Split 3rd',
  '3RD_PERSON_P2': '3rd P2',
  DYNAMIC_ARENA: 'Arena Cam',
  SPECTATOR_ORBIT: 'Orbit',
};

export const ARMOR_SETS: Record<ArmorId, ArmorSet> = {
  light: {
    id: 'light',
    displayName: 'Scout Light',
    shortName: 'Light',
    weightKg: 5,
    hpBonus: 0,
    guardBonus: 0,
    knockbackResist: 0.0,
  },
  medium: {
    id: 'medium',
    displayName: 'Knight Medium',
    shortName: 'Medium',
    weightKg: 13,
    hpBonus: 14,
    guardBonus: 12,
    knockbackResist: 0.14,
  },
  heavy: {
    id: 'heavy',
    displayName: 'Juggernaut Heavy',
    shortName: 'Heavy',
    weightKg: 24,
    hpBonus: 32,
    guardBonus: 26,
    knockbackResist: 0.3,
  },
};

export const ARMOR_ORDER: ArmorId[] = ['light', 'medium', 'heavy'];

export function computeWeightProfile(weaponKg: number, armorKg: number): WeightProfile {
  const totalKg = weaponKg + armorKg;
  const heaviness = Math.min(1, Math.max(0, (totalKg - 9) / 27));

  const speedMult = Number((1.08 - heaviness * 0.34).toFixed(3));
  const dashSpeedMult = Number((1.07 - heaviness * 0.28).toFixed(3));
  const jumpMult = Number((1.04 - heaviness * 0.18).toFixed(3));
  const dashCdMult = Number((0.88 + heaviness * 0.42).toFixed(3));
  const staminaRegenMult = Number((1.22 - heaviness * 0.38).toFixed(3));

  let tier: 'LIGHT' | 'MEDIUM' | 'HEAVY' = 'LIGHT';
  let barColor = '#34d399';
  if (totalKg >= 27) {
    tier = 'HEAVY';
    barColor = '#f87171';
  } else if (totalKg >= 17) {
    tier = 'MEDIUM';
    barColor = '#fbbf24';
  }

  return {
    weaponKg,
    armorKg,
    totalKg,
    heaviness,
    tier,
    barColor,
    speedMult,
    dashSpeedMult,
    jumpMult,
    dashCdMult,
    staminaRegenMult,
  };
}

export const COLORWAY_SWATCHES: ColorwaySwatch[] = [
  { id: 'sovereign_sky', name: 'Sovereign Sky', primaryHex: 0x0ea5e9, accentHex: 0x7dd3fc, swatchCss: '#0ea5e9' },
  { id: 'crimson_reign', name: 'Crimson Reign', primaryHex: 0xe11d48, accentHex: 0xfda4af, swatchCss: '#e11d48' },
  { id: 'gilded_ivory', name: 'Gilded Ivory', primaryHex: 0xd97706, accentHex: 0xfde68a, swatchCss: '#d97706' },
  { id: 'eclipse_violet', name: 'Eclipse Violet', primaryHex: 0x7c3aed, accentHex: 0xd8b4fe, swatchCss: '#7c3aed' },
  { id: 'verdant_ward', name: 'Verdant Ward', primaryHex: 0x059669, accentHex: 0x6ee7b7, swatchCss: '#059669' },
  { id: 'obsidian_gold', name: 'Obsidian Gold', primaryHex: 0x334155, accentHex: 0xfbbf24, swatchCss: '#475569' },
];

export function getColorway(id: string): ColorwaySwatch {
  return COLORWAY_SWATCHES.find((c) => c.id === id) || COLORWAY_SWATCHES[0];
}

export const DECO_OPTIONS: DecoOption[] = [
  { id: 'none', name: 'None', desc: 'Clean unencumbered silhouette' },
  { id: 'cloak', name: 'War Cloak', desc: 'Layered flowing mantle reacting to motion' },
  { id: 'halo', name: 'Sovereign Halo', desc: 'Rotating gilded crown floating behind the helm' },
  { id: 'seraph_fins', name: 'Seraph Fins', desc: 'Twin swept energy blades mounted on the back' },
  { id: 'warlord_horns', name: 'Warlord Horns', desc: 'Curved obsidian horns crowning the visor' },
];

export const ARENA_PRESETS: Record<ArenaId, ArenaPreset> = {
  aether_ring: {
    id: 'aether_ring',
    name: 'Aether Ring',
    swatch: '#38bdf8',
    desc: 'Tactical conduit ring with floating halo arches and crisp spacing lines.',
    skyHex: 0x070d1b,
    fogHex: 0x070d1b,
    floorHex: 0x0f172a,
    gridMain: 0x38bdf8,
    gridSub: 0x1e293b,
    rimHex: 0x38bdf8,
    ambientHex: 0x7c93b5,
    dirHex: 0xe0f2fe,
    accentHex: 0x0ea5e9,
    theme: 'aether',
  },
  sunforge_colosseum: {
    id: 'sunforge_colosseum',
    name: 'Sunforge Colosseum',
    swatch: '#f59e0b',
    desc: 'Sunlit sandstone dueling court ringed by carved pillars and warm braziers.',
    skyHex: 0x1e140c,
    fogHex: 0x24170d,
    floorHex: 0x3b2a1a,
    gridMain: 0xf59e0b,
    gridSub: 0x5c4028,
    rimHex: 0xfbbf24,
    ambientHex: 0xc49c74,
    dirHex: 0xffedd5,
    accentHex: 0xd97706,
    theme: 'colosseum',
  },
  frostspire_peak: {
    id: 'frostspire_peak',
    name: 'Frostspire Peak',
    swatch: '#67e8f9',
    desc: 'High-altitude glacial citadel surrounded by crystalline ice spires.',
    skyHex: 0x081a28,
    fogHex: 0x0a2233,
    floorHex: 0x153147,
    gridMain: 0x67e8f9,
    gridSub: 0x234c69,
    rimHex: 0xa5f3fc,
    ambientHex: 0x89d6f8,
    dirHex: 0xe0f2fe,
    accentHex: 0x22d3ee,
    theme: 'frost',
  },
  obsidian_caldera: {
    id: 'obsidian_caldera',
    name: 'Obsidian Caldera',
    swatch: '#f97316',
    desc: 'Volcanic basalt ring suspended above glowing magma vents and shards.',
    skyHex: 0x160908,
    fogHex: 0x1b0b09,
    floorHex: 0x1f191a,
    gridMain: 0xf97316,
    gridSub: 0x3f231e,
    rimHex: 0xfb923c,
    ambientHex: 0xb06c55,
    dirHex: 0xfed7aa,
    accentHex: 0xea580c,
    theme: 'caldera',
  },
};

export const ARENA_ORDER: ArenaId[] = [
  'aether_ring',
  'sunforge_colosseum',
  'frostspire_peak',
  'obsidian_caldera',
];

const BASE_FIGHTER_STATS: FighterBaseStats = {
  maxHp: 100,
  maxGuard: 100,
  maxStamina: 100,
  maxEnergy: 100,
  walkForwardSpeed: 7.4,
  walkBackSpeed: 5.8,
  strafeSpeed: 6.5,
  jumpVelocity: 11.4,
  gravity: 30.0,
  dashSpeed: 18.0,
  dashDurationFrames: 12,
  dashIFrames: [1, 8],
  dashCooldownFrames: 36,
};

export const COMBAT_STYLES: Record<CombatStyleId, CombatStyle> = {
  vanguard: {
    id: 'vanguard',
    displayName: 'Vanguard (Greatsword)',
    shortName: 'Vanguard',
    weaponType: 'blade',
    weaponWeightKg: 10,
    guardDrainMult: 1.0,
    stats: { ...BASE_FIGHTER_STATS, maxHp: 104 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'slash_r', startup: 7, active: 5, recovery: 12,
        damage: 9, chipDamage: 2, guardDrain: 11, staminaCost: 9, hitstun: 16, blockstun: 9, hitstop: 4, energyGain: 7,
        lungeSpeed: 4.2, hitboxOffset: { x: 0.15, y: 1.15, z: 1.45 }, hitboxRadius: 0.92,
        knockback: { forward: 4.5, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [10, 20],
      },
      light_2: {
        id: 'light_2', anim: 'slash_l', startup: 8, active: 5, recovery: 13,
        damage: 10, chipDamage: 2, guardDrain: 12, staminaCost: 10, hitstun: 17, blockstun: 10, hitstop: 5, energyGain: 8,
        lungeSpeed: 4.6, hitboxOffset: { x: -0.15, y: 1.15, z: 1.55 }, hitboxRadius: 0.96,
        knockback: { forward: 5.2, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [11, 22],
      },
      light_3: {
        id: 'light_3', anim: 'spin_finisher', startup: 10, active: 6, recovery: 18,
        damage: 14, chipDamage: 3, guardDrain: 16, staminaCost: 14, hitstun: 22, blockstun: 12, hitstop: 7, energyGain: 10,
        lungeSpeed: 5.4, hitboxOffset: { x: 0, y: 1.15, z: 1.65 }, hitboxRadius: 1.05,
        knockback: { forward: 9.8, up: 3.6 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'heavy_cleave', startup: 16, active: 7, recovery: 24,
        damage: 21, chipDamage: 5, guardDrain: 28, staminaCost: 22, hitstun: 28, blockstun: 16, hitstop: 10, energyGain: 14,
        lungeSpeed: 6.4, hitboxOffset: { x: 0, y: 1.1, z: 1.8 }, hitboxRadius: 1.15,
        knockback: { forward: 14.5, up: 6.8 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },

  brawler: {
    id: 'brawler',
    displayName: 'Brawler (Gauntlets)',
    shortName: 'Brawler',
    weaponType: 'gauntlets',
    weaponWeightKg: 4,
    guardDrainMult: 1.05,
    stats: { ...BASE_FIGHTER_STATS, walkForwardSpeed: 7.9, strafeSpeed: 7.0, dashSpeed: 19.2 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'jab_r', startup: 5, active: 4, recovery: 9,
        damage: 7, chipDamage: 1, guardDrain: 9, staminaCost: 7, hitstun: 14, blockstun: 8, hitstop: 3, energyGain: 6,
        lungeSpeed: 4.5, hitboxOffset: { x: 0.15, y: 1.2, z: 1.1 }, hitboxRadius: 0.78,
        knockback: { forward: 3.8, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [7, 16],
      },
      light_2: {
        id: 'light_2', anim: 'jab_l', startup: 5, active: 4, recovery: 10,
        damage: 8, chipDamage: 2, guardDrain: 10, staminaCost: 8, hitstun: 15, blockstun: 9, hitstop: 4, energyGain: 7,
        lungeSpeed: 5.0, hitboxOffset: { x: -0.15, y: 1.2, z: 1.18 }, hitboxRadius: 0.82,
        knockback: { forward: 4.4, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [8, 17],
      },
      light_3: {
        id: 'light_3', anim: 'uppercut', startup: 8, active: 5, recovery: 16,
        damage: 13, chipDamage: 3, guardDrain: 15, staminaCost: 12, hitstun: 22, blockstun: 11, hitstop: 7, energyGain: 10,
        lungeSpeed: 5.8, hitboxOffset: { x: 0, y: 1.25, z: 1.25 }, hitboxRadius: 0.9,
        knockback: { forward: 8.5, up: 5.4 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'haymaker', startup: 13, active: 6, recovery: 21,
        damage: 19, chipDamage: 4, guardDrain: 26, staminaCost: 19, hitstun: 26, blockstun: 15, hitstop: 9, energyGain: 13,
        lungeSpeed: 7.4, hitboxOffset: { x: 0, y: 1.15, z: 1.35 }, hitboxRadius: 0.98,
        knockback: { forward: 15.2, up: 6.2 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },

  archer: {
    id: 'archer',
    displayName: 'Archer (War Bow)',
    shortName: 'Archer',
    weaponType: 'bow',
    weaponWeightKg: 5,
    guardDrainMult: 1.15,
    stats: { ...BASE_FIGHTER_STATS, maxHp: 94, walkBackSpeed: 6.6, strafeSpeed: 7.1 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'bow_shot', startup: 9, active: 4, recovery: 13,
        damage: 8, chipDamage: 2, guardDrain: 9, staminaCost: 8, hitstun: 14, blockstun: 8, hitstop: 3, energyGain: 6,
        lungeSpeed: -1.8, hitboxOffset: { x: 0, y: 1.25, z: 1.1 }, hitboxRadius: 0.35,
        projectile: { speed: 30, radius: 0.36, ttl: 1.3, gravity: 1.2 },
        knockback: { forward: 4.2, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [12, 22],
      },
      light_2: {
        id: 'light_2', anim: 'bow_shot', startup: 8, active: 4, recovery: 13,
        damage: 9, chipDamage: 2, guardDrain: 10, staminaCost: 9, hitstun: 15, blockstun: 8, hitstop: 4, energyGain: 7,
        lungeSpeed: -1.5, hitboxOffset: { x: 0, y: 1.25, z: 1.1 }, hitboxRadius: 0.35,
        projectile: { speed: 33, radius: 0.38, ttl: 1.3, gravity: 1.0 },
        knockback: { forward: 4.8, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [11, 21],
      },
      light_3: {
        id: 'light_3', anim: 'bow_power', startup: 12, active: 4, recovery: 18,
        damage: 13, chipDamage: 3, guardDrain: 15, staminaCost: 13, hitstun: 20, blockstun: 11, hitstop: 6, energyGain: 10,
        lungeSpeed: -4.2, hitboxOffset: { x: 0, y: 1.28, z: 1.1 }, hitboxRadius: 0.42,
        projectile: { speed: 37, radius: 0.44, ttl: 1.35, gravity: 0.6 },
        knockback: { forward: 9.2, up: 2.5 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'bow_power', startup: 18, active: 5, recovery: 22,
        damage: 19, chipDamage: 4, guardDrain: 24, staminaCost: 20, hitstun: 26, blockstun: 14, hitstop: 8, energyGain: 13,
        lungeSpeed: -5.2, hitboxOffset: { x: 0, y: 1.28, z: 1.15 }, hitboxRadius: 0.5,
        projectile: { speed: 42, radius: 0.52, ttl: 1.4, gravity: 0.35 },
        knockback: { forward: 14.0, up: 5.5 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },

  sword_shield: {
    id: 'sword_shield',
    displayName: 'Sword & Shield',
    shortName: 'Sword+Shield',
    weaponType: 'sword_shield',
    weaponWeightKg: 9,
    guardDrainMult: 0.62,
    stats: { ...BASE_FIGHTER_STATS, maxHp: 106, maxGuard: 120 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'slash_r', startup: 6, active: 5, recovery: 11,
        damage: 8, chipDamage: 2, guardDrain: 11, staminaCost: 9, hitstun: 15, blockstun: 9, hitstop: 4, energyGain: 7,
        lungeSpeed: 4.4, hitboxOffset: { x: 0.15, y: 1.15, z: 1.35 }, hitboxRadius: 0.88,
        knockback: { forward: 4.2, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [9, 19],
      },
      light_2: {
        id: 'light_2', anim: 'shield_bash', startup: 7, active: 5, recovery: 12,
        damage: 9, chipDamage: 2, guardDrain: 16, staminaCost: 11, hitstun: 18, blockstun: 11, hitstop: 5, energyGain: 8,
        lungeSpeed: 5.2, hitboxOffset: { x: -0.1, y: 1.15, z: 1.25 }, hitboxRadius: 0.92,
        knockback: { forward: 5.8, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [10, 20],
      },
      light_3: {
        id: 'light_3', anim: 'slash_l', startup: 9, active: 5, recovery: 16,
        damage: 13, chipDamage: 3, guardDrain: 15, staminaCost: 13, hitstun: 20, blockstun: 11, hitstop: 6, energyGain: 10,
        lungeSpeed: 5.6, hitboxOffset: { x: 0, y: 1.15, z: 1.48 }, hitboxRadius: 0.96,
        knockback: { forward: 9.0, up: 3.0 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'shield_bash', startup: 14, active: 7, recovery: 21,
        damage: 18, chipDamage: 5, guardDrain: 34, staminaCost: 21, hitstun: 28, blockstun: 17, hitstop: 10, energyGain: 14,
        lungeSpeed: 7.2, hitboxOffset: { x: 0, y: 1.1, z: 1.45 }, hitboxRadius: 1.08,
        knockback: { forward: 15.0, up: 5.8 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },

  dual_swords: {
    id: 'dual_swords',
    displayName: 'Dual Swords',
    shortName: 'Dual Swords',
    weaponType: 'dual_swords',
    weaponWeightKg: 6,
    guardDrainMult: 1.1,
    stats: { ...BASE_FIGHTER_STATS, walkForwardSpeed: 7.8, strafeSpeed: 7.0, dashSpeed: 19.0 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'slash_r', startup: 5, active: 4, recovery: 9,
        damage: 7, chipDamage: 2, guardDrain: 9, staminaCost: 8, hitstun: 15, blockstun: 8, hitstop: 3, energyGain: 7,
        lungeSpeed: 5.0, hitboxOffset: { x: 0.15, y: 1.15, z: 1.32 }, hitboxRadius: 0.86,
        knockback: { forward: 3.6, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [7, 16],
      },
      light_2: {
        id: 'light_2', anim: 'slash_l', startup: 5, active: 4, recovery: 10,
        damage: 8, chipDamage: 2, guardDrain: 10, staminaCost: 8, hitstun: 16, blockstun: 8, hitstop: 4, energyGain: 8,
        lungeSpeed: 5.4, hitboxOffset: { x: -0.15, y: 1.15, z: 1.38 }, hitboxRadius: 0.9,
        knockback: { forward: 4.2, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [8, 17],
      },
      light_3: {
        id: 'light_3', anim: 'dual_cross', startup: 7, active: 5, recovery: 15,
        damage: 13, chipDamage: 3, guardDrain: 15, staminaCost: 13, hitstun: 21, blockstun: 11, hitstop: 6, energyGain: 10,
        lungeSpeed: 6.2, hitboxOffset: { x: 0, y: 1.15, z: 1.48 }, hitboxRadius: 1.0,
        knockback: { forward: 9.2, up: 3.4 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'dual_cross', startup: 12, active: 6, recovery: 20,
        damage: 18, chipDamage: 4, guardDrain: 24, staminaCost: 20, hitstun: 25, blockstun: 14, hitstop: 8, energyGain: 13,
        lungeSpeed: 7.8, hitboxOffset: { x: 0, y: 1.15, z: 1.55 }, hitboxRadius: 1.05,
        knockback: { forward: 13.8, up: 6.0 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },

  spear: {
    id: 'spear',
    displayName: 'Spear (Polearm)',
    shortName: 'Spear',
    weaponType: 'spear',
    weaponWeightKg: 12,
    guardDrainMult: 0.95,
    stats: { ...BASE_FIGHTER_STATS, maxHp: 102 },
    moves: {
      light_1: {
        id: 'light_1', anim: 'spear_thrust', startup: 8, active: 5, recovery: 12,
        damage: 9, chipDamage: 2, guardDrain: 11, staminaCost: 10, hitstun: 16, blockstun: 9, hitstop: 4, energyGain: 7,
        lungeSpeed: 4.8, hitboxOffset: { x: 0, y: 1.15, z: 2.05 }, hitboxRadius: 0.85,
        knockback: { forward: 5.4, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_2', cancelWindow: [11, 21],
      },
      light_2: {
        id: 'light_2', anim: 'spear_thrust', startup: 8, active: 5, recovery: 13,
        damage: 10, chipDamage: 2, guardDrain: 12, staminaCost: 11, hitstun: 17, blockstun: 10, hitstop: 5, energyGain: 8,
        lungeSpeed: 5.2, hitboxOffset: { x: 0, y: 1.2, z: 2.2 }, hitboxRadius: 0.88,
        knockback: { forward: 6.2, up: 0 }, causesKnockdown: false,
        nextCombo: 'light_3', cancelWindow: [12, 22],
      },
      light_3: {
        id: 'light_3', anim: 'spin_finisher', startup: 11, active: 6, recovery: 18,
        damage: 14, chipDamage: 3, guardDrain: 17, staminaCost: 15, hitstun: 22, blockstun: 12, hitstop: 7, energyGain: 10,
        lungeSpeed: 5.8, hitboxOffset: { x: 0, y: 1.15, z: 2.05 }, hitboxRadius: 1.15,
        knockback: { forward: 10.6, up: 3.4 }, causesKnockdown: false,
        nextCombo: null, cancelWindow: null,
      },
      heavy: {
        id: 'heavy', anim: 'spear_impale', startup: 16, active: 7, recovery: 24,
        damage: 21, chipDamage: 5, guardDrain: 27, staminaCost: 23, hitstun: 28, blockstun: 15, hitstop: 10, energyGain: 14,
        lungeSpeed: 7.5, hitboxOffset: { x: 0, y: 1.15, z: 2.35 }, hitboxRadius: 1.05,
        knockback: { forward: 15.6, up: 6.4 }, causesKnockdown: true,
        nextCombo: null, cancelWindow: null,
      },
    },
  },
};

export const STYLE_ORDER: CombatStyleId[] = [
  'vanguard',
  'brawler',
  'archer',
  'sword_shield',
  'dual_swords',
  'spear',
];

export function generateRoomCode(): string {
  return 'ONE-' + String(Math.floor(1000 + Math.random() * 9000));
}
