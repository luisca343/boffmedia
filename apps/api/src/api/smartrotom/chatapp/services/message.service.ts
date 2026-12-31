import {
  Optional,
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
} from '@nestjs/common';
import { env } from '@/config/env';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { hasPC, type DB } from '../../recompensas/ledger';
import { requiresRight } from '../../apps/app-access';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { promises as fs } from 'fs';
import * as path from 'path';
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_MEET_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { IChatRepository } from '../repositories/interfaces/chat.repository.interface';
import { IMessageRepository } from '../repositories/interfaces/chat-message.repository.interface';
import { IMeetRepository } from '../repositories/interfaces/chat-meet.repository.interface';
import { RotomMessage } from '../entities/message.entity';
import { MeetAnswers } from '../entities/chat.entity';
import type { MeetAnswer } from '@/_db/schema/SmartRotomChat';
import { Logger } from 'nestjs-pino';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ASSET, joinAssetPath } from '@boffmedia/asset-paths';
import { uploadsPath } from '@/config/paths';

const MEET_TEXT_MAX = 80;

/**
 * Strict check of a Quedada payload. Returns the content re-serialized with the
 * known fields only, so unknown keys never reach the database.
 */
export function normalizeMeetContent(raw: string): string {
  const invalid = () => new BadRequestException('Invalid meet');
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  const text = (v: unknown, max: number): string => {
    if (typeof v !== 'string') throw invalid();
    const t = v.trim();
    if (t.length < 1 || t.length > max) throw invalid();
    return t;
  };
  const num = (v: unknown): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw invalid();
    return v;
  };
  if (!isObject(data) || !isObject(data.place)) throw invalid();
  const startsAt = data.startsAt;
  if (
    typeof startsAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T/.test(startsAt) ||
    Number.isNaN(Date.parse(startsAt))
  ) {
    throw invalid();
  }
  const place = data.place;
  return JSON.stringify({
    title: text(data.title, MEET_TEXT_MAX),
    startsAt,
    place: {
      name: text(place.name, MEET_TEXT_MAX),
      x: num(place.x),
      y: num(place.y),
      z: num(place.z),
      dimension: text(place.dimension, 100),
    },
  });
}

/** What a client may say about a poke: which Pokémon, never what it is. */
export type PokeRef =
  | { source: 'team'; slot: number }
  | { source: 'pc'; slot: number; box: number };

/**
 * Strict check of a poke body. Only source/slot/box are read; every other
 * key (a forged species, level, snapshot...) is dropped. Slots are 0-based,
 * like the PC screens: team index 0..n-1, box 0..n-1 and index inside the box.
 */
export function parsePokeRef(raw: string): PokeRef {
  const invalid = () => new BadRequestException('Invalid poke');
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw invalid();
  }
  const d = data as Record<string, unknown>;
  const idx = (v: unknown): number => {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 9999) {
      throw invalid();
    }
    return v;
  };
  if (d.source === 'team') return { source: 'team', slot: idx(d.slot) };
  if (d.source === 'pc') {
    return { source: 'pc', slot: idx(d.slot), box: idx(d.box) };
  }
  throw invalid();
}

const POKE_GONE = {
  message: 'Pokemon slot is empty or missing',
  userMessage: 'Ese Pokémon ya no está ahí.',
};
const POKE_UNREACHABLE = {
  message: 'Game server unreachable',
  userMessage: 'No se pudo leer tu equipo ahora mismo. Inténtalo de nuevo.',
};

/** Folds answer rows into the yes/no lists of one message. */
export function foldMeetAnswers(
  rows: { uuid: string; answer: MeetAnswer }[],
): MeetAnswers {
  const answers: MeetAnswers = { yes: [], no: [] };
  for (const r of rows) answers[r.answer].push(r.uuid);
  return answers;
}

@Injectable()
export class MessageService {
  constructor(
    private readonly logger: Logger,

    @Inject(CHAT_REPOSITORY_TOKEN)
    private readonly chatRepository: IChatRepository,
    @Inject(CHAT_MESSAGE_REPOSITORY_TOKEN)
    private readonly chatMessageRepository: IMessageRepository,
    @Inject(CHAT_MEET_REPOSITORY_TOKEN)
    private readonly meetRepository: IMeetRepository,
    private readonly wingullFacadeService: WingullFacadeService,
    @Optional() @Inject(DRIZZLE) private readonly rewardsDb?: DB,
  ) {}

