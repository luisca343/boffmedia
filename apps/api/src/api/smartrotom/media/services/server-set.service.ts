import { Injectable } from '@nestjs/common';
import { TwitchLinkService } from '@api/boffmedia/linked-accounts/twitch-link.service';
import { MediaSourcesRepository } from '../repositories/media-sources.repository';
import {
  HelixClient,
  type HelixSegment,
  type HelixUser,
} from '../clients/helix.client';
import { YouTubeClient } from '../clients/youtube.client';
import {
  MediaUpstreamError,
  mapUpstreamError,
} from '../clients/media-upstream.error';
import {
  MEDIA_CACHE_MAX_KEYS,
  MEDIA_LIMITS,
  MEDIA_TTL_MS,
} from '../media.constants';
import { TtlCache } from '../_utils/ttl-cache';
import {
  ScheduledStreamDto,
  ServerCreatorDto,
  ServerRailsDto,
  ServerVideoDto,
  WallDto,
  WallStreamDto,
} from '../dto/server-set.dto';

const newCache = <T>() =>
  new TtlCache<T>(MEDIA_CACHE_MAX_KEYS, MEDIA_TTL_MS.staleOnError);

const THUMB_SIZE = { width: '440', height: '248' };

/**
 * The server set: wall-consenting linked accounts plus curated sources. Owns
 * the upstream caches (60 s wall, 10 min rails and creators, 1 h Twitch users,
 * 15 min schedules), each stale-on-error. Upstream failures surface as coded
 * 503s, never as an empty result pretending to be data.
 */
@Injectable()
export class ServerSetService {
  private readonly creatorsCache = newCache<ServerCreatorDto[]>();
  private readonly wallCache = newCache<WallDto>();
  private readonly railsCache = newCache<ServerRailsDto>();
  private readonly usersCache = newCache<HelixUser | null>();
  private readonly scheduleCache = newCache<HelixSegment | null>();

  constructor(
    private readonly links: TwitchLinkService,
    private readonly sources: MediaSourcesRepository,
    private readonly helix: HelixClient,
    private readonly youtube: YouTubeClient,
  ) {}

  /** Drop the derived caches (consent changed, source added or removed). */
  invalidate(): void {
    this.creatorsCache.clear();
    this.wallCache.clear();
    this.railsCache.clear();
  }

  async creators(): Promise<ServerCreatorDto[]> {
    try {
      return await this.creatorsRaw();
    } catch (error) {
      throw mapUpstreamError(error);
    }
  }

  async wall(): Promise<WallDto> {
    try {
      return await this.wallCache.getOrLoad('wall', MEDIA_TTL_MS.wall, () =>
        this.loadWall(),
      );
    } catch (error) {
      throw mapUpstreamError(error);
    }
  }

  async serverRails(): Promise<ServerRailsDto> {
    try {
      return await this.railsCache.getOrLoad('rails', MEDIA_TTL_MS.rails, () =>
        this.loadRails(),
      );
    } catch (error) {
      throw mapUpstreamError(error);
    }
  }

  private creatorsRaw(): Promise<ServerCreatorDto[]> {
    return this.creatorsCache.getOrLoad('creators', MEDIA_TTL_MS.creators, () =>
      this.loadCreators(),
    );
  }

  private async loadCreators(): Promise<ServerCreatorDto[]> {
    if (!this.helix.isConfigured()) {
      throw new MediaUpstreamError('twitch', null, true);
    }
    const [linked, curated] = await Promise.all([
      this.links.listWallCreators(),
      this.sources.listByProvider('twitch'),
    ]);

    // Linked wins over curated for the same Twitch id.
    const byId = new Map<
      string,
      {
        source: 'linked' | 'curated';
        login: string;
        player: ServerCreatorDto['player'];
      }
    >();
    for (const row of linked) {
      byId.set(row.twitchId, {
        source: 'linked',
        login: row.login,
        player:
          row.uuid && row.playerName
            ? { uuid: row.uuid, name: row.playerName }
            : null,
      });
    }
    for (const row of curated) {
      if (row.sourceType !== 'channel' || byId.has(row.externalId)) continue;
      byId.set(row.externalId, {
        source: 'curated',
        login: '',
        player: null,
      });
    }
    if (byId.size === 0) return [];

    const users = await this.twitchUsers([...byId.keys()]);
    const out: ServerCreatorDto[] = [];
    for (const [twitchUserId, entry] of byId) {
      const user = users.get(twitchUserId);
      // A curated id Twitch no longer knows is dropped; a linked one keeps the
      // login it was linked with.
      if (!user && entry.source === 'curated') continue;
      const login = user?.login ?? entry.login;
      out.push({
        twitchUserId,
        login,
        displayName: user?.displayName ?? login,
        profileImageUrl: user?.profileImageUrl ?? '',
        source: entry.source,
        player: entry.player,
      });
    }
    return out;
  }

