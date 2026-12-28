import * as THREE from 'three';
import { ArmorId, DecoId, WeaponType } from '../types';
import type { Fighter } from './Fighter';

export interface EntryPoseOverride {
  bodyPitch?: number;
  bodyYaw?: number;
  bodyY?: number;
  scaleY?: number;
  rArmX?: number;
  lArmX?: number;
}

interface AfterimageItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class FighterRig {
  private scene: THREE.Scene;
  public primaryHex: number;
  public accentHex: number;
  private currentWeaponType: WeaponType;
  private currentArmorId: ArmorId;
  private currentDecoId: DecoId;

  private hitFlashTimer = 0;
  private parryFlashTimer = 0;
  private afterimages: AfterimageItem[] = [];
  private entryPose: EntryPoseOverride | null = null;

  public root: THREE.Group;
  private bodyPivot: THREE.Group;
  private bodyMat: THREE.MeshStandardMaterial;
  private darkMat: THREE.MeshStandardMaterial;
  private visorMat: THREE.MeshStandardMaterial;
  private leftLeg: THREE.Mesh;
  private rightLeg: THREE.Mesh;
  private rightArmPivot: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightWeaponGroup: THREE.Group;
  private leftWeaponGroup: THREE.Group;
  private armorGroup: THREE.Group;
  private decoGroup: THREE.Group;
  private groundRing: THREE.Mesh;
  private facingArrow: THREE.Mesh;
  private guardShield: THREE.Mesh;
  private parryHaloMesh: THREE.Mesh | null = null;
  private cloakMesh: THREE.Mesh | null = null;

