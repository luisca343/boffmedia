import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import { TournamentsRepository } from '../repositories/tournaments.repository';
import { AddParticipantDto } from '../dto/add-participant.dto';
import { RegisterParticipantDto } from '../dto/register-participant.dto';
import { UpdateParticipantDto } from '../dto/update-participant.dto';
import { Competitor } from '../entities/competitor.entity';
import { toCompetitor } from '../tournaments.mapper';
import {
  boffMediaTournamentParticipants,
  boffMediaTournamentRoster,
  TournamentParticipant,
} from '@/_db/schema/BoffMediaTournaments';
import { EntryBatch } from './entry-batch';
import { RosterMemberDto } from '../dto/add-participant.dto';

@Injectable()
export class RegistrationService {
  constructor(private readonly repo: TournamentsRepository) {}

  // Admin adds an entrant.
  async addParticipant(
    tournamentId: number,
    dto: AddParticipantDto,
  ): Promise<Competitor> {
    let avatar: string | null = null;
    if (dto.userId != null) {
      const user = await this.repo.findUserBasic(dto.userId);
      avatar = user?.profilePicture ?? null;
    }

    const id = await this.repo.transaction(async (tx) => {
      const t = await tx.lockTournament(tournamentId);
      if (!t) throw new NotFoundException('Tournament not found');
      if (!['registration', 'draft'].includes(t.status)) {
        throw new BadRequestException('The field is already closed');
      }
      const values: typeof boffMediaTournamentParticipants.$inferInsert = {
        tournamentId,
        kind: dto.kind ?? t.competitorKind,
        userId: dto.userId ?? null,
        name: dto.name,
        tag: dto.tag ?? null,
        avatar,
        seed: dto.seed ?? null,
        country: dto.country ?? null,
        hue: dto.hue ?? null,
        score: dto.score ?? null,
        meta: dto.meta ?? null,
        verified: dto.verified ?? false,
      };
      const newId = await tx.addParticipant(values);
      await this.insertRosterWith(tx, newId, dto.roster);
      return newId;
    });
    return this.loadCompetitor(id);
  }

  // Logged-in user self-registers.
  async register(
    tournamentId: number,
    userId: number,
    dto: RegisterParticipantDto,
  ): Promise<Competitor> {
    return this.registrations.submit(tournamentId, { userId, dto });
  }

  // Read the roster and remaining capacity once under the same row lock as
  // publication. Preserve one outcome per caller, including duplicates.
  private readonly registrations = new EntryBatch<
    { userId: number; dto: RegisterParticipantDto },
    Competitor
  >(async (id, items, collect) => {
    const registered = await this.repo.transaction(async (tx) => {
      const t = await tx.lockTournament(id);
      collect();
      if (!t || t.deletedAt)
        throw new NotFoundException('Tournament not found');
      if (t.status !== 'registration' || !t.registrationOpen)
        throw new ForbiddenException('Registration is closed');
      if (t.startDate && new Date() >= t.startDate) {
        await tx.update(id, { registrationOpen: false });
        return items.map(
          () => new ForbiddenException('Registration is closed'),
        );
      }
      const ids = items.map((x) => x.userId);
      if (
        ids.length >= 16 &&
        t.competitorKind === 'solo' &&
        t.eventId == null &&
        new Set(ids).size === ids.length &&
        items.every(
          ({ dto }) =>
            !dto.name &&
            dto.tag == null &&
            dto.country == null &&
            !dto.roster?.length,
        )
      ) {
        const batch = await tx.trySoloBatch(id, ids, t.maxParticipants);
        if (batch.length) {
          const seats = new Map(batch.map((p) => [p.userId, p]));
          return ids.map((uid) => {
            const seat = seats.get(uid);
            if (!seat) throw new Error('Missing registered player');
            return seat;
          });
        }
      }
      const members =
        t.eventId != null
          ? await tx.registeredEventUsers(t.eventId, ids)
          : null;
      const candidates = await tx.usersForRegistration(ids, id);
      const users = new Map(candidates.map((u) => [u.id, u]));
      const taken = new Set(
        [...users.values()]
          .filter((u) => u.registeredId != null)
          .map((u) => u.id),
      );
      let free =
        t.maxParticipants == null
          ? Infinity
          : t.maxParticipants - (candidates[0]?.occupied ?? 0);
      const accepted: typeof items = [];
      const decisions = items.map((item) => {
        if (!users.has(item.userId))
          return new NotFoundException('User not found');
        if (members && !members.has(item.userId))
          return new ForbiddenException(
            userError(
              ApiErrorCode.TOURNAMENT_EVENT_MEMBERSHIP_REQUIRED,
              'Join the event before registering for the tournament',
            ),
          );
        if (taken.has(item.userId))
          return new ConflictException('Already registered');
        if (free <= 0) return new ForbiddenException('Tournament is full');
        taken.add(item.userId);
        free--;
        accepted.push(item);
        return item;
      });
      const byUser = new Map<number, TournamentParticipant>();
      if (accepted.length) {
        const inserted = await tx.insertParticipants(
          accepted.map(({ userId, dto }) => {
            const user = users.get(userId)!;
            return {
              tournamentId: id,
              kind: t.competitorKind,
              userId,
              name: dto.name || user.username || 'Jugador',
              tag: dto.tag ?? null,
              avatar: user.profilePicture ?? null,
              country: dto.country ?? null,
            };
          }),
        );
        for (const row of inserted) {
          if (row.userId != null) byUser.set(row.userId, row);
        }
        for (const item of accepted) {
          const p = byUser.get(item.userId);
          if (!p) throw new Error('Registered participant not found');
          if (item.dto.roster?.length)
            await this.insertRosterWith(tx, p.id, item.dto.roster);
        }
      }
      return decisions.map((x) =>
        x instanceof Error ? x : byUser.get(x.userId)!,
      );
    });
    const teamIds = registered.flatMap((p) =>
      p instanceof Error || p.kind !== 'team' ? [] : [p.id],
    );
    const roster = teamIds.length ? await this.repo.listRoster(teamIds) : [];
    return registered.map((p) =>
      p instanceof Error
        ? p
        : toCompetitor(
            p,
            p.kind === 'team'
              ? roster.filter((r) => r.participantId === p.id)
              : undefined,
          ),
    );
  }, 45);

