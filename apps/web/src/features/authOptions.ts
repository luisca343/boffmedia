import { NextAuthOptions } from "next-auth";
import { ApiErrorCode } from "@boffmedia/shared/error-codes";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider, { GoogleProfile } from "next-auth/providers/google";
import DiscordProvider, { DiscordProfile } from "next-auth/providers/discord";
import TwitchProvider, { TwitchProfile } from "next-auth/providers/twitch";
import { env } from "@/config/env";
import { boffPOST } from '@/services/boffAPI';
import { BoffUser } from "@/types";
import { currentRoles, type UserRole } from "@boffmedia/shared/roles";
import { AuthError, AUTH_ERROR_CODES, handleAuthError } from '@/utils/auth-errors';
import { CookiesOptions } from "next-auth";
import type { AuthLoginResponseEntity, AuthRefreshResponseEntity } from "@boffmedia/shared";
import {
  PENDING_TWO_FACTOR_USER_ID,
  type LoginOrChallenge,
  type TwoFactorSessionUpdate,
} from "@/features/twoFactorSession";

// Discord OAuth only activates when both credentials are configured — keeps the
// provider (and the /entrar button) inert until the app secrets are set.
export const discordEnabled = Boolean(
  env.DISCORD_ID && env.DISCORD_SECRET,
);

// Twitch OAuth only activates when both credentials are configured — keeps the
// provider (and the /entrar button) inert until the app secrets are set.
export const twitchEnabled = Boolean(
  env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET,
);

// The session cookie is pinned to a parent domain so the app and its subdomains
// share one login. That pinning cannot hold on a plain-HTTP local host: the
// `__Secure-` prefix and `secure: true` both require HTTPS, and a `.ficuslab.es`
// domain never matches `localhost` — so the browser drops the Set-Cookie without
// a word and every request afterwards comes back signed out.
//
// NODE_ENV cannot make this call. The deployed dev box at ficuslab.es also runs
// with NODE_ENV !== 'production' — that is precisely why the branch below hands
// it `.ficuslab.es`. The app's own public origin can: https means a real
// deployment, http:// means someone is running it on their machine.
//
// Fail-closed: an unset/blank URL does NOT start with `http://`, so it keeps the
// hardened cookie rather than silently downgrading a misconfigured deployment.
const appUrl = process.env.NEXTAUTH_URL || env.NEXT_PUBLIC_URL;
const isPlainHttpHost = appUrl.startsWith('http://');

const sessionCookie = {
  sessionToken: isPlainHttpHost
    ? {
        name: 'next-auth.session-token',
        options: {
          httpOnly: true,
          // No `domain` key — host-only, so it binds to whatever host and port
          // the dev server happens to be on.
          sameSite: 'lax',
          path: '/',
          secure: false,
        },
      }
    : {
        name: `__Secure-next-auth.session-token`,
        options: {
          httpOnly: true,
          sameSite: 'none',
          path: '/',
          secure: true,
          domain: env.NODE_ENV === 'production' ? '.boffmedia.es' : '.ficuslab.es',
        },
      },
} as Partial<CookiesOptions>;

/**
 * Refresh failures that mean "this session is over", as opposed to "try again".
 * Anything else (a 5xx, a timeout) leaves the stored pair alone.
 */
const TERMINAL_REFRESH_CODES: string[] = [
  ApiErrorCode.AUTH_REFRESH_REUSE_DETECTED,
  ApiErrorCode.AUTH_REFRESH_INVALID,
  ApiErrorCode.AUTH_TWO_FACTOR_ENROLMENT_REQUIRED,
];

/**
 * One /auth/refresh per refresh token, remembered for as long as the access
 * token it returns lives.
 *
 * The API rotates refresh tokens and treats a token presented again more than
 * 30 s after it was spent as theft: it revokes the whole family and the browser
 * is signed out of everything. The `jwt` callback also runs inside
 * getServerSession (the perfil and admin layouts, tool pages, the account-link
 * routes), and a server-rendered response cannot write the session cookie. So a
 * refresh that happens there rotates the token at the API while the browser
 * keeps the old one; the next request presents the spent token and, once 30 s
 * have passed, the session is revoked. That is what silently signed the owner
 * out on 2026-12-07 (AUTH_REFRESH_REUSE_DETECTED at 20:34:56, then every call
 * 401 and the socket refused).
 *
 * Remembering the result per token means the old token always yields the same
 * new pair from this process, so the browser catches up on its next cookie
 * write instead of tripping the theft check. Concurrent callbacks share one
 * request for the same reason. A network failure or a non-terminal error is not
 * remembered, except for a one-minute cooldown when the API throttles this token.
 */
