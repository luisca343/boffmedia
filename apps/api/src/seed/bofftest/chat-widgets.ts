import { and, eq, sql } from 'drizzle-orm';
import {
  rotomChatMessageReactions,
  rotomChatMessageReads,
  rotomChatMessages,
} from '../../_db/schema/SmartRotomChat';
import {
  rotomDocuments,
  rotomNoteFolders,
} from '../../_db/schema/SmartRotomDocuments';
import { MessageType } from '../../api/smartrotom/chatapp/dto/message.dto';
import type { Player } from './players';
import { ensureId, type SeedTransaction } from './rows';

type WidgetMessage = {
  sender: Player;
  type: MessageType;
  content: string;
  reactions?: string[];
  unread?: boolean;
};

const stickers = '/smartrotom/img/apps/chatapp/stickers/';
const portBanner = '/boffmedia/img/events/wingull/banner.png';
const waypoint = {
  name: 'Faro de Puerto Wingull',
  x: -118,
  y: 71,
  z: 402,
  dimension: 'minecraft:overworld',
  color: '#0d9488',
};

export async function seedChatWidgets(
  tx: SeedTransaction,
  chatId: number,
  luisca: Player,
  contact: Player,
  group: boolean,
) {
  const image = JSON.stringify({
    imageUrl: group ? '/smartrotom/img/wingull.avif' : portBanner,
    meta: {
      id: group ? 'seed-furret-portada' : 'seed-wingull-faro',
      timestamp: Date.UTC(2026, 4, 29, 17),
      caption: group
        ? 'Una propuesta para la portada.'
        : 'El faro desde el sendero del puerto.',
      location: {
        playerPosition: { x: -118, y: 71, z: 402 },
        lookingAt: { x: -121, y: 72, z: 409, block: 'minecraft:stone_bricks' },
      },
      entities: [
        {
          type: 'pokemon',
          species: 'Wingull',
          dex: 278,
          form: 'base',
          palette: 'none',
          distance: 7,
          coverage: 22,
          position: { x: -120, y: 73, z: 408 },
        },
      ],
    },
  });
  const messages: WidgetMessage[] = group
    ? [
        {
          sender: contact,
          type: MessageType.SYSTEM,
          content: luisca.name + ' se unió a la redacción.',
        },
        {
          sender: luisca,
          type: MessageType.IMAGE,
          content: image,
          reactions: ['❤️', '✨'],
        },
        {
          sender: contact,
          type: MessageType.STICKER,
          content: stickers + 'eevee_wave.webp',
        },
        { sender: luisca, type: MessageType.EMOJI, content: '📸✨' },
        {
          sender: contact,
          type: MessageType.TEXT,
          content: 'Esa va a la portada del domingo.',
          unread: true,
        },
      ]
    : [
        {
          sender: contact,
          type: MessageType.IMAGE,
          content: image,
          reactions: ['❤️', '👍'],
        },
        {
          sender: luisca,
          type: MessageType.TEXT,
          content: 'Buen encuadre. Te paso el punto por donde subimos.',
        },
        {
          sender: luisca,
          type: MessageType.WAYPOINT,
          content: JSON.stringify(waypoint),
        },
        { sender: contact, type: MessageType.EMOJI, content: '🙌✨' },
        {
          sender: luisca,
          type: MessageType.STICKER,
          content: stickers + 'pikachu_chill.webp',
          reactions: ['😂'],
        },
        {
          sender: contact,
          type: MessageType.VIDEO,
          content: JSON.stringify({
            videoId: 'NreJ_VEcuYE',
            url: 'https://www.youtube.com/watch?v=NreJ_VEcuYE',
            title: 'En busca de nuestro tesoro — Pokémon Escarlata y Púrpura',
          }),
        },
        { sender: luisca, type: MessageType.CALL, content: '184' },
        { sender: contact, type: MessageType.CALL, content: '0' },
      ];

  if (!group) {
    const [note] = await tx
      .select({ id: rotomDocuments.id, title: rotomDocuments.title })
      .from(rotomDocuments)
      .innerJoin(
        rotomNoteFolders,
        eq(rotomDocuments.folderId, rotomNoteFolders.id),
      )
      .where(
        and(
          eq(rotomNoteFolders.uuid, luisca.uuid),
          eq(rotomNoteFolders.name, 'Cuaderno de Puerto Wingull'),
          eq(rotomDocuments.title, 'Apuntes de ruta'),
        ),
      )
      .orderBy(rotomDocuments.id)
      .limit(1);
    if (!note)
      throw new Error('Missing the seed note for Luisca’s ChatApp attachment.');
    messages.push(
      {
        sender: luisca,
        type: MessageType.DOCUMENT,
        content: JSON.stringify({
          documentId: note.id,
          title: note.title,
          content:
            'Subir al faro por el sendero del puente y volver en el último ferry.',
        }),
      },
      {
        sender: contact,
        type: MessageType.TEXT,
        content: 'Ya tengo la ruta. ¡Nos vemos en el puerto!',
        unread: true,
      },
    );
  }

  const start = Date.now() - 3_600_000;
  for (const [
    index,
    { sender, type, content, reactions, unread },
  ] of messages.entries()) {
    const messageId = await ensureId(
      tx,
      rotomChatMessages,
      and(
        eq(rotomChatMessages.chatId, chatId),
        eq(rotomChatMessages.senderUUID, sender.uuid),
        eq(rotomChatMessages.type, type),
        eq(rotomChatMessages.content, content),
      )!,
      {
        chatId,
        senderUUID: sender.uuid,
        type,
        content,
        createdAt: new Date(start + index * 60_000),
      },
    );

    const recipient = sender.uuid === luisca.uuid ? contact : luisca;
    await tx
      .insert(rotomChatMessageReads)
      .values(
        (unread ? [sender] : [sender, recipient]).map(({ uuid }) => ({
          messageId,
          uuid,
        })),
      )
      .onDuplicateKeyUpdate({ set: { messageId: sql`message_id` } });
    if (reactions?.length) {
      await tx
        .insert(rotomChatMessageReactions)
        .values(
          reactions.map((emoji, i) => ({
            messageId,
            uuid: i ? sender.uuid : recipient.uuid,
            emoji,
          })),
        )
        .onDuplicateKeyUpdate({ set: { messageId: sql`message_id` } });
    }
  }
}
