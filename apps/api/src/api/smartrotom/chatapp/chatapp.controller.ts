import {
  BadRequestException,
  Body,
  ForbiddenException,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Delete,
  HttpStatus,
  Headers,
  Query,
} from '@nestjs/common';
import {
  AuthPrincipal,
  CurrentMcUuid,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiHeader,
} from '@nestjs/swagger';
import {
  ChatappFacadeService,
  CreateChatMessageRequest,
} from './chatapp.facade.service';
import { CreateChatRequest } from './services/chat.service';
import { MoneyMessageDto } from './dto/money.dto';
import { isClientIdempotencyKey } from '../starbank/starbank-actor';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';

// Import DTOs
import {
  CreateChatDto,
  SetChatPinnedDto,
  SetChatMutedDto,
} from './dto/chat.dto';
import {
  CreateMessageDto,
  UpdateMessageDto,
  DeleteMessageDto,
  MarkMessageReadDto,
  MarkChatReadDto,
  ReactMessageDto,
  SetMeetAnswerDto,
} from './dto/message.dto';
import {
  AddMemberDto,
  RemoveMemberDto,
  RenameGroupDto,
  SetMemberRoleDto,
} from './dto/group.dto';
import { InitiateCallDto, EndCallDto } from './dto/call.dto';
import {
  BlockedPlayer,
  ReportMessageDto,
  ReportMessageResult,
} from './dto/block.dto';

// Import Entities
import { Chat, CreateChatResponse } from './entities/chat.entity';
import {
  RotomMessage,
  MeetAnswerResponse,
  CreateMessageResponse,
  MessageResponse,
  MarkChatReadResponse,
} from './entities/message.entity';
import { CallSession, CallResponse } from './entities/call.entity';

@ApiTags('SmartRotom | ChatApp')
@Controller('smartrotom/chatapp')
export class ChatappController {
  constructor(private readonly chatappFacadeService: ChatappFacadeService) {}

  // ==================== CHAT ENDPOINTS ====================

