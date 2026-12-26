import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import {
  ActorContext,
  assertActorHasIdentity,
  assertActsAsSelfStrict,
  assertSelfOrServer,
} from '@api/_utils/auth/actor';
import { Logger } from 'nestjs-pino';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import { GobiernoSocketsService } from '../_shared/gobierno-sockets.service';
import { GOB_RULES, officerOf, rankOf } from '../_shared/ranks';
import { TreasuryService } from '../_shared/treasury.service';
import {
  GobiernoNoticesService,
  noticeLink,
} from '../_shared/gobierno-notices.service';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { resolvePageSize } from '../_shared/dto/paged-query.dto';
import { HaciendaRepository } from './hacienda.repository';
import {
  CreateMultaDto,
  UpdateMultaDto,
  ListMultasQueryDto,
  CancelMultaDto,
  CreateTasaDto,
  UpdateTasaDto,
  ListTasasQueryDto,
  CreatePagoDto,
} from './dto/hacienda.dto';
import {
  GobiernoMultaEntity,
  GobiernoMultaListEntity,
  GobiernoTasaEntity,
  GobiernoEconomiaEntity,
  GobiernoTesoreriaEntity,
  TesoreriaBreakdownItemEntity,
  GobiernoPagoEntity,
} from './entities/hacienda.entity';

// A transaction type is a machine token; the treasury screen shows people a phrase, and
// paints it with the department the money actually moved through.
//
// The SAME type means different things in each direction — a MULTA moving INTO the treasury
// is a fine collected, and one moving OUT is an appeal refunding it. So the label depends on
// the direction, not just the type.
const TX_CONCEPT_IN: Record<string, string> = {
  MULTA: 'Multas cobradas',
  TASA: 'Tasas e impuestos',
  SUBASTA: 'Adjudicaciones de subasta',
  TRANSFERENCIA: 'Ingresos varios',
};

const TX_CONCEPT_OUT: Record<string, string> = {
  MULTA: 'Multas reembolsadas (apelación)',
  RECOMPENSA: 'Recompensas de captura pagadas',
  SUBASTA: 'Devoluciones de subasta',
  TRANSFERENCIA: 'Gastos varios',
};

const TX_DEP: Record<string, string> = {
  MULTA: 'hacienda',
  TASA: 'hacienda',
  SUBASTA: 'urbanismo',
  RECOMPENSA: 'seguridad',
  TRANSFERENCIA: 'gobierno',
};

// One key per payment attempt: a retry of the same request can never pay twice.
export const pagoKey = (requestKey: string) => `pago:${requestKey}`;

const DAY_MS = 24 * 60 * 60 * 1000;
const REMINDER_COOLDOWN_MS = 60 * 60 * 1000;

// Who is reading: the session's roles and Minecraft uuid.
type Viewer = { mcUuid?: string; roles?: string[] };

// No viewer = an internal call that already ran its own checks (payMulta re-reads the fine).
const ownFinesOnly = (viewer: Viewer | undefined) =>
  viewer !== undefined && rankOf(viewer.roles) < 1;

@Injectable()
export class HaciendaService {
  constructor(
    private readonly logger: Logger,
    private readonly haciendaRepository: HaciendaRepository,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly treasuryService: TreasuryService,
    @Inject(forwardRef(() => GobiernoSocketsService))
    private readonly gobiernoSocketsService: GobiernoSocketsService,
    private readonly noticesService: GobiernoNoticesService,
  ) {}

  // ==================== MULTAS ====================

  private async toMultaEntity(
    m: NonNullable<Awaited<ReturnType<HaciendaRepository['findMulta']>>>,
    names: Map<string, string>,
    appealed: Set<number>,
  ): Promise<GobiernoMultaEntity> {
    return {
      id: m.id,
      code: m.code,
      player: toPersonRef(m.playerUuid, names) as any,
      amount: m.amount,
      status: m.status,
      reason: m.reason,
      article: m.article ?? null,
      issuedBy: toPersonRef(m.issuedByUuid, names) as any,
      denunciaId: m.denunciaId,
      paidTxId: m.paidTxId,
      paidAt: m.paidAt,
      expiresAt: m.expiresAt,
      // Derived on read, never stored. Fines issued before due dates have none and never expire.
      overdue:
        m.status === 'pending' &&
        !!m.expiresAt &&
        m.expiresAt.getTime() < Date.now() &&
        !appealed.has(m.id),
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    };
  }