  private async twitchUsers(ids: string[]): Promise<Map<string, HelixUser>> {
    const found = new Map<string, HelixUser>();
    const missing: string[] = [];
    for (const id of ids) {
      const hit = this.usersCache.peek(id, MEDIA_TTL_MS.twitchUsers);
      if (hit === undefined) missing.push(id);
      else if (hit) found.set(id, hit);
    }
    if (missing.length) {
      try {
        const fetched = await this.helix.usersByIds(missing);
        const seen = new Set<string>();
        for (const user of fetched) {
          seen.add(user.id);
          found.set(user.id, user);
          this.usersCache.set(user.id, user);
        }
        for (const id of missing) {
          if (!seen.has(id)) this.usersCache.set(id, null);
        }
      } catch (error) {
        // Serve expired display data rather than fail the whole set.
        let recovered = true;
        for (const id of missing) {
          const old = this.usersCache.peek(id, Number.MAX_SAFE_INTEGER);
          if (old) found.set(id, old);
          else recovered = false;
        }
        if (!recovered) throw error;
      }
    }
    return found;
  }

  private async loadWall(): Promise<WallDto> {
    const creators = await this.creatorsRaw();
    const fetchedAt = new Date().toISOString();
    if (creators.length === 0) return { live: [], next: null, fetchedAt };

    const byId = new Map(creators.map((c) => [c.twitchUserId, c]));
    const streams = await this.helix.streamsByUserIds([...byId.keys()]);
    const live: WallStreamDto[] = [];
    for (const stream of streams) {
      const creator = byId.get(stream.userId);
      if (!creator) continue;
      live.push({
        ...creator,
        title: stream.title,
        gameId: stream.gameId,
        gameName: stream.gameName,
        viewerCount: stream.viewerCount,
        startedAt: stream.startedAt,
        thumbnailUrl: stream.thumbnailUrl
          .replace('{width}', THUMB_SIZE.width)
          .replace('{height}', THUMB_SIZE.height),
        language: stream.language,
      });
    }
    live.sort((a, b) => b.viewerCount - a.viewerCount);

    const liveIds = new Set(live.map((s) => s.twitchUserId));
    const offline = creators
      .filter((c) => !liveIds.has(c.twitchUserId))
      .slice(0, MEDIA_LIMITS.scheduleLookups);
    const segments = await Promise.all(
      offline.map(async (creator) => ({
        creator,
        segment: await this.scheduleOf(creator.twitchUserId),
      })),
    );
    let next: ScheduledStreamDto | null = null;
    for (const { creator, segment } of segments) {
      if (!segment) continue;
      if (next && Date.parse(segment.startTime) >= Date.parse(next.startTime)) {
        continue;
      }
      next = {
        twitchUserId: creator.twitchUserId,
        login: creator.login,
        displayName: creator.displayName,
        title: segment.title,
        categoryName: segment.categoryName,
        startTime: segment.startTime,
      };
    }
    return { live, next, fetchedAt };
  }

  /** A schedule that cannot be read is "none": it never fails the wall. */
  private async scheduleOf(twitchUserId: string): Promise<HelixSegment | null> {
    try {
      return await this.scheduleCache.getOrLoad(
        twitchUserId,
        MEDIA_TTL_MS.schedule,
        () => this.helix.nextSegment(twitchUserId),
      );
    } catch {
      return null;
    }
  }

  private async loadRails(): Promise<ServerRailsDto> {
    if (!this.youtube.isConfigured()) {
      throw new MediaUpstreamError('youtube', null, true);
    }
    const sources = (await this.sources.listByProvider('youtube')).filter(
      (s) => s.feedPlaylistId,
    );
    const fetchedAt = new Date().toISOString();
    if (sources.length === 0) {
      return {
        featured: null,
        replays: [],
        guides: [],
        creators: [],
        fetchedAt,
      };
    }

    const settled = await Promise.allSettled(
      sources.map((s) =>
        this.youtube.playlistItems(s.feedPlaylistId!, MEDIA_LIMITS.railSize),
      ),
    );
    const kindOf = new Map<string, ServerVideoDto['kind']>();
    let failure: unknown = null;
    settled.forEach((result, i) => {
      if (result.status === 'rejected') {
        failure ??= result.reason;
        return;
      }
      for (const item of result.value) {
        if (!kindOf.has(item.videoId))
          kindOf.set(item.videoId, sources[i].kind);
      }
    });
    // Partial failures still serve what loaded; all failing is an upstream error.
    if (failure && kindOf.size === 0) throw failure;

    const details = kindOf.size
      ? await this.youtube.videos([...kindOf.keys()])
      : [];
    const videos: ServerVideoDto[] = details
      // Duration 0 is a live stream or an unreleased premiere, not a rail video.
      .filter((v) => v.durationSec > 0)
      .map((v) => ({
        videoId: v.id,
        title: v.title,
        channelId: v.channelId,
        channelTitle: v.channelTitle,
        thumbnailUrl: v.thumbnailUrl,
        publishedAt: v.publishedAt,
        durationSec: v.durationSec,
        kind: kindOf.get(v.id) ?? 'creator',
      }))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    const rail = (kind: ServerVideoDto['kind']) =>
      videos.filter((v) => v.kind === kind).slice(0, MEDIA_LIMITS.railSize);
    const replays = rail('replays');
    return {
      featured: replays[0] ?? null,
      replays,
      guides: rail('guides'),
      creators: rail('creator'),
      fetchedAt,
    };
  }
}
