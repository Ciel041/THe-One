import * as THREE from 'three';

interface BurstItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
  spinSpeed: number;
}

interface RingItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export class ImpactVFXPool {
  private scene: THREE.Scene;
  private bursts: BurstItem[] = [];
  private rings: RingItem[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnHitBurst(pos: THREE.Vector3, colorHex = 0xffffff, scale = 1.0): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 * scale, 1), mat);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.bursts.push({ mesh, life: 0.24, maxLife: 0.24, growSpeed: 2.3, spinSpeed: 9 });
  }

  spawnParryBurst(pos: THREE.Vector3): void {
    // Golden inner spark burst
    this.spawnHitBurst(pos, 0xfef08a, 1.35);
    this.spawnHitBurst(pos, 0xf59e0b, 1.0);

    // Expanding golden shockwave ring oriented toward camera/upright
    const geo = new THREE.RingGeometry(0.38, 0.56, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(pos);
    ring.rotation.x = Math.PI / 2;
    this.scene.add(ring);
    this.rings.push({ mesh: ring, life: 0.36, maxLife: 0.36, startScale: 0.5, endScale: 4.8 });

    const vertRing = new THREE.Mesh(geo.clone(), mat.clone());
    vertRing.position.copy(pos);
    this.scene.add(vertRing);
    this.rings.push({ mesh: vertRing, life: 0.28, maxLife: 0.28, startScale: 0.6, endScale: 3.4 });
  }

  spawnShadowRing(pos: THREE.Vector3, accentHex = 0x7c3aed): void {
    const geo = new THREE.RingGeometry(0.32, 0.62, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: accentHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, Math.max(0.06, pos.y + 0.08), pos.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.34, maxLife: 0.34, startScale: 0.55, endScale: 3.6 });

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x090b16,
      wireframe: true,
      transparent: true,
      opacity: 0.8,
    });
    const sphere = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), innerMat);
    sphere.position.set(pos.x, pos.y + 1.0, pos.z);
    this.scene.add(sphere);
    this.bursts.push({ mesh: sphere, life: 0.28, maxLife: 0.28, growSpeed: 2.0, spinSpeed: 12 });
  }

  spawnShockwave(pos: THREE.Vector3, colorHex = 0x38bdf8, endScale = 6.0): void {
    const geo = new THREE.RingGeometry(0.4, 0.66, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 0.08, pos.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.45, maxLife: 0.45, startScale: 0.5, endScale });
  }

  update(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      const p = 1 - Math.max(0, b.life / b.maxLife);
      b.mesh.scale.setScalar(1 + p * b.growSpeed);
      b.mesh.rotation.y += dt * b.spinSpeed;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      const easeOut = 1 - Math.pow(1 - p, 2);
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.95);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const b of this.bursts) {
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.bursts.length = 0;
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings.length = 0;
  }
}
