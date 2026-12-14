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
import { ForbiddenError } from '@/common/errors/domain-error';
import { Logger } from 'nestjs-pino';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import { GobiernoSocketsService } from '../_shared/gobierno-sockets.service';
import { TreasuryService } from '../_shared/treasury.service';
import {
  GobiernoNoticesService,
  noticeLink,
} from '../_shared/gobierno-notices.service';
import {
  GOB_NEEDS,
  isOnline,
  officerOf,
  rankOf,
  rankWhy,
} from '../_shared/ranks';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import {
  PersonRefEntity,
  RESERVED_PERSON,
  toPersonRef,
} from '../_shared/entities/person-ref.entity';
import { resolvePageSize } from '../_shared/dto/paged-query.dto';
import { SeguridadRepository } from './seguridad.repository';
import {
  CreateDenunciaDto,
  UpdateDenunciaDto,
  ResolveDenunciaDto,
  ListDenunciasQueryDto,
  CreateBuscadoDto,
  UpdateBuscadoDto,
  CaptureBuscadoDto,
  ListBuscadosQueryDto,
  CreatePatrullaDto,
  UpdatePatrullaDto,
  ListPatrullasQueryDto,
  CreateBitacoraDto,
  ListBitacoraQueryDto,
  CreateAvisoDto,
  ResolveAvisoDto,
  ListAvisosQueryDto,
} from './dto/seguridad.dto';
import {
  GobiernoDenunciaEntity,
  GobiernoDenunciaListEntity,
  GobiernoBuscadoEntity,
  GobiernoBuscadoListEntity,
  GobiernoPatrullaEntity,
  GobiernoBitacoraEntity,
  GobiernoServicioEntity,
  GobiernoAvisoEntity,
  GobiernoAvisoListEntity,
} from './entities/seguridad.entity';

export const AVISO_PLACE_MIN = 4;
export const AVISO_TEXT_MIN = 10;
export const WITHDRAW_REASON_MIN = 6;
export const bountyKey = (buscadoId: number) => `bounty:buscado:${buscadoId}`;

export const DENUNCIA_WITHDRAWN = 'Retirada por quien la presentó';

@Injectable()
export class SeguridadService {
  constructor(
    private readonly logger: Logger,
    private readonly seguridadRepository: SeguridadRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly treasuryService: TreasuryService,
    @Inject(forwardRef(() => GobiernoSocketsService))
    private readonly gobiernoSocketsService: GobiernoSocketsService,
    private readonly noticesService: GobiernoNoticesService,
  ) {}

  // ==================== DENUNCIAS ====================

