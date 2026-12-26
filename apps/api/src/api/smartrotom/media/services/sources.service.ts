import { Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import type { MediaSource } from '@/_db/schema/SmartRotomMedia';
import { MediaSourcesRepository } from '../repositories/media-sources.repository';
import { HelixClient } from '../clients/helix.client';
import { YouTubeClient } from '../clients/youtube.client';
import { mapUpstreamError } from '../clients/media-upstream.error';
import { MediaUnprocessableError } from '../media.errors';
import {
  isTwitchLogin,
  isTwitchUserId,
  isYoutubeChannelId,
  isYoutubePlaylistId,
} from '../_utils/media-ids';
import { CreateMediaSourceDto, MediaSourceDto } from '../dto/media-source.dto';
import { ServerSetService } from './server-set.service';

interface ResolvedSource {
  externalId: string;
  feedPlaylistId: string | null;
}

/** WINGULL2_ADMIN curation of the server set. Checks upstream before saving. */
@Injectable()
export class SourcesService {
  constructor(
    private readonly sources: MediaSourcesRepository,
    private readonly youtube: YouTubeClient,
    private readonly helix: HelixClient,
    private readonly serverSet: ServerSetService,
  ) {}

  async list(): Promise<MediaSourceDto[]> {
    return (await this.sources.list()).map(toDto);
  }

  async add(
    dto: CreateMediaSourceDto,
    adminUserId: number,
  ): Promise<MediaSourceDto> {
    this.assertShape(dto);
    let resolved: ResolvedSource;
    try {
      resolved =
        dto.provider === 'youtube'
          ? await this.resolveYoutube(dto)
          : await this.resolveTwitch(dto.externalId);
    } catch (error) {
      throw mapUpstreamError(error);
    }

    const existing = await this.sources.findByExternal(
      dto.provider,
      dto.sourceType,
      resolved.externalId,
    );
    if (existing) throw this.duplicate();

    let row: MediaSource;
    try {
      row = await this.sources.insert({
        provider: dto.provider,
        sourceType: dto.sourceType,
        externalId: resolved.externalId,
        kind: dto.kind,
        feedPlaylistId: resolved.feedPlaylistId,
        createdBy: adminUserId,
      });
    } catch (error) {
      if (isDuplicateEntry(error)) throw this.duplicate();
      throw error;
    }
    this.serverSet.invalidate();
    return toDto(row);
  }

  async remove(id: number): Promise<void> {
    if (!(await this.sources.deleteById(id))) {
      throw new NotFoundError(
        ApiErrorCode.MEDIA_SOURCE_NOT_FOUND,
        `Media source ${id} does not exist`,
      );
    }
    this.serverSet.invalidate();
  }

  private assertShape(dto: CreateMediaSourceDto): void {
    const id = dto.externalId.trim();
    const invalid = (why: string): ValidationError =>
      new ValidationError(ApiErrorCode.MEDIA_SOURCE_INVALID, why);

    if (dto.provider === 'twitch') {
      if (dto.sourceType !== 'channel' || dto.kind !== 'creator') {
        throw invalid('Twitch sources must be channels of kind creator');
      }
      if (!isTwitchUserId(id) && !isTwitchLogin(id)) {
        throw invalid('Not a Twitch login or user id');
      }
      return;
    }
    const ok =
      dto.sourceType === 'channel'
        ? isYoutubeChannelId(id)
        : isYoutubePlaylistId(id);
    if (!ok) throw invalid(`Not a YouTube ${dto.sourceType} id`);
  }

  private async resolveYoutube(
    dto: CreateMediaSourceDto,
  ): Promise<ResolvedSource> {
    const id = dto.externalId.trim();
    if (dto.sourceType === 'channel') {
      const [channel] = await this.youtube.channels([id]);
      if (!channel?.uploadsPlaylistId) throw this.notFoundUpstream();
      return {
        externalId: channel.id,
        feedPlaylistId: channel.uploadsPlaylistId,
      };
    }
    const [playlist] = await this.youtube.playlists([id]);
    if (!playlist) throw this.notFoundUpstream();
    return { externalId: playlist.id, feedPlaylistId: playlist.id };
  }

  /** A digits-only value may be an id or a login (logins can be numeric). */
  private async resolveTwitch(raw: string): Promise<ResolvedSource> {
    const value = raw.trim();
    let user = isTwitchUserId(value)
      ? (await this.helix.usersByIds([value]))[0]
      : undefined;
    if (!user && isTwitchLogin(value)) {
      user = (await this.helix.usersByLogins([value]))[0];
    }
    if (!user) throw this.notFoundUpstream();
    return { externalId: user.id, feedPlaylistId: null };
  }

  private notFoundUpstream(): MediaUnprocessableError {
    return new MediaUnprocessableError(
      ApiErrorCode.MEDIA_SOURCE_NOT_FOUND_UPSTREAM,
      'The upstream has no channel or playlist with that id',
    );
  }

  private duplicate(): ConflictError {
    return new ConflictError(
      ApiErrorCode.MEDIA_SOURCE_DUPLICATE,
      'That source is already in the server set',
    );
  }
}

function isDuplicateEntry(error: unknown): boolean {
  let current: unknown = error;
  for (
    let depth = 0;
    depth < 5 && current && typeof current === 'object';
    depth++
  ) {
    const e = current as { code?: string; errno?: number; cause?: unknown };
    if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) return true;
    current = e.cause;
  }
  return false;
}

function toDto(row: MediaSource): MediaSourceDto {
  return {
    id: row.id,
    provider: row.provider,
    sourceType: row.sourceType,
    externalId: row.externalId,
    kind: row.kind,
    feedPlaylistId: row.feedPlaylistId,
    createdAt: row.createdAt.toISOString(),
  };
}
