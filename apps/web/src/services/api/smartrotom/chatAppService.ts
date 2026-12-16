import {
  rotomAuthedGET,
  rotomAuthedPOST,
  rotomAuthedGETOrThrow,
  rotomAuthedPOSTOrThrow,
  rotomAuthedPUTOrThrow,
  rotomAuthedDELETEOrThrow,
  rotomAuthedPATCHOrThrow,
} from '@/services/boffAPI';

// Chat is private data: every call carries the session Bearer, and the API takes
// the acting player from that token rather than from the path or body. Sending a
// uuid does not select whose chats you see.
import type {
  CreateChatDto,
  CreateMessageDto,
  UpdateMessageDto,
  DeleteMessageDto,
  MarkMessageReadDto,
  MarkChatReadDto,
  AddMemberDto,
  RemoveMemberDto,
  RenameGroupDto,
  SetMemberRoleDto,
  InitiateCallDto,
  EndCallDto,
  ReactMessageDto,
  SetMeetAnswerDto,
  MeetAnswerResponse,
  MoneyMessageDto,
  SetChatPinnedDto,
  SetChatMutedDto,
  ReportMessageDto,
  ReportMessageResult,
  BlockedPlayer,
  Chat,
  RotomMessage,
  CreateChatResponse,
  MessageResponse,
  MarkChatReadResponse,
  CallResponse
} from '@boffmedia/shared';

export class ChatAppService {
  /**
   * Create a new chat. Still resolves the envelope (CreateGroupModal, AskSellerModal read `.success`).
   */
  static createChat(data: CreateChatDto) {
    return rotomAuthedPOST<CreateChatResponse>('/chatapp/chat', data);
  }

  /**
   * Get all chats for a user
   */
  static getChats(uuid: string) {
    return rotomAuthedGET<Chat[]>(`/chatapp/chats/${encodeURIComponent(uuid)}`);
  }

  /**
   * Get a specific chat by ID
   */
  static getChatById(chatId: number) {
    return rotomAuthedGET<Chat>(`/chatapp/chat/${chatId}`);
  }

  /**
   * Get messages for a chat
   */
  static getMessages(chatId: number, opts: { limit?: number; before?: number } = {}) {
    const q = new URLSearchParams();
    if (opts.limit) q.set('limit', String(opts.limit));
    if (opts.before) q.set('before', String(opts.before));
    const qs = q.toString();
    return rotomAuthedGET<RotomMessage[]>(`/chatapp/messages/${chatId}${qs ? `?${qs}` : ''}`);
  }

  /**
   * Create a new message in a chat. Resolves the stored row; rejects on any HTTP failure.
   */
  static createMessage(chatId: number, data: CreateMessageDto) {
    return rotomAuthedPOSTOrThrow<RotomMessage>(`/chatapp/messages/${chatId}`, data);
  }

  /**
   * Send money to the other player of a direct chat. The server moves it between the two personal
   * Starbank accounts and stores the card itself. The same `idempotencyKey` never moves money twice:
   * it answers with the card that already exists.
   */
  static sendMoney(chatId: number, data: MoneyMessageDto, idempotencyKey: string) {
    return rotomAuthedPOSTOrThrow<RotomMessage>(`/chatapp/messages/${chatId}/money`, data, { 'Idempotency-Key': idempotencyKey });
  }

  /**
   * Update an existing message
   */
  static updateMessage(messageId: number, data: UpdateMessageDto) {
    return rotomAuthedPUTOrThrow<RotomMessage>(`/chatapp/message/${messageId}`, data);
  }

  /**
   * Delete a message
   */
  static deleteMessage(messageId: number, data: DeleteMessageDto) {
    return rotomAuthedDELETEOrThrow<MessageResponse>(`/chatapp/message/${messageId}`, data);
  }

  /**
   * Mark a message as read
   */
  static markMessageAsRead(messageId: number, data: MarkMessageReadDto) {
    return rotomAuthedPOSTOrThrow<MessageResponse>(`/chatapp/message/${messageId}/read`, data);
  }

