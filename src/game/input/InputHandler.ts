import { InputFrame } from '../types';
import type { Fighter } from '../fighter/Fighter';

export function createEmptyInputFrame(): InputFrame {
  return {
    moveX: 0,
    moveY: 0,
    jumpPressed: false,
    lightPressed: false,
    heavyPressed: false,
    dashPressed: false,
    shadowStepPressed: false,
    blockHeld: false,
    blockJustPressed: false,
    magicPressed: false,
  };
}

class SparringAIBrain {
  private timer = 0;
  private strafeDir = 1;
  private comboStep = 0;
  private holdBlockFrames = 0;

  compute(self: Fighter, opponent: Fighter): InputFrame {
    const input = createEmptyInputFrame();
    this.timer++;

    const dist = self.position.distanceTo(opponent.position);
    const isArcher = self.combatStyle.id === 'archer';
    const isSpear = self.combatStyle.id === 'spear';
    const idealMin = isArcher ? 6.0 : isSpear ? 2.4 : 1.7;
    const idealMax = isArcher ? 10.5 : isSpear ? 3.4 : 2.5;

    if (this.timer % 85 === 0) {
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    }

    if (this.holdBlockFrames > 0) {
      this.holdBlockFrames--;
      input.blockHeld = true;
      return input;
    }

    // Defensive reaction when opponent swings nearby (occasional parry, block, or shadow step!)
    if (opponent.fsm.currentName === 'Attack' && dist < (isArcher ? 4.5 : 3.3)) {
      const roll = Math.random();
      if (self.guard > 28 && opponent.fsm.stateFrame === 2 && roll < 0.24) {
        // Attempt a crisp reaction parry
        input.blockHeld = true;
        input.blockJustPressed = true;
        this.holdBlockFrames = 14;
        return input;
      }
      if (self.canShadowStep() && opponent.fsm.stateFrame === 3 && roll > 0.88) {
        input.shadowStepPressed = true;
        return input;
      }
      if (self.guard > 28 && this.timer % 5 !== 0) {
        input.blockHeld = true;
        return input;
      } else if (self.canDash()) {
        input.moveX = this.strafeDir;
        input.dashPressed = true;
        return input;
      }
    }

    // Range positioning
    if (dist > idealMax) {
      input.moveY = 1;
      input.moveX = this.strafeDir * 0.35;
    } else if (dist < idealMin) {
      input.moveY = -1;
      input.moveX = this.strafeDir * 0.6;
    } else {
      input.moveX = this.strafeDir * 0.7;
    }

    // Occasional aggressive Shadow Step flanking
    if (dist > 4.5 && dist < 10.5 && self.canShadowStep() && this.timer % 190 === 0) {
      input.shadowStepPressed = true;
      return input;
    }

    // Offensive mixups
    if (dist <= idealMax + 0.6) {
      if (self.fsm.currentName === 'Attack' && this.comboStep > 0) {
        if (this.timer % 8 === 0) {
          input.lightPressed = true;
          this.comboStep--;
        }
      } else if (this.timer % (isArcher ? 34 : 26) === 0) {
        const r = Math.random();
        if (r < 0.5) {
          input.lightPressed = true;
          this.comboStep = Math.random() < 0.65 ? 2 : 1;
        } else if (r < 0.78) {
          input.heavyPressed = true;
        } else if (r < 0.9 && self.canDash()) {
          input.moveX = this.strafeDir;
          input.dashPressed = true;
        } else {
          input.jumpPressed = true;
        }
      }
    }

    return input;
  }
}

interface PrevButtons {
  jump: boolean;
  light: boolean;
  heavy: boolean;
  dash: boolean;
  shadowStep: boolean;
  block: boolean;
  magic: boolean;
}

export class InputHandler {
  private keysDown = new Set<string>();
  private prevRawButtons: [PrevButtons, PrevButtons] = [
    { jump: false, light: false, heavy: false, dash: false, shadowStep: false, block: false, magic: false },
    { jump: false, light: false, heavy: false, dash: false, shadowStep: false, block: false, magic: false },
  ];
  public p1BotEnabled = false;
  public p2BotEnabled = true;
  private botBrains: [SparringAIBrain, SparringAIBrain] = [
    new SparringAIBrain(),
    new SparringAIBrain(),
  ];

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;

  constructor() {
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (this.isTypingInInput(e.target)) return;
      this.keysDown.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keysDown.delete(e.code);
    };
    this.onBlurBound = () => {
      this.keysDown.clear();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }

