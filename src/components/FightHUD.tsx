import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { CAMERA_MODE_SHORT, MAX_SPECTATORS } from '../game/data/gameData';
import { EngineSnapshot, FighterHudSnapshot } from '../game/types';
import type { ArenaFighterEngine } from '../game/engine/ArenaFighterEngine';

interface FightHUDProps {
  snapshot: EngineSnapshot;
  engine: ArenaFighterEngine | null;
}

const CALLOUT_COLORS = {
  gold: 'text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.85)]',
  violet: 'text-violet-300 drop-shadow-[0_0_16px_rgba(139,92,246,0.85)]',
  cyan: 'text-sky-300 drop-shadow-[0_0_14px_rgba(56,189,248,0.75)]',
  rose: 'text-rose-300 drop-shadow-[0_0_14px_rgba(251,113,133,0.75)]',
  amber: 'text-amber-400 drop-shadow-[0_0_14px_rgba(245,158,11,0.75)]',
};

const FighterPanel: React.FC<{
  fighter: FighterHudSnapshot;
  side: 'left' | 'right';
  roundWins: number;
  roundsToWin: number;
  debugVisible: boolean;
}> = ({ fighter, side, roundWins, roundsToWin, debugVisible }) => {
  const isRight = side === 'right';
  const hpPct = Math.max(0, Math.min(100, (fighter.hp / Math.max(1, fighter.maxHp)) * 100));
  const guardPct = Math.max(0, Math.min(100, (fighter.guard / Math.max(1, fighter.maxGuard)) * 100));
  const stamPct = Math.max(0, Math.min(100, (fighter.stamina / Math.max(1, fighter.maxStamina)) * 100));
  const manaPct = Math.max(0, Math.min(100, (fighter.energy / Math.max(1, fighter.maxEnergy)) * 100));

  const dashReady = fighter.dashCooldown <= 0;
  const stepReady = fighter.shadowStepCooldown <= 0 && fighter.stamina >= 28;

  const weightColor =
    fighter.weightTier === 'HEAVY'
      ? 'text-rose-300'
      : fighter.weightTier === 'MEDIUM'
      ? 'text-amber-300'
      : 'text-emerald-300';

  return (
    <div className="bg-[#090e1c]/90 border border-slate-700/45 rounded-xl px-3.5 py-2.5 shadow-lg">
      {/* Header row with unboxed metadata */}
      <div className={`flex items-center justify-between gap-2 mb-1.5 ${isRight ? 'flex-row-reverse' : ''}`}>
        <div className={`flex items-center gap-2 min-w-0 ${isRight ? 'flex-row-reverse' : ''}`}>
          <span
            className="font-display text-sm font-bold tracking-wider uppercase truncate"
            style={{ color: fighter.accentCss }}
          >
            {fighter.name}
          </span>
          <span className="text-slate-600 text-xs" aria-hidden="true">·</span>
          <span className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap ${weightColor}`}>
            {fighter.weightKg}kg {fighter.weightTier}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {Array.from({ length: roundsToWin }).map((_, idx) => {
            const won = idx < roundWins;
            return (
              <span
                key={idx}
                className="w-2.5 h-2.5 rounded-full border transition-all"
                style={{
                  backgroundColor: won ? fighter.primaryCss : 'rgba(15,23,42,0.9)',
                  borderColor: won ? fighter.accentCss : 'rgba(148,163,184,0.4)',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* HP Bar */}
      <div className="relative h-4 rounded-md bg-slate-950 border border-slate-700/50 overflow-hidden">
        <div
          className={`absolute top-0 bottom-0 bg-amber-300/90 transition-all duration-300 ${isRight ? 'right-0' : 'left-0'}`}
          style={{ width: `${hpPct}%` }}
        />
        <div
          className={`absolute top-0 bottom-0 transition-all duration-75 ${isRight ? 'right-0' : 'left-0'}`}
          style={{
            width: `${hpPct}%`,
            background: isRight
              ? `linear-gradient(270deg, ${fighter.primaryCss}, ${fighter.accentCss})`
              : `linear-gradient(90deg, ${fighter.primaryCss}, ${fighter.accentCss})`,
          }}
        />
        <div className="relative z-10 h-full flex items-center justify-center font-mono text-[11px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] tabular-nums">
          {fighter.hp} / {fighter.maxHp}
        </div>
      </div>

      {/* Sub-meters: Guard, Stamina, Energy/Mana */}
      <div className="grid grid-cols-3 gap-1.5 mt-2">
        <div className="flex flex-col gap-0.5" title="Guard Gauge">
          <div className="h-1.5 rounded bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{ width: `${guardPct}%` }}
            />
          </div>
          <span className={`text-[9px] font-mono text-amber-300/80 ${isRight ? 'text-right' : ''}`}>
            GRD
          </span>
        </div>

        <div className="flex flex-col gap-0.5" title="Stamina">
          <div className="h-1.5 rounded bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-75"
              style={{ width: `${stamPct}%` }}
            />
          </div>
          <span className={`text-[9px] font-mono text-emerald-300/80 ${isRight ? 'text-right' : ''}`}>
            STM
          </span>
        </div>

        <div className="flex flex-col gap-0.5" title="Energy / Mana">
          <div className="h-1.5 rounded bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-violet-400 transition-all duration-75"
              style={{ width: `${manaPct}%` }}
            />
          </div>
          <span className={`text-[9px] font-mono text-violet-300/80 ${isRight ? 'text-right' : ''}`}>
            NRG
          </span>
        </div>
      </div>

      {/* Action readiness + combo + FSM debug */}
      <div className={`flex items-center justify-between gap-2 mt-1 min-h-[18px] text-[10px] font-mono tabular-nums ${isRight ? 'flex-row-reverse' : ''}`}>
        <div className={`flex items-center gap-2 ${isRight ? 'flex-row-reverse' : ''}`}>
          <span className={dashReady ? 'text-sky-300' : 'text-slate-500'}>
            Dash {dashReady ? 'RDY' : `${(fighter.dashCooldown / 60).toFixed(1)}s`}
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span className={stepReady ? 'text-violet-300' : 'text-slate-500'}>
            Step {stepReady ? 'RDY' : `${(fighter.shadowStepCooldown / 60).toFixed(1)}s`}
          </span>
          {fighter.parryActive && (
            <>
              <span className="text-slate-700" aria-hidden="true">·</span>
              <span className="text-amber-300 font-bold">PARRY</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {fighter.comboCount >= 2 && (
            <span className="font-display text-xs font-bold text-amber-300 tracking-wider">
              {fighter.comboCount} HIT
            </span>
          )}
          {debugVisible && (
            <span className="text-sky-300/90">
              {fighter.fsmState.toUpperCase()}
              {fighter.moveId ? `:${fighter.moveId}` : ''} · F{fighter.fsmFrame}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const FightHUD: React.FC<FightHUDProps> = ({ snapshot, engine }) => {
  if (!engine) return null;

  const {
    p1,
    p2,
    roundNumber,
    roundsToWin,
    roundWins,
    roundTimeRemaining,
    banner,
    splitScreen,
    localRole,
    room,
    debugVisible,
    soundEnabled,
    p2BotEnabled,
    preferredCam,
    callouts,
  } = snapshot;

  return (
    <>
      {/* Split-Screen 3rd Person Visual Divider */}
      {splitScreen && (
        <div className="fixed inset-0 z-10 pointer-events-none">
          <div className="absolute top-0 bottom-0 left-1/2 w-[3px] -translate-x-1/2 bg-gradient-to-b from-sky-400/75 via-white/80 to-rose-400/75" />
          <div className="absolute bottom-24 left-4 text-[11px] font-mono font-bold tracking-widest text-sky-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            P1 · 3RD PERSON
          </div>
          <div className="absolute bottom-24 right-4 text-[11px] font-mono font-bold tracking-widest text-rose-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            P2 · 3RD PERSON
          </div>
        </div>
      )}

      {/* Spectator Top Banner */}
      {localRole === 'SPECTATOR' && (
        <div className="fixed top-[122px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-1.5 rounded-lg bg-[#0b1120]/92 border border-violet-400/45 text-xs text-violet-200 pointer-events-auto">
          <span className="font-mono font-semibold">
            Spectating {room.code} · {room.spectators.length}/{MAX_SPECTATORS}
          </span>
          <button
            type="button"
            onClick={() => engine.cycleCameraMode()}
            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] cursor-pointer"
          >
            Switch Cam
          </button>
          <button
            type="button"
            onClick={() => engine.openMenu('lobby')}
            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] cursor-pointer"
          >
            Lobby
          </button>
        </div>
      )}

      {/* Floating Subtle Combat Callouts (PARRY!, DEFLECT!, SHADOW STEP, GUARD BREAK) */}
      <div className="fixed inset-0 z-20 pointer-events-none">
        {callouts.map((c) => (
          <div
            key={c.id}
            className={`callout-animate absolute font-display text-2xl md:text-3xl font-extrabold tracking-[0.16em] uppercase whitespace-nowrap ${CALLOUT_COLORS[c.color]}`}
            style={{
              top: '34%',
              left: c.playerIndex === 0 ? '36%' : '64%',
            }}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* Main HUD Layer */}
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
        {/* Top Fight Bars */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 md:gap-3 w-full max-w-[1320px] mx-auto">
          <FighterPanel
            fighter={p1}
            side="left"
            roundWins={roundWins[0]}
            roundsToWin={roundsToWin}
            debugVisible={debugVisible}
          />

          <div className="bg-[#090e1c]/92 border border-slate-700/50 rounded-xl px-4 py-2 text-center min-w-[92px] shadow-lg">
            <div className="font-display text-[10px] font-bold tracking-[0.2em] text-sky-300 uppercase">
              Round {roundNumber}
            </div>
            <div className="font-mono text-2xl md:text-3xl font-bold leading-tight text-white tabular-nums">
              {Math.max(0, Math.ceil(roundTimeRemaining))}
            </div>
            <div className="text-[9px] font-display tracking-[0.22em] text-slate-500 uppercase">
              The One
            </div>
          </div>

          <FighterPanel
            fighter={p2}
            side="right"
            roundWins={roundWins[1]}
            roundsToWin={roundsToWin}
            debugVisible={debugVisible}
          />
        </div>

        {/* Center Banner & Rematch */}
        {banner.visible && (
          <div className="fixed top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 text-center pointer-events-none">
            <div
              className="font-display font-extrabold uppercase tracking-[0.14em] text-white"
              style={{
                fontSize: 'clamp(2.2rem, 5.5vw, 4.2rem)',
                textShadow: '0 8px 32px rgba(14,165,233,0.65), 0 2px 12px rgba(0,0,0,0.95)',
              }}
            >
              {banner.title}
            </div>
            {banner.sub && (
              <div className="mt-1 font-display text-xs md:text-sm font-semibold tracking-[0.24em] text-sky-200 uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                {banner.sub}
              </div>
            )}
            {banner.showRematch && (
              <div className="mt-5 flex items-center justify-center gap-3 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => engine.restartMatch()}
                  className="px-6 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-widest uppercase cursor-pointer shadow-lg"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => engine.openMenu('lobby')}
                  className="px-5 py-2.5 rounded-lg border border-slate-600 bg-[#0b1120]/94 hover:border-sky-400 text-white font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom Dock & Controls Legend */}
        <div className="flex flex-col items-center gap-2 w-full max-w-[1320px] mx-auto">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090e1c]/92 border border-slate-700/45 shadow-lg">
            <button
              type="button"
              onClick={() => engine.openMenu('hub')}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Menu [M]
            </button>
            <button
              type="button"
              onClick={() => engine.cycleCameraMode()}
              className="px-2.5 py-1.5 rounded-md border border-sky-500/45 bg-sky-500/16 hover:border-sky-400 text-[11px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
            >
              Cam [V]: {CAMERA_MODE_SHORT[preferredCam]}
            </button>
            <button
              type="button"
              onClick={() => engine.toggleDebug()}
              className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                debugVisible
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
              }`}
            >
              Hitboxes [B]: {debugVisible ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => engine.toggleP2Bot()}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              P2: {p2BotEnabled ? 'Bot' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={() => engine.cycleFighterStyle(0)}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              P1: {p1.styleName}
            </button>
            <button
              type="button"
              onClick={() => engine.cycleFighterArmor(0)}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              P1 Arm: {p1.weightTier[0] + p1.weightTier.slice(1).toLowerCase()}
            </button>
            <button
              type="button"
              onClick={() => engine.cycleFighterStyle(1)}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-rose-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              P2: {p2.styleName}
            </button>
            <button
              type="button"
              onClick={() => engine.cycleFighterArmor(1)}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-rose-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              P2 Arm: {p2.weightTier[0] + p2.weightTier.slice(1).toLowerCase()}
            </button>
            <button
              type="button"
              onClick={() => engine.resetCameraOffset()}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Recenter
            </button>
            <button
              type="button"
              onClick={() => engine.toggleAudio()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              SFX
            </button>
            <button
              type="button"
              onClick={() => engine.restartMatch()}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:border-sky-400 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              Restart [R]
            </button>
          </div>

          <div className="hidden lg:flex items-center justify-center gap-5 px-3.5 py-1 rounded-lg bg-[#070b14]/84 border border-slate-800 text-[11px] text-slate-300 font-mono">
            <span>
              <strong className="text-sky-400 mr-1.5">P1</strong>
              WASD · Space Jump · F Light · G Heavy · H Block/Parry · Shift Dash · E Shadow Step
            </span>
            <span className="text-slate-700" aria-hidden="true">|</span>
            <span>
              <strong className="text-rose-400 mr-1.5">P2</strong>
              Arrows · R-Ctrl Jump · J Light · K Heavy · L Block/Parry · R-Shift Dash · O Shadow Step
            </span>
          </div>
        </div>
      </div>
    </>
  );
};
