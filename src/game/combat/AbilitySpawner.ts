import * as THREE from 'three';
import { ARENA_RADIUS } from '../data/gameData';
import { MoveData } from '../types';
import { HitboxSystem } from './HitboxSystem';
import type { Fighter } from '../fighter/Fighter';

interface ActiveProjectile {
  type: 'projectile';
  caster: Fighter;
  move: MoveData;
  mesh: THREE.Group;
  shaftMat: THREE.MeshStandardMaterial;
  debugSphere: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  gravity: number;
  radius: number;
  ttl: number;
  deflected: boolean;
}

const _lookTarget = new THREE.Vector3();

export class AbilitySpawner {
  private scene: THREE.Scene;
  private hitboxSystem: HitboxSystem;
  private activeAbilities: ActiveProjectile[] = [];

  constructor(scene: THREE.Scene, hitboxSystem: HitboxSystem) {
    this.scene = scene;
    this.hitboxSystem = hitboxSystem;
  }

  spawnProjectile(caster: Fighter, move: MoveData): void {
    const proj = move.projectile;
    if (!proj) return;

    const startPos = this.hitboxSystem.computeWorldHitboxCenter(caster, move.hitboxOffset);
    let dir: THREE.Vector3;
    if (caster.opponent) {
      const targetPos = caster.opponent.position.clone().add(new THREE.Vector3(0, 1.15, 0));
      dir = targetPos.sub(startPos).normalize();
    } else {
      dir = new THREE.Vector3(Math.sin(caster.yaw), 0, Math.cos(caster.yaw)).normalize();
    }

    const arrowGroup = new THREE.Group();
    const shaftMat = new THREE.MeshStandardMaterial({
      color: caster.rig.accentHex,
      emissive: new THREE.Color(caster.rig.accentHex),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.35,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.1, 6), shaftMat);
    shaft.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 6), shaftMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.6;
    const fletch = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.02, 0.26),
      shaftMat
    );
    fletch.position.z = -0.46;
    arrowGroup.add(shaft, head, fletch);

    const debugSphere = new THREE.Mesh(
      new THREE.SphereGeometry(proj.radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true })
    );
    debugSphere.visible = this.hitboxSystem.debugVisible;
    arrowGroup.add(debugSphere);

    arrowGroup.position.copy(startPos);
    arrowGroup.lookAt(_lookTarget.copy(startPos).add(dir));
    this.scene.add(arrowGroup);

    this.activeAbilities.push({
      type: 'projectile',
      caster,
      move,
      mesh: arrowGroup,
      shaftMat,
      debugSphere,
      position: startPos.clone(),
      velocity: dir.multiplyScalar(proj.speed),
      gravity: proj.gravity || 0.8,
      radius: proj.radius,
      ttl: proj.ttl || 1.3,
      deflected: false,
    });
  }

  /**
   * Flips ownership and velocity of a parried projectile back toward the original shooter.
   */
  deflectProjectile(ab: ActiveProjectile, parrier: Fighter): void {
    const oldCaster = ab.caster;
    ab.caster = parrier;
    ab.deflected = true;
    ab.ttl = Math.max(ab.ttl, 1.35);

    const speed = ab.velocity.length() * 1.28;
    const target = oldCaster.position.clone().add(new THREE.Vector3(0, 1.15, 0));
    const returnDir = target.sub(ab.position);
    if (returnDir.lengthSq() > 0.01) {
      returnDir.normalize();
    } else {
      returnDir.copy(ab.velocity).multiplyScalar(-1).normalize();
    }
    ab.velocity.copy(returnDir.multiplyScalar(speed));
    ab.gravity = 0.25;

    // Visual shift to blazing gold so deflection is unmistakably readable
    ab.shaftMat.color.setHex(0xfef08a);
    ab.shaftMat.emissive.setHex(0xf59e0b);
    ab.shaftMat.emissiveIntensity = 1.6;
    ab.mesh.scale.setScalar(1.22);
    ab.mesh.lookAt(_lookTarget.copy(ab.position).add(ab.velocity));
  }

  update(
    dt: number,
    fighters: [Fighter, Fighter],
    onHitResolved: (
      attacker: Fighter,
      defender: Fighter,
      move: MoveData,
      hitPos: THREE.Vector3,
      projectile?: ActiveProjectile
    ) => boolean | void
  ): void {
    for (let i = this.activeAbilities.length - 1; i >= 0; i--) {
      const ab = this.activeAbilities[i];
      ab.ttl -= dt;

      ab.velocity.y -= ab.gravity * dt;
      ab.position.addScaledVector(ab.velocity, dt);
      ab.mesh.position.copy(ab.position);
      ab.mesh.lookAt(_lookTarget.copy(ab.position).add(ab.velocity));
      ab.debugSphere.visible = this.hitboxSystem.debugVisible;

      const defender = fighters.find((f) => f !== ab.caster);
      let remove =
        ab.ttl <= 0 ||
        ab.position.y <= 0.05 ||
        Math.hypot(ab.position.x, ab.position.z) > ARENA_RADIUS + 1.4;

      if (
        !remove &&
        defender &&
        !defender.isInvulnerable() &&
        defender.fsm.currentName !== 'KO'
      ) {
        const hit = this.hitboxSystem.sphereIntersectsCapsule(
          ab.position,
          ab.radius,
          defender.position,
          defender.hurtboxRadius,
          defender.hurtboxHeight
        );
        if (hit) {
          // If onHitResolved returns true, the projectile was deflected (do NOT remove!)
          const keepAlive = onHitResolved(ab.caster, defender, ab.move, ab.position.clone(), ab);
          if (!keepAlive) {
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(ab.mesh);
        ab.mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            m.geometry.dispose();
            (m.material as THREE.Material).dispose();
          }
        });
        this.activeAbilities.splice(i, 1);
      }
    }
  }

  clearAll(): void {
    for (const ab of this.activeAbilities) {
      this.scene.remove(ab.mesh);
      ab.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    }
    this.activeAbilities.length = 0;
  }
}

export type { ActiveProjectile };
