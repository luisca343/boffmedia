import { Injectable, NotFoundException } from '@nestjs/common';
import { PublicProfileEntity } from './entities/public-profile.entity';
import { PublicProfileRepository } from './repositories/public-profile.repository';
import { PublicParticipationEntity } from './entities/public-participation.entity';
import { PublicStandingEntity } from './entities/public-standing.entity';
import { LeaderboardsService } from '@api/boffmedia/events/services/leaderboards.service';

@Injectable()
export class PublicProfileService {
  constructor(
    private readonly repo: PublicProfileRepository,
    private readonly leaderboards: LeaderboardsService,
  ) {}

  /**
   * Public-safe profile by handle (username). Exposes ONLY public identity —
   * never email, password, or OAuth ids. Excludes soft-deleted users to prevent
   * leaking PII-scrubbed accounts. Per-user trophies/activity are served
   * by the already-public `/events/users/:id/{trophies,activity}` endpoints.
   */
  async getByHandle(handle: string): Promise<PublicProfileEntity> {
    const user = await this.repo.findPublicIdentityByHandle(handle);

    if (!user) {
      throw new NotFoundException('Profile not found');
    }

    const roles = await this.repo.findRoleNames(user.id);

    return {
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      coverUrl: user.coverUrl ?? null,
      // A hidden bio reads as no bio. The account, the avatar and the trophies
      // are untouched: moderation took down one piece of text, not a person.
      bio: user.bioHidden ? null : (user.bio ?? null),
      roles,
      memberSince: user.memberSince ? user.memberSince.toISOString() : null,
    };
  }

  /**
   * Public tournaments and events the profile's owner took part in. A handle
   * that does not resolve (unknown or soft-deleted account) is the same 404 as
   * the profile itself. The repository already restricts both lists to public
   * data, so nothing here widens it.
   */
  async getParticipation(handle: string): Promise<PublicParticipationEntity> {
    const user = await this.requireUser(handle);

    const [tournaments, events] = await Promise.all([
      this.repo.findTournamentParticipation(user.id),
      this.repo.findEventParticipation(user.id),
    ]);
    const points = await this.repo.findEventPoints(
      user.id,
      events.map((e) => e.id),
    );

    return {
      tournaments: tournaments.map((t) => ({
        slug: t.slug,
        name: t.name,
        status: t.status,
        gameId: t.gameId,
        gameTitle: t.gameTitle,
        startDate: t.startDate ? t.startDate.toISOString() : null,
        endDate: t.endDate ? t.endDate.toISOString() : null,
        entrantStatus: t.entrantStatus,
        isChampion: t.isChampion,
      })),
      events: events.map((e) => ({
        id: e.id,
        name: e.title,
        status: e.status,
        icon: e.icon,
        gameId: e.gameId,
        gameName: e.gameName,
        startDate: e.startDate ? e.startDate.toISOString() : null,
        endDate: e.endDate ? e.endDate.toISOString() : null,
        points: points.get(e.id) ?? 0,
      })),
    };
  }

  /**
   * The profile owner's global standing, read from the (cached) global board so
   * the rank always agrees with `/events/leaderboards` — and so the client no
   * longer downloads the whole board to find one row.
   */
  async getStanding(handle: string): Promise<PublicStandingEntity> {
    const user = await this.requireUser(handle);
    return this.leaderboards.getUserStanding(user.id);
  }

  private async requireUser(handle: string) {
    const user = await this.repo.findPublicIdentityByHandle(handle);
    if (!user) throw new NotFoundException('Profile not found');
    return user;
  }
}
