import * as THREE from 'three';
import {
  ARENA_RADIUS,
  ARMOR_SETS,
  COMBAT_STYLES,
  computeWeightProfile,
  getColorway,
  PARRY_ATTACKER_HITSTUN,
  PARRY_GUARD_REFUND,
  PARRY_STAMINA_REFUND,
  SHADOW_STEP_IFRAMES,
  SHADOW_STEP_STAMINA_COST,
} from '../data/gameData';
import {
  ArmorId,
  ArmorSet,
  CombatStyle,
  CombatStyleId,
  DecoId,
  EntryAnimationId,
  InputFrame,
  MoveData,
  WeightProfile,
} from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { AbilitySpawner } from '../combat/AbilitySpawner';
import { FighterRig } from './FighterRig';
import { FighterFSM } from './FighterFSM';

export interface EffectiveStats {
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
  knockbackResist: number;
  staminaRegenMult: number;
}

export interface HitResult {
  parried: boolean;
  blocked: boolean;
  guardBreak: boolean;
  ko: boolean;
}

export interface FighterOptions {
  index: number;
  name: string;
  colorwayId: string;
  styleId: CombatStyleId;
  armorId: ArmorId;
  decoId: DecoId;
  entryId: EntryAnimationId;
  scene: THREE.Scene;
  sound: SoundEngine;
  abilitySpawner: AbilitySpawner;
  onShadowStep?: (fighter: Fighter, from: THREE.Vector3, to: THREE.Vector3) => void;
}

export class Fighter {
  public index: number;
  public name: string;
  public sound: SoundEngine;
  public abilitySpawner: AbilitySpawner;
  public opponent: Fighter | null = null;
  public onShadowStep?: (fighter: Fighter, from: THREE.Vector3, to: THREE.Vector3) => void;

  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public yaw = 0;
  public grounded = true;
  public hurtboxRadius = 0.54;
  public hurtboxHeight = 1.95;

  public hp = 100;
  public guard = 100;
  public stamina = 100;
  public energy = 25;
  public staminaRegenDelayFrames = 0;

  public dashCooldown = 0;
  public dashDir = new THREE.Vector3(0, 0, 1);
  public shadowStepCooldown = 0;
  public shadowStartPos = new THREE.Vector3();
  public shadowTargetPos = new THREE.Vector3();
  public parryWindowFrames = 0;

  public wakeupIFrames = 0;
  public landingRecoveryFrames = 0;
  public blockstunFrames = 0;
  public hitstunFrames = 0;
  public knockdownFrames = 0;

  public currentMove: MoveData | null = null;
  public currentAttackHitLanded = false;
  public currentAttackProjectileFired = false;
  public bufferedNextMove: string | null = null;
  public pendingKnockdown = false;
  public comboTakenCount = 0;

  public combatStyle: CombatStyle;
  public armorSet: ArmorSet;
  public colorwayId: string;
  public decoId: DecoId;
  public entryId: EntryAnimationId;
  public effectiveStats!: EffectiveStats;
  public weightProfile!: WeightProfile;

  public rig: FighterRig;
  public fsm: FighterFSM;

  constructor(opts: FighterOptions) {
    this.index = opts.index;
    this.name = opts.name;
    this.sound = opts.sound;
    this.abilitySpawner = opts.abilitySpawner;
    this.onShadowStep = opts.onShadowStep;

    this.combatStyle = COMBAT_STYLES[opts.styleId] || COMBAT_STYLES.vanguard;
    this.armorSet = ARMOR_SETS[opts.armorId] || ARMOR_SETS.light;
    this.colorwayId = opts.colorwayId;
    this.decoId = opts.decoId;
    this.entryId = opts.entryId;

    const swatch = getColorway(opts.colorwayId);
    this.rig = new FighterRig(
      opts.scene,
      swatch.primaryHex,
      swatch.accentHex,
      this.combatStyle.weaponType,
      this.armorSet.id,
      this.decoId
    );

    this.recalculateLoadoutStats(true);
    this.fsm = new FighterFSM(this);
  }

