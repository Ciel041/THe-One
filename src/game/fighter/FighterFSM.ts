import * as THREE from 'three';
import {
  ARENA_RADIUS,
  DASH_STAMINA_COST,
  JUMP_STAMINA_COST,
  PARRY_WINDOW_FRAMES,
  SHADOW_STEP_COOLDOWN_FRAMES,
  SHADOW_STEP_DURATION_FRAMES,
  SHADOW_STEP_STAMINA_COST,
} from '../data/gameData';
import { InputFrame } from '../types';
import type { Fighter } from './Fighter';

interface StateHandlers {
  enter?: (f: Fighter, payload?: Record<string, unknown>) => void;
  update?: (f: Fighter, input: InputFrame) => void;
  exit?: (f: Fighter) => void;
}

export class FighterFSM {
  private fighter: Fighter;
  public currentName = 'Idle';
  public stateFrame = 0;
  private states: Record<string, StateHandlers>;

  constructor(fighter: Fighter) {
    this.fighter = fighter;

    this.states = {
      Idle: {
        enter: (f) => {
          f.velocity.x *= 0.25;
          f.velocity.z *= 0.25;
        },
        update: (f, input) => {
          f.applyGroundFriction(0.75);
          f.faceOpponent(0.22);

          if (input.blockHeld && f.guard > 4) {
            return this.transition('Block', { freshParry: input.blockJustPressed });
          }
          if (input.shadowStepPressed && f.canShadowStep()) {
            return this.transition('ShadowStep', { input });
          }
          if (input.dashPressed && f.canDash()) {
            return this.transition('Dash', { input });
          }
          if (input.heavyPressed) return this.transition('Attack', { moveId: 'heavy' });
          if (input.lightPressed) return this.transition('Attack', { moveId: 'light_1' });
          if (input.jumpPressed && f.grounded && f.stamina >= 6) {
            return this.transition('Jump', { input });
          }
          if (Math.hypot(input.moveX, input.moveY) > 0.12) return this.transition('Move');
        },
      },

      Move: {
        update: (f, input) => {
          f.faceOpponent(0.2);

          if (input.blockHeld && f.guard > 4) {
            return this.transition('Block', { freshParry: input.blockJustPressed });
          }
          if (input.shadowStepPressed && f.canShadowStep()) {
            return this.transition('ShadowStep', { input });
          }
          if (input.dashPressed && f.canDash()) {
            return this.transition('Dash', { input });
          }
          if (input.heavyPressed) return this.transition('Attack', { moveId: 'heavy' });
          if (input.lightPressed) return this.transition('Attack', { moveId: 'light_1' });
          if (input.jumpPressed && f.grounded && f.stamina >= 6) {
            return this.transition('Jump', { input });
          }

          if (Math.hypot(input.moveX, input.moveY) <= 0.12) {
            return this.transition('Idle');
          }

          const wishVel = f.computeMoveVector(input.moveX, input.moveY);
          f.velocity.x = THREE.MathUtils.lerp(f.velocity.x, wishVel.x, 0.32);
          f.velocity.z = THREE.MathUtils.lerp(f.velocity.z, wishVel.z, 0.32);
        },
      },

      Jump: {
        enter: (f, payload) => {
          f.consumeStamina(JUMP_STAMINA_COST);
          f.grounded = false;
          f.velocity.y = f.effectiveStats.jumpVelocity;
          const input = payload?.input as InputFrame | undefined;
          if (input) {
            const wish = f.computeMoveVector(input.moveX, input.moveY);
            f.velocity.x = wish.x * 0.92;
            f.velocity.z = wish.z * 0.92;
          }
          f.landingRecoveryFrames = 0;
          f.sound.jump();
        },
        update: (f, input) => {
          f.faceOpponent(0.14);
          if (!f.grounded) {
            if (Math.hypot(input.moveX, input.moveY) > 0.1) {
              const airWish = f.computeMoveVector(input.moveX, input.moveY);
              f.velocity.x = THREE.MathUtils.lerp(f.velocity.x, airWish.x * 0.85, 0.05);
              f.velocity.z = THREE.MathUtils.lerp(f.velocity.z, airWish.z * 0.85, 0.05);
            }
          } else {
            f.applyGroundFriction(0.65);
            f.landingRecoveryFrames++;
            if (f.landingRecoveryFrames >= 5) {
              return this.transition(
                Math.hypot(input.moveX, input.moveY) > 0.12 ? 'Move' : 'Idle'
              );
            }
          }
        },
      },

      Dash: {
        enter: (f, payload) => {
          f.consumeStamina(DASH_STAMINA_COST);
          f.dashCooldown = f.effectiveStats.dashCooldownFrames;
          const input = payload?.input as InputFrame | undefined;
          const dir = new THREE.Vector3();
          if (input && Math.hypot(input.moveX, input.moveY) > 0.12) {
            dir.copy(f.computeMoveVector(input.moveX, input.moveY)).normalize();
          } else {
            dir.set(Math.sin(f.yaw), 0, Math.cos(f.yaw));
          }
          f.dashDir.copy(dir);
          f.velocity.x = dir.x * f.effectiveStats.dashSpeed;
          f.velocity.z = dir.z * f.effectiveStats.dashSpeed;
          f.sound.dash();
        },
        update: (f, input) => {
          f.faceOpponent(0.16);
          const dur = f.effectiveStats.dashDurationFrames;
          const progress = this.stateFrame / dur;
          const speedScale = 1.0 - progress * 0.55;
          f.velocity.x = f.dashDir.x * f.effectiveStats.dashSpeed * speedScale;
          f.velocity.z = f.dashDir.z * f.effectiveStats.dashSpeed * speedScale;

          if (this.stateFrame % 3 === 0) {
            f.spawnAfterimage();
          }

          if (this.stateFrame >= Math.floor(dur * 0.65)) {
            if (input.shadowStepPressed && f.canShadowStep()) {
              return this.transition('ShadowStep', { input });
            }
            if (input.lightPressed) return this.transition('Attack', { moveId: 'light_1' });
            if (input.heavyPressed) return this.transition('Attack', { moveId: 'heavy' });
          }

          if (this.stateFrame >= dur) {
            return this.transition(
              Math.hypot(input.moveX, input.moveY) > 0.12 ? 'Move' : 'Idle'
            );
          }
        },
      },

      ShadowStep: {
        enter: (f, payload) => {
          f.consumeStamina(SHADOW_STEP_STAMINA_COST);
          f.shadowStepCooldown = SHADOW_STEP_COOLDOWN_FRAMES;
          f.shadowStartPos.copy(f.position);
          f.velocity.set(0, 0, 0);

          const input = payload?.input as InputFrame | undefined;
          const target = new THREE.Vector3();

          // If holding left/right strafe, blink in the held strafe direction; otherwise blink behind opponent!
          if (input && Math.abs(input.moveX) > 0.25) {
            const strafeVec = f.computeMoveVector(Math.sign(input.moveX), 0).normalize();
            target.copy(f.position).addScaledVector(strafeVec, 5.2);
          } else if (f.opponent) {
            const oppFwd = new THREE.Vector3(
              Math.sin(f.opponent.yaw),
              0,
              Math.cos(f.opponent.yaw)
            );
            target.copy(f.opponent.position).addScaledVector(oppFwd, -2.15);
          } else {
            const fwd = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
            target.copy(f.position).addScaledVector(fwd, 5.0);
          }

          // Clamp blink destination inside the circular 30x30 arena
          const maxR = ARENA_RADIUS - f.hurtboxRadius - 0.35;
          const r = Math.hypot(target.x, target.z);
          if (r > maxR) {
            target.x = (target.x / r) * maxR;
            target.z = (target.z / r) * maxR;
          }
          target.y = Math.max(0, f.position.y);
          f.shadowTargetPos.copy(target);

          f.sound.shadowStep();
          if (f.onShadowStep) {
            f.onShadowStep(f, f.shadowStartPos.clone(), f.shadowTargetPos.clone());
          }
        },
        update: (f, input) => {
          const t = THREE.MathUtils.clamp(
            this.stateFrame / SHADOW_STEP_DURATION_FRAMES,
            0,
            1
          );
          const ease = 1 - Math.pow(1 - t, 3);
          const prevPos = f.position.clone();
          f.position.lerpVectors(f.shadowStartPos, f.shadowTargetPos, ease);
          f.faceOpponent(0.5);

          // Leave dark translucent shadow afterimages along the blink path
          if (this.stateFrame % 2 === 0 && t < 0.92) {
            f.rig.spawnShadowAfterimage(prevPos, f.yaw);
          }

          if (this.stateFrame >= SHADOW_STEP_DURATION_FRAMES - 3) {
            if (input.lightPressed) return this.transition('Attack', { moveId: 'light_1' });
            if (input.heavyPressed) return this.transition('Attack', { moveId: 'heavy' });
          }

          if (this.stateFrame >= SHADOW_STEP_DURATION_FRAMES) {
            f.position.copy(f.shadowTargetPos);
            f.faceOpponent(1.0);
            return this.transition(
              Math.hypot(input.moveX, input.moveY) > 0.12 ? 'Move' : 'Idle'
            );
          }
        },
      },

      Attack: {
        enter: (f, payload) => {
          const moveId = (payload?.moveId as string) || 'light_1';
          const move = f.combatStyle.moves[moveId];
          f.currentMove = move;
          f.consumeStamina(move.staminaCost);
          f.currentAttackHitLanded = false;
          f.currentAttackProjectileFired = false;
          f.bufferedNextMove = null;
          f.faceOpponent(0.65);
          if (move.projectile) {
            f.sound.bowShoot(moveId === 'heavy' || moveId === 'light_3');
          } else {
            f.sound.whoosh(moveId === 'heavy' || moveId === 'light_3');
          }
        },
        update: (f, input) => {
          const move = f.currentMove;
          if (!move) return this.transition('Idle');

          const totalFrames = move.startup + move.active + move.recovery;

          if (this.stateFrame < move.startup) {
            f.faceOpponent(0.38);
          }

          if (
            move.projectile &&
            !f.currentAttackProjectileFired &&
            this.stateFrame >= move.startup
          ) {
            f.currentAttackProjectileFired = true;
            f.abilitySpawner.spawnProjectile(f, move);
          }

          if (
            this.stateFrame >= Math.max(1, move.startup - 2) &&
            this.stateFrame < move.startup + move.active
          ) {
            const fwdX = Math.sin(f.yaw);
            const fwdZ = Math.cos(f.yaw);
            const lunge = move.lungeSpeed * f.weightProfile.speedMult;
            f.velocity.x = fwdX * lunge;
            f.velocity.z = fwdZ * lunge;
          } else {
            f.applyGroundFriction(0.72);
          }

          if (move.nextCombo && input.lightPressed && this.stateFrame >= 2) {
            f.bufferedNextMove = move.nextCombo;
          }

          if (
            f.bufferedNextMove &&
            move.cancelWindow &&
            this.stateFrame >= move.cancelWindow[0] &&
            this.stateFrame <= move.cancelWindow[1]
          ) {
            const nextId = f.bufferedNextMove;
            f.bufferedNextMove = null;
            return this.transition('Attack', { moveId: nextId });
          }

          if (this.stateFrame >= totalFrames) {
            f.currentMove = null;
            if (input.blockHeld && f.guard > 4) {
              return this.transition('Block', { freshParry: input.blockJustPressed });
            }
            return this.transition(
              Math.hypot(input.moveX, input.moveY) > 0.12 ? 'Move' : 'Idle'
            );
          }
        },
        exit: (f) => {
          f.currentMove = null;
          f.bufferedNextMove = null;
        },
      },

      Block: {
        enter: (f, payload) => {
          f.blockstunFrames = 0;
          // Timed Parry window opens strictly on a fresh Block press (~10 frames)
          const fresh = payload?.freshParry !== false;
          f.parryWindowFrames = fresh ? PARRY_WINDOW_FRAMES : 0;
        },
        update: (f, input) => {
          f.applyGroundFriction(0.76);
          f.faceOpponent(0.28);

          if (f.parryWindowFrames > 0) {
            f.parryWindowFrames--;
          }

          if (f.blockstunFrames > 0) {
            f.blockstunFrames--;
            return;
          }

          if (!input.blockHeld || f.guard <= 0) {
            return this.transition(
              Math.hypot(input.moveX, input.moveY) > 0.12 ? 'Move' : 'Idle'
            );
          }
        },
        exit: (f) => {
          f.parryWindowFrames = 0;
        },
      },

      Hitstun: {
        enter: (f, payload) => {
          f.hitstunFrames = (payload?.frames as number) || 16;
          f.currentMove = null;
        },
        update: (f) => {
          f.applyGroundFriction(f.grounded ? 0.82 : 0.98);
          f.hitstunFrames--;

          if (f.pendingKnockdown && f.grounded && this.stateFrame >= 6) {
            f.pendingKnockdown = false;
            return this.transition('Knockdown');
          }

          if (f.hitstunFrames <= 0) {
            if (f.pendingKnockdown) {
              f.pendingKnockdown = false;
              return this.transition('Knockdown');
            }
            f.comboTakenCount = 0;
            return this.transition('Idle');
          }
        },
      },

      Knockdown: {
        enter: (f) => {
          f.knockdownFrames = 44;
          f.comboTakenCount = 0;
        },
        update: (f) => {
          f.applyGroundFriction(0.8);
          if (f.grounded) {
            f.knockdownFrames--;
            if (f.knockdownFrames <= 0) {
              f.wakeupIFrames = 18;
              return this.transition('Idle');
            }
          }
        },
      },

      KO: {
        enter: (f) => {
          f.currentMove = null;
        },
        update: (f) => {
          f.applyGroundFriction(0.84);
        },
      },
    };
  }

  transition(nextName: string, payload: Record<string, unknown> = {}): void {
    const prevState = this.states[this.currentName];
    if (prevState?.exit) prevState.exit(this.fighter);
    this.currentName = nextName;
    this.stateFrame = 0;
    const nextState = this.states[nextName];
    if (nextState?.enter) nextState.enter(this.fighter, payload);
  }

  update(input: InputFrame): void {
    this.stateFrame++;
    const st = this.states[this.currentName];
    if (st?.update) st.update(this.fighter, input);
  }
}