  async listMultas(
    query: ListMultasQueryDto,
    viewer?: Viewer,
  ): Promise<GobiernoMultaListEntity> {
    // Below rank 1 a caller sees only their own fines, and has to say so.
    if (ownFinesOnly(viewer)) {
      assertSelfOrServer(query.player ?? '', {
        serverAuthed: false,
        mcUuid: viewer?.mcUuid,
      });
    }
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.haciendaRepository.listMultas(
      page,
      limit,
      query,
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((m) => [m.playerUuid, m.issuedByUuid]),
    );
    const appealed = await this.haciendaRepository.appealedMultaIds(
      items.map((m) => m.id),
    );
    return {
      items: await Promise.all(
        items.map((m) => this.toMultaEntity(m, names, appealed)),
      ),
      total,
      page,
      pageSize: limit,
    };
  }

  async getMulta(id: number, viewer?: Viewer): Promise<GobiernoMultaEntity> {
    const m = await this.haciendaRepository.findMulta(id);
    if (!m) throw new NotFoundException(`Multa ${id} not found`);
    if (ownFinesOnly(viewer)) {
      assertSelfOrServer(m.playerUuid, {
        serverAuthed: false,
        mcUuid: viewer?.mcUuid,
      });
    }
    const names = await this.peopleRepository.findUsernames([
      m.playerUuid,
      m.issuedByUuid,
    ]);
    const appealed = await this.haciendaRepository.appealedMultaIds([m.id]);
    return this.toMultaEntity(m, names, appealed);
  }