  recalculateLoadoutStats(refillVitals = false): void {
    const base = this.combatStyle.stats;
    const armor = this.armorSet;
    const wp = computeWeightProfile(this.combatStyle.weaponWeightKg, armor.weightKg);
    this.weightProfile = wp;

    const prevMaxHp = this.effectiveStats?.maxHp || base.maxHp;
    const newMaxHp = Math.max(70, base.maxHp + armor.hpBonus);
    const newMaxGuard = Math.max(60, base.maxGuard + armor.guardBonus);

    this.effectiveStats = {
      maxHp: newMaxHp,
      maxGuard: newMaxGuard,
      maxStamina: base.maxStamina,
      maxEnergy: base.maxEnergy,
      walkForwardSpeed: base.walkForwardSpeed * wp.speedMult,
      walkBackSpeed: base.walkBackSpeed * wp.speedMult,
      strafeSpeed: base.strafeSpeed * wp.speedMult,
      jumpVelocity: base.jumpVelocity * wp.jumpMult,
      gravity: base.gravity,
      dashSpeed: base.dashSpeed * wp.dashSpeedMult,
      dashDurationFrames: base.dashDurationFrames,
      dashIFrames: base.dashIFrames,
      dashCooldownFrames: Math.round(base.dashCooldownFrames * wp.dashCdMult),
      knockbackResist: armor.knockbackResist,
      staminaRegenMult: wp.staminaRegenMult,
    };

    if (refillVitals) {
      this.hp = newMaxHp;
      this.guard = newMaxGuard;
      this.stamina = base.maxStamina;
    } else {
      const hpRatio = THREE.MathUtils.clamp(this.hp / prevMaxHp, 0, 1);
      this.hp = Math.max(1, Math.round(hpRatio * newMaxHp));
      this.guard = Math.min(this.guard, newMaxGuard);
      this.stamina = Math.min(this.stamina, base.maxStamina);
    }
  }

  loadCombatStyle(styleId: CombatStyleId, refill = false): void {
    if (!COMBAT_STYLES[styleId]) return;
    this.combatStyle = COMBAT_STYLES[styleId];
    this.rig.setWeaponStyle(this.combatStyle.weaponType);
    this.recalculateLoadoutStats(refill);
  }

  loadArmorSet(armorId: ArmorId, refill = false): void {
    if (!ARMOR_SETS[armorId]) return;
    this.armorSet = ARMOR_SETS[armorId];
    this.rig.setArmorVisual(this.armorSet.id);
    this.recalculateLoadoutStats(refill);
  }

  loadColorway(colorwayId: string): void {
    this.colorwayId = colorwayId;
    const swatch = getColorway(colorwayId);
    this.rig.setColorway(swatch.primaryHex, swatch.accentHex);
  }

  loadDeco(decoId: DecoId): void {
    this.decoId = decoId;
    this.rig.setDeco(decoId);
  }

  loadEntry(entryId: EntryAnimationId): void {
    this.entryId = entryId;
  }

  consumeStamina(amount: number): void {
    this.stamina = Math.max(0, this.stamina - amount);
    this.staminaRegenDelayFrames = 26;
  }

  resetForRound(spawnPos: THREE.Vector3, facingYaw: number): void {
    this.position.copy(spawnPos);
    this.velocity.set(0, 0, 0);
    this.yaw = facingYaw;
    this.grounded = true;
    this.hp = this.effectiveStats.maxHp;
    this.guard = this.effectiveStats.maxGuard;
    this.stamina = this.effectiveStats.maxStamina;
    this.staminaRegenDelayFrames = 0;
    this.energy = Math.max(25, this.energy * 0.5);
    this.dashCooldown = 0;
    this.shadowStepCooldown = 0;
    this.parryWindowFrames = 0;
    this.wakeupIFrames = 0;
    this.currentMove = null;
    this.currentAttackHitLanded = false;
    this.currentAttackProjectileFired = false;
    this.bufferedNextMove = null;
    this.pendingKnockdown = false;
    this.comboTakenCount = 0;
    this.rig.clearEntryPose();
    this.rig.root.visible = true;
    this.fsm.transition('Idle');
  }

  canDash(): boolean {
    return this.dashCooldown <= 0 && this.grounded && this.stamina >= 12;
  }

