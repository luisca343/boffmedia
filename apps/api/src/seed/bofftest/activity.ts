import { and, eq, or, sql } from 'drizzle-orm';
import {
  rotomArcadeStreaks,
  rotomInventory,
  rotomReplays,
  rotomUserAchievements,
  rotomUserReplays,
} from '../../_db/schema/SmartRotom';
import {
  rotomChatMembers,
  rotomChatMessageReads,
  rotomChatMessages,
  rotomChats,
} from '../../_db/schema/SmartRotomChat';
import {
  NEWS_SECTIONS,
  rotomDocuments,
  rotomNews,
  rotomNewsComments,
  rotomNoteFolders,
  rotomUserDocuments,
} from '../../_db/schema/SmartRotomDocuments';
import { pokedexRegistry } from '../../_db/schema/SmartRotomPokedex';
import {
  rookerBookmarks,
  rookerFollows,
  rookerHashtags,
  rookerPosts,
  rookerReactions,
  rookerRetrinos,
} from '../../_db/schema/SmartRotomRooker';
import { ChatType } from '../../api/smartrotom/chatapp/dto/chat.dto';
import { PASAPORTE_BADGES } from '../pasaporte-badges';
import { seedChatWidgets } from './chat-widgets';
import articles from './furret-articles';
import inventory from './inventory';
import replays from './replays';
import { directDialogue, groupDialogue } from './roster-dialogue';
import { text as chatText } from './social-media';
import type { Player } from './players';
import { ensureId, type SeedTransaction } from './rows';

const FIELD_NOTES = [
  'El Furret del sendero vuelve al puente al caer la tarde.',
  'Dejé tres Poké Balls en el cofre del centro Pokémon.',
  'La siguiente ronda se juega en la plaza del puerto.',
  'Me falta revisar el equipo antes de salir hacia Gansolia.',
  'En la ruta del faro encontré dos bayas y un Wingull.',
  'El club de dibujo queda el domingo junto al embarcadero.',
  'Faltan dos sellos para terminar el recorrido de Narukami.',
  'El puesto de Janet abre después del primer ferry.',
];

const GROUPS = [
  {
    name: 'Gremio Aventureros',
    members: [8, 10, 11, 13, 17, 18],
    dialogue: [
      '¿Quién se apunta a buscar la señal del faro?',
      'Voy con repelentes. Os espero junto al centro Pokémon.',
      'Traigo un mapa con el sendero de vuelta marcado.',
      'Encontré la señal al otro lado del puente.',
      'Ya estamos todos de vuelta. Mañana comparto el mapa.',
      'Perfecto, guardo las coordenadas para la próxima salida.',
    ],
  },
  {
    name: 'Policía de Puerto Wingull',
    members: [4, 8, 16],
    dialogue: [
      'Empiezo la ronda por el embarcadero.',
      'La entrada del mercado está despejada. Voy hacia el faro.',
      'Avisadme al volver y cierro el parte.',
      'Ronda terminada. Solo encontramos una caja de bayas extraviada.',
    ],
  },
  {
    name: 'Taller de Artistas',
    members: [4, 6, 5, 14],
    dialogue: [
      'Subí dos bocetos para el cartel del torneo.',
      'El Furret del segundo me gusta más. Le daría espacio a la cola.',
      'Lo reservamos para la portada. ¿Quién se encarga del color?',
      'Lo hago yo. Os paso la versión final mañana.',
    ],
  },
  {
    name: 'Equipo Rocket de Teras',
    members: [7, 9, 15],
    dialogue: [
      'Para la partida de rol, ¿quién interpreta al guardia del puesto?',
      'Yo hago de guardia. La escena empieza al llegar el ferry.',
      'Vale, llevo un Meowth como compañero de escena.',
      'Cerramos ahí la sesión. La próxima seguimos desde el puerto.',
    ],
  },
  {
    name: 'Redacción de Furret Today',
    members: [5, 2, 6, 1, 0],
    widgets: 'group',
    dialogue: [
      'He dejado el artículo del Sudowoodo listo para revisar.',
      'Corrijo el pie de foto en cuanto vuelva de la ruta.',
      'El dibujo de portada ya está terminado.',
      'Con eso podemos cerrar el número. Gracias a todos.',
    ],
  },
];