  @Post('chat')
  @ApiOperation({ summary: 'Create a new chat' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Chat created successfully.',
    type: CreateChatResponse,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid chat data.',
  })
  @ApiBody({ type: CreateChatDto })
  async createChat(
    @Body() createChatDto: CreateChatDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<CreateChatResponse> {
    const createChatRequest: CreateChatRequest = {
      // The creator is the caller, never `dto.player` — that is whoever the
      // client says it is.
      player: uuid,
      users: createChatDto.users,
      name: createChatDto.name ?? '',
    };
    const chatId =
      await this.chatappFacadeService.createChat(createChatRequest);
    return { success: true, message: 'Chat created successfully', chatId };
  }

  // ownership-ok: the actor is @CurrentMcUuid(); :chatId is the group being renamed and group.service.ts requires the actor to be its admin (403).
  @Patch('chat/:chatId')
  @ApiOperation({ summary: 'Rename a group (admins only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Group renamed successfully.',
    type: MessageResponse,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Only group admins can rename the group.',
  })
  @ApiParam({ name: 'chatId', description: 'Group ID' })
  @ApiBody({ type: RenameGroupDto })
  async renameGroup(
    @Param('chatId') chatId: string,
    @Body() dto: RenameGroupDto,
    @CurrentMcUuid() requesterUuid: string,
  ): Promise<MessageResponse> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new BadRequestException('Invalid chat ID');
    }
    return await this.chatappFacadeService.renameGroup(
      chatIdNum,
      dto.name,
      requesterUuid,
    );
  }

  // ownership-ok: handler is getChats(@CurrentMcUuid() uuid); the path param is never bound.
  @Get('chats/:uuid')
  @ApiOperation({ summary: 'Get chats for a player' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Chats retrieved successfully.',
    type: [Chat],
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve chats.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async getChats(@CurrentMcUuid() uuid: string): Promise<Chat[]> {
    return await this.chatappFacadeService.getChats(uuid);
  }

  @Get('chat/:chatId')
  @ApiOperation({ summary: 'Get a specific chat by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Chat retrieved successfully.',
    type: Chat,
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Chat not found.' })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiQuery({ name: 'uuid', description: 'Requesting user UUID' })
  async getChatById(
    @Param('chatId') chatId: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<Chat> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new Error('Invalid chat ID');
    }
    return await this.chatappFacadeService.getChatById(chatIdNum, uuid);
  }

  // ==================== MESSAGE ENDPOINTS ====================

  @Get('messages/:chatId')
  @ApiOperation({ summary: 'Get messages for a chat' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Messages retrieved successfully.',
    type: [RotomMessage],
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve messages.',
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiQuery({
    name: 'limit',
    description: 'Maximum number of messages (default 50, max 100)',
    required: false,
  })
  @ApiQuery({
    name: 'before',
    description: 'Load messages before this message ID (keyset pagination)',
    required: false,
  })
  async getMessages(
    @Param('chatId') chatId: string,
    @CurrentMcUuid() uuid: string,
    @Query('limit') limitStr?: string,
    @Query('before') beforeStr?: string,
  ): Promise<RotomMessage[]> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new Error('Invalid chat ID');
    }
    const limit = limitStr ? parseInt(limitStr, 10) : undefined;
    const before = beforeStr ? parseInt(beforeStr, 10) : undefined;
    return await this.chatappFacadeService.getMessages(
      chatIdNum,
      uuid,
      limit,
      before,
    );
  }

  @Post('messages/:chatId')
  @ApiOperation({ summary: 'Create a new message in a chat' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Message created successfully.',
    type: RotomMessage,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid message data.',
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: CreateMessageDto })
  async createMessage(
    @Param('chatId') chatId: string,
    @Body() createMessageDto: CreateMessageDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<RotomMessage> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new Error('Invalid chat ID');
    }

    const createMessageRequest: CreateChatMessageRequest = {
      // Author = caller, not a body field: anyone could post as anyone.
      uuid,
      message: createMessageDto.message,
      type: createMessageDto.type!,
      replyToId: createMessageDto.replyToId,
    };

    return await this.chatappFacadeService.createMessage(
      chatIdNum,
      createMessageRequest,
    );
  }

  @Post('messages/:chatId/money')
  @ApiOperation({
    summary: 'Send money to the other player of a direct chat',
    description:
      'Pays from the caller MAIN account to the peer MAIN account through Starbank, then posts a ' +
      '`money` card. A retry with the same Idempotency-Key returns the existing card and never ' +
      'moves money twice.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: '8-64 chars of [A-Za-z0-9_-], one per payment attempt',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The money card (new, or the existing one for this key).',
    type: RotomMessage,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Invalid body or key, not a direct chat, or BANK_INSUFFICIENT_FUNDS.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not a member, or CHAT_BLOCKED.',
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: MoneyMessageDto })
  async sendMoney(
    @Param('chatId') chatId: string,
    @Body() dto: MoneyMessageDto,
    @Headers('idempotency-key') key: string | string[] | undefined,
    @CurrentMcUuid() uuid: string,
  ): Promise<RotomMessage> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new BadRequestException('Invalid chat ID');
    }
    const clientKey = typeof key === 'string' ? key.trim() : '';
    if (!isClientIdempotencyKey(clientKey)) {
      throw new BadRequestException({
        message: 'Idempotency-Key header missing or invalid',
        code: ApiErrorCode.BANK_IDEMPOTENCY_KEY_INVALID,
      });
    }
    return await this.chatappFacadeService.sendMoney(
      chatIdNum,
      uuid,
      dto,
      clientKey,
    );
  }

  @Post('global-message')
  @ApiOperation({ summary: 'Create a new global message' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Global message created successfully.',
    type: CreateMessageResponse,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid global message data.',
  })
  @ApiBody({ type: CreateMessageDto })
  async createGlobalMessage(
    @Body() createMessageDto: CreateMessageDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<RotomMessage> {
    const createMessageRequest: CreateChatMessageRequest = {
      uuid,
      message: createMessageDto.message,
      type: createMessageDto.type!,
    };

    return await this.chatappFacadeService.createGlobalMessage(
      createMessageRequest,
    );
  }

  @Put('message/:messageId')
  @ApiOperation({ summary: 'Update a message' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Message updated successfully.',
    type: RotomMessage,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Message not found.',
  })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: UpdateMessageDto })
  async updateMessage(
    @Param('messageId') messageId: string,
    @Body() updateMessageDto: UpdateMessageDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<RotomMessage> {
    const messageIdNum = parseInt(messageId, 10);
    if (isNaN(messageIdNum)) {
      throw new Error('Invalid message ID');
    }
    return await this.chatappFacadeService.updateMessage(
      messageIdNum,
      updateMessageDto.content,
      uuid,
    );
  }

  @Delete('message/:messageId')
  @ApiOperation({ summary: 'Delete a message' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Message deleted successfully.',
    type: MessageResponse,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Message not found.',
  })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: DeleteMessageDto })
  async deleteMessage(
    @Param('messageId') messageId: string,
    @Body() _deleteMessageDto: DeleteMessageDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    const messageIdNum = parseInt(messageId, 10);
    if (isNaN(messageIdNum)) {
      throw new Error('Invalid message ID');
    }
    return await this.chatappFacadeService.deleteMessage(messageIdNum, uuid);
  }

  @Post('message/:messageId/read')
  @ApiOperation({ summary: 'Mark a message as read' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Message marked as read successfully.',
    type: MessageResponse,
  })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: MarkMessageReadDto })
  async markMessageAsRead(
    @Param('messageId') messageId: string,
    @Body() _markReadDto: MarkMessageReadDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    const messageIdNum = parseInt(messageId, 10);
    if (isNaN(messageIdNum)) {
      throw new Error('Invalid message ID');
    }
    return await this.chatappFacadeService.markMessageAsRead(
      messageIdNum,
      uuid,
    );
  }

  @Post('chat/:chatId/read')
  @ApiOperation({
    summary: 'Mark every unread message in a chat as read for a user',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Chat marked as read successfully.',
    type: MarkChatReadResponse,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Chat not found.',
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: MarkChatReadDto })
  async markChatAsRead(
    @Param('chatId') chatId: string,
    @Body() _dto: MarkChatReadDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MarkChatReadResponse> {
    const id = parseInt(chatId, 10);
    if (isNaN(id)) throw new BadRequestException('Chat inválido');
    return await this.chatappFacadeService.markChatAsRead(id, uuid);
  }

  @Post('message/:messageId/react')
  @ApiOperation({ summary: 'Toggle a reaction on a message' })
  @ApiResponse({ status: HttpStatus.OK, type: MessageResponse })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: ReactMessageDto })
  async reactToMessage(
    @Param('messageId') messageId: string,
    @Body() dto: ReactMessageDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    const id = parseInt(messageId, 10);
    if (isNaN(id)) throw new BadRequestException('Mensaje inválido');
    return await this.chatappFacadeService.toggleReaction(id, uuid, dto.emoji);
  }

  @Put('message/:messageId/answer')
  @ApiOperation({
    summary: 'Answer a Quedada (yes or no), or clear the answer with null',
  })
  @ApiResponse({ status: HttpStatus.OK, type: MeetAnswerResponse })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'The message is not a Quedada.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Not a member of the chat.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Message not found.',
  })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: SetMeetAnswerDto })
  async answerMeet(
    @Param('messageId') messageId: string,
    @Body() dto: SetMeetAnswerDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MeetAnswerResponse> {
    const id = parseInt(messageId, 10);
    if (isNaN(id)) throw new BadRequestException('Mensaje inválido');
    // The actor is the session; the body only carries the answer.
    return await this.chatappFacadeService.answerMeet(id, uuid, dto.answer);
  }

  @Post('chat/:chatId/pin')
  @ApiOperation({ summary: 'Pin or unpin a chat for a user' })
  @ApiResponse({ status: HttpStatus.OK, type: MessageResponse })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: SetChatPinnedDto })
  async setChatPinned(
    @Param('chatId') chatId: string,
    @Body() dto: SetChatPinnedDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    const id = parseInt(chatId, 10);
    if (isNaN(id)) throw new BadRequestException('Chat inválido');
    return await this.chatappFacadeService.setChatPinned(id, uuid, dto.pinned);
  }

  @Post('chat/:chatId/mute')
  @ApiOperation({ summary: 'Mute or unmute a chat for a user' })
  @ApiResponse({ status: HttpStatus.OK, type: MessageResponse })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: SetChatMutedDto })
  async setChatMuted(
    @Param('chatId') chatId: string,
    @Body() dto: SetChatMutedDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    const id = parseInt(chatId, 10);
    if (isNaN(id)) throw new BadRequestException('Chat inválido');
    return await this.chatappFacadeService.setChatMuted(id, uuid, dto.muted);
  }

  // ==================== BLOCKS AND REPORTS ====================

  @Get('blocks')
  @ApiOperation({ summary: 'List the players I have blocked' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Blocked players, newest first.',
    type: [BlockedPlayer],
  })
  async getBlocks(@CurrentMcUuid() uuid: string): Promise<BlockedPlayer[]> {
    return await this.chatappFacadeService.getBlocks(uuid);
  }

  // ownership-ok: the path uuid is the TARGET being blocked; the owner of the block is the caller (@CurrentMcUuid, from the token).
  @Put('blocks/:uuid')
  @ApiOperation({ summary: 'Block a player (idempotent)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Player blocked.',
    type: MessageResponse,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'You cannot block yourself.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiParam({ name: 'uuid', description: 'UUID of the player to block' })
  async blockPlayer(
    @Param('uuid') target: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    return await this.chatappFacadeService.blockPlayer(uuid, target);
  }

  // ownership-ok: the path uuid is the TARGET being unblocked; the owner of the block is the caller (@CurrentMcUuid, from the token).
  @Delete('blocks/:uuid')
  @ApiOperation({ summary: 'Unblock a player (idempotent)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Player unblocked.',
    type: MessageResponse,
  })
  @ApiParam({ name: 'uuid', description: 'UUID of the player to unblock' })
  async unblockPlayer(
    @Param('uuid') target: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<MessageResponse> {
    return await this.chatappFacadeService.unblockPlayer(uuid, target);
  }

  // ownership-ok: the facade checks the caller belongs to the message's chat (403) and is not its author (400).
  @Post('message/:messageId/report')
  @ApiOperation({ summary: 'Report a chat message to moderation' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The stored report; duplicate is true on a repeat.',
    type: ReportMessageResult,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Your own message cannot be reported.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'You are not a member of this chat.',
  })
  @ApiParam({ name: 'messageId', description: 'Message ID' })
  @ApiBody({ type: ReportMessageDto })
  async reportMessage(
    @Param('messageId') messageId: string,
    @Body() dto: ReportMessageDto,
    @CurrentUser() principal: AuthPrincipal,
  ): Promise<ReportMessageResult> {
    const id = parseInt(messageId, 10);
    if (isNaN(id)) throw new BadRequestException('Mensaje inválido');
    if (!principal?.mcUuid) {
      throw new ForbiddenException(
        'Esta cuenta no tiene una identidad de Minecraft vinculada',
      );
    }
    return await this.chatappFacadeService.reportMessage(
      id,
      principal.userId,
      principal.mcUuid,
      dto.reason,
    );
  }

  // ==================== GROUP MANAGEMENT ENDPOINTS ====================

  @Post('group/:groupId/member')
  @ApiOperation({ summary: 'Add a member to a group' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Member added successfully.',
    type: MessageResponse,
  })
  @ApiParam({ name: 'groupId', description: 'Group ID' })
  @ApiBody({ type: AddMemberDto })
  async addMemberToGroup(
    @Param('groupId') groupId: string,
    @Body() addMemberDto: AddMemberDto,
    @CurrentMcUuid() requesterUuid: string,
  ): Promise<MessageResponse> {
    const groupIdNum = parseInt(groupId, 10);
    if (isNaN(groupIdNum)) {
      throw new Error('Invalid group ID');
    }
    // The member being added is request data; WHO is adding them is not.
    return await this.chatappFacadeService.addMemberToGroup(
      groupIdNum,
      addMemberDto.uuid,
      requesterUuid,
    );
  }

  // ownership-ok: actor is the token's uuid; the path :uuid is the target. group.service.ts lets a member remove only themself and refuses anyone else unless the actor is an admin (403).
  @Delete('group/:groupId/member/:uuid')
  @ApiOperation({ summary: 'Remove a member from a group' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Member removed successfully.',
    type: MessageResponse,
  })
  @ApiParam({ name: 'groupId', description: 'Group ID' })
  @ApiParam({ name: 'uuid', description: 'Member UUID to remove' })
  @ApiBody({ type: RemoveMemberDto })
  async removeMemberFromGroup(
    @Param('groupId') groupId: string,
    @Param('uuid') uuid: string,
    @Body() _removeMemberDto: RemoveMemberDto,
    @CurrentMcUuid() requesterUuid: string,
  ): Promise<MessageResponse> {
    const groupIdNum = parseInt(groupId, 10);
    if (isNaN(groupIdNum)) {
      throw new Error('Invalid group ID');
    }
    return await this.chatappFacadeService.removeMemberFromGroup(
      groupIdNum,
      uuid,
      requesterUuid,
    );
  }

  // ownership-ok: the actor is @CurrentMcUuid(); :uuid is the member whose role changes and group.service.ts requires the actor to be an admin of :groupId (403).
  @Patch('group/:groupId/member/:uuid')
  @ApiOperation({ summary: 'Promote or demote a group member (admins only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Role updated successfully.',
    type: MessageResponse,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'The last admin cannot step down.',
  })
  @ApiParam({ name: 'groupId', description: 'Group ID' })
  @ApiParam({ name: 'uuid', description: 'Member UUID' })
  @ApiBody({ type: SetMemberRoleDto })
  async setMemberRole(
    @Param('groupId') groupId: string,
    @Param('uuid') uuid: string,
    @Body() dto: SetMemberRoleDto,
    @CurrentMcUuid() requesterUuid: string,
  ): Promise<MessageResponse> {
    const groupIdNum = parseInt(groupId, 10);
    if (isNaN(groupIdNum)) {
      throw new BadRequestException('Invalid group ID');
    }
    return await this.chatappFacadeService.setMemberRole(
      groupIdNum,
      uuid,
      dto.role,
      requesterUuid,
    );
  }

  // ==================== CALL ENDPOINTS ====================

  @Post('call/:chatId')
  @ApiOperation({ summary: 'Initiate a call in a chat' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Call initiated successfully.',
    type: CallResponse,
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to initiate call.',
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: InitiateCallDto })
  async initiateCall(
    @Param('chatId') chatId: string,
    @Body() _initiateCallDto: InitiateCallDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<CallSession> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new Error('Invalid chat ID');
    }
    return await this.chatappFacadeService.initiateCall(chatIdNum, uuid);
  }

  @Post('call/:chatId/end')
  @ApiOperation({ summary: 'End a call in a chat' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Call ended successfully.',
    type: RotomMessage,
  })
  @ApiParam({ name: 'chatId', description: 'Chat ID' })
  @ApiBody({ type: EndCallDto })
  async endCall(
    @Param('chatId') chatId: string,
    @Body() endCallDto: EndCallDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<RotomMessage> {
    const chatIdNum = parseInt(chatId, 10);
    if (isNaN(chatIdNum)) {
      throw new Error('Invalid chat ID');
    }
    return await this.chatappFacadeService.endCall(
      chatIdNum,
      uuid,
      endCallDto.startTime,
    );
  }
}
