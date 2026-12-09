import { and, eq, sql } from 'drizzle-orm';
import {
  boffMediaEventParticipants,
  boffMediaEvents,
  boffMediaGames,
  boffMediaParticipants,
} from '../../_db/schema/BoffMediaEvents';
import {
  boffMediaForumCategories,
  boffMediaForumPosts,
  boffMediaForumThreads,
  boffMediaForumVotes,
} from '../../_db/schema/BoffMediaForum';
import {
  boffMediaTournamentParticipants,
  boffMediaTournaments,
  TOURNAMENT_FORMAT,
  TOURNAMENT_STATUS,
} from '../../_db/schema/BoffMediaTournaments';
import {
  gobiernoBitacora,
  gobiernoPatrullaOficiales,
  gobiernoPatrullas,
  gobiernoZonas,
} from '../../_db/schema/SmartRotomGobierno';
import { CATEGORIES } from '../forum-categories';
import type { Player } from './players';
import { ensureId, type SeedTransaction } from './rows';

const icon = '/boffmedia/img/profile.png';
const DAY = 86_400_000;

const THREADS = [
  {
    title: 'Expedición al faro de Puerto Wingull',
    body: 'Salimos desde el centro Pokémon el sábado. Llevad Poké Balls y dejad un hueco libre en el equipo.',
    reply: 'Me apunto. Llevaré un mapa de la vuelta.',
  },
  {
    title: 'Bocetos del cartel de la Copa del Puerto',
    body: 'Hay dos propuestas para el cartel. Una usa el faro y la otra el embarcadero.',
    reply: 'Voto por el faro. Desde lejos se lee mejor la fecha.',
  },
  {
    title: '¿Dónde está el puesto de Janet?',
    body: 'Acabo de volver al servidor y el puesto ya no está junto al centro Pokémon.',
    reply:
      'Se trasladó al primer puesto del mercado, junto a la entrada del puerto.',
  },
];