const DIRECT_THREADS = [
  [
    '¿Llegas al embarcadero antes del ferry?',
    'Sí. Llevo el mapa y las bayas que faltaban.',
    'Te guardo sitio cerca de la escalera.',
    'Ya estoy aquí. Podemos salir.',
  ],
  [
    '¿Te sobran Poké Balls para la ruta?',
    'Tengo cinco en el cofre del centro Pokémon.',
    'Cojo dos y te las devuelvo al volver.',
    'Sin prisa. Cuéntame si ves al Furret.',
  ],
  [
    '¿Entrenamos para la liga después de comer?',
    'Puedo a las seis. Quiero probar el equipo nuevo.',
    'Reservo la pista pequeña.',
    'Perfecto. Llevaré también el equipo anterior.',
  ],
  [
    'El puesto del mercado ya tiene el cartel nuevo.',
    'Lo vi al pasar. ¿Quién dibujó al Wingull?',
    'Prima hizo el boceto y Hammer lo pintó.',
    'Les escribo luego para darles las gracias.',
  ],
];

export async function seedFurret(tx: SeedTransaction, players: Player[]) {
  // Keep the imported edition separate from the preview's issues 4 and 5.
  const issue = 1;
  for (const [index, article] of articles.entries()) {
    const category = NEWS_SECTIONS.find((value) => value === article.category);
    if (!category)
      throw new Error('Unknown Furret Today category: ' + article.category);
    const newsId = await ensureId(
      tx,
      rotomNews,
      eq(rotomNews.title, article.title),
      {
        ...article,
        category,
        issue: article.published ? issue : null,
        author: 'Redacción de Furret Today',
        authorRole: 'Archivo de la redacción',
        createdAt: new Date(article.createdAt),
        updatedAt: new Date(article.updatedAt),
      },
    );
    if (article.published) {
      const reader = players[index + 1];
      const body = 'Guardado para leerlo durante el viaje al puerto.';
      await ensureId(
        tx,
        rotomNewsComments,
        and(
          eq(rotomNewsComments.newsId, newsId),
          eq(rotomNewsComments.uuid, reader.uuid),
          eq(rotomNewsComments.body, body),
        )!,
        { newsId, uuid: reader.uuid, body },
      );
    }
  }
}