  async createMulta(
    dto: CreateMultaDto,
    actor?: ActorContext,
  ): Promise<GobiernoMultaEntity> {
    // The issuer is the session's officer; an `issuedBy` still sent by an older page must match
    // it. A session with no linked mcUuid has no identity to issue as, so it is refused.
    assertActorHasIdentity(actor);
    const issuer = actor?.mcUuid
      ? officerOf(actor.mcUuid, dto.issuedBy)
      : dto.issuedBy;
    if (!issuer) {
      throw new BadRequestException({
        message: 'An issuing officer is required',
        userMessage: 'Falta el oficial que emite la multa.',
      });
    }
    if (dto.amount > GOB_RULES.multaMax) {
      throw new BadRequestException({
        message: `A fine cannot exceed ${GOB_RULES.multaMax}`,
        userMessage: `Una multa no puede superar los ${GOB_RULES.multaMax} ₽.`,
      });
    }
    // The article is optional, but a cited one must be a stored Normativa article.
    if (
      dto.article &&
      !(await this.haciendaRepository.normativaExists(dto.article))
    ) {
      throw new BadRequestException({
        message: `Article ${dto.article} is not in the Normativa`,
        userMessage: `El artículo ${dto.article} no existe en la Normativa.`,
      });
    }

    const m = await this.haciendaRepository.createMulta({
      ...dto,
      issuedBy: issuer,
      // Art. 4.1: seven days to pay, counted from issue.
      expiresAt: new Date(Date.now() + GOB_RULES.payDays * DAY_MS),
    });
    await this.auditoriaService.log({
      actorUuid: issuer,
      action: 'create',
      target: `multa ${m.code} (${m.amount})`,
      dep: 'hacienda',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({ type: 'multa:created', multaId: m.id });
    await this.noticesService.notify(m.playerUuid, {
      title: 'Te han impuesto una multa',
      body: `Multa ${m.code} de ${m.amount} ₽. Tienes ${GOB_RULES.payDays} días para pagarla o apelarla.`,
      link: noticeLink.tramite(m.code),
    });
    return this.getMulta(m.id);
  }

  async updateMulta(
    id: number,
    dto: UpdateMultaDto,
    actor?: ActorContext,
  ): Promise<GobiernoMultaEntity> {
    const existing = await this.haciendaRepository.findMulta(id);
    if (!existing) throw new NotFoundException(`Multa ${id} not found`);
    if (existing.status !== 'pending') {
      throw new BadRequestException(
        `Multa ${existing.code} is already ${existing.status}`,
      );
    }

    // Authorization: only the issuing official or an admin can edit a fine.
    // The GameOrUserAuthGuard ensures actor.mcUuid is the signed-in player.
    // WINGULL2_ADMIN bypasses the official check (role-based authorization is enforced
    // at the controller guard level; here we just confirm the actor is authorized).
    // A session with no linked mcUuid cannot be matched to the issuer, so it is refused.
    assertActorHasIdentity(actor);
    if (actor && !actor.serverAuthed && actor.mcUuid) {
      if (actor.mcUuid !== existing.issuedByUuid) {
        throw new BadRequestException({
          message: 'Only the issuing official or an admin can edit a fine',
          userMessage: 'No tienes permiso para editar esta multa.',
        });
      }
    }

    if (dto.amount !== undefined && dto.amount > GOB_RULES.multaMax) {
      throw new BadRequestException({
        message: `A fine cannot exceed ${GOB_RULES.multaMax}`,
        userMessage: `Una multa no puede superar los ${GOB_RULES.multaMax} ₽.`,
      });
    }

    const oldAmount = existing.amount;
    await this.haciendaRepository.updateMulta(id, {
      amount: dto.amount,
      reason: dto.reason,
      denunciaId: dto.denunciaId,
    });
    await this.auditoriaService.log({
      actorUuid: actor?.mcUuid || existing.issuedByUuid,
      action: 'update',
      target: `multa ${existing.code} (${oldAmount} → ${dto.amount})`,
      dep: 'hacienda',
    });
    return this.getMulta(id);
  }

  async deleteMulta(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const actor = officerOf(officerUuid, claimedActor);
    const existing = await this.haciendaRepository.findMulta(id);
    if (!existing) throw new NotFoundException(`Multa ${id} not found`);
    // A paid fine is never erased: only an upheld appeal refunds it.
    if (existing.status === 'paid') {
      throw new BadRequestException({
        message: `Multa ${existing.code} is already paid — use the apelaciones flow to refund it`,
        userMessage: 'Una multa pagada solo se devuelve con una apelación.',
      });
    }
    await this.haciendaRepository.deleteMulta(id);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'delete',
      target: `multa ${existing.code}`,
      dep: 'hacienda',
    });
    return { success: true };
  }

