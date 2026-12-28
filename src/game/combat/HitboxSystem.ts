import * as THREE from 'three';
import { MoveData } from '../types';
import type { Fighter } from '../fighter/Fighter';

export class HitboxSystem {
  private scene: THREE.Scene;
  public debugVisible = false;
  private debugGroup: THREE.Group;
  private hurtboxMeshes: THREE.Mesh[];
  private hitboxMeshes: THREE.Mesh[];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.debugGroup = new THREE.Group();
    this.scene.add(this.debugGroup);

    this.hurtboxMeshes = [
      this.createHurtboxMesh(0x38bdf8),
      this.createHurtboxMesh(0xfb7185),
    ];
    this.hitboxMeshes = [this.createHitboxMesh(), this.createHitboxMesh()];
    this.hurtboxMeshes.forEach((m) => this.debugGroup.add(m));
    this.hitboxMeshes.forEach((m) => this.debugGroup.add(m));
    this.debugGroup.visible = false;
  }

  private createHurtboxMesh(hex: number): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    return new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.95, 12, 2), mat);
  }

  private createHitboxMesh(): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mat);
    mesh.visible = false;
    return mesh;
  }

  setDebugVisible(visible: boolean): void {
    this.debugVisible = visible;
    this.debugGroup.visible = visible;
  }

  sphereIntersectsCapsule(
    sphereCenter: THREE.Vector3,
    sphereRadius: number,
    capBase: THREE.Vector3,
    capRadius: number,
    capHeight: number
  ): boolean {
    const minY = capBase.y + capRadius;
    const maxY = capBase.y + capHeight - capRadius;
    const clampedY = THREE.MathUtils.clamp(sphereCenter.y, minY, maxY);
    const dx = sphereCenter.x - capBase.x;
    const dy = sphereCenter.y - clampedY;
    const dz = sphereCenter.z - capBase.z;
    const sumR = sphereRadius + capRadius;
    return dx * dx + dy * dy + dz * dz <= sumR * sumR;
  }

  computeWorldHitboxCenter(
    fighter: Fighter,
    offset: { x: number; y: number; z: number }
  ): THREE.Vector3 {
    const sinY = Math.sin(fighter.yaw);
    const cosY = Math.cos(fighter.yaw);
    return new THREE.Vector3(
      fighter.position.x + offset.x * cosY + offset.z * sinY,
      fighter.position.y + offset.y,
      fighter.position.z - offset.x * sinY + offset.z * cosY
    );
  }

  evaluate(
    fighters: [Fighter, Fighter],
    onHitResolved: (attacker: Fighter, defender: Fighter, move: MoveData, hitPos: THREE.Vector3) => void
  ): void {
    for (let i = 0; i < 2; i++) {
      const attacker = fighters[i];
      const defender = fighters[1 - i];

      const hb = this.hurtboxMeshes[i];
      hb.position.set(
        attacker.position.x,
        attacker.position.y + attacker.hurtboxHeight * 0.5,
        attacker.position.z
      );
      const hbMat = hb.material as THREE.MeshBasicMaterial;
      if (attacker.isParryWindowActive()) {
        hbMat.color.setHex(0xfbbf24);
      } else if (attacker.isInvulnerable()) {
        hbMat.color.setHex(0xc084fc);
      } else {
        hbMat.color.setHex(i === 0 ? 0x38bdf8 : 0xfb7185);
      }

      const atkMesh = this.hitboxMeshes[i];
      atkMesh.visible = false;

      if (
        attacker.fsm.currentName !== 'Attack' ||
        !attacker.currentMove ||
        attacker.currentMove.projectile
      ) {
        continue;
      }

      const move = attacker.currentMove;
      const sf = attacker.fsm.stateFrame;
      const isStartup = sf < move.startup;
      const isActive = sf >= move.startup && sf < move.startup + move.active;

      if (isStartup || isActive) {
        const worldCenter = this.computeWorldHitboxCenter(attacker, move.hitboxOffset);
        atkMesh.visible = true;
        atkMesh.position.copy(worldCenter);
        atkMesh.scale.setScalar(move.hitboxRadius);
        (atkMesh.material as THREE.MeshBasicMaterial).color.setHex(
          isActive ? 0xef4444 : 0xfacc15
        );

        if (
          isActive &&
          !attacker.currentAttackHitLanded &&
          !defender.isInvulnerable() &&
          defender.fsm.currentName !== 'KO'
        ) {
          const hit = this.sphereIntersectsCapsule(
            worldCenter,
            move.hitboxRadius,
            defender.position,
            defender.hurtboxRadius,
            defender.hurtboxHeight
          );
          if (hit) {
            attacker.currentAttackHitLanded = true;
            onHitResolved(attacker, defender, move, worldCenter);
          }
        }
      }
    }
  }
}
