import { WorkSlots } from '@api/_utils/read-batch';
import { OutboxRepository } from '@api/outbox/repositories/outbox.repository';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type { MySql2Database } from 'drizzle-orm/mysql2';
import {
  boffMediaTournamentMatches as m,
  boffMediaTournamentParticipants as participants,
  boffMediaTournamentPhases as p,
  boffMediaTournaments as t,
  type TournamentMatch as Match,
} from '@/_db/schema/BoffMediaTournaments';

type Database = MySql2Database<Record<string, never>>;

function unchanged(current: Match, expected: Match) {
  return (
    (current.status === 'ready' || current.status === 'live') &&
    current.proposalState === 'pending' &&
    current.version === expected.version &&
    current.topParticipantId === expected.topParticipantId &&
    current.botParticipantId === expected.botParticipantId &&
    current.proposedByParticipantId === expected.proposedByParticipantId &&
    current.proposedTopScore === expected.proposedTopScore &&
    current.proposedBotScore === expected.proposedBotScore &&
    current.proposedGames === expected.proposedGames &&
    current.proposedAt?.getTime() === expected.proposedAt?.getTime() &&
    current.bracket === expected.bracket &&
    current.nextMatchId === expected.nextMatchId &&
    current.loserNextMatchId === expected.loserNextMatchId
  );
}

// Only the transaction's private, locked rows are mutated. Each proposal can
// win once, even when two requests carry the same snapshot in the same batch.
export function resolveCut(
  locked: Match[],
  requests: Match[],
  base: number,
  finals: number | null,
) {
  const rows = new Map(locked.map((row) => [row.id, row]));
  const changed = new Set<Match>(),
    ready: Match[] = [];
  let final: Match | undefined,
    closing = false;

  function advance(
    id: number | null,
    slot: Match['nextMatchSlot'],
    participant: number,
  ) {
    if (id == null && slot == null) return;
    const dest = id != null ? rows.get(id) : undefined;
    const field = slot === 'top' ? 'topParticipantId' : 'botParticipantId';
    if (
      !dest ||
      !slot ||
      dest.status !== 'pending' ||
      dest.proposalState != null ||
      dest[field] != null
    )
      throw new Error('Invalid cut destination');
    dest[field] = participant;
    changed.add(dest);
    if (dest.topParticipantId != null && dest.botParticipantId != null) {
      dest.status = 'ready';
      ready.push(dest);
    }
  }

  const outcomes = requests.map((expected) => {
    const row = rows.get(expected.id);
    if (!row || !unchanged(row, expected)) return false;
    const {
      topParticipantId: top,
      botParticipantId: bot,
      proposedTopScore: a,
      proposedBotScore: b,
    } = row;
    const decisive = row.bracket === 'winners' && row.nextMatchId == null;
    const majority = Math.ceil((decisive ? (finals ?? base) : base) / 2);
    if (
      top == null ||
      bot == null ||
      a == null ||
      b == null ||
      a === b ||
      Math.min(a, b) < 0 ||
      Math.max(a, b) !== majority ||
      (row.proposedByParticipantId !== top &&
        row.proposedByParticipantId !== bot)
    )
      return false;
    row.status = 'completed';
    row.winnerParticipantId = a > b ? top : bot;
    changed.add(row);
    advance(row.nextMatchId, row.nextMatchSlot, row.winnerParticipantId);
    advance(row.loserNextMatchId, row.loserNextMatchSlot, a > b ? bot : top);
    if (decisive) final = row;
    if (decisive || row.bracket === 'third') closing = true;
    return true;
  });
  const complete =
    closing &&
    locked.every((row) => row.status === 'completed' || row.status === 'bye');
  return { outcomes, changed: [...changed], ready, final, complete };
}

export class CutConfirmations {
  private readonly slots = new WorkSlots(4);
  private readonly pending = new Map<
    number,
    {
      requests: Match[];
      result: Promise<boolean[]>;
    }
  >();
  constructor(private readonly db: Database) {}

  async confirm(match: Match, smallCut = false) {
    const phaseId = match.phaseId!;
    let batch = this.pending.get(phaseId);
    if (!batch) {
      const requests: Match[] = [];
      const detach = () => {
        if (this.pending.get(phaseId)?.requests === requests)
          this.pending.delete(phaseId);
      };
      // Only acknowledge after COMMIT. Partial lock sets must be frozen
      // before SELECT. A podium read already locks every row of this phase.
      const result = Promise.resolve()
        .then(() =>
          this.slots.run(() =>
            this.db.transaction(async (tx) => {
              return this.apply(tx, phaseId, requests, detach, smallCut);
            }),
          ),
        )
        .finally(detach);
      batch = { requests, result };
      this.pending.set(phaseId, batch);
    }
    const index = batch.requests.push(match) - 1;
    if (batch.requests.length === 64) this.pending.delete(phaseId);
    const outcomes = await batch.result;
    return outcomes[index];
  }

