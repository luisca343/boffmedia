import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/features/authOptions";
import { env } from "@/config/env";
import { getPublicOrigin } from "@/lib/steam-openid";
import {
  buildTwitchAuthUrl,
  encodeLinkContext,
  resolveReturnTo,
} from "@/lib/twitch-oauth";

// Starts Twitch profile-linking: requires a logged-in session, then sends the
// user through Twitch OAuth with a CSRF `state` cookie. The cookie also carries
// the wall consent chosen at link time (?consent=1, default off) and the
// allow-listed return route (?returnTo). The callback hands the code to the API.
export async function GET(req: Request) {
  const origin = getPublicOrigin(req);
  const url = new URL(req.url);
  const returnTo = resolveReturnTo(url.searchParams.get("returnTo"));
  const wallConsent = url.searchParams.get("consent") === "1";

  if (!env.TWITCH_CLIENT_ID) {
    return NextResponse.redirect(new URL(`${returnTo}?linked_error=twitch`, origin));
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.redirect(
      new URL(`/entrar?redirect=${encodeURIComponent(returnTo)}`, origin),
    );
  }

  const state = crypto.randomUUID();
  const redirectUri = `${origin}/api/twitch/link/callback`;
  const res = NextResponse.redirect(
    buildTwitchAuthUrl(env.TWITCH_CLIENT_ID, redirectUri, state),
  );
  res.cookies.set("twitch_link_state", encodeLinkContext({ state, wallConsent, returnTo }), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
