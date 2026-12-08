import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomNews,
  rotomNewsIssues,
  rotomNewsIssueVotes,
  rotomNewsSubmissions,
  SubmissionKind,
  SubmissionStatus,
} from '@/_db/schema/SmartRotomDocuments';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  FurretIssueRow,
  FurretIssueTxOps,
  FurretIssueWrite,
  FurretOptionCount,
  FurretSubmissionInsert,
  FurretSubmissionRow,
  FurretSubmissionWrite,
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
  posterImageUrl: rotomNewsIssues.posterImageUrl,
  posterCaption: rotomNewsIssues.posterCaption,
  quizTitle: rotomNewsIssues.quizTitle,
  quiz: rotomNewsIssues.quiz,
};

const SUBMISSION_COLUMNS = {
  id: rotomNewsSubmissions.id,
  issue: rotomNewsSubmissions.issue,
  kind: rotomNewsSubmissions.kind,
  userUuid: rotomNewsSubmissions.userUuid,
  username: rotomUsers.username,
  imageUrl: rotomNewsSubmissions.imageUrl,
  text: rotomNewsSubmissions.text,
  reply: rotomNewsSubmissions.reply,
  status: rotomNewsSubmissions.status,
  createdAt: rotomNewsSubmissions.createdAt,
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

  async findSubmission(id: number): Promise<FurretSubmissionRow | null> {
    const rows = await this.db
      .select(SUBMISSION_COLUMNS)
      .from(rotomNewsSubmissions)
      .leftJoin(rotomUsers, eq(rotomUsers.uuid, rotomNewsSubmissions.userUuid))
      .where(eq(rotomNewsSubmissions.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async listSubmissions(
    issue: number,
    kind: SubmissionKind,
  ): Promise<FurretSubmissionRow[]> {
    return this.db
      .select(SUBMISSION_COLUMNS)
      .from(rotomNewsSubmissions)
      .leftJoin(rotomUsers, eq(rotomUsers.uuid, rotomNewsSubmissions.userUuid))
      .where(
        and(
          eq(rotomNewsSubmissions.issue, issue),
          eq(rotomNewsSubmissions.kind, kind),
        ),
      )
      .orderBy(desc(rotomNewsSubmissions.id));
  }

  async listShowcase(issue: number): Promise<FurretSubmissionRow[]> {
    return this.db
      .select(SUBMISSION_COLUMNS)
      .from(rotomNewsSubmissions)
      .leftJoin(rotomUsers, eq(rotomUsers.uuid, rotomNewsSubmissions.userUuid))
      .where(
        and(
          eq(rotomNewsSubmissions.issue, issue),
          inArray(rotomNewsSubmissions.status, [
            'winner',
            'finalist',
            'published',
          ]),
        ),
      )
      .orderBy(rotomNewsSubmissions.id);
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
        countSubmissions: async (
          kind: SubmissionKind,
          statuses: readonly SubmissionStatus[],
          filter?: { userUuid?: string; excludeId?: number },
        ) => {
          const rows = await tx
            .select({ n: sql<number>`COUNT(*)`.as('n') })
            .from(rotomNewsSubmissions)
            .where(
              and(
                eq(rotomNewsSubmissions.issue, issue),
                eq(rotomNewsSubmissions.kind, kind),
                inArray(rotomNewsSubmissions.status, [...statuses]),
                filter?.userUuid
                  ? eq(rotomNewsSubmissions.userUuid, filter.userUuid)
                  : undefined,
                filter?.excludeId !== undefined
                  ? ne(rotomNewsSubmissions.id, filter.excludeId)
                  : undefined,
              ),
            );
          return Number(rows[0]?.n ?? 0);
        },
        findSubmission: async (id: number) => {
          const rows = await tx
            .select(SUBMISSION_COLUMNS)
            .from(rotomNewsSubmissions)
            .leftJoin(
              rotomUsers,
              eq(rotomUsers.uuid, rotomNewsSubmissions.userUuid),
            )
            .where(eq(rotomNewsSubmissions.id, id))
            .limit(1);
          return rows[0] ?? null;
        },
        insertSubmission: async (values: FurretSubmissionInsert) => {
          const [result] = await tx
            .insert(rotomNewsSubmissions)
            .values({ issue, ...values });
          return Number(result.insertId);
        },
        updateSubmission: async (id: number, fields: FurretSubmissionWrite) => {
          if (Object.values(fields).every((v) => v === undefined)) return;
          await tx
            .update(rotomNewsSubmissions)
            .set(fields)
            .where(eq(rotomNewsSubmissions.id, id));
        },
        demoteWinners: async (exceptId: number) => {
          await tx
            .update(rotomNewsSubmissions)
            .set({ status: 'pending' })
            .where(
              and(
                eq(rotomNewsSubmissions.issue, issue),
                eq(rotomNewsSubmissions.kind, 'foto'),
                eq(rotomNewsSubmissions.status, 'winner'),
                ne(rotomNewsSubmissions.id, exceptId),
              ),
            );
        },
      };

      return work(locked[0] ?? null, ops);
    });
  }
}
