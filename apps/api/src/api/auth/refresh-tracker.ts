import { createSecretKey } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { env } from '@/config/env';
import { TOKEN_TYPE } from '@api/_utils/auth/token-types';
import { anonymousTracker } from '@api/_utils/guards/global-throttler.guard';

const verifier = new JwtService({
  secret: createSecretKey(Buffer.from(env.JWT_SECRET, 'utf8')),
});

// This is only the rate-limit key. AuthService still validates and rotates
// the single-use token and checks its family and user.
export function refreshTracker(req: Record<string, any>): string {
  const token = req.body?.refresh_token;
  if (typeof token === 'string') {
    try {
      const payload = verifier.verify(token);
      if (
        payload.typ === TOKEN_TYPE.REFRESH &&
        Number.isSafeInteger(payload.sub) &&
        payload.sub > 0
      )
        return 'refresh:user:' + payload.sub;
    } catch {
      // Invalid or expired credentials share the network budget.
    }
  }
  return 'refresh:peer:' + anonymousTracker(req);
}