  canShadowStep(): boolean {
    return this.shadowStepCooldown <= 0 && this.stamina >= SHADOW_STEP_STAMINA_COST;
  }

  isParryWindowActive(): boolean {
    return this.fsm.currentName === 'Block' && this.parryWindowFrames > 0;
  }

  isInvulnerable(): boolean {
    if (this.wakeupIFrames > 0) return true;
    if (this.fsm.currentName === 'Knockdown') return true;
    if (this.fsm.currentName === 'ShadowStep') {
      const [startI, endI] = SHADOW_STEP_IFRAMES;
      return this.fsm.stateFrame >= startI && this.fsm.stateFrame <= endI;
    }
    if (this.fsm.currentName === 'Dash') {
      const [startI, endI] = this.effectiveStats.dashIFrames;
      return this.fsm.stateFrame >= startI && this.fsm.stateFrame <= endI;
    }
    return false;
  }

  faceOpponent(lerpAlpha = 0.2): void {
    if (!this.opponent) return;
    const dx = this.opponent.position.x - this.position.x;
    const dz = this.opponent.position.z - this.position.z;
    if (dx * dx + dz * dz < 0.0001) return;
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * lerpAlpha;
  }

  computeMoveVector(moveX: number, moveY: number): THREE.Vector3 {
    let fwdX = Math.sin(this.yaw);
    let fwdZ = Math.cos(this.yaw);
    if (this.opponent) {
      const dx = this.opponent.position.x - this.position.x;
      const dz = this.opponent.position.z - this.position.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.01) {
        fwdX = dx / len;
        fwdZ = dz / len;
      }
    }
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const fwdSpeed =
      moveY >= 0
        ? this.effectiveStats.walkForwardSpeed
        : this.effectiveStats.walkBackSpeed;
    const strafeSpeed = this.effectiveStats.strafeSpeed;

