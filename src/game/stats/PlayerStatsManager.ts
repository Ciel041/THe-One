import { PlayerStats } from '../types';

const STORAGE_KEY = 'the_one_player_stats_v1';

const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  matchesWon: 0,
  roundKOs: 0,
  deaths: 0,
  perfectParries: 0,
  shadowStepsUsed: 0,
  currentStreak: 0,
  bestStreak: 0,
};

export class PlayerStatsManager {
  private stats: PlayerStats;
  private listeners = new Set<(stats: PlayerStats) => void>();

  constructor() {
    this.stats = this.load();
  }

  private load(): PlayerStats {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATS };
      const parsed = JSON.parse(raw) as Partial<PlayerStats>;
      return {
        matchesPlayed: Math.max(0, Number(parsed.matchesPlayed) || 0),
        matchesWon: Math.max(0, Number(parsed.matchesWon) || 0),
        roundKOs: Math.max(0, Number(parsed.roundKOs) || 0),
        deaths: Math.max(0, Number(parsed.deaths) || 0),
        perfectParries: Math.max(0, Number(parsed.perfectParries) || 0),
        shadowStepsUsed: Math.max(0, Number(parsed.shadowStepsUsed) || 0),
        currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
        bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      };
    } catch {
      return { ...DEFAULT_STATS };
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.stats));
    } catch {
      // Ignore storage quota or sandbox errors
    }
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  subscribe(fn: (stats: PlayerStats) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): PlayerStats {
    return { ...this.stats };
  }

  static getWinRate(stats: PlayerStats): string {
    if (stats.matchesPlayed <= 0) return '0%';
    return `${Math.round((stats.matchesWon / stats.matchesPlayed) * 100)}%`;
  }

  static getKDRatio(stats: PlayerStats): string {
    if (stats.deaths <= 0) {
      return stats.roundKOs > 0 ? stats.roundKOs.toFixed(2) : '0.00';
    }
    return (stats.roundKOs / stats.deaths).toFixed(2);
  }

  recordRoundKO(): void {
    this.stats.roundKOs += 1;
    this.save();
  }

  recordDeath(): void {
    this.stats.deaths += 1;
    this.save();
  }

  recordPerfectParry(): void {
    this.stats.perfectParries += 1;
    this.save();
  }

  recordShadowStep(): void {
    this.stats.shadowStepsUsed += 1;
    this.save();
  }

  recordMatchResult(won: boolean): void {
    this.stats.matchesPlayed += 1;
    if (won) {
      this.stats.matchesWon += 1;
      this.stats.currentStreak += 1;
      if (this.stats.currentStreak > this.stats.bestStreak) {
        this.stats.bestStreak = this.stats.currentStreak;
      }
    } else {
      this.stats.currentStreak = 0;
    }
    this.save();
  }

  reset(): void {
    this.stats = { ...DEFAULT_STATS };
    this.save();
  }
}