  // The accused never learns who reported them, even when the accused is staff: the reporter (and
  // a resolver who is the reporter) is replaced by the «Reservado» marker, the payload shape intact.
  private async toDenunciaEntity(
    d: NonNullable<Awaited<ReturnType<SeguridadRepository['findDenuncia']>>>,
    names: Map<string, string>,
    viewerUuid?: string,
  ): Promise<GobiernoDenunciaEntity> {
    const hide =
      !!viewerUuid &&
      d.accusedUuid === viewerUuid &&
      d.reporterUuid !== viewerUuid;
    return {
      id: d.id,
      code: d.code,
      town: d.town,
      plotNumber: d.plotNumber,
      accused: toPersonRef(d.accusedUuid, names),
      reporter: hide
        ? RESERVED_PERSON
        : (toPersonRef(d.reporterUuid, names) as any),
      category: d.category,
      status: d.status,
      description: d.description,
      resolution: d.resolution,
      resolvedBy:
        hide && d.resolvedByUuid === d.reporterUuid
          ? RESERVED_PERSON
          : toPersonRef(d.resolvedByUuid, names),
      resolvedAt: d.resolvedAt,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  }

  async listDenuncias(
    query: ListDenunciasQueryDto,
    viewerUuid?: string,
  ): Promise<GobiernoDenunciaListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.seguridadRepository.listDenuncias(
      page,
      limit,
      {
        ...query,
        // Filtering by reporter must not reveal who reported the viewer.
        excludeAccused:
          query.reporter && query.reporter !== viewerUuid
            ? viewerUuid
            : undefined,
      },
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((d) => [d.accusedUuid, d.reporterUuid, d.resolvedByUuid]),
    );
    return {
      items: await Promise.all(
        items.map((d) => this.toDenunciaEntity(d, names, viewerUuid)),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getDenuncia(
    id: number,
    viewerUuid?: string,
  ): Promise<GobiernoDenunciaEntity> {
    const d = await this.seguridadRepository.findDenuncia(id);
    if (!d) throw new NotFoundException(`Denuncia ${id} not found`);
    const names = await this.peopleRepository.findUsernames([
      d.accusedUuid,
      d.reporterUuid,
      d.resolvedByUuid,
    ]);
    return this.toDenunciaEntity(d, names, viewerUuid);
  }

  async createDenuncia(
    dto: CreateDenunciaDto,
    actor?: ActorContext,
  ): Promise<GobiernoDenunciaEntity> {
    assertActsAsSelfStrict(dto.reporterUuid, actor);
    const d = await this.seguridadRepository.createDenuncia(dto);
    await this.auditoriaService.log({
      actorUuid: dto.reporterUuid,
      action: 'create',
      target: `denuncia ${d.code}`,
      dep: 'seguridad',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({
      type: 'denuncia:created',
      denunciaId: d.id,
    });
    return this.getDenuncia(d.id, dto.reporterUuid);
  }

  async updateDenuncia(
    id: number,
    dto: UpdateDenunciaDto,
    officerUuid: string,
  ): Promise<GobiernoDenunciaEntity> {
    const existing = await this.seguridadRepository.findDenuncia(id);
    if (!existing) throw new NotFoundException(`Denuncia ${id} not found`);
    await this.seguridadRepository.updateDenuncia(id, {
      town: dto.town,
      plotNumber: dto.plotNumber,
      accusedUuid: dto.accusedUuid,
      category: dto.category,
      description: dto.description,
      status: dto.status,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: dto.status === 'reviewing' ? 'review' : 'update',
      target: `denuncia ${existing.code}`,
      dep: 'seguridad',
    });
    // Only the reporter hears of it; the reported player is never told a report exists.
    if (dto.status === 'reviewing' && existing.status !== 'reviewing') {
      await this.noticesService.notify(existing.reporterUuid, {
        title: 'Tu denuncia está en revisión',
        body: `Un agente ha empezado a revisar la denuncia ${existing.code}.`,
        link: noticeLink.tramite(existing.code),
      });
    }
    return this.getDenuncia(id, officerUuid);
  }

  async resolveDenuncia(
    id: number,
    dto: ResolveDenunciaDto,
    officerUuid: string,
  ): Promise<GobiernoDenunciaEntity> {
    const resolver = officerOf(officerUuid, dto.resolvedBy);
    const existing = await this.seguridadRepository.findDenuncia(id);
    if (!existing) throw new NotFoundException(`Denuncia ${id} not found`);
    if (existing.status !== 'pending' && existing.status !== 'reviewing') {
      throw new BadRequestException(
        `Denuncia ${existing.code} is already ${existing.status}`,
      );
    }
    await this.seguridadRepository.resolveDenuncia(
      id,
      dto.status,
      dto.resolution,
      resolver,
    );
    await this.auditoriaService.log({
      actorUuid: resolver,
      action: 'resolve',
      target: `denuncia ${existing.code}`,
      dep: 'seguridad',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({
      type: 'denuncia:resolved',
      denunciaId: id,
    });
    await this.noticesService.notify(existing.reporterUuid, {
      title:
        dto.status === 'resolved'
          ? 'Tu denuncia se ha resuelto'
          : 'Tu denuncia se ha archivado',
      body: `La denuncia ${existing.code} ha sido ${dto.status === 'resolved' ? 'resuelta' : 'archivada'}. Consulta la resolución en Mis trámites.`,
      link: noticeLink.tramite(existing.code),
    });
    return this.getDenuncia(id, resolver);
  }

  /** The reporter takes their own report back while it is still open. */
  async withdrawDenuncia(
    id: number,
    reporterUuid: string,
  ): Promise<GobiernoDenunciaEntity> {
    const existing = await this.seguridadRepository.findDenuncia(id);
    if (!existing) throw new NotFoundException(`Denuncia ${id} not found`);
    if (existing.reporterUuid !== reporterUuid) {
      throw new ForbiddenError(
        ApiErrorCode.ACTOR_NOT_SELF,
        'Only the reporter can withdraw a report',
      );
    }
    if (existing.status !== 'pending' && existing.status !== 'reviewing') {
      throw new BadRequestException({
        message: `Denuncia ${existing.code} is already ${existing.status}`,
        userMessage: 'Esta denuncia ya está cerrada.',
      });
    }
    await this.seguridadRepository.resolveDenuncia(
      id,
      'dismissed',
      DENUNCIA_WITHDRAWN,
      null,
    );
    await this.auditoriaService.log({
      actorUuid: reporterUuid,
      action: 'withdraw',
      target: `denuncia ${existing.code}`,
      dep: 'seguridad',
    });
    this.gobiernoSocketsService.emit({
      type: 'denuncia:resolved',
      denunciaId: id,
    });
    return this.getDenuncia(id, reporterUuid);
  }

  async deleteDenuncia(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.seguridadRepository.findDenuncia(id);
    if (!existing) throw new NotFoundException(`Denuncia ${id} not found`);
    await this.seguridadRepository.deleteDenuncia(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `denuncia ${existing.code}`,
      dep: 'seguridad',
    });
    return { success: true };
  }

  // ==================== BUSCADOS ====================

  // The counters and payees a page of orders needs, read in two batched queries.
  private async buscadoExtras(
    rows: { id: number; payoutTxId: number | null }[],
  ): Promise<{
    counts: Map<number, number>;
    recipients: Map<number, string>;
  }> {
    const [counts, recipients] = await Promise.all([
      this.seguridadRepository.countAvisosByBuscado(rows.map((b) => b.id)),
      this.seguridadRepository.payoutRecipients(
        rows.map((b) => b.payoutTxId).filter((t): t is number => !!t),
      ),
    ]);
    return { counts, recipients };
  }

  private toBuscadoEntity(
    b: NonNullable<Awaited<ReturnType<SeguridadRepository['findBuscado']>>>,
    names: Map<string, string>,
    extras: { counts: Map<number, number>; recipients: Map<number, string> },
    viewerUuid?: string,
  ): GobiernoBuscadoEntity {
    let outcome: GobiernoBuscadoEntity['outcome'] = null;
    if (b.status === 'captured') {
      const payeeUuid = b.payoutTxId
        ? (extras.recipients.get(b.payoutTxId) ?? null)
        : null;
      const paidFor = !payeeUuid
        ? 'nadie'
        : payeeUuid === b.capturedByUuid
          ? 'oficial'
          : 'aviso';
      // A bounty paid for an aviso names the citizen who sent it: never to the wanted person.
      const hide =
        paidFor === 'aviso' && !!viewerUuid && viewerUuid === b.playerUuid;
      outcome = {
        captor: toPersonRef(b.capturedByUuid, names),
        payee: hide ? RESERVED_PERSON : toPersonRef(payeeUuid, names),
        paidFor,
      };
    }
    return {
      id: b.id,
      code: b.code,
      player: toPersonRef(b.playerUuid, names) as any,
      severity: b.severity,
      status: b.status,
      bounty: b.bounty,
      offense: b.offense,
      reportedBy: toPersonRef(b.reportedByUuid, names) as any,
      lastSeen: b.lastSeen,
      notes: b.notes,
      capturedBy: toPersonRef(b.capturedByUuid, names),
      capturedAt: b.capturedAt,
      payoutTxId: b.payoutTxId,
      noticeCount: extras.counts.get(b.id) ?? 0,
      outcome,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    };
  }

  async listBuscados(
    query: ListBuscadosQueryDto,
    viewerUuid?: string,
  ): Promise<GobiernoBuscadoListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.seguridadRepository.listBuscados(
      page,
      limit,
      query,
    );
    const [names, extras] = await Promise.all([
      this.peopleRepository.findUsernames(
        items.flatMap((b) => [
          b.playerUuid,
          b.reportedByUuid,
          b.capturedByUuid,
        ]),
      ),
      this.buscadoExtras(items),
    ]);
    // Payee names are needed too, but only for captured orders.
    const payeeNames = await this.peopleRepository.findUsernames([
      ...extras.recipients.values(),
    ]);
    const allNames = new Map([...names, ...payeeNames]);
    return {
      items: items.map((b) =>
        this.toBuscadoEntity(b, allNames, extras, viewerUuid),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getBuscado(
    id: number,
    viewerUuid?: string,
  ): Promise<GobiernoBuscadoEntity> {
    const b = await this.seguridadRepository.findBuscado(id);
    if (!b) throw new NotFoundException(`Buscado ${id} not found`);
    const extras = await this.buscadoExtras([b]);
    const names = await this.peopleRepository.findUsernames([
      b.playerUuid,
      b.reportedByUuid,
      b.capturedByUuid,
      ...extras.recipients.values(),
    ]);
    return this.toBuscadoEntity(b, names, extras, viewerUuid);
  }

  async createBuscado(
    dto: CreateBuscadoDto,
    officerUuid: string,
  ): Promise<GobiernoBuscadoEntity> {
    const reporter = officerOf(officerUuid, dto.reportedBy);
    const b = await this.seguridadRepository.createBuscado({
      ...dto,
      reportedBy: reporter,
    });
    await this.auditoriaService.log({
      actorUuid: reporter,
      action: 'create',
      target: `buscado ${b.code}`,
      dep: 'seguridad',
    });
    // The order is public in Se busca, so the person it names hears of it too; the notice never
    // says who filed the report behind it.
    await this.noticesService.notify(b.playerUuid, {
      title: 'Hay una orden de búsqueda en tu contra',
      body: `Se ha publicado la orden ${b.code}. Revisa tus trámites o habla con un agente.`,
      link: noticeLink.seBusca(b.code),
    });
    return this.getBuscado(b.id, reporter);
  }

  /** The person an order names never edits, withdraws, confirms avisos for or captures their own order. */
  private assertNotTheWanted(playerUuid: string, officer: string): void {
    if (playerUuid === officer) {
      throw new ForbiddenException({
        message: 'An officer cannot act on an order against themselves',
        userMessage: 'No puedes actuar sobre una orden que es contra ti.',
      });
    }
  }

  async updateBuscado(
    id: number,
    dto: UpdateBuscadoDto,
    officerUuid: string,
    rank = 0,
  ): Promise<GobiernoBuscadoEntity> {
    const existing = await this.seguridadRepository.findBuscado(id);
    if (!existing) throw new NotFoundException(`Buscado ${id} not found`);

    // Withdrawing is not an edit: it closes the order, so it needs Inspector and a reason.
    if (dto.status === 'withdrawn') {
      const need = GOB_NEEDS.cerrarCaso;
      if (rank < need) {
        throw new ForbiddenException({
          message: `Rank ${need} required to withdraw an order`,
          code: ApiErrorCode.RANK_INSUFFICIENT,
          userMessage: rankWhy(need),
        });
      }
      this.assertNotTheWanted(existing.playerUuid, officerUuid);
      const reason = (dto.reason ?? '').trim();
      if (reason.length < WITHDRAW_REASON_MIN) {
        throw new BadRequestException({
          message: `A withdrawal needs a reason of at least ${WITHDRAW_REASON_MIN} characters`,
          userMessage: `Escribe el motivo (mínimo ${WITHDRAW_REASON_MIN} caracteres).`,
        });
      }
      if (existing.status !== 'active') {
        throw new BadRequestException({
          message: `Buscado ${existing.code} is already ${existing.status}`,
          userMessage: 'Esta orden ya está cerrada.',
        });
      }
      const done = await this.seguridadRepository.withdrawBuscado(
        id,
        `Retirada: ${reason}`,
      );
      if (!done) {
        throw new BadRequestException({
          message: `Buscado ${existing.code} is no longer active`,
          userMessage: 'Esta orden ya está cerrada.',
        });
      }
      await this.auditoriaService.log({
        actorUuid: officerUuid,
        action: 'withdraw',
        target: `buscado ${existing.code}`,
        dep: 'seguridad',
      });
      return this.getBuscado(id, officerUuid);
    }

    await this.seguridadRepository.updateBuscado(id, {
      severity: dto.severity,
      bounty: dto.bounty,
      offense: dto.offense,
      lastSeen: dto.lastSeen,
      notes: dto.notes,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `buscado ${existing.code}`,
      dep: 'seguridad',
    });
    return this.getBuscado(id, officerUuid);
  }

  async deleteBuscado(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.seguridadRepository.findBuscado(id);
    if (!existing) throw new NotFoundException(`Buscado ${id} not found`);
    await this.seguridadRepository.deleteBuscado(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `buscado ${existing.code}`,
      dep: 'seguridad',
    });
    return { success: true };
  }

  /**
   * Who receives the bounty. Omitted payee: the sender of the earliest confirmed aviso, else the
   * captor. 'aviso' needs a CONFIRMED aviso of THIS order (the capture itself
   * confirms the pending ones, but only after the payment, so a pending one cannot be named here).
   */
  private async resolvePayee(
    buscadoId: number,
    dto: CaptureBuscadoDto,
    captor: string,
  ): Promise<string | null> {
    const first =
      await this.seguridadRepository.findFirstConfirmedAviso(buscadoId);
    const mode = dto.payee ?? (first ? 'aviso' : 'oficial');
    if (mode === 'nadie') return null;
    if (mode === 'oficial') return captor;
    const aviso = dto.avisoId
      ? await this.seguridadRepository.findAviso(dto.avisoId)
      : first;
    if (
      !aviso ||
      aviso.buscadoId !== buscadoId ||
      aviso.status !== 'confirmed'
    ) {
      throw new BadRequestException({
        message:
          'The aviso to pay is missing, not confirmed or from another order',
        userMessage: 'Elige un aviso de esta orden para pagar la recompensa.',
      });
    }
    return aviso.reporterUuid;
  }

  async captureBuscado(
    id: number,
    dto: CaptureBuscadoDto,
    officerUuid: string,
  ): Promise<GobiernoBuscadoEntity> {
    const captor = officerOf(officerUuid, dto.capturedBy);
    const existing = await this.seguridadRepository.findBuscado(id);
    if (!existing) throw new NotFoundException(`Buscado ${id} not found`);
    if (existing.status !== 'active') {
      throw new BadRequestException(
        `Buscado ${existing.code} is already ${existing.status}`,
      );
    }
    this.assertNotTheWanted(existing.playerUuid, captor);

    const payeeUuid = await this.resolvePayee(id, dto, captor);

    const pays = !!payeeUuid && existing.bounty > 0;
    if (pays && (await this.treasuryService.getBalance()) < existing.bounty) {
      throw new BadRequestException({
        message: `Treasury balance is below the bounty of ${existing.code}`,
        userMessage: 'La Tesorería no tiene saldo para pagar esta recompensa.',
      });
    }

    // Claim the order FIRST (only an active one becomes captured), then pay: a withdraw that lands
    // between the two can no longer leave a paid, withdrawn order. Losing the claim pays nothing.
    const claimed = await this.seguridadRepository.captureBuscado(id, captor);
    if (!claimed) {
      throw new BadRequestException({
        message: `Buscado ${existing.code} is no longer active`,
        userMessage: 'Esta orden ya está cerrada.',
      });
    }

    let payoutTxId: number | null = null;
    if (pays) {
      try {
        // One key per order: a retry or a second officer's click can never pay the bounty twice.
        payoutTxId = await this.treasuryService.debit(
          payeeUuid as string,
          existing.bounty,
          TransactionType.RECOMPENSA,
          `Recompensa por captura de ${existing.code}`,
          bountyKey(id),
        );
      } catch (err) {
        // Nothing was paid: reopen the order so the capture can be retried.
        await this.seguridadRepository.releaseBuscadoCapture(id, captor);
        throw err;
      }
      await this.seguridadRepository.setBuscadoPayout(id, payoutTxId);
    }
    await this.seguridadRepository.confirmPendingAvisos(
      id,
      captor,
      'Confirmado con la captura',
    );
    await this.auditoriaService.log({
      actorUuid: captor,
      action: 'capture',
      target: `buscado ${existing.code}`,
      dep: 'seguridad',
    });
    if (payeeUuid && payoutTxId) {
      await this.noticesService.notify(payeeUuid, {
        title: 'Has cobrado una recompensa',
        body: `Se han ingresado ${existing.bounty} ₽ en tu cuenta por la captura de la orden ${existing.code}.`,
        link: noticeLink.seBusca(existing.code),
      });
    }
    return this.getBuscado(id, captor);
  }

  // ==================== AVISOS ====================

  // The wanted person never sees who sent an aviso against them, even when they are staff.
  private toAvisoEntity(
    row: {
      aviso: NonNullable<Awaited<ReturnType<SeguridadRepository['findAviso']>>>;
      buscadoCode: string;
      buscadoPlayerUuid: string;
    },
    names: Map<string, string>,
    viewerUuid?: string,
  ): GobiernoAvisoEntity {
    const a = row.aviso;
    const hide =
      !!viewerUuid &&
      row.buscadoPlayerUuid === viewerUuid &&
      a.reporterUuid !== viewerUuid;
    const ref = (uuid: string | null): PersonRefEntity | null =>
      hide && uuid === a.reporterUuid
        ? RESERVED_PERSON
        : toPersonRef(uuid, names);
    return {
      id: a.id,
      code: a.code,
      buscadoId: a.buscadoId,
      buscadoCode: row.buscadoCode,
      reporter: ref(a.reporterUuid) as PersonRefEntity,
      place: a.place,
      text: a.text,
      status: a.status,
      resolvedBy: ref(a.resolvedByUuid),
      resolution: a.resolution,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    };
  }

  async listAvisos(
    query: ListAvisosQueryDto,
    viewerUuid?: string,
  ): Promise<GobiernoAvisoListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.seguridadRepository.listAvisos(
      page,
      limit,
      query,
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((r) => [r.aviso.reporterUuid, r.aviso.resolvedByUuid]),
    );
    return {
      items: items.map((r) => this.toAvisoEntity(r, names, viewerUuid)),
      total,
      page,
      pageSize: limit,
    };
  }

  /** A citizen files a sighting on a live order that is not against them. */
  async createAviso(
    buscadoId: number,
    dto: CreateAvisoDto,
    reporterUuid: string,
  ): Promise<GobiernoAvisoEntity> {
    const buscado = await this.seguridadRepository.findBuscado(buscadoId);
    if (!buscado) throw new NotFoundException(`Buscado ${buscadoId} not found`);
    if (buscado.playerUuid === reporterUuid) {
      throw new ForbiddenException({
        message: 'You cannot send an aviso about your own order',
        userMessage: 'No puedes avisar de tu propia orden.',
      });
    }
    if (buscado.status !== 'active') {
      throw new BadRequestException({
        message: `Buscado ${buscado.code} is ${buscado.status}`,
        userMessage: 'Orden cerrada.',
      });
    }
    const place = dto.place.trim();
    const text = dto.text.trim();
    if (place.length < AVISO_PLACE_MIN || text.length < AVISO_TEXT_MIN) {
      throw new BadRequestException({
        message: 'The aviso is too short',
        userMessage: `Indica el lugar (mínimo ${AVISO_PLACE_MIN} caracteres) y qué viste (mínimo ${AVISO_TEXT_MIN}).`,
      });
    }
    const row = await this.seguridadRepository.createAviso({
      buscadoId,
      reporterUuid,
      place,
      text,
    });
    const names = await this.peopleRepository.findUsernames([reporterUuid]);
    return this.toAvisoEntity(
      {
        aviso: row,
        buscadoCode: buscado.code,
        buscadoPlayerUuid: buscado.playerUuid,
      },
      names,
      reporterUuid,
    );
  }

  /** An officer confirms or discards a pending aviso. Discarding leaves the order untouched. */
  async resolveAviso(
    id: number,
    dto: ResolveAvisoDto,
    officerUuid: string,
  ): Promise<GobiernoAvisoEntity> {
    const aviso = await this.seguridadRepository.findAviso(id);
    if (!aviso) throw new NotFoundException(`Aviso ${id} not found`);
    const buscado = await this.seguridadRepository.findBuscado(aviso.buscadoId);
    if (!buscado)
      throw new NotFoundException(`Buscado ${aviso.buscadoId} not found`);
    this.assertNotTheWanted(buscado.playerUuid, officerUuid);
    const closed = () =>
      new BadRequestException({
        message: `Aviso ${aviso.code} is already ${aviso.status}`,
        userMessage: 'Este aviso ya está resuelto.',
      });
    if (aviso.status !== 'pending') throw closed();

    const confirm = dto.action === 'confirm';
    if (confirm && buscado.status !== 'active') {
      throw new BadRequestException({
        message: `Buscado ${buscado.code} is ${buscado.status}`,
        userMessage: 'La orden ya está cerrada.',
      });
    }
    const note = dto.note?.trim() || null;
    const done = await this.seguridadRepository.resolveAviso(
      id,
      confirm ? 'confirmed' : 'discarded',
      officerUuid,
      note,
    );
    if (!done) throw closed();
    if (confirm) {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      await this.seguridadRepository.setLastSeen(
        buscado.id,
        `${aviso.place} · ${stamp}`.slice(0, 128),
      );
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: confirm ? 'confirm' : 'discard',
      target: `aviso ${aviso.code}`,
      dep: 'seguridad',
    });
    // Only the sender hears of it, and the notice names the officer's decision, never the officer.
    await this.noticesService.notify(aviso.reporterUuid, {
      title: confirm
        ? 'Tu aviso se ha confirmado'
        : 'Tu aviso se ha descartado',
      body: confirm
        ? `Un agente ha confirmado tu aviso ${aviso.code} sobre la orden ${buscado.code}.`
        : `Un agente ha descartado tu aviso ${aviso.code}${note ? `: ${note}` : '.'}`,
      link: noticeLink.tramite(aviso.code),
    });
    const updated = (await this.seguridadRepository.findAviso(id)) ?? aviso;
    const names = await this.peopleRepository.findUsernames([
      updated.reporterUuid,
      updated.resolvedByUuid,
    ]);
    return this.toAvisoEntity(
      {
        aviso: updated,
        buscadoCode: buscado.code,
        buscadoPlayerUuid: buscado.playerUuid,
      },
      names,
      officerUuid,
    );
  }

  // ==================== PATRULLAS ====================

  async listPatrullas(
    query: ListPatrullasQueryDto,
  ): Promise<GobiernoPatrullaEntity[]> {
    const patrullas = await this.seguridadRepository.listPatrullas(
      query.status,
    );
    const officersByPatrulla =
      await this.seguridadRepository.listOfficersForMany(
        patrullas.map((p) => p.id),
      );
    const allUuids = Array.from(officersByPatrulla.values()).flat();
    const names = await this.peopleRepository.findUsernames(allUuids);

    return patrullas.map((p) => ({
      id: p.id,
      label: p.label,
      fromTime: p.fromTime,
      toTime: p.toTime,
      zone: p.zone,
      status: p.status,
      officers: (officersByPatrulla.get(p.id) ?? []).map(
        (uuid) => toPersonRef(uuid, names) as any,
      ),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  async getPatrulla(id: number): Promise<GobiernoPatrullaEntity> {
    const p = await this.seguridadRepository.findPatrulla(id);
    if (!p) throw new NotFoundException(`Patrulla ${id} not found`);
    const officers = await this.seguridadRepository.listOfficers(id);
    const names = await this.peopleRepository.findUsernames(officers);
    return {
      id: p.id,
      label: p.label,
      fromTime: p.fromTime,
      toTime: p.toTime,
      zone: p.zone,
      status: p.status,
      officers: officers.map((uuid) => toPersonRef(uuid, names) as any),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }

  async createPatrulla(
    dto: CreatePatrullaDto,
    officerUuid: string,
  ): Promise<GobiernoPatrullaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const p = await this.seguridadRepository.createPatrulla(dto);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'create',
      target: `patrulla "${p.label}"`,
      dep: 'seguridad',
    });
    return this.getPatrulla(p.id);
  }

  async updatePatrulla(
    id: number,
    dto: UpdatePatrullaDto,
    officerUuid: string,
  ): Promise<GobiernoPatrullaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const existing = await this.seguridadRepository.findPatrulla(id);
    if (!existing) throw new NotFoundException(`Patrulla ${id} not found`);
    await this.seguridadRepository.updatePatrulla(
      id,
      {
        label: dto.label,
        fromTime: dto.fromTime,
        toTime: dto.toTime,
        zone: dto.zone,
        status: dto.status,
      },
      dto.officers,
    );
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `patrulla "${existing.label}"`,
      dep: 'seguridad',
    });
    return this.getPatrulla(id);
  }

  async deletePatrulla(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.seguridadRepository.findPatrulla(id);
    if (!existing) throw new NotFoundException(`Patrulla ${id} not found`);
    await this.seguridadRepository.deletePatrulla(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `patrulla "${existing.label}"`,
      dep: 'seguridad',
    });
    return { success: true };
  }

  // ==================== BITACORA ====================

  async listBitacora(
    query: ListBitacoraQueryDto,
  ): Promise<GobiernoBitacoraEntity[]> {
    const rows = await this.seguridadRepository.listBitacora(query);
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.uuid),
    );
    return rows.map((r) => ({
      id: r.id,
      patrullaId: r.patrullaId,
      officer: toPersonRef(r.uuid, names) as any,
      text: r.text,
      tone: r.tone,
      createdAt: r.createdAt,
    }));
  }

  async appendBitacora(
    dto: CreateBitacoraDto,
    officerUuid: string,
  ): Promise<GobiernoBitacoraEntity[]> {
    const author = officerOf(officerUuid, dto.uuid);
    await this.seguridadRepository.appendBitacora({ ...dto, uuid: author });
    await this.auditoriaService.log({
      actorUuid: author,
      action: 'create',
      target: `entrada de bitácora${dto.patrullaId ? ` (patrulla #${dto.patrullaId})` : ''}`,
      dep: 'seguridad',
    });
    return this.listBitacora({ patrullaId: dto.patrullaId });
  }

  // ==================== SERVICIO ====================

  /**
   * Who is on duty. The count is public (the sidebar foot); the roster with its «en línea» dots
   * is for staff, so a citizen never learns which officer is where.
   */
  async getServicio(viewer?: {
    roles?: string[];
  }): Promise<GobiernoServicioEntity> {
    const rows = await this.seguridadRepository.listServicio();
    if (rankOf(viewer?.roles) < 1) return { count: rows.length };
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.uuid),
    );
    const now = Date.now();
    return {
      count: rows.length,
      officers: rows.map((r) => ({
        officer: toPersonRef(r.uuid, names) as PersonRefEntity,
        since: r.since,
        online: isOnline(r.lastSeenAt, now),
      })),
    };
  }

  /**
   * Entering or leaving duty is idempotent: asking for the state they are already in changes
   * nothing and writes no bitácora line. The officer is always the session's.
   */
  async setServicio(
    on: boolean,
    officerUuid: string,
    viewer?: { roles?: string[] },
  ): Promise<GobiernoServicioEntity> {
    const changed = on
      ? await this.seguridadRepository.enterServicio(officerUuid)
      : await this.seguridadRepository.leaveServicio(officerUuid);
    if (changed) {
      await this.seguridadRepository.appendBitacora({
        uuid: officerUuid,
        text: on ? 'Entra de servicio' : 'Sale de servicio',
        tone: on ? 'ok' : 'info',
      });
      await this.auditoriaService.log({
        actorUuid: officerUuid,
        action: on ? 'enter' : 'leave',
        target: 'servicio',
        dep: 'seguridad',
      });
    }
    return this.getServicio(viewer);
  }
}
