import { Injectable, Logger } from '@nestjs/common';
import { NotificationsService } from '../../notifications/notifications.service';
import { RookerRepository } from '../rooker.repository';
import {
  NotificationGroup,
  RookerNotificationRefsRepository,
} from '../repositories/rooker-notification-refs.repository';
import type { RookerInboxFilter } from '../types/rooker.types';
import { RookerSafetyService } from './rooker-safety.service';
import { institutionOfUuid } from '../institutions';
import { HANDLE_REGEX } from '../dto/rooker.dto';
import type { RookerNotificationKind } from '@/_db/schema/SmartRotomRooker';

// Every Rooker notification lands in the generic rotom_notifications table under this single
// type: the inbox read and mark-read key off it exactly, so another app's bell rows are never
// touched from here.
const NOTIF_TYPE = 'rooker';

/** A trino notifies at most this many mentioned players: a wall of @s is not a mailing list. */
const MAX_MENTIONS = 5;

// «@handle» at a word start: not preceded by a word character or another @, so «a@b.com»
// and «@@x» never match. Handles are lowercase [a-z0-9_]{3,32}; matching is case-insensitive.
const MENTION_RE = /(?<![\p{L}\p{N}_@])@([a-z0-9_]{3,32})(?![\p{L}\p{N}_@])/giu;

interface NotifyInput {
  recipient: string;
  actor: string;
  kind: RookerNotificationKind;
  postId: number | null;
  title: string;
  body: string;
  link: string;
}

/**
 * The only writer of Rooker notifications (D14). It creates the rotom_notifications row
 * through NotificationsService (so the Rotom bell and its socket event keep working) and
 * then the ref row that says what the row is about. Every rule that decides whether anyone
 * is notified lives in `notify()`: institutions never are, nobody notifies themselves, a
 * player who blocked or muted the actor (or was blocked by them) hears nothing, and one
 * (recipient, actor, kind, trino) never yields a second row.
 */
@Injectable()
export class RookerNotifyService {
  private readonly logger = new Logger(RookerNotifyService.name);

  constructor(
    private readonly refs: RookerNotificationRefsRepository,
    private readonly notifications: NotificationsService,
    private readonly safety: RookerSafetyService,
    private readonly repo: RookerRepository,
  ) {}

  // ==================== EVENTS ====================

  async reaction(
    post: { id: number; uuid: string; text?: string | null },
    actor: string,
  ): Promise<void> {
    await this.notify({
      recipient: post.uuid,
      actor,
      kind: 'reaction',
      postId: post.id,
      title: `${await this.handleOf(actor)} reaccionó a tu trino`,
      body: this.excerpt(post.text) ?? 'Ha reaccionado a tu trino.',
      link: this.trinoLink(post.id),
    });
  }

  async retrino(
    post: { id: number; uuid: string; text?: string | null },
    actor: string,
  ): Promise<void> {
    await this.notify({
      recipient: post.uuid,
      actor,
      kind: 'retrino',
      postId: post.id,
      title: `${await this.handleOf(actor)} hizo retrino de tu trino`,
      body: this.excerpt(post.text) ?? 'Ha hecho retrino de tu trino.',
      link: this.trinoLink(post.id),
    });
  }

  /** `replyId` is the new trino; the parent's author is the recipient. */
  async reply(
    parentAuthor: string,
    replyId: number,
    text: string | null | undefined,
    actor: string,
  ): Promise<void> {
    await this.notify({
      recipient: parentAuthor,
      actor,
      kind: 'reply',
      postId: replyId,
      title: `${await this.handleOf(actor)} respondió tu trino`,
      body: this.excerpt(text) ?? 'Ha respondido a tu trino.',
      link: this.trinoLink(replyId),
    });
  }

  async follow(target: string, actor: string): Promise<void> {
    const handle = (await this.repo.findProfileByUuid(actor))?.handle;
    await this.notify({
      recipient: target,
      actor,
      kind: 'follow',
      postId: null,
      title: `${handle ? `@${handle}` : 'Alguien'} te sigue`,
      body: 'Tienes un nuevo seguidor en Rooker.',
      link: handle ? `/smartrotom/rooker/${handle}` : '/smartrotom/rooker',
    });
  }

