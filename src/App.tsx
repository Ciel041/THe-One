import { useEffect, useRef, useState } from 'react';
import { ArenaFighterEngine } from './game/engine/ArenaFighterEngine';
import { EngineSnapshot } from './game/types';
import { LobbyMenu } from './components/LobbyMenu';
import { FightHUD } from './components/FightHUD';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaFighterEngine | null>(null);
  const [snapshot, setSnapshot] = useState<EngineSnapshot | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ArenaFighterEngine(mount, (snap) => {
      setSnapshot(snap);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070b14]">
      {/* Isolated WebGL viewport mount (never re-rendered by React state changes) */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full z-0 cursor-grab active:cursor-grabbing"
        title="Drag to orbit camera, double-click to reset"
      />

      {snapshot?.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b14]/92 p-6 text-center">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h2 className="font-display text-lg font-bold text-white">Graphics Interrupted</h2>
            <p className="mt-2 text-sm text-slate-300">{snapshot.webglError}</p>
          </div>
        </div>
      )}

      {snapshot && snapshot.menuOpen && (
        <LobbyMenu snapshot={snapshot} engine={engineRef.current} />
      )}

      {snapshot && !snapshot.menuOpen && (
        <FightHUD snapshot={snapshot} engine={engineRef.current} />
      )}
    </div>
  );
}
