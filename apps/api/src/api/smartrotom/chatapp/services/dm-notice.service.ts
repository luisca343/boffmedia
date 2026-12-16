import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';
import { PresenceService } from '@api/_utils/sockets/presence.service';
import {
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { IMemberRepository } from '../repositories/interfaces/chat-member.repository.interface';
import { BlockService } from './block.service';

/** One notice per sender and recipient in this window. */
export const DM_NOTICE_WINDOW_MS = 5 * 60 * 1000;

/**
 * In-game line for a new direct message (RF-90). Off unless CHATAPP_DM_INGAME_NOTICE is
 * true. The line never carries the message text. `notify` never throws and callers must
 * not await it: a failing or down game server cannot fail or slow a send (RF-91).
 */
@Injectable()
export class DmNoticeService {
  /** `sender>recipient` -> when the last notice went out. Pruned on every call. */
  private readonly lastSent = new Map<string, number>();

  constructor(
    private readonly logger: Logger,
    private readonly presence: PresenceService,
    private readonly wingull: WingullFacadeService,
    private readonly blocks: BlockService,
    @Inject(CHAT_MEMBER_REPOSITORY_TOKEN)
    private readonly members: IMemberRepository,
    @Inject(CHAT_USER_REPOSITORY_TOKEN)
    private readonly users: { findUserByUuid(uuid: string): Promise<any> },
  ) {}

  async notify(
    chatId: number,
    senderUuid: string,
    recipients: string[],
  ): Promise<void> {
    try {
      if (!env.CHATAPP_DM_INGAME_NOTICE) return;
      const now = Date.now();
      this.prune(now);
      for (const recipient of recipients) {
        if (recipient === senderUuid) continue;
        await this.notifyOne(chatId, senderUuid, recipient, now);
      }
    } catch (error) {
      this.logger.warn(`DM in-game notice failed: ${String(error)}`);
    }
  }

  private async notifyOne(
    chatId: number,
    senderUuid: string,
    recipient: string,
    now: number,
  ): Promise<void> {
    const key = `${senderUuid}>${recipient}`;
    const last = this.lastSent.get(key);
    if (last !== undefined && now - last < DM_NOTICE_WINDOW_MS) return;
    // Claimed synchronously, before any await: a burst of messages must not pass the
    // window check together. A skip below hands the slot back.
    this.lastSent.set(key, now);
    const release = () => {
      if (this.lastSent.get(key) === now) {
        if (last === undefined) this.lastSent.delete(key);
        else this.lastSent.set(key, last);
      }
    };
    try {
      if (this.presence.get(recipient) !== 'ingame') return release();
      const flags = await this.members.findMemberFlags(chatId, recipient);
      if (flags.muted) return release();
      if (await this.blocks.isBlockedEitherWay(senderUuid, recipient))
        return release();
      const sender = await this.users.findUserByUuid(senderUuid);
      const name = sender?.username || 'un jugador';
      this.wingull
        .sendMessage(recipient, `Nuevo mensaje de ${name} en ChatApp`)
        .catch((error: unknown) =>
          this.logger.warn(`DM in-game notice not delivered: ${String(error)}`),
        );
    } catch (error) {
      release();
      this.logger.warn(`DM in-game notice skipped: ${String(error)}`);
    }
  }

  private prune(now: number): void {
    for (const [key, sentAt] of this.lastSent) {
      if (now - sentAt >= DM_NOTICE_WINDOW_MS) this.lastSent.delete(key);
    }
  }
}
