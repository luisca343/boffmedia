import {
  ARCADE_RESET_HOUR,
  ARCADE_TIME_ZONE,
  arcadeDayOf,
  claimedToday,
  nextArcadeReset,
} from './arcade-day';

const at = (iso: string) => new Date(iso);

describe('arcade-day', () => {
  it('exposes the zone and the reset hour', () => {
    expect(ARCADE_TIME_ZONE).toBe('Europe/Madrid');
    expect(ARCADE_RESET_HOUR).toBe(6);
  });

  describe('arcadeDayOf', () => {
    it('keeps the previous day at 05:59 Madrid and rolls over at 06:00 (winter)', () => {
      // 2026-01-15 05:59 CET = 04:59Z
      expect(arcadeDayOf(at('2026-01-15T04:59:00Z'))).toBe('2026-01-14');
      expect(arcadeDayOf(at('2026-01-15T05:00:00Z'))).toBe('2026-01-15');
    });

    it('keeps the previous day at 05:59 Madrid and rolls over at 06:00 (summer)', () => {
      // 2026-07-15 05:59 CEST = 03:59Z
      expect(arcadeDayOf(at('2026-07-15T03:59:00Z'))).toBe('2026-07-14');
      expect(arcadeDayOf(at('2026-07-15T04:00:00Z'))).toBe('2026-07-15');
    });

    it('crosses a month boundary', () => {
      expect(arcadeDayOf(at('2026-03-01T04:00:00Z'))).toBe('2026-02-28');
    });

    it('handles the fall-back day 2026-10-25 and the day before', () => {
      expect(arcadeDayOf(at('2026-10-24T03:59:00Z'))).toBe('2026-10-23');
      expect(arcadeDayOf(at('2026-10-24T04:00:00Z'))).toBe('2026-10-24');
      // 05:59 CET = 04:59Z, 06:00 CET = 05:00Z
      expect(arcadeDayOf(at('2026-10-25T04:59:00Z'))).toBe('2026-10-24');
      expect(arcadeDayOf(at('2026-10-25T05:00:00Z'))).toBe('2026-10-25');
    });

    it('handles the spring-forward day 2027-03-28 and the day before', () => {
      // 05:59 CET = 04:59Z the day before the change, 06:00 CET = 05:00Z
      expect(arcadeDayOf(at('2027-03-27T04:59:00Z'))).toBe('2027-03-26');
      expect(arcadeDayOf(at('2027-03-27T05:00:00Z'))).toBe('2027-03-27');
      // 05:59 CEST = 03:59Z, 06:00 CEST = 04:00Z
      expect(arcadeDayOf(at('2027-03-28T03:59:00Z'))).toBe('2027-03-27');
      expect(arcadeDayOf(at('2027-03-28T04:00:00Z'))).toBe('2027-03-28');
    });
  });

  describe('nextArcadeReset', () => {
    it('is today at 06:00 before the reset and tomorrow after it', () => {
      expect(nextArcadeReset(at('2026-01-15T04:59:00Z')).toISOString()).toBe(
        '2026-01-15T05:00:00.000Z',
      );
      expect(nextArcadeReset(at('2026-01-15T05:00:00Z')).toISOString()).toBe(
        '2026-01-16T05:00:00.000Z',
      );
    });

    it('lands on 06:00 CEST in summer', () => {
      expect(nextArcadeReset(at('2026-07-15T10:00:00Z')).toISOString()).toBe(
        '2026-07-16T04:00:00.000Z',
      );
    });

    it('crosses the fall-back change (2026-10-25)', () => {
      expect(nextArcadeReset(at('2026-10-24T10:00:00Z')).toISOString()).toBe(
        '2026-10-25T05:00:00.000Z',
      );
      expect(nextArcadeReset(at('2026-10-25T05:00:00Z')).toISOString()).toBe(
        '2026-10-26T05:00:00.000Z',
      );
    });

    it('crosses the spring-forward change (2027-03-28)', () => {
      expect(nextArcadeReset(at('2027-03-27T10:00:00Z')).toISOString()).toBe(
        '2027-03-28T04:00:00.000Z',
      );
      expect(nextArcadeReset(at('2027-03-28T04:00:00Z')).toISOString()).toBe(
        '2027-03-29T04:00:00.000Z',
      );
    });

    it('agrees with arcadeDayOf: the reset starts the next Arcade day', () => {
      for (const iso of [
        '2026-01-15T12:00:00Z',
        '2026-10-24T12:00:00Z',
        '2026-10-25T12:00:00Z',
        '2027-03-27T12:00:00Z',
        '2027-03-28T12:00:00Z',
      ]) {
        const now = at(iso);
        const reset = nextArcadeReset(now);
        const before = new Date(reset.getTime() - 60_000);
        expect(arcadeDayOf(before)).toBe(arcadeDayOf(now));
        expect(arcadeDayOf(reset)).not.toBe(arcadeDayOf(now));
      }
    });
  });

  describe('claimedToday', () => {
    const now = at('2026-01-15T12:00:00Z');

    it('is false for a fresh row (totalClaims 0), whatever its timestamp', () => {
      expect(claimedToday({ totalClaims: 0, lastClaimed: now }, now)).toBe(
        false,
      );
    });

    it('is true when the last claim is in the same Arcade day', () => {
      expect(
        claimedToday(
          { totalClaims: 3, lastClaimed: at('2026-01-15T05:00:00Z') },
          now,
        ),
      ).toBe(true);
    });

    it('is false when the last claim was before the reset', () => {
      expect(
        claimedToday(
          { totalClaims: 3, lastClaimed: at('2026-01-15T04:59:00Z') },
          now,
        ),
      ).toBe(false);
    });
  });
});
