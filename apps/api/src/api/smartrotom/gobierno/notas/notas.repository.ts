import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  GobCasoKind,
  GobiernoCasoNota,
  gobiernoApelaciones,
  gobiernoBuscados,
  gobiernoCasoNotas,
  gobiernoDenuncias,
  gobiernoExpedientes,
  gobiernoMultas,
  gobiernoSubastas,
} from '@/_db/schema/SmartRotomGobierno';

// What the notes service needs to know about a case: whose paperwork it is, whether it is open,
// and the code the audit log names it by. Subastas and buscados have no citizen party.
export interface CasoRef {
  code: string;
  citizenUuid: string | null;
  // Denuncias only: the reported person, who must never learn who the reporter is.
  accusedUuid?: string | null;
  open: boolean;
}

@Injectable()
export class NotasRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async findCase(kind: GobCasoKind, id: number): Promise<CasoRef | null> {
    switch (kind) {
      case 'denuncia': {
        const [r] = await this.db
          .select()
          .from(gobiernoDenuncias)
          .where(eq(gobiernoDenuncias.id, id));
        return r
          ? {
              code: r.code,
              citizenUuid: r.reporterUuid,
              accusedUuid: r.accusedUuid,
              open: r.status === 'pending' || r.status === 'reviewing',
            }
          : null;
      }
      case 'multa': {
        const [r] = await this.db
          .select()
          .from(gobiernoMultas)
          .where(eq(gobiernoMultas.id, id));
        return r
          ? {
              code: r.code,
              citizenUuid: r.playerUuid,
              open: r.status === 'pending',
            }
          : null;
      }
      case 'apelacion': {
        const [r] = await this.db
          .select()
          .from(gobiernoApelaciones)
          .where(eq(gobiernoApelaciones.id, id));
        return r
          ? {
              code: r.code,
              citizenUuid: r.playerUuid,
              open: r.status !== 'upheld' && r.status !== 'overturned',
            }
          : null;
      }
      case 'expediente': {
        const [r] = await this.db
          .select()
          .from(gobiernoExpedientes)
          .where(eq(gobiernoExpedientes.id, id));
        return r
          ? {
              code: r.code,
              citizenUuid: r.subjectUuid,
              open: r.status !== 'closed',
            }
          : null;
      }
      case 'buscado': {
        const [r] = await this.db
          .select()
          .from(gobiernoBuscados)
          .where(eq(gobiernoBuscados.id, id));
        return r
          ? { code: r.code, citizenUuid: null, open: r.status === 'active' }
          : null;
      }
      case 'subasta': {
        const [r] = await this.db
          .select()
          .from(gobiernoSubastas)
          .where(eq(gobiernoSubastas.id, id));
        return r
          ? { code: r.code, citizenUuid: null, open: r.status === 'live' }
          : null;
      }
    }
  }

  async list(kind: GobCasoKind, id: number): Promise<GobiernoCasoNota[]> {
    return this.db
      .select()
      .from(gobiernoCasoNotas)
      .where(
        and(
          eq(gobiernoCasoNotas.caseKind, kind),
          eq(gobiernoCasoNotas.caseId, id),
        ),
      )
      .orderBy(asc(gobiernoCasoNotas.createdAt), asc(gobiernoCasoNotas.id));
  }

  async create(data: {
    kind: GobCasoKind;
    id: number;
    authorUuid: string;
    text: string;
  }): Promise<GobiernoCasoNota> {
    const result = await this.db.insert(gobiernoCasoNotas).values({
      caseKind: data.kind,
      caseId: data.id,
      authorUuid: data.authorUuid,
      text: data.text,
    });
    const [row] = await this.db
      .select()
      .from(gobiernoCasoNotas)
      .where(eq(gobiernoCasoNotas.id, result[0].insertId));
    return row;
  }
}
