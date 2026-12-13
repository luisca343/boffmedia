// Domain types for Pasaporte. Local to the module on purpose — apps/api must never
// import @boffmedia/shared (it breaks `nest start`).

import type { SeasonTierKey } from '@/_db/schema/SmartRotomPasaporte';

// The achievement category whose completions ARE the gym badges: `rank` is a count
// of these, nothing else.
export const BADGE_CATEGORY = 'Gimnasios';

export const DEFAULT_REGION = 'Fukitsu';

export type ClassKey =
  | 'novato'
  | 'entrenador'
  | 'veterano'
  | 'elite'
  | 'maestro';

export interface ProfileView {
  uuid: string;
  username: string;
  trainerId: string;
  region: string;
  memberSince: Date | null;
  createdAt: Date | null;
  // Derived on every read, never stored.
  rank: number;
  // Kept for compatibility; clients should render from titleKey.
  title: string;
  titleKey: ClassKey;
  // Ascending class thresholds (completion %), the single source for clients.
  classLadder: readonly { key: ClassKey; min: number }[];
  completionPct: number;
}

export interface LogroView {
  id: string;
  name: string;
  description: string;
  icon: string | null;
  category: string;
  subcategory: string | null;
  target: number;
  order: number;
  progress: number;
  completed: boolean;
  completedAt: Date | null;
  points: number;
  tier: string;
  // % of players who completed it — real, from rotom_user_achievements.
  rarity: number;
}

export interface SeasonInfo {
  id: number;
  number: number;
  name: string;
  startsAt: Date;
  endsAt: Date;
}

export interface SeasonStanding {
  battles: number;
  wins: number;
  losses: number;
  streak: number;
  lp: number;
  peakLp: number;
  tierKey: SeasonTierKey;
  tier: string;
  division: string;
  nextAt: number | null;
  regionRank: number;
}

// The newest battles shown to clients, and how many top rows the ranking window opens with.
export const SEASON_BATTLES_CAP = 100;
export const RANKING_TOP = 8;

// One battle as shown: `lpAfter` is the cumulative derived LP right after it, `delta`
// the exact difference from the previous step (near the 0 floor a win can be < +20).
export interface SeasonBattleRow {
  replayId: number;
  win: boolean;
  opponent: string | null;
  createdAt: Date | null;
  delta: number;
  lpAfter: number;
}

// Internal leaderboard row. Carries the uuid so the service can find the trainer; the
// uuid never leaves the service (see SeasonRankingRow).
export interface LeaderboardRow {
  uuid: string;
  username: string;
  lp: number;
  wins: number;
  losses: number;
}

export interface SeasonRankingRow {
  position: number;
  username: string;
  tierKey: SeasonTierKey;
  tier: string;
  lp: number;
  wins: number;
  losses: number;
  isTrainer: boolean;
}

export interface SeasonView {
  season: SeasonInfo | null;
  standing: SeasonStanding;
  ladder: readonly { key: string; name: string; minLp: number }[];
  battles: SeasonBattleRow[];
  ranking: SeasonRankingRow[];
}

// One battle of the season, chronological. `win` is resolved against the player's
// USERNAME because that is what rotom_replays.winner stores (see the repository).
export interface SeasonBattle {
  replayId: number;
  win: boolean;
  // The other side of the replay (side1/side2 that is not the player); null if unknown.
  opponent: string | null;
  createdAt: Date | null;
}
