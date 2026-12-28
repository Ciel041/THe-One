export type ArmorId = 'light' | 'medium' | 'heavy';

export type ArenaId =
  | 'aether_ring'
  | 'sunforge_colosseum'
  | 'frostspire_peak'
  | 'obsidian_caldera';

export type WeaponType =
  | 'blade'
  | 'gauntlets'
  | 'bow'
  | 'sword_shield'
  | 'dual_swords'
  | 'spear';

export type CombatStyleId =
  | 'vanguard'
  | 'brawler'
  | 'archer'
  | 'sword_shield'
  | 'dual_swords'
  | 'spear';

export type DecoId =
  | 'none'
  | 'cloak'
  | 'halo'
  | 'seraph_fins'
  | 'warlord_horns';

export type EntryAnimationId =
  | 'skyfall_drop'
  | 'shadow_warp'
  | 'challenger_salute';

export type CameraMode =
  | '3RD_PERSON_P1'
  | 'SPLIT_3RD_PERSON'
  | '3RD_PERSON_P2'
  | 'DYNAMIC_ARENA'
  | 'SPECTATOR_ORBIT';

export type MenuPage =
  | 'title'
  | 'hub'
  | 'host_settings'
  | 'character'
  | 'lobby'
  | 'join';

export type LocalRole = 'HOST' | 'CHALLENGER' | 'SPECTATOR';

export interface ArmorSet {
  id: ArmorId;
  displayName: string;
  shortName: string;
  weightKg: number;
  hpBonus: number;
  guardBonus: number;
  knockbackResist: number;
}

export interface WeightProfile {
  weaponKg: number;
  armorKg: number;
  totalKg: number;
  heaviness: number;
  tier: 'LIGHT' | 'MEDIUM' | 'HEAVY';
  barColor: string;
  speedMult: number;
  dashSpeedMult: number;
  jumpMult: number;
  dashCdMult: number;
  staminaRegenMult: number;
}

export interface ArenaPreset {
  id: ArenaId;
  name: string;
  swatch: string;
  desc: string;
  skyHex: number;
  fogHex: number;
  floorHex: number;
  gridMain: number;
  gridSub: number;
  rimHex: number;
  ambientHex: number;
  dirHex: number;
  accentHex: number;
  theme: 'aether' | 'colosseum' | 'frost' | 'caldera';
}

export interface ColorwaySwatch {
  id: string;
  name: string;
  primaryHex: number;
  accentHex: number;
  swatchCss: string;
}

export interface DecoOption {
  id: DecoId;
  name: string;
  desc: string;
}

export interface ProjectileSpec {
  speed: number;
  radius: number;
  ttl: number;
  gravity: number;
}

export interface MoveData {
  id: string;
  anim: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  guardDrain: number;
  staminaCost: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  energyGain: number;
  lungeSpeed: number;
  hitboxOffset: { x: number; y: number; z: number };
  hitboxRadius: number;
  projectile?: ProjectileSpec;
  knockback: { forward: number; up: number };
  causesKnockdown: boolean;
  nextCombo: string | null;
  cancelWindow: [number, number] | null;
}

export interface FighterBaseStats {
  maxHp: number;
  maxGuard: number;
  maxStamina: number;
  maxEnergy: number;
  walkForwardSpeed: number;
  walkBackSpeed: number;
  strafeSpeed: number;
  jumpVelocity: number;
  gravity: number;
  dashSpeed: number;
  dashDurationFrames: number;
  dashIFrames: [number, number];
  dashCooldownFrames: number;
}

export interface CombatStyle {
  id: CombatStyleId;
  displayName: string;
  shortName: string;
  weaponType: WeaponType;
  weaponWeightKg: number;
  guardDrainMult: number;
  stats: FighterBaseStats;
  moves: Record<string, MoveData>;
}

export interface InputFrame {
  moveX: number;
  moveY: number;
  jumpPressed: boolean;
  lightPressed: boolean;
  heavyPressed: boolean;
  dashPressed: boolean;
  shadowStepPressed: boolean;
  blockHeld: boolean;
  blockJustPressed: boolean;
  magicPressed: boolean;
}

export interface PlayerStats {
  matchesPlayed: number;
  matchesWon: number;
  roundKOs: number;
  deaths: number;
  perfectParries: number;
  shadowStepsUsed: number;
  currentStreak: number;
  bestStreak: number;
}

export interface RoomState {
  code: string;
  hostName: string;
  challengerName: string;
  challengerJoined: boolean;
  spectators: string[];
  arenaId: ArenaId;
  cameraMode: CameraMode;
  p2Ctrl: 'bot' | 'local';
  roundsToWin: number;
  roundDuration: number;
  p1Style: CombatStyleId;
  p1Armor: ArmorId;
  p1Colorway: string;
  p1Deco: DecoId;
  p1Entry: EntryAnimationId;
  p2Style: CombatStyleId;
  p2Armor: ArmorId;
  p2Colorway: string;
  p2Deco: DecoId;
  p2Entry: EntryAnimationId;
}

export interface FighterHudSnapshot {
  name: string;
  styleName: string;
  weightKg: number;
  weightTier: 'LIGHT' | 'MEDIUM' | 'HEAVY';
  hp: number;
  maxHp: number;
  guard: number;
  maxGuard: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  dashCooldown: number;
  shadowStepCooldown: number;
  parryActive: boolean;
  comboCount: number;
  fsmState: string;
  fsmFrame: number;
  moveId: string | null;
  primaryCss: string;
  accentCss: string;
}

export interface CalloutEvent {
  id: number;
  text: string;
  color: 'gold' | 'violet' | 'cyan' | 'rose' | 'amber';
  playerIndex: number;
}

export interface EngineSnapshot {
  menuOpen: boolean;
  menuPage: MenuPage;
  localRole: LocalRole;
  room: RoomState;
  p1: FighterHudSnapshot;
  p2: FighterHudSnapshot;
  roundNumber: number;
  roundsToWin: number;
  roundWins: [number, number];
  roundTimeRemaining: number;
  phase: 'Menu' | 'Intro' | 'Fight' | 'RoundEnd' | 'MatchEnd';
  banner: {
    visible: boolean;
    title: string;
    sub: string;
    showRematch: boolean;
  };
  debugVisible: boolean;
  soundEnabled: boolean;
  splitScreen: boolean;
  p2BotEnabled: boolean;
  preferredCam: CameraMode;
  previewingEntry: boolean;
  stats: PlayerStats;
  toast: { text: string; warn: boolean } | null;
  callouts: CalloutEvent[];
  webglError: string | null;
}
