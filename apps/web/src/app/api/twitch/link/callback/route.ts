import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/features/authOptions";
import { getPublicOrigin } from "@/lib/steam-openid";
import { decodeLinkContext, resolveReturnTo } from "@/lib/twitch-oauth";
import { UsersService } from "@/services/api/boffmedia/usersService";

// Twitch OAuth return target for profile linking. Validates the CSRF state and
// forwards the authorization code (with the consent and redirect URI) to the
// guarded API endpoint, which exchanges it: this route never receives or
// forwards a Twitch token. Always redirects back to the route stored in the
// state cookie (allow-listed) with a status query; clears the state cookie.
export async function GET(req: Request) {
  const origin = getPublicOrigin(req);
  const url = new URL(req.url);
  const ctx = decodeLinkContext((await cookies()).get("twitch_link_state")?.value);

  const done = (params: Record<string, string>) => {
    const target = new URL(resolveReturnTo(ctx?.returnTo), origin);
    for (const [key, value] of Object.entries(params)) {
      target.searchParams.set(key, value);
    }
    const res = NextResponse.redirect(target);
    res.cookies.set("twitch_link_state", "", { path: "/", maxAge: 0 });
    return res;
  };

  try {
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code || !state || !ctx || state !== ctx.state) {
      return done({ linked_error: "twitch" });
    }

    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    const token = (session?.user as { accessToken?: string } | undefined)?.accessToken;
    if (!userId || !token) {
      return done({ linked_error: "twitch" });
    }

    const res = await UsersService.linkTwitchCode(
      Number(userId),
      {
        code,
        redirectUri: `${origin}/api/twitch/link/callback`,
        wallConsent: ctx.wallConsent,
      },
      token,
    );
    if (res.success && res.data) {
      return done({ linked: "twitch" });
    }
    return done({
      linked_error: res.statusCode === 409 ? "twitch_taken" : "twitch",
    });
  } catch {
    // Deliberately no error object: it could echo the request that carried the code.
    console.error("Twitch link callback failed");
    return done({ linked_error: "twitch" });
  }
}