  isTypingInInput(el: EventTarget | null): boolean {
    if (!el || !(el instanceof HTMLElement)) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  getInput(
    playerIndex: number,
    selfFighter: Fighter,
    opponentFighter: Fighter,
    controlsLocked: boolean
  ): InputFrame {
    if (controlsLocked) {
      this.syncPrevRaw(playerIndex, false, false, false, false, false, false, false);
      return createEmptyInputFrame();
    }

    if (playerIndex === 0 && this.p1BotEnabled) {
      return this.botBrains[0].compute(selfFighter, opponentFighter);
    }
    if (playerIndex === 1 && this.p2BotEnabled) {
      return this.botBrains[1].compute(selfFighter, opponentFighter);
    }

    const frame = createEmptyInputFrame();
    let rawJump = false;
    let rawLight = false;
    let rawHeavy = false;
    let rawDash = false;
    let rawShadowStep = false;
    let rawBlock = false;
    let rawMagic = false;

    if (playerIndex === 0) {
      if (this.keysDown.has('KeyD')) frame.moveX += 1;
      if (this.keysDown.has('KeyA')) frame.moveX -= 1;
      if (this.keysDown.has('KeyW')) frame.moveY += 1;
      if (this.keysDown.has('KeyS')) frame.moveY -= 1;

      rawJump = this.keysDown.has('Space');
      rawLight = this.keysDown.has('KeyF');
      rawHeavy = this.keysDown.has('KeyG');
      rawBlock = this.keysDown.has('KeyH');
      rawDash = this.keysDown.has('ShiftLeft');
      rawShadowStep = this.keysDown.has('KeyE');
      rawMagic = this.keysDown.has('KeyQ');
    } else {
      if (this.keysDown.has('ArrowRight')) frame.moveX += 1;
      if (this.keysDown.has('ArrowLeft')) frame.moveX -= 1;
      if (this.keysDown.has('ArrowUp')) frame.moveY += 1;
      if (this.keysDown.has('ArrowDown')) frame.moveY -= 1;

      rawJump =
        this.keysDown.has('ControlRight') ||
        this.keysDown.has('Slash') ||
        this.keysDown.has('Numpad0');
      rawLight = this.keysDown.has('KeyJ');
      rawHeavy = this.keysDown.has('KeyK');
      rawBlock = this.keysDown.has('KeyL');
      rawDash = this.keysDown.has('ShiftRight');
      rawShadowStep = this.keysDown.has('KeyO');
      rawMagic = this.keysDown.has('KeyU');
    }

    // HTML5 Gamepad support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[playerIndex];
    if (gp && gp.connected) {
      const deadzone = 0.22;
      const lx = Math.abs(gp.axes[0] || 0) > deadzone ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] || 0) > deadzone ? -gp.axes[1] : 0;
      if (Math.abs(lx) > 0) frame.moveX = lx;
      if (Math.abs(ly) > 0) frame.moveY = ly;

      rawJump = rawJump || !!(gp.buttons[0] && gp.buttons[0].pressed);
      rawLight = rawLight || !!(gp.buttons[2] && gp.buttons[2].pressed);
      rawHeavy = rawHeavy || !!(gp.buttons[3] && gp.buttons[3].pressed);
      rawBlock =
        rawBlock ||
        !!(gp.buttons[4] && gp.buttons[4].pressed) ||
        !!(gp.buttons[1] && gp.buttons[1].pressed);
      rawDash =
        rawDash ||
        !!(gp.buttons[5] && gp.buttons[5].pressed) ||
        !!(gp.buttons[7] && gp.buttons[7].pressed);
      // LT (button 6) triggers Shadow Step on gamepad
      rawShadowStep = rawShadowStep || !!(gp.buttons[6] && gp.buttons[6].pressed);
    }

    const mag = Math.hypot(frame.moveX, frame.moveY);
    if (mag > 1) {
      frame.moveX /= mag;
      frame.moveY /= mag;
    }

    const prev = this.prevRawButtons[playerIndex];
    frame.jumpPressed = rawJump && !prev.jump;
    frame.lightPressed = rawLight && !prev.light;
    frame.heavyPressed = rawHeavy && !prev.heavy;
    frame.dashPressed = rawDash && !prev.dash;
    frame.shadowStepPressed = rawShadowStep && !prev.shadowStep;
    frame.blockHeld = rawBlock;
    frame.blockJustPressed = rawBlock && !prev.block;
    frame.magicPressed = rawMagic && !prev.magic;

    this.syncPrevRaw(
      playerIndex,
      rawJump,
      rawLight,
      rawHeavy,
      rawDash,
      rawShadowStep,
      rawBlock,
      rawMagic
    );
    return frame;
  }

  private syncPrevRaw(
    idx: number,
    jump: boolean,
    light: boolean,
    heavy: boolean,
    dash: boolean,
    shadowStep: boolean,
    block: boolean,
    magic: boolean
  ): void {
    this.prevRawButtons[idx] = { jump, light, heavy, dash, shadowStep, block, magic };
  }
}
