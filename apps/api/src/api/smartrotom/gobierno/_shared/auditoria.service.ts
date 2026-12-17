import { Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import {
  AuditoriaRepository,
  CreateAuditoriaData,
} from './auditoria.repository';
import { ListAuditoriaQueryDto } from './dto/list-auditoria-query.dto';
import { GobiernoAuditoriaListEntity } from './entities/auditoria.entity';
import { PeopleRepository } from './people.repository';
import {
  RESERVED_PERSON,
  RESERVED_UUID,
  toPersonRef,
} from './entities/person-ref.entity';

const DENUNCIA_TARGET = /^denuncia (\S+)/;

// Append-only ledger of every mutating action across the gobierno module. Serves both the
// «Auditoría» screen (Gobierno dept) and the «Actividad» log (Administración) — same table,
// filtered differently by the frontend. Nothing here is ever updated or deleted.
@Injectable()
export class AuditoriaService {
  constructor(
    private readonly logger: Logger,
    private readonly auditoriaRepository: AuditoriaRepository,
    private readonly peopleRepository: PeopleRepository,
  ) {}

  async log(data: CreateAuditoriaData): Promise<void> {
    try {
      await this.auditoriaRepository.log(data);
    } catch (error: any) {
      // Auditing must never block the mutation it is describing.
      this.logger.error('Failed to write auditoria row:', error);
    }
  }

  /**
   * `viewerUuid` is the officer reading. When they are the accused of a denuncia, every row of that
   * report written by its reporter (the report itself, a withdrawal, a note) loses its actor, so
   * the log never tells the accused who reported them. Rows keep their shape.
   */
  async list(
    query: ListAuditoriaQueryDto,
    viewerUuid?: string,
  ): Promise<GobiernoAuditoriaListEntity> {
    const {
      items: rows,
      total: rawTotal,
      page,
      pageSize,
    } = await this.auditoriaRepository.list(query, viewerUuid);

    let items = rows;
    const hidden = new Set<number>();
    if (viewerUuid) {
      const codeOf = (target: string) => DENUNCIA_TARGET.exec(target)?.[1];
      const reporters = await this.auditoriaRepository.reportersOfAccused(
        Array.from(
          new Set(
            rows.map((r) => codeOf(r.target)).filter((c): c is string => !!c),
          ),
        ),
        viewerUuid,
      );
      for (const r of rows) {
        const code = codeOf(r.target);
        const reporter = code ? reporters.get(code) : undefined;
        if (reporter && (r.action === 'withdraw' || r.actorUuid === reporter)) {
          hidden.add(r.id);
        }
      }
      // Filtering by actor must not confirm that the reporter acted: the repository leaves those rows
      // out of the query itself, so items and total both exclude them; this is only a second guard.
      if (query.actorUuid && hidden.size > 0) {
        items = rows.filter((r) => !hidden.has(r.id));
      }
    }

    const names = await this.peopleRepository.findUsernames(
      items.map((row) => row.actorUuid),
    );

    return {
      items: items.map((row) =>
        hidden.has(row.id)
          ? {
              ...row,
              actorUuid: RESERVED_UUID,
              actor: RESERVED_PERSON,
              metadata: null,
            }
          : {
              ...row,
              actor: toPersonRef(row.actorUuid, names),
              metadata:
                (row.metadata as Record<string, unknown> | null) ?? null,
            },
      ),
      total: rawTotal,
      page,
      pageSize,
    };
  }
}