  /**
   * Builds the ficha snapshot from the actor's own team/PC, read through the
   * facade for the session uuid (never the public player routes). The stored
   * content is a frozen copy: it does not follow the Pokémon later.
   */
  private async buildPokeSnapshot(
    actorUuid: string,
    raw: string,
  ): Promise<string> {
    const ref = parsePokeRef(raw);
    let found: any;
    try {
      if (ref.source === 'team') {
        const team = await this.wingullFacadeService.getTeam(actorUuid);
        found = Array.isArray(team) ? team[ref.slot] : null;
      } else {
        if (
          env.WINGULL_REWARDS === 'on'
            ? !this.rewardsDb || !(await hasPC(this.rewardsDb, actorUuid))
            : requiresRight('pc')
        )
          throw new ForbiddenException();
        const pc = await this.wingullFacadeService.getPC(actorUuid);
        found = Array.isArray(pc)
          ? pc.find((e: any) => e?.box === ref.box && e?.index === ref.slot)
              ?.pokemon
          : null;
      }
    } catch (error: any) {
      this.logger.error(`Could not read ${ref.source} of ${actorUuid}:`, error);
      if (error instanceof HttpException && error.getStatus() < 500) {
        throw error;
      }
      throw new ServiceUnavailableException(POKE_UNREACHABLE);
    }
    if (!found || typeof found !== 'object') {
      throw new NotFoundException(POKE_GONE);
    }
    return JSON.stringify({
      dex: found.dex,
      species: found.species,
      form: found.form ?? '',
      palette: found.palette ?? '',
      name: found.name,
      level: found.level,
      nature: found.nature,
      ability: found.ability,
      item: found.item,
      moves: Array.isArray(found.moves) ? found.moves.slice(0, 4) : [],
      ownerUuid: actorUuid,
    });
  }

  async getMessages(
    chatId: number,
    limit: number = 50,
    before?: number,
  ): Promise<RotomMessage[]> {
    const messages = await this.chatMessageRepository.findChatMessagesAscending(
      chatId,
      limit,
      before,
    );

    return messages.map((message) => ({
      id: message.id,
      type: message.type ?? 'text',
      text: message.content,
      date: message.createdAt,
      uuid: message.uuid,
      editedAt: message.editedAt ?? null,
      replyTo: message.replyTo ?? null,
    }));
  }

