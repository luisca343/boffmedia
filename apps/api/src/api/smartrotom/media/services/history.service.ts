import { Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ValidationError } from '@/common/errors/domain-error';
import {
  MEDIA_ITEM_KINDS,
  MEDIA_PROVIDERS,
  type MediaHistoryEntry,
} from '@/_db/schema/SmartRotomMedia';
import {
  MediaHistoryRepository,
  type HistoryWrite,
} from '../repositories/media-history.repository';
import { MediaSettingsRepository } from '../repositories/media-settings.repository';
import {
  MEDIA_IMPORT_MAX_AGE_DAYS,
  MEDIA_LIMITS,
  MEDIA_RESUME_PERCENT,
} from '../media.constants';
import { isHistoryItem } from '../_utils/media-ids';
import {
  ClearHistoryResultDto,
  HistoryEntryDto,
  HistoryEntryResponseDto,
  HistoryPageDto,
  HistoryQueryDto,
  ImportHistoryDto,
  ImportHistoryItemDto,
  ImportHistoryResultDto,
  RecordHistoryDto,
  RecordHistoryResultDto,
} from '../dto/history.dto';

type Provider = MediaHistoryEntry['provider'];
type ItemKind = MediaHistoryEntry['itemKind'];

const DAY_MS = 86_400_000;

/** Watch history of one player. The uuid always comes first. */
@Injectable()
export class HistoryService {
  constructor(
    private readonly history: MediaHistoryRepository,
    private readonly settings: MediaSettingsRepository,
  ) {}

  async list(uuid: string, query: HistoryQueryDto): Promise<HistoryPageDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [rows, paused] = await Promise.all([
      this.history.list(
        uuid,
        {
          provider: query.provider,
          resumable:
            query.resumable === 'true'
              ? {
                  minPercent: MEDIA_RESUME_PERCENT.min,
                  maxPercent: MEDIA_RESUME_PERCENT.max,
                }
              : undefined,
        },
        (page - 1) * limit,
        limit,
      ),
      this.isPaused(uuid),
    ]);
    return {
      items: rows.slice(0, limit).map(entryDto),
      page,
      limit,
      hasMore: rows.length > limit,
      paused,
    };
  }

  async getItem(
    uuid: string,
    provider: string,
    itemKind: string,
    itemId: string,
  ): Promise<HistoryEntryResponseDto> {
    const item = this.item(provider, itemKind, itemId);
    const row = await this.history.find(
      uuid,
      item.provider,
      item.itemKind,
      item.itemId,
    );
    return { entry: row ? entryDto(row) : null };
  }

  /** While paused nothing is written and the answer says so (B-43). */
  async record(
    uuid: string,
    dto: RecordHistoryDto,
  ): Promise<RecordHistoryResultDto> {
    const item = this.item(dto.provider, dto.itemKind, dto.itemId);
    if (await this.isPaused(uuid)) return { recorded: false, paused: true };

    await this.history.upsertRecord(uuid, {
      ...item,
      ...progress(item, dto.positionSec, dto.durationSec),
    });
    await this.history.trimOldest(uuid, MEDIA_LIMITS.history);
    return { recorded: true, paused: false };
  }

  async removeItem(
    uuid: string,
    provider: string,
    itemKind: string,
    itemId: string,
  ): Promise<void> {
    const item = this.item(provider, itemKind, itemId);
    await this.history.deleteOne(
      uuid,
      item.provider,
      item.itemKind,
      item.itemId,
    );
  }

  /** One app's history (provider) or the whole account's when omitted. */
  async clear(
    uuid: string,
    provider?: Provider,
  ): Promise<ClearHistoryResultDto> {
    return { deleted: await this.history.deleteAll(uuid, provider) };
  }

  /**
   * One-time move of a device history (B-44). Idempotent: an existing row never
   * loses its updated_at. Malformed items are skipped; a batch with only
   * malformed items is refused.
   */
  async importDevice(
    uuid: string,
    dto: ImportHistoryDto,
    now: Date = new Date(),
  ): Promise<ImportHistoryResultDto> {
    if (await this.isPaused(uuid)) {
      return { imported: 0, skipped: 0, paused: true };
    }

    const valid: ImportHistoryItemDto[] = [];
    for (const it of dto.items) {
      if (isHistoryItem(it.provider, it.itemKind, it.itemId)) valid.push(it);
    }
    if (dto.items.length > 0 && valid.length === 0) {
      throw new ValidationError(
        ApiErrorCode.MEDIA_ITEM_INVALID,
        'No item has a valid id',
      );
    }

    const oldest = now.getTime() - MEDIA_IMPORT_MAX_AGE_DAYS * DAY_MS;
    for (const it of valid) {
      const at = Math.min(
        now.getTime(),
        Math.max(oldest, new Date(it.watchedAt).getTime()),
      );
      await this.history.upsertImport(uuid, {
        provider: it.provider,
        itemKind: it.itemKind,
        itemId: it.itemId,
        ...progress(it, it.positionSec, it.durationSec),
        watchedAt: new Date(at),
      });
    }
    await this.history.trimOldest(uuid, MEDIA_LIMITS.history);
    return {
      imported: valid.length,
      skipped: dto.items.length - valid.length,
      paused: false,
    };
  }

  private async isPaused(uuid: string): Promise<boolean> {
    return (await this.settings.get(uuid))?.historyPaused ?? false;
  }

  private item(provider: string, itemKind: string, itemId: string) {
    if (
      !(MEDIA_PROVIDERS as readonly string[]).includes(provider) ||
      !(MEDIA_ITEM_KINDS as readonly string[]).includes(itemKind) ||
      !isHistoryItem(provider, itemKind, itemId)
    ) {
      throw new ValidationError(
        ApiErrorCode.MEDIA_ITEM_INVALID,
        'The item id does not fit its provider and kind',
      );
    }
    return {
      provider: provider as Provider,
      itemKind: itemKind as ItemKind,
      itemId,
    };
  }
}

/** Position is kept only for YouTube videos, in [0, duration] (A-10). */
function progress(
  item: { provider: string; itemKind: string },
  positionSec?: number,
  durationSec?: number,
): Pick<HistoryWrite, 'positionSec' | 'durationSec'> {
  if (item.provider !== 'youtube' || item.itemKind !== 'video') {
    return { positionSec: null, durationSec: null };
  }
  const duration = durationSec ?? null;
  let position = positionSec ?? null;
  if (position !== null) {
    position = Math.max(0, position);
    if (duration !== null) position = Math.min(position, duration);
  }
  return { positionSec: position, durationSec: duration };
}

const entryDto = (row: MediaHistoryEntry): HistoryEntryDto => ({
  provider: row.provider,
  itemKind: row.itemKind,
  itemId: row.itemId,
  positionSec: row.positionSec,
  durationSec: row.durationSec,
  watchedAt: row.updatedAt.toISOString(),
});
