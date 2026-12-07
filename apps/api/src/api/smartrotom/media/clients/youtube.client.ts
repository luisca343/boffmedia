import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { env } from '@/config/env';
import { MEDIA_LIMITS } from '../media.constants';
import { MediaUpstreamError } from './media-upstream.error';

const API = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 8_000;

export interface YoutubeChannel {
  id: string;
  title: string;
  /** The channel's uploads playlist. */
  uploadsPlaylistId: string | null;
}

export interface YoutubePlaylist {
  id: string;
  title: string;
}

export interface YoutubePlaylistEntry {
  videoId: string;
  publishedAt: string;
}

export interface YoutubeVideo {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  thumbnailUrl: string;
  publishedAt: string;
  durationSec: number;
}

interface Thumbs {
  [size: string]: { url?: string } | undefined;
}

/** ISO 8601 duration (PT1H2M3S) to seconds; live or upcoming P0D gives 0. */
export function parseIsoDuration(value: string | undefined): number {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(
    value ?? '',
  );
  if (!m) return 0;
  const [d, h, min, s] = m.slice(1).map((x) => Number(x ?? 0));
  return d * 86_400 + h * 3_600 + min * 60 + s;
}

function pickThumb(thumbs: Thumbs | undefined): string {
  return thumbs?.medium?.url ?? thumbs?.high?.url ?? thumbs?.default?.url ?? '';
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

/**
 * YouTube Data API v3 with the API-side key. The key rides in the query string,
 * so errors are reduced to MediaUpstreamError('youtube', status): no URL, no key.
 */
@Injectable()
export class YouTubeClient {
  private readonly logger = new Logger(YouTubeClient.name);

  constructor(private readonly http: HttpService) {}

  isConfigured(): boolean {
    return Boolean(env.YOUTUBE_API_KEY);
  }

  async channels(ids: string[]): Promise<YoutubeChannel[]> {
    const out: YoutubeChannel[] = [];
    for (const part of chunk(ids, MEDIA_LIMITS.youtubeBatch)) {
      const res = await this.list<{
        id: string;
        snippet?: { title?: string };
        contentDetails?: { relatedPlaylists?: { uploads?: string } };
      }>('channels', {
        part: 'snippet,contentDetails',
        id: part.join(','),
        maxResults: String(part.length),
      });
      for (const c of res) {
        out.push({
          id: c.id,
          title: c.snippet?.title ?? '',
          uploadsPlaylistId:
            c.contentDetails?.relatedPlaylists?.uploads ?? null,
        });
      }
    }
    return out;
  }

  async playlists(ids: string[]): Promise<YoutubePlaylist[]> {
    const out: YoutubePlaylist[] = [];
    for (const part of chunk(ids, MEDIA_LIMITS.youtubeBatch)) {
      const res = await this.list<{ id: string; snippet?: { title?: string } }>(
        'playlists',
        {
          part: 'snippet',
          id: part.join(','),
          maxResults: String(part.length),
        },
      );
      for (const p of res)
        out.push({ id: p.id, title: p.snippet?.title ?? '' });
    }
    return out;
  }

  /** Newest entries of a playlist (one quota unit). */
  async playlistItems(
    playlistId: string,
    max: number,
  ): Promise<YoutubePlaylistEntry[]> {
    const res = await this.list<{
      contentDetails?: { videoId?: string; videoPublishedAt?: string };
      snippet?: { publishedAt?: string };
    }>('playlistItems', {
      part: 'contentDetails,snippet',
      playlistId,
      maxResults: String(Math.min(max, MEDIA_LIMITS.youtubeBatch)),
    });
    const out: YoutubePlaylistEntry[] = [];
    for (const item of res) {
      const videoId = item.contentDetails?.videoId;
      if (!videoId) continue;
      out.push({
        videoId,
        publishedAt:
          item.contentDetails?.videoPublishedAt ??
          item.snippet?.publishedAt ??
          '',
      });
    }
    return out;
  }

  /** Details and durations; private or deleted videos are simply absent. */
  async videos(ids: string[]): Promise<YoutubeVideo[]> {
    const out: YoutubeVideo[] = [];
    for (const part of chunk(ids, MEDIA_LIMITS.youtubeBatch)) {
      const res = await this.list<{
        id: string;
        snippet?: {
          title?: string;
          channelId?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: Thumbs;
        };
        contentDetails?: { duration?: string };
      }>('videos', {
        part: 'snippet,contentDetails',
        id: part.join(','),
        maxResults: String(part.length),
      });
      for (const v of res) {
        out.push({
          id: v.id,
          title: v.snippet?.title ?? '',
          channelId: v.snippet?.channelId ?? '',
          channelTitle: v.snippet?.channelTitle ?? '',
          thumbnailUrl: pickThumb(v.snippet?.thumbnails),
          publishedAt: v.snippet?.publishedAt ?? '',
          durationSec: parseIsoDuration(v.contentDetails?.duration),
        });
      }
    }
    return out;
  }

  private async list<T>(
    resource: string,
    params: Record<string, string>,
  ): Promise<T[]> {
    const key = env.YOUTUBE_API_KEY;
    if (!key) throw new MediaUpstreamError('youtube', null, true);
    try {
      const res = await firstValueFrom(
        this.http.get<{ items?: T[] }>(`${API}/${resource}`, {
          params: { ...params, key },
          timeout: TIMEOUT_MS,
        }),
      );
      return res.data?.items ?? [];
    } catch (error) {
      const status =
        (error as { response?: { status?: number } })?.response?.status ?? null;
      this.logger.warn(`YouTube ${resource} failed status=${status}`);
      throw new MediaUpstreamError('youtube', status);
    }
  }
}