export async function seedPlatform(tx: SeedTransaction, players: Player[]) {
  const gameTitle = 'Pixelmon';
  const gameId = await ensureId(
    tx,
    boffMediaGames,
    eq(boffMediaGames.title, gameTitle),
    { title: gameTitle, icon, description: 'Aventuras y combates en Teras.' },
  );
  const now = new Date();
  const events = [
    {
      title: 'Expedición de Puerto Wingull',
      status: 'active',
      start: -1,
      end: 4,
    },
    { title: 'Copa del Puerto Wingull', status: 'upcoming', start: 5, end: 6 },
    {
      title: 'Jornada de capturas de Gansolia',
      status: 'completed',
      start: -12,
      end: -11,
    },
  ] as const;
  const eventIds: number[] = [];
  for (const event of events) {
    eventIds.push(
      await ensureId(
        tx,
        boffMediaEvents,
        eq(boffMediaEvents.title, event.title),
        {
          title: event.title,
          gameId,
          icon,
          description: 'Actividad de la comunidad de Teras.',
          status: event.status,
          type: 'event',
          visibility: 'public',
          startDate: new Date(now.getTime() + event.start * DAY),
          endDate: new Date(now.getTime() + event.end * DAY),
        },
      ),
    );
  }
  const slug = 'copa-puerto-wingull-qa';
  const tournamentId = await ensureId(
    tx,
    boffMediaTournaments,
    eq(boffMediaTournaments.slug, slug),
    {
      slug,
      name: 'Copa del Puerto Wingull',
      gameId,
      eventId: eventIds[1],
      format: TOURNAMENT_FORMAT.SINGLE,
      status: TOURNAMENT_STATUS.REGISTRATION,
      registrationOpen: true,
      maxParticipants: 32,
      bestOf: 3,
      icon,
      description: 'Torneo de fin de semana en el puerto.',
      rules: 'Eliminación directa al mejor de tres.',
      startDate: new Date(now.getTime() + 5 * DAY),
      endDate: new Date(now.getTime() + 6 * DAY),
    },
  );
  for (const [index, player] of players.entries()) {
    const { userId, name } = player;
    const participantId = await ensureId(
      tx,
      boffMediaParticipants,
      eq(boffMediaParticipants.userId, userId),
      { userId, nickname: name },
    );
    await tx
      .insert(boffMediaEventParticipants)
      .values({
        participantId,
        eventId: eventIds[index % events.length],
        status: index % 4 ? 'confirmed' : 'registered',
      })
      .onDuplicateKeyUpdate({ set: { participantId: sql`participant_id` } });
    if (index < 12)
      await tx
        .insert(boffMediaTournamentParticipants)
        .values({
          tournamentId,
          userId,
          name,
          seed: index + 1,
        })
        .onDuplicateKeyUpdate({ set: { tournamentId: sql`tournament_id` } });
  }

  const general = CATEGORIES.find(({ slug }) => slug === 'general')!;
  const categoryId = await ensureId(
    tx,
    boffMediaForumCategories,
    eq(boffMediaForumCategories.slug, general.slug),
    general,
  );
  for (const [index, topic] of THREADS.entries()) {
    const author = players[index + 4];
    const reader = players[index + 10];
    const threadId = await ensureId(
      tx,
      boffMediaForumThreads,
      and(
        eq(boffMediaForumThreads.categoryId, categoryId),
        eq(boffMediaForumThreads.title, topic.title),
      )!,
      {
        categoryId,
        title: topic.title,
        userId: author.userId,
        pinned: index === 0,
        solved: index === 2,
        replyCount: 1,
        voteCount: 1,
        viewCount: 19 + index * 6,
        lastPostAt: now,
        lastPostUserId: reader.userId,
      },
    );
    for (const post of [
      { userId: author.userId, body: topic.body, isSolution: false },
      { userId: reader.userId, body: topic.reply, isSolution: index === 2 },
    ]) {
      await ensureId(
        tx,
        boffMediaForumPosts,
        and(
          eq(boffMediaForumPosts.threadId, threadId),
          eq(boffMediaForumPosts.userId, post.userId),
          eq(boffMediaForumPosts.body, post.body),
        )!,
        { threadId, ...post },
      );
    }
    await tx
      .insert(boffMediaForumVotes)
      .values({ threadId, userId: reader.userId })
      .onDuplicateKeyUpdate({ set: { threadId: sql`thread_id` } });
  }
}

export async function seedGobierno(tx: SeedTransaction, players: Player[]) {
  const town = 'Puerto Wingull';
  const name = 'Embarcadero y mercado';
  await ensureId(
    tx,
    gobiernoZonas,
    and(eq(gobiernoZonas.town, town), eq(gobiernoZonas.name, name))!,
    {
      town,
      name,
      kind: 'comercio',
      description: 'Zona comercial junto a la terminal del ferry.',
    },
  );
  const label = 'Ronda del embarcadero';
  const patrullaId = await ensureId(
    tx,
    gobiernoPatrullas,
    eq(gobiernoPatrullas.label, label),
    { label, fromTime: '18:00', toTime: '20:00', zone: town, status: 'rest' },
  );
  for (const index of [4, 8, 16]) {
    const { uuid } = players[index];
    await ensureId(
      tx,
      gobiernoPatrullaOficiales,
      and(
        eq(gobiernoPatrullaOficiales.patrullaId, patrullaId),
        eq(gobiernoPatrullaOficiales.uuid, uuid),
      )!,
      { patrullaId, uuid },
    );
  }
  const text =
    'Ronda terminada. La caja de bayas extraviada se entregó en el puesto de información.';
  await ensureId(
    tx,
    gobiernoBitacora,
    and(
      eq(gobiernoBitacora.patrullaId, patrullaId),
      eq(gobiernoBitacora.text, text),
    )!,
    { patrullaId, uuid: players[16].uuid, text, tone: 'info' },
  );
}