  /**
   * Mark every unread message in a chat as read, in one request
   */
  static markChatAsRead(chatId: number, data: MarkChatReadDto) {
    return rotomAuthedPOSTOrThrow<MarkChatReadResponse>(`/chatapp/chat/${chatId}/read`, data);
  }

  /**
   * Toggle an emoji reaction on a message
   */
  static reactToMessage(messageId: number, data: ReactMessageDto) {
    return rotomAuthedPOSTOrThrow<MessageResponse>(`/chatapp/message/${messageId}/react`, data);
  }

  /**
   * Answer a Quedada: yes, no, or null to clear
   */
  static answerMeet(messageId: number, data: SetMeetAnswerDto) {
    return rotomAuthedPUTOrThrow<MeetAnswerResponse>(`/chatapp/message/${messageId}/answer`, data);
  }

  /**
   * Pin or unpin a chat for a user
   */
  static setChatPinned(chatId: number, data: SetChatPinnedDto) {
    return rotomAuthedPOSTOrThrow<MessageResponse>(`/chatapp/chat/${chatId}/pin`, data);
  }

  /**
   * Mute or unmute a chat for a user
   */
  static setChatMuted(chatId: number, data: SetChatMutedDto) {
    return rotomAuthedPOSTOrThrow<MessageResponse>(`/chatapp/chat/${chatId}/mute`, data);
  }

  /**
   * Add a member to a group chat
   */
  static addMemberToGroup(groupId: number, data: AddMemberDto) {
    return rotomAuthedPOSTOrThrow<MessageResponse>(`/chatapp/group/${groupId}/member`, data);
  }

  /**
   * Remove a member from a group chat
   */
  static removeMemberFromGroup(groupId: number, uuid: string, data: RemoveMemberDto) {
    return rotomAuthedDELETEOrThrow<MessageResponse>(`/chatapp/group/${groupId}/member/${encodeURIComponent(uuid)}`, data);
  }

  /**
   * Rename a group (admins only; 1 to 60 characters)
   */
  static renameGroup(chatId: number, data: RenameGroupDto) {
    return rotomAuthedPATCHOrThrow<MessageResponse>(`/chatapp/chat/${chatId}`, data);
  }

  /**
   * Make a member an admin or take it away (admins only; the last admin cannot step down)
   */
  static setMemberRole(groupId: number, uuid: string, data: SetMemberRoleDto) {
    return rotomAuthedPATCHOrThrow<MessageResponse>(`/chatapp/group/${groupId}/member/${encodeURIComponent(uuid)}`, data);
  }

  /**
   * Initiate a call in a chat
   */
  static initiateCall(chatId: number, data: InitiateCallDto) {
    return rotomAuthedPOSTOrThrow<CallResponse>(`/chatapp/call/${chatId}`, data);
  }

  /**
   * End a call in a chat
   */
  static endCall(chatId: number, data: EndCallDto) {
    return rotomAuthedPOSTOrThrow<RotomMessage>(`/chatapp/call/${chatId}/end`, data);
  }

  /**
   * The players I blocked, newest first. The actor comes from the token.
   */
  static getBlocks() {
    return rotomAuthedGETOrThrow<BlockedPlayer[]>('/chatapp/blocks');
  }

  /**
   * Block a player (idempotent). Self is refused with 400, an unknown player with 404.
   */
  static blockPlayer(uuid: string) {
    return rotomAuthedPUTOrThrow<MessageResponse>(`/chatapp/blocks/${encodeURIComponent(uuid)}`, {});
  }

  /**
   * Unblock a player (idempotent).
   */
  static unblockPlayer(uuid: string) {
    return rotomAuthedDELETEOrThrow<MessageResponse>(`/chatapp/blocks/${encodeURIComponent(uuid)}`);
  }

  /**
   * Report another player's message to moderation. Reporting the same message twice is accepted once.
   */
  static reportMessage(messageId: number, data: ReportMessageDto) {
    return rotomAuthedPOSTOrThrow<ReportMessageResult>(`/chatapp/message/${messageId}/report`, data);
  }
}
