import * as THREE from 'three';
import { EntryAnimationId } from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { ImpactVFXPool } from '../vfx/ImpactVFXPool';
import type { Fighter } from '../fighter/Fighter';

export interface EntryContext {
  fighter: Fighter;
  basePos: THREE.Vector3;
  baseYaw: number;
  progress: number; // 0 -> 1
  prevProgress: number;
  sound: SoundEngine;
  vfx: ImpactVFXPool;
  firedFlags: Set<string>;
}

export interface EntryAnimationDef {
  id: EntryAnimationId;
  name: string;
  desc: string;
  durationSec: number;
  onStart?: (ctx: EntryContext) => void;
  onUpdate: (ctx: EntryContext) => void;
  onComplete?: (ctx: EntryContext) => void;
}

/**
 * Decoupled Entry Animations Registry.
 * Add new entry animations simply by appending an EntryAnimationDef object below.
 */
export const ENTRY_ANIMATIONS: Record<EntryAnimationId, EntryAnimationDef> = {
  skyfall_drop: {
    id: 'skyfall_drop',
    name: 'Skyfall Drop',
    desc: 'Descends from high orbit into a shockwave hero landing.',
    durationSec: 1.15,
    onStart: (ctx) => {
      ctx.fighter.rig.root.visible = true;
      ctx.fighter.rig.root.position.set(ctx.basePos.x, 14.5, ctx.basePos.z);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.fighter.rig.setEntryPose({ bodyPitch: 0.35, bodyY: 0, rArmX: -1.6, lArmX: -1.6, scaleY: 1.18 });
      ctx.sound.whoosh(true);
    },
    onUpdate: (ctx) => {
      const t = ctx.progress;
      if (t < 0.42) {
        const dropP = t / 0.42;
        const easeIn = dropP * dropP;
        const y = THREE.MathUtils.lerp(14.5, 0, easeIn);
        ctx.fighter.rig.root.position.set(ctx.basePos.x, y, ctx.basePos.z);
        ctx.fighter.rig.setEntryPose({
          bodyPitch: 0.42,
          bodyY: 0,
          rArmX: -1.55,
          lArmX: -1.55,
          scaleY: 1.16,
        });
      } else {
        if (!ctx.firedFlags.has('impact')) {
          ctx.firedFlags.add('impact');
          ctx.sound.entryImpact();
          ctx.vfx.spawnShockwave(ctx.basePos, ctx.fighter.rig.accentHex, 6.2);
          ctx.vfx.spawnHitBurst(
            new THREE.Vector3(ctx.basePos.x, 0.5, ctx.basePos.z),
            ctx.fighter.rig.accentHex,
            1.4
          );
        }
        ctx.fighter.rig.root.position.set(ctx.basePos.x, 0, ctx.basePos.z);
        const riseP = (t - 0.42) / 0.58;
        const smooth = 1 - Math.pow(1 - riseP, 3);
        ctx.fighter.rig.setEntryPose({
          bodyPitch: THREE.MathUtils.lerp(0.62, 0, smooth),
          bodyY: THREE.MathUtils.lerp(-0.32, 0, smooth),
          rArmX: THREE.MathUtils.lerp(-0.2, -0.35, smooth),
          lArmX: THREE.MathUtils.lerp(-1.1, -0.45, smooth),
          scaleY: THREE.MathUtils.lerp(0.76, 1.0, smooth),
        });
      }
    },
    onComplete: (ctx) => {
      ctx.fighter.rig.root.position.copy(ctx.basePos);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.fighter.rig.clearEntryPose();
    },
  },

  shadow_warp: {
    id: 'shadow_warp',
    name: 'Shadow Warp',
    desc: 'Materializes through flickering obsidian afterimages and a dark pulse.',
    durationSec: 1.15,
    onStart: (ctx) => {
      ctx.fighter.rig.root.visible = false;
      ctx.fighter.rig.root.position.copy(ctx.basePos);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.sound.shadowStep();
      ctx.vfx.spawnShadowRing(ctx.basePos, 0x7c3aed);
    },
    onUpdate: (ctx) => {
      const t = ctx.progress;
      if (t < 0.35) {
        ctx.fighter.rig.root.visible = false;
        if (Math.floor(t * 16) !== Math.floor(ctx.prevProgress * 16)) {
          const offset = new THREE.Vector3(
            (Math.random() - 0.5) * 2.2,
            0.2,
            (Math.random() - 0.5) * 2.2
          );
          ctx.fighter.rig.spawnShadowAfterimage(
            ctx.basePos.clone().add(offset),
            ctx.baseYaw
          );
        }
      } else {
        if (!ctx.firedFlags.has('appear')) {
          ctx.firedFlags.add('appear');
          ctx.fighter.rig.root.visible = true;
          ctx.sound.shadowStep();
          ctx.vfx.spawnShadowRing(ctx.basePos, ctx.fighter.rig.accentHex);
          ctx.vfx.spawnShockwave(ctx.basePos, 0x7c3aed, 4.8);
        }
        const p = (t - 0.35) / 0.65;
        const ease = 1 - Math.pow(1 - p, 3);
        ctx.fighter.rig.root.position.set(
          ctx.basePos.x,
          THREE.MathUtils.lerp(0.6, 0, ease),
          ctx.basePos.z
        );
        ctx.fighter.rig.root.rotation.y = ctx.baseYaw + (1 - ease) * Math.PI * 2;
        ctx.fighter.rig.setEntryPose({
          bodyPitch: THREE.MathUtils.lerp(0.28, 0, ease),
          bodyY: 0,
          rArmX: THREE.MathUtils.lerp(-1.2, -0.35, ease),
          lArmX: THREE.MathUtils.lerp(-1.2, -0.45, ease),
          scaleY: THREE.MathUtils.lerp(1.22, 1.0, ease),
        });
      }
    },
    onComplete: (ctx) => {
      ctx.fighter.rig.root.visible = true;
      ctx.fighter.rig.root.position.copy(ctx.basePos);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.fighter.rig.clearEntryPose();
    },
  },

  challenger_salute: {
    id: 'challenger_salute',
    name: 'Challenger Salute',
    desc: 'Steps forward with a sweeping weapon salute before snapping to guard.',
    durationSec: 1.15,
    onStart: (ctx) => {
      ctx.fighter.rig.root.visible = true;
      const fwd = new THREE.Vector3(Math.sin(ctx.baseYaw), 0, Math.cos(ctx.baseYaw));
      ctx.fighter.rig.root.position.copy(ctx.basePos).addScaledVector(fwd, -2.4);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.sound.whoosh(false);
    },
    onUpdate: (ctx) => {
      const t = ctx.progress;
      const fwd = new THREE.Vector3(Math.sin(ctx.baseYaw), 0, Math.cos(ctx.baseYaw));
      if (t < 0.45) {
        const stepP = t / 0.45;
        const ease = 1 - Math.pow(1 - stepP, 2);
        ctx.fighter.rig.root.position
          .copy(ctx.basePos)
          .addScaledVector(fwd, THREE.MathUtils.lerp(-2.4, 0, ease));
        ctx.fighter.rig.setEntryPose({
          bodyPitch: 0.14,
          bodyY: Math.abs(Math.sin(stepP * Math.PI * 2)) * 0.08,
          rArmX: THREE.MathUtils.lerp(-0.4, -1.9, ease),
          lArmX: -0.45,
          bodyYaw: THREE.MathUtils.lerp(0, -0.35, ease),
          scaleY: 1,
        });
      } else {
        if (!ctx.firedFlags.has('salute')) {
          ctx.firedFlags.add('salute');
          ctx.sound.parry(false);
          ctx.vfx.spawnParryBurst(
            new THREE.Vector3(ctx.basePos.x, 1.75, ctx.basePos.z)
          );
        }
        ctx.fighter.rig.root.position.copy(ctx.basePos);
        const dropP = (t - 0.45) / 0.55;
        const ease = 1 - Math.pow(1 - dropP, 3);
        ctx.fighter.rig.setEntryPose({
          bodyPitch: 0,
          bodyY: 0,
          rArmX: THREE.MathUtils.lerp(-1.9, -0.35, ease),
          lArmX: THREE.MathUtils.lerp(-0.85, -0.45, ease),
          bodyYaw: THREE.MathUtils.lerp(-0.35, 0, ease),
          scaleY: 1,
        });
      }
    },
    onComplete: (ctx) => {
      ctx.fighter.rig.root.position.copy(ctx.basePos);
      ctx.fighter.rig.root.rotation.y = ctx.baseYaw;
      ctx.fighter.rig.clearEntryPose();
    },
  },
};

