import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import {
  ARENA_ORDER,
  ARENA_PRESETS,
  ARMOR_ORDER,
  ARMOR_SETS,
  CAMERA_MODE_LABELS,
  CAMERA_MODES,
  COLORWAY_SWATCHES,
  COMBAT_STYLES,
  computeWeightProfile,
  DECO_OPTIONS,
  MAX_SPECTATORS,
  STYLE_ORDER,
} from '../game/data/gameData';
import { ENTRY_ANIMATION_LIST } from '../game/entry/EntryAnimationController';
import { PlayerStatsManager } from '../game/stats/PlayerStatsManager';
import {
  ArmorId,
  CameraMode,
  CombatStyleId,
  DecoId,
  EngineSnapshot,
  EntryAnimationId,
} from '../game/types';
import type { ArenaFighterEngine } from '../game/engine/ArenaFighterEngine';

interface LobbyMenuProps {
  snapshot: EngineSnapshot;
  engine: ArenaFighterEngine | null;
}

export const LobbyMenu: React.FC<LobbyMenuProps> = ({ snapshot, engine }) => {
  const { menuPage, room, localRole, stats, toast, previewingEntry } = snapshot;
  const [specName, setSpecName] = useState('');
  const [joinName, setJoinName] = useState('Challenger_01');
  const [joinCode, setJoinCode] = useState(room.code);
  const [studioIdx, setStudioIdx] = useState<0 | 1>(0);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!engine) return null;

  const winRate = PlayerStatsManager.getWinRate(stats);
  const kdRatio = PlayerStatsManager.getKDRatio(stats);

  const handleCopyCode = () => {
    const ta = document.createElement('textarea');
    ta.value = room.code;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      engine.setToast(`Copied room code ${room.code}.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      engine.setToast(`Room code: ${room.code}`);
    }
    document.body.removeChild(ta);
  };

  const activeStyleId = studioIdx === 0 ? room.p1Style : room.p2Style;
  const activeArmorId = studioIdx === 0 ? room.p1Armor : room.p2Armor;
  const activeColorId = studioIdx === 0 ? room.p1Colorway : room.p2Colorway;
  const activeDecoId = studioIdx === 0 ? room.p1Deco : room.p2Deco;
  const activeEntryId = studioIdx === 0 ? room.p1Entry : room.p2Entry;
  const activeStyle = COMBAT_STYLES[activeStyleId];
  const activeArmor = ARMOR_SETS[activeArmorId];
  const wp = computeWeightProfile(activeStyle.weaponWeightKg, activeArmor.weightKg);

  const setStudioPlayer = (idx: 0 | 1) => {
    setStudioIdx(idx);
    engine.setStudioPlayer(idx);
  };

  const updateStudioLoadout = (patch: {
    style?: CombatStyleId;
    armor?: ArmorId;
    colorway?: string;
    deco?: DecoId;
    entry?: EntryAnimationId;
  }) => {
    if (studioIdx === 0) {
      engine.updateRoom({
        ...(patch.style ? { p1Style: patch.style } : {}),
        ...(patch.armor ? { p1Armor: patch.armor } : {}),
        ...(patch.colorway ? { p1Colorway: patch.colorway } : {}),
        ...(patch.deco ? { p1Deco: patch.deco } : {}),
        ...(patch.entry ? { p1Entry: patch.entry } : {}),
      });
    } else {
      engine.updateRoom({
        ...(patch.style ? { p2Style: patch.style } : {}),
        ...(patch.armor ? { p2Armor: patch.armor } : {}),
        ...(patch.colorway ? { p2Colorway: patch.colorway } : {}),
        ...(patch.deco ? { p2Deco: patch.deco } : {}),
        ...(patch.entry ? { p2Entry: patch.entry } : {}),
      });
    }
  };

  // =========================================================================
  // PAGE 1: TITLE WALLPAPER
  // =========================================================================
  if (menuPage === 'title') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-t from-[#070b14]/92 via-[#070b14]/35 to-[#070b14]/60 pointer-events-none">
        <div className="flex items-center justify-between px-8 py-6 pointer-events-auto">
          <div className="font-display text-sm font-bold tracking-[0.22em] text-slate-300 uppercase whitespace-nowrap shrink-0">
            The One
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
            {ARENA_PRESETS[room.arenaId].name} · {room.code}
          </div>
        </div>

        <div className="flex flex-col items-center text-center px-6 pb-8 pointer-events-auto">
          <p className="text-xs font-semibold tracking-[0.28em] text-sky-300 uppercase mb-3">
            3D Arena Fighter
          </p>
          <h1
            className="font-display font-extrabold tracking-[0.14em] text-white uppercase leading-none"
            style={{ fontSize: 'clamp(3.6rem, 10vw, 7.5rem)', textShadow: '0 10px 48px rgba(14,165,233,0.42)' }}
          >
            The One
          </h1>
          <p className="mt-4 max-w-xl text-sm md:text-base text-slate-300 leading-relaxed">
            Timed parries, arrow deflection, stamina management, and shadow step duels across four sculpted arenas.
          </p>

          <button
            type="button"
            onClick={() => engine.setMenuPage('hub')}
            className="mt-8 inline-flex items-center gap-3 px-10 py-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-base tracking-[0.14em] uppercase transition-all duration-150 cursor-pointer shadow-[0_12px_36px_rgba(14,165,233,0.38)] hover:-translate-y-0.5 whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current" />
            Play Game
          </button>
        </div>

        {/* Compact Unboxed Stats Strip */}
        <div className="px-8 py-5 border-t border-slate-700/40 bg-[#070b14]/82 pointer-events-auto">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300 font-mono tabular-nums">
            <span>
              <span className="text-slate-500 mr-1.5">Matches</span>
              {stats.matchesPlayed}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-500 mr-1.5">Win Rate</span>
              {winRate}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-500 mr-1.5">K/D</span>
              {kdRatio}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-500 mr-1.5">Parries</span>
              <span className="text-amber-300">{stats.perfectParries}</span>
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-500 mr-1.5">Shadow Steps</span>
              <span className="text-violet-300">{stats.shadowStepsUsed}</span>
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-500 mr-1.5">Best Streak</span>
              {stats.bestStreak}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Shared top header for inner menu pages
  const renderPageHeader = (title: string, backTo: 'title' | 'hub' | 'host_settings' | 'character') => (
    <div className="flex items-center justify-between gap-4 border-b border-slate-700/45 pb-4 mb-5">
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={() => engine.setMenuPage(backTo)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-900/90 hover:border-sky-400 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-white truncate">
          {title}
        </h2>
      </div>
      <div className="hidden sm:flex items-center gap-3 text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
        <span>{room.code}</span>
        <span aria-hidden="true">·</span>
        <span>{localRole}</span>
      </div>
    </div>
  );

  // =========================================================================
  // PAGE 2: MAIN MENU HUB + PERSISTENT PLAYER STATS CARD
  // =========================================================================
  if (menuPage === 'hub') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8 bg-[#070b14]/76 overflow-y-auto">
        <div className="w-full max-w-5xl rounded-xl border border-slate-700/50 bg-[#0b1120]/94 p-6 md:p-8 shadow-2xl">
          {renderPageHeader('Main Menu', 'title')}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Primary Navigation Choices */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => engine.setMenuPage('host_settings')}
                className="group text-left p-5 rounded-xl border border-sky-500/40 bg-slate-900/90 hover:bg-slate-800/90 hover:border-sky-400 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5 text-lg font-display font-bold text-white">
                    <Swords className="w-5 h-5 text-sky-400" />
                    Host Party
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    Choose arena, camera mode, match rules, and invite a Challenger or up to 10 Spectators.
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-500 group-hover:text-sky-400 shrink-0 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setJoinCode(room.code);
                  engine.setMenuPage('join');
                }}
                className="group text-left p-5 rounded-xl border border-slate-700/60 bg-slate-900/90 hover:bg-slate-800/90 hover:border-slate-500 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5 text-lg font-display font-bold text-white">
                    <Users className="w-5 h-5 text-violet-400" />
                    Join Room
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    Enter a room code to join as the Player 2 Challenger or watch as a Spectator.
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-500 group-hover:text-violet-400 shrink-0 transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setStudioPlayer(0);
                  engine.setMenuPage('character');
                }}
                className="group text-left p-5 rounded-xl border border-slate-700/60 bg-slate-900/90 hover:bg-slate-800/90 hover:border-amber-400/70 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5 text-lg font-display font-bold text-white">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    Character &amp; Deco Studio
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    Customize combat style, armor weight, colorway, 3D cosmetic decos, and preview your entry animation.
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-500 group-hover:text-amber-400 shrink-0 transition-colors" />
              </button>

              <div className="pt-2 flex items-center justify-between gap-4 flex-wrap">
                <span className="text-xs text-slate-400">
                  {toast ? toast.text : 'Saved stats persist locally in your browser.'}
                </span>
                <button
                  type="button"
                  onClick={() => engine.launchMatch()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-widest uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Quick Duel
                </button>
              </div>
            </div>

            {/* Persistent Player Stats Card */}
            <div className="lg:col-span-5 rounded-xl border border-slate-700/50 bg-[#070b14]/88 p-5 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                  <h3 className="font-display text-sm font-bold tracking-wider uppercase text-slate-200">
                    Player Stats
                  </h3>
                  <span className="text-xs text-slate-500 font-mono">Local Record</span>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-4 font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">Matches Played</div>
                    <div className="text-2xl font-bold text-white mt-0.5">{stats.matchesPlayed}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">Matches Won</div>
                    <div className="text-2xl font-bold text-sky-400 mt-0.5">{stats.matchesWon}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">Win Rate</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-0.5">{winRate}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">K/D Ratio</div>
                    <div className="text-2xl font-bold text-white mt-0.5">{kdRatio}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">Perfect Parries</div>
                    <div className="text-2xl font-bold text-amber-300 mt-0.5">{stats.perfectParries}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 font-sans">Shadow Steps Used</div>
                    <div className="text-2xl font-bold text-violet-300 mt-0.5">{stats.shadowStepsUsed}</div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                  <span>Current Streak: <strong className="text-slate-200">{stats.currentStreak}</strong></span>
                  <span>Best Win Streak: <strong className="text-amber-300">{stats.bestStreak}</strong></span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                {confirmReset ? (
                  <>
                    <span className="text-xs text-rose-300 mr-auto">Clear all stats?</span>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 rounded-md border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engine.resetStats();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700/70 hover:border-rose-400/70 text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Stats
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 3: PARTY & MATCH SETTINGS (HOST)
  // =========================================================================
  if (menuPage === 'host_settings') {
    return (
      <div className="fixed inset-0 z-30 flex items-end md:items-center justify-center p-4 md:p-6 bg-gradient-to-t from-[#070b14]/90 via-[#070b14]/45 to-transparent overflow-y-auto pointer-events-none">
        <div className="w-full max-w-5xl rounded-xl border border-slate-700/55 bg-[#0b1120]/94 p-6 md:p-7 shadow-2xl pointer-events-auto">
          {renderPageHeader('Party & Match Settings', 'hub')}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Arena Live Preview Picker */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-slate-200">Select Arena</span>
                <span>Live preview active behind panel</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ARENA_ORDER.map((id) => {
                  const arena = ARENA_PRESETS[id];
                  const selected = room.arenaId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => engine.updateRoom({ arenaId: id })}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-sky-400 bg-sky-500/14'
                          : 'border-slate-700/60 bg-slate-900/90 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: arena.swatch }}
                        />
                        {arena.name}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        {arena.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rules & Camera Controls */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Camera View</label>
                <select
                  value={room.cameraMode}
                  onChange={(e) =>
                    engine.updateRoom({ cameraMode: e.target.value as CameraMode })
                  }
                  className="px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white outline-none focus:border-sky-400"
                >
                  {CAMERA_MODES.map((m) => (
                    <option key={m} value={m}>
                      {CAMERA_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Player 2 Slot</label>
                <select
                  value={room.p2Ctrl}
                  onChange={(e) =>
                    engine.updateRoom({ p2Ctrl: e.target.value as 'bot' | 'local' })
                  }
                  className="px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white outline-none focus:border-sky-400"
                >
                  <option value="bot">Sparring Bot (Solo 3rd Person)</option>
                  <option value="local">Local Challenger (1v1 Keyboard / Pad)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-300">Match Format</label>
                  <select
                    value={String(room.roundsToWin)}
                    onChange={(e) =>
                      engine.updateRoom({ roundsToWin: Number(e.target.value) })
                    }
                    className="px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white outline-none focus:border-sky-400"
                  >
                    <option value="1">Best of 1</option>
                    <option value="2">Best of 3</option>
                    <option value="3">Best of 5</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-300">Round Timer</label>
                  <select
                    value={String(room.roundDuration)}
                    onChange={(e) =>
                      engine.updateRoom({ roundDuration: Number(e.target.value) })
                    }
                    className="px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white outline-none focus:border-sky-400"
                  >
                    <option value="60">60 Seconds</option>
                    <option value="99">99 Seconds</option>
                    <option value="150">150 Seconds</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-700/45 flex items-center justify-between gap-4 flex-wrap">
            <span className="text-xs text-slate-400">
              {toast ? toast.text : 'Next, customize your weapon, armor weight, cosmetic deco, and entry animation.'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => engine.setMenuPage('lobby')}
                className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Skip to Lobby
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioPlayer(0);
                  engine.setMenuPage('character');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
              >
                Character Studio
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 4: CHARACTER, WEIGHT, DECO & ENTRY SELECTION (STUDIO)
  // =========================================================================
  if (menuPage === 'character') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-end p-4 md:p-6 pointer-events-none">
        {/* Right-docked studio panel leaves the left 3D viewport open to inspect fighter & live Entry preview! */}
        <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-xl border border-slate-700/55 bg-[#0b1120]/94 p-5 md:p-6 shadow-2xl pointer-events-auto">
          {renderPageHeader('Character Studio', 'host_settings')}

          {/* P1 / P2 Toggle */}
          <div className="flex items-center gap-2 p-1 rounded-lg bg-slate-900 border border-slate-800 mb-4">
            <button
              type="button"
              onClick={() => setStudioPlayer(0)}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                studioIdx === 0
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              Customize P1
            </button>
            <button
              type="button"
              onClick={() => setStudioPlayer(1)}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                studioIdx === 1
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              Customize P2
            </button>
          </div>

          <div className="flex flex-col gap-4">
            {/* Combat Style & Armor Class */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Combat Style</label>
                <select
                  value={activeStyleId}
                  onChange={(e) =>
                    updateStudioLoadout({ style: e.target.value as CombatStyleId })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:border-sky-400"
                >
                  {STYLE_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {COMBAT_STYLES[id].displayName} ({COMBAT_STYLES[id].weaponWeightKg} kg)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Armor Class</label>
                <select
                  value={activeArmorId}
                  onChange={(e) =>
                    updateStudioLoadout({ armor: e.target.value as ArmorId })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:border-sky-400"
                >
                  {ARMOR_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {ARMOR_SETS[id].displayName} (+{ARMOR_SETS[id].weightKg} kg)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Weight Readout */}
            <div className="p-3.5 rounded-lg bg-[#070b14] border border-slate-800 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-200 font-semibold">
                  {wp.totalKg} kg · {wp.tier}
                </span>
                <span className="text-slate-400">
                  Wpn {wp.weaponKg} + Arm {wp.armorKg}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full transition-all duration-200 rounded-full"
                  style={{
                    width: `${Math.round(Math.min(100, Math.max(16, (wp.totalKg / 36) * 100)))}%`,
                    backgroundColor: wp.barColor,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono tabular-nums">
                <span>Speed {Math.round(wp.speedMult * 100)}%</span>
                <span>HP {activeStyle.stats.maxHp + activeArmor.hpBonus}</span>
                <span>Stam {Math.round(wp.staminaRegenMult * 100)}%</span>
                <span>KB Res {Math.round(activeArmor.knockbackResist * 100)}%</span>
              </div>
            </div>

            {/* Colorway Swatches */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-300">Colorway</label>
              <div className="grid grid-cols-3 gap-2">
                {COLORWAY_SWATCHES.map((sw) => {
                  const selected = activeColorId === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => updateStudioLoadout({ colorway: sw.id })}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'border-white bg-slate-800 text-white'
                          : 'border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: sw.swatchCss }}
                      />
                      <span className="truncate">{sw.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3D Cosmetic Decos */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-300">3D Cosmetic Deco</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DECO_OPTIONS.map((d) => {
                  const selected = activeDecoId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => updateStudioLoadout({ deco: d.id })}
                      title={d.desc}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                        selected
                          ? 'border-amber-400 bg-amber-500/16 text-amber-200'
                          : 'border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Entry Animation & Live Preview */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Entry Animation</label>
                <button
                  type="button"
                  onClick={() => engine.previewEntryAnimation(studioIdx)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-400/60 bg-sky-500/18 hover:bg-sky-500/28 text-xs font-semibold text-sky-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {previewingEntry ? 'Playing...' : 'Preview Entry'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {ENTRY_ANIMATION_LIST.map((anim) => {
                  const selected = activeEntryId === anim.id;
                  return (
                    <button
                      key={anim.id}
                      type="button"
                      onClick={() => updateStudioLoadout({ entry: anim.id })}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-sky-400 bg-sky-500/15 text-white'
                          : 'border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">{anim.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{anim.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-700/45 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">Drag viewport to orbit</span>
            <button
              type="button"
              onClick={() => engine.setMenuPage('lobby')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              Party Lobby
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 5: PARTY LOBBY
  // =========================================================================
  if (menuPage === 'lobby') {
    const arena = ARENA_PRESETS[room.arenaId];
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8 bg-[#070b14]/76 overflow-y-auto">
        <div className="w-full max-w-5xl rounded-xl border border-slate-700/55 bg-[#0b1120]/95 p-6 md:p-8 shadow-2xl">
          {renderPageHeader('Party Lobby', 'character')}

          {/* Room Code Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#070b14] border border-slate-800 mb-6">
            <div>
              <div className="text-[11px] text-slate-400">Room Code</div>
              <div className="font-mono text-2xl font-bold tracking-widest text-sky-300 tabular-nums">
                {room.code}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-sky-400 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => engine.createNewRoomCode()}
                className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
              >
                New Code
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Roster & Spectators */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold text-slate-300">Combatants</div>
                <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-slate-900/90 border border-sky-500/35 text-sm">
                  <span>
                    <strong className="text-sky-400 mr-2">P1 Host</strong>
                    {room.hostName}
                    <span className="text-xs text-slate-400 ml-2">
                      · {COMBAT_STYLES[room.p1Style].shortName} / {ARMOR_SETS[room.p1Armor].shortName}
                    </span>
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">READY</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-slate-900/90 border border-rose-500/35 text-sm">
                  <span>
                    <strong className="text-rose-400 mr-2">P2 Challenger</strong>
                    {room.challengerName}
                    <span className="text-xs text-slate-400 ml-2">
                      · {COMBAT_STYLES[room.p2Style].shortName} / {ARMOR_SETS[room.p2Armor].shortName}
                    </span>
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-300">
                    {room.p2Ctrl === 'bot' ? 'BOT' : 'READY'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Spectators</span>
                  <span className="font-mono text-violet-300 tabular-nums">
                    {room.spectators.length} / {MAX_SPECTATORS}
                  </span>
                </div>
                <div className="min-h-[44px] flex flex-wrap gap-2 p-3 rounded-lg bg-[#070b14] border border-slate-800">
                  {room.spectators.length === 0 ? (
                    <span className="text-xs text-slate-500">
                      No spectators yet. Up to {MAX_SPECTATORS} spectators can watch and adjust match settings.
                    </span>
                  ) : (
                    room.spectators.map((name, idx) => (
                      <span
                        key={`${name}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-500/18 border border-violet-400/35 text-xs text-violet-200"
                      >
                        {name}
                        <button
                          type="button"
                          onClick={() => engine.removeSpectator(idx)}
                          aria-label={`Remove ${name}`}
                          className="text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={specName}
                    onChange={(e) => setSpecName(e.target.value)}
                    placeholder="Spectator name..."
                    maxLength={18}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:border-violet-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (engine.addSpectator(specName)) setSpecName('');
                    }}
                    className="px-4 py-2 rounded-lg border border-violet-400/50 bg-violet-500/16 hover:bg-violet-500/26 text-xs font-semibold text-violet-200 cursor-pointer whitespace-nowrap"
                  >
                    Add Spectator
                  </button>
                </div>
              </div>
            </div>

            {/* Host Arena & Rules Summary (Spectators/Host can quickly adjust camera here) */}
            <div className="lg:col-span-5 rounded-xl bg-[#070b14] border border-slate-800 p-4 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="text-xs font-semibold text-slate-300 border-b border-slate-800 pb-2">
                  Match Summary
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Arena</span>
                  <strong className="text-white">{arena.name}</strong>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Format</span>
                  <strong className="text-white">
                    Best of {room.roundsToWin === 1 ? 1 : room.roundsToWin === 2 ? 3 : 5}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Round Timer</span>
                  <strong className="text-white font-mono tabular-nums">{room.roundDuration}s</strong>
                </div>
                <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-800">
                  <label className="text-xs text-slate-400">Camera Mode (Editable)</label>
                  <select
                    value={room.cameraMode}
                    onChange={(e) =>
                      engine.updateRoom({ cameraMode: e.target.value as CameraMode })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:border-sky-400"
                  >
                    {CAMERA_MODES.map((m) => (
                      <option key={m} value={m}>
                        {CAMERA_MODE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => engine.setMenuPage('host_settings')}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
                >
                  Edit Rules
                </button>
                <button
                  type="button"
                  onClick={() => engine.setMenuPage('character')}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
                >
                  Edit Fighters
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-700/45 flex items-center justify-between gap-4 flex-wrap">
            <span className={`text-xs ${toast?.warn ? 'text-amber-300' : 'text-slate-400'}`}>
              {toast ? toast.text : 'Cross-tab sync active for matching room codes.'}
            </span>
            <button
              type="button"
              onClick={() => engine.launchMatch()}
              className="inline-flex items-center gap-2.5 px-7 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm tracking-widest uppercase transition-all cursor-pointer shadow-[0_10px_30px_rgba(14,165,233,0.34)] whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Match
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // JOIN ROOM PAGE
  // =========================================================================
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8 bg-[#070b14]/76 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-slate-700/55 bg-[#0b1120]/95 p-6 md:p-8 shadow-2xl">
        {renderPageHeader('Join Room', 'hub')}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300">Display Name</label>
              <input
                type="text"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                maxLength={18}
                className="px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300">Room Code</label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. ONE-4821"
                maxLength={14}
                className="px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-sm font-mono uppercase tracking-wider text-sky-300 outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => engine.joinAsChallenger(joinCode, joinName)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs tracking-wider uppercase cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Join as Challenger (P2)
              </button>
              <button
                type="button"
                onClick={() => engine.joinAsSpectator(joinCode, joinName)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-violet-400/60 bg-violet-500/18 hover:bg-violet-500/28 text-violet-200 font-display font-bold text-xs tracking-wider uppercase cursor-pointer"
              >
                <Users className="w-4 h-4" />
                Join as Spectator (Max {MAX_SPECTATORS})
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#070b14] border border-slate-800 p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <span className="font-semibold text-slate-300">Active Room Preview</span>
                <span className="font-mono text-violet-300 tabular-nums">
                  {room.spectators.length} / {MAX_SPECTATORS} Specs
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Room Code</span>
                <strong className="font-mono text-sky-300">{room.code}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Arena</span>
                <strong className="text-white">{ARENA_PRESETS[room.arenaId].name}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Camera Mode</span>
                <strong className="text-white">{CAMERA_MODE_LABELS[room.cameraMode]}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Challenger Slot</span>
                <strong className="text-white">
                  {room.challengerJoined ? room.challengerName : 'Open / Sparring Bot'}
                </strong>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Open this app in another browser tab with the same room code to test live BroadcastChannel lobby sync.
            </p>
          </div>
        </div>

        {toast && (
          <div className={`mt-4 text-xs ${toast.warn ? 'text-amber-300' : 'text-sky-300'}`}>
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
};