export async function seedPlayerActivity(
  tx: SeedTransaction,
  players: Player[],
) {
  const species = [
    25, 27, 37, 54, 129, 133, 161, 162, 183, 194, 215, 280, 278, 300, 333, 359,
    403, 425, 906,
  ];
  for (const [index, player] of players.entries()) {
    const { uuid, name } = player;
    const next = players[(index + 1) % players.length];
    const text = FIELD_NOTES[index % FIELD_NOTES.length];
    const folderName = 'Cuaderno de Puerto Wingull';
    const folderId = await ensureId(
      tx,
      rotomNoteFolders,
      and(
        eq(rotomNoteFolders.uuid, uuid),
        eq(rotomNoteFolders.name, folderName),
      )!,
      { uuid, name: folderName, color: index % 2 ? 'info' : 'primary' },
    );
    for (const note of [
      {
        title: 'Apuntes de ruta',
        content: '<p>' + text + '</p>',
        pinned: true,
      },
      {
        title: 'Preparativos del fin de semana',
        content:
          '<p>Revisar el mapa y pasar por el mercado antes del ferry.</p>',
        pinned: false,
      },
    ]) {
      const documentId = await ensureId(
        tx,
        rotomDocuments,
        and(
          eq(rotomDocuments.folderId, folderId),
          eq(rotomDocuments.title, note.title),
        )!,
        { ...note, folderId, type: 0 },
      );
      await tx
        .insert(rotomUserDocuments)
        // The player wrote these notes, so they own them (the column defaults to editor).
        .values({ uuid, documentId, role: 'owner' })
        .onDuplicateKeyUpdate({ set: { role: 'owner' } });
    }

    const catches = Array.from({ length: 3 + (index % 5) }, (_, slot) => ({
      uuid,
      pokemonId: species[(index + slot) % species.length],
      formId: 'base',
      paletteId: slot === 0 && index % 4 === 0 ? 'shiny' : 'none',
      seenAt: new Date('2026-05-25T13:00:00Z'),
      caughtAt: slot === 1 ? null : new Date('2026-05-26T14:00:00Z'),
    }));
    await tx
      .insert(pokedexRegistry)
      .values(catches)
      .onDuplicateKeyUpdate({ set: { uuid: sql`uuid` } });
    const [capture] = await tx
      .select({ id: pokedexRegistry.id, caughtAt: pokedexRegistry.caughtAt })
      .from(pokedexRegistry)
      .where(
        and(
          eq(pokedexRegistry.uuid, uuid),
          eq(pokedexRegistry.pokemonId, catches[0].pokemonId),
          eq(pokedexRegistry.formId, 'base'),
          eq(pokedexRegistry.paletteId, catches[0].paletteId),
        ),
      );

    await tx
      .insert(rotomArcadeStreaks)
      .values({
        uuid,
        streak: (index % 7) + 1,
        totalClaims: (index % 7) + 1 + index,
        lastClaimed: new Date('2026-05-28T07:00:00Z'),
      })
      .onDuplicateKeyUpdate({ set: { uuid: sql`uuid` } });
    const rewards =
      index === 0
        ? inventory
        : ([
            {
              itemId: 'trainer_box',
              itemData: null,
              itemType: 'box',
              amount: (index % 4) + 1,
              sourceType: 'daily_reward',
              used: 0,
              rarity: 'common',
              createdAt: '2026-05-28T07:00:00Z',
            },
            {
              itemId: 'pixelmon:great_ball',
              itemData: null,
              itemType: 'item',
              amount: index + 2,
              sourceType: 'arcade',
              used: index % 3,
              rarity: 'uncommon',
              createdAt: '2026-05-28T07:05:00Z',
            },
          ] as const);
    for (const reward of rewards) {
      const createdAt = new Date(reward.createdAt);
      await ensureId(
        tx,
        rotomInventory,
        and(
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, reward.itemId),
          eq(rotomInventory.createdAt, createdAt),
        )!,
        { ...reward, uuid, createdAt },
      );
    }

    const badges = [
      ...PASAPORTE_BADGES.slice(index % 5, (index % 5) + (index % 10)),
    ];
    if (index % 3 === 0)
      badges.push(
        ...PASAPORTE_BADGES.filter(({ category }) => category === 'Ligas'),
      );
    if (badges.length)
      await tx
        .insert(rotomUserAchievements)
        .values(
          badges.map((badge) => ({
            uuid,
            achievementId: badge.id,
            progress: badge.target,
            completed: 1,
            completedAt: new Date('2026-05-29T16:30:00Z'),
          })),
        )
        .onDuplicateKeyUpdate({ set: { achievementId: sql`achievement_id` } });

    const post = text + ' #PuertoWingull';
    const postId = await ensureId(
      tx,
      rookerPosts,
      and(eq(rookerPosts.uuid, uuid), eq(rookerPosts.text, post))!,
      {
        uuid,
        text: post,
        type: capture?.caughtAt && index % 3 === 0 ? 'capture' : 'text',
        captureId: capture?.caughtAt && index % 3 === 0 ? capture.id : null,
      },
    );
    const reply =
      '¡Gracias por el aviso, ' + name + '! Lo apunto para la próxima salida.';
    await ensureId(
      tx,
      rookerPosts,
      and(
        eq(rookerPosts.parentId, postId),
        eq(rookerPosts.uuid, next.uuid),
        eq(rookerPosts.text, reply),
      )!,
      { parentId: postId, uuid: next.uuid, text: reply },
    );
    await tx
      .insert(rookerHashtags)
      .values({ postId, tag: 'puertowingull' })
      .onDuplicateKeyUpdate({ set: { tag: sql`tag` } });
    await tx
      .insert(rookerFollows)
      .values({ followerUuid: next.uuid, followeeUuid: uuid })
      .onDuplicateKeyUpdate({ set: { followeeUuid: sql`followee_uuid` } });
    await tx
      .insert(rookerReactions)
      .values({
        postId,
        uuid: next.uuid,
        type: index % 2 ? 'heart' : 'pokeball',
      })
      .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });
    if (index % 2 === 0)
      await tx
        .insert(rookerBookmarks)
        .values({ postId, uuid: next.uuid })
        .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });
    if (index % 3 === 0)
      await tx
        .insert(rookerRetrinos)
        .values({ postId, uuid: next.uuid })
        .onDuplicateKeyUpdate({ set: { postId: sql`post_id` } });
  }

  const matches = [
    { replay: replays[0], side1: players[1], side2: players[7] },
    { replay: replays[1], side1: players[2], side2: players[8] },
    { replay: replays[0], side1: players[0], side2: players[1] },
  ];
  for (const [index, { replay, side1, side2 }] of matches.entries()) {
    const protocol = replay.replay.replace(/\b(Player|Bot)\b/g, (side) =>
      side === replay.side1 ? side1.name : side2.name,
    );
    const id = await ensureId(
      tx,
      rotomReplays,
      eq(rotomReplays.replay, protocol),
      {
        side1: side1.name,
        side2: side2.name,
        team1: replay.team1,
        team2: replay.team2,
        replay: protocol,
        winner: replay.winner === replay.side1 ? side1.name : side2.name,
        createdAt: new Date(Date.now() - (index + 1) * 86_400_000),
      },
    );
    await tx
      .insert(rotomUserReplays)
      .values([
        { uuid: side1.uuid, replayId: id, side: 1 },
        { uuid: side2.uuid, replayId: id, side: 2 },
      ])
      .onDuplicateKeyUpdate({ set: { replayId: sql`replay_id` } });
    const text =
      'Repetición del combate en el puerto contra ' + side2.name + '.';
    await ensureId(
      tx,
      rookerPosts,
      and(eq(rookerPosts.uuid, side1.uuid), eq(rookerPosts.replayId, id))!,
      { uuid: side1.uuid, replayId: id, type: 'battle', text },
    );
  }
}