export const ENTRY_ANIMATION_LIST: EntryAnimationDef[] = Object.values(ENTRY_ANIMATIONS);

interface ActiveEntryTrack {
  def: EntryAnimationDef;
  ctx: EntryContext;
  elapsed: number;
  resolve: () => void;
}

/**
 * Standalone controller that runs Entry Animations completely independently of FighterFSM.
 */
export class EntryAnimationController {
  private sound: SoundEngine;
  private vfx: ImpactVFXPool;
  private tracks: ActiveEntryTrack[] = [];

  constructor(sound: SoundEngine, vfx: ImpactVFXPool) {
    this.sound = sound;
    this.vfx = vfx;
  }

  get isPlaying(): boolean {
    return this.tracks.length > 0;
  }

  play(fighter: Fighter, entryId: EntryAnimationId, basePos?: THREE.Vector3, baseYaw?: number): Promise<void> {
    this.cancelForFighter(fighter);
    const def = ENTRY_ANIMATIONS[entryId] || ENTRY_ANIMATIONS.skyfall_drop;
    const pos = basePos ? basePos.clone() : fighter.position.clone();
    const yaw = baseYaw !== undefined ? baseYaw : fighter.yaw;

    return new Promise((resolve) => {
      const ctx: EntryContext = {
        fighter,
        basePos: pos,
        baseYaw: yaw,
        progress: 0,
        prevProgress: 0,
        sound: this.sound,
        vfx: this.vfx,
        firedFlags: new Set<string>(),
      };
      if (def.onStart) def.onStart(ctx);
      this.tracks.push({ def, ctx, elapsed: 0, resolve });
    });
  }

