import { Injectable } from '@nestjs/common';
import {
  NotFoundException,
  ValidationException,
} from '@/common/exceptions/app.exception';
import type {
  GobiernoIncidencia,
  GobiernoObra,
} from '@/_db/schema/SmartRotomGobierno';
import { AuditoriaService } from '../../_shared/auditoria.service';
import { PeopleRepository } from '../../_shared/people.repository';
import { toPersonRef } from '../../_shared/entities/person-ref.entity';
import { ViariaRepository } from './viaria.repository';
import {
  IncidenciasRepository,
  IncidenciaWriteData,
  OBRA_ACTIVE_STATES,
} from './incidencias.repository';
import {
  incidentAlreadyOpen,
  invalidTransition,
  issueHasActiveWork,
  revisionConflict,
  workAlreadyActive,
} from './viaria.errors';
import {
  CreateIncidenciaDto,
  CreateObraDto,
  ListIncidenciasQueryDto,
  ListObrasQueryDto,
  TransitionIncidenciaDto,
  TransitionObraDto,
  UpdateIncidenciaDto,
} from './dto/incidencias.dto';
import {
  GobiernoIncidenciaEntity,
  GobiernoObraEntity,
  GobiernoObraHistorialEntity,
} from './entities/incidencias.entity';

const DEP = 'viaria';

type Incidencia = GobiernoIncidencia;
type Obra = GobiernoObra;

/** Dedupe key of an open report on an asset anomaly. */
function anomalyKey(i: {
  assetId: number | null;
  anomaly: string | null;
}): string | null {
  return i.assetId && i.anomaly ? `${i.assetId}:${i.anomaly}` : null;
}

function isDuplicateKey(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY';
}

/** Revision check: the client echoes the `updatedAt` it read. */
function assertRevision(current: Date, expected: string): void {
  if (current.getTime() !== new Date(expected).getTime()) {
    throw revisionConflict();
  }
}

/** Legal moves of an incident. Resolving also needs no active work (checked separately). */
const INCIDENCIA_MOVES: Record<
  string,
  { from: Incidencia['state'][]; to: Incidencia['state'] }
> = {
  revisar: { from: ['pendiente'], to: 'en_revision' },
  resolver: { from: ['pendiente', 'en_revision'], to: 'resuelta' },
  reabrir: { from: ['resuelta'], to: 'pendiente' },
};

/** Legal moves of a work. `cancelar` is only legal from programada or en pausa. */
const OBRA_MOVES: Record<
  string,
  { from: Obra['state'][]; to: Obra['state']; terminal: boolean }
> = {
  iniciar: { from: ['programada'], to: 'en_curso', terminal: false },
  pausar: { from: ['en_curso'], to: 'en_pausa', terminal: false },
  reanudar: { from: ['en_pausa'], to: 'en_curso', terminal: false },
  finalizar: { from: ['en_curso'], to: 'finalizada', terminal: true },
  cancelar: {
    from: ['programada', 'en_pausa'],
    to: 'cancelada',
    terminal: true,
  },
};

@Injectable()
export class IncidenciasService {
  constructor(
    private readonly incidenciasRepository: IncidenciasRepository,
    private readonly viariaRepository: ViariaRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly peopleRepository: PeopleRepository,
  ) {}

  // ==================== INCIDENCIAS ====================

