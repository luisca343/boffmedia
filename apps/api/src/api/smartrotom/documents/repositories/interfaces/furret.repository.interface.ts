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
}

// Undefined keeps the stored value, null clears it.
export interface FurretIssueWrite {
  pollQuestion?: string | null;
  pollOptions?: string[] | null;
  pollClosesAt?: Date | null;
  pollOpen?: boolean;
  briefTitle?: string | null;
  briefWhen?: string | null;
}

export interface FurretOptionCount {
  option: number;
  votes: number;
}

// Operations bound to the transaction that holds the issue lock.
export interface FurretIssueTxOps {
  countVotes(): Promise<number>;
  upsertIssue(fields: FurretIssueWrite): Promise<void>;
  // One row per (issue, player): a second vote replaces the option.
  upsertVote(userUuid: string, option: number): Promise<void>;
}

export interface IFurretRepository {
  findIssue(issue: number): Promise<FurretIssueRow | null>;
  findLatestPublishedIssue(): Promise<number | null>;
  issueHasArticles(issue: number, publishedOnly: boolean): Promise<boolean>;
  countVotesByOption(issue: number): Promise<FurretOptionCount[]>;
  findVote(issue: number, userUuid: string): Promise<number | null>;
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