export async function seedChats(
  tx: SeedTransaction,
  players: Player[],
  refreshExisting = false,
) {
  let updated = 0;
  const updatedChats = new Set<number>();
  const groups = GROUPS.map((chat) => ({
    ...chat,
    type: ChatType.GROUP,
    legacyName: null,
    revised: groupDialogue.get(chat.name),
  }));
  const directs = players.slice(0, 10).map((player, index) => {
    const partner = 11 + ((index * 5) % 8);
    return {
      // ChatApp resolves the other participant and their avatar from this key.
      name: [player.uuid, players[partner].uuid].sort().join('_'),
      legacyName: player.name + ' · ' + players[partner].name,
      type: ChatType.DIRECT,
      members: [index, partner],
      dialogue: DIRECT_THREADS[index % DIRECT_THREADS.length],
      revised: directDialogue[index],
      widgets: index === 0 ? 'direct' : undefined,
    };
  });
  for (const {
    name,
    type,
    members,
    dialogue,
    revised,
    widgets,
    legacyName,
  } of [...groups, ...directs]) {
    const description = 'Conversaciones de Puerto Wingull';
    // Reuse a native DM when it exists. Upgrade the older fixture in place
    // when it is the only one, so its messages and read state survive.
    if (refreshExisting && !revised) continue;
    const [existing] = await tx
      .select({ id: rotomChats.id, name: rotomChats.name })
      .from(rotomChats)
      .where(
        and(
          eq(rotomChats.type, type),
          legacyName
            ? or(
                eq(rotomChats.name, name),
                and(
                  eq(rotomChats.name, legacyName),
                  eq(rotomChats.description, description),
                ),
              )
            : and(
                eq(rotomChats.name, name),
                eq(rotomChats.description, description),
              ),
        ),
      )
      .orderBy(sql`(${rotomChats.name} = ${name}) DESC`, rotomChats.id)
      .limit(1);
    if (refreshExisting && !existing) continue;
    if (existing && existing.name !== name) {
      await tx
        .update(rotomChats)
        .set({ name })
        .where(eq(rotomChats.id, existing.id));
    }
    const chatId =
      existing?.id ??
      (await ensureId(
        tx,
        rotomChats,
        and(
          eq(rotomChats.type, type),
          eq(rotomChats.name, name),
          eq(rotomChats.description, description),
        )!,
        { name, type, description },
      ));
    if (!refreshExisting)
      await tx
        .insert(rotomChatMembers)
        .values(
          members.map((index, i) => ({
            chatId,
            uuid: players[index].uuid,
            pinned: i === 0 && type === ChatType.GROUP,
          })),
        )
        .onDuplicateKeyUpdate({ set: { chatId: sql`chat_id` } });
    for (const [index, oldContent] of dialogue.entries()) {
      const senderUUID = players[members[index % members.length]].uuid;
      const message = revised?.[index] ?? chatText(oldContent);
      const createdAt = new Date(Date.UTC(2026, 4, 29, 17, index * 3));
      const fixture = and(
        eq(rotomChatMessages.chatId, chatId),
        eq(rotomChatMessages.senderUUID, senderUUID),
        eq(rotomChatMessages.createdAt, createdAt),
      );
      if (message.content !== oldContent || message.type !== 'text') {
        const [result] = await tx
          .update(rotomChatMessages)
          .set(message)
          .where(
            and(
              fixture,
              eq(rotomChatMessages.type, 'text'),
              eq(rotomChatMessages.content, oldContent),
            ),
          );
        if (result.affectedRows) {
          updated += result.affectedRows;
          updatedChats.add(chatId);
        }
      }
      if (refreshExisting) continue;
      const messageId = await ensureId(
        tx,
        rotomChatMessages,
        and(
          fixture,
          eq(rotomChatMessages.type, message.type),
          eq(rotomChatMessages.content, message.content),
        )!,
        {
          chatId,
          senderUUID,
          ...message,
          createdAt,
        },
      );
      await tx
        .insert(rotomChatMessageReads)
        .values({ messageId, uuid: senderUUID })
        .onDuplicateKeyUpdate({ set: { messageId: sql`message_id` } });
    }
    if (widgets) {
      const group = widgets === 'group';
      await seedChatWidgets(
        tx,
        chatId,
        players[0],
        players[members[group ? 0 : 1]],
        group,
      );
    }
  }
  return { messagesUpdated: updated, chatsUpdated: updatedChats.size };
}
