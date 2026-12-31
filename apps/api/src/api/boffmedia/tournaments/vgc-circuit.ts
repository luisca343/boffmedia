import type { TournamentsRepository } from './repositories/tournaments.repository';
import { computeStandings } from './standings.util';
// Play! Pokémon 2027. Keep this version immutable for closed seasons.
// https://championships.pokemon.com/en-us/about/league-challenges-and-league-cup
// https://championships.pokemon.com/en-gb/about/pokemon-regional-and-special-championships
// https://championships.pokemon.com/en-us/about/international-championships/
// The caller must supply final placements in one division and one game.
// Never substitute Swiss rank or the tournament size cap for these inputs.
type Tier = 'regional' | 'special' | 'international' | 'cup' | 'challenge';
const localBands = {
  cup: [
    [1, 0, 50],
    [2, 4, 40],
    [4, 8, 32],
    [8, 17, 25],
    [16, 48, 20],
    [32, 80, 16],
    [64, 128, 13],
  ],
  challenge: [
    [1, 0, 15],
    [2, 4, 12],
    [4, 8, 10],
    [8, 14, 8],
    [16, 25, 6],
    [32, 48, 4],
  ],
};
const limits = { major: 5, cup: 4, challenge: 4 } as const;
function family(tier: Tier): keyof typeof limits {
  return tier === 'cup' || tier === 'challenge' ? tier : 'major';
}
const bands = [
  // Last place, actual competitors required, Regional/Special, International.
  [1, 0, 350, 500],
  [2, 4, 325, 480],
  [4, 8, 300, 420],
  [8, 17, 280, 380],
  [16, 33, 200, 300],
  [32, 65, 160, 240],
  [64, 129, 120, 180],
  [128, 257, 80, 140],
  [256, 513, 60, 100],
  [512, 1025, 45, 85],
  [1024, 2049, 22, 42],
] as const;

export interface Finish2027 {
  tournamentId: number;
  circuit: string | null;
  public: boolean;
  tier: Tier;
  place: number;
  attendance: number;
}

export function championshipPoints2027({
  place,
  attendance,
  tier,
}: Finish2027) {
  if (
    !Number.isSafeInteger(place) ||
    !Number.isSafeInteger(attendance) ||
    place < 1 ||
    place > attendance ||
    !['regional', 'special', 'international', 'cup', 'challenge'].includes(tier)
  )
    throw new RangeError('Invalid final placement or category');
  if (tier === 'cup' || tier === 'challenge') {
    const band = localBands[tier].find(([last]) => place <= last);
    return band && attendance >= band[1] ? band[2] : 0;
  }
  const band = bands.find(([last]) => place <= last);
  return !band || attendance < band[1]
    ? 0
    : band[tier === 'international' ? 3 : 2];
}

// One player's results, five combined finishes across the three major tiers.
// Unassigned or private events never contribute, even to aggregated totals.
export function majorCircuit2027(circuit: string, results: Finish2027[]) {
  if (!circuit.trim()) throw new RangeError('Missing circuit');
  const seen = new Set<number>();
  const used = { major: 0, cup: 0, challenge: 0 };
  const scores = results
    .filter((r) => r.public === true && r.circuit === circuit)
    .map((r) => {
      if (seen.has(r.tournamentId))
        throw new RangeError('Duplicate tournament');
      seen.add(r.tournamentId);
      return {
        family: family(r.tier),
        tournamentId: r.tournamentId,
        points: championshipPoints2027(r),
      };
    })
    .sort((a, b) => b.points - a.points)
    .filter((r) => ++used[r.family] <= limits[r.family]);
  return {
    scores,
    total: scores.reduce((total, row) => total + row.points, 0),
  };
}

type EventRow = Awaited<
  ReturnType<TournamentsRepository['circuitEvents']>
>[number];
type Results = Awaited<ReturnType<TournamentsRepository['circuitResults']>>;
type Finish = Finish2027 & { name: string; slug: string };

export function sameSeries(a: EventRow, b: EventRow) {
  return (
    a.season === b.season &&
    a.circuit === b.circuit &&
    a.gameId === b.gameId &&
    a.division === b.division
  );
}

