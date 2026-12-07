import { Injectable } from '@nestjs/common';
import type { MediaHistoryEntry } from '@/_db/schema/SmartRotomMedia';
import { SourcesService } from './services/sources.service';
import { ServerSetService } from './services/server-set.service';
import { AccountsService } from './services/accounts.service';
import { LibraryService } from './services/library.service';
import { HistoryService } from './services/history.service';
import { SettingsService } from './services/settings.service';
import { RankingService } from './services/ranking.service';
import { CreateMediaSourceDto, MediaSourceDto } from './dto/media-source.dto';
import {
  ServerCreatorDto,
  ServerRailsDto,
  WallDto,
} from './dto/server-set.dto';
import { AccountsDto } from './dto/accounts.dto';
import {
  MediaFollowDto,
  PutFollowDto,
  SavedStateDto,
  SavedVideoDto,
  SavedVideosPageDto,
} from './dto/library.dto';
import {
  ClearHistoryResultDto,
  HistoryEntryResponseDto,
  HistoryPageDto,
  HistoryQueryDto,
  ImportHistoryDto,
  ImportHistoryResultDto,
  RecordHistoryDto,
  RecordHistoryResultDto,
} from './dto/history.dto';
import { MediaSettingsDto, UpdateMediaSettingsDto } from './dto/settings.dto';
import { WeeklyRankingDto } from './dto/ranking.dto';

/** Single entry point of the controllers; delegates only. */
type MediaProvider = MediaHistoryEntry['provider'];

@Injectable()
export class MediaFacadeService {
  constructor(
    private readonly sources: SourcesService,
    private readonly serverSet: ServerSetService,
    private readonly accounts: AccountsService,
    private readonly library: LibraryService,
    private readonly history: HistoryService,
    private readonly settings: SettingsService,
    private readonly ranking: RankingService,
  ) {}

  listSources(): Promise<MediaSourceDto[]> {
    return this.sources.list();
  }

  addSource(
    dto: CreateMediaSourceDto,
    adminUserId: number,
  ): Promise<MediaSourceDto> {
    return this.sources.add(dto, adminUserId);
  }

  removeSource(id: number): Promise<void> {
    return this.sources.remove(id);
  }

  serverRails(): Promise<ServerRailsDto> {
    return this.serverSet.serverRails();
  }

  wall(): Promise<WallDto> {
    return this.serverSet.wall();
  }

  serverCreators(): Promise<ServerCreatorDto[]> {
    return this.serverSet.creators();
  }

  myAccounts(userId: number): Promise<AccountsDto> {
    return this.accounts.accounts(userId);
  }

  setWallConsent(userId: number, enabled: boolean): Promise<AccountsDto> {
    return this.accounts.setWallConsent(userId, enabled);
  }

  // ── library (P3): every method takes the caller's uuid first ────────────

  listFollows(
    uuid: string,
    provider?: 'youtube' | 'twitch',
  ): Promise<MediaFollowDto[]> {
    return this.library.listFollows(uuid, provider);
  }

  follow(uuid: string, dto: PutFollowDto): Promise<MediaFollowDto> {
    return this.library.follow(uuid, dto);
  }

  unfollow(uuid: string, provider: string, channelId: string): Promise<void> {
    return this.library.unfollow(uuid, provider, channelId);
  }

  listSaved(
    uuid: string,
    kind: string,
    page?: number,
    limit?: number,
  ): Promise<SavedVideosPageDto> {
    return this.library.listSaved(uuid, kind, page, limit);
  }

  savedState(uuid: string, videoId: string): Promise<SavedStateDto> {
    return this.library.savedState(uuid, videoId);
  }

  save(uuid: string, kind: string, videoId: string): Promise<SavedVideoDto> {
    return this.library.save(uuid, kind, videoId);
  }

  unsave(uuid: string, kind: string, videoId: string): Promise<void> {
    return this.library.unsave(uuid, kind, videoId);
  }

  listHistory(uuid: string, query: HistoryQueryDto): Promise<HistoryPageDto> {
    return this.history.list(uuid, query);
  }

  historyItem(
    uuid: string,
    provider: string,
    itemKind: string,
    itemId: string,
  ): Promise<HistoryEntryResponseDto> {
    return this.history.getItem(uuid, provider, itemKind, itemId);
  }

  recordHistory(
    uuid: string,
    dto: RecordHistoryDto,
  ): Promise<RecordHistoryResultDto> {
    return this.history.record(uuid, dto);
  }

  removeHistoryItem(
    uuid: string,
    provider: string,
    itemKind: string,
    itemId: string,
  ): Promise<void> {
    return this.history.removeItem(uuid, provider, itemKind, itemId);
  }

  clearHistory(
    uuid: string,
    provider?: MediaProvider,
  ): Promise<ClearHistoryResultDto> {
    return this.history.clear(uuid, provider);
  }

  importHistory(
    uuid: string,
    dto: ImportHistoryDto,
  ): Promise<ImportHistoryResultDto> {
    return this.history.importDevice(uuid, dto);
  }

  mediaSettings(uuid: string): Promise<MediaSettingsDto> {
    return this.settings.get(uuid);
  }

  updateMediaSettings(
    uuid: string,
    dto: UpdateMediaSettingsDto,
  ): Promise<MediaSettingsDto> {
    return this.settings.update(uuid, dto);
  }

  weeklyRanking(): Promise<WeeklyRankingDto> {
    return this.ranking.week();
  }
}
