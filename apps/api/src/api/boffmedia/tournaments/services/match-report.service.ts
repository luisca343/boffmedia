import { reviewBatch, stopPreviews } from '../vgc-preview-pool';
import { sheetProblems, previewVgc } from '../teamsheet-validation';
import { WorkSlots } from '@api/_utils/read-batch';
import {
  Injectable,
  OnModuleDestroy,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { TournamentsRepository } from '../repositories/tournaments.repository';
import { EntryBatch } from './entry-batch';
import { MatchesService } from './matches.service';
import { TournamentNotificationsService } from './tournament-notifications.service';
import {
  Tournament,
  TournamentMatch,
  TournamentParticipant,
} from '@/_db/schema/BoffMediaTournaments';
import {
  effectiveBestOf,
  flipGames,
  gamesToScores,
  validGamesString,
  validVgcBo3,
} from '../match-report.util';
import { computeStandings, matchesForPhaseChain } from '../standings.util';
import type { TiebreakProfile } from '../tournaments.types';
import { parseTeamsheet, toCompetitor } from '../tournaments.mapper';
import { ProposeReportDto } from '../dto/propose-report.dto';
import { ConfirmReportDto } from '../dto/confirm-report.dto';
import { TeamsheetDto, TeamsheetMonDto } from '../dto/teamsheet.dto';
import { ApiErrorCode, userError } from '@/common/errors/user-error';
import {
  MatchDetail,
  MatchProposalView,
  MatchSideRecord,
} from '../entities/match-detail.entity';
import { MatchMessageView } from '../entities/match-message.entity';

// Fallback window when a tournament doesn't set its own `autoVerifyMinutes`.
const DEFAULT_AUTO_VERIFY_MINUTES = 10;

/**
 * How long an unchanged tournament's standings are reused. Short on purpose:
 * a new result changes the cache key anyway, so this only bounds the window in
 * which two identical polls both recompute.
 */
const STANDINGS_TTL_MS = 5_000;

type ViewerRole = 'top' | 'bot' | 'spectator' | 'admin';

@Injectable()
export class MatchReportService implements OnModuleDestroy {
  private readonly pendingMessages = new Set<Promise<void>>();

  async onModuleDestroy() {
    stopPreviews();
    await Promise.all(this.pendingMessages);
  }

  /** Shared across instances on purpose: one cache per process, not per request. */
  private static readonly standingsCache = new Map<
    string,
    { rows: ReturnType<typeof computeStandings>; expires: number }
  >();

  constructor(
    private readonly repo: TournamentsRepository,
    private readonly matches: MatchesService,
    private readonly notify: TournamentNotificationsService,
  ) {}

  // ── match page payload ────────────────────────────────────────────────────
  async getMatchDetail(
    slug: string,
    matchId: number,
    userId?: number,
    isAdmin: boolean | 'incident' = false,
  ): Promise<MatchDetail> {
    const t = await this.repo.findBySlug(slug);
    if (
      !t ||
      !(await this.repo.canViewEvent(t.eventId, userId, isAdmin === true))
    )
      throw new NotFoundException('Tournament not found');
    let match = await this.mustFindMatch(t.id, matchId);

    // Lazy auto-verify for THIS match (atomic claim — safe under concurrency).
    if (await this.settleExpiredForMatch(t, match)) {
      match = await this.mustFindMatch(t.id, matchId);
    }

    const participants = await this.repo.listParticipants(t.id);
    const cmap = new Map(participants.map((p) => [p.id, toCompetitor(p)]));
    const viewer =
      userId != null
        ? (participants.find((p) => p.userId === userId) ?? null)
        : null;
    const role = this.roleOf(
      match,
      viewer,
      isAdmin === true || (isAdmin === 'incident' && this.hasIncident(match)),
    );

    const phases = await this.repo.listPhases(t.id);
    const phase =
      match.phaseId != null
        ? (phases.find((p) => p.id === match.phaseId) ?? null)
        : null;
    const allMatches = await this.repo.listMatches(t.id);
    const chain = phase
      ? matchesForPhaseChain(phase.id, phases, allMatches)
      : allMatches;
    const rows = this.cachedStandings(
      t.id,
      phase?.id ?? null,
      participants.map((p) => p.id),
      chain,
      phase?.tiebreakProfile ?? 'points',
    );
    const recordOf = (pid: number | null): MatchSideRecord | null => {
      if (pid == null) return null;
      const r = rows.find((x) => x.participantId === pid);
      return r ? { w: r.w, d: r.d, l: r.l, pts: r.pts } : null;
    };

    const maxWinnersRound = Math.max(
      0,
      ...allMatches
        .filter((m) => m.phaseId === match.phaseId && m.bracket === 'winners')
        .map((m) => m.roundNumber),
    );
    const bestOf = effectiveBestOf(match, phase, t.bestOf, maxWinnersRound);

    // Open teamsheets — participants of this match only. The viewer's own is
    // sent back so the match page can show what they registered: by the time a
    // match exists the sheet is locked, so it is a read-only reminder.
    let opponentTeamsheet: TeamsheetMonDto[] | null = null;
    let viewerTeamsheet: TeamsheetMonDto[] | null = null;
    if (role === 'top' || role === 'bot') {
      const oppId =
        role === 'top' ? match.botParticipantId : match.topParticipantId;
      const opp = participants.find((p) => p.id === oppId);
      opponentTeamsheet = parseTeamsheet(opp);
      viewerTeamsheet = parseTeamsheet(viewer);
    }

    return {
      id: match.id,
      version: match.version,
      bracket: match.bracket,
      roundNumber: match.roundNumber,
      position: match.position,
      top:
        match.topParticipantId != null
          ? (cmap.get(match.topParticipantId) ?? null)
          : null,
      bot:
        match.botParticipantId != null
          ? (cmap.get(match.botParticipantId) ?? null)
          : null,
      g1: match.topScore,
      g2: match.botScore,
      status: match.status,
      winner:
        match.winnerParticipantId != null
          ? (cmap.get(match.winnerParticipantId) ?? null)
          : null,
      bestOf,
      scheduledAt: match.scheduledAt ? match.scheduledAt.toISOString() : null,
      proposalState: match.proposalState,
      tournamentId: t.id,
      slug: t.slug,
      tournamentName: t.name,
      phaseName: phase?.name ?? null,
      viewerRole: role,
      vgcBo3: !!t.vgcRegulation && bestOf === 3,
      topRecord: recordOf(match.topParticipantId),
      botRecord: recordOf(match.botParticipantId),
      proposal: this.proposalView(match, role, viewer),
      judgeRequestedAt: match.judgeRequestedAt
        ? match.judgeRequestedAt.toISOString()
        : null,
      opponentTeamsheet,
      viewerTeamsheet,
      champion:
        t.championParticipantId != null
          ? (cmap.get(t.championParticipantId) ?? null)
          : null,
    };
  }

  /**
   * Standings for the match page, memoised for a few seconds.
   *
   * The match page loads every participant, phase and match of the tournament
   * and recomputes full standings just to show two W-L records — and every
   * viewer polls it. The cache key includes the number of settled matches and
   * the latest `reportedAt`, so any new result invalidates it immediately;
   * the TTL only bounds how long an unchanged tournament is recomputed for.
   */
  private cachedStandings(
    tournamentId: number,
    phaseId: number | null,
    participantIds: number[],
    chain: TournamentMatch[],
    tiebreak: TiebreakProfile,
  ): ReturnType<typeof computeStandings> {
    let settled = 0;
    let latest = 0;
    for (const m of chain) {
      if (m.status !== 'completed' && m.status !== 'bye') continue;
      settled++;
      const at = m.reportedAt ? m.reportedAt.getTime() : 0;
      if (at > latest) latest = at;
    }
    const key = `${tournamentId}:${phaseId ?? 'none'}:${tiebreak}:${participantIds.length}:${settled}:${latest}`;
    const now = Date.now();
    const hit = MatchReportService.standingsCache.get(key);
    if (hit && hit.expires > now) return hit.rows;

    const rows = computeStandings(participantIds, chain, tiebreak);
    // Bounded: a busy server must not accumulate one entry per tournament per
    // result forever. Cheapest correct eviction — drop everything expired.
    if (MatchReportService.standingsCache.size > 256) {
      for (const [k, v] of MatchReportService.standingsCache) {
        if (v.expires <= now) MatchReportService.standingsCache.delete(k);
      }
    }
    MatchReportService.standingsCache.set(key, {
      rows,
      expires: now + STANDINGS_TTL_MS,
    });
    return rows;
  }

  // ── proposals ─────────────────────────────────────────────────────────────
  async propose(
    tournamentId: number,
    matchId: number,
    userId: number,
    dto: ProposeReportDto,
  ): Promise<{ success: boolean }> {
    const { t, match, phase, me, rival, maxWinnersRound } =
      await this.reportContext(tournamentId, matchId, userId);
    if (await this.settleExpiredForMatch(t, match))
      throw new BadRequestException('Match already resolved');
    if (match.status !== 'ready' && match.status !== 'live') {
      throw new BadRequestException('Match is not open for reporting');
    }
    if (phase && phase.status !== 'live') {
      throw new BadRequestException('Phase is not live');
    }

    const bestOf = effectiveBestOf(
      match,
      phase,
      t.bestOf ?? 1,
      Number(maxWinnersRound),
    );
    const valid =
      t.vgcRegulation && bestOf === 3
        ? validVgcBo3(dto.games, match.bracket === 'swiss')
        : validGamesString(dto.games, bestOf);
    if (!valid) {
      throw new BadRequestException(
        `Invalid result for a best-of-${bestOf} match`,
      );
    }

    const meIsTop = me.id === match.topParticipantId;
    const topGames = meIsTop ? dto.games : flipGames(dto.games);
    const { wins, losses } = gamesToScores(topGames);
    const now = new Date();
    const minutes = t.autoVerifyMinutes ?? DEFAULT_AUTO_VERIFY_MINUTES;
    const claimed = await this.repo.claimProposal(match, {
      proposedByParticipantId: me.id,
      proposedTopScore: wins,
      proposedBotScore: losses,
      proposedGames: topGames,
      proposedAt: now,
      proposalExpiresAt: new Date(now.getTime() + minutes * 60_000),
    });
    if (!claimed) {
      throw new BadRequestException(
        userError(
          ApiErrorCode.TOURNAMENT_PROPOSAL_ALREADY_EXISTS,
          'A proposal is already pending on this match',
        ),
      );
    }

    const myScores = gamesToScores(dto.games);
    await Promise.all([
      this.sysMessage(
        matchId,
        `${me.name} ha reportado ${myScores.wins}-${myScores.losses} a su favor`,
      ),
      rival?.userId != null
        ? this.notify.notifyProposal(t, match, rival.userId)
        : undefined,
    ]);
    return { success: true };
  }

  private readonly individualWrites = new WorkSlots(8);
  async confirm(
    tournamentId: number,
    matchId: number,
    userId: number,
    dto: ConfirmReportDto,
  ): Promise<{ success: boolean }> {
    const { t, match, phase, me, smallCut } = await this.reportContext(
      tournamentId,
      matchId,
      userId,
    );
    if (await this.settleExpiredForMatch(t, match)) {
      // Auto-verify beat the rival to it — confirming the same result is moot.
      if (dto.accept) return { success: true };
      throw new BadRequestException(
        userError(
          ApiErrorCode.TOURNAMENT_PROPOSAL_AUTO_VERIFIED,
          'The proposal was auto-verified by the expiry sweep',
        ),
      );
    }

    if (match.status === 'completed' || match.status === 'bye') {
      throw new BadRequestException('Match already resolved');
    }
    if (
      match.proposalState !== 'pending' ||
      match.proposedByParticipantId == null
    ) {
      throw new BadRequestException('No pending proposal on this match');
    }
    if (match.proposedByParticipantId === me.id) {
      throw new BadRequestException('The rival must verify, not the proposer');
    }
    // An upstream amend may have swapped a slot since the proposal was made.
    if (
      match.proposedByParticipantId !== match.topParticipantId &&
      match.proposedByParticipantId !== match.botParticipantId
    ) {
      await this.individualWrites.run(() => this.clearProposal(matchId));
      throw new BadRequestException(
        userError(
          ApiErrorCode.TOURNAMENT_PROPOSAL_INVALIDATED,
          'The proposal is no longer valid due to a match amendment',
        ),
      );
    }

    if (!dto.accept) {
      // Conditional: an admin report or an expiry sweep may have settled the
      // match between the reads above and this write.
      const disputed = await this.individualWrites.run(() =>
        this.repo.claimDispute(
          matchId,
          match.proposedByParticipantId!,
          new Date(),
        ),
      );
      if (!disputed) {
        throw new BadRequestException(
          userError(
            ApiErrorCode.TOURNAMENT_PROPOSAL_SETTLED_CONCURRENTLY,
            'The proposal was settled while you were disputing it',
          ),
        );
      }
      await this.sysMessage(
        matchId,
        `${me.name} ha disputado el resultado — un juez lo revisará`,
      );
      return { success: true };
    }

    if (
      match.topParticipantId == null ||
      match.botParticipantId == null ||
      match.proposedTopScore == null ||
      match.proposedBotScore == null
    )
      throw new BadRequestException('Incomplete proposal');
    if (
      match.bracket === 'swiss' &&
      !match.nextMatchId &&
      !match.loserNextMatchId &&
      phase?.finalsBestOf == null
    ) {
      await this.matches.confirmSwiss(match, phase?.bestOf ?? t.bestOf ?? 1);
    } else if (
      phase?.format === 'single' &&
      match.phaseId != null &&
      (match.bracket === 'winners' || match.bracket === 'third')
    ) {
      if (
        !(await this.repo.claimCutConfirmation(match, Number(smallCut) === 1))
      ) {
        throw new BadRequestException(
          userError(
            ApiErrorCode.TOURNAMENT_PROPOSAL_SETTLED_CONCURRENTLY,
            'The proposal or bracket changed before confirmation',
          ),
        );
      }
    } else {
      await this.individualWrites.run(() => this.finalizeProposal(t, match));
    }
    // The result is committed. A best-effort chat insert can now run
    // concurrently with the response. Bound outstanding work if chat stalls.
    const message = this.sysMessage(
      matchId,
      `Resultado verificado ${match.proposedTopScore}-${match.proposedBotScore} (confirmado por ambos jugadores)`,
    );
    if (this.pendingMessages.size >= 512) await message;
    else {
      this.pendingMessages.add(message);
      void message.then(() => this.pendingMessages.delete(message));
    }
    return { success: true };
  }

  /**
   * Lazy auto-verification sweep: settle every expired pending proposal of the
   * tournament. Called from generate/advance so stale proposals never block a
   * round gate. Atomic per-match claims make concurrent sweeps safe.
   */
  async settleExpiredProposals(tournamentId: number): Promise<void> {
    const now = new Date();
    const expired = await this.repo.listExpiredProposalMatches(
      tournamentId,
      now,
    );
    if (expired.length === 0) return;
    const t = await this.repo.findById(tournamentId);
    if (!t) return;
    for (const match of expired) {
      if (!(await this.repo.claimExpiredProposal(match.id, now))) continue;
      await this.finalizeClaimed(t, match);
    }
  }

  /** Single-match variant used by the match page + propose/confirm. */
  private async settleExpiredForMatch(
    t: Tournament | { id: number },
    match: TournamentMatch,
  ): Promise<boolean> {
    const now = new Date();
    if (
      match.proposalState !== 'pending' ||
      match.proposalExpiresAt == null ||
      match.judgeRequestedAt != null ||
      match.proposalExpiresAt >= now ||
      (match.status !== 'ready' && match.status !== 'live')
    ) {
      return false;
    }
    return this.individualWrites.run(async () => {
      if (!(await this.repo.claimExpiredProposal(match.id, now))) return false;
      const full = await this.repo.findById(t.id);
      if (full) await this.finalizeClaimed(full, match);
      return true;
    });
  }

  private async finalizeClaimed(
    t: Tournament,
    match: TournamentMatch,
  ): Promise<void> {
    // Proposal invalidated by a slot swap or missing scores → just drop it.
    if (
      match.proposedTopScore == null ||
      match.proposedBotScore == null ||
      (match.proposedByParticipantId !== match.topParticipantId &&
        match.proposedByParticipantId !== match.botParticipantId)
    ) {
      await this.clearProposal(match.id);
      return;
    }
    try {
      await this.finalizeProposal(t, match);
      await this.sysMessage(
        match.id,
        `Resultado auto-verificado ${match.proposedTopScore}-${match.proposedBotScore} (sin respuesta a tiempo)`,
      );
    } catch {
      // e.g. resolved concurrently by an admin — the proposal is already gone.
    }
  }

  /** Settle a match from its (validated) proposal + champion notification. */
  private async finalizeProposal(
    t: Pick<Tournament, 'id' | 'status'>,
    match: TournamentMatch,
  ): Promise<void> {
    await this.matches.report(t.id, match.id, {
      topScore: match.proposedTopScore!,
      botScore: match.proposedBotScore!,
    });
    const after = await this.repo.findById(t.id);
    if (
      after?.status === 'completed' &&
      after.championParticipantId != null &&
      t.status !== 'completed'
    ) {
      await this.notify.notifyChampion(after, after.championParticipantId);
    }
  }

  private async clearProposal(matchId: number): Promise<void> {
    await this.repo.updateMatch(matchId, {
      proposedByParticipantId: null,
      proposedTopScore: null,
      proposedBotScore: null,
      proposedGames: null,
      proposedAt: null,
      proposalExpiresAt: null,
      proposalState: null,
    });
  }

  // ── chat ──────────────────────────────────────────────────────────────────
  async listMessages(
    tournamentId: number,
    matchId: number,
    userId: number,
    isAdmin: boolean | 'incident',
    afterId = 0,
  ): Promise<MatchMessageView[]> {
    await this.assertChatAccess(tournamentId, matchId, userId, isAdmin);
    const rows = await this.repo.listMatchMessages(matchId, afterId);
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      authorUserId: r.authorUserId,
      authorName: r.authorName,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async postMessage(
    tournamentId: number,
    matchId: number,
    userId: number,
    isAdmin: boolean | 'incident',
    body: string,
  ): Promise<MatchMessageView> {
    const me = await this.assertChatAccess(
      tournamentId,
      matchId,
      userId,
      isAdmin,
    );
    const kind = me == null ? 'judge' : 'player'; // admin without a seat = judge
    const authorName =
      me?.name ?? (await this.repo.findUserBasic(userId))?.username ?? 'Juez';
    const id = await this.repo.addMatchMessage({
      matchId,
      authorUserId: userId,
      authorName,
      kind,
      body,
    });
    return {
      id,
      kind,
      authorUserId: userId,
      authorName,
      body,
      createdAt: new Date().toISOString(),
    };
  }

  async requestJudge(
    tournamentId: number,
    matchId: number,
    userId: number,
    isAdmin: boolean,
  ): Promise<{ success: boolean }> {
    const match = await this.mustFindMatch(tournamentId, matchId);
    const me = await this.assertChatAccess(
      tournamentId,
      matchId,
      userId,
      isAdmin,
    );
    if (
      !['ready', 'live'].includes(match.status) ||
      match.topParticipantId == null ||
      match.botParticipantId == null
    )
      throw new BadRequestException('Match is not open');
    if (match.judgeRequestedAt != null) return { success: true };
    if (match.proposalState == null && match.proposedByParticipantId != null)
      throw new BadRequestException('Settlement in progress');
    if (!(await this.repo.requestJudgeOnce(match))) {
      const current = await this.mustFindMatch(tournamentId, matchId);
      if (
        !current.judgeRequestedAt ||
        !['ready', 'live'].includes(current.status)
      )
        throw new BadRequestException('Match changed');
      return { success: true };
    }
    await this.sysMessage(
      matchId,
      `${me?.name ?? 'Un juez'} ha solicitado un juez para esta mesa`,
    );
    return { success: true };
  }

  // ── teamsheet ─────────────────────────────────────────────────────────────
  async setTeamsheet(
    tournamentId: number,
    userId: number,
    dto: TeamsheetDto,
  ): Promise<{ success: boolean; warnings?: string[] | null }> {
    const result = await this.sheets.submit(tournamentId, {
      userId,
      sheet: dto.mons.length ? JSON.stringify(dto.mons) : null,
    });
    if (!result.regulation || !dto.mons.length) return { success: true };
    // Review and persistence overlap, but never wait on the simulator under lock.
    const reviews = await result.reviews;
    if (reviews) return { success: true, warnings: reviews[result.index] };
    try {
      return {
        success: true,
        warnings: previewVgc(result.regulation, dto.mons).problems,
      };
    } catch {
      return { success: true, warnings: null };
    }
  }

  private readonly sheets = new EntryBatch<
    { userId: number; sheet: string | null },
    {
      regulation?: string | null;
      reviews: ReturnType<typeof reviewBatch>;
      index: number;
    }
  >(
    (id, items, collect) =>
      this.repo.transaction(async (tx) => {
        const t = await tx.lockTournament(id);
        collect();
        if (!t || t.deletedAt)
          throw new NotFoundException('Tournament not found');
        if (!['draft', 'registration'].includes(t.status))
          throw new BadRequestException(
            userError(
              ApiErrorCode.TOURNAMENT_TEAMSHEET_LOCKED,
              'Teamsheets are locked once the tournament starts',
            ),
          );
        const reviews = t.vgcRegulation
          ? reviewBatch(
              t.vgcRegulation,
              items.map((x) => x.sheet),
            )
          : undefined;
        const rows = await tx.sheetSeats(
          id,
          items.map((x) => x.userId),
        );
        const byUser = new Map(rows.map((p) => [p.userId, p]));
        const updates = new Map<number, string | null>();
        const results = items.map(({ userId, sheet }, index) => {
          const player = byUser.get(userId);
          const pid = player?.id;
          if (pid == null)
            return new NotFoundException('Not registered in this tournament');
          if (player?.status !== 'active')
            return new BadRequestException('Inactive registration');
          if (!sheet && t.teamsheetRequired && player.checkedInAt)
            return new BadRequestException(
              'Cancel check-in before removing the team',
            );
          if (sheet) {
            const problems = sheetProblems(
              JSON.parse(sheet),
              t.teamsheetRequired || !!t.vgcRegulation,
              !!t.vgcRegulation,
            );
            if (problems.length) return new BadRequestException(problems);
          }
          updates.set(pid, sheet);
          return { reviews, index, regulation: t.vgcRegulation };
        });
        await tx.updateEntryFields(id, 'teamsheet', updates);
        return results;
      }),
    45,
  );

  // ── helpers ───────────────────────────────────────────────────────────────
  private hasIncident(match: TournamentMatch) {
    return (
      (match.status === 'ready' || match.status === 'live') &&
      (match.judgeRequestedAt != null || match.proposalState === 'disputed')
    );
  }

  private roleOf(
    match: TournamentMatch,
    viewer: TournamentParticipant | null,
    isAdmin: boolean,
  ): ViewerRole {
    if (viewer && viewer.id === match.topParticipantId) return 'top';
    if (viewer && viewer.id === match.botParticipantId) return 'bot';
    return isAdmin ? 'admin' : 'spectator';
  }

  private proposalView(
    match: TournamentMatch,
    role: ViewerRole,
    viewer: TournamentParticipant | null,
  ): MatchProposalView | null {
    if (
      match.proposalState == null ||
      match.proposedByParticipantId == null ||
      match.proposedGames == null
    ) {
      return null;
    }
    // An unconfirmed proposal is not a result yet: only the two players and a
    // judge may read it. The match page is @OptionalAuth, so without this a
    // spectator (or the winner's next-round rival) learns the games and score
    // before the opponent has verified them.
    if (role === 'spectator') return null;
    return {
      byParticipantId: String(match.proposedByParticipantId),
      mine: viewer != null && viewer.id === match.proposedByParticipantId,
      games:
        role === 'bot' ? flipGames(match.proposedGames) : match.proposedGames,
      topScore: match.proposedTopScore ?? 0,
      botScore: match.proposedBotScore ?? 0,
      state: match.proposalState,
      expiresAt: (match.proposalExpiresAt ?? new Date()).toISOString(),
    };
  }

  private async sysMessage(matchId: number, body: string): Promise<void> {
    try {
      await this.repo.addSystemMessage(matchId, body);
    } catch {
      // chat is best-effort
    }
  }

  /** The caller's own participant, required to be one of the match's two seats. */
  private async reportContext(
    tournamentId: number,
    matchId: number,
    userId: number,
  ) {
    const row = await (this.repo.pendingReport?.take(userId, matchId) ??
      this.repo.reportContext(matchId));
    if (!row || row.match.tournamentId !== tournamentId)
      throw new NotFoundException('Match not found');
    const me =
      row.top?.userId === userId
        ? row.top
        : row.bot?.userId === userId
          ? row.bot
          : null;
    if (!me) throw new ForbiddenException('You are not a player of this match');
    if (
      [row.top, row.bot].some(
        (p) => p && ['withdrew', 'disqualified', 'dropped'].includes(p.status),
      )
    )
      throw new BadRequestException('A judge must resolve this match');
    return { ...row, me, rival: me === row.top ? row.bot : row.top };
  }
  /** Chat access: one of the two players (returned) or an admin (null). */
  private async assertChatAccess(
    tournamentId: number,
    matchId: number,
    userId: number,
    isAdmin: boolean | 'incident',
  ): Promise<TournamentParticipant | null> {
    const me = await this.repo.findParticipantByUser(tournamentId, userId);
    const match = await this.mustFindMatch(tournamentId, matchId);
    const isPlayer =
      me != null &&
      (me.id === match.topParticipantId || me.id === match.botParticipantId);
    if (isPlayer) return me;
    if (isAdmin === true) return null;
    if (isAdmin === 'incident' && this.hasIncident(match)) {
      const t = await this.repo.findById(tournamentId);
      if (t && (await this.repo.canViewEvent(t.eventId, userId, false)))
        return null;
    }
    throw new ForbiddenException('Chat is restricted to the two players');
  }

  private async mustFindMatch(
    tournamentId: number,
    matchId: number,
  ): Promise<TournamentMatch> {
    const match = await this.repo.findMatch(matchId);
    if (!match || match.tournamentId !== tournamentId) {
      throw new NotFoundException('Match not found');
    }
    return match;
  }
}
