import { Injectable } from '@nestjs/common';
import { env } from '@/config/env';
import { allowedOrigins } from '@/config/cors-origins';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { NotFoundError, ValidationError } from '@/common/errors/domain-error';
import {
  TwitchLinksRepository,
  type TwitchLinkSummary,
  type WallCreatorRow,
} from './repositories/twitch-links.repository';
import { TwitchOAuthClient } from './twitch-oauth.client';

/** Path of the Next callback; the only redirect_uri we ever accept. */
export const TWITCH_LINK_CALLBACK_PATH = '/api/twitch/link/callback';

/** Account-level view returned to callers. Carries no token. */
export interface TwitchLinkAccount {
  login: string;
  wallConsent: boolean;
}

/** Result of a code exchange, handed from exchangeForLink to saveLink. */
export class PendingTwitchLink {
  constructor(
    readonly twitchId: string,
    readonly login: string,
  ) {}
}

/**
 * Twitch link detail: identity and wall consent. No Twitch token is stored; the
 * redirect allow-list is the sensitive part.
 */
@Injectable()
export class TwitchLinkService {
  constructor(
    private readonly links: TwitchLinksRepository,
    private readonly oauth: TwitchOAuthClient,
  ) {}

  /** redirect_uri must be exactly <allowed origin> + the callback path. */
  assertRedirectAllowed(redirectUri: string): void {
    let url: URL;
    try {
      url = new URL(redirectUri);
    } catch {
      throw this.redirectInvalid();
    }
    const origins = allowedOrigins(env.NODE_ENV === 'production');
    if (
      !origins.includes(url.origin) ||
      url.pathname !== TWITCH_LINK_CALLBACK_PATH ||
      url.search !== '' ||
      url.hash !== '' ||
      url.username !== '' ||
      url.password !== ''
    ) {
      throw this.redirectInvalid();
    }
  }

  /** Exchange the code and read the Twitch identity. Stores nothing. */
  async exchangeForLink(
    code: string,
    redirectUri: string,
  ): Promise<PendingTwitchLink> {
    this.assertRedirectAllowed(redirectUri);
    if (!this.oauth.isConfigured()) {
      throw new ValidationError(
        ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED,
        'Twitch credentials are not configured',
      );
    }
    try {
      const tokens = await this.oauth.exchangeCode(code, redirectUri);
      const identity = await this.oauth.validate(tokens.accessToken);
      return new PendingTwitchLink(identity.userId, identity.login);
    } catch {
      // The client already logged endpoint + status; nothing else is kept.
      throw new ValidationError(
        ApiErrorCode.MEDIA_TWITCH_OAUTH_FAILED,
        'Twitch rejected the authorization',
      );
    }
  }

  /** Create or replace the link row after the identity was attached. */
  async saveLink(
    userId: number,
    pending: PendingTwitchLink,
    wallConsent: boolean,
  ): Promise<TwitchLinkAccount> {
    await this.links.upsertLink({ userId, login: pending.login, wallConsent });
    return { login: pending.login, wallConsent };
  }

  /**
   * Switch the wall consent. Links made before P2 have no row: `legacy` carries
   * the account's twitch id and a login lookup so the row can be created (OFF
   * until the call, so the caller's choice is the first explicit one).
   */
  async setWallConsent(
    userId: number,
    wallConsent: boolean,
    legacy?: {
      twitchId: string;
      resolveLogin: (twitchId: string) => Promise<string | null>;
    },
  ): Promise<TwitchLinkAccount> {
    if (await this.links.setWallConsent(userId, wallConsent)) {
      const row = await this.links.findSummary(userId);
      if (row) return { login: row.login, wallConsent: row.wallConsent };
    }
    if (!legacy) {
      throw new NotFoundError(
        ApiErrorCode.MEDIA_TWITCH_NOT_LINKED,
        'No Twitch link for this account',
      );
    }
    const login = await legacy.resolveLogin(legacy.twitchId);
    if (!login) {
      throw new NotFoundError(
        ApiErrorCode.MEDIA_TWITCH_NOT_LINKED,
        'Twitch login could not be resolved',
      );
    }
    await this.links.upsertLink({ userId, login, wallConsent });
    return { login, wallConsent };
  }

  async summary(userId: number): Promise<TwitchLinkAccount | null> {
    const row: TwitchLinkSummary | undefined =
      await this.links.findSummary(userId);
    return row ? { login: row.login, wallConsent: row.wallConsent } : null;
  }

  listWallCreators(): Promise<WallCreatorRow[]> {
    return this.links.listWallCreators();
  }

  /** Unlink: row (login + consent) and boffmedia_users.twitch_id go together. */
  async unlink(userId: number): Promise<void> {
    await this.links.unlinkTx(userId);
  }

  /** GDPR soft-delete already cleared twitch_id; remove the leftover row. */
  async deleteForUser(userId: number): Promise<void> {
    await this.links.deleteByUser(userId);
  }

  private redirectInvalid(): ValidationError {
    return new ValidationError(
      ApiErrorCode.MEDIA_TWITCH_REDIRECT_INVALID,
      'redirectUri is not an allowed callback',
    );
  }
}
