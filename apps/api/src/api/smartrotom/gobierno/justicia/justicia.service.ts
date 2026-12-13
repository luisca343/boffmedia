import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ActorContext, assertActsAsSelfStrict } from '@api/_utils/auth/actor';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { Logger } from 'nestjs-pino';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import { GobiernoSocketsService } from '../_shared/gobierno-sockets.service';
import { GOB_NEEDS, GOB_RULES, officerOf, rankWhy } from '../_shared/ranks';
import { TreasuryService } from '../_shared/treasury.service';
import {
  GobiernoNoticesService,
  noticeLink,
} from '../_shared/gobierno-notices.service';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { resolvePageSize } from '../_shared/dto/paged-query.dto';
import { HaciendaRepository } from '../hacienda/hacienda.repository';
import { JusticiaRepository } from './justicia.repository';
import {
  CreateExpedienteDto,
  UpdateExpedienteDto,
  ListExpedientesQueryDto,
  CreateExpedienteEventoDto,
  CreateApelacionDto,
  UpdateApelacionDto,
  ResolveApelacionDto,
  ListApelacionesQueryDto,
} from './dto/justicia.dto';
import {
  GobiernoExpedienteEntity,
  GobiernoExpedienteListEntity,
  GobiernoExpedienteEventoListEntity,
  GobiernoApelacionEntity,
  GobiernoApelacionListEntity,
} from './entities/justicia.entity';

@Injectable()
export class JusticiaService {
  constructor(
    private readonly logger: Logger,
    private readonly justiciaRepository: JusticiaRepository,
    private readonly haciendaRepository: HaciendaRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly treasuryService: TreasuryService,
    @Inject(forwardRef(() => GobiernoSocketsService))
    private readonly gobiernoSocketsService: GobiernoSocketsService,
    private readonly noticesService: GobiernoNoticesService,
  ) {}

  // ==================== EXPEDIENTES ====================

  private async toExpedienteEntity(
    e: NonNullable<Awaited<ReturnType<JusticiaRepository['findExpediente']>>>,
    names: Map<string, string>,
    timeline?: GobiernoExpedienteEntity['timeline'],
  ): Promise<GobiernoExpedienteEntity> {
    return {
      id: e.id,
      code: e.code,
      title: e.title,
      subject: toPersonRef(e.subjectUuid, names) as any,
      dep: e.dep,
      status: e.status,
      severity: e.severity,
      lead: toPersonRef(e.leadUuid, names) as any,
      openedAt: e.openedAt,
      closedAt: e.closedAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      timeline,
    };
  }

