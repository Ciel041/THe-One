import * as THREE from 'three';
import { ARENA_PRESETS, ARENA_RADIUS } from '../data/gameData';
import { ArenaId, ArenaPreset } from '../types';

export class ArenaStage {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private group: THREE.Group;
  private ambientLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private currentArenaId: ArenaId | null = null;
  private activeFloorTex: THREE.CanvasTexture | null = null;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, initialArenaId: ArenaId = 'aether_ring') {
    this.scene = scene;
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.ambientLight = new THREE.HemisphereLight(0x94a3b8, 0x0f172a, 0.95);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
    this.dirLight.position.set(14, 26, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 70;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    const d = 20;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    this.rimLight.position.set(-16, 10, -14);
    this.scene.add(this.rimLight);

    this.loadArena(initialArenaId);
  }

  private clearGroup(): void {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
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
    if (this.activeFloorTex) {
      this.activeFloorTex.dispose();
      this.activeFloorTex = null;
    }
  }

  private createFloorTexture(preset: ArenaPreset): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const base = `#${preset.floorHex.toString(16).padStart(6, '0')}`;
    const accent = `#${preset.gridMain.toString(16).padStart(6, '0')}`;
    const sub = `#${preset.gridSub.toString(16).padStart(6, '0')}`;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial depth vignette
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.52
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp radial stone/conduit rings
    ctx.strokeStyle = sub;
    ctx.lineWidth = 2;
    [0.14, 0.28, 0.42, 0.48].forEach((r) => {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Subtle cross-axis dueling lines
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(a) * size * 0.14, size / 2 + Math.sin(a) * size * 0.14);
      ctx.lineTo(size / 2 + Math.cos(a) * size * 0.49, size / 2 + Math.sin(a) * size * 0.49);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Fine surface grain for tactile grounding
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  loadArena(arenaId: ArenaId): void {
    const preset = ARENA_PRESETS[arenaId] || ARENA_PRESETS.aether_ring;
    if (this.currentArenaId === preset.id) return;
    this.currentArenaId = preset.id;

    this.clearGroup();

    this.scene.background = new THREE.Color(preset.skyHex);
    this.scene.fog = new THREE.FogExp2(preset.fogHex, 0.015);
    this.ambientLight.color.setHex(preset.ambientHex);
    this.dirLight.color.setHex(preset.dirHex);
    this.rimLight.color.setHex(preset.rimHex);

    this.activeFloorTex = this.createFloorTexture(preset);

    // Main 30x30 circular arena floor
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.activeFloorTex,
      roughness: 0.68,
      metalness: 0.22,
    });
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.85, 0.9, 64),
      floorMat
    );
    floor.position.y = -0.45;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Clear ground spacing grid (polygonOffset prevents Z-fighting)
    const grid = new THREE.GridHelper(ARENA_RADIUS * 2, 15, preset.gridMain, preset.gridSub);
    grid.position.y = 0.025;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.36;
    this.group.add(grid);

    // Concentric spacing rings
    [5, 10, ARENA_RADIUS - 0.15].forEach((radius, idx) => {
      const ringGeo = new THREE.RingGeometry(radius - 0.08, radius + 0.08, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: idx === 2 ? preset.rimHex : preset.gridMain,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: idx === 2 ? 0.92 : 0.32,
          depthWrite: false,
        })
      );
      ring.position.y = 0.032;
      this.group.add(ring);
    });

    // Translucent outer boundary rim wall
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS, 1.35, 64, 1, true),
      new THREE.MeshBasicMaterial({
        color: preset.rimHex,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    wall.position.y = 0.68;
    this.group.add(wall);

    // Natural extended ground horizon beneath the ring so it feels anchored in a world
    const outerField = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS + 0.6, ARENA_RADIUS + 42, 48),
      new THREE.MeshStandardMaterial({
        color: preset.theme === 'caldera' ? 0xc2410c : preset.floorHex,
        emissive: preset.theme === 'caldera' ? 0xea580c : 0x000000,
        emissiveIntensity: preset.theme === 'caldera' ? 0.52 : 0,
        roughness: 0.9,
        metalness: 0.1,
      })
    );
    outerField.rotation.x = -Math.PI / 2;
    outerField.position.y = -1.6;
    this.group.add(outerField);

    this.buildThemeLandmarks(preset);
  }

  private buildThemeLandmarks(preset: ArenaPreset): void {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = ARENA_RADIUS + 2.4;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      if (preset.theme === 'aether') {
        const pylon = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 6.8, 0.95),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.28 })
        );
        pylon.position.set(x, 3.0, z);
        pylon.lookAt(0, 3.0, 0);
        pylon.castShadow = true;
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 5.6, 1.0),
          new THREE.MeshBasicMaterial({ color: preset.rimHex })
        );
        pylon.add(strip);
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, 0.35, 1.3),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.22 })
        );
        cap.position.y = 3.5;
        pylon.add(cap);
        this.group.add(pylon);
      } else if (preset.theme === 'colosseum') {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.62, 0.74, 7.6, 14),
          new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.85, metalness: 0.05 })
        );
        pillar.position.set(x, 3.5, z);
        pillar.castShadow = true;
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.55, 1.75),
          new THREE.MeshStandardMaterial({ color: 0xc9a37e, roughness: 0.78 })
        );
        cap.position.y = 4.0;
        pillar.add(cap);
        const brazier = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.75, 6),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        brazier.position.y = 4.65;
        pillar.add(brazier);
        this.group.add(pillar);
      } else if (preset.theme === 'frost') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.2, 7.2 + (i % 2) * 2.5, 6),
          new THREE.MeshStandardMaterial({
            color: 0x67e8f9,
            emissive: 0x0e7490,
            emissiveIntensity: 0.38,
            roughness: 0.16,
            metalness: 0.42,
          })
        );
        spire.position.set(x, 3.2, z);
        spire.castShadow = true;
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.85, 1.1, 6),
          new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65 })
        );
        base.position.y = -3.1;
        spire.add(base);
        this.group.add(spire);
      } else if (preset.theme === 'caldera') {
        const shard = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.5, 0),
          new THREE.MeshStandardMaterial({
            color: 0x261c1d,
            emissive: 0x9a3412,
            emissiveIntensity: 0.4,
            roughness: 0.82,
          })
        );
        shard.scale.set(1, 2.8, 1);
        shard.position.set(x, 2.7, z);
        shard.castShadow = true;
        this.group.add(shard);
      }
    }

    if (preset.theme === 'aether') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(ARENA_RADIUS + 1.5, 0.16, 10, 64),
        new THREE.MeshBasicMaterial({
          color: preset.rimHex,
          transparent: true,
          opacity: 0.5,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 7.2;
      this.group.add(halo);
    }
  }

  dispose(): void {
    this.clearGroup();
    this.scene.remove(this.group);
    this.scene.remove(this.ambientLight);
    this.scene.remove(this.dirLight);
    this.scene.remove(this.rimLight);
  }
}
