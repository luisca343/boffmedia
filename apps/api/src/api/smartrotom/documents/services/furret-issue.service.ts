import { Injectable, Inject } from '@nestjs/common';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { FurretQuizStored } from '@/_db/schema/SmartRotomDocuments';
import { FURRET_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  FurretIssueRow,
  FurretIssueWrite,
  IFurretRepository,
} from '../repositories/interfaces/furret.repository.interface';

// What a client sees of one issue's poll. Counts only: voter uuids never leave
// the repository.
export interface FurretIssueState {
  issue: number;
  hasPoll: boolean;
  question: string | null;
  options: string[];
  // The staff toggle as stored.
  open: boolean;
  closesAt: Date | null;
  // Effective: a poll exists and (toggled off or past its close time).
  closed: boolean;
  // At least one vote exists: question and options can no longer change.
  locked: boolean;
  counts: number[];
  total: number;
  myVote: number | null;
  // The issue's «breve» (server notice); null when staff wrote none.
  briefTitle: string | null;
  briefWhen: string | null;
  poster: { imageUrl: string; caption: string | null } | null;
  quiz: (FurretQuizStored & { title: string }) | null;
}

export interface UpdateFurretIssueRequest {
  question?: string | null;
  options?: string[] | null;
  closesAt?: Date | null;
  open?: boolean;
  // Empty or null clears; undefined keeps the stored value.
  briefTitle?: string | null;
  briefWhen?: string | null;
  // null clears, undefined keeps. Shapes are already length-checked by the DTO.
  poster?: { imageUrl: string; caption?: string | null } | null;
  quiz?: (FurretQuizStored & { title: string }) | null;
}

// Outcomes the controller maps to 404/400. Only the two poll rules that change
// what the client does are DomainErrors (FURRET_POLL_CLOSED / _LOCKED).
export type FurretUpdateOutcome =
  | { kind: 'ok'; state: FurretIssueState }
  | { kind: 'no_issue' }
  | { kind: 'invalid'; reason: string };

export type FurretVoteOutcome =
  | { kind: 'ok'; state: FurretIssueState }
  | { kind: 'no_poll' }
  | { kind: 'bad_option' };

// Thrown inside the issue lock so a rejected edit rolls the transaction back:
// without it the row created only to be locked would be committed empty.
class InvalidPollUpdate extends Error {}

const sameOptions = (a: string[] | null, b: string[]): boolean =>
  (a ?? []).length === b.length && (a ?? []).every((x, i) => x === b[i]);

const trimQuiz = (
  q: FurretQuizStored & { title: string },
): FurretQuizStored & { title: string } => ({
  title: q.title.trim(),
  questions: q.questions.map((x) => ({
    text: x.text.trim(),
    options: x.options.map((o) => o.trim()),
  })),
  results: q.results.map((r) => ({
    letter: r.letter,
    title: r.title.trim(),
    text: r.text.trim(),
  })),
});

// The DTO fixes the counts and lengths; this covers what it cannot express:
// blank-after-trim texts and the three result letters used exactly once.
const validQuiz = (q: FurretQuizStored & { title: string }): boolean =>
  Boolean(q.title) &&
  q.questions.length === 3 &&
  q.questions.every(
    (x) => x.text && x.options.length === 3 && x.options.every(Boolean),
  ) &&
  q.results.length === 3 &&
  q.results.every((r) => r.title && r.text) &&
  new Set(q.results.map((r) => r.letter)).size === 3;

const posterOf = (row: FurretIssueRow | null) =>
  row?.posterImageUrl
    ? { imageUrl: row.posterImageUrl, caption: row.posterCaption }
    : null;

const quizOf = (row: FurretIssueRow | null) =>
  row?.quiz && row.quizTitle ? { title: row.quizTitle, ...row.quiz } : null;

@Injectable()
export class FurretIssueService {
  constructor(
    @Inject(FURRET_REPOSITORY_TOKEN) private readonly repo: IFurretRepository,
  ) {}

  /**
   * One issue (or the latest published one). Null only when the issue has
   * neither a row nor published articles. An issue with articles and no row
   * answers with defaults (no poll), so the screens work before staff create
   * anything.
   */
  async getIssue(
    issue: number | 'latest',
    viewerUuid?: string,
  ): Promise<FurretIssueState | null> {
    const n =
      issue === 'latest' ? await this.repo.findLatestPublishedIssue() : issue;
    if (n === null) return null;

    const row = await this.repo.findIssue(n);
    if (!row && !(await this.repo.issueHasArticles(n, true))) return null;
    return this.stateOf(n, row, viewerUuid);
  }