  async withdraw(
    tournamentId: number,
    userId: number,
  ): Promise<{ success: boolean }> {
    const t = await this.repo.findById(tournamentId);
    if (!t) throw new NotFoundException('Tournament not found');
    const existing = await this.repo.findParticipantByUser(
      tournamentId,
      userId,
    );
    if (!existing) throw new NotFoundException('Not registered');
    if (t.status !== 'registration' && t.status !== 'draft') {
      throw new BadRequestException(
        'Cannot withdraw once the tournament has started',
      );
    }
    const result = await this.repo.removeParticipant(existing.id);
    if (!result.success) {
      throw new BadRequestException(
        userError(
          ApiErrorCode.TOURNAMENT_PARTICIPANT_IN_BRACKET,
          'Participant is in bracket',
          'This entrant is already in the bracket — set their status to withdrew or disqualified instead of deleting them',
        ),
      );
    }
    return { success: true };
  }

  async updateParticipant(
    tournamentId: number,
    id: number,
    dto: UpdateParticipantDto,
  ): Promise<Competitor> {
    const patch: Partial<typeof boffMediaTournamentParticipants.$inferInsert> =
      {};
    (
      [
        'name',
        'tag',
        'country',
        'seed',
        'hue',
        'score',
        'meta',
        'verified',
        'groupId',
        'status',
      ] as (keyof UpdateParticipantDto)[]
    ).forEach((k) => {
      if (dto[k] !== undefined)
        (patch as Record<string, unknown>)[k] = dto[k] as unknown;
    });
    await this.repo.transaction(async (tx) => {
      const t = await tx.lockTournament(tournamentId);
      if (!t) throw new NotFoundException('Tournament not found');
      const p = await this.mustOwnParticipant(tournamentId, id, tx);
      // A manual status change must not bypass the published draw.
      if (
        dto.status === 'active' &&
        p.status !== 'active' &&
        !['registration', 'draft'].includes(t.status)
      ) {
        const phase = (await tx.listPhases(tournamentId)).find(
          (ph) => ph.status === 'live',
        );
        if (
          t.status !== 'live' ||
          !phase ||
          !(await tx.listPhaseEntrants(phase.id)).some(
            (e) => e.participantId === id,
          )
        ) {
          throw new BadRequestException(
            'Participant is outside the current field',
          );
        }
      }
      await tx.updateParticipant(id, patch);
    });
    return this.loadCompetitor(id);
  }

  async removeParticipant(
    tournamentId: number,
    id: number,
  ): Promise<{ success: boolean }> {
    await this.mustOwnParticipant(tournamentId, id);
    // A seeded entrant would be referenced by matches. The repository now
    // atomically checks this under a row lock before deleting, refusing with
    // a reason code if the check fails. This is the last layer that validates
    // the bracket constraint — the database FK itself now enforces RESTRICT,
    // making it impossible for a concurrent operation to seed this participant
    // between the check and the delete.
    const result = await this.repo.removeParticipant(id);
    if (!result.success) {
      throw new BadRequestException(
        userError(
          ApiErrorCode.TOURNAMENT_PARTICIPANT_IN_BRACKET,
          'This entrant is already in the bracket — set their status to withdrew or disqualified instead of deleting them',
        ),
      );
    }
    return { success: true };
  }

  /** An entrant addressed through `/:id/participants/:pid` must belong to `:id`. */
  private async mustOwnParticipant(
    tournamentId: number,
    id: number,
    repo = this.repo,
  ): Promise<TournamentParticipant> {
    const p = await repo.findParticipant(id);
    if (!p || p.tournamentId !== tournamentId) {
      throw new NotFoundException('Participant not found');
    }
    return p;
  }

