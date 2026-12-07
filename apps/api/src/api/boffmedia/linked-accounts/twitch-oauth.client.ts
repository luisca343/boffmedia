import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { env } from '@/config/env';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const VALIDATE_URL = 'https://id.twitch.tv/oauth2/validate';
const TIMEOUT_MS = 8_000;

/** Tokens as Twitch returns them. Internal to the API: never put one of these
 *  in a response DTO, a log line or an error message. */
export interface TwitchTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Seconds, as granted. */
  expiresIn: number | null;
  scopes: string[];
}

export interface TwitchTokenValidation {
  userId: string;
  login: string;
  scopes: string[];
  expiresIn: number;
}

/** Carries the endpoint and HTTP status only. */
export class TwitchOAuthError extends Error {
  constructor(
    readonly endpoint: 'token' | 'validate',
    readonly status: number | null,
  ) {
    super(`Twitch ${endpoint} request failed (status ${status ?? 'none'})`);
    this.name = 'TwitchOAuthError';
  }
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string[] | string;
}

/**
 * User-token calls to id.twitch.tv (code exchange, validate).
 * SENSITIVE: handles access/refresh tokens and the client secret. Log calls
 * here carry the endpoint and status only.
 */
@Injectable()
export class TwitchOAuthClient {
  private readonly logger = new Logger(TwitchOAuthClient.name);

  constructor(private readonly http: HttpService) {}

  isConfigured(): boolean {
    return Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET);
  }

  exchangeCode(code: string, redirectUri: string): Promise<TwitchTokens> {
    return this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    });
  }

  async validate(accessToken: string): Promise<TwitchTokenValidation> {
    try {
      const res = await firstValueFrom(
        this.http.get<{
          user_id?: string;
          login?: string;
          scopes?: string[] | null;
          expires_in?: number;
        }>(VALIDATE_URL, {
          headers: { Authorization: `OAuth ${accessToken}` },
          timeout: TIMEOUT_MS,
        }),
      );
      const { user_id, login } = res.data ?? {};
      if (!user_id || !login)
        throw new TwitchOAuthError('validate', res.status);
      return {
        userId: user_id,
        login,
        scopes: res.data.scopes ?? [],
        expiresIn: res.data.expires_in ?? 0,
      };
    } catch (error) {
      throw this.fail('validate', error);
    }
  }

  private async tokenRequest(
    fields: Record<string, string>,
  ): Promise<TwitchTokens> {
    try {
      const res = await firstValueFrom(
        this.http.post<TokenResponse>(
          TOKEN_URL,
          new URLSearchParams({
            client_id: env.TWITCH_CLIENT_ID ?? '',
            client_secret: env.TWITCH_CLIENT_SECRET ?? '',
            ...fields,
          }).toString(),
          {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: TIMEOUT_MS,
          },
        ),
      );
      const data = res.data ?? {};
      if (!data.access_token) throw new TwitchOAuthError('token', res.status);
      const scope = data.scope;
      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
        expiresIn: data.expires_in ?? null,
        scopes: Array.isArray(scope) ? scope : scope ? scope.split(' ') : [],
      };
    } catch (error) {
      throw this.fail('token', error);
    }
  }

  /** Normalise anything thrown into a TwitchOAuthError and log status only. */
  private fail(
    endpoint: TwitchOAuthError['endpoint'],
    error: unknown,
  ): TwitchOAuthError {
    const status =
      error instanceof TwitchOAuthError
        ? error.status
        : ((error as { response?: { status?: number } })?.response?.status ??
          null);
    this.logger.warn(`Twitch ${endpoint} request failed status=${status}`);
    return error instanceof TwitchOAuthError
      ? error
      : new TwitchOAuthError(endpoint, status);
  }
}
