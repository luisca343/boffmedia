import {
  flipGames,
  gamesToScores,
  validGamesString,
  validVgcBo3,
} from './match-report.util';
import { computeStandings } from './standings.util';

describe('VGC handbook 4.4', () => {
  it.each(['WW', 'LL', 'TWT', 'LTT', 'TWW', 'WLTW', 'TTTL', 'WLW'])(
    'accepts a decided series %s',
    (g) => {
      for (const swiss of [true, false]) {
        expect(validVgcBo3(g, swiss)).toBe(true);
        expect(validVgcBo3(flipGames(g), swiss)).toBe(true);
      }
    },
  );
  it.each([
    'WT',
    'WL',
    'TTT',
    'TWL',
    'WWT',
    'TWWL',
    'TTTWW',
    'TLWLL',
    'TWX',
    '',
  ])('rejects unfinished or excessive games %s', (g) => {
    expect(validVgcBo3(g, true)).toBe(false);
    expect(validVgcBo3(g, false)).toBe(false);
  });
  it('only Swiss may finish tied after sudden death', () => {
    expect(validVgcBo3('WLTT', true)).toBe(true);
    expect(validVgcBo3('WLTT', false)).toBe(false);
    expect(validVgcBo3('WLTTW', false)).toBe(true);
    expect(validVgcBo3('WLTTW', true)).toBe(false);
    expect(validVgcBo3('TTTT', true)).toBe(true);
    expect(validGamesString('WLTT', 3)).toBe(false);
    expect(gamesToScores('WLTT')).toEqual({ wins: 1, losses: 1 });
    const rows = computeStandings(
      [1, 2],
      [
        {
          status: 'completed',
          topParticipantId: 1,
          botParticipantId: 2,
          topScore: 1,
          botScore: 1,
          winnerParticipantId: null,
        } as never,
      ],
      'resistance',
    );
    expect(rows.map((r) => r.pts)).toEqual([1, 1]);
  });
});
