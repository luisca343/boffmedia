// Minimal Twitch OAuth2 helper for *profile linking* (attach a Twitch id to the
// already-logged-in account, regardless of email). Separate from Twitch *login*
// (NextAuth's TwitchProvider, which merges by email): linking must preserve the
// current session. The authorization code is exchanged by the API, never here:
// no Twitch token passes through the Next server or the browser.

const TWITCH_AUTH = "https://id.twitch.tv/oauth2/authorize";

/** Routes the link flow may send the user back to. Anything else falls back to the first. */
export const TWITCH_LINK_RETURN_TO = ["/perfil"] as const;

export type TwitchLinkReturnTo = (typeof TWITCH_LINK_RETURN_TO)[number];

export function resolveReturnTo(value: string | null | undefined): TwitchLinkReturnTo {
  return (
    TWITCH_LINK_RETURN_TO.find((route) => route === value) ?? TWITCH_LINK_RETURN_TO[0]
  );
}

/** What the state cookie carries across the Twitch round trip. */
export interface TwitchLinkContext {
  state: string;
  wallConsent: boolean;
  returnTo: TwitchLinkReturnTo;
}

/** `<state>.<0|1>.<returnTo>`; the state is a UUID so it has no dots. */
export function encodeLinkContext(ctx: TwitchLinkContext): string {
  return `${ctx.state}.${ctx.wallConsent ? "1" : "0"}.${encodeURIComponent(ctx.returnTo)}`;
}

export function decodeLinkContext(raw: string | undefined): TwitchLinkContext | null {
  if (!raw) return null;
  const first = raw.indexOf(".");
  const second = raw.indexOf(".", first + 1);
  if (first < 1 || second < 0) return null;
  const consent = raw.slice(first + 1, second);
  if (consent !== "0" && consent !== "1") return null;
  let returnTo: string;
  try {
    returnTo = decodeURIComponent(raw.slice(second + 1));
  } catch {
    return null;
  }
  return {
    state: raw.slice(0, first),
    wallConsent: consent === "1",
    returnTo: resolveReturnTo(returnTo),
  };
}

export function buildTwitchAuthUrl(
  clientId: string,
  redirectUri: string,
  state: string,
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // Identity only. The chat scope arrives with the chat composer (P5).
    scope: "user:read:email",
    state,
  });
  return `${TWITCH_AUTH}?${params.toString()}`;
}
