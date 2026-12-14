import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RookerPollsRepository } from '../repositories/rooker-polls.repository';

export const POLL_MIN_OPTIONS = 2;
export const POLL_MAX_OPTIONS = 4;
export const POLL_OPTION_MAX_LENGTH = 40;

/** How long a poll stays open. A closed poll refuses votes and shows its results to everyone. */
export const POLL_DURATIONS = ['1d', '3d', '1w'] as const;
export type PollDuration = (typeof POLL_DURATIONS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;
const DURATION_MS: Record<PollDuration, number> = {
  '1d': DAY_MS,
  '3d': 3 * DAY_MS,
  '1w': 7 * DAY_MS,
};

export interface PollInput {
  options: string[];
  duration: PollDuration;
}

/**
 * Encuestas (RF-91). Rules live here so RookerService only decides what a trino may carry:
 * 2 to 4 filled options of at most 40 characters, a duration of one day, three days or a week,
 * one final vote per player, and no votes once `expires_at` has passed (read-time, no job).
 */
@Injectable()
export class RookerPollsService {
  constructor(private readonly polls: RookerPollsRepository) {}

  /** Trims, drops empty options and enforces the bounds. Throws 400; touches nothing. */
  validate(input: PollInput): { options: string[]; expiresAt: Date } {
    const options = input.options.map((o) => o.trim()).filter((o) => o !== '');
    if (
      options.length < POLL_MIN_OPTIONS ||
      options.length > POLL_MAX_OPTIONS
    ) {
      throw new BadRequestException(
        `A poll needs ${POLL_MIN_OPTIONS} to ${POLL_MAX_OPTIONS} options`,
      );
    }
    if (options.some((o) => o.length > POLL_OPTION_MAX_LENGTH)) {
      throw new BadRequestException(
        `A poll option is at most ${POLL_OPTION_MAX_LENGTH} characters`,
      );
    }
    // F7: «Sí» and «sí » are the same option, and a poll with two of them cannot be voted on
    // meaningfully.
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
      throw new BadRequestException('A poll cannot repeat an option');
    }
    const ms = DURATION_MS[input.duration];
    if (!ms) throw new BadRequestException('Unknown poll duration');
    return { options, expiresAt: new Date(Date.now() + ms) };
  }

  async create(
    postId: number,
    poll: { options: string[]; expiresAt: Date },
  ): Promise<void> {
    await this.polls.insertPoll(postId, poll.options, poll.expiresAt);
  }

  /** One final vote. 404 no poll, 400 bad option, 409 closed or already voted. */
  async vote(postId: number, uuid: string, option: number): Promise<void> {
    const poll = await this.polls.findPoll(postId);
    if (!poll) throw new NotFoundException(`Trino ${postId} has no poll`);
    if (poll.expiresAt.getTime() <= Date.now()) {
      throw new ConflictException('The poll is closed');
    }
    if (option < 0 || option >= poll.options.length) {
      throw new BadRequestException('That option does not exist');
    }
    if (!(await this.polls.insertVote(postId, uuid, option))) {
      // INSERT IGNORE also swallows the FK error of a poll deleted mid-request: tell the two
      // apart, so a vanished poll is a 404 and not «you already voted».
      if (!(await this.polls.findPoll(postId))) {
        throw new NotFoundException(`Trino ${postId} has no poll`);
      }
      throw new ConflictException('You already voted in this poll');
    }
  }
}
