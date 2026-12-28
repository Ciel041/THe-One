import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ARMOR_ORDER,
  CAMERA_MODES,
  FIXED_DT,
  generateRoomCode,
  getColorway,
  MAX_SPECTATORS,
  STYLE_ORDER,
} from '../data/gameData';
import {
  ArenaId,
  CalloutEvent,
  CameraMode,
  CombatStyleId,
  DecoId,
  EngineSnapshot,
  EntryAnimationId,
  FighterHudSnapshot,
  LocalRole,
  MenuPage,
  MoveData,
  RoomState,
} from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { InputHandler } from '../input/InputHandler';
import { ArenaStage } from '../stage/ArenaStage';
import { CameraDirector } from '../camera/CameraDirector';
import { HitboxSystem } from '../combat/HitboxSystem';
import { AbilitySpawner, ActiveProjectile } from '../combat/AbilitySpawner';
import { ImpactVFXPool } from '../vfx/ImpactVFXPool';
import { EntryAnimationController } from '../entry/EntryAnimationController';
import { PlayerStatsManager } from '../stats/PlayerStatsManager';
import { Fighter } from '../fighter/Fighter';
import { MatchFlowManager } from '../flow/MatchFlowManager';

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function hexToCss(hex: number): string {
  return '#' + hex.toString(16).padStart(6, '0');
}

