import {
  FurretQuizStored,
  SubmissionKind,
  SubmissionStatus,
} from '@/_db/schema/SmartRotomDocuments';

// Issue-level Furret Today data: the weekly poll and its votes. Issues
// themselves are still derived from rotom_news.issue; a row here exists only
// once staff saved something for that number.

export interface FurretIssueRow {
  issue: number;
  pollQuestion: string | null;
  pollOptions: string[] | null;
  pollClosesAt: Date | null;
  pollOpen: boolean;
  briefTitle: string | null;
  briefWhen: string | null;
  posterImageUrl: string | null;
  posterCaption: string | null;
  quizTitle: string | null;
  quiz: FurretQuizStored | null;
}

// Undefined keeps the stored value, null clears it.
export interface FurretIssueWrite {
  pollQuestion?: string | null;
  pollOptions?: string[] | null;
  pollClosesAt?: Date | null;
  pollOpen?: boolean;
  briefTitle?: string | null;
  briefWhen?: string | null;
  posterImageUrl?: string | null;
  posterCaption?: string | null;
  quizTitle?: string | null;
  quiz?: FurretQuizStored | null;
}

export interface FurretOptionCount {
  option: number;
  votes: number;
}

// A reader submission (photo or letter). `username` comes from rotom_users;
// null only if the player row is gone.
export interface FurretSubmissionRow {
  id: number;
  issue: number;
  kind: SubmissionKind;
  userUuid: string;
  username: string | null;
  imageUrl: string | null;
  text: string | null;
  reply: string | null;
  status: SubmissionStatus;
  createdAt: Date;
}

export interface FurretSubmissionInsert {
  kind: SubmissionKind;
  userUuid: string;
  text: string | null;
}

// Undefined keeps the stored value, null clears it.
export interface FurretSubmissionWrite {
  status?: SubmissionStatus;
  reply?: string | null;
  imageUrl?: string | null;
}

// Operations bound to the transaction that holds the issue lock.
export interface FurretIssueTxOps {
  countVotes(): Promise<number>;
  upsertIssue(fields: FurretIssueWrite): Promise<void>;
  // One row per (issue, player): a second vote replaces the option.
  upsertVote(userUuid: string, option: number): Promise<void>;
  // Submissions of the locked issue. The issue lock serialises every quota,
  // limit and winner decision, so these counts cannot go stale mid-decision.
  countSubmissions(
    kind: SubmissionKind,
    statuses: readonly SubmissionStatus[],
    filter?: { userUuid?: string; excludeId?: number },
  ): Promise<number>;
  findSubmission(id: number): Promise<FurretSubmissionRow | null>;
  insertSubmission(values: FurretSubmissionInsert): Promise<number>;
  updateSubmission(id: number, fields: FurretSubmissionWrite): Promise<void>;
  // The winner swap: every photo winner except `exceptId` goes back to pending.
  demoteWinners(exceptId: number): Promise<void>;
}

export interface IFurretRepository {
  findIssue(issue: number): Promise<FurretIssueRow | null>;
  findLatestPublishedIssue(): Promise<number | null>;
  issueHasArticles(issue: number, publishedOnly: boolean): Promise<boolean>;
  countVotesByOption(issue: number): Promise<FurretOptionCount[]>;
  findVote(issue: number, userUuid: string): Promise<number | null>;
  findSubmission(id: number): Promise<FurretSubmissionRow | null>;
  /** Staff list: every status, newest first. */
  listSubmissions(
    issue: number,
    kind: SubmissionKind,
  ): Promise<FurretSubmissionRow[]>;
  /** What readers may see: winner, finalist and published rows only. */
  listShowcase(issue: number): Promise<FurretSubmissionRow[]>;
  /**
   * Runs `work` in one transaction holding the issue row's lock (SELECT ...
   * FOR UPDATE). `create` inserts an empty row first so there is something to
   * lock; it rolls back with the transaction if `work` throws. `row` is the
   * locked row, null when none exists (only possible without `create`).
   */
  withIssueLock<T>(
    issue: number,
    opts: { create: boolean },
    work: (row: FurretIssueRow | null, ops: FurretIssueTxOps) => Promise<T>,
  ): Promise<T>;
}
