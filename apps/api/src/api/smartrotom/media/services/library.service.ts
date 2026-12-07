import { Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  ConflictError,
  ValidationError,
} from '@/common/errors/domain-error';
import {
  MEDIA_PROVIDERS,
  MEDIA_SAVED_KINDS,
  type MediaFollow,
  type MediaSavedVideo,
} from '@/_db/schema/SmartRotomMedia';
import { MediaLibraryRepository } from '../repositories/media-library.repository';
import { MEDIA_LIMITS } from '../media.constants';
import { isChannelId, isYoutubeVideoId } from '../_utils/media-ids';
import {
  MediaFollowDto,
  PutFollowDto,
  SavedStateDto,
  SavedVideoDto,
  SavedVideosPageDto,
} from '../dto/library.dto';

type Provider = MediaFollow['provider'];
type SavedKind = MediaSavedVideo['kind'];

/** Follows and saved videos of one player. The uuid always comes first. */
@Injectable()
export class LibraryService {
  constructor(private readonly library: MediaLibraryRepository) {}

  // ── follows ──────────────────────────────────────────────────────────────

  async listFollows(
    uuid: string,
    provider?: Provider,
  ): Promise<MediaFollowDto[]> {
    return (await this.library.listFollows(uuid, provider)).map(followDto);
  }

  async follow(uuid: string, dto: PutFollowDto): Promise<MediaFollowDto> {
    const provider = this.provider(dto.provider);
    this.channel(provider, dto.channelId);

    const existing = await this.library.findFollow(
      uuid,
      provider,
      dto.channelId,
    );
    if (
      !existing &&
      (await this.library.countFollows(uuid)) >= MEDIA_LIMITS.follows
    ) {
      throw new ConflictError(
        ApiErrorCode.MEDIA_FOLLOW_LIMIT,
        `Follow limit of ${MEDIA_LIMITS.follows} reached`,
      );
    }

    await this.library.upsertFollow(uuid, provider, dto.channelId);
    const row = await this.library.findFollow(uuid, provider, dto.channelId);
    return followDto(
      row ?? {
        id: 0,
        uuid,
        provider,
        channelId: dto.channelId,
        createdAt: new Date(),
      },
    );
  }

  async unfollow(
    uuid: string,
    provider: string,
    channelId: string,
  ): Promise<void> {
    const p = this.provider(provider);
    this.channel(p, channelId);
    await this.library.deleteFollow(uuid, p, channelId);
  }

  // ── saved videos ─────────────────────────────────────────────────────────

  async listSaved(
    uuid: string,
    kind: string,
    page = 1,
    limit = 20,
  ): Promise<SavedVideosPageDto> {
    const k = this.kind(kind);
    const rows = await this.library.listSaved(
      uuid,
      k,
      (page - 1) * limit,
      limit,
    );
    return {
      items: rows.slice(0, limit).map(savedDto),
      page,
      limit,
      hasMore: rows.length > limit,
    };
  }

  async savedState(uuid: string, videoId: string): Promise<SavedStateDto> {
    this.video(videoId);
    const kinds = await this.library.savedKinds(uuid, videoId);
    return { later: kinds.includes('later'), liked: kinds.includes('liked') };
  }

  async save(
    uuid: string,
    kind: string,
    videoId: string,
  ): Promise<SavedVideoDto> {
    const k = this.kind(kind);
    this.video(videoId);

    const existing = await this.library.findSaved(uuid, k, videoId);
    if (
      !existing &&
      (await this.library.countSaved(uuid, k)) >= MEDIA_LIMITS.saved
    ) {
      throw new ConflictError(
        ApiErrorCode.MEDIA_SAVED_LIMIT,
        `Saved limit of ${MEDIA_LIMITS.saved} reached for ${k}`,
      );
    }
    await this.library.upsertSaved(uuid, k, videoId);
    const row = existing ?? (await this.library.findSaved(uuid, k, videoId));
    return savedDto(
      row ?? { id: 0, uuid, kind: k, videoId, createdAt: new Date() },
    );
  }

  async unsave(uuid: string, kind: string, videoId: string): Promise<void> {
    const k = this.kind(kind);
    this.video(videoId);
    await this.library.deleteSaved(uuid, k, videoId);
  }

  // ── validation ───────────────────────────────────────────────────────────

  private provider(value: string): Provider {
    if (!(MEDIA_PROVIDERS as readonly string[]).includes(value)) {
      throw this.invalid(`Unknown provider ${value}`);
    }
    return value as Provider;
  }

  private kind(value: string): SavedKind {
    if (!(MEDIA_SAVED_KINDS as readonly string[]).includes(value)) {
      throw this.invalid(`Unknown list ${value}`);
    }
    return value as SavedKind;
  }

  private channel(provider: Provider, id: string): void {
    if (!isChannelId(provider, id)) {
      throw this.invalid(`Not a ${provider} channel id`);
    }
  }

  private video(id: string): void {
    if (!isYoutubeVideoId(id)) throw this.invalid('Not a YouTube video id');
  }

  private invalid(message: string): ValidationError {
    return new ValidationError(ApiErrorCode.MEDIA_ITEM_INVALID, message);
  }
}

const followDto = (row: MediaFollow): MediaFollowDto => ({
  provider: row.provider,
  channelId: row.channelId,
  createdAt: row.createdAt.toISOString(),
});

const savedDto = (row: MediaSavedVideo): SavedVideoDto => ({
  videoId: row.videoId,
  kind: row.kind,
  createdAt: row.createdAt.toISOString(),
});
