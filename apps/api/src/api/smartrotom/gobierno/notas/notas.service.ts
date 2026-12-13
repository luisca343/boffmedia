import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { GobCasoKind } from '@/_db/schema/SmartRotomGobierno';
import { AuditoriaService } from '../_shared/auditoria.service';
import { PeopleRepository } from '../_shared/people.repository';
import {
  RESERVED_PERSON,
  toPersonRef,
} from '../_shared/entities/person-ref.entity';
import { GOB_NEEDS, rankOf } from '../_shared/ranks';
import { NotasRepository } from './notas.repository';
import { CreateNotaDto, NotasQueryDto } from './dto/notas.dto';
import { GobiernoNotaEntity } from './entities/notas.entity';

export const NOTA_MIN_CITIZEN = 10;
export const NOTA_MIN_OFFICER = 6;

// Department each case kind is audited under.
const DEP: Record<GobCasoKind, string> = {
  denuncia: 'seguridad',
  buscado: 'seguridad',
  multa: 'hacienda',
  apelacion: 'justicia',
  expediente: 'justicia',
  subasta: 'urbanismo',
};

// Case notes are one table for the citizen's «añadir información» and the officer's
// «añadir diligencia»; which is which derives from the author being the case's citizen party.
// A citizen reads only notes on their own cases and writes only on their own open report, so a
// reported player can never read the notes of the report against them.
@Injectable()
export class NotasService {
  constructor(
    private readonly notasRepository: NotasRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  private notFound(kind: string, id: number): NotFoundException {
    return new NotFoundException({
      message: `Case ${kind} ${id} not found`,
      userMessage: 'No se encontró el caso.',
    });
  }

  async list(
    query: NotasQueryDto,
    user: AuthPrincipal,
  ): Promise<GobiernoNotaEntity[]> {
    const ref = await this.notasRepository.findCase(query.kind, query.id);
    const isStaff = rankOf(user.roles) >= GOB_NEEDS.ver;
    // Someone else's case is indistinguishable from a missing one; a citizen reads notes only on
    // their own report, fine or appeal, never on an expediente about them.
    if (
      !ref ||
      (!isStaff &&
        (!user.mcUuid ||
          ref.citizenUuid !== user.mcUuid ||
          query.kind === 'expediente'))
    ) {
      throw this.notFound(query.kind, query.id);
    }
    return this.toEntities(
      await this.notasRepository.list(query.kind, query.id),
      ref,
      user.mcUuid,
    );
  }

  async create(
    query: NotasQueryDto,
    dto: CreateNotaDto,
    user: AuthPrincipal,
  ): Promise<GobiernoNotaEntity> {
    if (!user.mcUuid) {
      throw new ForbiddenError(
        ApiErrorCode.ACTOR_NOT_SELF,
        'The session has no linked Minecraft identity',
      );
    }
    const ref = await this.notasRepository.findCase(query.kind, query.id);
    if (!ref) throw this.notFound(query.kind, query.id);

    const isStaff = rankOf(user.roles) >= GOB_NEEDS.nota;
    const text = dto.text.trim();
    if (isStaff) {
      if (text.length < NOTA_MIN_OFFICER) {
        throw new BadRequestException({
          message: `A diligencia needs at least ${NOTA_MIN_OFFICER} characters`,
          userMessage: `Escribe la diligencia (mínimo ${NOTA_MIN_OFFICER} caracteres).`,
        });
      }
    } else {
      // A citizen adds information only to their own open report.
      if (query.kind !== 'denuncia' || ref.citizenUuid !== user.mcUuid) {
        throw new ForbiddenException({
          message: 'Only the reporter may add information to their own report',
          code: ApiErrorCode.ACTOR_NOT_SELF,
          userMessage:
            'Solo puedes añadir información a tus propias denuncias.',
        });
      }
      if (!ref.open) {
        throw new BadRequestException({
          message: `Denuncia ${ref.code} is closed`,
          userMessage: 'Esta denuncia ya está cerrada.',
        });
      }
      if (text.length < NOTA_MIN_CITIZEN) {
        throw new BadRequestException({
          message: `Information needs at least ${NOTA_MIN_CITIZEN} characters`,
          userMessage: `Escribe al menos ${NOTA_MIN_CITIZEN} caracteres.`,
        });
      }
    }

    const row = await this.notasRepository.create({
      kind: query.kind,
      id: query.id,
      authorUuid: user.mcUuid,
      text,
    });
    if (isStaff) {
      await this.auditoriaService.log({
        actorUuid: user.mcUuid,
        action: 'note',
        target: `${query.kind} ${ref.code}`,
        dep: DEP[query.kind],
      });
    }
    const [entity] = await this.toEntities([row], ref, user.mcUuid);
    return entity;
  }

  private async toEntities(
    rows: Awaited<ReturnType<NotasRepository['list']>>,
    ref: { citizenUuid: string | null; accusedUuid?: string | null },
    viewerUuid?: string,
  ): Promise<GobiernoNotaEntity[]> {
    const citizenUuid = ref.citizenUuid;
    // The accused never learns who reported them: notes written by the reporter lose their author.
    const hide =
      !!viewerUuid &&
      !!ref.accusedUuid &&
      ref.accusedUuid === viewerUuid &&
      citizenUuid !== viewerUuid;
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.authorUuid),
    );
    return rows.map((r) => ({
      id: r.id,
      caseKind: r.caseKind,
      caseId: r.caseId,
      author:
        hide && r.authorUuid === citizenUuid
          ? RESERVED_PERSON
          : (toPersonRef(r.authorUuid, names) as any),
      byCitizen: citizenUuid !== null && r.authorUuid === citizenUuid,
      text: r.text,
      createdAt: r.createdAt,
    }));
  }
}
