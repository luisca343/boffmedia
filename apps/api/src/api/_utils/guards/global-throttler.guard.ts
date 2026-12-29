import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { isIP } from 'node:net';
import { env } from '@/config/env';

type ThrottleRequest = {
  serverAuthed?: boolean;
  user?: { userId?: number };
  socket?: { remoteAddress?: string };
  headers?: { 'x-forwarded-for'?: string | string[] };
};

function normalizeIp(value: string): string | undefined {
  if (isIP(value) === 4) return value;
  if (isIP(value) !== 6 || value.includes('%')) return undefined;

  const canonical = new URL(`http://[${value}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(canonical);
  if (!mapped) return canonical;
  const high = Number.parseInt(mapped[1], 16);
  const low = Number.parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

/** A forwarded address is usable only when every nearer hop is trusted. */
export function anonymousTracker(req: ThrottleRequest): string {
  const peer = normalizeIp(req.socket?.remoteAddress ?? '');
  const trusted = new Set(env.THROTTLE_TRUSTED_PROXY_IPS.map(normalizeIp));
  const forwarded = req.headers?.['x-forwarded-for'];
  if (!peer || !trusted.has(peer) || typeof forwarded !== 'string') {
    return peer ?? 'unknown';
  }

  for (const hop of forwarded.split(',').reverse()) {
    const address = normalizeIp(hop.trim());
    if (!address) return peer;
    if (!trusted.has(address)) return address;
  }
  return peer;
}

// Explicitly protected public endpoints must also be limited on a direct
// deployment with no trusted reverse proxy.
export const ALWAYS_THROTTLE = Symbol('always-throttle');

/** Rates HTTP requests by account, or by network peer once ingress is configured. */
@Injectable()
export class GlobalThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<ThrottleRequest>();
    if (req.serverAuthed) return true;
    if (Reflect.getMetadata(ALWAYS_THROTTLE, context.getHandler()))
      return false;

    return (
      typeof req.user?.userId !== 'number' &&
      env.THROTTLE_TRUSTED_PROXY_IPS.length === 0
    );
  }

  protected async getTracker(req: ThrottleRequest): Promise<string> {
    return typeof req.user?.userId === 'number'
      ? `user:${req.user.userId}`
      : `anonymous:${anonymousTracker(req)}`;
  }
}