  /** Player check-in while the admin has the window open. */
  async setCheckIn(
    tournamentId: number,
    userId: number,
    checkedIn: boolean,
  ): Promise<{ success: boolean; checkedInAt: string | null }> {
    return this.checkIns.submit(tournamentId, { userId, checkedIn });
  }

  private readonly checkIns = new EntryBatch<
    { userId: number; checkedIn: boolean },
    { success: boolean; checkedInAt: string | null }
  >(
    (id, items, collect) =>
      this.repo.transaction(async (tx) => {
        const t = await tx.lockTournament(id);
        collect();
        if (!t || t.deletedAt)
          throw new NotFoundException('Tournament not found');
        if (!t.checkInOpen || !['registration', 'draft'].includes(t.status)) {
          throw new BadRequestException(
            userError(
              ApiErrorCode.TOURNAMENT_CHECKIN_CLOSED,
              'Check-in is closed',
            ),
          );
        }
        const rows = await tx.checkInSeats(
          id,
          items.map((x) => x.userId),
        );
        const byUser = new Map(rows.map((p) => [p.userId, p]));
        const updates = new Map<number, Date | null>();
        const timestamp = new Date();
        const results = items.map(({ userId, checkedIn }) => {
          const me = byUser.get(userId);
          if (!me) return new NotFoundException('Not registered');
          if (checkedIn && me.status && me.status !== 'active')
            return new BadRequestException('Inactive registration');
          if (checkedIn && t.teamsheetRequired && !me.hasSheet) {
            return new BadRequestException(
              userError(
                ApiErrorCode.TOURNAMENT_TEAMSHEET_REQUIRED,
                'Submit your teamsheet before checking in',
              ),
            );
          }
          const at = checkedIn ? timestamp : null;
          updates.set(me.id, at);
          return { success: true, checkedInAt: at?.toISOString() ?? null };
        });
        await tx.updateEntryFields(id, 'checkedInAt', updates);
        return results;
      }),
    45,
  );

  /**
   * Leaderboard self-submission: upsert the caller's own entry with a new
   * score + evidence line. Every submission drops back to unverified so an
   * admin re-validates it. Auto-registers while registration is open.
   */
  async submitScore(
    tournamentId: number,
    userId: number,
    score: number,
    meta?: string,
  ): Promise<Competitor> {
    const participantId = await this.repo.transaction(async (tx) => {
      const t = await tx.lockTournament(tournamentId);
      if (!t) throw new NotFoundException('Tournament not found');
      if (t.format !== 'leaderboard') {
        throw new BadRequestException('Not a leaderboard tournament');
      }
      if (t.status !== 'registration' && t.status !== 'live') {
        throw new BadRequestException('Submissions are closed');
      }

      let me = await tx.findParticipantByUser(tournamentId, userId);
      if (!me) {
        if (t.status !== 'registration' || !t.registrationOpen) {
          throw new ForbiddenException('Registration is closed');
        }
        if (t.startDate && new Date() >= t.startDate)
          throw new ForbiddenException('Registration is closed');
        if (
          t.eventId != null &&
          !(await tx.hasActiveEventMembership(t.eventId, userId))
        ) {
          throw new ForbiddenException(
            userError(
              ApiErrorCode.TOURNAMENT_EVENT_MEMBERSHIP_REQUIRED,
              'Join the event first',
            ),
          );
        }
        if (
          t.maxParticipants != null &&
          ((await tx.participantCounts([tournamentId])).get(tournamentId) ??
            0) >= t.maxParticipants
        ) {
          throw new ForbiddenException('Tournament is full');
        }
        const user = await tx.findUserBasic(userId);
        const id = await tx.addParticipant({
          tournamentId,
          kind: t.competitorKind,
          userId,
          name: user?.username || 'Jugador',
          avatar: user?.profilePicture ?? null,
        });
        me = await tx.findParticipant(id);
        if (!me) throw new NotFoundException('Participant not found');
      }

      if (me.status !== 'active')
        throw new ForbiddenException('Only active entrants can submit scores');
      await tx.updateParticipant(me.id, {
        score,
        meta: meta ?? null,
        verified: false,
      });
      return me.id;
    });
    return this.loadCompetitor(participantId);
  }

  /** Roster insert against a caller-supplied (possibly tx-scoped) repository. */
  private async insertRosterWith(
    repo: TournamentsRepository,
    participantId: number,
    roster?: RosterMemberDto[],
  ): Promise<void> {
    if (!roster?.length) return;
    const rows: (typeof boffMediaTournamentRoster.$inferInsert)[] = roster.map(
      (m) => ({
        participantId,
        userId: m.userId ?? null,
        name: m.name,
        role: m.role ?? null,
      }),
    );
    await repo.addRosterMembers(rows);
  }

  private async loadCompetitor(id: number): Promise<Competitor> {
    const p = await this.repo.findParticipant(id);
    if (!p) throw new NotFoundException('Participant not found');
    const roster =
      p.kind === 'team' ? await this.repo.listRoster([id]) : undefined;
    return toCompetitor(p, roster);
  }
}