    return new THREE.Vector3(
      fwdX * moveY * fwdSpeed + rightX * moveX * strafeSpeed,
      0,
      fwdZ * moveY * fwdSpeed + rightZ * moveX * strafeSpeed
    );
  }

  applyGroundFriction(factor: number): void {
    this.velocity.x *= factor;
    this.velocity.z *= factor;
  }

  spawnAfterimage(): void {
    this.rig.spawnAfterimage(this.position, this.yaw);
  }

  receiveHit(attacker: Fighter, move: MoveData, isProjectile = false): HitResult {
    const knockDir = new THREE.Vector3(
      this.position.x - attacker.position.x,
      0,
      this.position.z - attacker.position.z
    );
    if (knockDir.lengthSq() > 0.0001) {
      knockDir.normalize();
    } else {
      knockDir.set(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    }

    // 1. Timed PARRY check (first ~10 frames of pressing Block)
    if (this.isParryWindowActive()) {
      this.parryWindowFrames = 0;
      this.guard = Math.min(
        this.effectiveStats.maxGuard,
        this.guard + PARRY_GUARD_REFUND
      );
      this.stamina = Math.min(
        this.effectiveStats.maxStamina,
        this.stamina + PARRY_STAMINA_REFUND
      );
      this.energy = Math.min(this.effectiveStats.maxEnergy, this.energy + 14);
      this.rig.triggerParryFlash(0.32);
      this.sound.parry(isProjectile);

      // Melee parry staggers the attacker into vulnerable hitstun
      if (!isProjectile && attacker && attacker.fsm.currentName !== 'KO') {
        attacker.currentMove = null;
        attacker.rig.triggerHitFlash(0.22);
        attacker.velocity.x = -knockDir.x * 5.2;
        attacker.velocity.z = -knockDir.z * 5.2;
        attacker.fsm.transition('Hitstun', { frames: PARRY_ATTACKER_HITSTUN });
      }
      return { parried: true, blocked: false, guardBreak: false, ko: false };
    }

    // 2. Standard Block check
    if (this.fsm.currentName === 'Block' && this.guard > 0) {
      const drainScale = this.combatStyle.guardDrainMult || 1.0;
      this.guard = Math.max(0, this.guard - move.guardDrain * drainScale);
      this.hp = Math.max(1, this.hp - move.chipDamage * drainScale);
      this.energy = Math.min(this.effectiveStats.maxEnergy, this.energy + 5);

      if (this.guard <= 0) {
        this.sound.guardBreak();
        this.rig.triggerHitFlash(0.24);
        this.velocity.x = knockDir.x * (move.knockback.forward * 0.9);
        this.velocity.z = knockDir.z * (move.knockback.forward * 0.9);
        this.fsm.transition('Hitstun', { frames: 36 });
        return { parried: false, blocked: false, guardBreak: true, ko: false };
      }

      this.sound.block();
      this.blockstunFrames = move.blockstun;
      this.velocity.x = knockDir.x * (move.knockback.forward * 0.42);
      this.velocity.z = knockDir.z * (move.knockback.forward * 0.42);
      return { parried: false, blocked: true, guardBreak: false, ko: false };
    }

    // 3. Unblocked Hit (Armor knockback resistance reduces push/launch)
    const kbScale = 1 - (this.effectiveStats.knockbackResist || 0);
    this.hp = Math.max(0, this.hp - move.damage);
    this.energy = Math.min(this.effectiveStats.maxEnergy, this.energy + 7);
    this.comboTakenCount++;
    this.rig.triggerHitFlash(0.14);

    this.velocity.x = knockDir.x * move.knockback.forward * kbScale;
    this.velocity.z = knockDir.z * move.knockback.forward * kbScale;
    if (move.knockback.up > 0) {
      this.velocity.y = move.knockback.up * kbScale;
      this.grounded = false;
    }

    if (this.hp <= 0) {
      this.sound.ko();
      this.velocity.y = Math.max(this.velocity.y, 6.2);
      this.grounded = false;
      this.fsm.transition('KO');
      return { parried: false, blocked: false, guardBreak: false, ko: true };
    }

    this.sound.hit(move.causesKnockdown || move.damage >= 14);
    this.pendingKnockdown = !!move.causesKnockdown;
    this.fsm.transition('Hitstun', { frames: move.hitstun });
    return { parried: false, blocked: false, guardBreak: false, ko: false };
  }

  stepSimulation(input: InputFrame): void {
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.shadowStepCooldown > 0) this.shadowStepCooldown--;
    if (this.wakeupIFrames > 0) this.wakeupIFrames--;
    if (this.staminaRegenDelayFrames > 0) this.staminaRegenDelayFrames--;

    if (this.fsm.currentName !== 'Block' && this.fsm.currentName !== 'Hitstun') {
      this.guard = Math.min(this.effectiveStats.maxGuard, this.guard + 0.16);
    }

    // Smooth stamina regeneration scaled by loadout weight (faster when lighter)
    const stState = this.fsm.currentName;
    if (
      this.staminaRegenDelayFrames <= 0 &&
      stState !== 'Attack' &&
      stState !== 'Dash' &&
      stState !== 'ShadowStep'
    ) {
      const rate = 0.48 * this.effectiveStats.staminaRegenMult;
      this.stamina = Math.min(this.effectiveStats.maxStamina, this.stamina + rate);
    }

    this.energy = Math.min(this.effectiveStats.maxEnergy, this.energy + 0.025);

    this.fsm.update(input);

    // Integrate 3D physics
    if (!this.grounded && this.fsm.currentName !== 'ShadowStep') {
      this.velocity.y -= this.effectiveStats.gravity * (1 / 60);
    }
    if (this.fsm.currentName !== 'ShadowStep') {
      this.position.addScaledVector(this.velocity, 1 / 60);
    }

    // Ground collision
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.grounded = true;
    }

    // Circular 30x30 Arena Boundary clamp
    const maxR = ARENA_RADIUS - this.hurtboxRadius - 0.12;
    const distFromCenter = Math.hypot(this.position.x, this.position.z);
    if (distFromCenter > maxR) {
      const nx = this.position.x / distFromCenter;
      const nz = this.position.z / distFromCenter;
      this.position.x = nx * maxR;
      this.position.z = nz * maxR;
      const outwardVel = this.velocity.x * nx + this.velocity.z * nz;
      if (outwardVel > 0) {
        this.velocity.x -= nx * outwardVel;
        this.velocity.z -= nz * outwardVel;
      }
    }
  }
}
