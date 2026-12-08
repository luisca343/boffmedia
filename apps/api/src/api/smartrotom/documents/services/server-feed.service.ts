import { Inject, Injectable, Logger } from '@nestjs/common';
import { TournamentsFacadeService } from '@api/boffmedia/tournaments/tournaments.facade.service';
import { EventosService } from '@api/smartrotom/gobierno/eventos/eventos.service';
import { FURRET_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { IFurretRepository } from '../repositories/interfaces/furret.repository.interface';

export type ServerFeedSource = 'redaccion' | 'torneos' | 'gobierno';

// What «En el servidor» and the ticker render. The API sends data, never
// Spanish labels: the web formats `live`/`at` per locale. `url` is null for
// items with no page of their own (the Redacción breve); `ticker` marks the
// time-bound ones the ticker may carry; `note` is only the staff-written text
// of the breve.
export interface ServerFeedItem {
  id: string;
  source: ServerFeedSource;
  title: string;
  url: string | null;
  ticker: boolean;
  live: boolean;
  at: string | null;
  note: string | null;
}

const SOURCE_TIMEOUT_MS = 800;
const CACHE_TTL_MS = 60_000;
const MAX_ITEMS = 6;

const isoOf = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

// Inside one source: running now first, then the soonest start.
const byLiveThenSoonest = (a: ServerFeedItem, b: ServerFeedItem): number => {
  if (a.live !== b.live) return a.live ? -1 : 1;
  if (a.at === b.at) return 0;
  if (a.at === null) return 1;
  if (b.at === null) return -1;
  return a.at < b.at ? -1 : 1;
};

/**
 * One feed for Portada: the current issue's Redacción breve plus the Torneos
 * and Gobierno events that are open or running. Each source gets its own
 * timeout and a failure only drops that source's items. The merged result is
 * kept in memory for 60 s and concurrent requests share one fetch, so the
 * busiest screen never fans out to three modules per visit.
 */
@Injectable()
export class ServerFeedService {
  private readonly logger = new Logger(ServerFeedService.name);
  private cache: { at: number; items: ServerFeedItem[] } | null = null;
  private inflight: Promise<ServerFeedItem[]> | null = null;

  constructor(
    @Inject(FURRET_REPOSITORY_TOKEN) private readonly repo: IFurretRepository,
    private readonly tournaments: TournamentsFacadeService,
    private readonly eventos: EventosService,
  ) {}

  async getFeed(): Promise<ServerFeedItem[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) {
      return this.cache.items;
    }
    if (!this.inflight) {
      this.inflight = this.build()
        .then((items) => {
          this.cache = { at: Date.now(), items };
          return items;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  private async build(): Promise<ServerFeedItem[]> {
    const sources: [string, () => Promise<ServerFeedItem[]>][] = [
      ['redaccion', () => this.briefItems()],
      ['torneos', () => this.tournamentItems()],
      ['gobierno', () => this.eventoItems()],
    ];
    const settled = await Promise.allSettled(
      sources.map(([, load]) => this.withTimeout(load())),
    );

    const groups: ServerFeedItem[][] = [];
    settled.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        groups.push(result.value);
      } else {
        this.logger.warn(
          `server-feed source "${sources[i][0]}" skipped: ${String(result.reason)}`,
        );
      }
    });

    // Breve first (staff wrote it for this issue), then the other sources take
    // turns (torneos, gobierno, torneos, ...) so one busy source cannot fill
    // the block; inside a source live comes first, then the soonest.
    const all = groups.flat();
    const brief = all.filter((item) => item.source === 'redaccion');
    const others = (['torneos', 'gobierno'] as const)
      .map((source) =>
        all.filter((item) => item.source === source).sort(byLiveThenSoonest),
      )
      .filter((g) => g.length > 0);
    const merged = [...brief.slice(0, 1)];
    for (let round = 0; merged.length < MAX_ITEMS; round++) {
      const turn = others
        .map((g) => g[round])
        .filter((item): item is ServerFeedItem => item !== undefined);
      if (turn.length === 0) break;
      merged.push(...turn);
    }
    return merged.slice(0, MAX_ITEMS);
  }

  private withTimeout<T>(work: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`timed out after ${SOURCE_TIMEOUT_MS} ms`)),
        SOURCE_TIMEOUT_MS,
      );
    });
    return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
  }

  private async briefItems(): Promise<ServerFeedItem[]> {
    const issue = await this.repo.findLatestPublishedIssue();
    if (issue === null) return [];
    const row = await this.repo.findIssue(issue);
    if (!row?.briefTitle) return [];
    return [
      {
        id: `brief-${issue}`,
        source: 'redaccion',
        title: row.briefTitle,
        url: null,
        ticker: true,
        live: false,
        at: null,
        note: row.briefWhen || null,
      },
    ];
  }

  private async tournamentItems(): Promise<ServerFeedItem[]> {
    const [registration, live] = await Promise.all([
      this.tournaments.list({ status: 'registration', limit: MAX_ITEMS }),
      this.tournaments.list({ status: 'live', limit: MAX_ITEMS }),
    ]);
    const toItem = (
      t: (typeof registration)[number],
      isLive: boolean,
    ): ServerFeedItem => ({
      id: `torneo-${t.id}`,
      source: 'torneos',
      title: t.name,
      url: `/torneos/${t.slug}`,
      ticker: isLive,
      live: isLive,
      at: isoOf(t.startDate),
      note: null,
    });
    return [
      ...live.map((t) => toItem(t, true)),
      ...registration.map((t) => toItem(t, false)),
    ];
  }

  private async eventoItems(): Promise<ServerFeedItem[]> {
    const [upcoming, live] = await Promise.all([
      this.eventos.listEventos({ status: 'upcoming' }),
      this.eventos.listEventos({ status: 'live' }),
    ]);
    const toItem = (
      e: (typeof upcoming)[number],
      isLive: boolean,
    ): ServerFeedItem => ({
      id: `evento-${e.id}`,
      source: 'gobierno',
      title: e.title,
      url: `/smartrotom/gobierno/eventos/${e.id}`,
      ticker: isLive,
      live: isLive,
      at: isoOf(e.opensAt ?? e.buildClosedAt ?? e.ratingOpensAt),
      note: null,
    });
    return [
      ...live.map((e) => toItem(e, true)),
      ...upcoming.map((e) => toItem(e, false)),
    ];
  }
}
