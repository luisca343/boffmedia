import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ActorContext, assertActsAsSelfStrict } from '@api/_utils/auth/actor';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { Logger } from 'nestjs-pino';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import {
  GOB_NEEDS,
  GOB_RULES,
  officerOf,
  rankOf,
  rankWhy,
} from '../_shared/ranks';
import { GobiernoNoticesService } from '../_shared/gobierno-notices.service';
import { TreasuryService } from '../_shared/treasury.service';
import { GobiernoSubasta } from '@/_db/schema/SmartRotomGobierno';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { generateGobCode } from '../_shared/code.util';
import { resolvePageSize } from '../_shared/dto/paged-query.dto';
import { UrbanismoRepository } from './urbanismo.repository';
import {
  SETTLE_SYSTEM_ACTOR,
  SubastaSettlementService,
  subastaRef,
} from './services/subasta-settlement.service';
import {
  CreateZonaDto,
  UpdateZonaDto,
  ListZonasQueryDto,
  CreateParcelaDto,
  UpdateParcelaDto,
  ListParcelasQueryDto,
  CreateParcelaHistorialDto,
  ChangeParcelaTitularDto,
  ListAllHistorialQueryDto,
  CreateSubastaDto,
  UpdateSubastaDto,
  ListSubastasQueryDto,
  PlaceBidDto,
} from './dto/urbanismo.dto';
import {
  GobiernoZonaEntity,
  GobiernoParcelaEntity,
  GobiernoParcelaListEntity,
  GobiernoParcelaHistorialListEntity,
  GobiernoSubastaEntity,
  GobiernoSubastaListEntity,
  SettleSubastaEntity,
} from './entities/urbanismo.entity';

type Plot = {
  regionId: string;
  type: string;
  ownerUuid?: string;
  ownedSince?: number;
};

/**
 * Town and number for a parcela that has no `rotom_gobierno_parcelas` row yet, read back out of
 * the region id it is named after.
 *
 * This is DISPLAY ONLY, and the distinction matters: the same parsing used to decide what a
 * region *was*, so a name that did not match silently became type `''` and disappeared from every
 * listing. Classification is now a stored column in Teras, so a name this cannot parse costs a
 * label on one unregistered plot instead of hiding it.
 */
export function labelFromRegionId(regionId: string): {
  town: string;
  number: number;
} {
  const [town, tail] = regionId.split('__');
  const parsed = Number.parseInt(tail?.split('_')[1] ?? '', 10);
  return { town: town ?? regionId, number: Number.isNaN(parsed) ? 0 : parsed };
}

@Injectable()
export class UrbanismoService {
  constructor(
    private readonly logger: Logger,
    private readonly urbanismoRepository: UrbanismoRepository,
    private readonly wingullFacadeService: WingullFacadeService,
    private readonly peopleRepository: PeopleRepository,
    private readonly auditoriaService: AuditoriaService,
    private readonly treasuryService: TreasuryService,
    private readonly settlement: SubastaSettlementService,
    private readonly noticesService: GobiernoNoticesService,
  ) {}

  // ==================== ZONAS ====================

  async listZonas(query: ListZonasQueryDto): Promise<GobiernoZonaEntity[]> {
    return this.urbanismoRepository.listZonas(query.town);
  }

  async getZona(id: number): Promise<GobiernoZonaEntity> {
    const zona = await this.urbanismoRepository.findZona(id);
    if (!zona) throw new NotFoundException(`Zona ${id} not found`);
    return zona;
  }