  /**
   * «@handle» in a new trino. Unknown handles are ignored, and so are the author, the
   * players in `skip` (the parent author already hears «respondió» about this same trino)
   * and anyone the usual rules refuse.
   */
  async mentions(
    text: string | null | undefined,
    postId: number,
    actor: string,
    skip: readonly string[] = [],
  ): Promise<void> {
    const handles = this.parseMentions(text);
    if (handles.length === 0) return;
    const title = `${await this.handleOf(actor)} te mencionó`;
    const body = this.excerpt(text) ?? 'Te ha mencionado en un trino.';
    const seen = new Set<string>([actor, ...skip]);
    for (const handle of handles) {
      const profile = await this.repo.findProfileByHandle(handle);
      if (!profile || seen.has(profile.uuid)) continue;
      seen.add(profile.uuid);
      await this.notify({
        recipient: profile.uuid,
        actor,
        kind: 'mention',
        postId,
        title,
        body,
        link: this.trinoLink(postId),
      });
    }
  }

  // ==================== INBOX ====================

  /** One page of the caller's Rooker inbox (grouped, filtered by kind) plus the unread badge. */
  async inbox(
    uuid: string,
    filter: RookerInboxFilter,
    limit: number,
    offset: number,
  ): Promise<{ items: NotificationGroup[]; total: number; unread: number }> {
    const [page, unread] = await Promise.all([
      this.refs.groupedInbox(uuid, filter, limit, offset),
      this.refs.unreadCount(uuid),
    ]);
    return { ...page, unread };
  }

  /** Marks the caller's Rooker rows read (the given ids, or every one). Rooker rows only. */
  async markRead(uuid: string, ids?: number[]): Promise<void> {
    await this.refs.markRead(uuid, ids);
  }

  // ==================== INTERNALS ====================

  /** Handles in `text`, lowercase, in order, without repeats, capped at MAX_MENTIONS. */
  parseMentions(text: string | null | undefined): string[] {
    if (!text) return [];
    const found = new Set<string>();
    for (const m of text.matchAll(MENTION_RE)) {
      const handle = m[1].toLowerCase();
      if (HANDLE_REGEX.test(handle)) found.add(handle);
      if (found.size >= MAX_MENTIONS) break;
    }
    return [...found];
  }

  /**
   * A notification is a side effect of an action that is already saved (the reaction, the
   * follow, the reply). If writing it fails, the action still stands and the player must not
   * see an error for it: log and move on.
   */
  private async notify(input: NotifyInput): Promise<void> {
    try {
      await this.write(input);
    } catch (err) {
      this.logger.warn(
        `Rooker ${input.kind} notification for ${input.recipient} not written: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async write(input: NotifyInput): Promise<void> {
    const { recipient, actor } = input;
    if (recipient === actor) return;
    // Institution accounts have no reader: nobody signs in as one, so a row for them is
    // never seen (owner decision, SL4).
    if (institutionOfUuid(recipient)) return;
    // hiddenAuthorsFor(recipient) is whoever the recipient muted or blocked plus whoever
    // blocked the recipient: a block in either direction and the recipient's own mute all
    // land here. The actor muting the recipient is NOT in it (a mute is one-way).
    if ((await this.safety.hiddenAuthorsFor(recipient)).includes(actor)) return;
    if (
      (await this.refs.findExisting(
        recipient,
        actor,
        input.kind,
        input.postId,
      )) !== null
    ) {
      return;
    }

    const row = await this.notifications.createNotification({
      userUuid: recipient,
      type: NOTIF_TYPE,
      title: input.title,
      body: input.body,
      link: input.link,
    });
    await this.refs.insert({
      notificationId: row.id,
      kind: input.kind,
      actorUuid: actor,
      postId: input.postId,
    });
  }

  private async handleOf(uuid: string): Promise<string> {
    const profile = await this.repo.findProfileByUuid(uuid);
    return profile ? `@${profile.handle}` : 'Alguien';
  }

  private trinoLink(id: number): string {
    return `/smartrotom/rooker/trino/${id}`;
  }

  private excerpt(text?: string | null): string | null {
    if (!text) return null;
    return text.length > 120 ? `${text.slice(0, 117)}…` : text;
  }
}
