import * as THREE from 'three';
import { CAMERA_MODES } from '../data/gameData';
import { CameraMode } from '../types';
import type { Fighter } from '../fighter/Fighter';

const _toOpp = new THREE.Vector3();
const _right = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _line = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _desiredPos2 = new THREE.Vector3();
const _desiredLook2 = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

export class CameraDirector {
  public camera: THREE.PerspectiveCamera;
  public cameraP2: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  public preferredMode: CameraMode = '3RD_PERSON_P1';
  public activeMode: CameraMode | 'INTRO_CUTSCENE' = '3RD_PERSON_P1';
  private introTimer = 0;
  private introDuration = 1.2;

  private userYawOffset = 0;
  private userPitchOffset = 0;
  private isDragging = false;
  private lastMouse = { x: 0, y: 0 };

  private shakeAmount = 0;
  private shakeTime = 0;

  private orbitAngle = 0;
  private camPosP1 = new THREE.Vector3(-9, 3.8, 3);
  private camLookP1 = new THREE.Vector3(0, 1.3, 0);
  private camPosP2 = new THREE.Vector3(9, 3.8, -3);
  private camLookP2 = new THREE.Vector3(0, 1.3, 0);

  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: () => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onDblClickBound: () => void;

  constructor(
    cameraP1: THREE.PerspectiveCamera,
    cameraP2: THREE.PerspectiveCamera,
    domElement: HTMLElement
  ) {
    this.camera = cameraP1;
    this.cameraP2 = cameraP2;
    this.domElement = domElement;

    this.onMouseDownBound = (e: MouseEvent) => {
      this.isDragging = true;
      this.lastMouse.x = e.clientX;
      this.lastMouse.y = e.clientY;
    };
    this.onMouseUpBound = () => {
      this.isDragging = false;
    };
    this.onMouseMoveBound = (e: MouseEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.lastMouse.x = e.clientX;
      this.lastMouse.y = e.clientY;
      this.userYawOffset -= dx * 0.0055;
      this.userPitchOffset = THREE.MathUtils.clamp(
        this.userPitchOffset + dy * 0.004,
        -0.35,
        0.55
      );
    };
    this.onDblClickBound = () => this.resetUserOffset();

    this.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.domElement.addEventListener('dblclick', this.onDblClickBound);
  }

  dispose(): void {
    this.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.domElement.removeEventListener('dblclick', this.onDblClickBound);
  }

  resetUserOffset(): void {
    this.userYawOffset = 0;
    this.userPitchOffset = 0;
  }

  setPreferredMode(mode: CameraMode): void {
    if (!CAMERA_MODES.includes(mode)) return;
    this.preferredMode = mode;
    if (this.activeMode !== 'INTRO_CUTSCENE') {
      this.activeMode = mode;
    }
  }

  isSplitScreen(): boolean {
    return this.activeMode === 'SPLIT_3RD_PERSON';
  }

  triggerShake(amount = 0.2, duration = 0.16): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  beginIntroCamera(durationSec = 1.25): void {
    this.activeMode = 'INTRO_CUTSCENE';
    this.introDuration = durationSec;
    this.introTimer = 0;
  }

  endIntroCamera(): void {
    this.activeMode = this.preferredMode;
  }

  playIntroSequence(durationSec = 1.15): Promise<void> {
    this.beginIntroCamera(durationSec);
    return new Promise((resolve) => {
      window.setTimeout(() => {
        this.endIntroCamera();
        resolve();
      }, durationSec * 1000);
    });
  }

  private computeThirdPerson(
    self: Fighter,
    opp: Fighter,
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
    yawBias = 0
  ): void {
    _toOpp.subVectors(opp.position, self.position);
    _toOpp.y = 0;
    if (_toOpp.lengthSq() < 0.001) {
      _toOpp.set(Math.sin(self.yaw), 0, Math.cos(self.yaw));
    } else {
      _toOpp.normalize();
    }

    if (Math.abs(yawBias) > 0.001) {
      _toOpp.applyAxisAngle(_upAxis, yawBias);
    }

    _right.set(-_toOpp.z, 0, _toOpp.x);
    const distBehind = 5.4;
    const shoulderRight = 1.15;
    const camHeight = 2.75 + this.userPitchOffset * 2.4;

    outPos
      .copy(self.position)
      .addScaledVector(_toOpp, -distBehind)
      .addScaledVector(_right, shoulderRight);
    outPos.y = Math.max(1.25, self.position.y + camHeight);

    outLook.lerpVectors(self.position, opp.position, 0.58);
    outLook.y = Math.max(1.1, (self.position.y + opp.position.y) * 0.5 + 1.25);
  }

