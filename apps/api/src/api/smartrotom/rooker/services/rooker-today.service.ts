import { Injectable } from '@nestjs/common';
import { PresenceService } from '@api/_utils/sockets/presence.service';
import { RookerRepository } from '../rooker.repository';
import { INSTITUTION_UUID_LIST } from '../institutions';
import { RookerSafetyService } from './rooker-safety.service';
import type { PostView, SuggestionItem } from '../types/rooker.types';

const TOP_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PLAYING = 6;

export interface PlayingNow {
  profile: SuggestionItem;
  status: 'online' | 'ingame';
  isFollowing: boolean;
}

export interface Today {
  top: PostView | null;
  playing: PlayingNow[];
}

/**
 * «Hoy en el nido»: the two live blocks of the idle pane. Nothing is stored — the top trino
 * is a GROUP BY over the last day's reactions and «Jugando ahora» reads the in-memory
 * presence map the chat already uses.
 */
@Injectable()
export class RookerTodayService {
  constructor(
    private readonly repo: RookerRepository,
    private readonly presence: PresenceService,
    private readonly safety: RookerSafetyService,
  ) {}

  async getToday(viewer?: string): Promise<Today> {
    // Both blocks skip the players the viewer muted or blocked and whoever blocked them.
    const hidden = await this.safety.hiddenAuthorsFor(viewer);
    const [top, playing] = await Promise.all([
      this.getTop(viewer, hidden),
      this.getPlaying(viewer, hidden),
    ]);
    return { top, playing };
  }

  private async getTop(
    viewer: string | undefined,
    hidden: string[],
  ): Promise<PostView | null> {
    const row = await this.repo.topReactedSince(
      new Date(Date.now() - TOP_WINDOW_MS),
      hidden,
    );
    if (!row) return null;
    const [post] = await this.repo.hydrate([row], viewer);
    return post ?? null;
  }

  /**
   * Followed players first, then everyone else who is connected; in game before on the
   * web inside each group. The viewer and the institution accounts never appear.
   *
   * Guests get none: everywhere else on the platform presence needs a session (the socket
   * presence list, Starbank, ChatApp), so a signed-out read must not list who is online.
   */
  private async getPlaying(
    viewer: string | undefined,
    hidden: string[],
  ): Promise<PlayingNow[]> {
    if (!viewer) return [];
    const excluded = new Set<string>([...INSTITUTION_UUID_LIST, ...hidden]);
    if (viewer) excluded.add(viewer);

    const live = this.presence
      .onlineUuids()
      .filter((uuid) => !excluded.has(uuid))
      .map((uuid) => ({ uuid, status: this.presence.get(uuid) }))
      .filter(
        (p): p is { uuid: string; status: 'online' | 'ingame' } =>
          p.status === 'online' || p.status === 'ingame',
      );
    if (live.length === 0) return [];

    const [followees, profiles] = await Promise.all([
      viewer ? this.repo.findFollowees(viewer) : Promise.resolve([]),
      this.repo.profilesByUuids(live.map((p) => p.uuid)),
    ]);
    const followed = new Set(followees);
    const byUuid = new Map(profiles.map((p) => [p.uuid, p]));

    return live
      .filter((p) => byUuid.has(p.uuid))
      .map((p) => ({
        profile: byUuid.get(p.uuid) as SuggestionItem,
        status: p.status,
        isFollowing: followed.has(p.uuid),
      }))
      .sort(
        (a, b) =>
          Number(b.isFollowing) - Number(a.isFollowing) ||
          Number(b.status === 'ingame') - Number(a.status === 'ingame'),
      )
      .slice(0, MAX_PLAYING);
  }
}
