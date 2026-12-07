import axios, { AxiosInstance } from 'axios';
import { env } from '@/config/env';

/**
 * The one HTTP client for the game server's HTTP API (`WINGULL_API`, served today by the teras
 * mod's `TerasHttpServer`). Every call to that server goes through this instance.
 *
 * teras checks `Authorization: Bearer <httpToken>` on every route, reads included, as soon as its
 * `httpToken` config is non-empty (`TerasHttpServer.isAuthorized`). `WINGULL_API_TOKEN` must hold
 * the same value. When it is unset no header is sent, which is the old behaviour, so this can be
 * deployed before the token is set on either side. Set the API side first, then the mod's
 * `httpToken`: a token the mod requires but the API does not send 401s every call.
 *
 * Not the same secret as `TERAS_API_TOKEN`, which authenticates the opposite direction (the mod
 * calling this API, checked by `GameServerAuthGuard`).
 */
export function createWingullHttp(token: string | undefined): AxiosInstance {
  const trimmed = token?.trim();
  return axios.create(
    trimmed ? { headers: { Authorization: `Bearer ${trimmed}` } } : {},
  );
}

export const wingullHttp = createWingullHttp(env.WINGULL_API_TOKEN);