  update(
    dt: number,
    p1: Fighter,
    p2: Fighter,
    menuOpen = false,
    studioTarget: Fighter | null = null,
    entryPreviewing = false
  ): void {
    this.orbitAngle += dt * 0.25;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      shakeX = (Math.random() - 0.5) * this.shakeAmount;
      shakeY = (Math.random() - 0.5) * this.shakeAmount;
      if (this.shakeTime <= 0) this.shakeAmount = 0;
    }

    const smooth = 1 - Math.exp(-8.5 * dt);

    // Character Studio close-up framing (pulls back during live Entry Preview)
    if (menuOpen && studioTarget) {
      const dist = entryPreviewing ? 8.2 : 4.8;
      const height = entryPreviewing ? 3.2 : 1.95;
      const yaw = studioTarget.yaw + 0.52 + this.userYawOffset;
      const offsetRight = entryPreviewing ? 0.6 : 1.3;
      _desiredPos.set(
        studioTarget.position.x + Math.sin(yaw) * dist + Math.cos(yaw) * offsetRight,
        studioTarget.position.y + height + this.userPitchOffset * 1.6,
        studioTarget.position.z + Math.cos(yaw) * dist - Math.sin(yaw) * offsetRight
      );
      _desiredLook.set(
        studioTarget.position.x + Math.cos(yaw) * (entryPreviewing ? 0 : 0.7),
        studioTarget.position.y + (entryPreviewing ? 1.55 : 1.28),
        studioTarget.position.z - Math.sin(yaw) * (entryPreviewing ? 0 : 0.7)
      );
      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (menuOpen || this.activeMode === 'SPECTATOR_ORBIT') {
      const r = menuOpen ? 16.5 : 18.5;
      const ang = this.orbitAngle + this.userYawOffset;
      _desiredPos.set(Math.cos(ang) * r, 7.0 + this.userPitchOffset * 4, Math.sin(ang) * r);
      _desiredLook.set(0, 1.35, 0);
      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (this.activeMode === 'INTRO_CUTSCENE') {
      this.introTimer += dt;
      const t = THREE.MathUtils.clamp(this.introTimer / Math.max(0.1, this.introDuration), 0, 1);
      const ang = THREE.MathUtils.lerp(-0.95, 0.35, t);
      _mid.addVectors(p1.position, p2.position).multiplyScalar(0.5);
      _desiredPos.set(_mid.x + Math.sin(ang) * 12.2, 4.4, _mid.z + Math.cos(ang) * 12.2);
      _desiredLook.set(_mid.x, 1.5, _mid.z);
      this.camPosP1.lerp(_desiredPos, 1 - Math.exp(-6 * dt));
      this.camLookP1.lerp(_desiredLook, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.camPosP1);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (this.activeMode === 'DYNAMIC_ARENA') {
      _mid.addVectors(p1.position, p2.position).multiplyScalar(0.5);
      const sep = p1.position.distanceTo(p2.position);
      _line.subVectors(p2.position, p1.position);
      _line.y = 0;
      if (_line.lengthSq() < 0.01) _line.set(1, 0, 0);
      _line.normalize();

      _perp.set(-_line.z, 0, _line.x);
      _perp.applyAxisAngle(_upAxis, this.userYawOffset);
      const zoomDist = THREE.MathUtils.clamp(7.5 + sep * 0.72, 8.5, 19.5);
      const height = THREE.MathUtils.clamp(3.6 + sep * 0.24 + this.userPitchOffset * 4, 2.4, 11.0);

      _desiredPos.copy(_mid).addScaledVector(_perp, zoomDist);
      _desiredPos.y = height;
      _desiredLook.set(_mid.x, 1.35 + (p1.position.y + p2.position.y) * 0.2, _mid.z);

      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (this.activeMode === '3RD_PERSON_P1') {
      this.computeThirdPerson(p1, p2, _desiredPos, _desiredLook, this.userYawOffset);
      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (this.activeMode === '3RD_PERSON_P2') {
      this.computeThirdPerson(p2, p1, _desiredPos, _desiredLook, this.userYawOffset);
      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);
      return;
    }

    if (this.activeMode === 'SPLIT_3RD_PERSON') {
      this.computeThirdPerson(p1, p2, _desiredPos, _desiredLook, this.userYawOffset);
      this.camPosP1.lerp(_desiredPos, smooth);
      this.camLookP1.lerp(_desiredLook, smooth);
      this.camera.position.set(this.camPosP1.x + shakeX, this.camPosP1.y + shakeY, this.camPosP1.z);
      this.camera.lookAt(this.camLookP1);

      this.computeThirdPerson(p2, p1, _desiredPos2, _desiredLook2, -this.userYawOffset);
      this.camPosP2.lerp(_desiredPos2, smooth);
      this.camLookP2.lerp(_desiredLook2, smooth);
      this.cameraP2.position.set(this.camPosP2.x + shakeX, this.camPosP2.y + shakeY, this.camPosP2.z);
      this.cameraP2.lookAt(this.camLookP2);
    }
  }
}