export function circuitTable(events: EventRow[], data: Results) {
  const players = new Map<
    string,
    { name: string; results: Finish[]; played: number; earned: number }
  >();
  const calendar = events.map((event) => {
    const seats = data.seats.filter((s) => s.tournamentId === event.id);
    const checkedIn = new Set(
      seats
        .filter((s) => s.stage === 1 && s.checkedInAt != null)
        .map((s) => s.id),
    );
    const attendance = checkedIn.size;
    const participants = new Map(
      seats.filter((s) => checkedIn.has(s.id)).map((s) => [s.id, s]),
    );
    const matches = data.matches.filter((m) => m.tournamentId === event.id);
    const record = new Map<number, { played: number; earned: number }>();
    for (const m of matches) {
      if (
        m.status !== 'completed' ||
        m.topParticipantId == null ||
        m.botParticipantId == null
      )
        continue;
      for (const id of [m.topParticipantId, m.botParticipantId]) {
        const stat = record.get(id) ?? { played: 0, earned: 0 };
        stat.played++;
        stat.earned +=
          m.winnerParticipantId === null
            ? 1
            : m.winnerParticipantId === id
              ? 2
              : 0;
        record.set(id, stat);
      }
    }
    const swiss = computeStandings(
      [...participants.keys()],
      matches.filter((m) => m.bracket === 'swiss'),
      'resistance',
    );
    const ranks = new Map(swiss.map((s) => [s.participantId, s.rank]));
    const lost = new Map<number, number>();
    for (const m of matches) {
      if (
        m.bracket !== 'winners' ||
        m.status !== 'completed' ||
        !m.winnerParticipantId
      )
        continue;
      const id =
        m.winnerParticipantId === m.topParticipantId
          ? m.botParticipantId
          : m.topParticipantId;
      if (id != null) lost.set(id, m.roundNumber);
    }
    // Cut exits sort by round then by the original Swiss seed. Earlier
    // Swiss exits cannot leapfrog a player who reached the next stage.
    const ordered = [...participants.values()].sort(
      (a, b) =>
        Number(b.id === event.champion) - Number(a.id === event.champion) ||
        b.stage - a.stage ||
        (lost.get(b.id) ?? 0) - (lost.get(a.id) ?? 0) ||
        (a.format === 'single'
          ? a.seed - b.seed
          : ranks.get(a.id)! - ranks.get(b.id)!),
    );
    ordered.forEach((seat, index) => {
      if (seat.status === 'disqualified') return;
      // Guests have no cross-event identity. Never merge by display name.
      const key =
        seat.userId == null ? 'seat-' + seat.id : 'user-' + seat.userId;
      const player = players.get(key) ?? {
        name: seat.name,
        results: [] as Finish[],
        played: 0,
        earned: 0,
      };
      player.played += record.get(seat.id)?.played ?? 0;
      player.earned += record.get(seat.id)?.earned ?? 0;
      player.results.push({
        tournamentId: event.id,
        circuit: event.circuit,
        public: true,
        tier: event.tier as Tier,
        place: index + 1,
        attendance,
        name: event.name,
        slug: event.slug,
      });
      players.set(key, player);
    });
    return {
      id: event.id,
      name: event.name,
      slug: event.slug,
      tier: event.tier,
      start: event.start,
      attendance,
    };
  });
  const rows = Array.from(players.values(), (p) => {
    const { total, scores } = majorCircuit2027(events[0].circuit!, p.results);
    return {
      name: p.name,
      points: total,
      winRate: p.played ? p.earned / (2 * p.played) : 0,
      played: p.played,
      rank: 0,
      results: p.results.map((r) => ({
        slug: r.slug,
        name: r.name,
        place: r.place,
        points: championshipPoints2027(r),
        tier: r.tier,
        counted: scores.some(
          (v) => v.tournamentId === r.tournamentId && v.points > 0,
        ),
      })),
    };
  }).sort(
    (a, b) =>
      b.points - a.points ||
      b.winRate - a.winRate ||
      a.name.localeCompare(b.name),
  );
  rows.forEach((r, i) => {
    r.rank =
      i && rows[i - 1].points === r.points && rows[i - 1].winRate === r.winRate
        ? rows[i - 1].rank
        : i + 1;
  });
  const major = bands.map(([last, min, pts]) => [last, min, pts]);
  return {
    calendar,
    rows,
    ruleset: 2027,
    limits,
    awards: {
      ...localBands,
      regional: major,
      special: major,
      international: bands.map(([last, min, , pts]) => [last, min, pts]),
    },
  };
}
