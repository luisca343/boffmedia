import { BadRequestException } from '@nestjs/common';
import type { CreatePhaseDto } from './dto/create-phase.dto';

// Play! Pokémon Tournament Rules Handbook §5.5.6, variants 1 and 5.
// Upper attendance bound, first Swiss rounds, point threshold, second rounds, cut.
const single = [
  [7, 3, 0, 0, 0],
  [8, 3, 0, 0, 2],
  [16, 4, 0, 0, 4],
  [32, 5, 0, 0, 8],
  [64, 6, 0, 0, 8],
  [128, 7, 0, 0, 8],
  [226, 8, 0, 0, 8],
  [256, 8, 0, 0, 16],
  [409, 9, 0, 0, 16],
  [512, 9, 0, 0, 32],
  [Infinity, 10, 0, 0, 32],
];
const multi = [
  [8, 3, 0, 0, 0],
  [16, 4, 0, 0, 2],
  [32, 6, 0, 0, 4],
  [64, 7, 0, 0, 6],
  [128, 7, 13, 2, 8],
  [256, 8, 16, 2, 8],
  [512, 8, 16, 3, 8],
  [1024, 8, 16, 4, 8],
  [2048, 8, 16, 5, 8],
  [4096, 8, 16, 6, 8],
  [8192, 9, 19, 6, 8],
];

export function vgcTemplate(
  attendance: number,
  days: number,
): CreatePhaseDto[] {
  if (
    !Number.isSafeInteger(attendance) ||
    attendance < 4 ||
    ![1, 2, 3].includes(days)
  )
    throw new BadRequestException(
      'VGC requires at least four entrants and one to three days',
    );
  const row = (days === 1 ? single : multi).find(
    ([size]) => attendance <= size,
  );
  if (!row)
    throw new BadRequestException(
      'No published two-phase structure above 8192',
    );
  const [, first, threshold, second, cut] = row;
  const swiss = (rounds: number, name: string): CreatePhaseDto => ({
    format: 'swiss',
    rounds,
    name,
    bestOf: 3,
    tiebreakProfile: 'resistance',
  });
  const plan = [swiss(first, 'VGC · Suizo 1')];
  if (second) {
    Object.assign(plan[0], {
      advanceType: 'min_points',
      advanceCount: threshold,
    });
    plan.push({ ...swiss(second, 'VGC · Suizo 2'), carryStandings: true });
  }
  if (cut) {
    Object.assign(plan[plan.length - 1], {
      advanceType: days === 1 ? 'top_n' : 'asymmetric',
      advanceCount: cut,
    });
    plan.push({
      name: 'Top Cut',
      format: 'single',
      bestOf: 3,
      thirdPlace: false,
      tiebreakProfile: 'resistance',
    });
  }
  return plan;
}