  async createMessage(
    chatId: number,
    createMessageRequest: {
      message: string;
      uuid: string;
      type: string;
      replyToId?: number | null;
    },
  ): Promise<{ messageId: number; message: RotomMessage }> {
    // Validate chat exists
    const chat = await this.chatRepository.findChatById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // A reply may only point at a message of this same chat. One generic 400
    // for "missing" and "other chat" alike, so ids of other chats are not probed.
    const replyToId = createMessageRequest.replyToId ?? null;
    if (replyToId !== null) {
      const originalChatId =
        await this.chatMessageRepository.findMessageChatId(replyToId);
      if (originalChatId !== chatId) {
        throw new BadRequestException('Invalid reply target');
      }
    }

    // A Quedada is stored in its validated, re-serialized form.
    const isMeet = createMessageRequest.type === 'meet';
    let normalizedContent: string | null = null;
    if (isMeet) {
      normalizedContent = normalizeMeetContent(createMessageRequest.message);
    }

    // A ficha is built from the actor's own Pokémon, never from the body.
    if (createMessageRequest.type === 'poke') {
      normalizedContent = await this.buildPokeSnapshot(
        createMessageRequest.uuid,
        createMessageRequest.message,
      );
    }

    // If message is an image payload, parse it and save the decoded image to disk
    let contentToStore = normalizedContent ?? createMessageRequest.message;
    if (createMessageRequest.type === 'image') {
      try {
        const parsed = JSON.parse(createMessageRequest.message);
        const screenshot = parsed?.screenshot;
        const caption = parsed?.caption;

        if (screenshot && typeof screenshot.image === 'string') {
          const matches = screenshot.image.match(
            /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
          );
          if (matches) {
            const mime = matches[1];
            const b64 = matches[2];
            const ext = mime.split('/')[1] || 'png';
            const buffer = Buffer.from(b64, 'base64');

            const uploadDir = uploadsPath('chat', 'chat-screenshots');
            await fs.mkdir(uploadDir, { recursive: true });

            const safeId = (
              screenshot.id || `screenshot-${Date.now()}`
            ).replace(/[^a-zA-Z0-9-_\.]/g, '-');
            const filename = `${safeId}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
            const filePath = path.join(uploadDir, filename);
            await fs.writeFile(filePath, buffer);

            const publicUrl = joinAssetPath(
              `${ASSET.uploads.chat}/chat-screenshots`,
              filename,
            );

            const meta: Record<string, unknown> = { ...screenshot };
            delete meta.image;
            if (caption !== undefined) {
              meta.caption = caption;
            }

            contentToStore = JSON.stringify({ imageUrl: publicUrl, meta });
            this.logger.log(`Saved chat image to ${filePath}`);
          } else {
            // Image is already a URL path, not base64
            const meta: Record<string, unknown> = { ...screenshot };
            delete meta.image;
            if (caption !== undefined) {
              meta.caption = caption;
            }

            contentToStore = JSON.stringify({
              imageUrl: screenshot.image,
              meta,
            });
            this.logger.log(`Using existing image URL: ${screenshot.image}`);
          }
        } else {
          this.logger.warn('Image payload missing screenshot.image');
        }
      } catch (err: any) {
        this.logger.error('Failed to parse/process image message', err);
      }
    }

    // Create message
    const result = await this.chatMessageRepository.createMessage({
      chatId,
      content: contentToStore,
      senderUUID: createMessageRequest.uuid,
      type: createMessageRequest.type,
      replyToId,
    });

    // The proposer comes to their own Quedada.
    if (isMeet) {
      await this.meetRepository.upsertAnswer(
        result.insertId,
        createMessageRequest.uuid,
        'yes',
      );
    }

    // The quote comes from the server join, never from the client.
    const replyTo =
      replyToId === null
        ? null
        : ((await this.chatMessageRepository.findMessageById(result.insertId))
            ?.replyTo ?? null);

    const rotomMessage: RotomMessage = {
      id: result.insertId,
      type: createMessageRequest.type ?? 'text',
      text: contentToStore,
      date: new Date(),
      uuid: createMessageRequest.uuid,
      editedAt: null,
      replyTo,
      ...(isMeet
        ? { answers: { yes: [createMessageRequest.uuid], no: [] } }
        : {}),
    };

    return {
      messageId: result.insertId,
      message: rotomMessage,
    };
  }

  async createGlobalMessage(createMessageRequest: {
    message: string;
    uuid: string;
    type: string;
  }): Promise<{ messageId: number; message: RotomMessage }> {
    return this.createMessage(-1, createMessageRequest);
  }

  async updateMessage(
    messageId: number,
    content: string,
    senderUuid: string,
  ): Promise<RotomMessage> {
    const existingMessage =
      await this.chatMessageRepository.findMessageById(messageId);
    if (!existingMessage) {
      throw new NotFoundException('Message not found');
    }

    // Validate sender can edit this message
    if (existingMessage.uuid !== senderUuid) {
      throw new ForbiddenException({
        message: 'User does not have permission to edit this message',
        code: ApiErrorCode.CHAT_MESSAGE_NOT_EDITABLE,
        userMessage: 'No puedes editar este mensaje.',
      });
    }

    // Only plain text is editable; images, stickers, calls and the rest keep
    // the payload they were sent with.
    if ((existingMessage.type ?? 'text') !== 'text') {
      throw new BadRequestException('Only text messages can be edited');
    }

    await this.chatMessageRepository.updateMessage(messageId, content);

    const updatedMessage =
      await this.chatMessageRepository.findMessageById(messageId);
    return {
      id: updatedMessage!.id,
      type: updatedMessage!.type ?? 'text',
      text: updatedMessage!.content,
      date: updatedMessage!.createdAt,
      uuid: updatedMessage!.uuid,
      editedAt: updatedMessage!.editedAt ?? null,
      replyTo: updatedMessage!.replyTo ?? null,
    };
  }

  /** Hard-deletes the author's message and returns the chat it belonged to. */
  async deleteMessage(
    messageId: number,
    senderUuid: string,
  ): Promise<number | null> {
    const existingMessage =
      await this.chatMessageRepository.findMessageById(messageId);
    if (!existingMessage) {
      throw new NotFoundException('Message not found');
    }

    // Validate sender can delete this message
    if (existingMessage.uuid !== senderUuid) {
      throw new ForbiddenException({
        message: 'User does not have permission to delete this message',
        code: ApiErrorCode.CHAT_MESSAGE_NOT_DELETABLE,
        userMessage: 'No puedes eliminar este mensaje.',
      });
    }

    const chatId =
      await this.chatMessageRepository.findMessageChatId(messageId);
    await this.chatMessageRepository.deleteMessage(messageId);
    return chatId;
  }

  async markMessageAsRead(messageId: number, uuid: string): Promise<void> {
    const message = await this.chatMessageRepository.findMessageById(messageId);
    if (!message) {
      throw new Error('Message not found');
    }
    if (await this.chatMessageRepository.hasRead(messageId, uuid)) return;
    await this.chatMessageRepository.markMessageAsRead(messageId, uuid);
  }

  /**
   * Mark every message in the chat the user has not read. Returns the ids that
   * actually flipped, so callers only broadcast receipts for real changes.
   */
  async markChatAsRead(chatId: number, uuid: string): Promise<number[]> {
    const chat = await this.chatRepository.findChatById(chatId);
    if (!chat) {
      throw new NotFoundException({
        message: `Chat ${chatId} not found`,
        code: ApiErrorCode.CHAT_NOT_FOUND,
        userMessage: 'Este chat no existe.',
      });
    }

    const messageIds = await this.chatMessageRepository.findUnreadMessageIds(
      chatId,
      uuid,
    );
    await this.chatMessageRepository.markMessagesAsRead(messageIds, uuid);
    return messageIds;
  }

  /**
   * yes/no upserts the player's answer, null clears it; returns everyone's.
   * The message must exist (404) and be a Quedada (400); the caller has
   * already checked membership.
   */
  async setMeetAnswer(
    messageId: number,
    uuid: string,
    answer: MeetAnswer | null,
  ): Promise<MeetAnswers> {
    const message = await this.chatMessageRepository.findMessageById(messageId);
    if (!message) {
      throw new NotFoundException('Message not found');
    }
    if (message.type !== 'meet') {
      throw new BadRequestException('Only a Quedada can be answered');
    }
    if (answer === null) {
      await this.meetRepository.deleteAnswer(messageId, uuid);
    } else {
      await this.meetRepository.upsertAnswer(messageId, uuid, answer);
    }
    const rows = await this.meetRepository.findAnswersForMessages([messageId]);
    return foldMeetAnswers(rows);
  }

  /** Toggle a reaction on/off, returning the message's chat + the fresh set. */
  async toggleReaction(
    messageId: number,
    uuid: string,
    emoji: string,
  ): Promise<{
    chatId: number | null;
    reactions: { emoji: string; by: string[] }[];
    added: boolean;
  }> {
    const has = await this.chatMessageRepository.hasReaction(
      messageId,
      uuid,
      emoji,
    );
    if (has) {
      await this.chatMessageRepository.removeReaction(messageId, uuid, emoji);
    } else {
      await this.chatMessageRepository.addReaction(messageId, uuid, emoji);
    }

    const rows = await this.chatMessageRepository.findReactionsForMessages([
      messageId,
    ]);
    const map = new Map<string, string[]>();
    for (const r of rows)
      map.set(r.emoji, [...(map.get(r.emoji) ?? []), r.uuid]);
    const reactions = Array.from(map.entries()).map(([e, by]) => ({
      emoji: e,
      by,
    }));
    const chatId =
      await this.chatMessageRepository.findMessageChatId(messageId);
    return { chatId, reactions, added: !has };
  }
}