  playBoth(
    f1: Fighter,
    entry1: EntryAnimationId,
    f2: Fighter,
    entry2: EntryAnimationId
  ): Promise<void[]> {
    return Promise.all([
      this.play(f1, entry1, f1.position, f1.yaw),
      this.play(f2, entry2, f2.position, f2.yaw),
    ]);
  }

  update(dt: number): void {
    for (let i = this.tracks.length - 1; i >= 0; i--) {
      const tr = this.tracks[i];
      tr.elapsed += dt;
      tr.ctx.prevProgress = tr.ctx.progress;
      tr.ctx.progress = THREE.MathUtils.clamp(
        tr.elapsed / Math.max(0.1, tr.def.durationSec),
        0,
        1
      );
      tr.def.onUpdate(tr.ctx);
      if (tr.ctx.progress >= 1) {
        if (tr.def.onComplete) tr.def.onComplete(tr.ctx);
        this.tracks.splice(i, 1);
        tr.resolve();
      }
    }
  }

  cancelForFighter(fighter: Fighter): void {
    for (let i = this.tracks.length - 1; i >= 0; i--) {
      if (this.tracks[i].ctx.fighter === fighter) {
        const tr = this.tracks[i];
        if (tr.def.onComplete) tr.def.onComplete(tr.ctx);
        this.tracks.splice(i, 1);
        tr.resolve();
      }
    }
  }

  cancelAll(): void {
    while (this.tracks.length > 0) {
      const tr = this.tracks.pop()!;
      if (tr.def.onComplete) tr.def.onComplete(tr.ctx);
      tr.resolve();
    }
  }
}
