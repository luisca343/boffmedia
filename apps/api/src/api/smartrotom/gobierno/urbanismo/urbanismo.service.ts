import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActorContext, assertActsAsSelfStrict } from '@api/_utils/auth/actor';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { Logger } from 'nestjs-pino';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PeopleRepository } from '../_shared/people.repository';
import { AuditoriaService } from '../_shared/auditoria.service';
import { GOB_RULES, officerOf } from '../_shared/ranks';
import { TreasuryService } from '../_shared/treasury.service';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import { toPersonRef } from '../_shared/entities/person-ref.entity';
import { generateGobCode } from '../_shared/code.util';
import { resolvePageSize } from '../_shared/dto/paged-query.dto';
import { UrbanismoRepository } from './urbanismo.repository';
import {
  CreateZonaDto,
  UpdateZonaDto,
  ListZonasQueryDto,
  CreateParcelaDto,
  UpdateParcelaDto,
  ListParcelasQueryDto,
  CreateParcelaHistorialDto,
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
    const zona = await this.urbanismoRepository.updateZona(id, dto);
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
    return this.toParcelaEntity(plot, names, meta);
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
    const code = generateGobCode('SUB');
    const subasta = await this.urbanismoRepository.createSubasta({
      ...dto,
      // The payload names the actor `createdBy` (it is a person to the client);
      // the column is `created_by_uuid` because it holds a player uuid.
      createdByUuid: creator,
      code,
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

    const subasta = await this.urbanismoRepository.updateSubasta(id, {
      startBid: dto.startBid,
      reason: dto.reason,
      endsAt: dto.endsAt,
      status: dto.status,
    });
    await this.auditoriaService.log({
      actorUuid: officerUuid,
      action: 'update',
      target: `subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    return this.toSubastaEntity(subasta, false);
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

    const updated = await this.urbanismoRepository.placeBid(
      id,
      dto.uuid,
      dto.amount,
    );
    await this.auditoriaService.log({
      actorUuid: dto.uuid,
      action: 'update',
      target: `puja en subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    return this.toSubastaEntity(updated, true);
  }

  async closeSubasta(
    id: number,
    officerUuid: string,
    claimedActor?: string,
  ): Promise<GobiernoSubastaEntity> {
    const existing = await this.urbanismoRepository.findSubasta(id);
    if (!existing) throw new NotFoundException(`Subasta ${id} not found`);
    if (existing.status !== 'live') {
      throw new BadRequestException(
        `Auction ${existing.code} is already ${existing.status}`,
      );
    }

    let settledTxId: number | null = null;
    if (existing.bidderUuid && existing.currentBid > 0) {
      settledTxId = await this.treasuryService.credit(
        existing.bidderUuid,
        existing.currentBid,
        TransactionType.SUBASTA,
        `Subasta ${existing.code} — parcela ${existing.town} #${existing.number}`,
      );
    }

    const closed = await this.urbanismoRepository.closeSubasta(id, settledTxId);
    await this.auditoriaService.log({
      actorUuid: officerOf(officerUuid, claimedActor),
      action: 'close',
      target: `subasta ${existing.code}`,
      dep: 'urbanismo',
    });
    return this.toSubastaEntity(closed, true);
  }
}
