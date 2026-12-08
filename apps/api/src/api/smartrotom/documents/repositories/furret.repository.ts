import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomNews,
  rotomNewsIssues,
  rotomNewsIssueVotes,
} from '@/_db/schema/SmartRotomDocuments';
import {
  FurretIssueRow,
  FurretIssueTxOps,
  FurretIssueWrite,
  FurretOptionCount,
  IFurretRepository,
} from './interfaces/furret.repository.interface';

const ISSUE_COLUMNS = {
  issue: rotomNewsIssues.issue,
  pollQuestion: rotomNewsIssues.pollQuestion,
  pollOptions: rotomNewsIssues.pollOptions,
  pollClosesAt: rotomNewsIssues.pollClosesAt,
  pollOpen: rotomNewsIssues.pollOpen,
  briefTitle: rotomNewsIssues.briefTitle,
  briefWhen: rotomNewsIssues.briefWhen,
};

@Injectable()
export class FurretRepository implements IFurretRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  async findIssue(issue: number): Promise<FurretIssueRow | null> {
    const rows = await this.db
      .select(ISSUE_COLUMNS)
      .from(rotomNewsIssues)
      .where(eq(rotomNewsIssues.issue, issue))
      .limit(1);
    return rows[0] ?? null;
  }

  async findLatestPublishedIssue(): Promise<number | null> {
    const rows = await this.db
      .select({ issue: rotomNews.issue })
      .from(rotomNews)
      .where(
        and(eq(rotomNews.published, true), sql`${rotomNews.issue} IS NOT NULL`),
      )
      .orderBy(desc(rotomNews.issue))
      .limit(1);
    return rows[0]?.issue ?? null;
  }

  async issueHasArticles(
    issue: number,
    publishedOnly: boolean,
  ): Promise<boolean> {
    const rows = await this.db
      .select({ id: rotomNews.id })
      .from(rotomNews)
      .where(
        publishedOnly
          ? and(eq(rotomNews.issue, issue), eq(rotomNews.published, true))
          : eq(rotomNews.issue, issue),
      )
      .limit(1);
    return rows.length > 0;
  }

  async countVotesByOption(issue: number): Promise<FurretOptionCount[]> {
    const rows = await this.db
      .select({
        option: rotomNewsIssueVotes.option,
        votes: sql<number>`COUNT(*)`.as('votes'),
      })
      .from(rotomNewsIssueVotes)
      .where(eq(rotomNewsIssueVotes.issue, issue))
      .groupBy(rotomNewsIssueVotes.option);
    return rows.map((r) => ({ option: r.option, votes: Number(r.votes) }));
  }

  async findVote(issue: number, userUuid: string): Promise<number | null> {
    const rows = await this.db
      .select({ option: rotomNewsIssueVotes.option })
      .from(rotomNewsIssueVotes)
      .where(
        and(
          eq(rotomNewsIssueVotes.issue, issue),
          eq(rotomNewsIssueVotes.userUuid, userUuid),
        ),
      )
      .limit(1);
    return rows[0]?.option ?? null;
  }

  async withIssueLock<T>(
    issue: number,
    opts: { create: boolean },
    work: (row: FurretIssueRow | null, ops: FurretIssueTxOps) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      if (opts.create) {
        // No-op update when the row exists: only here so there is a row to lock.
        await tx
          .insert(rotomNewsIssues)
          .values({ issue })
          .onDuplicateKeyUpdate({ set: { issue } });
      }
      const locked = await tx
        .select(ISSUE_COLUMNS)
        .from(rotomNewsIssues)
        .where(eq(rotomNewsIssues.issue, issue))
        .limit(1)
        .for('update');

      const ops: FurretIssueTxOps = {
        countVotes: async () => {
          const rows = await tx
            .select({ n: sql<number>`COUNT(*)`.as('n') })
            .from(rotomNewsIssueVotes)
            .where(eq(rotomNewsIssueVotes.issue, issue));
          return Number(rows[0]?.n ?? 0);
        },
        upsertIssue: async (fields: FurretIssueWrite) => {
          // drizzle rejects a SET with nothing defined in it.
          if (Object.values(fields).every((v) => v === undefined)) return;
          await tx
            .update(rotomNewsIssues)
            .set(fields)
            .where(eq(rotomNewsIssues.issue, issue));
        },
        upsertVote: async (userUuid, option) => {
          await tx
            .insert(rotomNewsIssueVotes)
            .values({ issue, userUuid, option })
            .onDuplicateKeyUpdate({ set: { option } });
        },
      };

      return work(locked[0] ?? null, ops);
    });
  }
}
