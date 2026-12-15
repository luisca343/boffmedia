import { Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';
import { ApiErrorCode } from '@/common/errors/user-error';
import { ConflictError } from '@/common/errors/domain-error';
import { WigglypopSavedSearch } from '@/_db/schema/SmartRotomWigglypop';
import { WigglypopSavedSearchesRepository } from '../repositories/wigglypop-saved-searches.repository';
import { WigglypopNotifyService } from './wigglypop-notify.service';
import { WIGGLYPOP_CONFIG } from '../_shared/wigglypop.config';
import {
  MatchableListing,
  SavedSearchCriteria,
  matches,
} from '../_shared/saved-search-match';
import {
  CreateSavedSearchDto,
  SavedSearchCriteriaDto,
  UpdateSavedSearchDto,
} from '../dto/wigglypop.dto';
import {
  WigglypopSavedSearchEntity,
  WigglypopSavedSearchListEntity,
} from '../entities/wigglypop.entity';

/** A listing as the alert path sees it: its row plus the contents the matcher reads. */
export type AlertListing = MatchableListing & {
  id: number;
  sellerUuid: string;
};

// Drops empty and default values so the stored criteria (and the candidate read on `kind`)
// only ever hold what the player actually filtered by.
export function normalizeCriteria(
  dto: SavedSearchCriteriaDto,
): SavedSearchCriteria {
  const out: SavedSearchCriteria = {};
  const search = dto.search?.trim();
  if (search) out.search = search;
  if (dto.kind) out.kind = dto.kind;
  if (dto.formats?.length) out.formats = dto.formats;
  if (dto.rarities?.length) out.rarities = dto.rarities;
  if (dto.types?.length) out.types = dto.types;
  if (dto.shinyOnly) out.shinyOnly = true;
  if (dto.legendaryOnly) out.legendaryOnly = true;
  if (dto.perfectOnly) out.perfectOnly = true;
  if (dto.priceMin !== undefined) out.priceMin = dto.priceMin;
  if (dto.priceMax !== undefined) out.priceMax = dto.priceMax;
  return out;
}

@Injectable()
export class WigglypopSavedSearchesService {
  constructor(
    private readonly logger: Logger,
    private readonly repository: WigglypopSavedSearchesRepository,
    private readonly notify: WigglypopNotifyService,
  ) {}

  private toEntity(row: WigglypopSavedSearch): WigglypopSavedSearchEntity {
    return {
      id: row.id,
      name: row.name,
      criteria: row.criteria as SavedSearchCriteria,
      alerts: row.alerts,
      createdAt: row.createdAt,
      lastNotifiedAt: row.lastNotifiedAt ?? null,
    };
  }

  async list(uuid: string): Promise<WigglypopSavedSearchListEntity> {
    const rows = await this.repository.listByOwner(uuid);
    return { items: rows.map((r) => this.toEntity(r)), total: rows.length };
  }

  async create(
    uuid: string,
    dto: CreateSavedSearchDto,
  ): Promise<WigglypopSavedSearchEntity> {
    if (
      (await this.repository.countByOwner(uuid)) >=
      WIGGLYPOP_CONFIG.SAVED_SEARCH_MAX
    ) {
      throw new ConflictError(
        ApiErrorCode.WP_SAVED_LIMIT,
        `At most ${WIGGLYPOP_CONFIG.SAVED_SEARCH_MAX} saved searches per player`,
      );
    }
    const row = await this.repository.create(
      uuid,
      dto.name,
      normalizeCriteria(dto.criteria),
      dto.alerts ?? false,
    );
    return this.toEntity(row);
  }

  /** null = no such search for this player (the controller answers 404). */
  async update(
    uuid: string,
    id: number,
    dto: UpdateSavedSearchDto,
  ): Promise<WigglypopSavedSearchEntity | null> {
    const row = await this.repository.update(id, uuid, {
      name: dto.name,
      alerts: dto.alerts,
    });
    return row ? this.toEntity(row) : null;
  }

  /** false = no such search for this player (the controller answers 404). */
  remove(uuid: string, id: number): Promise<boolean> {
    return this.repository.deleteOwned(id, uuid);
  }

  /**
   * «Nuevo anuncio para <name>»: called after a listing is created. Does nothing while the
   * WIGGLYPOP_SAVED_SEARCH_ALERTS switch is off. One candidate read, in-process matching, and
   * a conditional claim per hit so a search is notified at most once per throttle window.
   * Never throws: the create it follows must not fail because of an alert.
   */
  async notifyNewListing(listing: AlertListing): Promise<void> {
    if (env.WIGGLYPOP_SAVED_SEARCH_ALERTS !== true) return;
    try {
      const throttle = WIGGLYPOP_CONFIG.ALERT_THROTTLE_MIN;
      const candidates = await this.repository.listAlertCandidates(
        listing.sellerUuid,
        listing.kind,
        throttle,
      );
      for (const search of candidates) {
        if (!matches(search.criteria as SavedSearchCriteria, listing)) continue;
        if (!(await this.repository.claimAlert(search.id, throttle))) continue;
        await this.notify.savedSearchMatch(
          search.uuid,
          search.name,
          listing.id,
        );
      }
    } catch (error: any) {
      this.logger.error(
        `Saved-search alerts for listing ${listing.id} failed: ${error?.message}`,
      );
    }
  }
}
