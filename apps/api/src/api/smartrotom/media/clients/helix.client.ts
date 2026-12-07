import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { env } from '@/config/env';
import { MEDIA_LIMITS } from '../media.constants';
import { MediaUpstreamError } from './media-upstream.error';

const HELIX = 'https://api.twitch.tv/helix';
const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const TIMEOUT_MS = 8_000;

export interface HelixStream {
  /** Broadcast id: one per go-live, the key of the alert-once ledger. */
  id: string;
  userId: string;
  login: string;
  displayName: string;
  gameId: string;
  gameName: string;
  title: string;
  viewerCount: number;
  startedAt: string;
  language: string;
  /** Template with {width}x{height}. */
  thumbnailUrl: string;
}

export interface HelixUser {
  id: string;
  login: string;
  displayName: string;
  profileImageUrl: string;
}

export interface HelixSegment {
  startTime: string;
  title: string;
  categoryName: string | null;
}

interface HelixList<T> {
  data?: T[];
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

/**
 * Twitch Helix with an app access token (client_credentials). Batches of 100,
 * one token refresh on 401. Nothing here logs a token, a header or a URL: a
 * failure is a MediaUpstreamError('twitch', status).
 */
@Injectable()
export class HelixClient {
  private readonly logger = new Logger(HelixClient.name);
  private token: { value: string; expiresAt: number } | null = null;
  private tokenLoad: Promise<string> | null = null;

  constructor(private readonly http: HttpService) {}

  isConfigured(): boolean {
    return Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET);
  }

  /** Live streams among the given user ids (offline users are absent). */
  async streamsByUserIds(userIds: string[]): Promise<HelixStream[]> {
    const out: HelixStream[] = [];
    for (const ids of chunk(userIds, MEDIA_LIMITS.helixBatch)) {
      const query = new URLSearchParams({ first: String(ids.length) });
      ids.forEach((id) => query.append('user_id', id));
      const res = await this.get<
        HelixList<{
          id: string;
          user_id: string;
          user_login: string;
          user_name: string;
          game_id: string;
          game_name: string;
          title: string;
          viewer_count: number;
          started_at: string;
          language: string;
          thumbnail_url: string;
          type: string;
        }>
      >('streams', query);
      for (const s of res.data ?? []) {
        if (s.type && s.type !== 'live') continue;
        out.push({
          id: s.id,
          userId: s.user_id,
          login: s.user_login,
          displayName: s.user_name,
          gameId: s.game_id,
          gameName: s.game_name,
          title: s.title,
          viewerCount: s.viewer_count,
          startedAt: s.started_at,
          language: s.language,
          thumbnailUrl: s.thumbnail_url,
        });
      }
    }
    return out;
  }

  usersByIds(ids: string[]): Promise<HelixUser[]> {
    return this.users('id', ids);
  }

  usersByLogins(logins: string[]): Promise<HelixUser[]> {
    return this.users(
      'login',
      logins.map((l) => l.toLowerCase()),
    );
  }

  /**
   * Earliest upcoming, not cancelled segment of a broadcaster's schedule, or
   * null (no schedule: Helix answers 404). Verify against the live API.
   */
  async nextSegment(broadcasterId: string): Promise<HelixSegment | null> {
    try {
      const res = await this.get<{
        data?: {
          segments?: Array<{
            start_time: string;
            title: string;
            canceled_until: string | null;
            category: { name: string } | null;
          }> | null;
        };
      }>(
        'schedule',
        new URLSearchParams({ broadcaster_id: broadcasterId, first: '5' }),
      );
      const now = Date.now();
      const upcoming = (res.data?.segments ?? [])
        .filter((s) => !s.canceled_until && Date.parse(s.start_time) > now)
        .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
      const first = upcoming[0];
      return first
        ? {
            startTime: first.start_time,
            title: first.title,
            categoryName: first.category?.name ?? null,
          }
        : null;
    } catch (error) {
      if (error instanceof MediaUpstreamError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  private async users(
    key: 'id' | 'login',
    values: string[],
  ): Promise<HelixUser[]> {
    const out: HelixUser[] = [];
    for (const part of chunk(values, MEDIA_LIMITS.helixBatch)) {
      const query = new URLSearchParams();
      part.forEach((v) => query.append(key, v));
      const res = await this.get<
        HelixList<{
          id: string;
          login: string;
          display_name: string;
          profile_image_url: string;
        }>
      >('users', query);
      for (const u of res.data ?? []) {
        out.push({
          id: u.id,
          login: u.login,
          displayName: u.display_name,
          profileImageUrl: u.profile_image_url,
        });
      }
    }
    return out;
  }

  private async get<T>(path: string, query: URLSearchParams): Promise<T> {
    if (!this.isConfigured()) {
      throw new MediaUpstreamError('twitch', null, true);
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await this.appToken();
      try {
        const res = await firstValueFrom(
          this.http.get<T>(`${HELIX}/${path}?${query.toString()}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Client-Id': env.TWITCH_CLIENT_ID ?? '',
            },
            timeout: TIMEOUT_MS,
          }),
        );
        return res.data;
      } catch (error) {
        const status = this.statusOf(error);
        if (status === 401 && attempt === 0) {
          this.token = null;
          continue;
        }
        this.logger.warn(`Helix ${path} failed status=${status}`);
        throw new MediaUpstreamError('twitch', status);
      }
    }
    throw new MediaUpstreamError('twitch', 401);
  }

  private appToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expiresAt) {
      return Promise.resolve(this.token.value);
    }
    this.tokenLoad ??= this.fetchToken().finally(() => {
      this.tokenLoad = null;
    });
    return this.tokenLoad;
  }

  private async fetchToken(): Promise<string> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ access_token?: string; expires_in?: number }>(
          TOKEN_URL,
          new URLSearchParams({
            client_id: env.TWITCH_CLIENT_ID ?? '',
            client_secret: env.TWITCH_CLIENT_SECRET ?? '',
            grant_type: 'client_credentials',
          }).toString(),
          {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: TIMEOUT_MS,
          },
        ),
      );
      const value = res.data?.access_token;
      if (!value) throw new MediaUpstreamError('twitch', res.status);
      this.token = {
        value,
        expiresAt:
          Date.now() + Math.max(0, (res.data.expires_in ?? 0) - 60) * 1000,
      };
      return value;
    } catch (error) {
      const status =
        error instanceof MediaUpstreamError
          ? error.status
          : this.statusOf(error);
      this.logger.warn(`Helix app token request failed status=${status}`);
      throw new MediaUpstreamError('twitch', status);
    }
  }

  private statusOf(error: unknown): number | null {
    return (
      (error as { response?: { status?: number } })?.response?.status ?? null
    );
  }
}
