/**
 * The Arcade day: it rolls over at 06:00 Europe/Madrid, not at midnight and not at the
 * server's local time. Pure functions, no Nest or drizzle import.
 */
export const ARCADE_TIME_ZONE = 'Europe/Madrid';
export const ARCADE_RESET_HOUR = 6;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: ARCADE_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

type MadridParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function madridParts(at: Date): MadridParts {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(at)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** The Madrid wall clock of an instant, read as if it were UTC. */
function wallAsUtc(at: Date): number {
  const p = madridParts(at);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** 'YYYY-MM-DD' of the Arcade day an instant belongs to. */
export function arcadeDayOf(at: Date | string | number): string {
  const p = madridParts(new Date(at));
  // Calendar arithmetic on the Madrid date through UTC, which has no DST.
  const day = new Date(Date.UTC(p.year, p.month - 1, p.day));
  if (p.hour < ARCADE_RESET_HOUR) day.setUTCDate(day.getUTCDate() - 1);
  return `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
}

/** The instant of the next 06:00 Madrid after `now` (today's if it has not passed yet). */
export function nextArcadeReset(now: Date): Date {
  const p = madridParts(now);
  const target = new Date(Date.UTC(p.year, p.month - 1, p.day));
  if (p.hour >= ARCADE_RESET_HOUR) target.setUTCDate(target.getUTCDate() + 1);
  const guess = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate(),
    ARCADE_RESET_HOUR,
  );
  // Convert the Madrid wall time to an instant: subtract the zone offset, then settle it
  // once more in case the first guess fell on the other side of a DST change.
  let result = guess - (wallAsUtc(new Date(guess)) - guess);
  result = guess - (wallAsUtc(new Date(result)) - result);
  return new Date(result);
}

/** Whether a streak row has already claimed during the current Arcade day. */
export function claimedToday(
  row: { totalClaims: number | null; lastClaimed: Date | string | null },
  now: Date,
): boolean {
  if (!row.totalClaims || row.totalClaims <= 0 || !row.lastClaimed) {
    return false;
  }
  return arcadeDayOf(row.lastClaimed) === arcadeDayOf(now);
}