const REFRESH_MEMO_MS = 60 * 60 * 1000;
type RefreshResponse = Awaited<ReturnType<typeof boffPOST<AuthRefreshResponseEntity>>>;
const refreshMemo = new Map<string, { expires: number; pending: Promise<RefreshResponse> }>();

export function refreshOnce(refreshToken: string): Promise<RefreshResponse> {
  const now = Date.now();
  for (const [key, entry] of refreshMemo) {
    if (now >= entry.expires) refreshMemo.delete(key);
  }
  const cached = refreshMemo.get(refreshToken);
  if (cached) return cached.pending;

  const pending = boffPOST<AuthRefreshResponseEntity>('/auth/refresh', {
    refresh_token: refreshToken,
  }).then(response => {
    // Older refresh responses may carry only HTTP 401, without an application code.
    if (!response?.success && response?.statusCode === 401 && !TERMINAL_REFRESH_CODES.includes(response.code ?? '')) {
      return { ...response, code: ApiErrorCode.AUTH_REFRESH_INVALID };
    }
    return response;
  });
  refreshMemo.set(refreshToken, { expires: now + REFRESH_MEMO_MS, pending });
  pending.then(
    (response) => {
      const keep = response?.success || TERMINAL_REFRESH_CODES.includes(response?.code ?? '');
      if (response?.statusCode === 429) {
        refreshMemo.set(refreshToken, { expires: Date.now() + 60_000, pending });
      } else if (!keep) refreshMemo.delete(refreshToken);
    },
    () => refreshMemo.delete(refreshToken),
  );
  return pending;
}

