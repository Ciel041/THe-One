import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';
import { AbilitySpawner } from '../combat/AbilitySpawner';
import { CameraDirector } from '../camera/CameraDirector';
import { ENTRY_ANIMATIONS, EntryAnimationController } from '../entry/EntryAnimationController';
import { PlayerStatsManager } from '../stats/PlayerStatsManager';
import type { Fighter } from '../fighter/Fighter';

export interface BannerState {
  visible: boolean;
  title: string;
  sub: string;
  showRematch: boolean;
}

export class MatchFlowManager {
  private fighters: [Fighter, Fighter];
  private cameraDirector: CameraDirector;
  private abilitySpawner: AbilitySpawner;
  private entryController: EntryAnimationController;
  private statsManager: PlayerStatsManager;
  private sound: SoundEngine;

  public roundsToWin = 2;
  public roundDuration = 99;
  public roundNumber = 1;
  public roundWins: [number, number] = [0, 0];
  public roundTimeRemaining = 99;
  public phase: 'Menu' | 'Intro' | 'Fight' | 'RoundEnd' | 'MatchEnd' = 'Menu';
  private phaseTimer = 0;
  public controlsLocked = true;
  public paused = true;
  private runToken = 0;
  private bannerTimeout: number | null = null;
  public spectating = false;

  public banner: BannerState = {
    visible: false,
    title: '',
    sub: '',
    showRematch: false,
  };

  constructor(opts: {
    fighters: [Fighter, Fighter];
    cameraDirector: CameraDirector;
    abilitySpawner: AbilitySpawner;
    entryController: EntryAnimationController;
    statsManager: PlayerStatsManager;
    sound: SoundEngine;
  }) {
    this.fighters = opts.fighters;
    this.cameraDirector = opts.cameraDirector;
    this.abilitySpawner = opts.abilitySpawner;
    this.entryController = opts.entryController;
    this.statsManager = opts.statsManager;
    this.sound = opts.sound;
  }

  configure(opts: { roundsToWin?: number; roundDuration?: number; spectating?: boolean }): void {
    if (opts.roundsToWin) this.roundsToWin = opts.roundsToWin;
    if (opts.roundDuration) this.roundDuration = opts.roundDuration;
    if (opts.spectating !== undefined) this.spectating = opts.spectating;
  }

  showBanner(title: string, sub = '', autoHideSec = 0, showRematch = false): void {
    if (this.bannerTimeout) {
      window.clearTimeout(this.bannerTimeout);
      this.bannerTimeout = null;
    }
    this.banner = { visible: true, title, sub, showRematch };
    if (autoHideSec > 0) {
      this.bannerTimeout = window.setTimeout(() => {
        this.hideBanner();
      }, autoHideSec * 1000);
    }
  }

  hideBanner(): void {
    if (this.bannerTimeout) {
      window.clearTimeout(this.bannerTimeout);
      this.bannerTimeout = null;
    }
    this.banner = { visible: false, title: '', sub: '', showRematch: false };
  }

  pauseForMenu(): void {
    this.runToken++;
    this.paused = true;
    this.controlsLocked = true;
    this.phase = 'Menu';
    this.entryController.cancelAll();
    this.cameraDirector.endIntroCamera();
    this.hideBanner();
  }

  startMatch(): void {
    this.paused = false;
    this.roundNumber = 1;
    this.roundWins = [0, 0];
    this.startRound();
  }

  async startRound(): Promise<void> {
    const token = ++this.runToken;
    this.phase = 'Intro';
    this.controlsLocked = true;
    this.roundTimeRemaining = this.roundDuration;
    this.abilitySpawner.clearAll();
    this.entryController.cancelAll();

    this.fighters[0].resetForRound(new THREE.Vector3(-5.0, 0, 0), Math.PI / 2);
    this.fighters[1].resetForRound(new THREE.Vector3(5.0, 0, 0), -Math.PI / 2);

    const e1 = ENTRY_ANIMATIONS[this.fighters[0].entryId] || ENTRY_ANIMATIONS.skyfall_drop;
    const e2 = ENTRY_ANIMATIONS[this.fighters[1].entryId] || ENTRY_ANIMATIONS.skyfall_drop;
    const duration = Math.max(e1.durationSec, e2.durationSec);

    this.showBanner(`ROUND ${this.roundNumber}`, 'THE ONE · PREPARE FOR COMBAT');
    this.cameraDirector.beginIntroCamera(duration + 0.15);

    // Run decoupled modular Entry Animations before unlocking combat controls
    await this.entryController.playBoth(
      this.fighters[0],
      this.fighters[0].entryId,
      this.fighters[1],
      this.fighters[1].entryId
    );
    if (token !== this.runToken || this.paused) return;

    this.cameraDirector.endIntroCamera();
    this.phase = 'Fight';
    this.controlsLocked = false;
    this.sound.bell();
    this.showBanner(
      'FIGHT!',
      `FIRST TO ${this.roundsToWin} ROUND${this.roundsToWin > 1 ? 'S' : ''}`,
      0.85
    );
  }

  step(dt: number): void {
    if (this.paused) return;

    if (this.phase === 'Fight') {
      this.roundTimeRemaining = Math.max(0, this.roundTimeRemaining - dt);
      const p1Dead = this.fighters[0].hp <= 0;
      const p2Dead = this.fighters[1].hp <= 0;

      if (p1Dead && p2Dead) {
        this.enterRoundEnd(-1, 'DOUBLE K.O.!');
      } else if (p2Dead) {
        this.enterRoundEnd(0, 'K.O.!');
      } else if (p1Dead) {
        this.enterRoundEnd(1, 'K.O.!');
      } else if (this.roundTimeRemaining <= 0) {
        const r1 = this.fighters[0].hp / this.fighters[0].effectiveStats.maxHp;
        const r2 = this.fighters[1].hp / this.fighters[1].effectiveStats.maxHp;
        const win = r1 > r2 ? 0 : r2 > r1 ? 1 : -1;
        this.enterRoundEnd(win, 'TIME OVER');
      }
    } else if (this.phase === 'RoundEnd') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.roundWins[0] >= this.roundsToWin || this.roundWins[1] >= this.roundsToWin) {
          this.phase = 'MatchEnd';
          const winnerIdx = this.roundWins[0] >= this.roundsToWin ? 0 : 1;
          const champ =
            winnerIdx === 0 ? 'PLAYER 1 IS THE ONE' : 'PLAYER 2 IS THE ONE';
          if (!this.spectating) {
            this.statsManager.recordMatchResult(winnerIdx === 0);
          }
          this.showBanner(champ, 'MATCH VICTORY', 0, true);
        } else {
          this.roundNumber++;
          this.startRound();
        }
      }
    }
  }

  private enterRoundEnd(winnerIndex: number, headline: string): void {
    this.phase = 'RoundEnd';
    this.controlsLocked = true;
    this.phaseTimer = 2.0;

    let sub = 'ROUND DRAW';
    if (winnerIndex === 0) {
      this.roundWins[0]++;
      sub = 'PLAYER 1 TAKES THE ROUND';
      if (!this.spectating) this.statsManager.recordRoundKO();
    } else if (winnerIndex === 1) {
      this.roundWins[1]++;
      sub = 'PLAYER 2 TAKES THE ROUND';
      if (!this.spectating) this.statsManager.recordDeath();
    }

    this.showBanner(headline, sub);
  }
}