  constructor(
    scene: THREE.Scene,
    primaryHex: number,
    accentHex: number,
    weaponType: WeaponType,
    armorId: ArmorId = 'light',
    decoId: DecoId = 'none'
  ) {
    this.scene = scene;
    this.primaryHex = primaryHex;
    this.accentHex = accentHex;
    this.currentWeaponType = weaponType;
    this.currentArmorId = armorId;
    this.currentDecoId = decoId;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: primaryHex,
      emissive: new THREE.Color(primaryHex),
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.32,
    });
    this.darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.58,
      metalness: 0.44,
    });
    this.visorMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.5,
    });

    // Sculpted torso: chest + waist taper + belt accent
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.25, 0.72, 12),
      this.bodyMat
    );
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.24, 0.24, 10),
      this.darkMat
    );
    pelvis.position.y = 0.68;
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.42),
      this.visorMat
    );
    belt.position.y = 0.78;
    this.bodyPivot.add(belt);

    // Grounded legs with boot cuffs
    const legGeo = new THREE.CylinderGeometry(0.115, 0.09, 0.62, 8);
    this.leftLeg = new THREE.Mesh(legGeo, this.darkMat);
    this.leftLeg.position.set(-0.15, 0.31, 0);
    this.leftLeg.castShadow = true;
    this.rightLeg = new THREE.Mesh(legGeo, this.darkMat);
    this.rightLeg.position.set(0.15, 0.31, 0);
    this.rightLeg.castShadow = true;
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Head & glowing forward visor
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 14),
      this.bodyMat
    );
    head.position.y = 1.74;
    head.castShadow = true;
    this.bodyPivot.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.33, 0.095, 0.14),
      this.visorMat
    );
    visor.position.set(0, 1.75, 0.19);
    this.bodyPivot.add(visor);

    // Articulated Arm Pivots + Weapon Sockets
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.43, 1.4, 0);
    this.bodyPivot.add(this.rightArmPivot);

    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.43, 1.4, 0);
    this.bodyPivot.add(this.leftArmPivot);

    const armGeo = new THREE.CylinderGeometry(0.092, 0.08, 0.56, 8);
    const rArmMesh = new THREE.Mesh(armGeo, this.darkMat);
    rArmMesh.position.y = -0.25;
    rArmMesh.castShadow = true;
    const lArmMesh = new THREE.Mesh(armGeo, this.darkMat);
    lArmMesh.position.y = -0.25;
    lArmMesh.castShadow = true;
    this.rightArmPivot.add(rArmMesh);
    this.leftArmPivot.add(lArmMesh);

    this.rightWeaponGroup = new THREE.Group();
    this.rightWeaponGroup.position.set(0, -0.52, 0.08);
    this.rightArmPivot.add(this.rightWeaponGroup);

    this.leftWeaponGroup = new THREE.Group();
    this.leftWeaponGroup.position.set(0, -0.52, 0.08);
    this.leftArmPivot.add(this.leftWeaponGroup);

    // Armor & Deco groups
    this.armorGroup = new THREE.Group();
    this.bodyPivot.add(this.armorGroup);

    this.decoGroup = new THREE.Group();
    this.bodyPivot.add(this.decoGroup);

    // Ground lock-on ring + forward direction chevron
    const ringGeo = new THREE.RingGeometry(0.56, 0.68, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.groundRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.groundRing.position.y = 0.03;
    this.root.add(this.groundRing);

    const arrowShape = new THREE.ConeGeometry(0.18, 0.42, 4);
    arrowShape.rotateX(Math.PI / 2);
    this.facingArrow = new THREE.Mesh(
      arrowShape,
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.facingArrow.position.set(0, 0.05, 0.88);
    this.root.add(this.facingArrow);

    // Hexagonal Guard / Parry Shield VFX
    this.guardShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.88, 0.06, 6),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.guardShield.rotation.x = Math.PI / 2;
    this.guardShield.position.set(0, 1.15, 0.84);
    this.guardShield.visible = false;
    this.root.add(this.guardShield);

    this.setWeaponStyle(weaponType);
    this.setArmorVisual(armorId);
    this.setDeco(decoId);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          const m = node as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            (m.material as THREE.Material).dispose();
          }
        }
      });
    }
  }

  setColorway(primaryHex: number, accentHex: number): void {
    this.primaryHex = primaryHex;
    this.accentHex = accentHex;
    this.bodyMat.color.setHex(primaryHex);
    this.bodyMat.emissive.setHex(primaryHex);
    this.visorMat.color.setHex(accentHex);
    this.visorMat.emissive.setHex(accentHex);
    (this.groundRing.material as THREE.MeshBasicMaterial).color.setHex(accentHex);
    (this.facingArrow.material as THREE.MeshBasicMaterial).color.setHex(accentHex);

    // Refresh dependent meshes carrying accent/primary colors
    this.setWeaponStyle(this.currentWeaponType);
    this.setArmorVisual(this.currentArmorId);
    this.setDeco(this.currentDecoId);
  }

  setArmorVisual(armorId: ArmorId): void {
    this.currentArmorId = armorId;
    this.clearGroup(this.armorGroup);
    if (armorId === 'light') return;

    const steelMat = new THREE.MeshStandardMaterial({
      color: armorId === 'heavy' ? 0x94a3b8 : 0x64748b,
      metalness: 0.78,
      roughness: 0.24,
    });

    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(
        armorId === 'heavy' ? 0.76 : 0.64,
        armorId === 'heavy' ? 0.56 : 0.44,
        armorId === 'heavy' ? 0.52 : 0.42
      ),
      steelMat
    );
    chest.position.set(0, 1.15, 0.04);
    chest.castShadow = true;
    this.armorGroup.add(chest);

    const pSize = armorId === 'heavy' ? 0.24 : 0.16;
    const pGeo = new THREE.SphereGeometry(pSize, 10, 8);
    const pL = new THREE.Mesh(pGeo, steelMat);
    pL.position.set(-0.46, 1.46, 0);
    const pR = new THREE.Mesh(pGeo, steelMat);
    pR.position.set(0.46, 1.46, 0);
    this.armorGroup.add(pL, pR);

    if (armorId === 'heavy') {
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.26, 0.36),
        this.visorMat.clone()
      );
      crest.position.set(0, 2.0, 0);
      this.armorGroup.add(crest);
    }
  }

  setDeco(decoId: DecoId): void {
    this.currentDecoId = decoId;
    this.parryHaloMesh = null;
    this.cloakMesh = null;
    this.clearGroup(this.decoGroup);
    if (decoId === 'none') return;

    if (decoId === 'cloak') {
      const cloakMat = new THREE.MeshStandardMaterial({
        color: this.primaryHex,
        emissive: new THREE.Color(this.primaryHex),
        emissiveIntensity: 0.08,
        roughness: 0.82,
        metalness: 0.1,
        side: THREE.DoubleSide,
      });
      const cloakGeo = new THREE.BoxGeometry(0.72, 1.24, 0.05);
      cloakGeo.translate(0, -0.62, 0);
      const cloak = new THREE.Mesh(cloakGeo, cloakMat);
      cloak.position.set(0, 1.44, -0.26);
      cloak.rotation.x = 0.2;
      cloak.castShadow = true;
      this.cloakMesh = cloak;
      this.decoGroup.add(cloak);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.08, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          metalness: 0.85,
          roughness: 0.2,
        })
      );
      trim.position.set(0, 1.44, -0.24);
      this.decoGroup.add(trim);
    } else if (decoId === 'halo') {
      const haloMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.75,
        metalness: 0.9,
        roughness: 0.15,
      });
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.032, 10, 32),
        haloMat
      );
      halo.position.set(0, 1.98, -0.26);
      // 4 subtle cardinal spikes on the halo
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.045, 0.2, 4),
          haloMat
        );
        spike.position.set(Math.cos(ang) * 0.52, Math.sin(ang) * 0.52, 0);
        spike.rotation.z = ang - Math.PI / 2;
        halo.add(spike);
      }
      this.parryHaloMesh = halo;
      this.decoGroup.add(halo);
    } else if (decoId === 'seraph_fins') {
      const finMat = new THREE.MeshStandardMaterial({
        color: this.accentHex,
        emissive: new THREE.Color(this.accentHex),
        emissiveIntensity: 0.65,
        metalness: 0.65,
        roughness: 0.2,
      });
      for (const side of [-1, 1]) {
        const fin1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.88, 0.22),
          finMat
        );
        fin1.position.set(side * 0.42, 1.56, -0.28);
        fin1.rotation.z = -side * 0.58;
        fin1.rotation.x = -0.22;
        const fin2 = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.62, 0.16),
          finMat
        );
        fin2.position.set(side * 0.34, 1.24, -0.3);
        fin2.rotation.z = -side * 0.78;
        fin2.rotation.x = -0.18;
        this.decoGroup.add(fin1, fin2);
      }
    } else if (decoId === 'warlord_horns') {
      const hornMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: new THREE.Color(this.accentHex),
        emissiveIntensity: 0.2,
        metalness: 0.6,
        roughness: 0.35,
      });
      for (const side of [-1, 1]) {
        const lower = new THREE.Mesh(
          new THREE.ConeGeometry(0.065, 0.34, 6),
          hornMat
        );
        lower.position.set(side * 0.21, 1.92, 0.04);
        lower.rotation.z = -side * 0.62;
        lower.rotation.x = 0.25;
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.042, 0.26, 6),
          hornMat
        );
        tip.position.set(side * 0.34, 2.1, 0.12);
        tip.rotation.z = -side * 0.22;
        tip.rotation.x = 0.38;
        this.decoGroup.add(lower, tip);
      }
    }
  }

  setWeaponStyle(weaponType: WeaponType): void {
    this.currentWeaponType = weaponType;
    this.clearGroup(this.rightWeaponGroup);
    this.clearGroup(this.leftWeaponGroup);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(this.accentHex),
      emissiveIntensity: 0.48,
      metalness: 0.85,
      roughness: 0.2,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    const shieldMat = new THREE.MeshStandardMaterial({
      color: this.primaryHex,
      emissive: new THREE.Color(this.accentHex),
      emissiveIntensity: 0.26,
      metalness: 0.65,
      roughness: 0.28,
    });

    if (weaponType === 'blade') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 1.48), bladeMat);
      blade.position.z = 0.74;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.08), woodMat);
      guard.position.z = 0.06;
      this.rightWeaponGroup.add(blade, guard);
    } else if (weaponType === 'gauntlets') {
      const gGeo = new THREE.BoxGeometry(0.24, 0.24, 0.28);
      this.rightWeaponGroup.add(new THREE.Mesh(gGeo, bladeMat));
      this.leftWeaponGroup.add(new THREE.Mesh(gGeo.clone(), bladeMat.clone()));
    } else if (weaponType === 'bow') {
      const bowArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.04, 8, 18, Math.PI * 1.15),
        woodMat
      );
      bowArc.rotation.y = Math.PI / 2;
      bowArc.rotation.z = -Math.PI * 0.57;
      bowArc.position.set(0, 0.08, 0.28);
      const stringMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 1.16, 4),
        new THREE.MeshBasicMaterial({ color: this.accentHex })
      );
      stringMesh.position.set(0, 0.08, 0.02);
      this.leftWeaponGroup.add(bowArc, stringMesh);
    } else if (weaponType === 'sword_shield') {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.16), bladeMat);
      sword.position.z = 0.58;
      this.rightWeaponGroup.add(sword);

      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.38, 0.1, 6),
        shieldMat
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(-0.08, 0.05, 0.22);
      this.leftWeaponGroup.add(shield);
    } else if (weaponType === 'dual_swords') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 1.1), bladeMat);
      b1.position.z = 0.55;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 1.1), bladeMat.clone());
      b2.position.z = 0.55;
      this.rightWeaponGroup.add(b1);
      this.leftWeaponGroup.add(b2);
    } else if (weaponType === 'spear') {
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 2.38, 8),
        woodMat
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.85;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 6), bladeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 2.2;
      this.rightWeaponGroup.add(shaft, tip);
    }
  }

  setEntryPose(pose: EntryPoseOverride): void {
    this.entryPose = pose;
  }

  clearEntryPose(): void {
    this.entryPose = null;
  }

  triggerHitFlash(duration = 0.14): void {
    this.hitFlashTimer = duration;
  }

  triggerParryFlash(duration = 0.26): void {
    this.parryFlashTimer = duration;
  }

  spawnAfterimage(pos: THREE.Vector3, yaw: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: this.accentHex,
      transparent: true,
      opacity: 0.42,
      wireframe: true,
    });
    const ghost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.28, 1.65, 10),
      mat
    );
    ghost.position.set(pos.x, pos.y + 0.9, pos.z);
    ghost.rotation.y = yaw;
    this.scene.add(ghost);
    this.afterimages.push({ mesh: ghost, life: 0.26, maxLife: 0.26 });
  }

  spawnShadowAfterimage(pos: THREE.Vector3, yaw: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x090616,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.26, 1.72, 10),
      mat
    );
    ghost.position.set(pos.x, pos.y + 0.92, pos.z);
    ghost.rotation.y = yaw;
    this.scene.add(ghost);
    this.afterimages.push({ mesh: ghost, life: 0.34, maxLife: 0.34 });
  }

  updateVisuals(fighter: Fighter, dt: number, timeSec: number, entryActive = false): void {
    // Decay afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const g = this.afterimages[i];
      g.life -= dt;
      const alpha = Math.max(0, g.life / g.maxLife);
      (g.mesh.material as THREE.MeshBasicMaterial).opacity = alpha * 0.62;
      if (g.life <= 0) {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.afterimages.splice(i, 1);
      }
    }

    // If an entry animation is driving root transform, don't overwrite root position/yaw
    if (!entryActive) {
      this.root.position.copy(fighter.position);
      this.root.rotation.y = fighter.yaw;
    }

    const groundY = -this.root.position.y;
    this.groundRing.position.y = groundY + 0.03;
    this.facingArrow.position.y = groundY + 0.05;

    // Spin halo & sway cloak
    if (this.parryHaloMesh) {
      this.parryHaloMesh.rotation.z = timeSec * 1.1;
    }
    if (this.cloakMesh) {
      const spd = Math.hypot(fighter.velocity.x, fighter.velocity.z);
      const targetSway = 0.2 + Math.min(0.68, spd * 0.065) + Math.sin(timeSec * 5.2 + fighter.index) * 0.08;
      this.cloakMesh.rotation.x = THREE.MathUtils.lerp(this.cloakMesh.rotation.x, targetSway, 0.16);
    }

    // Material flash states
    if (this.parryFlashTimer > 0) {
      this.parryFlashTimer -= dt;
      this.bodyMat.emissive.setHex(0xfbbf24);
      this.bodyMat.emissiveIntensity = 1.4;
    } else if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.bodyMat.emissive.setHex(0xffffff);
      this.bodyMat.emissiveIntensity = 1.1;
    } else if (fighter.fsm.currentName === 'ShadowStep') {
      this.bodyMat.emissive.setHex(0x6d28d9);
      this.bodyMat.emissiveIntensity = 0.9;
    } else if (fighter.isParryWindowActive()) {
      this.bodyMat.emissive.setHex(0xfbbf24);
      this.bodyMat.emissiveIntensity = 0.6;
    } else if (fighter.isInvulnerable()) {
      this.bodyMat.emissive.setHex(0xc084fc);
      this.bodyMat.emissiveIntensity = 0.4;
    } else {
      this.bodyMat.emissive.setHex(this.primaryHex);
      this.bodyMat.emissiveIntensity = 0.14;
    }

    // Procedural pose targets
    let targetBodyPitch = 0;
    let targetBodyYaw = 0;
    let targetBodyY = 0;
    let targetScaleY = 1;
    let rArmX = -0.35;
    let rArmY = 0;
    let lArmX = -0.42;
    let lArmY = 0;
    let legSwing = 0;
    let shieldOpacity = 0;
    let shieldHex = this.accentHex;

    if (this.entryPose) {
      targetBodyPitch = this.entryPose.bodyPitch ?? 0;
      targetBodyYaw = this.entryPose.bodyYaw ?? 0;
      targetBodyY = this.entryPose.bodyY ?? 0;
      targetScaleY = this.entryPose.scaleY ?? 1;
      rArmX = this.entryPose.rArmX ?? -0.35;
      lArmX = this.entryPose.lArmX ?? -0.42;
    } else {
      const state = fighter.fsm.currentName;
      const sf = fighter.fsm.stateFrame;

      if (state === 'Idle') {
        targetBodyY = Math.sin(timeSec * 4.5 + fighter.index) * 0.04;
        rArmX = -0.35 + Math.sin(timeSec * 3.2) * 0.06;
        lArmX = -0.45 - Math.sin(timeSec * 3.2) * 0.06;
      } else if (state === 'Move') {
        const spd = Math.hypot(fighter.velocity.x, fighter.velocity.z);
        legSwing = Math.sin(timeSec * 13) * Math.min(0.65, spd * 0.09);
        targetBodyPitch = 0.14;
        targetBodyY = Math.abs(Math.sin(timeSec * 13)) * 0.06;
        rArmX = -0.4 + legSwing * 0.4;
        lArmX = -0.4 - legSwing * 0.4;
      } else if (state === 'Jump') {
        targetBodyPitch = fighter.velocity.y > 0 ? -0.1 : 0.18;
        targetScaleY = fighter.velocity.y > 0 ? 1.07 : 0.94;
        rArmX = -0.9;
        lArmX = -0.9;
      } else if (state === 'Dash') {
        targetBodyPitch = 0.42;
        targetScaleY = 0.9;
        rArmX = 0.65;
        lArmX = 0.65;
      } else if (state === 'ShadowStep') {
        targetBodyPitch = 0.48;
        targetScaleY = 1.12;
        rArmX = 0.85;
        lArmX = 0.85;
      } else if (state === 'Block') {
        targetBodyPitch = -0.08;
        targetScaleY = 0.93;
        rArmX = -1.05;
        rArmY = 0.45;
        lArmX = -1.05;
        lArmY = -0.45;
        if (fighter.isParryWindowActive()) {
          shieldHex = 0xfbbf24;
          shieldOpacity = 0.68;
          this.guardShield.rotation.z = timeSec * 5.2;
        } else {
          shieldHex = 0x38bdf8;
          shieldOpacity = fighter.blockstunFrames > 0 ? 0.52 : 0.28;
          this.guardShield.rotation.z = timeSec * 1.4;
        }
      } else if (state === 'Attack' && fighter.currentMove) {
        const m = fighter.currentMove;
        const total = m.startup + m.active + m.recovery;
        const p = THREE.MathUtils.clamp(sf / Math.max(1, total), 0, 1);
        const activePulse = sf >= m.startup && sf < m.startup + m.active ? 1 : 0;

        if (m.anim === 'bow_shot' || m.anim === 'bow_power') {
          targetBodyYaw = -0.55;
          lArmX = -1.45;
          rArmX = sf < m.startup ? -1.4 : -0.6;
          rArmY = sf < m.startup ? -0.4 : 0.3;
        } else if (m.anim === 'spear_thrust' || m.anim === 'spear_impale') {
          targetBodyPitch = 0.25;
          rArmX = sf < m.startup ? -0.6 : -1.58;
          targetBodyYaw = sf < m.startup ? -0.35 : 0.25;
        } else if (m.anim === 'shield_bash') {
          targetBodyPitch = 0.32;
          lArmX = -1.5;
          lArmY = activePulse ? 0.4 : -0.4;
          targetBodyYaw = activePulse ? -0.45 : 0.25;
        } else if (m.anim === 'dual_cross') {
          const swing = Math.sin(p * Math.PI);
          rArmX = -1.35;
          lArmX = -1.35;
          rArmY = -0.9 + swing * 1.8;
          lArmY = 0.9 - swing * 1.8;
          targetBodyPitch = 0.24;
        } else if (m.anim === 'heavy_cleave' || m.anim === 'haymaker') {
          const swing = sf < m.startup ? -2.3 : -0.2;
          rArmX = swing;
          targetBodyPitch = sf < m.startup ? -0.2 : 0.38;
          targetBodyYaw = sf < m.startup ? -0.5 : 0.55;
        } else if (m.anim === 'spin_finisher') {
          targetBodyYaw = p * Math.PI * 2;
          rArmX = -1.35;
          lArmX = -1.1;
        } else if (m.anim === 'slash_l' || m.anim === 'jab_l') {
          const s = Math.sin(p * Math.PI);
          lArmX = -1.45;
          lArmY = -0.7 + s * 1.4;
          targetBodyYaw = -0.35 + s * 0.7;
        } else {
          const s = Math.sin(p * Math.PI);
          rArmX = -1.45;
          rArmY = 0.7 - s * 1.4;
          targetBodyYaw = 0.35 - s * 0.7;
        }
      } else if (state === 'Hitstun') {
        targetBodyPitch = -0.38;
        targetBodyYaw = Math.sin(sf * 1.6) * 0.16;
        rArmX = -0.1;
        lArmX = -0.1;
      } else if (state === 'Knockdown' || state === 'KO') {
        targetBodyPitch = -Math.PI * 0.46;
        targetBodyY = -0.25;
        rArmX = -0.5;
        lArmX = -0.5;
      }
    }

    if (this.parryFlashTimer > 0) {
      shieldHex = 0xfef08a;
      shieldOpacity = Math.max(shieldOpacity, 0.82);
    }

    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, targetBodyPitch, 0.28);
    this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, targetBodyYaw, 0.28);
    this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, targetBodyY, 0.25);
    this.bodyPivot.scale.y = THREE.MathUtils.lerp(this.bodyPivot.scale.y, targetScaleY, 0.25);

    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, rArmX, 0.32);
    this.rightArmPivot.rotation.y = THREE.MathUtils.lerp(this.rightArmPivot.rotation.y, rArmY, 0.32);
    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, lArmX, 0.32);
    this.leftArmPivot.rotation.y = THREE.MathUtils.lerp(this.leftArmPivot.rotation.y, lArmY, 0.32);

    this.leftLeg.rotation.x = legSwing;
    this.rightLeg.rotation.x = -legSwing;

    const sMat = this.guardShield.material as THREE.MeshBasicMaterial;
    sMat.color.setHex(shieldHex);
    sMat.opacity = THREE.MathUtils.lerp(sMat.opacity, shieldOpacity, 0.38);
    this.guardShield.visible = sMat.opacity > 0.02;
  }

  dispose(): void {
    this.clearGroup(this.armorGroup);
    this.clearGroup(this.decoGroup);
    this.clearGroup(this.rightWeaponGroup);
    this.clearGroup(this.leftWeaponGroup);
    for (const g of this.afterimages) {
      this.scene.remove(g.mesh);
      g.mesh.geometry.dispose();
      (g.mesh.material as THREE.Material).dispose();
    }
    this.afterimages.length = 0;
    this.scene.remove(this.root);
  }
}