  private async toIncidenciaEntities(
    rows: Incidencia[],
  ): Promise<GobiernoIncidenciaEntity[]> {
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.createdByUuid),
    );
    return rows.map((i) => ({
      id: i.id,
      title: i.title,
      priority: i.priority,
      segmentKey: i.segmentKey,
      assetId: i.assetId ?? null,
      anomaly: i.anomaly ?? null,
      description: i.description,
      evidenceText: i.evidenceText ?? null,
      evidenceUrl: i.evidenceUrl ?? null,
      cutConfirmed: i.cutConfirmed,
      state: i.state,
      revision: i.updatedAt.toISOString(),
      createdBy: toPersonRef(i.createdByUuid, names) as any,
      createdAt: i.createdAt,
    }));
  }

  async listIncidencias(
    query: ListIncidenciasQueryDto,
  ): Promise<GobiernoIncidenciaEntity[]> {
    return this.toIncidenciaEntities(
      await this.incidenciasRepository.listIncidencias(query),
    );
  }

  async getIncidencia(id: number): Promise<GobiernoIncidenciaEntity> {
    const i = await this.incidenciasRepository.findIncidencia(id);
    if (!i) throw new NotFoundException('Incidencia', id);
    const [entity] = await this.toIncidenciaEntities([i]);
    return entity;
  }

  private async assertOpenFree(key: string | null): Promise<void> {
    if (!key) return;
    const open = await this.incidenciasRepository.findOpenIncidenciaByKey(key);
    if (open) throw incidentAlreadyOpen(open.id);
  }

  async createIncidencia(
    dto: CreateIncidenciaDto,
    actorUuid: string,
  ): Promise<GobiernoIncidenciaEntity> {
    if (dto.anomaly && !dto.assetId) {
      throw new ValidationException('Una anomalía necesita un activo.');
    }
    if (dto.assetId) {
      const asset = await this.viariaRepository.findActivo(dto.assetId);
      if (!asset) throw new NotFoundException('Activo', dto.assetId);
    }
    const openKey = anomalyKey({
      assetId: dto.assetId ?? null,
      anomaly: dto.anomaly ?? null,
    });
    await this.assertOpenFree(openKey);

    const data = {
      title: dto.title.trim(),
      priority: dto.priority ?? ('normal' as const),
      segmentKey: dto.segmentKey.trim(),
      assetId: dto.assetId ?? null,
      anomaly: dto.anomaly ?? null,
      description: dto.description.trim(),
      evidenceText: dto.evidenceText ?? null,
      evidenceUrl: dto.evidenceUrl ?? null,
      cutConfirmed: dto.cutConfirmed ?? false,
      openKey,
    };
    let id: number;
    try {
      id = await this.incidenciasRepository.insertIncidencia(data, actorUuid);
    } catch (error) {
      // Two writers raced past the check above: the unique key still refuses the second one.
      if (isDuplicateKey(error) && openKey) {
        const open =
          await this.incidenciasRepository.findOpenIncidenciaByKey(openKey);
        throw incidentAlreadyOpen(open?.id ?? 0);
      }
      throw error;
    }
    await this.auditoriaService.log({
      actorUuid,
      action: 'incidencia.crear',
      target: `incidencia #${id}`,
      dep: DEP,
      metadata: { before: null, after: this.incidenciaSnapshot(data) },
    });
    return this.getIncidencia(id);
  }

  private incidenciaSnapshot(
    i: Partial<Incidencia> | IncidenciaWriteData | Record<string, unknown>,
  ) {
    const r = i as Record<string, unknown>;
    return {
      title: r.title ?? null,
      priority: r.priority ?? null,
      description: r.description ?? null,
      evidenceText: r.evidenceText ?? null,
      evidenceUrl: r.evidenceUrl ?? null,
      cutConfirmed: r.cutConfirmed ?? null,
      state: r.state ?? null,
    };
  }

  async updateIncidencia(
    id: number,
    dto: UpdateIncidenciaDto,
    actorUuid: string,
  ): Promise<GobiernoIncidenciaEntity> {
    const existing = await this.incidenciasRepository.findIncidencia(id);
    if (!existing) throw new NotFoundException('Incidencia', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const patch: IncidenciaWriteData = {};
    if (dto.title !== undefined) patch.title = dto.title.trim();
    if (dto.priority !== undefined) patch.priority = dto.priority;
    if (dto.description !== undefined)
      patch.description = dto.description.trim();
    if (dto.evidenceText !== undefined) patch.evidenceText = dto.evidenceText;
    if (dto.evidenceUrl !== undefined) patch.evidenceUrl = dto.evidenceUrl;
    if (dto.cutConfirmed !== undefined) patch.cutConfirmed = dto.cutConfirmed;

    const ok = await this.incidenciasRepository.updateIncidenciaIfRevision(
      id,
      existing.updatedAt,
      patch,
      new Date(),
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: 'incidencia.editar',
      target: `incidencia #${id}`,
      dep: DEP,
      metadata: {
        before: this.incidenciaSnapshot(existing),
        after: this.incidenciaSnapshot({ ...existing, ...patch }),
      },
    });
    return this.getIncidencia(id);
  }

  /**
   * «Revisar», «Resolver» and «Reabrir». Resolving is refused while a linked work is still
   * programada, en curso or en pausa. Reopening takes the dedupe key again, so it can fail too.
   */
  async transitionIncidencia(
    id: number,
    dto: TransitionIncidenciaDto,
    actorUuid: string,
  ): Promise<GobiernoIncidenciaEntity> {
    const existing = await this.incidenciasRepository.findIncidencia(id);
    if (!existing) throw new NotFoundException('Incidencia', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const move = INCIDENCIA_MOVES[dto.action];
    if (!move.from.includes(existing.state)) {
      throw invalidTransition(existing.state, dto.action);
    }
    if (dto.action === 'resolver') {
      const active =
        await this.incidenciasRepository.countActiveObrasOfIncidencia(id);
      if (active > 0) throw issueHasActiveWork(id);
    }

    const openKey = move.to === 'resuelta' ? null : anomalyKey(existing);
    if (dto.action === 'reabrir') await this.assertOpenFree(openKey);

    let ok: boolean;
    try {
      ok = await this.incidenciasRepository.updateIncidenciaIfRevision(
        id,
        existing.updatedAt,
        { state: move.to, openKey },
        new Date(),
      );
    } catch (error) {
      if (isDuplicateKey(error) && openKey) {
        const open =
          await this.incidenciasRepository.findOpenIncidenciaByKey(openKey);
        throw incidentAlreadyOpen(open?.id ?? 0);
      }
      throw error;
    }
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: `incidencia.${dto.action}`,
      target: `incidencia #${id}`,
      dep: DEP,
      metadata: {
        before: { state: existing.state },
        after: { state: move.to },
      },
    });
    return this.getIncidencia(id);
  }

  // ==================== OBRAS ====================

  private toObraEntity(
    o: Obra,
    names: Map<string, string>,
    history?: GobiernoObraHistorialEntity[],
  ): GobiernoObraEntity {
    const pending =
      o.closesRoad &&
      (OBRA_ACTIVE_STATES as readonly string[]).includes(o.state);
    return {
      id: o.id,
      action: o.action,
      segmentKey: o.segmentKey,
      origin: o.origin,
      incidentId: o.incidentId ?? null,
      plannedStart: o.plannedStart,
      plannedEnd: o.plannedEnd,
      reason: o.reason,
      closesRoad: o.closesRoad,
      closureDirection: o.closureDirection ?? null,
      state: o.state,
      closureStatus: pending ? 'pendiente_de_aplicar' : null,
      revision: o.updatedAt.toISOString(),
      createdBy: toPersonRef(o.createdByUuid, names) as any,
      createdAt: o.createdAt,
      ...(history ? { history } : {}),
    };
  }

  async listObras(query: ListObrasQueryDto): Promise<GobiernoObraEntity[]> {
    const rows = await this.incidenciasRepository.listObras(query);
    const names = await this.peopleRepository.findUsernames(
      rows.map((r) => r.createdByUuid),
    );
    return rows.map((o) => this.toObraEntity(o, names));
  }

  async getObra(id: number): Promise<GobiernoObraEntity> {
    const o = await this.incidenciasRepository.findObra(id);
    if (!o) throw new NotFoundException('Obra', id);
    const rows = await this.incidenciasRepository.listObraHistorial(id);
    const names = await this.peopleRepository.findUsernames([
      o.createdByUuid,
      ...rows.map((r) => r.actorUuid),
    ]);
    const history: GobiernoObraHistorialEntity[] = rows.map((r) => ({
      id: r.id,
      at: r.createdAt,
      actor: toPersonRef(r.actorUuid, names) as any,
      from: r.fromState ?? null,
      to: r.toState,
      reason: r.reason ?? null,
    }));
    return this.toObraEntity(o, names, history);
  }

  async createObra(
    dto: CreateObraDto,
    actorUuid: string,
  ): Promise<GobiernoObraEntity> {
    const start = new Date(dto.plannedStart);
    const end = new Date(dto.plannedEnd);
    if (!(start.getTime() < end.getTime())) {
      throw new ValidationException(
        'La fecha de inicio debe ser anterior a la de fin.',
      );
    }
    if (dto.closesRoad && !dto.closureDirection) {
      throw new ValidationException(
        'Una obra que cierra la vía necesita sentido de cierre.',
      );
    }

    let openIssueKey: string | null = null;
    if (dto.origin === 'issue') {
      if (!dto.incidentId) {
        throw new ValidationException(
          'Una obra vinculada necesita una incidencia.',
        );
      }
      const incident = await this.incidenciasRepository.findIncidencia(
        dto.incidentId,
      );
      if (!incident) throw new NotFoundException('Incidencia', dto.incidentId);
      if (incident.state === 'resuelta') {
        throw invalidTransition(incident.state, 'vincular obra');
      }
      if (dto.segmentKey.trim() !== incident.segmentKey) {
        throw new ValidationException(
          'El tramo de la obra debe ser el de la incidencia.',
        );
      }
      openIssueKey = `issue:${incident.id}`;
      const active =
        await this.incidenciasRepository.findActiveObraByIssueKey(openIssueKey);
      if (active) throw workAlreadyActive(incident.id);
    } else if (dto.incidentId) {
      throw new ValidationException('Una obra manual no lleva incidencia.');
    }

    const data = {
      action: dto.action.trim(),
      segmentKey: dto.segmentKey.trim(),
      origin: dto.origin,
      incidentId: dto.origin === 'issue' ? (dto.incidentId ?? null) : null,
      plannedStart: start,
      plannedEnd: end,
      reason: dto.reason.trim(),
      closesRoad: dto.closesRoad ?? false,
      closureDirection: dto.closesRoad ? (dto.closureDirection ?? null) : null,
      openIssueKey,
    };
    let id: number;
    try {
      id = await this.incidenciasRepository.insertObraWithHistory(
        data,
        actorUuid,
      );
    } catch (error) {
      if (isDuplicateKey(error) && data.incidentId) {
        throw workAlreadyActive(data.incidentId);
      }
      throw error;
    }
    await this.auditoriaService.log({
      actorUuid,
      action: 'obra.crear',
      target: `obra #${id}: ${data.action}`,
      dep: DEP,
      metadata: {
        before: null,
        after: {
          state: 'programada',
          origin: data.origin,
          closesRoad: data.closesRoad,
        },
      },
    });
    return this.getObra(id);
  }

  /** iniciar, pausar, reanudar, finalizar, cancelar. Each move is recorded in the work's history. */
  async transitionObra(
    id: number,
    dto: TransitionObraDto,
    actorUuid: string,
  ): Promise<GobiernoObraEntity> {
    const existing = await this.incidenciasRepository.findObra(id);
    if (!existing) throw new NotFoundException('Obra', id);
    assertRevision(existing.updatedAt, dto.expectedRevision);

    const move = OBRA_MOVES[dto.action];
    if (!move.from.includes(existing.state)) {
      throw invalidTransition(existing.state, dto.action);
    }
    const reason = dto.reason?.trim() || null;
    if (dto.action === 'cancelar' && !reason) {
      throw new ValidationException('Cancelar una obra requiere motivo.');
    }

    const ok = await this.incidenciasRepository.transitionObraIfRevision(
      id,
      existing.updatedAt,
      {
        from: existing.state,
        to: move.to,
        openIssueKey: move.terminal ? null : existing.openIssueKey,
        reason,
        actorUuid,
        now: new Date(),
      },
    );
    if (!ok) throw revisionConflict();

    await this.auditoriaService.log({
      actorUuid,
      action: `obra.${dto.action}`,
      target: `obra #${id}`,
      dep: DEP,
      metadata: {
        before: { state: existing.state },
        after: { state: move.to },
      },
    });
    return this.getObra(id);
  }
}