  /**
   * Staff save of the issue's poll. The lock check and the write share one
   * transaction, so a vote landing in between cannot slip past it.
   */
  async updateIssue(
    issue: number,
    patch: UpdateFurretIssueRequest,
  ): Promise<FurretUpdateOutcome> {
    if (
      !(await this.repo.findIssue(issue)) &&
      !(await this.repo.issueHasArticles(issue, false))
    ) {
      return { kind: 'no_issue' };
    }

    const question =
      patch.question === undefined ? undefined : patch.question?.trim() || null;
    const options =
      patch.options === undefined
        ? undefined
        : patch.options === null
          ? null
          : patch.options.map((o) => o.trim());

    const briefTitle =
      patch.briefTitle === undefined
        ? undefined
        : patch.briefTitle?.trim() || null;
    const briefWhen =
      patch.briefWhen === undefined
        ? undefined
        : patch.briefWhen?.trim() || null;

    if (
      options &&
      (options.some((o) => !o) || new Set(options).size !== options.length)
    ) {
      return {
        kind: 'invalid',
        reason: 'Options must be unique and not empty',
      };
    }

    const poster = patch.poster;
    const quiz =
      patch.quiz === undefined || patch.quiz === null
        ? patch.quiz
        : trimQuiz(patch.quiz);
    if (quiz && !validQuiz(quiz)) {
      return {
        kind: 'invalid',
        reason:
          'Quiz needs 3 questions with 3 options each and results a, b and c, all with text',
      };
    }

    try {
      await this.repo.withIssueLock(
        issue,
        { create: true },
        async (row, ops): Promise<'written'> => {
          const textChanged =
            (question !== undefined &&
              question !== (row?.pollQuestion ?? null)) ||
            (options !== undefined &&
              !sameOptions(row?.pollOptions ?? null, options ?? []));
          if (textChanged && (await ops.countVotes()) > 0) {
            throw new ConflictError(
              ApiErrorCode.FURRET_POLL_LOCKED,
              `Poll of issue ${issue} has votes; question and options are locked`,
            );
          }

          const next = {
            question:
              question === undefined ? (row?.pollQuestion ?? null) : question,
            options:
              options === undefined ? (row?.pollOptions ?? null) : options,
            open: patch.open ?? row?.pollOpen ?? false,
          };
          if (
            next.open &&
            (!next.question || (next.options ?? []).length < 2)
          ) {
            throw new InvalidPollUpdate(
              'An open poll needs a question and at least two options',
            );
          }

          const write: FurretIssueWrite = {
            pollQuestion: question,
            pollOptions: options,
            pollClosesAt: patch.closesAt,
            pollOpen: patch.open,
            briefTitle,
            briefWhen,
            posterImageUrl:
              poster === undefined ? undefined : (poster?.imageUrl ?? null),
            posterCaption:
              poster === undefined
                ? undefined
                : poster
                  ? poster.caption?.trim() || null
                  : null,
            quizTitle:
              quiz === undefined ? undefined : quiz ? quiz.title : null,
            quiz:
              quiz === undefined
                ? undefined
                : quiz
                  ? { questions: quiz.questions, results: quiz.results }
                  : null,
          };
          await ops.upsertIssue(write);
          return 'written';
        },
      );
    } catch (error) {
      if (error instanceof InvalidPollUpdate) {
        return { kind: 'invalid', reason: error.message };
      }
      throw error;
    }
    const state = await this.getIssue(issue);
    // The row was just written, so it exists.
    return { kind: 'ok', state: state as FurretIssueState };
  }

  /**
   * A player's vote. One row per (issue, player): voting again replaces the
   * option while the poll is open. Identity is always the session's uuid.
   */
  async vote(
    issue: number,
    userUuid: string,
    option: number,
  ): Promise<FurretVoteOutcome> {
    const outcome = await this.repo.withIssueLock(
      issue,
      { create: false },
      async (row, ops): Promise<FurretVoteOutcome | 'voted'> => {
        if (!row || !this.hasPoll(row)) return { kind: 'no_poll' };
        if (this.isClosed(row)) {
          throw new ConflictError(
            ApiErrorCode.FURRET_POLL_CLOSED,
            `Poll of issue ${issue} is closed`,
          );
        }
        if (option < 0 || option >= (row.pollOptions ?? []).length) {
          return { kind: 'bad_option' };
        }
        await ops.upsertVote(userUuid, option);
        return 'voted';
      },
    );

    if (outcome !== 'voted') return outcome;
    const state = await this.getIssue(issue, userUuid);
    return { kind: 'ok', state: state as FurretIssueState };
  }

  private hasPoll(row: FurretIssueRow): boolean {
    return Boolean(row.pollQuestion) && (row.pollOptions ?? []).length >= 2;
  }

  private isClosed(row: FurretIssueRow, now = new Date()): boolean {
    return (
      !row.pollOpen ||
      (row.pollClosesAt !== null && now.getTime() > row.pollClosesAt.getTime())
    );
  }

  private async stateOf(
    issue: number,
    row: FurretIssueRow | null,
    viewerUuid?: string,
  ): Promise<FurretIssueState> {
    if (!row || !this.hasPoll(row)) {
      return {
        issue,
        hasPoll: false,
        question: null,
        options: [],
        open: row?.pollOpen ?? false,
        closesAt: row?.pollClosesAt ?? null,
        closed: false,
        locked: false,
        counts: [],
        total: 0,
        myVote: null,
        briefTitle: row?.briefTitle ?? null,
        briefWhen: row?.briefWhen ?? null,
        poster: posterOf(row),
        quiz: quizOf(row),
      };
    }

    const options = row.pollOptions ?? [];
    const rows = await this.repo.countVotesByOption(issue);
    const counts = options.map(
      (_, i) => rows.find((r) => r.option === i)?.votes ?? 0,
    );
    const total = rows.reduce((sum, r) => sum + r.votes, 0);
    const myVote = viewerUuid
      ? await this.repo.findVote(issue, viewerUuid)
      : null;

    return {
      issue,
      hasPoll: true,
      question: row.pollQuestion,
      options,
      open: row.pollOpen,
      closesAt: row.pollClosesAt,
      closed: this.isClosed(row),
      locked: total > 0,
      counts,
      total,
      myVote,
      briefTitle: row.briefTitle,
      briefWhen: row.briefWhen,
      poster: posterOf(row),
      quiz: quizOf(row),
    };
  }
}