  private async apply(
    tx: Database,
    phaseId: number,
    requests: Match[],
    detach: () => void,
    smallCut: boolean,
  ) {
    const tournamentId = requests[0].tournamentId;
    const fullPhase =
      smallCut || requests.some((row) => row.nextMatchId == null);
    if (!fullPhase) detach();
    const ids = new Set<number>();
    for (const row of requests) {
      ids.add(row.id);
      if (row.nextMatchId != null) ids.add(row.nextMatchId);
      if (row.loserNextMatchId != null) ids.add(row.loserNextMatchId);
    }
    // Lock small cuts or the podium together. Lock the tournament first
    // just like admin settlements, so final and bronze see each other's commit.
    const top = alias(participants, 'cutTop'),
      bot = alias(participants, 'cutBot');
    const later = alias(p, 'laterPhase');
    const rows = await tx
      .select({
        match: m,
        topUser: top.userId,
        botUser: bot.userId,
        name: t.name,
        slug: t.slug,
        champion: t.championParticipantId,
        bestOf: sql<number>`coalesce(${p.bestOf},${t.bestOf},1)`,
        finals: p.finalsBestOf,
        last: fullPhase
          ? sql<number>`not exists (select 1 from ${p} as laterPhase where ${later.tournamentId}=${t.id} and ${later.phaseOrder}>${p.phaseOrder})`
          : sql<number>`0`,
      })
      .from(t)
      .innerJoin(p, and(eq(p.tournamentId, t.id), eq(p.id, phaseId)))
      .innerJoin(m, and(eq(m.phaseId, p.id), eq(m.tournamentId, t.id)))
      .leftJoin(
        top,
        and(eq(top.id, m.topParticipantId), eq(top.tournamentId, t.id)),
      )
      .leftJoin(
        bot,
        and(eq(bot.id, m.botParticipantId), eq(bot.tournamentId, t.id)),
      )
      .where(
        and(
          eq(t.id, tournamentId),
          isNull(t.deletedAt),
          eq(p.format, 'single'),
          eq(p.status, 'live'),
          fullPhase ? undefined : inArray(m.id, [...ids]),
        ),
      )
      .orderBy(m.id)
      .for('update');
    // A concurrent request for a fully locked phase can join here. Its
    // snapshot is checked against the same locked rows as the first request.
    if (fullPhase) detach();
    const info = rows[0];
    if (!info) return requests.map(() => false);
    const users = new Map<number, number>();
    for (const { match, topUser, botUser } of rows) {
      if (match.topParticipantId != null && topUser != null)
        users.set(match.topParticipantId, topUser);
      if (match.botParticipantId != null && botUser != null)
        users.set(match.botParticipantId, botUser);
    }

    const { changed, outcomes, ready, final, complete } = resolveCut(
      rows.map((r) => r.match),
      requests,
      info.bestOf,
      info.finals,
    );
    if (!changed.length) return outcomes;
    await writeCut(tx, changed);
    const champion = final?.winnerParticipantId ?? info.champion;
    if (complete && info.last) {
      const [result] =
        await tx.execute(sql`update ${t} join ${p} on ${p.tournamentId}=${t.id}
         set ${p.status}='completed', ${t.status}='completed', ${t.championParticipantId}=${champion}
         where ${t.id}=${tournamentId} and ${p.id}=${phaseId}`);
      if (result.affectedRows !== 2) throw new Error('Incomplete cut closure');
    } else if (complete) {
      await tx.update(p).set({ status: 'completed' }).where(eq(p.id, phaseId));
    } else if (final && info.last) {
      await tx
        .update(t)
        .set({ championParticipantId: champion })
        .where(eq(t.id, tournamentId));
    }

    const link = '/torneos/' + info.slug;
    const notices: (Record<string, unknown> & { dedupeKey?: string })[] = [];
    for (const row of ready) {
      for (const seat of [row.topParticipantId, row.botParticipantId]) {
        const userId = users.get(seat!);
        if (userId != null)
          notices.push({
            userId,
            type: 'tournament',
            title: 'Tu partida está lista',
            body: info.name,
            link: link + '/partida/' + row.id,
          });
      }
    }
    if (complete && info.last && champion != null) {
      const userId = users.get(champion);
      if (userId != null)
        notices.push({
          userId,
          type: 'tournament',
          title: '¡Has ganado el torneo!',
          body: info.name,
          link,
          dedupeKey: `t:${tournamentId}:champion:${userId}`,
        });
    }
    await new OutboxRepository(tx).enqueueBatch('notification:create', notices);
    return outcomes;
  }
}

// All these rows are locked. Write both seats of a shared successor once.
// Only source matches get scores, version bumps and proposal resets.
async function writeCut(db: Database, changed: Match[]) {
  const sources = changed
    .filter((r) => r.status === 'completed')
    .map((r) => r.id);
  const confirmed = inArray(m.id, sources);
  const column = (
    key:
      | 'status'
      | 'topParticipantId'
      | 'botParticipantId'
      | 'winnerParticipantId',
  ) =>
    sql`case ${m.id} ${sql.join(
      changed.map((row) => sql`when ${row.id} then ${row[key]}`),
      sql` `,
    )} end`;
  const [result] = await db
    .update(m)
    .set({
      topParticipantId: column('topParticipantId'),
      botParticipantId: column('botParticipantId'),
      status: column('status'),
      winnerParticipantId: column('winnerParticipantId'),
      topScore: sql`if(${confirmed},${m.proposedTopScore},${m.topScore})`,
      botScore: sql`if(${confirmed},${m.proposedBotScore},${m.botScore})`,
      reportedAt: sql`if(${confirmed},current_timestamp,${m.reportedAt})`,
      version: sql`if(${confirmed},${m.version}+1,${m.version})`,
      proposedByParticipantId: null,
      proposedTopScore: null,
      proposedBotScore: null,
      proposedAt: null,
      proposalExpiresAt: null,
      proposedGames: null,
      proposalState: null,
      judgeRequestedAt: null,
    })
    .where(
      inArray(
        m.id,
        changed.map((r) => r.id),
      ),
    );
  if (result.affectedRows !== changed.length)
    throw new Error('Incomplete cut settlement');
}
