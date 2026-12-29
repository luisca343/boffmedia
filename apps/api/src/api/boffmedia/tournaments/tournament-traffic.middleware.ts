import { NotificationsService } from '../notifications/notifications.service';
import { TournamentsRepository } from './repositories/tournaments.repository';
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';

// Bound outstanding HTTP work *before* Passport needs a pool connection.
// Leave headroom for the dispatcher and unrelated traffic (10 + 50 pool slots).
@Injectable()
export class TournamentTrafficMiddleware implements NestMiddleware {
  constructor(
    private readonly repo?: TournamentsRepository,
    private readonly notifications?: NotificationsService,
  ) {}

  // Admit a whole wave to the batcher. SQL concurrency is limited at the
  // repository, separately from session checks and tournament settlements.
  private readonly inboxes = {
    active: 0,
    limit: 512,
    waiting: new Set<() => void>(),
  };
  private readonly reads = {
    active: 0,
    limit: 128,
    waiting: new Set<() => void>(),
  };
  // These endpoints fan in before taking a DB connection. The batch workers
  // have separate concurrency caps, including the individual fallback path.
  // Entry writes share a tournament lock. Splitting a wave at the HTTP
  // gate would force two sequential commits and delay unrelated results.
  private readonly entries = {
    active: 0,
    limit: 512,
    waiting: new Set<() => void>(),
  };
  private readonly grouped = {
    active: 0,
    limit: 256,
    waiting: new Set<() => void>(),
  };
  private readonly other = {
    active: 0,
    limit: 32,
    waiting: new Set<() => void>(),
  };
  private readonly admitted = new WeakSet<Request>();

  use(_req: Request, res: Response, next: NextFunction) {
    // Nest can match a collection and its wildcard for the same request.
    if (this.admitted.has(_req)) return next();
    this.admitted.add(_req);
    const path = _req.originalUrl?.split('?')[0] ?? '';
    const inbox =
      _req.method === 'GET' &&
      /^\/notifications(?:\/unread-count)?\/?$/.test(path);
    const entries =
      (_req.method === 'POST' &&
        /^\/tournaments\/\d+\/(?:register|checkin)\/?$/.test(path)) ||
      (_req.method === 'PUT' &&
        /^\/tournaments\/\d+\/teamsheet\/?$/.test(path));
    const grouped =
      _req.method === 'POST' &&
      /^\/tournaments\/\d+\/matches\/\d+\/(?:confirm|propose)\/?$/.test(path);
    const lane = entries
      ? this.entries
      : inbox
        ? path.includes('/unread-count')
          ? this.reads
          : this.inboxes
        : grouped
          ? this.grouped
          : this.other;
    const proceed = () => {
      const notifications = this.notifications;
      if (inbox && notifications) {
        if (lane === this.reads)
          return notifications.pendingCount.run(
            0,
            (uid) => notifications.unreadCount(uid),
            next,
          );
        // Only prefetch default pagination. Explicit limits still go through
        // the validated DTO and the normal bounded repository path.
        if (!_req.originalUrl.includes('?'))
          return notifications.pendingList.run(
            50,
            (uid) => notifications.list(uid),
            next,
          );
      }
      const repo = this.repo;
      if (grouped && repo) {
        const id = Number(
          /\/matches\/(\d+)\/(?:confirm|propose)\/?$/.exec(path)?.[1],
        );
        if (Number.isSafeInteger(id) && id > 0)
          return repo.pendingReport.run(id, () => repo.reportContext(id), next);
      }
      return next();
    };
    const queuedAt = performance.now();
    const start = () => {
      res.setHeader(
        'Server-Timing',
        'queue;dur=' + (performance.now() - queuedAt).toFixed(1),
      );
      if (process.env.NODE_ENV !== 'production' && res.locals)
        res.locals.tournamentAdmittedAt = performance.now();
      lane.active++;
      const release = () => {
        res.off('finish', release);
        res.off('close', release);
        lane.active--;
        if (lane.active < lane.limit) lane.waiting.values().next().value?.();
      };
      res.once('finish', release);
      res.once('close', release);
      // Let match writes already arriving on other sockets reach Passport
      // before bulk inbox reads. No fixed delay for ordinary traffic.
      if (lane === this.inboxes && lane.active > 32) {
        const deferred = setImmediate(() => {
          res.off('close', cancel);
          if (!res.destroyed && !res.writableEnded) proceed();
        });
        const cancel = () => clearImmediate(deferred);
        res.once('close', cancel);
      } else proceed();
    };
    if (lane.active < lane.limit) return start();
    const busy = () => {
      res.setHeader('Retry-After', '3');
      res.status(503).json({
        success: false,
        statusCode: 503,
        message: 'Tournament service busy',
      });
    };
    if (lane.waiting.size >= 640) return busy();
    const remove = () => {
      clearTimeout(timer);
      res.off('close', remove);
      lane.waiting.delete(resume);
    };
    const resume = () => {
      remove();
      start();
    };
    const timer = setTimeout(() => {
      remove();
      busy();
    }, 60000);
    lane.waiting.add(resume);
    res.once('close', remove);
  }
}
