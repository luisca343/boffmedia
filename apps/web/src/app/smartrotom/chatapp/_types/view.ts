import type { PresenceStatus } from "../_components/ui";
import type { Chat, ChatMember, ChatMessage, MeetAnswers, MessageReaction, ReplyQuote } from "@boffmedia/shared";

/** Chat type discriminator as stored by the API. */
export const CHAT_TYPE = { PUBLIC: 0, SAVED: 1, DIRECT: 2, GROUP: 3 } as const;

export type Reaction = MessageReaction;

export type MessageStatus = "sent" | "delivered" | "read";

export type ChatMemberVM = ChatMember;

/** Client-side send state of a row that has no server id yet (or is being retried). */
export type SendState = "sending" | "failed" | "queued";

/**
 * The thread view model (useThreadsStore / useThread). `id` is null until the server answers a send;
 * `clientKey` ('tmp:<n>') is minted for own sends and kept after reconciliation so React keys stay stable.
 */
export interface MsgVM {
  id: number | null;
  clientKey?: string;
  chatId: number;
  uuid: string;
  type: string;
  content: string;
  createdAt: string;
  reactions: Reaction[];
  /** Other members who read it (sender excluded). */
  readBy: string[];
  status: MessageStatus;
  send?: SendState;
  /** When the author last edited it (text rows only), or null. */
  editedAt?: string | null;
  /** The quoted message: its excerpt, or `{ id, deleted: true }`, or null. */
  replyTo?: ReplyQuote | null;
  /** Quedada rows only: who goes and who cannot. Absent until the server answers. */
  answers?: MeetAnswers;
}

export interface ChatMessageVM extends Omit<ChatMessage, "type" | "status" | "uuid"> {
  uuid: string;
  /** Present on an optimistic row from useSendMessage; absent on server rows. */
  clientKey?: string;
  chatId: number;
  // The entity declares `type?: string | null`, but NestJS/swagger can't reflect a
  // union design:type and falls back to `object`, so the generated model widens it
  // to `Record<string, any>`. Narrowed back to what the wire actually sends.
  type: string;
  // Optional until the API returns them
  status?: MessageStatus;
}

export interface ChatVM extends Omit<Chat, "description" | "createdAt" | "updatedAt" | "messages" | "members"> {
  description?: string;
  createdAt?: string;
  updatedAt?: string;
  messages: ChatMessageVM[];
  members: ChatMemberVM[];
  // Optional until backed by the API
  presence?: PresenceStatus;
  pinned?: boolean;
  muted?: boolean;
}