  async listExpedientes(
    query: ListExpedientesQueryDto,
  ): Promise<GobiernoExpedienteListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.justiciaRepository.listExpedientes(
      page,
      limit,
      query,
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((e) => [e.subjectUuid, e.leadUuid]),
    );
    return {
      items: await Promise.all(
        items.map((e) => this.toExpedienteEntity(e, names)),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getExpediente(id: number): Promise<GobiernoExpedienteEntity> {
    const e = await this.justiciaRepository.findExpediente(id);
    if (!e) throw new NotFoundException(`Expediente ${id} not found`);
    const { items: timelineRows } = await this.justiciaRepository.listTimeline(
      id,
      1,
      50,
    );
    const names = await this.peopleRepository.findUsernames([
      e.subjectUuid,
      e.leadUuid,
    ]);
    return this.toExpedienteEntity(e, names, timelineRows);
  }

  async createExpediente(
    dto: CreateExpedienteDto,
    officerUuid: string,
  ): Promise<GobiernoExpedienteEntity> {
    // The officer opening the expediente leads it.
    const lead = officerOf(officerUuid, dto.leadUuid);
    const e = await this.justiciaRepository.createExpediente({
      ...dto,
      leadUuid: lead,
    });
    await this.auditoriaService.log({
      actorUuid: lead,
      action: 'create',
      target: `expediente ${e.code}`,
      dep: 'justicia',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({
      type: 'expediente:created',
      expedienteId: e.id,
    });
    return this.getExpediente(e.id);
  }

  async updateExpediente(
    id: number,
    dto: UpdateExpedienteDto,
    officerUuid: string,
    gobRank: number,
  ): Promise<GobiernoExpedienteEntity> {
    const existing = await this.justiciaRepository.findExpediente(id);
    if (!existing) throw new NotFoundException(`Expediente ${id} not found`);
    // The route admits any Agente; closing is an Inspector's decision.
    if (dto.status === 'closed' && gobRank < GOB_NEEDS.cerrarCaso) {
      throw new ForbiddenException({
        message: 'Closing an expediente needs rank cerrarCaso',
        code: ApiErrorCode.RANK_INSUFFICIENT,
        userMessage: rankWhy(GOB_NEEDS.cerrarCaso),
      });
    }
    await this.justiciaRepository.updateExpediente(id, {
      title: dto.title,
      dep: dto.dep,
      severity: dto.severity,
      leadUuid: dto.leadUuid,
      status: dto.status,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `expediente ${existing.code}`,
      dep: 'justicia',
    });
    return this.getExpediente(id);
  }

  async deleteExpediente(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.justiciaRepository.findExpediente(id);
    if (!existing) throw new NotFoundException(`Expediente ${id} not found`);
    await this.justiciaRepository.deleteExpediente(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `expediente ${existing.code}`,
      dep: 'justicia',
    });
    return { success: true };
  }

  async listTimeline(
    expedienteId: number,
    page: number,
    limit: number,
  ): Promise<GobiernoExpedienteEventoListEntity> {
    const { items, total } = await this.justiciaRepository.listTimeline(
      expedienteId,
      page,
      limit,
    );
    return { items, total, page, pageSize: limit };
  }

  async appendTimeline(
    expedienteId: number,
    dto: CreateExpedienteEventoDto,
    officerUuid: string,
  ): Promise<GobiernoExpedienteEventoListEntity> {
    const existing = await this.justiciaRepository.findExpediente(expedienteId);
    if (!existing)
      throw new NotFoundException(`Expediente ${expedienteId} not found`);
    await this.justiciaRepository.appendTimeline(expedienteId, dto);
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `línea de tiempo del expediente ${existing.code}`,
      dep: 'justicia',
    });
    return this.listTimeline(expedienteId, 1, 20);
  }

  // ==================== APELACIONES ====================

  private async toApelacionEntity(
    a: NonNullable<Awaited<ReturnType<JusticiaRepository['findApelacion']>>>,
    names: Map<string, string>,
  ): Promise<GobiernoApelacionEntity> {
    return {
      id: a.id,
      code: a.code,
      multaId: a.multaId,
      player: toPersonRef(a.playerUuid, names) as any,
      status: a.status,
      grounds: a.grounds,
      reviewer: toPersonRef(a.reviewerUuid, names),
      decision: a.decision,
      resolvedAt: a.resolvedAt,
      refundTxId: a.refundTxId,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }

  async listApelaciones(
    query: ListApelacionesQueryDto,
  ): Promise<GobiernoApelacionListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.justiciaRepository.listApelaciones(
      page,
      limit,
      query,
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((a) => [a.playerUuid, a.reviewerUuid]),
    );
    return {
      items: await Promise.all(
        items.map((a) => this.toApelacionEntity(a, names)),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getApelacion(id: number): Promise<GobiernoApelacionEntity> {
    const a = await this.justiciaRepository.findApelacion(id);
    if (!a) throw new NotFoundException(`Apelacion ${id} not found`);
    const names = await this.peopleRepository.findUsernames([
      a.playerUuid,
      a.reviewerUuid,
    ]);
    return this.toApelacionEntity(a, names);
  }

  async createApelacion(
    dto: CreateApelacionDto,
    actor?: ActorContext,
  ): Promise<GobiernoApelacionEntity> {
    assertActsAsSelfStrict(dto.playerUuid, actor);
    const multa = await this.haciendaRepository.findMulta(dto.multaId);
    if (!multa) throw new BadRequestException(`Multa ${dto.multaId} not found`);

    // The appeal must be filed by the fined player, on a fine that can still be appealed.
    if (multa.playerUuid !== dto.playerUuid) {
      throw new ForbiddenException({
        message: 'Only the fined player may appeal a fine',
        code: ApiErrorCode.ACTOR_NOT_SELF,
        userMessage: 'Solo puedes apelar tus propias multas.',
      });
    }
    if (multa.status === 'cancelled') {
      throw new BadRequestException({
        message: `Multa ${multa.code} is cancelled`,
        userMessage: 'Esta multa ya está anulada.',
      });
    }
    if (await this.justiciaRepository.findApelacionByMulta(multa.id)) {
      throw new BadRequestException({
        message: `Multa ${multa.code} already has an appeal`,
        userMessage: 'Esta multa ya tiene una apelación.',
      });
    }
    if (multa.status === 'paid') {
      const limit = GOB_RULES.appealDays * 24 * 60 * 60 * 1000;
      const paidAt = multa.paidAt ? multa.paidAt.getTime() : 0;
      if (Date.now() - paidAt > limit) {
        throw new BadRequestException({
          message: `The appeal window of ${GOB_RULES.appealDays} days has passed`,
          userMessage: `Solo se puede apelar hasta ${GOB_RULES.appealDays} días después de pagar.`,
        });
      }
    }

    const a = await this.justiciaRepository.createApelacion(dto);
    await this.auditoriaService.log({
      actorUuid: dto.playerUuid,
      action: 'create',
      target: `apelación ${a.code} (multa ${multa.code})`,
      dep: 'justicia',
    });
    return this.getApelacion(a.id);
  }

  async updateApelacion(
    id: number,
    dto: UpdateApelacionDto,
    officerUuid: string,
  ): Promise<GobiernoApelacionEntity> {
    const existing = await this.justiciaRepository.findApelacion(id);
    if (!existing) throw new NotFoundException(`Apelacion ${id} not found`);
    if (existing.status === 'upheld' || existing.status === 'overturned') {
      throw new BadRequestException(
        `Apelacion ${existing.code} is already resolved`,
      );
    }
    await this.justiciaRepository.updateApelacion(id, {
      grounds: dto.grounds,
      status: dto.status,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `apelación ${existing.code}`,
      dep: 'justicia',
    });
    return this.getApelacion(id);
  }

  async deleteApelacion(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.justiciaRepository.findApelacion(id);
    if (!existing) throw new NotFoundException(`Apelacion ${id} not found`);
    await this.justiciaRepository.deleteApelacion(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `apelación ${existing.code}`,
      dep: 'justicia',
    });
    return { success: true };
  }

  async resolveApelacion(
    id: number,
    dto: ResolveApelacionDto,
    officerUuid: string,
  ): Promise<GobiernoApelacionEntity> {
    const reviewer = officerOf(officerUuid, dto.reviewerUuid);
    const existing = await this.justiciaRepository.findApelacion(id);
    if (!existing) throw new NotFoundException(`Apelacion ${id} not found`);
    if (existing.status === 'upheld' || existing.status === 'overturned') {
      throw new BadRequestException(
        `Apelacion ${existing.code} is already resolved`,
      );
    }

    // Whoever issued the fine cannot review the appeal against it.
    const fine = await this.haciendaRepository.findMulta(existing.multaId);
    if (fine && fine.issuedByUuid === reviewer) {
      throw new ForbiddenException({
        message: 'The issuing officer cannot review the appeal',
        code: ApiErrorCode.ACTOR_NOT_SELF,
        userMessage: 'No puedes revisar una multa que emitiste.',
      });
    }

    let refundTxId: number | null = null;
    if (dto.outcome === 'overturned') {
      const multa = fine;
      if (multa) {
        if (multa.status === 'paid') {
          refundTxId = await this.treasuryService.debit(
            multa.playerUuid,
            multa.amount,
            TransactionType.MULTA,
            `Devolución de multa ${multa.code} (apelación ${existing.code} estimada)`,
            // A repeat of this refund returns the first transaction instead of paying twice.
            `refund:multa:${multa.id}`,
          );
        }
        if (multa.status !== 'cancelled') {
          await this.haciendaRepository.cancelMulta(multa.id);
        }
      }
    }

    await this.justiciaRepository.resolveApelacion(
      id,
      dto.outcome,
      dto.decision,
      reviewer,
      refundTxId,
    );
    await this.auditoriaService.log({
      actorUuid: reviewer,
      action: 'resolve',
      target: `apelación ${existing.code} (${dto.outcome})`,
      dep: 'justicia',
    });
    await this.noticesService.notify(existing.playerUuid, {
      title:
        dto.outcome === 'overturned'
          ? 'Tu apelación se ha estimado'
          : 'Tu apelación se ha desestimado',
      body:
        dto.outcome === 'overturned'
          ? `La apelación ${existing.code} prospera: la multa queda anulada${refundTxId ? ' y se te ha devuelto el importe' : ''}.`
          : `La apelación ${existing.code} no prospera: la multa se mantiene.`,
      link: noticeLink.tramite(existing.code),
    });
    return this.getApelacion(id);
  }
}