  async payMulta(
    id: number,
    actor?: ActorContext,
  ): Promise<GobiernoMultaEntity> {
    const existing = await this.haciendaRepository.findMulta(id);
    if (!existing) throw new NotFoundException(`Multa ${id} not found`);
    assertActsAsSelfStrict(existing.playerUuid, actor);
    if (existing.status !== 'pending') {
      throw new BadRequestException(
        `Multa ${existing.code} is already ${existing.status}`,
      );
    }

    const paidTxId = await this.treasuryService.credit(
      existing.playerUuid,
      existing.amount,
      TransactionType.MULTA,
      `Pago de multa ${existing.code}: ${existing.reason}`,
      // Two concurrent requests both pass the status check above; the key makes the second
      // one replay the first charge instead of taking the money again.
      `multa:${id}`,
    );

    await this.haciendaRepository.payMulta(id, paidTxId);
    await this.auditoriaService.log({
      actorUuid: existing.playerUuid,
      action: 'pay',
      target: `multa ${existing.code}`,
      dep: 'hacienda',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({
      type: 'multa:status_changed',
      multaId: id,
    });
    return this.getMulta(id);
  }

  async cancelMulta(
    id: number,
    dto: CancelMultaDto,
    officerUuid: string,
  ): Promise<GobiernoMultaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const reason = dto.reason?.trim() ?? '';
    if (reason.length < 6) {
      throw new BadRequestException({
        message: 'A written reason of at least 6 characters is required',
        userMessage: 'Escribe el motivo de la anulación (mínimo 6 caracteres).',
      });
    }
    const existing = await this.haciendaRepository.findMulta(id);
    if (!existing) throw new NotFoundException(`Multa ${id} not found`);
    if (existing.status === 'paid') {
      throw new BadRequestException(
        `Multa ${existing.code} is already paid — use the apelaciones flow to refund it`,
      );
    }
    if (existing.status === 'cancelled') {
      throw new BadRequestException(
        `Multa ${existing.code} is already cancelled`,
      );
    }

    await this.haciendaRepository.cancelMulta(id);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'cancel',
      target: `multa ${existing.code} (${reason})`,
      dep: 'hacienda',
    });
    // Emit socket event so gobierno staff UIs refresh without F5
    this.gobiernoSocketsService.emit({
      type: 'multa:status_changed',
      multaId: id,
    });
    await this.noticesService.notify(existing.playerUuid, {
      title: 'Tu multa se ha anulado',
      body: `La multa ${existing.code} ha sido anulada. No tienes que pagarla.`,
      link: noticeLink.tramite(existing.code),
    });
    return this.getMulta(id);
  }

  /**
   * Nudges the sanctioned player to pay. Refused while the fine is not pending and within an
   * hour of the previous reminder (read from the audit log, so it holds across restarts).
   */
  async remindMulta(
    id: number,
    officerUuid: string,
  ): Promise<GobiernoMultaEntity> {
    const existing = await this.haciendaRepository.findMulta(id);
    if (!existing) throw new NotFoundException(`Multa ${id} not found`);
    if (existing.status !== 'pending') {
      throw new BadRequestException({
        message: `Multa ${existing.code} is already ${existing.status}`,
        userMessage: 'Esta multa ya no está pendiente de pago.',
      });
    }
    const last = await this.haciendaRepository.lastReminderAt(existing.code);
    if (last && Date.now() - last.getTime() < REMINDER_COOLDOWN_MS) {
      throw new BadRequestException({
        message: `A reminder for ${existing.code} was already sent within the last hour`,
        userMessage:
          'Ya se envió un recordatorio de esta multa hace menos de una hora.',
      });
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'remind',
      target: `multa ${existing.code}`,
      dep: 'hacienda',
    });
    await this.haciendaRepository.appendTimelineNote(
      id,
      officerUuid,
      'Recordatorio de pago enviado',
    );
    await this.noticesService.notify(existing.playerUuid, {
      title: 'Recordatorio de pago',
      body: `Tienes pendiente la multa ${existing.code} de ${existing.amount} ₽.`,
      link: noticeLink.tramite(existing.code),
    });
    return this.getMulta(id);
  }

  // ==================== TASAS ====================

  private toTasaEntity(
    t: {
      id: number;
      code: string;
      concept: string;
      kind: string;
      rate: string;
      amount: number;
      active: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    collected = 0,
  ): GobiernoTasaEntity {
    return { ...t, active: t.active, collected };
  }

  /**
   * What each tasa actually collected — DERIVED, never stored. The rate card says what is
   * charged; only the ledger says what came in. A TASA transaction into the treasury is
   * attributed to a tasa by its code appearing in the transaction's reason.
   */
  private async collectedByTasa(): Promise<Map<string, number>> {
    const treasuryId = await this.treasuryService.getTreasuryAccountId();
    const tx =
      await this.haciendaRepository.getTreasuryTransactions(treasuryId);

    const byCode = new Map<string, number>();
    for (const t of tx) {
      if (t.toAccountId !== treasuryId || t.type !== TransactionType.TASA)
        continue;
      const reason = t.reason ?? '';
      // The code is a short token (TAS-PARCELA); match it inside the free-text reason.
      const code = reason.match(/TAS-[A-Z0-9_-]+/)?.[0];
      if (!code) continue;
      byCode.set(code, (byCode.get(code) ?? 0) + t.amount);
    }
    return byCode;
  }

  async listTasas(query: ListTasasQueryDto): Promise<GobiernoTasaEntity[]> {
    const [rows, collected] = await Promise.all([
      this.haciendaRepository.listTasas(query),
      this.collectedByTasa(),
    ]);
    return rows.map((t) => this.toTasaEntity(t, collected.get(t.code) ?? 0));
  }

  async getTasa(id: number): Promise<GobiernoTasaEntity> {
    const t = await this.haciendaRepository.findTasa(id);
    if (!t) throw new NotFoundException(`Tasa ${id} not found`);
    return this.toTasaEntity(t);
  }

  async createTasa(dto: CreateTasaDto): Promise<GobiernoTasaEntity> {
    const t = await this.haciendaRepository.createTasa(dto);
    await this.auditoriaService.log({
      actorUuid: dto.actorUuid || 'system',
      action: 'create',
      target: `tasa "${t.concept}"`,
      dep: 'hacienda',
    });
    return this.toTasaEntity(t);
  }

  async updateTasa(
    id: number,
    dto: UpdateTasaDto,
  ): Promise<GobiernoTasaEntity> {
    const existing = await this.haciendaRepository.findTasa(id);
    if (!existing) throw new NotFoundException(`Tasa ${id} not found`);
    const t = await this.haciendaRepository.updateTasa(id, {
      concept: dto.concept,
      kind: dto.kind,
      rate: dto.rate,
      amount: dto.amount,
      active: dto.active,
    });
    await this.auditoriaService.log({
      actorUuid: dto.actorUuid || 'system',
      action: 'update',
      target: `tasa "${existing.concept}"`,
      dep: 'hacienda',
    });
    return this.toTasaEntity(t as NonNullable<typeof t>);
  }

  async deleteTasa(
    id: number,
    actorUuid?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.haciendaRepository.findTasa(id);
    if (!existing) throw new NotFoundException(`Tasa ${id} not found`);
    await this.haciendaRepository.deleteTasa(id);
    await this.auditoriaService.log({
      actorUuid: actorUuid || 'system',
      action: 'delete',
      target: `tasa "${existing.concept}"`,
      dep: 'hacienda',
    });
    return { success: true };
  }

  // ==================== ECONOMÍA (public aggregate) ====================

  async getEconomia(now: Date = new Date()): Promise<GobiernoEconomiaEntity> {
    // Local midnight of the server: "today" in the game world's own clock.
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const snapshot =
      await this.haciendaRepository.getEconomySnapshot(startOfDay);
    return { ...snapshot, generatedAt: now.toISOString() };
  }

  // ==================== TESORERIA (fully derived) ====================

  async getTesoreria(days: number): Promise<GobiernoTesoreriaEntity> {
    const treasuryId = await this.treasuryService.getTreasuryAccountId();
    const balance = await this.treasuryService.getBalance();

    const allTx =
      await this.haciendaRepository.getTreasuryTransactions(treasuryId);

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    // `date` is a varchar(32) column — parse explicitly rather than trusting it to sort/compare
    // as a string.
    const inWindow = allTx.filter(
      (tx) => new Date(tx.date).getTime() >= cutoff,
    );

    const seriesByDay = new Map<string, { income: number; expense: number }>();
    const incomeByType = new Map<string, { amount: number; count: number }>();
    const expenseByType = new Map<string, { amount: number; count: number }>();
    let totalIncome = 0;
    let totalExpense = 0;

    for (const tx of inWindow) {
      const day = new Date(tx.date).toISOString().slice(0, 10);
      const bucket = seriesByDay.get(day) ?? { income: 0, expense: 0 };

      if (tx.toAccountId === treasuryId) {
        bucket.income += tx.amount;
        totalIncome += tx.amount;
        const t = incomeByType.get(tx.type) ?? { amount: 0, count: 0 };
        t.amount += tx.amount;
        t.count += 1;
        incomeByType.set(tx.type, t);
      }
      if (tx.fromAccountId === treasuryId) {
        bucket.expense += tx.amount;
        totalExpense += tx.amount;
        const t = expenseByType.get(tx.type) ?? { amount: 0, count: 0 };
        t.amount += tx.amount;
        t.count += 1;
        expenseByType.set(tx.type, t);
      }

      seriesByDay.set(day, bucket);
    }

    const toBreakdown = (
      map: Map<string, { amount: number; count: number }>,
      direction: 'in' | 'out',
    ): TesoreriaBreakdownItemEntity[] => {
      const labels = direction === 'in' ? TX_CONCEPT_IN : TX_CONCEPT_OUT;
      return Array.from(map.entries())
        .map(([type, v]) => ({
          concept: labels[type] ?? type,
          amount: v.amount,
          count: v.count,
          dep: TX_DEP[type] ?? 'gobierno',
        }))
        .sort((a, b) => b.amount - a.amount);
    };

    // The rate card, each row carrying what the ledger says it actually collected.
    const tasas = await this.listTasas({});

    return {
      balance,
      days,
      ingresosMes: totalIncome,
      gastosMes: totalExpense,
      series: Array.from(seriesByDay.entries())
        .map(([label, v]) => ({ label, ingreso: v.income, gasto: v.expense }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      ingresos: toBreakdown(incomeByType, 'in'),
      gastos: toBreakdown(expenseByType, 'out'),
      tasas,
    };
  }

  // ==================== PAGOS ====================

  // Treasury → player. The route is Alcalde only (rank 'tesoreria'); the bank checks the balance so
  // an overdraft is refused with nothing moved, and the ledger key makes a retry pay once.
  async createPago(
    dto: CreatePagoDto,
    officerUuid: string,
  ): Promise<GobiernoPagoEntity> {
    const concept = dto.concept.trim();
    if (concept.length < 4) {
      throw new BadRequestException({
        message: 'Concept is shorter than 4 characters',
        userMessage: 'Escribe un concepto de al menos 4 caracteres.',
      });
    }
    if (!Number.isInteger(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException({
        message: 'Amount must be a whole number above zero',
        userMessage: 'El importe debe ser un número entero mayor que cero.',
      });
    }
    const names = await this.peopleRepository.findUsernames([dto.payeeUuid]);
    if (!names.has(dto.payeeUuid)) {
      throw new NotFoundException({
        message: `Player ${dto.payeeUuid} not found`,
        userMessage: 'No conocemos a ese jugador.',
      });
    }
    // The bank's own check, made under the account lock, is the only authority on the balance (a
    // pre-check here would refuse a legitimate replay once the balance has dropped). Its refusal is
    // reworded for the Alcalde; nothing is audited or notified then.
    let txId: number;
    let replayed: boolean;
    try {
      ({ txId, replayed } = await this.treasuryService.debitDetailed(
        dto.payeeUuid,
        dto.amount,
        TransactionType.TRANSFERENCIA,
        concept,
        pagoKey(dto.requestKey),
      ));
    } catch (error) {
      if (
        error instanceof BadRequestException &&
        error.message === 'Insufficient balance'
      ) {
        throw new BadRequestException({
          message: 'Treasury balance is below the payment',
          userMessage: 'La Tesorería no tiene saldo para este pago.',
        });
      }
      throw error;
    }
    // A replay moved no money: the first call already audited and notified.
    if (!replayed) {
      await this.auditoriaService.log({
        actorUuid: officerUuid,
        action: 'pago',
        target: `${dto.amount} ₽ a ${names.get(dto.payeeUuid)}: ${concept}`,
        dep: 'hacienda',
      });
      await this.noticesService.notify(dto.payeeUuid, {
        title: 'Has recibido un pago del Gobierno',
        body: `Se han ingresado ${dto.amount} ₽ en tu cuenta. Concepto: ${concept}.`,
        link: noticeLink.portada,
      });
    }
    return {
      txId,
      amount: dto.amount,
      payee: {
        uuid: dto.payeeUuid,
        username: names.get(dto.payeeUuid) ?? null,
      },
      balanceAfter: await this.treasuryService.getBalance(),
    };
  }
}