  async createZona(
    dto: CreateZonaDto,
    officerUuid: string,
  ): Promise<GobiernoZonaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const zona = await this.urbanismoRepository.createZona(dto);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'create',
      target: `zona "${zona.name}" (${zona.town})`,
      dep: 'urbanismo',
    });
    return zona;
  }

  async updateZona(
    id: number,
    dto: UpdateZonaDto,
    officerUuid: string,
  ): Promise<GobiernoZonaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    await this.getZona(id);
    // A blank name, kind or town is refused here (the DTO only catches an empty string), and an
    // empty edit is not an edit. The zone's boundaries are drawn in game and have no field here.
    const clean: UpdateZonaDto = { ...dto };
    for (const key of ['town', 'name', 'kind'] as const) {
      if (clean[key] === undefined) continue;
      clean[key] = clean[key].trim();
      if (!clean[key]) {
        throw new BadRequestException({
          message: `Zona ${key} cannot be blank`,
          userMessage:
            'El nombre, el pueblo y el tipo no pueden quedar vacíos.',
        });
      }
    }
    if (clean.description !== undefined)
      clean.description = clean.description.trim();
    if (
      clean.town === undefined &&
      clean.name === undefined &&
      clean.kind === undefined &&
      clean.description === undefined
    ) {
      throw new BadRequestException({
        message: 'Nothing to update',
        userMessage: 'No hay ningún cambio que guardar.',
      });
    }
    const zona = await this.urbanismoRepository.updateZona(id, clean);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `zona #${id}`,
      dep: 'urbanismo',
    });
    return zona as GobiernoZonaEntity;
  }

  async deleteZona(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const actor = officerOf(officerUuid, claimedActor);
    await this.getZona(id);
    await this.urbanismoRepository.deleteZona(id);
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'delete',
      target: `zona #${id}`,
      dep: 'urbanismo',
    });
    return { success: true };
  }

  // ==================== PARCELAS ====================

  private async getPlots(): Promise<Plot[]> {
    const plots = await this.wingullFacadeService.getAllPlots();
    return (plots as Plot[]).filter((p) => p.type === 'parcela');
  }

  private async toParcelaEntity(
    plot: Plot,
    names: Map<string, string>,
    meta?: {
      id: number;
      town: string;
      number: number;
      zonaId: number | null;
      status: string;
      taxAmount: number;
      taxDueAt: Date | null;
      notes: string | null;
      createdAt: Date;
      updatedAt: Date;
    } | null,
  ): Promise<GobiernoParcelaEntity> {
    return {
      id: meta?.id ?? null,
      regionId: plot.regionId,
      town: meta?.town ?? labelFromRegionId(plot.regionId).town,
      number: meta?.number ?? labelFromRegionId(plot.regionId).number,
      zonaId: meta?.zonaId ?? null,
      status: meta?.status ?? 'sin_registrar',
      taxAmount: meta?.taxAmount ?? null,
      taxDueAt: meta?.taxDueAt ?? null,
      notes: meta?.notes ?? null,
      owner: toPersonRef(plot.ownerUuid, names),
      acquisition: null,
      acquiredAt: null,
      embargoReason: null,
      liveAuctionCode: null,
      liveAuctionId: null,
      createdAt: meta?.createdAt ?? null,
      updatedAt: meta?.updatedAt ?? null,
    };
  }

  async listParcelas(
    query: ListParcelasQueryDto,
  ): Promise<GobiernoParcelaListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);

    const plots = await this.getPlots();

    const metaRows = await this.urbanismoRepository.findParcelasByRegions(
      plots.map((p) => p.regionId),
    );
    const metaByRegion = new Map(metaRows.map((m) => [m.regionId, m]));

    let merged = plots.map((plot) => ({
      plot,
      meta: metaByRegion.get(plot.regionId) ?? null,
    }));

    // After the merge, not before it: town is a column on the gobierno register now, so it is
    // not known until the metadata is joined. An unregistered plot falls back to its label so
    // filtering by town does not make it vanish.
    if (query.town) {
      merged = merged.filter(
        (r) =>
          (r.meta?.town ?? labelFromRegionId(r.plot.regionId).town) ===
          query.town,
      );
    }

    if (query.status) {
      merged = merged.filter(
        (r) => (r.meta?.status ?? 'sin_registrar') === query.status,
      );
    }
    if (query.zonaId !== undefined) {
      merged = merged.filter((r) => r.meta?.zonaId === query.zonaId);
    }

    const total = merged.length;
    const pageItems = merged.slice(
      (page - 1) * limit,
      (page - 1) * limit + limit,
    );
    const names = await this.peopleRepository.findUsernames(
      pageItems.map((r) => r.plot.ownerUuid),
    );

    const items = await Promise.all(
      pageItems.map((r) => this.toParcelaEntity(r.plot, names, r.meta)),
    );
    return { items, total, page, pageSize: limit };
  }

  async getParcela(regionId: string): Promise<GobiernoParcelaEntity> {
    const plots = await this.getPlots();
    const plot = plots.find((p) => p.regionId === regionId);
    if (!plot)
      throw new NotFoundException(
        `Plot ${regionId} not found in the region catalog`,
      );

    const meta = await this.urbanismoRepository.findParcelaByRegion(regionId);
    const names = await this.peopleRepository.findUsernames([plot.ownerUuid]);
    const entity = await this.toParcelaEntity(plot, names, meta);

    // The single-plot read carries what the ficha and the public Mapa panel show; the list does
    // not, so a 340-plot page costs no per-plot queries.
    const [latest, live] = await Promise.all([
      this.urbanismoRepository.latestHistorial(regionId),
      this.urbanismoRepository.findLiveSubastaByRegion(regionId),
    ]);
    if (plot.ownerUuid && latest) {
      entity.acquisition = latest.reason ?? null;
      entity.acquiredAt = latest.changedAt;
    }
    if (entity.status === 'embargada') {
      entity.embargoReason = latest?.reason ?? null;
    }
    if (live) {
      entity.liveAuctionCode = subastaRef(live.id);
      entity.liveAuctionId = live.id;
    }
    return entity;
  }

  // Reassign, free or seize a plot. The game owns who holds a plot, so the game is told FIRST:
  // when it does not answer nothing is recorded, and the officer is told so. Only after it has
  // taken the change come the status, the history row (the seizure reason is the history reason),
  // the audit entry and the notices.
  async changeTitular(
    regionId: string,
    dto: ChangeParcelaTitularDto,
    officerUuid: string,
  ): Promise<GobiernoParcelaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const plot = (await this.getPlots()).find((p) => p.regionId === regionId);
    if (!plot) {
      throw new NotFoundException(
        `Plot ${regionId} not found in the region catalog`,
      );
    }
    const meta = await this.urbanismoRepository.findParcelaByRegion(regionId);
    const label = labelFromRegionId(regionId);
    const town = meta?.town ?? label.town;
    const number = meta?.number ?? label.number;
    const status = meta?.status ?? (plot.ownerUuid ? 'ocupada' : 'vacante');
    const previous = plot.ownerUuid ?? null;

    if (
      status === 'subasta' ||
      (await this.urbanismoRepository.findLiveSubastaByRegion(regionId))
    ) {
      throw new BadRequestException({
        message: `Plot ${regionId} is in auction`,
        userMessage:
          dto.action === 'reassign'
            ? 'Está en subasta: se reasigna al cerrarla. Cancela antes la subasta.'
            : 'Está en subasta: cancela antes la subasta.',
      });
    }

    const reason = dto.reason?.trim() ?? '';
    let next: string | null = null;
    let nextStatus: string;
    let kind: 'grant' | 'revoke';
    let historyReason: string;
    if (dto.action === 'reassign') {
      if (!dto.ownerUuid) {
        throw new BadRequestException({
          message: 'reassign needs ownerUuid',
          userMessage: 'Elige quién será el nuevo titular.',
        });
      }
      if (dto.ownerUuid === previous) {
        throw new BadRequestException({
          message: 'The plot already belongs to that player',
          userMessage: 'Esa persona ya es la titular de la parcela.',
        });
      }
      const names = await this.peopleRepository.findUsernames([dto.ownerUuid]);
      if (!names.has(dto.ownerUuid)) {
        throw new BadRequestException({
          message: `Unknown player ${dto.ownerUuid}`,
          userMessage: 'No se encuentra a esa persona.',
        });
      }
      next = dto.ownerUuid;
      nextStatus = 'ocupada';
      kind = 'grant';
      historyReason = reason || 'Asignada por el Gobierno';
    } else if (dto.action === 'free') {
      if (status === 'vacante' && !previous) {
        throw new BadRequestException({
          message: 'The plot is already vacant',
          userMessage: 'La parcela ya está vacante.',
        });
      }
      nextStatus = 'vacante';
      kind = 'revoke';
      historyReason = reason || 'Liberada por el Gobierno';
    } else {
      if (status === 'embargada') {
        throw new BadRequestException({
          message: 'The plot is already seized',
          userMessage: 'Ya está embargada.',
        });
      }
      if (reason.length < 10) {
        throw new BadRequestException({
          message: 'Seizing a plot needs a written reason of 10+ characters',
          userMessage:
            'Escribe el motivo del embargo (al menos 10 caracteres).',
        });
      }
      nextStatus = 'embargada';
      kind = 'revoke';
      historyReason = reason;
    }

    // The game first. Whatever goes wrong there, nothing below has run.
    try {
      await this.wingullFacadeService.setPlotOwner(regionId, next, kind, 0);
    } catch (error: any) {
      this.logger.warn(
        `Could not set the owner of ${regionId} in game; nothing was recorded: ${error?.message}`,
      );
      throw new ServiceUnavailableException({
        message: 'The game server did not answer; nothing was recorded',
        userMessage: 'El juego no responde. No se ha cambiado nada.',
      });
    }

    await this.urbanismoRepository.insertHistorial({
      regionId,
      town,
      number,
      previousOwnerUuid: previous,
      newOwnerUuid: next,
      reason: historyReason,
    });
    await this.urbanismoRepository.upsertParcela({
      regionId,
      town,
      number,
      status: nextStatus,
    });
    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `parcela ${town} #${number}: ${dto.action} — ${historyReason}`,
      dep: 'urbanismo',
    });

    const link = `/smartrotom/gobierno/mapa?id=${encodeURIComponent(regionId)}`;
    const plotName = `${town} #${number}`;
    if (next) {
      await this.noticesService.notify(next, {
        title: 'Se te ha asignado una parcela',
        body: `La parcela ${plotName} es tuya: ${historyReason}.`,
        link,
      });
    }
    if (previous && previous !== next) {
      await this.noticesService.notify(previous, {
        title:
          dto.action === 'seize'
            ? 'Se ha embargado tu parcela'
            : 'Has dejado de ser titular de una parcela',
        body:
          dto.action === 'seize'
            ? `La parcela ${plotName} ha sido embargada: ${historyReason}.`
            : `La parcela ${plotName} ya no está a tu nombre: ${historyReason}.`,
        link,
      });
    }

    return this.getParcela(regionId);
  }

  async createParcela(
    dto: CreateParcelaDto,
    officerUuid: string,
  ): Promise<GobiernoParcelaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const plots = await this.getPlots();
    const plot = plots.find((p) => p.regionId === dto.regionId);
    if (!plot) {
      throw new BadRequestException(
        `No ownable region matches ${dto.regionId}`,
      );
    }

    try {
      await this.urbanismoRepository.upsertParcela({
        regionId: dto.regionId,
        town: dto.town,
        number: dto.number,
        zonaId: dto.zonaId ?? null,
        status: dto.status,
        taxAmount: dto.taxAmount,
        taxDueAt: dto.taxDueAt,
        notes: dto.notes,
      });
    } catch (error: any) {
      // MySQL error 1062: Duplicate entry for unique key constraint
      if (error?.code === 'ER_DUP_ENTRY') {
        throw new BadRequestException({
          message: `A plot metadata entry already exists for ${dto.town} plot ${dto.number}`,
          userMessage: 'Ya existe una parcela registrada para este terreno.',
        });
      }
      throw error;
    }

    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'create',
      target: `parcela ${dto.regionId}`,
      dep: 'urbanismo',
    });

    return this.getParcela(dto.regionId);
  }

  async updateParcela(
    regionId: string,
    dto: UpdateParcelaDto,
    officerUuid: string,
  ): Promise<GobiernoParcelaEntity> {
    const actor = officerOf(officerUuid, dto.actorUuid);
    const existing =
      await this.urbanismoRepository.findParcelaByRegion(regionId);
    if (!existing) {
      throw new NotFoundException(
        `Parcela ${regionId} has no metadata yet — POST it first`,
      );
    }

    await this.urbanismoRepository.updateParcela(regionId, {
      zonaId: dto.zonaId ?? undefined,
      status: dto.status,
      taxAmount: dto.taxAmount,
      taxDueAt: dto.taxDueAt,
      notes: dto.notes,
    });

    await this.auditoriaService.log({
      actorUuid: actor,
      action: 'update',
      target: `parcela ${regionId}`,
      dep: 'urbanismo',
    });

    return this.getParcela(regionId);
  }

  // ==================== PARCELA HISTORIAL ====================

  async listHistorial(
    regionId: string,
    page: number,
    limit: number,
  ): Promise<GobiernoParcelaHistorialListEntity> {
    const all = await this.urbanismoRepository.listHistorial(regionId);
    const names = await this.peopleRepository.findUsernames(
      all.flatMap((h) => [h.previousOwnerUuid, h.newOwnerUuid]),
    );
    const pageItems = all.slice((page - 1) * limit, (page - 1) * limit + limit);
    return {
      items: pageItems.map((h) => ({
        id: h.id,
        regionId: h.regionId,
        town: h.town,
        number: h.number,
        previousOwner: toPersonRef(h.previousOwnerUuid, names),
        newOwner: toPersonRef(h.newOwnerUuid, names),
        reason: h.reason,
        changedAt: h.changedAt,
      })),
      total: all.length,
      page,
      pageSize: limit,
    };
  }

  // The Historial screen: aggregate ownership-change register across every plot, newest first.
  async listAllHistorial(
    query: ListAllHistorialQueryDto,
  ): Promise<GobiernoParcelaHistorialListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.urbanismoRepository.listAllHistorial(
      page,
      limit,
      query,
    );
    const names = await this.peopleRepository.findUsernames(
      items.flatMap((h) => [h.previousOwnerUuid, h.newOwnerUuid]),
    );
    return {
      items: items.map((h) => ({
        id: h.id,
        regionId: h.regionId,
        town: h.town,
        number: h.number,
        previousOwner: toPersonRef(h.previousOwnerUuid, names),
        newOwner: toPersonRef(h.newOwnerUuid, names),
        reason: h.reason,
        changedAt: h.changedAt,
      })),
      total,
      page,
      pageSize: limit,
    };
  }

  async appendHistorial(
    regionId: string,
    dto: CreateParcelaHistorialDto,
    officerUuid: string,
  ) {
    await this.urbanismoRepository.appendHistorial(regionId, dto);
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `historial de parcela ${regionId}`,
      dep: 'urbanismo',
    });
    return this.listHistorial(regionId, 1, 20);
  }

  // ==================== SUBASTAS ====================

  private async toSubastaEntity(
    subasta: Awaited<ReturnType<UrbanismoRepository['findSubasta']>>,
    withBids = false,
  ): Promise<GobiernoSubastaEntity> {
    if (!subasta) throw new NotFoundException('Subasta not found');
    const bids = withBids
      ? await this.urbanismoRepository.listPujas(subasta.id)
      : [];
    const names = await this.peopleRepository.findUsernames([
      subasta.bidderUuid,
      subasta.createdByUuid,
      ...bids.map((b) => b.uuid),
    ]);
    return {
      id: subasta.id,
      code: subasta.code,
      regionId: subasta.regionId,
      town: subasta.town,
      number: subasta.number,
      startBid: subasta.startBid,
      currentBid: subasta.currentBid,
      bidder: toPersonRef(subasta.bidderUuid, names),
      bids: subasta.bids,
      reason: subasta.reason,
      status: subasta.status,
      endsAt: subasta.endsAt,
      settledTxId: subasta.settledTxId,
      createdBy: toPersonRef(subasta.createdByUuid, names) as any,
      createdAt: subasta.createdAt,
      updatedAt: subasta.updatedAt,
      recentBids: withBids
        ? bids.slice(0, 20).map((b) => ({
            id: b.id,
            bidder: toPersonRef(b.uuid, names) as any,
            amount: b.amount,
            createdAt: b.createdAt,
          }))
        : undefined,
    };
  }

  async listSubastas(
    query: ListSubastasQueryDto,
  ): Promise<GobiernoSubastaListEntity> {
    const page = query.page ?? 1;
    const limit = resolvePageSize(query);
    const { items, total } = await this.urbanismoRepository.listSubastas(
      page,
      limit,
      query.status,
      query.town,
    );
    const enriched = await Promise.all(
      items.map((s) => this.toSubastaEntity(s, false)),
    );
    return { items: enriched, total, page, pageSize: limit };
  }

  async getSubasta(id: number): Promise<GobiernoSubastaEntity> {
    const subasta = await this.urbanismoRepository.findSubasta(id);
    return this.toSubastaEntity(subasta, true);
  }

  async createSubasta(
    dto: CreateSubastaDto,
    officerUuid: string,
  ): Promise<GobiernoSubastaEntity> {
    const creator = officerOf(officerUuid, dto.createdBy);

    // Only a vacant or seized plot goes to auction, and never one that already is.
    if (await this.urbanismoRepository.findLiveSubastaByRegion(dto.regionId)) {
      throw new BadRequestException({
        message: `Plot ${dto.regionId} already has a live auction`,
        userMessage: 'Esta parcela ya está en subasta.',
      });
    }
    const meta = await this.urbanismoRepository.findParcelaByRegion(
      dto.regionId,
    );
    let plotStatus = meta?.status;
    if (!plotStatus) {
      const plot = (await this.getPlots()).find(
        (p) => p.regionId === dto.regionId,
      );
      if (!plot) {
        throw new BadRequestException(
          `No ownable region matches ${dto.regionId}`,
        );
      }
      plotStatus = plot.ownerUuid ? 'ocupada' : 'vacante';
    }
    if (plotStatus === 'subasta') {
      throw new BadRequestException({
        message: `Plot ${dto.regionId} is already in auction`,
        userMessage: 'Esta parcela ya está en subasta.',
      });
    }
    if (plotStatus !== 'vacante' && plotStatus !== 'embargada') {
      throw new BadRequestException({
        message: `Plot ${dto.regionId} is ${plotStatus}, not vacante or embargada`,
        userMessage: 'Solo se pueden subastar parcelas vacantes o embargadas.',
      });
    }

    const code = generateGobCode('SUB');
    const subasta = await this.urbanismoRepository.createSubasta({
      ...dto,
      // The payload names the actor `createdBy` (it is a person to the client);
      // the column is `created_by_uuid` because it holds a player uuid.
      createdByUuid: creator,
      code,
    });
    await this.urbanismoRepository.upsertParcela({
      regionId: dto.regionId,
      town: dto.town,
      number: dto.number,
      status: 'subasta',
    });
    await this.auditoriaService.log({
      actorUuid: creator,
      action: 'create',
      target: `subasta ${code}`,
      dep: 'urbanismo',
    });
    return this.toSubastaEntity(subasta, false);
  }

  async updateSubasta(
    id: number,
    dto: UpdateSubastaDto,
    officerUuid: string,
  ): Promise<GobiernoSubastaEntity> {
    const existing = await this.urbanismoRepository.findSubasta(id);
    if (!existing) throw new NotFoundException(`Subasta ${id} not found`);
    if (existing.status !== 'live') {
      throw new BadRequestException({
        message: `Auction ${existing.code} is already ${existing.status}`,
        userMessage: 'Esta subasta ya no está abierta.',
      });
    }
    // Closing is a settlement (it charges someone): it has its own route, never a status write.
    if (dto.status && dto.status !== 'live' && dto.status !== 'cancelled') {
      throw new BadRequestException({
        message: 'An auction is closed through POST :id/close, not by status',
        userMessage: 'Para cerrar una subasta usa «Cerrar ahora y cobrar».',
      });
    }
    if (dto.status === 'cancelled') {
      return this.cancelSubasta(existing, dto.cancelReason, officerUuid);
    }
    if (dto.extendDays !== undefined) {
      if (dto.endsAt) {
        throw new BadRequestException({
          message: 'Send extendDays or endsAt, not both',
          userMessage: 'Elige cuántos días ampliar o una fecha, no las dos.',
        });
      }
      return this.extendSubasta(existing, dto.extendDays, officerUuid);
    }

    const subasta = await this.urbanismoRepository.updateSubasta(id, {
      startBid: dto.startBid,
      reason: dto.reason,
      endsAt: dto.endsAt,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    return this.toSubastaEntity(subasta, false);
  }

  // Only while the auction has not ended (enforced in the UPDATE): a finished auction is settled.
  private async extendSubasta(
    existing: GobiernoSubasta,
    days: number,
    officerUuid: string,
  ): Promise<GobiernoSubastaEntity> {
    const endsAt = new Date(
      existing.endsAt.getTime() + days * 24 * 60 * 60 * 1000,
    );
    const moved = await this.urbanismoRepository.extendSubasta(
      existing.id,
      endsAt,
      new Date(),
    );
    if (!moved) {
      const fresh = await this.urbanismoRepository.findSubasta(existing.id);
      if (fresh?.status === 'live') {
        throw new BadRequestException({
          message: `Auction ${existing.code} has ended; close it to settle it`,
          userMessage: 'La subasta ya ha terminado: ciérrala para liquidarla.',
        });
      }
      throw new BadRequestException({
        message: `Auction ${existing.code} is no longer live`,
        userMessage: 'Esta subasta ya no está abierta.',
      });
    }
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `subasta ${existing.code} ampliada ${days} d`,
      dep: 'urbanismo',
    });
    await this.noticesService.notify(existing.bidderUuid, {
      title: 'Se ha ampliado una subasta',
      body: `La subasta de la parcela ${existing.town} #${existing.number} (${subastaRef(existing.id)}) se amplía ${days} ${days === 1 ? 'día' : 'días'}. Sigues ganando.`,
      link: `/smartrotom/gobierno/subastas?id=${existing.id}`,
    });
    return this.getSubasta(existing.id);
  }

  // Voids the bids: nobody is charged (funds are never held), the plot is vacant again.
  private async cancelSubasta(
    existing: GobiernoSubasta,
    rawReason: string | undefined,
    officerUuid: string,
  ): Promise<GobiernoSubastaEntity> {
    const reason = rawReason?.trim() ?? '';
    if (reason.length < 3) {
      throw new BadRequestException({
        message: 'Cancelling an auction needs a reason',
        userMessage: 'Escribe el motivo de la cancelación.',
      });
    }
    const done = await this.urbanismoRepository.cancelSubastaIfLive(
      existing.id,
      new Date(),
    );
    if (!done) {
      const fresh = await this.urbanismoRepository.findSubasta(existing.id);
      if (fresh?.status === 'live') {
        throw new BadRequestException({
          message: `Auction ${existing.code} has ended; close it to settle it`,
          userMessage: 'La subasta ya ha terminado: ciérrala para liquidarla.',
        });
      }
      throw new BadRequestException({
        message: `Auction ${existing.code} is no longer live`,
        userMessage: 'Esta subasta ya no está abierta.',
      });
    }
    await this.urbanismoRepository.upsertParcela({
      regionId: existing.regionId,
      town: existing.town,
      number: existing.number,
      status: 'vacante',
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'cancel',
      target: `subasta ${existing.code} cancelada: ${reason}`,
      dep: 'urbanismo',
    });
    await this.noticesService.notify(existing.bidderUuid, {
      title: 'Se ha cancelado una subasta',
      body: `Se ha cancelado la subasta de la parcela ${existing.town} #${existing.number} (${subastaRef(existing.id)}): ${reason}. No se te ha cobrado nada.`,
      link: `/smartrotom/gobierno/subastas?id=${existing.id}`,
    });
    return this.getSubasta(existing.id);
  }

  async deleteSubasta(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.urbanismoRepository.findSubasta(id);
    if (!existing) throw new NotFoundException(`Subasta ${id} not found`);
    await this.urbanismoRepository.deleteSubasta(id);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'delete',
      target: `subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    return { success: true };
  }

  async placeBid(
    id: number,
    dto: PlaceBidDto,
    actor?: ActorContext,
  ): Promise<GobiernoSubastaEntity> {
    assertActsAsSelfStrict(dto.uuid, actor);
    const existing = await this.urbanismoRepository.findSubasta(id);
    if (!existing) throw new NotFoundException(`Subasta ${id} not found`);
    if (existing.status !== 'live') {
      throw new BadRequestException(`Auction ${existing.code} is not live`);
    }
    // The leader cannot outbid themselves.
    if (existing.bidderUuid && existing.bidderUuid === dto.uuid) {
      throw new BadRequestException({
        message: 'The bidder already leads this auction',
        userMessage: 'Ya vas ganando esta subasta.',
      });
    }
    // First bid: at least the start price. Later bids: the current bid plus the step.
    const minimum = existing.bidderUuid
      ? existing.currentBid + GOB_RULES.bidStep
      : existing.startBid;
    if (dto.amount < minimum) {
      throw new BadRequestException({
        message: `Bid must be at least ${minimum}`,
        userMessage: `La puja mínima es ${minimum} ₽.`,
      });
    }
    // Funds are not held; the bid is refused if the bidder could not cover it right now.
    const balance = await this.treasuryService.playerBalance(dto.uuid);
    if (balance < dto.amount) {
      throw new BadRequestException({
        message: 'Insufficient funds to cover the bid',
        code: ApiErrorCode.BANK_INSUFFICIENT_FUNDS,
        userMessage: `Te faltan ${dto.amount - balance} ₽.`,
      });
    }

    // A due auction takes no more bids; the repository decides it in the same UPDATE that moves
    // the leader, so a bid can never slip in after the settlement has read the winner.
    const updated = await this.urbanismoRepository.placeBid(
      id,
      dto.uuid,
      dto.amount,
      new Date(),
    );
    if (!updated) {
      // Refused by the UPDATE: closed or due, or another bid got there first and this one is no
      // longer high enough. Say which, from what is stored now.
      const fresh = await this.urbanismoRepository.findSubasta(id);
      if (fresh && fresh.status === 'live' && fresh.endsAt > new Date()) {
        const floor = fresh.bidderUuid
          ? fresh.currentBid + GOB_RULES.bidStep
          : fresh.startBid;
        throw new BadRequestException({
          message: `Bid must be at least ${floor}`,
          userMessage: `Te han superado: la puja mínima es ahora ${floor} ₽.`,
        });
      }
      throw new BadRequestException({
        message: `Auction ${existing.code} no longer takes bids`,
        userMessage: 'Esta subasta ya ha cerrado.',
      });
    }
    await this.auditoriaService.log({
      actorUuid: dto.uuid,
      action: 'update',
      target: `puja en subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    await this.noticesService.notify(existing.bidderUuid, {
      title: 'Te han superado en una subasta',
      body: `Han pujado ${dto.amount} ₽ por la parcela ${existing.town} #${existing.number} (${subastaRef(existing.id)}). Puedes volver a pujar.`,
      link: `/smartrotom/gobierno/subastas?id=${existing.id}`,
    });
    return this.toSubastaEntity(updated, true);
  }

  // The officer's «Cerrar ahora y cobrar». The game server must be reachable first: the sale ends
  // with the plot changing hands in game, and a close that cannot do that is not started.
  async closeSubasta(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<GobiernoSubastaEntity> {
    const actor = officerOf(officerUuid, claimedActor);
    const existing = await this.urbanismoRepository.findSubasta(id);
    if (!existing) throw new NotFoundException(`Subasta ${id} not found`);
    if (existing.status !== 'live') {
      throw new BadRequestException(
        `Auction ${existing.code} is already ${existing.status}`,
      );
    }

    try {
      await this.wingullFacadeService.ping();
    } catch {
      throw new ServiceUnavailableException({
        message: 'The game server did not answer; the auction stays live',
        userMessage: 'El juego no responde. La subasta sigue abierta.',
      });
    }

    const outcome = await this.settlement.settle(id, {
      actor,
      early: true,
    });
    if (outcome.kind === 'missing') {
      throw new NotFoundException(`Subasta ${id} not found`);
    }
    if (outcome.kind === 'not_due') {
      // A bid or an extension landed while closing: the charge was undone and the auction stays live.
      throw new BadRequestException({
        message: `Subasta ${id} changed while it was being closed; nothing was charged`,
        userMessage:
          'La subasta ha cambiado mientras se cerraba. No se ha cobrado nada; revísala y vuelve a intentarlo.',
      });
    }
    // 'pending': the sale stands but the game did not take the new owner; the mod's periodic
    // reconcile applies it within minutes.
    const handover =
      outcome.kind === 'done' && outcome.result.transfer
        ? (await this.applyOwner(outcome.result))
          ? 'done'
          : 'pending'
        : 'done';
    return { ...(await this.getSubasta(id)), handover };
  }

  // The game server's closer (or an officer) asks for a due auction to be settled. A repeat
  // returns what was stored, so the closer may call it every minute and on every restart.
  async settleSubasta(
    id: number,
    caller: { serverAuthed: boolean; mcUuid?: string; roles?: string[] },
  ): Promise<SettleSubastaEntity> {
    let actor = SETTLE_SYSTEM_ACTOR;
    if (!caller.serverAuthed) {
      const need = GOB_NEEDS.subasta;
      if (rankOf(caller.roles) < need) {
        throw new ForbiddenException({
          message: `Rank ${need} required for subasta`,
          code: ApiErrorCode.RANK_INSUFFICIENT,
          userMessage: rankWhy(need),
        });
      }
      if (!caller.mcUuid) {
        throw new ForbiddenException({
          message: 'Staff actions need a linked Minecraft identity',
          code: ApiErrorCode.ACTOR_NOT_SELF,
          userMessage:
            'Vincula tu cuenta de Minecraft para actuar como oficial.',
        });
      }
      actor = caller.mcUuid;
    }

    const outcome = await this.settlement.settle(id, { actor, early: false });
    if (outcome.kind === 'missing') {
      throw new NotFoundException(`Subasta ${id} not found`);
    }
    if (outcome.kind === 'not_due') {
      throw new BadRequestException({
        message: `Subasta ${id} ends at ${outcome.endsAt.toISOString()}`,
        userMessage: 'Esta subasta aún no ha terminado.',
      });
    }
    return outcome.result;
  }

  // Tells the game who owns the plot now. When this fails the sale still stands: the closer's
  // reconcile (RF-64) repeats it from the settled auction.
  private async applyOwner(result: SettleSubastaEntity): Promise<boolean> {
    try {
      await this.wingullFacadeService.setPlotOwner(
        result.regionId,
        result.winnerUuid,
        'auction',
        result.amount,
      );
      return true;
    } catch (error: any) {
      this.logger.warn(
        `Could not set the owner of ${result.regionId} in game; the closer will reconcile: ${error?.message}`,
      );
      return false;
    }
  }
}