export class ArenaFighterEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: EngineSnapshot) => void;
  private isSoftwareGl: boolean;

  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTex: THREE.Texture;
  private camera: THREE.PerspectiveCamera;
  private cameraP2: THREE.PerspectiveCamera;

  public sound: SoundEngine;
  public inputHandler: InputHandler;
  public stage: ArenaStage;
  public cameraDirector: CameraDirector;
  public hitboxSystem: HitboxSystem;
  public abilitySpawner: AbilitySpawner;
  public vfx: ImpactVFXPool;
  public entryController: EntryAnimationController;
  public statsManager: PlayerStatsManager;
  public fighters: [Fighter, Fighter];
  public matchFlow: MatchFlowManager;

  public menuOpen = true;
  public menuPage: MenuPage = 'title';
  public studioPlayerIndex: 0 | 1 = 0;
  public localRole: LocalRole = 'HOST';
  public room: RoomState;
  private toast: { text: string; warn: boolean } | null = null;
  private toastTimeout: number | null = null;
  private callouts: CalloutEvent[] = [];
  private nextCalloutId = 1;
  private webglError: string | null = null;

  private channel: BroadcastChannel | null = null;
  private accumulator = 0;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private hitstopFrames = 0;
  private frameId = 0;
  private destroyed = false;
  private lastEmitTime = 0;

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, onSnapshot: (snap: EngineSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Zero-dependency studio environment map for crisp metallic armor/weapon reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 180);
    this.cameraP2 = new THREE.PerspectiveCamera(56, 1, 0.1, 180);

    this.sound = new SoundEngine();
    this.inputHandler = new InputHandler();
    this.stage = new ArenaStage(this.scene, this.renderer, 'aether_ring');
    this.cameraDirector = new CameraDirector(this.camera, this.cameraP2, this.container);
    this.hitboxSystem = new HitboxSystem(this.scene);
    this.abilitySpawner = new AbilitySpawner(this.scene, this.hitboxSystem);
    this.vfx = new ImpactVFXPool(this.scene);
    this.entryController = new EntryAnimationController(this.sound, this.vfx);
    this.statsManager = new PlayerStatsManager();

    this.room = {
      code: generateRoomCode(),
      hostName: 'Host_Player',
      challengerName: 'Sparring Bot',
      challengerJoined: false,
      spectators: [],
      arenaId: 'aether_ring',
      cameraMode: '3RD_PERSON_P1',
      p2Ctrl: 'bot',
      roundsToWin: 2,
      roundDuration: 99,
      p1Style: 'vanguard',
      p1Armor: 'light',
      p1Colorway: 'sovereign_sky',
      p1Deco: 'halo',
      p1Entry: 'skyfall_drop',
      p2Style: 'archer',
      p2Armor: 'medium',
      p2Colorway: 'crimson_reign',
      p2Deco: 'cloak',
      p2Entry: 'shadow_warp',
    };

    const onShadowStep = (f: Fighter, from: THREE.Vector3, to: THREE.Vector3) => {
      this.vfx.spawnShadowRing(from, 0x7c3aed);
      this.vfx.spawnShadowRing(to, f.rig.accentHex);
      this.pushCallout('SHADOW STEP', 'violet', f.index);
      if (f.index === 0 && !this.inputHandler.p1BotEnabled && this.localRole !== 'SPECTATOR') {
        this.statsManager.recordShadowStep();
      }
    };

    const p1 = new Fighter({
      index: 0,
      name: 'P1',
      colorwayId: this.room.p1Colorway,
      styleId: this.room.p1Style,
      armorId: this.room.p1Armor,
      decoId: this.room.p1Deco,
      entryId: this.room.p1Entry,
      scene: this.scene,
      sound: this.sound,
      abilitySpawner: this.abilitySpawner,
      onShadowStep,
    });
    const p2 = new Fighter({
      index: 1,
      name: 'P2',
      colorwayId: this.room.p2Colorway,
      styleId: this.room.p2Style,
      armorId: this.room.p2Armor,
      decoId: this.room.p2Deco,
      entryId: this.room.p2Entry,
      scene: this.scene,
      sound: this.sound,
      abilitySpawner: this.abilitySpawner,
      onShadowStep,
    });
    p1.opponent = p2;
    p2.opponent = p1;
    p1.resetForRound(new THREE.Vector3(-4.5, 0, 0), Math.PI / 2);
    p2.resetForRound(new THREE.Vector3(4.5, 0, 0), -Math.PI / 2);
    this.fighters = [p1, p2];

    this.matchFlow = new MatchFlowManager({
      fighters: this.fighters,
      cameraDirector: this.cameraDirector,
      abilitySpawner: this.abilitySpawner,
      entryController: this.entryController,
      statsManager: this.statsManager,
      sound: this.sound,
    });

    // Optional cross-tab room sync
    try {
      this.channel =
        typeof BroadcastChannel !== 'undefined'
          ? new BroadcastChannel('the_one_room_v1')
          : null;
      if (this.channel) {
        this.channel.onmessage = (ev) => this.onBroadcast(ev.data);
      }
    } catch {
      this.channel = null;
    }

    // Bind WebGL context loss safety
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglError = 'WebGL rendering context was interrupted. Attempting to restore...';
      this.emitSnapshot(true);
    };
    this.onContextRestoredBound = () => {
      this.webglError = null;
      this.emitSnapshot(true);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.onResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onResizeBound);

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (this.inputHandler.isTypingInInput(e.target)) return;
      if (e.code === 'KeyB') {
        this.toggleDebug();
      } else if (e.code === 'KeyV') {
        this.cycleCameraMode();
      } else if (e.code === 'KeyM') {
        if (this.menuOpen) this.launchMatch();
        else this.openMenu('hub');
      } else if (e.code === 'KeyR' && !this.menuOpen) {
        this.restartMatch();
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyRoomToSimulation();
    this.handleResize();
    this.emitSnapshot(true);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.cameraP2.aspect = aspect;
    this.cameraP2.updateProjectionMatrix();
  }

  private broadcastSync(): void {
    if (this.channel) {
      try {
        this.channel.postMessage({ type: 'ROOM_SYNC', room: this.room });
      } catch {
        // Ignore channel errors
      }
    }
  }

  private onBroadcast(msg: { type?: string; room?: RoomState } | null): void {
    if (!msg || msg.type !== 'ROOM_SYNC' || !msg.room) return;
    if (msg.room.code === this.room.code) {
      this.room = { ...this.room, ...msg.room };
      this.applyRoomToSimulation();
      this.emitSnapshot(true);
    }
  }

  private pushCallout(text: string, color: CalloutEvent['color'], playerIndex: number): void {
    const id = this.nextCalloutId++;
    this.callouts = [...this.callouts.slice(-3), { id, text, color, playerIndex }];
    this.emitSnapshot(true);
    window.setTimeout(() => {
      this.callouts = this.callouts.filter((c) => c.id !== id);
      if (!this.destroyed) this.emitSnapshot(true);
    }, 760);
  }

  setToast(text: string, warn = false): void {
    if (this.toastTimeout) window.clearTimeout(this.toastTimeout);
    this.toast = { text, warn };
    this.emitSnapshot(true);
    this.toastTimeout = window.setTimeout(() => {
      this.toast = null;
      if (!this.destroyed) this.emitSnapshot(true);
    }, 3400);
  }

  // ---- Menu & Lobby Actions ----
  setMenuPage(page: MenuPage): void {
    this.menuPage = page;
    this.menuOpen = true;
    this.cameraDirector.resetUserOffset();
    if (page !== 'character') {
      this.entryController.cancelAll();
      this.fighters[0].resetForRound(new THREE.Vector3(-4.5, 0, 0), Math.PI / 2);
      this.fighters[1].resetForRound(new THREE.Vector3(4.5, 0, 0), -Math.PI / 2);
    } else {
      // Position studio showcase nicely facing outward
      this.fighters[0].resetForRound(new THREE.Vector3(-2.6, 0, 0), 0.25);
      this.fighters[1].resetForRound(new THREE.Vector3(2.6, 0, 0), -0.25);
    }
    this.emitSnapshot(true);
  }

  setStudioPlayer(idx: 0 | 1): void {
    this.studioPlayerIndex = idx;
    this.cameraDirector.resetUserOffset();
    this.emitSnapshot(true);
  }

  openMenu(page: MenuPage = 'hub'): void {
    this.menuOpen = true;
    this.menuPage = page;
    this.matchFlow.pauseForMenu();
    this.abilitySpawner.clearAll();
    this.vfx.clear();
    this.setMenuPage(page);
  }

  launchMatch(): void {
    this.sound.ensureContext();
    this.entryController.cancelAll();
    this.menuOpen = false;
    this.applyRoomToSimulation();
    this.matchFlow.startMatch();
    this.emitSnapshot(true);
  }

  restartMatch(): void {
    this.sound.ensureContext();
    this.entryController.cancelAll();
    if (this.menuOpen) this.launchMatch();
    else {
      this.matchFlow.startMatch();
      this.emitSnapshot(true);
    }
  }

  updateRoom(patch: Partial<RoomState>): void {
    this.room = { ...this.room, ...patch };
    if (patch.p2Ctrl) {
      this.room.challengerName =
        patch.p2Ctrl === 'bot' ? 'Sparring Bot' : this.room.challengerJoined ? this.room.challengerName : 'Local Player 2';
    }
    this.applyRoomToSimulation();
    this.broadcastSync();
    this.emitSnapshot(true);
  }

  createNewRoomCode(): void {
    this.room = {
      ...this.room,
      code: generateRoomCode(),
      spectators: [],
      challengerJoined: false,
      challengerName: this.room.p2Ctrl === 'bot' ? 'Sparring Bot' : 'Local Player 2',
    };
    this.localRole = 'HOST';
    this.applyRoomToSimulation();
    this.setToast(`Created new room ${this.room.code}.`);
    this.emitSnapshot(true);
  }

  addSpectator(name: string): boolean {
    const clean = name.trim() || `Spectator_${this.room.spectators.length + 1}`;
    if (this.room.spectators.length >= MAX_SPECTATORS) {
      this.setToast(`Spectator limit reached (${MAX_SPECTATORS}/${MAX_SPECTATORS}).`, true);
      return false;
    }
    this.room = { ...this.room, spectators: [...this.room.spectators, clean] };
    this.broadcastSync();
    this.setToast(`${clean} joined as Spectator (${this.room.spectators.length}/${MAX_SPECTATORS}).`);
    this.emitSnapshot(true);
    return true;
  }

  removeSpectator(idx: number): void {
    const next = [...this.room.spectators];
    const removed = next.splice(idx, 1)[0];
    this.room = { ...this.room, spectators: next };
    this.broadcastSync();
    if (removed) this.setToast(`Removed spectator ${removed}.`);
    this.emitSnapshot(true);
  }

  joinAsChallenger(code: string, name: string): void {
    const cleanCode = code.trim().toUpperCase() || this.room.code;
    const cleanName = name.trim() || 'Challenger_01';
    this.localRole = 'CHALLENGER';
    this.room = {
      ...this.room,
      code: cleanCode,
      challengerName: cleanName,
      challengerJoined: true,
      p2Ctrl: 'local',
      cameraMode:
        this.room.cameraMode === '3RD_PERSON_P1'
          ? 'SPLIT_3RD_PERSON'
          : this.room.cameraMode,
    };
    this.applyRoomToSimulation();
    this.broadcastSync();
    this.setMenuPage('lobby');
    this.setToast(`Joined ${cleanCode} as Challenger (${cleanName}).`);
  }

  joinAsSpectator(code: string, name: string): void {
    const cleanCode = code.trim().toUpperCase() || this.room.code;
    const cleanName = name.trim() || `Spec_${this.room.spectators.length + 1}`;
    this.room = { ...this.room, code: cleanCode };
    if (!this.addSpectator(cleanName)) return;
    this.localRole = 'SPECTATOR';
    this.room = { ...this.room, cameraMode: 'SPECTATOR_ORBIT' };
    this.applyRoomToSimulation();
    this.setMenuPage('lobby');
  }

  previewEntryAnimation(playerIndex: 0 | 1): void {
    this.sound.ensureContext();
    const fighter = this.fighters[playerIndex];
    const entryId: EntryAnimationId =
      playerIndex === 0 ? this.room.p1Entry : this.room.p2Entry;
    this.entryController.play(fighter, entryId, fighter.position, fighter.yaw);
    this.emitSnapshot(true);
  }

  resetStats(): void {
    this.statsManager.reset();
    this.setToast('Player statistics cleared.');
    this.emitSnapshot(true);
  }

  // ---- Toolbar Actions ----
  cycleCameraMode(): void {
    const idx = CAMERA_MODES.indexOf(this.cameraDirector.preferredMode);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.room = { ...this.room, cameraMode: next };
    this.cameraDirector.setPreferredMode(next);
    this.emitSnapshot(true);
  }

  toggleDebug(): void {
    const next = !this.hitboxSystem.debugVisible;
    this.hitboxSystem.setDebugVisible(next);
    this.emitSnapshot(true);
  }

  toggleP2Bot(): void {
    const nextBot = !this.inputHandler.p2BotEnabled;
    this.inputHandler.p2BotEnabled = nextBot;
    this.room = {
      ...this.room,
      p2Ctrl: nextBot ? 'bot' : 'local',
      challengerName: nextBot ? 'Sparring Bot' : 'Local Player 2',
    };
    this.emitSnapshot(true);
  }

  cycleFighterStyle(idx: 0 | 1): void {
    const f = this.fighters[idx];
    const next = STYLE_ORDER[(STYLE_ORDER.indexOf(f.combatStyle.id) + 1) % STYLE_ORDER.length];
    if (idx === 0) this.room = { ...this.room, p1Style: next };
    else this.room = { ...this.room, p2Style: next };
    f.loadCombatStyle(next, false);
    this.emitSnapshot(true);
  }

  cycleFighterArmor(idx: 0 | 1): void {
    const f = this.fighters[idx];
    const next = ARMOR_ORDER[(ARMOR_ORDER.indexOf(f.armorSet.id) + 1) % ARMOR_ORDER.length];
    if (idx === 0) this.room = { ...this.room, p1Armor: next };
    else this.room = { ...this.room, p2Armor: next };
    f.loadArmorSet(next, false);
    this.emitSnapshot(true);
  }

  toggleAudio(): void {
    this.sound.enabled = !this.sound.enabled;
    this.emitSnapshot(true);
  }

  resetCameraOffset(): void {
    this.cameraDirector.resetUserOffset();
  }

  private applyRoomToSimulation(): void {
    const [f1, f2] = this.fighters;
    const refill = this.menuOpen;

    f1.loadCombatStyle(this.room.p1Style, refill);
    f1.loadArmorSet(this.room.p1Armor, refill);
    f1.loadColorway(this.room.p1Colorway);
    f1.loadDeco(this.room.p1Deco);
    f1.loadEntry(this.room.p1Entry);

    f2.loadCombatStyle(this.room.p2Style, refill);
    f2.loadArmorSet(this.room.p2Armor, refill);
    f2.loadColorway(this.room.p2Colorway);
    f2.loadDeco(this.room.p2Deco);
    f2.loadEntry(this.room.p2Entry);

    this.stage.loadArena(this.room.arenaId as ArenaId);
    this.cameraDirector.setPreferredMode(this.room.cameraMode as CameraMode);

    const isSpec = this.localRole === 'SPECTATOR';
    this.inputHandler.p1BotEnabled = isSpec;
    this.inputHandler.p2BotEnabled = isSpec ? true : this.room.p2Ctrl === 'bot';

    this.matchFlow.configure({
      roundsToWin: Number(this.room.roundsToWin),
      roundDuration: Number(this.room.roundDuration),
      spectating: isSpec,
    });
  }

  // ---- Combat Resolution (Includes Parry + Projectile Deflection!) ----
  private handleCombatHit(
    attacker: Fighter,
    defender: Fighter,
    move: MoveData,
    hitPos: THREE.Vector3,
    projectile?: ActiveProjectile
  ): boolean {
    const isProjectile = !!projectile;
    const result = defender.receiveHit(attacker, move, isProjectile);

    if (result.parried) {
      this.hitstopFrames = 8;
      this.cameraDirector.triggerShake(0.24, 0.16);
      this.vfx.spawnParryBurst(hitPos);
      this.pushCallout(isProjectile ? 'DEFLECT!' : 'PARRY!', 'gold', defender.index);

      if (
        defender.index === 0 &&
        !this.inputHandler.p1BotEnabled &&
        this.localRole !== 'SPECTATOR'
      ) {
        this.statsManager.recordPerfectParry();
      }

      // If it was an Archer arrow/projectile, flip ownership & deflect it back!
      if (projectile) {
        this.abilitySpawner.deflectProjectile(projectile, defender);
        return true; // Signal AbilitySpawner NOT to destroy this arrow
      }
      return false;
    }

    attacker.energy = Math.min(
      attacker.effectiveStats.maxEnergy,
      attacker.energy + move.energyGain
    );

    if (result.blocked) {
      this.hitstopFrames = Math.max(2, Math.floor(move.hitstop * 0.65));
      this.cameraDirector.triggerShake(0.11, 0.11);
      this.vfx.spawnHitBurst(hitPos, 0x38bdf8, 0.85);
    } else if (result.guardBreak) {
      this.hitstopFrames = 12;
      this.cameraDirector.triggerShake(0.36, 0.25);
      this.vfx.spawnHitBurst(hitPos, 0xfacc15, 1.5);
      this.pushCallout('GUARD BREAK', 'amber', defender.index);
    } else {
      this.hitstopFrames = result.ko ? 16 : move.hitstop;
      const shakeAmt = result.ko ? 0.45 : move.causesKnockdown ? 0.3 : 0.14;
      this.cameraDirector.triggerShake(shakeAmt, result.ko ? 0.32 : 0.16);
      this.vfx.spawnHitBurst(
        hitPos,
        move.causesKnockdown ? 0xf97316 : 0xffffff,
        move.causesKnockdown ? 1.35 : 0.95
      );
    }
    return false;
  }

  private resolvePushboxes(): void {
    const [f1, f2] = this.fighters;
    if (f1.fsm.currentName === 'ShadowStep' || f2.fsm.currentName === 'ShadowStep') return;
    const dx = f2.position.x - f1.position.x;
    const dz = f2.position.z - f1.position.z;
    const dist = Math.hypot(dx, dz);
    const minSep = f1.hurtboxRadius + f2.hurtboxRadius;
    if (dist < minSep && Math.abs(f1.position.y - f2.position.y) < 1.65) {
      const nx = dist > 0.0001 ? dx / dist : 1;
      const nz = dist > 0.0001 ? dz / dist : 0;
      const overlap = (minSep - dist) * 0.5;
      f1.position.x -= nx * overlap;
      f1.position.z -= nz * overlap;
      f2.position.x += nx * overlap;
      f2.position.z += nz * overlap;
    }
  }

  private fixedStep(): void {
    if (this.menuOpen) return;

    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return;
    }

    const locked = this.matchFlow.controlsLocked;
    const inp1 = this.inputHandler.getInput(0, this.fighters[0], this.fighters[1], locked);
    const inp2 = this.inputHandler.getInput(1, this.fighters[1], this.fighters[0], locked);

    this.fighters[0].stepSimulation(inp1);
    this.fighters[1].stepSimulation(inp2);
    this.resolvePushboxes();

    this.hitboxSystem.evaluate(this.fighters, (attacker, defender, move, hitPos) => {
      this.handleCombatHit(attacker, defender, move, hitPos);
    });

    this.abilitySpawner.update(FIXED_DT, this.fighters, (attacker, defender, move, hitPos, proj) => {
      return this.handleCombatHit(attacker, defender, move, hitPos, proj);
    });

    this.matchFlow.step(FIXED_DT);
  }

  private renderScene(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const split = !this.menuOpen && this.cameraDirector.isSplitScreen();

    if (split) {
      const halfW = Math.floor(w / 2);
      this.renderer.setScissorTest(true);

      this.camera.aspect = halfW / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setViewport(0, 0, halfW, h);
      this.renderer.setScissor(0, 0, halfW, h);
      this.renderer.render(this.scene, this.camera);

      this.cameraP2.aspect = (w - halfW) / h;
      this.cameraP2.updateProjectionMatrix();
      this.renderer.setViewport(halfW, 0, w - halfW, h);
      this.renderer.setScissor(halfW, 0, w - halfW, h);
      this.renderer.render(this.scene, this.cameraP2);

      this.renderer.setScissorTest(false);
    } else {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private makeFighterSnap(self: Fighter, opp: Fighter, tag: string): FighterHudSnapshot {
    const swatch = getColorway(self.colorwayId);
    return {
      name: `${tag} · ${self.combatStyle.shortName}`,
      styleName: self.combatStyle.shortName,
      weightKg: self.weightProfile.totalKg,
      weightTier: self.weightProfile.tier,
      hp: Math.ceil(self.hp),
      maxHp: self.effectiveStats.maxHp,
      guard: self.guard,
      maxGuard: self.effectiveStats.maxGuard,
      stamina: self.stamina,
      maxStamina: self.effectiveStats.maxStamina,
      energy: self.energy,
      maxEnergy: self.effectiveStats.maxEnergy,
      dashCooldown: self.dashCooldown,
      shadowStepCooldown: self.shadowStepCooldown,
      parryActive: self.isParryWindowActive(),
      comboCount: opp.comboTakenCount,
      fsmState: self.fsm.currentName,
      fsmFrame: self.fsm.stateFrame,
      moveId: self.currentMove?.id ?? null,
      primaryCss: hexToCss(swatch.primaryHex),
      accentCss: hexToCss(swatch.accentHex),
    };
  }

  private emitSnapshot(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastEmitTime < 45) return; // ~22Hz smooth HUD updates
    this.lastEmitTime = now;

    this.onSnapshot({
      menuOpen: this.menuOpen,
      menuPage: this.menuPage,
      localRole: this.localRole,
      room: { ...this.room },
      p1: this.makeFighterSnap(this.fighters[0], this.fighters[1], 'P1'),
      p2: this.makeFighterSnap(this.fighters[1], this.fighters[0], 'P2'),
      roundNumber: this.matchFlow.roundNumber,
      roundsToWin: this.matchFlow.roundsToWin,
      roundWins: [this.matchFlow.roundWins[0], this.matchFlow.roundWins[1]],
      roundTimeRemaining: this.matchFlow.roundTimeRemaining,
      phase: this.matchFlow.phase,
      banner: { ...this.matchFlow.banner },
      debugVisible: this.hitboxSystem.debugVisible,
      soundEnabled: this.sound.enabled,
      splitScreen: !this.menuOpen && this.cameraDirector.isSplitScreen(),
      p2BotEnabled: this.inputHandler.p2BotEnabled,
      preferredCam: this.cameraDirector.preferredMode,
      previewingEntry: this.entryController.isPlaying,
      stats: this.statsManager.getSnapshot(),
      toast: this.toast,
      callouts: this.callouts,
      webglError: this.webglError,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(now: number): void {
    if (this.destroyed) return;
    if (!this.lastFrameTime) this.lastFrameTime = now;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += rawDt;

    this.accumulator += rawDt;
    while (this.accumulator >= FIXED_DT) {
      this.fixedStep();
      this.accumulator -= FIXED_DT;
    }

    const entryActive = this.entryController.isPlaying;
    this.entryController.update(rawDt);

    const animDt = this.hitstopFrames > 0 ? 0 : rawDt;
    this.fighters[0].rig.updateVisuals(this.fighters[0], animDt, this.elapsedTime, entryActive);
    this.fighters[1].rig.updateVisuals(this.fighters[1], animDt, this.elapsedTime, entryActive);
    this.vfx.update(rawDt);

    const studioTarget =
      this.menuOpen && this.menuPage === 'character'
        ? this.fighters[this.studioPlayerIndex]
        : null;
    this.cameraDirector.update(
      rawDt,
      this.fighters[0],
      this.fighters[1],
      this.menuOpen,
      studioTarget,
      entryActive
    );

    this.renderScene();
    this.emitSnapshot(false);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = window.requestAnimationFrame((t) => this.tick(t));
    }
  }

  start(): void {
    this.lastFrameTime = performance.now();
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = window.requestAnimationFrame((t) => this.tick(t));
    }
  }

  dispose(): void {
    this.destroyed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.toastTimeout) window.clearTimeout(this.toastTimeout);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.entryController.cancelAll();
    this.abilitySpawner.clearAll();
    this.vfx.clear();
    this.fighters[0].rig.dispose();
    this.fighters[1].rig.dispose();
    this.stage.dispose();
    this.cameraDirector.dispose();
    this.inputHandler.dispose();
    if (this.channel) this.channel.close();

    this.envTex.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