export const authOptions: NextAuthOptions = {
  // `/entrar` is the ONLY login entry point. These two used to point at
  // `/auth/signin` and `/auth/error`, neither of which is a route — so every
  // NextAuth-driven sign-in redirect and every provider error landed on a 404.
  // Errors arrive as `?error=<code>`; AuthScreen surfaces them as a toast.
  /*
    pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  */
  pages: {
    signIn: '/entrar',
    error: '/entrar',
  },
  providers: [
    CredentialsProvider({
      id: "boffmedia",
      name: "BoffMedia",
      credentials: {
        username: { label: "Username", type: "text", placeholder: "jsmith" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        try {
          if (!credentials?.username || !credentials?.password) {
            return null;
          }

          const envelope = await boffPOST<LoginOrChallenge | { error: string }>(`/auth/login`, {
            username: credentials.username,
            password: credentials.password,
          });

          // Throttled: return a specific error code the form can recognize
          if (envelope.statusCode === 429) {
            throw new Error("AUTH_THROTTLED");
          }

          // `null` from authorize() means exactly one thing to NextAuth: these
          // credentials are wrong. The API answers 503 when it could not reach
          // the database and therefore never checked them — collapsing that into
          // `null` is what made an outage read as a wrong password all the way
          // to the login form. Rethrown so the form can say something true.
          if (envelope.statusCode === 503 || envelope.code === ApiErrorCode.SERVICE_DATABASE_UNAVAILABLE) {
            throw new Error(ApiErrorCode.SERVICE_DATABASE_UNAVAILABLE);
          }

          const response = envelope.data;

          // An admin account answers with a CHALLENGE instead of a session: the
          // password checked out, the second factor has not. The session created
          // here deliberately carries no accessToken, so it can reach nothing —
          // TwoFactorGate sends the browser to /entrar/2fa to finish.
          if (response && 'two_factor' in response && response.two_factor?.required) {
            return {
              id: PENDING_TWO_FACTOR_USER_ID,
              username: credentials.username,
              name: credentials.username,
              email: "",
              roles: [],
              twoFactorPending: true,
              twoFactorEnrolled: response.two_factor.enrolled,
              challengeToken: response.two_factor.challenge_token,
            };
          }

          if (response && !('error' in response) && 'user' in response) {
            const { user } = response;
            return {
              ...user,
              id: String(user.id),
              roles: user.roles as UserRole[],
              mcUuid: user.mcUuid ?? undefined,
              smartRotomUser: user.smartRotomUser ?? undefined,
              accessToken: response.access_token,
              refreshToken: response.refresh_token,
            };
          }

          return null;
        } catch (error) {
          console.error("Authentication error:", error);
          // Everything else stays `null` (= bad credentials); only the
          // "never checked" signal is allowed past.
          if (error instanceof Error && error.message === ApiErrorCode.SERVICE_DATABASE_UNAVAILABLE) throw error;
          return null;
        }
      }
    }),
    CredentialsProvider({
      id: "minecraft",
      name: "Minecraft",
      credentials: {
        username: { label: "Username", type: "text", placeholder: "Luisca" },
        uuid: { label: "UUID", type: "text" },
        world: { label: "World", type: "text" },
        // The proven path. Present when the mod completed Mojang's
        // session/minecraft/join against a serverId this API issued.
        serverId: { label: "Server ID", type: "text" }
      },
      async authorize(credentials, req) {
        try {
          if (!credentials?.username || !credentials?.uuid || !credentials?.world) {
            throw new AuthError("Missing required Minecraft credentials", AUTH_ERROR_CODES.MISSING_CREDENTIALS);
          }
          // `serverId` is the credential, and the only one: the mod joins
          // Mojang with the running game's own access token and the API confirms
          // it with hasJoined, so the identity is PROVEN rather than asserted.
          //
          // Never authenticate on the `world` string instead. It is documented
          // non-secret and ships in the browser bundle, so a public UUID would
          // be enough to impersonate anyone.
          //
          // `uuid` and `world` stay in `credentials` because the session's
          // smartRotomUser block below reports the live game values — they are
          // display data, never proof of anything.
          if (!credentials.serverId) {
            throw new AuthError("Minecraft identity was not proven", AUTH_ERROR_CODES.MISSING_CREDENTIALS);
          }
          // Only the declared fields: NextAuth folds csrfToken/callbackUrl/json into
          // `credentials`, and the API's strict DTOs reject unknown properties.
          const response = (
            await boffPOST<AuthLoginResponseEntity | { error: string }>(`/auth/minecraft/session`, {
              username: credentials.username,
              serverId: credentials.serverId,
            })
          ).data;
          if (response && !('error' in response)) {
            const { user } = response;
            return {
              id: String(user.id),
              username: user.username,
              // The API names this field `username`; the jwt callback maps it to
              // token.name, which AppWrapper's boffMediaLinked() gate requires.
              name: user.username,
              email: user.email,
              // Without these the MC session carries no roles/mcUuid — role-gated
              // features (e.g. WINGULL2_ADMIN) silently reject every Minecraft login.
              roles: user.roles as UserRole[],
              mcUuid: user.mcUuid ?? undefined,
              accessToken: response.access_token,
              refreshToken: response.refresh_token,
              // Prefer the live game credentials over the API's smartRotomUser,
              // which is `{}` when nothing is linked.
              smartRotomUser: {
                username: credentials.username,
                uuid: credentials.uuid,
                world: credentials.world
              }
            };
          }
          throw new AuthError("Invalid Minecraft credentials", AUTH_ERROR_CODES.INVALID_CREDENTIALS);
        } catch (error) {
          throw handleAuthError(error);
        }
      }
    }),
    GoogleProvider({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          prompt: "select_account"
        }
      }
    }),
    ...(discordEnabled
      ? [
          DiscordProvider({
            clientId: env.DISCORD_ID,
            clientSecret: env.DISCORD_SECRET,
            authorization: { params: { scope: "identify email" } },
          }),
        ]
      : []),
    ...(twitchEnabled
      ? [
          TwitchProvider({
            clientId: env.TWITCH_CLIENT_ID,
            clientSecret: env.TWITCH_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'google') {
        try {
          // GoogleProfile is next-auth's real typed shape for this provider's profile;
          // `image` is kept as a defensive fallback in case the shape ever drifts.
          const googleProfile = profile as (GoogleProfile & { image?: string }) | undefined;
          const response = await boffPOST<LoginOrChallenge>('/auth/google/callback', {
            email: profile?.email,
            name: profile?.name,
            picture: googleProfile?.picture ?? googleProfile?.image,
            googleId: googleProfile?.sub,
          });

          if (!response?.success || !response.data) {
            throw new Error('Failed to authenticate with backend');
          }

          const responseData = response.data;

          // Same gate as the credentials path: reaching an admin account through
          // Google/Discord/Twitch is the same door, so it needs the same second
          // factor. Nothing here is a usable session until /entrar/2fa finishes.
          if ('two_factor' in responseData) {
            user.id = PENDING_TWO_FACTOR_USER_ID;
            user.roles = [];
            user.accessToken = undefined;
            user.refreshToken = undefined;
            user.twoFactorPending = true;
            user.twoFactorEnrolled = responseData.two_factor.enrolled;
            user.challengeToken = responseData.two_factor.challenge_token;
            return true;
          }

          user.id = String(responseData.user.id);
          user.roles = responseData.user.roles as UserRole[];
          user.smartRotomUser = responseData.user.smartRotomUser ?? undefined;
          user.accessToken = responseData.access_token;
          user.refreshToken = responseData.refresh_token;

          return true;
        } catch (error) {
          console.error('Error in Google sign in:', error);
          return false;
        }
      }

      if (account?.provider === 'discord') {
        try {
          const p = profile as DiscordProfile | undefined;
          const avatar =
            p?.avatar && p?.id
              ? `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.${
                  p.avatar.startsWith('a_') ? 'gif' : 'png'
                }?size=256`
              : undefined;

          const response = await boffPOST<LoginOrChallenge>('/auth/discord/callback', {
            discordId: p?.id,
            email: p?.email,
            name: p?.global_name ?? p?.username,
            picture: avatar,
          });

          if (!response?.success || !response.data) {
            throw new Error('Failed to authenticate with backend');
          }

          const responseData = response.data;

          // Same gate as the credentials path: reaching an admin account through
          // Google/Discord/Twitch is the same door, so it needs the same second
          // factor. Nothing here is a usable session until /entrar/2fa finishes.
          if ('two_factor' in responseData) {
            user.id = PENDING_TWO_FACTOR_USER_ID;
            user.roles = [];
            user.accessToken = undefined;
            user.refreshToken = undefined;
            user.twoFactorPending = true;
            user.twoFactorEnrolled = responseData.two_factor.enrolled;
            user.challengeToken = responseData.two_factor.challenge_token;
            return true;
          }

          user.id = String(responseData.user.id);
          user.roles = responseData.user.roles as UserRole[];
          user.smartRotomUser = responseData.user.smartRotomUser ?? undefined;
          user.accessToken = responseData.access_token;
          user.refreshToken = responseData.refresh_token;

          return true;
        } catch (error) {
          console.error('Error in Discord sign in:', error);
          return false;
        }
      }

      if (account?.provider === 'twitch') {
        try {
          const p = profile as TwitchProfile | undefined;
          const response = await boffPOST<LoginOrChallenge>('/auth/twitch/callback', {
            twitchId: p?.sub,
            email: p?.email,
            name: p?.preferred_username,
            picture: p?.picture,
          });

          if (!response?.success || !response.data) {
            throw new Error('Failed to authenticate with backend');
          }

          const responseData = response.data;

          // Same gate as the credentials path: reaching an admin account through
          // Google/Discord/Twitch is the same door, so it needs the same second
          // factor. Nothing here is a usable session until /entrar/2fa finishes.
          if ('two_factor' in responseData) {
            user.id = PENDING_TWO_FACTOR_USER_ID;
            user.roles = [];
            user.accessToken = undefined;
            user.refreshToken = undefined;
            user.twoFactorPending = true;
            user.twoFactorEnrolled = responseData.two_factor.enrolled;
            user.challengeToken = responseData.two_factor.challenge_token;
            return true;
          }

          user.id = String(responseData.user.id);
          user.roles = responseData.user.roles as UserRole[];
          user.smartRotomUser = responseData.user.smartRotomUser ?? undefined;
          user.accessToken = responseData.access_token;
          user.refreshToken = responseData.refresh_token;

          return true;
        } catch (error) {
          console.error('Error in Twitch sign in:', error);
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user, account, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.username ?? user.name;
        token.roles = user.roles;
        token.smartRotomUser = user.smartRotomUser;
        token.image = user.profilePicture ?? user.image ?? null;
        token.accessToken = user.accessToken;
        token.refreshToken = user.refreshToken;
        token.twoFactorPending = user.twoFactorPending;
        token.twoFactorEnrolled = user.twoFactorEnrolled;
        token.challengeToken = user.challengeToken;
        token.lastUpdated = Date.now();
      }

      // The second factor landed: /entrar/2fa calls `update({ twoFactor })` with
      // the session the API just minted, and it REPLACES the pending stub here.
      // Nothing else may write accessToken — the page never has a way to forge
      // one, it only relays what /auth/2fa/challenge/* returned.
      const promotion = (session as TwoFactorSessionUpdate | undefined)?.twoFactor;
      if (trigger === 'update' && promotion) {
        token.id = String(promotion.user.id);
        token.name = promotion.user.username;
        token.email = promotion.user.email;
        token.roles = promotion.user.roles as UserRole[];
        token.smartRotomUser = promotion.user.smartRotomUser ?? undefined;
        token.accessToken = promotion.access_token;
        token.refreshToken = promotion.refresh_token;
        token.twoFactorPending = false;
        token.twoFactorEnrolled = true;
        token.challengeToken = undefined;
        token.lastUpdated = Date.now();
        return token;
      }

      // Only refresh when explicitly requested or token is approaching expiry (55 min).
      // Never refresh on every page load (trigger === undefined) — that caused a
      // broken-refresh storm that prevented the access_token from ever being renewed.
      const shouldRefresh = trigger === 'update' ||
        !token.lastUpdated ||
        (Date.now() - (token.lastUpdated as number) > 55 * 60 * 1000);

      // A pending sign-in has no refresh token to spend, and calling /auth/refresh
      // with the previous session's one would quietly resurrect it.
      if (shouldRefresh && !token.twoFactorPending && token.id && token.refreshToken) {
        try {
          const response = await refreshOnce(token.refreshToken as string);

          // Trust the envelope's own `success`, never a literal status: /auth/refresh
          // is a @Post with no @HttpCode, so it answers 201 and a `=== 200` check
          // silently discards every successful refresh.
          if (response?.success && response.data) {
            const userData = response.data;
            token.roles = userData.user.roles as UserRole[];
            token.name = userData.user.name;
            token.email = userData.user.email;
            token.smartRotomUser = userData.user.smartRotomUser ?? undefined;
            token.image = userData.user.image ?? token.image ?? null;
            token.accessToken = userData.access_token ?? token.accessToken;
            token.refreshToken = userData.refresh_token ?? token.refreshToken;
            token.lastUpdated = Date.now();
          } else if (TERMINAL_REFRESH_CODES.includes(response?.code ?? '')) {
            // The API said this refresh token is dead, not that it was busy:
            // reuse was detected on the family, the jti is unknown, or the
            // account now needs a second factor it has not enrolled. Keeping the
            // pair would leave the browser signed in on an access token nothing
            // will ever renew — and, after a detected theft, that is exactly the
            // session that must stop working.
            token.accessToken = undefined;
            token.refreshToken = undefined;
          }
        } catch (error) {
          // A NETWORK failure is not a revocation: keep the tokens and retry on
          // the next request rather than signing the user out over a blip.
          console.error('Error refreshing token:', error);
        }
      }

      return token;
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id as string,
        email: token.email as string,
        name: token.name as string,
        // A cookie lives for thirty days, so it may still hold the names the roles had when it was made.
        roles: currentRoles(token.roles) as UserRole[],
        smartRotomUser: token.smartRotomUser as {
          username: string;
          uuid: string;
          world: string;
        } | undefined,
        image: token.image as string | null | undefined,
        accessToken: token.accessToken as string | undefined,
        twoFactorPending: token.twoFactorPending as boolean | undefined,
        twoFactorEnrolled: token.twoFactorEnrolled as boolean | undefined,
        challengeToken: token.challengeToken as string | undefined,
      } as BoffUser;
      return session;
    },
  },
  events: {},
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
  secret: env.NEXTAUTH_SECRET,
  cookies: sessionCookie,
};
