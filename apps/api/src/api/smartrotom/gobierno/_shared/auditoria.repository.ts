import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, gte, inArray, like, lte, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoAuditoria,
  gobiernoDenuncias,
} from '@/_db/schema/SmartRotomGobierno';
import { ListAuditoriaQueryDto } from './dto/list-auditoria-query.dto';
import { resolvePageSize } from './dto/paged-query.dto';
import { AuditService } from '@api/_repositories/audit.service';

export interface CreateAuditoriaData {
  actorUuid: string;
  action: string;
  target: string;
  dep: string;
  source?: string;
  /** Optional before/after of the change. Stored as JSON, never shown raw to officers. */
  metadata?: Record<string, unknown> | null;
}

@Injectable()
export class AuditoriaRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Delegates to the unified AuditService to maintain a consistent code path
   * across all audit domains (boffmedia, packs, randomizer, gobierno).
   */
  async log(data: CreateAuditoriaData): Promise<void> {
    await this.auditService.record({
      domain: 'gobierno',
      actor: data.actorUuid,
      action: data.action,
      target: data.target,
      dep: data.dep,
      source: data.source,
      metadata: data.metadata,
    });
  }

  /**
   * Of these denuncia codes, the ones filed against `accusedUuid` (a report filed by themselves is
   * left out), with who reported each. Only used to blank the reporter for the accused.
   */
  async reportersOfAccused(
    codes: string[],
    accusedUuid: string,
  ): Promise<Map<string, string>> {
    if (codes.length === 0) return new Map();
    const rows = await this.db
      .select({
        code: gobiernoDenuncias.code,
        reporterUuid: gobiernoDenuncias.reporterUuid,
      })
      .from(gobiernoDenuncias)
      .where(
        and(
          inArray(gobiernoDenuncias.code, codes),
          eq(gobiernoDenuncias.accusedUuid, accusedUuid),
        ),
      );
    return new Map(
      rows
        .filter((r) => r.reporterUuid !== accusedUuid)
        .map((r) => [r.code, r.reporterUuid]),
    );
  }

  /**
   * Rows that would show the viewer (the accused of a denuncia) who reported it: the reporter's own
   * rows on that report, and any withdrawal of it. Part of the WHERE so a page and the total agree.
   */
  private hiddenFromAccused(viewerUuid: string) {
    return sql`exists (
      select 1 from ${gobiernoDenuncias} d
      where d.accused_uuid = ${viewerUuid}
        and d.reporter_uuid <> ${viewerUuid}
        and (${gobiernoAuditoria.target} = concat('denuncia ', d.code)
          or ${gobiernoAuditoria.target} like concat('denuncia ', d.code, ' %'))
        and (${gobiernoAuditoria.action} = 'withdraw'
          or ${gobiernoAuditoria.actorUuid} = d.reporter_uuid)
    )`;
  }

  async list(query: ListAuditoriaQueryDto, viewerUuid?: string) {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);

    const conditions = [
      query.dep ? eq(gobiernoAuditoria.dep, query.dep) : undefined,
      query.actorUuid
        ? eq(gobiernoAuditoria.actorUuid, query.actorUuid)
        : undefined,
      query.source ? eq(gobiernoAuditoria.source, query.source) : undefined,
      // A case code (DEN-4F2A9C) appears inside the target text; wildcards in the code are literal.
      query.ref
        ? like(
            gobiernoAuditoria.target,
            `%${query.ref.replace(/[\\%_]/g, '\\$&')}%`,
          )
        : undefined,
      query.dateFrom
        ? gte(gobiernoAuditoria.createdAt, new Date(query.dateFrom))
        : undefined,
      query.dateTo
        ? lte(gobiernoAuditoria.createdAt, new Date(query.dateTo))
        : undefined,
      // Filtering by actor must not reveal the reporter acted: those rows leave the query, total included.
      viewerUuid && query.actorUuid
        ? sql`not ${this.hiddenFromAccused(viewerUuid)}`
        : undefined,
    ].filter((c) => c !== undefined);
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalRows] = await Promise.all([
      this.db
        .select()
        .from(gobiernoAuditoria)
        .where(where)
        .orderBy(desc(gobiernoAuditoria.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(gobiernoAuditoria)
        .where(where),
    ]);

    return {
      items,
      total: Number(totalRows[0]?.total ?? 0),
      page,
      pageSize: limit,
    };
  }
}
