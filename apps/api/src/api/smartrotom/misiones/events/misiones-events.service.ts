import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { QuestCacheService } from '../services/quest.cache.service';
import {
  IMisionesEventsRepository,
  MISIONES_EVENTS_REPOSITORY_TOKEN,
  MisionesEventRow,
} from './repositories/interfaces/misiones-events.repository.interface';
import {
  CreateMisionesEventDto,
  UpdateMisionesEventDto,
} from './dto/misiones-event.dto';
import { MisionesEventEntity } from './entities/misiones-event.entity';

@Injectable()
export class MisionesEventsService {
  constructor(
    @Inject(MISIONES_EVENTS_REPOSITORY_TOKEN)
    private readonly repository: IMisionesEventsRepository,
    private readonly questCache: QuestCacheService,
  ) {}

  async create(
    dto: CreateMisionesEventDto,
    createdByUuid: string,
  ): Promise<MisionesEventEntity> {
    const data = this.toWrite(dto);
    await this.assertSaveable(dto.questIds, data.opensAt, data.closesAt);
    const id = await this.repository.create(data, dto.questIds, createdByUuid);
    return this.getOrFail(id);
  }

  async update(
    id: number,
    dto: UpdateMisionesEventDto,
  ): Promise<MisionesEventEntity> {
    await this.getOrFail(id);
    const data = this.toWrite(dto);
    await this.assertSaveable(dto.questIds, data.opensAt, data.closesAt, id);
    const found = await this.repository.update(id, data, dto.questIds);
    if (!found) throw this.eventNotFound(id);
    return this.getOrFail(id);
  }

  async close(id: number): Promise<MisionesEventEntity> {
    const found = await this.repository.close(id);
    if (!found) throw this.eventNotFound(id);
    return this.getOrFail(id);
  }

  async listAll(): Promise<MisionesEventEntity[]> {
    return (await this.repository.findAll()).map(this.toEntity);
  }

  /** The window is checked here, at request time: no job flips anything (B-87). */
  async listOpen(now: Date = new Date()): Promise<MisionesEventEntity[]> {
    return (await this.repository.findOpen(now)).map(this.toEntity);
  }

  private async getOrFail(id: number): Promise<MisionesEventEntity> {
    const row = await this.repository.findById(id);
    if (!row) throw this.eventNotFound(id);
    return this.toEntity(row);
  }

  private eventNotFound(id: number): NotFoundError {
    return new NotFoundError(
      ApiErrorCode.MISIONES_EVENT_NOT_FOUND,
      `Event ${id} not found`,
    );
  }

  private toWrite(dto: CreateMisionesEventDto) {
    return {
      title: dto.title,
      description: dto.description ?? '',
      opensAt: new Date(dto.opensAt),
      closesAt: new Date(dto.closesAt),
    };
  }

  private async assertSaveable(
    questIds: number[],
    opensAt: Date,
    closesAt: Date,
    excludeEventId?: number,
  ): Promise<void> {
    const known = new Set(
      (await this.questCache.getQuestSystemData()).quests.map((q) => q.id),
    );
    const unknown = questIds.filter((q) => !known.has(q));
    if (unknown.length > 0) {
      // The message carries only the ids: the admin page reads them from it (see parseEventErrors).
      throw new ValidationError(
        ApiErrorCode.MISIONES_EVENT_QUESTS_UNKNOWN,
        `questIds: unknown quests ${unknown.join(', ')}`,
      );
    }

    const clashes = await this.repository.findOverlappingQuests(
      questIds,
      opensAt,
      closesAt,
      excludeEventId,
    );
    if (clashes.length > 0) {
      const ids = [...new Set(clashes.map((c) => c.questId))];
      throw new ConflictError(
        ApiErrorCode.MISIONES_EVENT_QUESTS_OVERLAP,
        `questIds: quests ${ids.join(', ')} already sit in another open event`,
      );
    }
  }

  private toEntity = (row: MisionesEventRow): MisionesEventEntity => ({
    id: row.id,
    title: row.title,
    description: row.description,
    opensAt: row.opensAt,
    closesAt: row.closesAt,
    closed: row.closed,
    questIds: row.questIds,
    createdAt: row.createdAt,
  });
}
